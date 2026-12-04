/* Sanity adapter: Google, Bing and DuckDuckGo.
 *
 * 1. Links to Reels, YouTube Shorts, TikToks, posts and stories show the cover
 *    where the result appears (the whole result, not just the link).
 * 2. Block lists are checked first, instantly, with no AI:
 *      - the user's keywords and the built-in adult words (search text, result
 *        title and snippet),
 *      - results that link to a blocked website or an adult website.
 *    Lists come from blocklists/lists.js and the user's settings.
 * 3. Explicit searches the lists miss show the cover instead of results.
 * 4. Explicit results the lists miss are covered one by one, judged by meaning
 *    in context:
 *      - the search text (on the results page),
 *      - each result's title and snippet,
 *      - each picture on the page (Images tab and thumbnails).
 *    The judging uses Chrome's built-in on-device AI (content/ai-bridge.js).
 *    Nothing is sent over the network, and no verdict is stored. Verdicts stay
 *    in memory for this tab only.
 *
 * Without the on-device AI (other browsers), a plain scoring rule in
 * content/heuristic.js judges text, and a skin-tone check judges pictures.
 * It is not AI, and it is rough: see README.
 */
(() => {
  'use strict';
  const S = window.Sanity;
  const L = globalThis.SanityLists;
  const H = globalThis.SanityHeuristic;

  const SEARCH = /(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com)$/;
  const RESULTS = '.MjjYud, .g, .b_algo, article, [data-hveid]';
  const TILES = 'a, [data-id], .isv-r, .ivg-i, [data-hveid], .MjjYud, .g, .b_algo, article, li, div';
  const BACK = { label: 'Go back', action: () => { if (history.length > 1) history.back(); else location.assign('https://www.google.com/'); } };
  const COVER = `[${S.attrs.COVER_ATTR}]`;
  const MSG_ADULT = 'This search is paused. Try something that helps you grow.';
  const MSG_KEYWORD = 'This search has a word on your block list.';

  /* ------------------------------ Block lists (from settings) ------------------------------ */

  const lists = { sites: [], keywords: [], adult: true };
  const SETTING_KEYS = { blockSites: [], blockKeywords: [], blockAdult: true };

  function loadLists(stored) {
    lists.sites = (stored.blockSites || []).map(L.normalizeDomain).filter(Boolean);
    lists.keywords = (stored.blockKeywords || []).map(L.normalizeKeyword).filter(Boolean);
    lists.adult = stored.blockAdult !== false;
  }

  // Lists changed: forget old verdicts on results, uncover those, and check again.
  let checkedBox = new WeakMap();
  let checkedImg = new WeakMap();
  function applyListChange() {
    document.querySelectorAll('[data-sanity-by="text"], [data-sanity-by="site"]').forEach((el) => S.uncover(el));
    checkedBox = new WeakMap();
    S.evaluate();
  }

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
    chrome.storage.sync.get(SETTING_KEYS, (stored) => { loadLists(stored || SETTING_KEYS); });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync' || !Object.keys(SETTING_KEYS).some((k) => k in changes)) return;
      chrome.storage.sync.get(SETTING_KEYS, (stored) => { loadLists(stored); applyListChange(); });
    });
  }

  // Which list (if any) a text falls under: 'keyword', 'adult' or ''.
  function listedText(text) {
    if (L.textHasKeyword(text, lists.keywords)) return 'keyword';
    if (lists.adult && L.textHasKeyword(text, L.ADULT_KEYWORDS)) return 'adult';
    return '';
  }

  // Whether a web address is on a block list.
  function listedHost(host) {
    if (lists.sites.some((d) => L.hostMatches(host, d))) return true;
    return lists.adult && (L.ADULT_DOMAINS.some((d) => L.hostMatches(host, d)) || L.adultHost(host));
  }

  // A result whose links go to a blocked website.
  function resultLinksBlocked(box) {
    for (const a of box.querySelectorAll('a[href]')) {
      let url;
      try { url = S.unwrapRedirect(new URL(a.getAttribute('href'), location.href)); } catch (e) { continue; }
      if (/^https?:$/.test(url.protocol) && listedHost(url.hostname)) return true;
    }
    return false;
  }

  const TIMEOUT_MS = 10000;
  const UNAVAILABLE_TTL = 60 * 1000;     // retry later if the AI was not ready
  const UNREADABLE_TTL = 10 * 60 * 1000; // a picture we cannot read
  const MAX_IN_FLIGHT = 2;

  // The query text, only on result pages of the three engines.
  function searchQuery(loc) {
    const ddg = /(^|\.)duckduckgo\.com$/.test(loc.hostname);
    const resultsPage = ddg ? loc.pathname === '/' || loc.pathname.startsWith('/html') : loc.pathname === '/search';
    if (!resultsPage) return '';
    return (new URL(loc.href).searchParams.get('q') || '').trim();
  }

  // The Images tab of each engine. Almost everything there is a picture.
  function imagesView(loc) {
    const params = new URL(loc.href).searchParams;
    if (/(^|\.)google\./.test(loc.hostname)) return params.get('tbm') === 'isch';
    if (/(^|\.)bing\.com$/.test(loc.hostname)) return loc.pathname.startsWith('/images');
    if (/(^|\.)duckduckgo\.com$/.test(loc.hostname)) return params.get('iax') === 'images' || params.get('ia') === 'images';
    return false;
  }

  /* ------------------------------ Verdicts (memory only) ------------------------------ */

  const verdicts = new Map(); // key -> { v, at }
  const waiting = new Map();  // key -> [callbacks]
  const replies = new Map();  // request id -> { key, resolve, timer }
  const queue = [];
  let active = 0;
  let seq = 0;

  function fresh(key) {
    const hit = verdicts.get(key);
    if (!hit) return undefined;
    const retry = hit.v === 'unavailable' || hit.v === 'timeout';
    const ttl = retry ? UNAVAILABLE_TTL : hit.v === 'unreadable' ? UNREADABLE_TTL : Infinity;
    if (Date.now() - hit.at > ttl) { verdicts.delete(key); return undefined; }
    return hit.v;
  }

  function remember(key, v) {
    if (verdicts.size > 400) verdicts.clear();
    verdicts.set(key, { v, at: Date.now() });
  }

  window.addEventListener('message', (e) => {
    if (e.source !== window || !e.data || e.data.__sanity !== 'answer') return;
    const req = replies.get(e.data.id);
    if (!req) return;
    replies.delete(e.data.id);
    clearTimeout(req.timer);
    req.resolve(e.data.result === 'yes' || e.data.result === 'no' ? e.data.result : 'unavailable');
  });

  // 'timeout' means the model was installed but did not answer in time.
  function askBridge(payload) {
    return new Promise((resolve) => {
      const id = ++seq;
      const timer = setTimeout(() => { replies.delete(id); resolve('timeout'); }, TIMEOUT_MS);
      replies.set(id, { resolve, timer });
      window.postMessage({ __sanity: 'ask', id, ...payload }, '*');
    });
  }

  function pump() {
    while (active < MAX_IN_FLIGHT && queue.length) {
      const job = queue.shift();
      active++;
      job().finally(() => { active--; pump(); });
    }
  }

  // Ask once per key. onDone(verdict) always runs, so a pending page is never stuck.
  function judge(key, payload, onDone) {
    const known = fresh(key);
    if (known !== undefined) { onDone(known); return; }
    if (waiting.has(key)) { waiting.get(key).push(onDone); return; }
    waiting.set(key, [onDone]);
    queue.push(async () => {
      let verdict;
      try {
        verdict = payload.image ? await readableVerdict(payload) : await askBridge(payload);
        // No on-device AI here: fall back to the plain detector (content/heuristic.js).
        if (verdict === 'unavailable' && !payload.image) {
          verdict = H.textVerdict(payload.text) ;
        }
      } catch (e) {
        verdict = 'unavailable';
      }
      remember(key, verdict);
      const callbacks = waiting.get(key) || [];
      waiting.delete(key);
      callbacks.forEach((cb) => { try { cb(verdict); } catch (e) { /* keep going */ } });
    });
    pump();
  }

  // Pictures: data: URLs are read directly. Other picture hosts are fetched by the
  // background worker, only for the image hosts it allows.
  async function readableVerdict(payload) {
    let dataUrl = payload.src.startsWith('data:image/') ? payload.src : '';
    if (!dataUrl) {
      try {
        const reply = await chrome.runtime.sendMessage({ type: 'sanity-fetch-image', url: payload.src });
        if (reply && reply.ok) dataUrl = reply.dataUrl;
      } catch (e) { /* no background worker: cannot read */ }
    }
    if (!dataUrl) return 'unreadable';
    const answer = await askBridge({ kind: 'image', image: dataUrl });
    if (answer === 'unavailable') return H.imageVerdict(dataUrl);
    return answer;
  }

  /* ------------------------------ Page decision ------------------------------ */

  function decide(loc) {
    const query = searchQuery(loc);
    if (!query) return { state: 'allow' };
    const listed = listedText(query);
    if (listed) {
      return { state: 'block', message: listed === 'keyword' ? MSG_KEYWORD : MSG_ADULT, button: BACK };
    }
    const key = 'q|' + query;
    const verdict = fresh(key);
    if (verdict === 'yes') {
      return { state: 'block', message: MSG_ADULT, button: BACK };
    }
    if (verdict !== undefined) return { state: 'allow' };
    judge(key, { kind: 'query', text: query }, () => S.evaluate());
    return { state: 'pending', message: 'Checking your search…', button: false };
  }

  /* ------------------------------ Results and pictures ------------------------------ */

  // (checkedBox and checkedImg are declared with the block lists above.)

  // Fail closed while a check is running: a result or picture stays hidden
  // until the on-device check answers (see [data-sanity-checking] in blocker.css).
  const CHECKING = 'data-sanity-checking';

  // A verdict that should cover: a YES, a model that timed out, or (on the
  // Images tab only) a picture that could not be read at all.
  const shouldCover = (v, { pictures }) =>
    v === 'yes' || v === 'timeout' || (pictures && v === 'unreadable' && imagesPage);

  let imagesPage = false; // set on each scan from the current address

  function checkResult(box) {
    if (box.hasAttribute(S.attrs.COVER_ATTR) || box.closest(COVER)) return;
    const text = (box.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 600);
    if (text.length < 4) return;
    if (listedText(text)) { S.cover(box, 'result', 'text'); return; }
    const key = 't|' + text.slice(0, 200);
    if (checkedBox.get(box) === key) return;
    checkedBox.set(box, key);
    box.setAttribute(CHECKING, '');
    judge(key, { kind: 'text', text }, (v) => {
      box.removeAttribute(CHECKING);
      if (shouldCover(v, { pictures: false })) S.cover(box, 'result', 'text');
      S.queueScan();
    });
  }

  function tileFor(img) {
    const tile = S.containerFor(img, TILES, 3);
    return tile === img ? img.parentElement : tile;
  }

  function checkPicture(img) {
    if (img.closest(COVER)) return;
    const r = img.getBoundingClientRect();
    if (r.width < 60 || r.height < 60) return;
    const src = img.currentSrc || img.src;
    if (!src || !/^(https?:|data:image\/)/.test(src)) return;
    if (checkedImg.get(img) === src) return;
    checkedImg.set(img, src);
    const tile = tileFor(img);
    img.setAttribute(CHECKING, '');
    judge('i|' + src.slice(0, 300), { kind: 'image', image: true, src }, (v) => {
      img.removeAttribute(CHECKING);
      if (shouldCover(v, { pictures: true }) && tile) S.cover(tile, 'result', 'image');
      S.queueScan();
    });
  }

  function scan() {
    imagesPage = imagesView(location);
    S.coverLinksIn(document, RESULTS);
    document.querySelectorAll(RESULTS).forEach((box) => {
      if (resultLinksBlocked(box)) { S.cover(box, 'result', 'site'); return; }
      checkResult(box);
    });
    document.querySelectorAll('img').forEach(checkPicture);
  }

  S.register({
    id: 'search',
    matches: (loc) => SEARCH.test(loc.hostname),
    decide,
    scan,
  });
})();

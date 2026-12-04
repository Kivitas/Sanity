/* Sanity block lists. Shared by the service worker (background.js) and the
 * search adapter (content/sites/search.js).
 *
 * Built in: a list of adult websites and a list of adult words. The user's own
 * lists live in chrome.storage.sync: blockSites, blockKeywords, blockAdult.
 * This file is data plus small pure helpers. It makes no network requests and
 * stores nothing.
 *
 * No list is complete. Adult sites change names often, so the built-in list
 * is a best effort. Words are matched as whole word starts on pages, and as
 * plain substrings in web addresses, which is stricter.
 */
(() => {
  'use strict';

  const ADULT_DOMAINS = [
    'pornhub.com', 'xvideos.com', 'xnxx.com', 'xhamster.com', 'redtube.com',
    'youporn.com', 'spankbang.com', 'eporner.com', 'tube8.com', 'beeg.com',
    'porntrex.com', 'tnaflix.com', 'hclips.com', 'motherless.com', 'pornpics.com',
    'porn.com', 'sex.com', 'xtube.com', 'youjizz.com', 'drtuber.com',
    'thumbzilla.com', 'rule34.xxx', 'nhentai.net', 'e-hentai.org', 'hentaihaven.xxx',
    'chaturbate.com', 'bongacams.com', 'stripchat.com', 'livejasmin.com', 'cam4.com',
    'myfreecams.com', 'onlyfans.com', 'fansly.com', 'brazzers.com', 'realitykings.com',
    'naughtyamerica.com', 'adultfriendfinder.com', 'literotica.com',
  ];

  const ADULT_KEYWORDS = [
    'porn', 'porno', 'pornhub', 'xxx', 'nsfw', 'hentai', 'nude', 'nudes', 'naked',
    'onlyfans', 'milf', 'blowjob', 'handjob', 'cumshot', 'bdsm', 'xvideos', 'xhamster',
    'sex video', 'sex videos', 'sex tape', 'sex cam', 'sex chat', 'sex pics',
    'sex porn', 'sextape', 'sexcam', 'anal sex',
  ];

  // Unknown adult sites often have one of these in their name (xxx-videos.net).
  // Checked on the site's own name, not on any word inside it.
  const ADULT_HOST_STEMS = ['porn', 'xxx', 'hentai', 'sexcam', 'nsfw', 'milf', 'onlyfans', 'xvideo',
    'xhamster', 'chaturbate', 'stripchat', 'bongacam', 'camgirl'];

  const LIMITS = { sites: 200, keywords: 100, keywordMax: 60 };

  const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // "https://www.Example.com/path" -> "example.com". Returns '' if it is not a domain.
  function normalizeDomain(input) {
    let s = String(input || '').trim().toLowerCase();
    s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//, '').split(/[/?#]/)[0];
    s = s.replace(/:\d+$/, '').replace(/\.$/, '').replace(/^www\./, '');
    return /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(s) ? s : '';
  }

  // Lower case, single spaces, 2 to 60 characters. Returns '' if too short or long.
  function normalizeKeyword(input) {
    const s = String(input || '').trim().toLowerCase().replace(/\s+/g, ' ');
    return s.length >= 2 && s.length <= LIMITS.keywordMax ? s : '';
  }

  // True when host is the domain or one of its subdomains.
  function hostMatches(host, domain) {
    return host === domain || host.endsWith('.' + domain);
  }

  const textCache = new Map();
  // Whole-word-start match on page text, in any language. "porn" matches
  // "pornhub" but not "Essex" (for "sex").
  function textHasKeyword(text, keywords) {
    if (!text || !keywords || !keywords.length) return false;
    for (const kw of keywords) {
      let re = textCache.get(kw);
      if (!re) {
        const body = escapeRegex(kw).replace(/ /g, '[^\\p{L}\\p{N}]+');
        re = new RegExp('(?<![\\p{L}\\p{N}])' + body, 'iu');
        if (textCache.size > 300) textCache.clear();
        textCache.set(kw, re);
      }
      if (re.test(text)) return true;
    }
    return false;
  }

  // RE2 pattern for a web address (declarativeNetRequest). Spaces match
  // %20, +, - or _ so "sex video" matches "sex+video" and "sex-video".
  function urlPattern(keyword) {
    return keyword.split(' ').map(escapeRegex).join('(%20|\\+|-|_)');
  }

  globalThis.SanityLists = {
    ADULT_DOMAINS,
    ADULT_KEYWORDS,
    LIMITS,
    normalizeDomain,
    normalizeKeyword,
    hostMatches,
    textHasKeyword,
    urlPattern,
    // True when a host name looks adult: the site's own name (the label before
    // the top-level domain, so not "www") contains an adult stem.
    adultHost(host) {
      const parts = String(host || '').toLowerCase().split('.');
      const label = (parts.length > 1 ? parts[parts.length - 2] : parts[0]).replace(/[^a-z0-9]/g, '');
      return ADULT_HOST_STEMS.some((stem) => label.includes(stem));
    },
  };
})();

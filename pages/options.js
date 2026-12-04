'use strict';
const $ = (id) => document.getElementById(id);
const DEFAULTS = { customMessage: '', startInMessages: true, showStats: true };
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
let savedTimer = null;

function flashSaved() {
  $('saved').textContent = 'Saved.';
  clearTimeout(savedTimer);
  savedTimer = setTimeout(() => { $('saved').innerHTML = '&nbsp;'; }, 1500);
}
function showStats(stats) {
  const s = stats || { day: '', today: 0, total: 0 };
  $('today').textContent = s.day === todayKey() ? s.today : 0;
  $('total').textContent = s.total || 0;
}

if (new URLSearchParams(location.search).has('welcome')) {
  $('welcome').hidden = false;
  $('title').textContent = 'Welcome to Sanity';
  document.title = 'Welcome to Sanity';
}

chrome.storage.sync.get(DEFAULTS, (s) => {
  $('startInMessages').checked = s.startInMessages;
  $('showStats').checked = s.showStats;
  $('msg').value = s.customMessage || '';
});
chrome.storage.local.get({ stats: null }, (l) => showStats(l.stats));
chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.stats) showStats(c.stats.newValue); });

for (const id of ['startInMessages', 'showStats']) {
  $(id).addEventListener('change', (e) => { chrome.storage.sync.set({ [id]: e.target.checked }); flashSaved(); });
}
$('msg').addEventListener('input', (e) => { chrome.storage.sync.set({ customMessage: e.target.value.slice(0, 80) }); flashSaved(); });
$('reset').addEventListener('click', () => chrome.storage.local.set({ stats: { day: todayKey(), today: 0, total: 0 } }));
$('openDm').addEventListener('click', () => chrome.tabs.create({ url: 'https://www.instagram.com/direct/inbox/' }));

/* ------------------------------ Turn-off PIN ------------------------------ */
async function sha256(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const validPin = (v) => /^\d{4,8}$/.test(v);
function pinStatus(text, bad) { $('pinStatus').textContent = text; $('pinStatus').classList.toggle('bad', !!bad); }
function showPinState(hash) {
  $('pinNoPin').hidden = !!hash;
  $('pinHasPin').hidden = !hash;
}
chrome.storage.local.get({ pinHash: '' }, (l) => showPinState(l.pinHash));
chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.pinHash) showPinState(c.pinHash.newValue || ''); });

$('setPin').addEventListener('click', async () => {
  const v = $('newPin').value.trim();
  if (!validPin(v)) return pinStatus('Use 4 to 8 digits.', true);
  chrome.storage.local.set({ pinHash: await sha256(v), pinTries: 0 });
  $('newPin').value = '';
  pinStatus('PIN set. Turning off now asks for it.', false);
});
$('changePinBtn').addEventListener('click', async () => {
  const cur = $('curPin').value.trim(), next = $('changePin').value.trim();
  const { pinHash } = await chrome.storage.local.get({ pinHash: '' });
  if ((await sha256(cur)) !== pinHash) return pinStatus('Current PIN is wrong.', true);
  if (!validPin(next)) return pinStatus('New PIN must be 4 to 8 digits.', true);
  chrome.storage.local.set({ pinHash: await sha256(next) });
  $('curPin').value = ''; $('changePin').value = '';
  pinStatus('PIN changed.', false);
});
$('removePinBtn').addEventListener('click', async () => {
  const cur = $('curPin').value.trim();
  const { pinHash } = await chrome.storage.local.get({ pinHash: '' });
  if ((await sha256(cur)) !== pinHash) return pinStatus('Enter your current PIN to remove it.', true);
  chrome.storage.local.remove(['pinHash', 'pinTries']);
  $('curPin').value = '';
  pinStatus('PIN removed. Turning off no longer needs one.', false);
});

/* ------------------------------ Block lists ------------------------------ */
const MAX_SITES = globalThis.SanityLists.LIMITS.sites;
const MAX_KEYWORDS = globalThis.SanityLists.LIMITS.keywords;
const FOCUS_DEFAULTS = ['reddit.com', 'x.com', 'twitter.com', 'facebook.com', 'news.ycombinator.com', 'netflix.com'];
const blockState = { blockSites: [], blockKeywords: [], blockAdult: true, focusSites: [] };
let blockTimer = null;

function blockStatus(text, bad) {
  $('blockStatus').textContent = text;
  $('blockStatus').classList.toggle('bad', !!bad);
  clearTimeout(blockTimer);
  blockTimer = setTimeout(() => { $('blockStatus').innerHTML = '&nbsp;'; $('blockStatus').classList.remove('bad'); }, 2500);
}

function renderList(listId, items, kind) {
  const ul = $(listId);
  ul.replaceChildren(...items.map((item) => {
    const li = document.createElement('li');
    const text = document.createElement('span');
    text.textContent = item;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'quiet';
    remove.textContent = 'Remove';
    remove.setAttribute('aria-label', `Remove ${item}`);
    remove.addEventListener('click', () => removeBlockItem(kind, item));
    li.append(text, remove);
    return li;
  }));
}

function renderBlockLists() {
  renderList('siteList', blockState.blockSites, 'blockSites');
  renderList('kwList', blockState.blockKeywords, 'blockKeywords');
  renderList('focusList', blockState.focusSites, 'focusSites');
}

function saveBlockKey(key, value) {
  blockState[key] = value;
  chrome.storage.sync.set({ [key]: value });
  renderBlockLists();
}

function removeBlockItem(kind, item) {
  saveBlockKey(kind, blockState[kind].filter((x) => x !== item));
  blockStatus('Removed.', false);
}

chrome.storage.sync.get({ blockSites: [], blockKeywords: [], blockAdult: true, focusSites: FOCUS_DEFAULTS }, (s) => {
  blockState.focusSites = s.focusSites;
  blockState.blockSites = s.blockSites;
  blockState.blockKeywords = s.blockKeywords;
  blockState.blockAdult = s.blockAdult !== false;
  $('blockAdult').checked = blockState.blockAdult;
  renderBlockLists();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync') return;
  if (changes.blockSites) blockState.blockSites = changes.blockSites.newValue || [];
  if (changes.blockKeywords) blockState.blockKeywords = changes.blockKeywords.newValue || [];
  if (changes.focusSites) blockState.focusSites = changes.focusSites.newValue || [];
  if (changes.blockAdult) { blockState.blockAdult = changes.blockAdult.newValue !== false; $('blockAdult').checked = blockState.blockAdult; }
  renderBlockLists();
});

$('blockAdult').addEventListener('change', (e) => {
  chrome.storage.sync.set({ blockAdult: e.target.checked });
  blockStatus('Saved.', false);
});

$('siteForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const domain = globalThis.SanityLists.normalizeDomain($('siteInput').value);
  if (!domain) return blockStatus('Enter a website, like example.com.', true);
  if (blockState.blockSites.includes(domain)) return blockStatus('That website is already on the list.', true);
  if (blockState.blockSites.length >= MAX_SITES) return blockStatus(`The website list holds up to ${MAX_SITES}.`, true);
  saveBlockKey('blockSites', [...blockState.blockSites, domain]);
  $('siteInput').value = '';
  blockStatus(`Blocked ${domain}.`, false);
});

$('kwForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const word = globalThis.SanityLists.normalizeKeyword($('kwInput').value);
  if (!word) return blockStatus('Use 2 to 60 characters.', true);
  if (blockState.blockKeywords.includes(word)) return blockStatus('That keyword is already on the list.', true);
  if (blockState.blockKeywords.length >= MAX_KEYWORDS) return blockStatus(`The keyword list holds up to ${MAX_KEYWORDS}.`, true);
  saveBlockKey('blockKeywords', [...blockState.blockKeywords, word]);
  $('kwInput').value = '';
  blockStatus(`Blocked "${word}".`, false);
});

/* ------------------------------ Blocked page permission ------------------------------ */
const ALL_SITES = { origins: ['<all_urls>'] };
async function refreshPermission() {
  const granted = await chrome.permissions.contains(ALL_SITES);
  $('permState').textContent = granted
    ? 'Allowed. Blocked pages show Sanity\'s cover.'
    : 'Not allowed. Blocked pages show Chrome\'s blocked page.';
  $('permBtn').textContent = granted ? 'Stop using Sanity\'s blocked page' : 'Allow Sanity\'s blocked page';
}
$('permBtn').addEventListener('click', async () => {
  const granted = await chrome.permissions.contains(ALL_SITES);
  if (granted) await chrome.permissions.remove(ALL_SITES);
  else await chrome.permissions.request(ALL_SITES);
  refreshPermission();
});
chrome.permissions.onAdded.addListener(refreshPermission);
chrome.permissions.onRemoved.addListener(refreshPermission);
refreshPermission();

$('focusForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const domain = globalThis.SanityLists.normalizeDomain($('focusInput').value);
  if (!domain) return blockStatus('Enter a website, like example.com.', true);
  if (blockState.focusSites.includes(domain)) return blockStatus('That website is already on the focus list.', true);
  if (blockState.focusSites.length >= MAX_SITES) return blockStatus(`The focus list holds up to ${MAX_SITES}.`, true);
  saveBlockKey('focusSites', [...blockState.focusSites, domain]);
  $('focusInput').value = '';
  blockStatus(`Added ${domain} to focus mode.`, false);
});

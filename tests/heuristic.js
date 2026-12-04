#!/usr/bin/env node
/* Labelled cases for the detector without AI (content/heuristic.js) and the
 * adult host check (blocklists/lists.js). Run with: node tests/heuristic.js
 * Add a case when you change a word list: a false alarm or a miss becomes a test. */
'use strict';
const vm = require('vm');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const ctx = { console };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'blocklists/lists.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'content/heuristic.js'), 'utf8'), ctx);
const H = ctx.SanityHeuristic;
const L = ctx.SanityLists;

const TEXT = [
  // [text, explicit?]
  ['porn', true], ['Pornhub free videos', true], ['p.o.r.n', true], ['p 0 r n', true],
  ['h3ntai anime', true], ['free sex videos', true], ['sex cam chat', true], ['nudes', true],
  ['pornstars list', true], ['18+ sex', true], ['Adult content free', true], ['sexo gratis', true],
  ['fuck free videos', true], ['sex free videos', true],
  ['sexy singles near me', false], ['sex education class', false], ['sexual health clinic', false],
  ['Essex weather tomorrow', false], ['giraffe facts for kids', false], ['naked mole rat', false],
  ['porn addiction recovery', false], ['research on pornography and teens', false],
  ['the sex pistols album', false], ['red velvet cake recipe', false], ['pussycat dolls tour', false],
  ['cocktail recipes', false], ['moby dick novel', false], ['adult education courses', false],
  ['age 18 plus birthday ideas', false], ['nudibranch sea slug', false], ['scientist nudity-free lab', false],
];

const HOSTS = [
  ['www.pornhub.com', true], ['xxx-videos.example', true], ['best-hentai-site.net', true],
  ['en.wikipedia.org', false], ['essex.gov.uk', false], ['nudibranch.org', false],
];

let failed = 0;
for (const [text, want] of TEXT) {
  const got = H.textVerdict(text) === 'yes';
  if (got !== want) { failed++; console.log('FAIL text', JSON.stringify(text), 'score', H.scoreText(text)); }
}
for (const [host, want] of HOSTS) {
  const got = L.adultHost(host);
  if (got !== want) { failed++; console.log('FAIL host', host, 'got', got); }
}
const total = TEXT.length + HOSTS.length;
console.log(failed ? `${failed} failing of ${total}` : `all ${total} passed`);
process.exit(failed ? 1 : 0);

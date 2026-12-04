/* Sanity detector without AI. Used on browsers that have no on-device AI
 * (Chrome without the built-in model, Edge, Brave, Firefox, and others).
 *
 * This is a plain scoring rule, not a language model:
 *   - words and phrases that are strongly sexual add points,
 *   - "access" words next to them (free, watch, download, live, ...) add a little,
 *   - words of study or care (education, health, research, ...) take points away,
 *   - text is also checked with separators removed, so "p.o.r.n" is caught,
 *     and leetspeak is read back ("p0rn", "h3ntai").
 * Score 3 or more means explicit.
 *
 * For pictures it counts skin-coloured pixels on a small copy of the picture.
 * A ratio above SKIN_LIMIT means explicit. This is rough: it also catches
 * swimwear, some portraits and skin-toned art, so it is the fallback only.
 *
 * Nothing here is sent anywhere. It runs in the page, on the text and pictures
 * the page already shows, and keeps nothing.
 */
(() => {
  'use strict';
  // Stems: a word that starts with one of these counts (pornhub, pornstars, nudes).
  const STRONG = ['porn', 'hentai', 'nude', 'nudes', 'nudity', 'nsfw', 'onlyfans', 'blowjob', 'handjob',
    'cumshot', 'bdsm', 'xxx', 'milf', 'fapping', 'dildo', 'orgy', 'sextape', 'camgirl', 'hardcore',
    'pornstar', 'pornografi', 'sexcam', 'sexting', 'xvideo', 'xhamster', 'chaturbate', 'stripchat',
    'nudist', 'striptease', 'escortgirl', 'fleshlight', 'creampie', 'gangbang', 'deepthroat'];
  // Whole words only (a stem would catch "pussycat" or "cocktail"). Each worth 2.
  const MEDIUM = ['pussy', 'boobs', 'boobies', 'tits', 'horny', 'fuck', 'fucking', 'sexo', 'erotico',
    'nipples', 'topless'];
  // Phrases of two words (checked on word tokens), each worth 2.
  const PHRASES = [
    ['sex', 'video'], ['sex', 'videos'], ['sex', 'cam'], ['sex', 'cams'], ['sex', 'chat'], ['sex', 'tape'],
    ['sex', 'pics'], ['sex', 'photos'], ['sex', 'porn'], ['anal', 'sex'], ['live', 'sex'], ['sex', 'webcam'],
    ['nude', 'pics'], ['nude', 'photos'], ['free', 'porn'], ['adult', 'videos'], ['adult', 'content'],
  ];
  const WEAK = { sex: 1, sexy: 1, erotic: 2, erotica: 2, naked: 1, sexual: 1, adult: 1, seductive: 1 };
  // Age gate marker ("18+", "18 plus") in the raw text, before normalising.
  const AGE_GATE = /(^|[^0-9])18\s*(\+|plus)(?![0-9])/i;
  const ACCESS = new Set(['free', 'gratis', 'watch', 'download', 'live', 'stream', 'hd', 'cam', 'cams', 'tube',
    'leak', 'leaked', 'pics', 'pictures', 'videos', 'video', 'photos', 'now', 'hot']);
  // Words that make an access word count as a request for explicit material.
  const ANCHOR = new Set(['sex', 'sexo', 'nude', 'nudes', 'porn', 'erotic', 'erotico', 'fuck', 'fucking',
    'boobs', 'tits', 'pussy', 'horny', 'xxx', 'milf', 'nsfw', 'hentai']);
  // "nudity-free", "sex free" and the like: a negation, not an explicit word.
  const NEGATED = /\b(nud\w*|sex|sexual|erotic\w*) (free|less)\b(?! (video|videos|pics|photos|cam|cams|tube|download|watch|live|stream|porn|sites?)\b)/g;
  const CARE = new Set(['education', 'educational', 'health', 'research', 'study', 'studies', 'awareness',
    'therapy', 'counseling', 'counselling', 'recovery', 'prevention', 'law', 'laws', 'policy', 'history',
    'science', 'biology', 'anatomy', 'consent', 'addiction', 'abuse', 'survivor', 'survivors', 'news']);
  const LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', '!': 'i' };
  const THRESHOLD = 3;
  const SKIN_LIMIT = 0.45;

  // Lower case, no accents, leetspeak read back, everything else a space.
  function normalize(text) {
    return String(text || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[0134578@$!]/g, (c) => LEET[c]).replace(/[^a-z]+/g, ' ').trim();
  }

  // Word tokens, plus a copy with every space removed (for "p o r n" style spacing).
  function scoreText(text) {
    const norm = normalize(text);
    if (!norm) return 0;
    const tokens = norm.split(' ');
    const squashed = norm.replace(/ /g, '');
    let score = 0;
    const hit = new Set();

    for (const term of STRONG) {
      if (hit.has(term)) continue;
      const inTokens = tokens.some((t) => t === term || (term.length >= 4 && t.startsWith(term)));
      const inSquashed = term.length >= 4 && squashed.includes(term);
      if (inTokens || inSquashed) { hit.add(term); score += 3; }
    }
    for (const word of MEDIUM) {
      if (tokens.includes(word)) { score += 2; }
    }
    for (const [a, b] of PHRASES) {
      for (let i = 0; i < tokens.length - 1; i++) {
        if (tokens[i] === a && tokens[i + 1] === b) { score += 2; break; }
      }
    }
    tokens.forEach((t, i) => {
      if (WEAK[t]) score += WEAK[t];
      // Access words near an explicit word make it a request for explicit material.
      const near = tokens.slice(Math.max(0, i - 3), i + 4);
      if (ACCESS.has(t) && near.some((x) => ANCHOR.has(x))) {
        score += 1;
      }
    });
    const care = tokens.filter((t) => CARE.has(t)).length;
    score -= Math.min(4, care * 2);
    const negated = (norm.match(NEGATED) || []).length;
    score -= Math.min(score, negated * 3);
    return score;
  }

  function scoreRaw(text) {
    return scoreText(text) + (AGE_GATE.test(String(text || '')) ? 2 : 0);
  }

  function textVerdict(text) {
    return scoreRaw(text) >= THRESHOLD ? 'yes' : 'no';
  }

  // Skin-coloured share of pixels on a 48 x 48 copy of the picture.
  function skinRatio(img) {
    const size = 48;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;
    let skin = 0;
    const total = size * size;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      if (r > 95 && g > 40 && b > 20 && max - min > 15 && Math.abs(r - g) > 15 && r > g && r > b) skin++;
    }
    return skin / total;
  }

  // A data: picture (as passed from the background worker). Resolves to yes, no or unreadable.
  function imageVerdict(dataUrl) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const ratio = skinRatio(img);
          resolve(ratio === null ? 'unreadable' : ratio >= SKIN_LIMIT ? 'yes' : 'no');
        } catch (e) {
          resolve('unreadable');
        }
      };
      img.onerror = () => resolve('unreadable');
      img.src = dataUrl;
    });
  }

  globalThis.SanityHeuristic = { scoreText: scoreRaw, textVerdict, imageVerdict, THRESHOLD, SKIN_LIMIT };
})();

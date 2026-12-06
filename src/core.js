// ============================================================================
//  core.js — random numbers, colours, glyph helpers
// ============================================================================

// ---------- seeded RNG ------------------------------------------------------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// R is swapped: seeded while the city is generated, Math.random afterwards
let R = Math.random;
// reseed R for one part of the city, so that changing one thing (time of day,
// weather) does not ripple through and change everything generated after it
function subSeed(W, key) { R = mulberry32((W.seed ^ hashStr(String(key))) >>> 0); }
function withRng(rng, fn) { const o = R; R = rng; try { return fn(); } finally { R = o; } }
const rnd = (a = 1, b) => (b === undefined ? R() * a : a + R() * (b - a));
const irnd = (a, b) => Math.floor(a + R() * (b - a + 1));
const pick = (arr) => arr[Math.floor(R() * arr.length)];
const chance = (p) => R() < p;
function wpick(list) { // [[weight, value], ...]
  let tot = 0; for (const it of list) tot += it[0];
  let r = R() * tot;
  for (const it of list) { r -= it[0]; if (r <= 0) return it[1]; }
  return list[list.length - 1][1];
}
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

// cheap 1D value noise (deterministic)
function hash1(n) { n = (n << 13) ^ n; return 1 - ((n * (n * n * 15731 + 789221) + 1376312589) & 0x7fffffff) / 1073741824; }
function noise1(x) { const i = Math.floor(x), f = x - i; const u = smooth(f); return lerp(hash1(i), hash1(i + 1), u); }

// ---------- colours -----------------------------------------------------------
// packed as 0xAABBGGRR so that a Uint32Array is directly an RGBA byte stream.
// alpha is NOT opacity — it is "emission": how much the cell glows (bloom).
function C(r, g, b, e = 0) { return ((e & 255) << 24 | (b & 255) << 16 | (g & 255) << 8 | (r & 255)) >>> 0; }
function hx(h, e = 0) {
  if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
  const n = parseInt(h.slice(1), 16);
  return C(n >> 16 & 255, n >> 8 & 255, n & 255, e);
}
const cR = (c) => c & 255, cG = (c) => (c >>> 8) & 255, cB = (c) => (c >>> 16) & 255, cE = (c) => c >>> 24;
function withE(c, e) { return ((c & 0xffffff) | ((e & 255) << 24)) >>> 0; }
function scaleC(c, k, e) {
  return C(Math.min(255, cR(c) * k), Math.min(255, cG(c) * k), Math.min(255, cB(c) * k), e === undefined ? cE(c) : e);
}
function mixC(a, b, t, e) {
  return C(cR(a) + (cR(b) - cR(a)) * t, cG(a) + (cG(b) - cG(a)) * t, cB(a) + (cB(b) - cB(a)) * t,
    e === undefined ? cE(a) + (cE(b) - cE(a)) * t : e);
}
function addC(a, b, k = 1) {
  return C(Math.min(255, cR(a) + cR(b) * k), Math.min(255, cG(a) + cG(b) * k), Math.min(255, cB(a) + cB(b) * k), cE(a));
}
function lum(c) { return (cR(c) * 0.3 + cG(c) * 0.59 + cB(c) * 0.11) / 255; }
function hsl(h, s, l, e = 0) {
  h = ((h % 360) + 360) % 360 / 360;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return C(f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255, e);
}

// ---------- glyph helpers ---------------------------------------------------------
const WIDE_RE = /[ᄀ-ᅟ⺀-〾ぁ-㏿㐀-䶿一-鿿ꥠ-꥿가-힣豈-﫿︰-﹏＀-｠￠-￦]/;
const isWide = (ch) => WIDE_RE.test(ch);
function textWidth(s) { let w = 0; for (const ch of s) w += isWide(ch) ? 2 : 1; return w; }

// horizontal mirror for sprites
const MIRROR = {};
(function () {
  const pairs = ['/\\', '()', '[]', '{}', '<>', '╭╮', '╰╯', '┌┐', '└┘', '├┤', '▌▐', '▖▗', '▘▝', '▙▟', '▛▜', '◖◗', 'db', 'pq',
    '⌐¬', '╱╲', '◤◥', '◣◢', '◀▶', '◁▷', '«»', '‹›', '⟨⟩', '╔╗', '╚╝', '╠╣', '┏┓', '┗┛', '◜◝', '◟◞', '↖↗', '↙↘', '←→', '⊂⊃', '◐◑', '`\'', '╘╛', '╒╕', '┍┑', '┕┙', '▏▕', '⎛⎞', '⎝⎠', 'ʃʅ', '⅃L', 'ᒥᒣ', '⌊⌋', '⌈⌉', '⊏⊐', '꜀꜂'];
  for (const p of pairs) { const a = [...p]; MIRROR[a[0]] = a[1]; MIRROR[a[1]] = a[0]; }
})();
function mirrorCh(c) {
  const m = MIRROR[c]; if (m) return m;
  const k = c.charCodeAt(0);
  if (k >= 0x2800 && k <= 0x28ff) { // braille: swap the two dot columns
    const b = k - 0x2800;
    const n = ((b & 1) << 3) | ((b & 2) << 3) | ((b & 4) << 3) | ((b & 8) >> 3) | ((b & 16) >> 3) | ((b & 32) >> 3) | ((b & 64) << 1) | ((b & 128) >> 1);
    return String.fromCharCode(0x2800 + n);
  }
  return c;
}

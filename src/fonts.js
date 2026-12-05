// ============================================================================
//  fonts.js — 5x7 bitmap font, text rasteriser and "big text" renderers
// ============================================================================

const FONT5x7 = (function () {
  const d = {
    A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [28, 18, 17, 17, 17, 18, 28],
    E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
    I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
    M: [17, 27, 21, 21, 17, 17, 17], N: [17, 17, 25, 21, 19, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
    Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
    U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17],
    Y: [17, 17, 17, 10, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
    0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31], 3: [31, 2, 4, 2, 1, 17, 14],
    4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14], 6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8],
    8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 2, 12],
    ' ': [0, 0, 0, 0, 0, 0, 0], '!': [4, 4, 4, 4, 4, 0, 4], '.': [0, 0, 0, 0, 0, 12, 12], '-': [0, 0, 0, 31, 0, 0, 0],
    ':': [0, 12, 12, 0, 12, 12, 0], '¥': [17, 10, 31, 4, 31, 4, 4], '%': [24, 25, 2, 4, 8, 19, 3], '&': [12, 18, 20, 8, 21, 18, 13],
    '/': [0, 1, 2, 4, 8, 16, 0], '♥': [0, 10, 31, 31, 14, 4, 0], '+': [0, 4, 4, 31, 4, 4, 0], ',': [0, 0, 0, 0, 12, 4, 8],
    '?': [14, 17, 1, 2, 4, 0, 4], "'": [12, 4, 8, 0, 0, 0, 0], '*': [0, 4, 21, 14, 21, 4, 0], '=': [0, 0, 31, 0, 31, 0, 0],
    '★': [4, 4, 31, 14, 14, 27, 17], '$': [4, 15, 20, 14, 5, 30, 4], '#': [10, 10, 31, 10, 31, 10, 10], '>': [8, 4, 2, 1, 2, 4, 8], '<': [2, 4, 8, 16, 8, 4, 2],
  };
  return d;
})();

// returns {w,h,px: Uint8Array} for 5x7 text, 1 column gap
function mask5x7(text, gap = 1) {
  text = text.toUpperCase();
  const chars = [...text];
  const w = chars.length * (5 + gap) - gap, h = 7;
  const px = new Uint8Array(Math.max(1, w) * h);
  chars.forEach((c, i) => {
    const g = FONT5x7[c] || FONT5x7['?'];
    for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++)
      if (g[y] & (1 << (4 - x))) px[y * w + i * (5 + gap) + x] = 1;
  });
  return { w, h, px };
}

// rasterise any text (incl. Japanese) with the browser font engine
const PIXEL_JP_FONT = '"DotGothic16",' + JP_FONT;
let _rc = null;
function rasterText(text, size, font = PIXEL_JP_FONT, thresh = 0.42, bold = false) {
  if (!_rc) { _rc = document.createElement('canvas'); _rc.ctx = _rc.getContext('2d', { willReadFrequently: true }); }
  const ctx = _rc.ctx;
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${font}`;
  const w = Math.max(1, Math.ceil(ctx.measureText(text).width) + 2), h = Math.ceil(size * 1.1) + 2;
  _rc.width = w; _rc.height = h;
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${font}`;
  ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  ctx.fillText(text, 1, h / 2 + 1);
  const img = ctx.getImageData(0, 0, w, h).data;
  const px = new Uint8Array(w * h);
  let minX = w, maxX = -1, minY = h, maxY = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (img[(y * w + x) * 4 + 3] > thresh * 255) {
    px[y * w + x] = 1; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  if (maxX < 0) return { w: 1, h: 1, px: new Uint8Array(1) };
  const cw = maxX - minX + 1, ch = maxY - minY + 1, out = new Uint8Array(cw * ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) out[y * cw + x] = px[(y + minY) * w + x + minX];
  return { w: cw, h: ch, px: out };
}
// vertical text (one character per line) rasterised char by char
function rasterVertical(text, size, font, thresh) {
  const ms = [...text].map((c) => rasterText(c, size, font, thresh));
  const w = Math.max(...ms.map((m) => m.w)), gap = Math.max(1, Math.round(size / 8));
  const h = ms.reduce((a, m) => a + m.h + gap, -gap);
  const px = new Uint8Array(w * h);
  let oy = 0;
  for (const m of ms) {
    const ox = Math.floor((w - m.w) / 2);
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.px[y * m.w + x]) px[(oy + y) * w + ox + x] = 1;
    oy += m.h + gap;
  }
  return { w, h, px };
}
const mget = (m, x, y) => (x >= 0 && y >= 0 && x < m.w && y < m.h ? m.px[y * m.w + x] : 0);

// --- renderers ---------------------------------------------------------------------
// half-block: each cell shows two vertical pixels. fgFn(x,y) may vary colour.
function drawMaskHalf(g, m, x0, y0, fg, bg, z) {
  const rows = Math.ceil(m.h / 2);
  const fgF = typeof fg === 'function' ? fg : () => fg;
  for (let r = 0; r < rows; r++) for (let x = 0; x < m.w; x++) {
    const t = mget(m, x, r * 2), b = mget(m, x, r * 2 + 1);
    if (!t && !b) { if (bg !== undefined) g.putZ(x0 + x, y0 + r, G_SPACE, undefined, bg, z || 0); continue; }
    const c = fgF(x, r);
    const ch = t && b ? '█' : t ? '▀' : '▄';
    g.putZ(x0 + x, y0 + r, G(ch), c, bg, z || 0);
  }
  return { w: m.w, h: rows };
}
// one cell per pixel, using a character (or a neon-tube box character)
function drawMaskTube(g, m, x0, y0, fg, bg, z, sx = 1) {
  const fgF = typeof fg === 'function' ? fg : () => fg;
  for (let y = 0; y < m.h; y++) for (let X = 0; X < m.w * sx; X++) {
    const x = Math.floor(X / sx);
    if (!mget(m, x, y)) { if (bg !== undefined) g.putZ(x0 + X, y0 + y, G_SPACE, undefined, bg, z || 0); continue; }
    const L = sx > 1 && X % sx ? 1 : mget(m, x - 1, y), Rr = sx > 1 && X % sx < sx - 1 ? 1 : mget(m, x + 1, y);
    const U = mget(m, x, y - 1), D = mget(m, x, y + 1);
    let ch;
    const k = (L ? 1 : 0) | (Rr ? 2 : 0) | (U ? 4 : 0) | (D ? 8 : 0);
    switch (k) {
      case 0: {
        const ur = mget(m, x + 1, y - 1) || mget(m, x - 1, y + 1), ul = mget(m, x - 1, y - 1) || mget(m, x + 1, y + 1);
        ch = ur && !ul ? '╱' : ul && !ur ? '╲' : '•'; break;
      }
      case 1: case 2: case 3: ch = '─'; break;
      case 4: case 8: case 12: ch = '│'; break;
      case 10: ch = '╭'; break; case 9: ch = '╮'; break; case 6: ch = '╰'; break; case 5: ch = '╯'; break;
      case 14: ch = '├'; break; case 13: ch = '┤'; break; case 11: ch = '┬'; break; case 7: ch = '┴'; break;
      default: ch = '┼';
    }
    g.putZ(x0 + X, y0 + y, G(ch), fgF(X, y), bg, z || 0);
  }
  return { w: m.w * sx, h: m.h };
}
// one cell per pixel with a fixed glyph (or glyph per lit/unlit)
function drawMaskChar(g, m, x0, y0, on, fgOn, off, fgOff, bg, z, sx = 1) {
  const gOn = G(on), gOff = off ? G(off) : -1;
  const fF = typeof fgOn === 'function' ? fgOn : () => fgOn;
  for (let y = 0; y < m.h; y++) for (let X = 0; X < m.w * sx; X++) {
    const v = mget(m, Math.floor(X / sx), y);
    if (v) g.putZ(x0 + X, y0 + y, gOn, fF(X, y), bg, z || 0);
    else if (gOff >= 0) g.putZ(x0 + X, y0 + y, gOff, fgOff, bg, z || 0);
    else if (bg !== undefined) g.putZ(x0 + X, y0 + y, G_SPACE, undefined, bg, z || 0);
  }
  return { w: m.w * sx, h: m.h };
}
// braille: 2x4 pixels per cell — very fine text
function drawMaskBraille(g, m, x0, y0, fg, bg, z) {
  const cw = Math.ceil(m.w / 2), ch = Math.ceil(m.h / 4);
  for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
    let bits = 0;
    const px = cx * 2, py = cy * 4;
    if (mget(m, px, py)) bits |= 1; if (mget(m, px, py + 1)) bits |= 2; if (mget(m, px, py + 2)) bits |= 4;
    if (mget(m, px + 1, py)) bits |= 8; if (mget(m, px + 1, py + 1)) bits |= 16; if (mget(m, px + 1, py + 2)) bits |= 32;
    if (mget(m, px, py + 3)) bits |= 64; if (mget(m, px + 1, py + 3)) bits |= 128;
    if (bits) g.putZ(x0 + cx, y0 + cy, BRAILLE + bits, fg, bg, z || 0);
    else if (bg !== undefined) g.putZ(x0 + cx, y0 + cy, G_SPACE, undefined, bg, z || 0);
  }
  return { w: cw, h: ch };
}

// a braille "dot canvas" for drawing fine lines / particles onto a grid
class Dots {
  constructor(g) { this.g = g; this.W = g.w * 2; this.H = g.h * 4; }
  plot(px, py, col, z = 0) {
    px |= 0; py |= 0;
    if (px < 0 || py < 0 || px >= this.W || py >= this.H) return;
    const cx = px >> 1, cy = py >> 2, g = this.g, i = cy * g.w + cx;
    if (g.z[i] > z) return;
    const bit = [[1, 8], [2, 16], [4, 32], [64, 128]][py & 3][px & 1];
    const cur = g.ch[i];
    const bits = cur >= BRAILLE && cur < BRAILLE + 256 ? cur - BRAILLE : 0;
    g.ch[i] = BRAILLE + (bits | bit);
    if (col !== undefined) g.fg[i] = col;
  }
  line(x0, y0, x1, y1, col, z) {
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), n = Math.max(dx, dy, 1);
    for (let i = 0; i <= n; i++) this.plot(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), col, z);
  }
}

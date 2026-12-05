// ============================================================================
//  sprite.js — tiny template sprites (chars + colour keys), auto-mirrored
// ============================================================================
// A sprite is two blocks of text with the same shape: the characters, and a
// key per character that picks a colour from a palette at draw time.
// key ' ' = transparent. A space char with a key = opaque cell (bg of palette).

function spr(chars, keys) {
  const strip = (s) => { const L = s.split('\n'); if (L[0].trim() === '') L.shift(); if (L.length && L[L.length - 1].trim() === '') L.pop(); return L; };
  const cr = strip(chars).map((r) => [...r]), kr = strip(keys).map((r) => [...r]);
  const h = cr.length, w = Math.max(...cr.map((r) => r.length), ...kr.map((r) => r.length));
  const cells = [], mcells = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = (kr[y] && kr[y][x]) || ' ';
    if (k === ' ') continue;
    const c = (cr[y] && cr[y][x]) || ' ';
    cells.push({ x, y, g: G(c), k: k.charCodeAt(0), sp: c === ' ' });
    mcells.push({ x: w - 1 - x, y, g: G(mirrorCh(c)), k: k.charCodeAt(0), sp: c === ' ' });
  }
  return { w, h, cells, mcells };
}
// palette: { key: [fg, bg?] }  -> array by char code
function pal(obj) {
  const p = [];
  for (const k in obj) { const v = obj[k]; p[k.charCodeAt(0)] = Array.isArray(v) ? v : [v, undefined]; }
  return p;
}
// x,y = top-left. flip mirrors horizontally. light scales colours.
function drawSpr(g, s, x, y, p, flip, light = 1, z) {
  const cells = flip ? s.mcells : s.cells;
  x = Math.round(x); y = Math.round(y);
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i], e = p[c.k];
    if (!e) continue;
    let f = e[0], b = e[1];
    if (light !== 1) { if (f !== undefined && cE(f) < 128) f = scaleC(f, light); if (b !== undefined && cE(b) < 128) b = scaleC(b, light); }
    if (c.sp) { if (b === undefined) continue; if (z !== undefined) g.putZ(x + c.x, y + c.y, G_SPACE, f, b, z); else g.put(x + c.x, y + c.y, G_SPACE, f, b); }
    else if (z !== undefined) g.putZ(x + c.x, y + c.y, c.g, f, b, z);
    else g.put(x + c.x, y + c.y, c.g, f, b);
  }
}

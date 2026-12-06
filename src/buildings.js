// ============================================================================
//  buildings.js — building shells, upper floors, roofs, signs (static + animated)
// ============================================================================

const MATERIALS = [
  { n: 'concrete', c: '#8a8c92', tex: 'speck' }, { n: 'beige', c: '#b8a68c', tex: 'tile' }, { n: 'white', c: '#c8c6c0', tex: 'tile' },
  { n: 'brick', c: '#8c5a46', tex: 'brick' }, { n: 'dark', c: '#55585f', tex: 'speck' }, { n: 'bluegray', c: '#617082', tex: 'siding' },
  { n: 'olive', c: '#7d7b5e', tex: 'speck' }, { n: 'showa', c: '#a88a82', tex: 'tile' }, { n: 'green', c: '#6c8a7c', tex: 'tile' },
  { n: 'steel', c: '#6c7480', tex: 'siding' }, { n: 'cream', c: '#c4b89a', tex: 'speck' }, { n: 'char', c: '#3c3c44', tex: 'siding' },
];
function makeMaterial(T) {
  const m = pick(MATERIALS);
  const base = hx(m.c);
  const k = 0.2 + T.dark * 0.16;
  const bg = scaleC(base, k * rnd(0.85, 1.1), 0);
  return { n: m.n, tex: m.tex, bg, tc: scaleC(base, k * 1.35, 0), dk: scaleC(base, k * 0.6, 0), lt: scaleC(base, k * 1.7, 0), cap: scaleC(base, k * 2.1, 0) };
}

// --- tiny helpers bound to the static grid -------------------------------------
function S(W) { return W.sg; }
function wall(W, b, x, y) { // reset a cell to bare wall
  const g = W.sg; if (!g.inb(x, y)) return;
  const i = y * g.w + x, m = b.mat;
  g.ch[i] = 0; g.bg[i] = m.bg; g.fg[i] = m.tc;
}

function genBuildingShell(W, b) {
  const g = W.sg, L = W.L, m = b.mat;
  for (let y = b.top; y <= L.base; y++) {
    for (let x = b.x0; x < b.x1; x++) {
      if (!g.inb(x, y)) continue;
      const i = y * g.w + x;
      const vy = (y - b.top) / Math.max(1, L.base - b.top);
      g.ch[i] = 0; g.bg[i] = scaleC(m.bg, 0.9 + vy * 0.15, 0); g.fg[i] = m.tc; g.z[i] = Z_BLD;
      // texture
      const lx = x - b.x0;
      let ch = 0;
      if (m.tex === 'speck') { if (hash1(x * 17 + y * 131) > 0.86) ch = G(hash1(x + y * 3) > 0 ? '.' : ','); }
      else if (m.tex === 'tile') { if (y % 2 === 0 && lx % 4 === 0) ch = G('·'); }
      else if (m.tex === 'brick') { if ((lx + (y % 2) * 2) % 4 === 0) ch = G('╷'); else if (y % 2 === 0) ch = G('_'); }
      else if (m.tex === 'siding') { if (lx % 2 === 0) ch = G('│'); }
      if (ch) { g.ch[i] = ch; g.fg[i] = scaleC(m.bg, 1.25, 0); }
    }
    // edge shading for depth
    if (g.inb(b.x0, y)) { const i = y * g.w + b.x0; g.ch[i] = G('▌'); g.fg[i] = m.lt; }
    if (g.inb(b.x1 - 1, y)) { const i = y * g.w + b.x1 - 1; g.ch[i] = G('▐'); g.fg[i] = m.dk; }
  }
  // parapet cap
  for (let x = b.x0; x < b.x1; x++) {
    if (!g.inb(x, b.top)) continue;
    const i = b.top * g.w + x;
    g.ch[i] = G('▄'); g.fg[i] = m.cap; g.bg[i] = skyColor(W.T, b.top, 0, L.gTop + 4); g.z[i] = Z_BLD;
    if (g.inb(x, b.top + 1)) { const j = (b.top + 1) * g.w + x; g.ch[j] = G('▀'); g.fg[j] = m.dk; }
  }
}

// --- windows ------------------------------------------------------------------
const WIN_LIGHTS = [[5, '#f0b866'], [3, '#ffd89a'], [2, '#d8e8ff'], [1, '#b0ffe0'], [1, '#ffb0c8'], [1, '#9ab0ff']];
function drawWindow(W, b, x, y, w, h, o = {}) {
  const g = W.sg, m = b.mat;
  const frame = o.frame || scaleC(hx('#9aa0a8'), 0.42 + W.T.dark * 0.2, 0);
  const day = W.T.time === 'day';
  let lit = o.lit !== undefined ? o.lit : chance(W.T.time === 'late' ? 0.3 : day ? 0.1 : 0.55);
  const rDay = o.lit !== undefined ? R() : 1; // drawn whatever the time, so the street stays the same
  if (day && o.lit && rDay < 0.75) lit = false; // offices and shops keep fewer lights on by day
  const lc = hx(o.light || wpick(WIN_LIGHTS));
  // by day unlit glass reflects the sky
  const inside = lit ? scaleC(lc, rnd(0.45, 0.75), irnd(55, 85)) : day ? hx(W.T.weather === 'rain' || W.T.weather === 'snow' ? '#1c2028' : '#18263a') : hx('#090c15');
  // frame
  for (let i = 0; i < w; i++) { g.put(x + i, y, G(i === 0 ? '┌' : i === w - 1 ? '┐' : '─'), frame, m.bg); g.put(x + i, y + h - 1, G(i === 0 ? '└' : i === w - 1 ? '┘' : '─'), frame, m.bg); }
  for (let j = 1; j < h - 1; j++) { g.put(x, y + j, G('│'), frame, m.bg); g.put(x + w - 1, y + j, G('│'), frame, m.bg); }
  // glass
  const style = o.style || wpick([[4, 'curtain'], [2, 'blind'], [2, 'plain'], [1, 'sash'], [1, 'frosted'], [1, 'plants']]);
  const cc = scaleC(hx(pick(['#c86464', '#6a8ac8', '#e0d0a0', '#8ac08a', '#d0a0d0', '#e8e8e8', '#c89a5a'])), lit ? 0.9 : 0.25, lit ? 25 : 0);
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
    let ch = ' ', fc = inside;
    if (!lit && style !== 'frosted') {
      if ((i + j) === Math.floor(w * 0.6) || (i + j) === Math.floor(w * 0.6) + 1) { ch = '╱'; fc = hx(day ? '#3a4c66' : '#1d2436'); }
    } else if (style === 'curtain') {
      const open = o.open !== undefined ? o.open : 0.35;
      if (i <= Math.ceil((w - 2) * open / 2) || i >= w - 1 - Math.ceil((w - 2) * open / 2)) { ch = '░'; fc = cc; }
      if (ch !== ' ' && i % 2) ch = '▒';
    } else if (style === 'blind') { if (j % 1 === 0) { ch = '═'; fc = scaleC(inside, 1.4, cE(inside)); } }
    else if (style === 'sash') { if (i === Math.floor(w / 2)) { ch = '│'; fc = frame; } }
    else if (style === 'frosted') { ch = '░'; fc = lit ? scaleC(inside, 1.5, 40) : hx('#202634'); }
    else if (style === 'plants' && j === h - 2) { ch = pick(['♣', '♠', '¥', 'ψ', '*']); fc = hx('#3a8a4a', lit ? 20 : 0); }
    g.put(x + i, y + j, G(ch), fc, inside);
  }
  if (lit && o.tv) W.decor.push(new TVGlow(x + 1, y + 1, w - 2, h - 2, inside));
  const win = { x: x + 1, y: y + 1, w: w - 2, h: h - 2, lit, inside, style };
  if (lit && style !== 'frosted' && style !== 'blind') W.litWindows.push(win);
  // sill
  if (o.sill !== false) for (let i = -1; i <= w; i++) g.put(x + i, y + h, G('▀'), m.lt);
  return win;
}

function drawAC(W, b, x, y) {
  const g = W.sg;
  const c = scaleC(hx('#d8d8d0'), 0.32 + W.T.dark * 0.15, 0), d = scaleC(c, 0.55, 0);
  g.text(x, y, '▄▄▄▄▄▄', c);
  g.put(x, y + 1, G('▐'), c, d); g.text(x + 1, y + 1, '≡≡', scaleC(c, 0.8, 0), d); g.put(x + 3, y + 1, G('◖'), c, d); g.put(x + 4, y + 1, G('◗'), c, d); g.put(x + 5, y + 1, G('▌'), c, d);
  g.text(x, y + 2, '▀▀▀▀▀▀', c);
  W.decor.push(new Fan(x + 3, y + 1, c, d));
  // drain pipe
  if (chance(0.5)) for (let j = y + 3; j < y + irnd(4, 9); j++) g.put(x + 5, j, G('│'), d);
}

class Fan {
  constructor(x, y, c, d) { this.x = x; this.y = y; this.c = c; this.d = d; this.sp = rnd(6, 14); }
  draw(g, t) { const f = Math.floor(t * this.sp) % 4; g.put(this.x, this.y, G('◖'), this.c); g.put(this.x + 1, this.y, G('×+×+'[f] === '+' ? '+' : '×'), this.c); }
}
class TVGlow {
  constructor(x, y, w, h, base) { this.x = x; this.y = y; this.w = w; this.h = h; this.base = base; this.ph = rnd(0, 100); }
  draw(g, t) {
    const k = 0.75 + 0.35 * Math.abs(noise1(t * 3 + this.ph)), hue = 200 + 60 * noise1(t * 0.4 + this.ph);
    const c = mixC(this.base, hsl(hue, 0.6, 0.45, 70), 0.6 * k);
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) { const idx = (this.y + j) * g.w + this.x + i; if (this.x + i >= 0 && this.x + i < g.w) g.bg[idx] = c; }
  }
}

// silhouettes walking past lit windows, lights switching on/off
class WindowLife {
  constructor(W) { this.W = W; this.acts = []; this.timer = rnd(1, 4); }
  draw(g, t, dt) {
    const W = this.W;
    this.timer -= dt;
    if (this.timer < 0 && W.litWindows.length) {
      this.timer = rnd(0.5, 3);
      const win = pick(W.litWindows);
      if (!this.acts.find((a) => a.win === win) && win.w >= 3 && win.h >= 3) {
        const dir = chance(0.5) ? 1 : -1;
        this.acts.push({ win, x: dir > 0 ? -2 : win.w + 1, dir, sp: rnd(1.2, 3), stop: chance(0.4) ? rnd(0.3, 0.7) * win.w : -99, wait: rnd(2, 6), col: scaleC(win.inside, 0.35, 0) });
      }
    }
    for (const a of this.acts) {
      const w = a.win;
      if (Math.abs(a.x - a.stop) < 0.3 && a.wait > 0) a.wait -= dt; else a.x += a.dir * a.sp * dt;
      const hx0 = Math.round(a.x);
      // head + shoulders silhouette (bottom-anchored inside the window)
      const rows = Math.min(w.h, 4);
      for (let j = 0; j < rows; j++) {
        const yy = w.y + w.h - rows + j;
        const span = j === 0 ? [0] : j === 1 ? [0] : [-1, 0, 1];
        for (const s of span) {
          const xx = hx0 + s; if (xx < 0 || xx >= w.w) continue;
          g.put(w.x + xx, yy, G(j === 0 ? '▄' : '█'), a.col);
        }
      }
    }
    this.acts = this.acts.filter((a) => a.x > -3 && a.x < a.win.w + 3);
  }
}

// --- upper floors -----------------------------------------------------------------
function genFloor(W, b, fy, fh, fi) {
  const g = W.sg, m = b.mat, T = W.T;
  // slab line
  for (let x = b.x0 + 1; x < b.x1 - 1; x++) g.put(x, fy, G('▔'), m.lt);
  const inner = b.w - 4, x0 = b.x0 + 2;
  const use = b.uses[fi];
  if (use === 'skip') return;
  if (use === 'res' || use === 'biz') {
    const ww = b.winW, wh = Math.min(fh - 4, 6), gap = b.winGap;
    const n = Math.max(1, Math.floor((inner + gap) / (ww + gap)));
    const off = x0 + Math.floor((inner - (n * ww + (n - 1) * gap)) / 2);
    const tenant = use === 'biz' ? pick(FLOOR_TENANTS) : null;
    const tc = tenant ? pick([hx('#ffffff', 120), hx('#ffe060', 140), hx('#ff6a6a', 140), hx('#80e0ff', 130)]) : 0;
    const litFloor = use === 'biz' ? chance(0.8) : undefined;
    for (let k = 0; k < n; k++) {
      const wx = off + k * (ww + gap);
      const win = drawWindow(W, b, wx, fy + 2, ww, wh, { lit: litFloor, style: use === 'biz' ? pick(['plain', 'blind', 'frosted']) : undefined, tv: use === 'res' && chance(0.12) });
      if (use === 'res' && chance(0.3) && gap >= 6) drawAC(W, b, wx + ww + 1, fy + 3 + irnd(0, 2));
      if (tenant && k === 0) {
        // vinyl lettering across the first window(s)
        const txt = tenant.length <= 3 && chance(0.5) ? tenant + ' ' + (fi + 2) + 'F' : tenant;
        const tw = textWidth(txt);
        const ty = fy + 2 + Math.floor(wh / 2);
        const tx = wx + 1;
        if (tw <= n * (ww + gap) - 2) g.text(tx, ty, txt, tc);
      }
    }
  } else if (use === 'office') {
    const lit = chance(W.T.time === 'day' ? 0.25 : 0.6);
    const lc = lit ? hx(pick(['#dfeaff', '#eef4ff', '#fff2d8']), 0) : 0;
    for (let j = fy + 2; j < fy + fh - 1; j++) for (let x = x0; x < x0 + inner; x++) {
      const mull = (x - x0) % b.mullion === 0;
      if (mull) { g.put(x, j, G('│'), m.lt, m.dk); continue; }
      if (lit) {
        const row = j - fy - 2;
        let ch = ' ', fc = scaleC(lc, 0.5, 0);
        if (row === 0 && (x % 6 < 4)) { ch = '▀'; fc = withE(lc, 230); }
        else if (j === fy + fh - 2 && hash1(x * 7 + j) > 0.3) { ch = pick(['▄', '▂', '▖', '▗']); fc = hx('#26303e'); }
        else if (j === fy + fh - 3 && hash1(x * 3 + j * 5) > 0.75) { ch = '▪'; fc = hx('#6aa0ff', 90); }
        g.put(x, j, G(ch), fc, scaleC(lc, 0.36, 60));
      } else {
        if (T.time === 'day') g.put(x, j, G((x + j) % 9 === 0 ? '╱' : ' '), hx('#40526c'), hx(j === fy + 2 ? '#22324a' : '#1a283c'));
        else g.put(x, j, G((x + j) % 9 === 0 ? '╱' : ' '), hx('#1c2436'), hx('#0b1020'));
      }
    }
    if (lit) for (let x = x0; x < x0 + inner; x++) if ((x - x0) % b.mullion) W.litWindows.length < 400 && 0;
  } else if (use === 'balcony') {
    const ww = inner;
    // sliding doors behind
    drawWindow(W, b, x0, fy + 1, ww, fh - 2, { style: pick(['curtain', 'curtain', 'blind', 'plain']), sill: false, open: rnd(0.1, 0.8) });
    // railing
    const ry = fy + fh - 3, rc = scaleC(hx('#b0b4b8'), 0.38 + T.dark * 0.2, 0);
    for (let x = x0 - 1; x <= x0 + ww; x++) { g.put(x, ry, G('━'), rc); g.put(x, ry + 1, G((x - x0) % 2 ? '┃' : ' '), rc); g.put(x, ry + 2, G('━'), rc); }
    // laundry on a pole
    if (chance(0.7)) {
      const py = fy + 2;
      for (let x = x0 + 1; x < x0 + ww - 1; x++) g.put(x, py, G('─'), scaleC(rc, 0.9, 0));
      let lx = x0 + 2;
      while (lx < x0 + ww - 4) {
        const c = scaleC(hx(pick(CLOTH)), 0.45 + T.dark * 0.3, 0);
        const it = pick(['shirt', 'towel', 'sock', 'pants', 'none', 'none']);
        if (it === 'shirt') { g.text(lx, py + 1, '▟█▙', c); g.text(lx + 1, py + 2, '█', c); lx += 4; }
        else if (it === 'towel') { g.put(lx, py + 1, G('█'), c); g.put(lx, py + 2, G('█'), c); g.put(lx, py + 3, G('▀'), c); lx += 2; }
        else if (it === 'sock') { g.put(lx, py + 1, G('▌'), c); g.put(lx, py + 2, G('▙'), c); lx += 2; }
        else if (it === 'pants') { g.put(lx, py + 1, G('█'), c); g.put(lx + 1, py + 1, G('█'), c); g.put(lx, py + 2, G('▌'), c); g.put(lx + 1, py + 2, G('▐'), c); g.put(lx, py + 3, G('▌'), c); g.put(lx + 1, py + 3, G('▐'), c); lx += 3; }
        else lx += irnd(1, 3);
      }
    }
    // futon or plants on railing
    if (chance(0.3)) { const fx = x0 + irnd(1, Math.max(1, ww - 8)); const fc = scaleC(hx(pick(['#e0e0f0', '#f0c8d0', '#a8c8f0', '#f0e0a0'])), 0.5 + T.dark * 0.2, 0); for (let i = 0; i < 7; i++) { g.put(fx + i, ry, G('▄'), fc); g.put(fx + i, ry + 1, G(i % 2 ? '▒' : '█'), fc); } }
    for (let x = x0; x < x0 + ww; x++) if (chance(0.12)) g.put(x, ry - 1, G(pick(['♣', 'ψ', '♠', '*'])), hx('#3a7a3a'));
  } else if (use === 'billboard') {
    genBillboard(W, b.x0 + 2, fy + 1, b.w - 4, fh - 1, 'wall', b);
  } else if (use === 'led') {
    const sw = b.w - 4, sh = fh * 2 - 2;
    W.decor.push(new LedScreen(W, b.x0 + 2, fy - fh + 1, sw, sh));
    W.adSlots.push({ kind: 'led', b, x: b.x0 + 2, y: fy - fh + 1, w: sw, h: sh });
  }
}

// --- roof -------------------------------------------------------------------------
function genRoof(W, b) {
  const g = W.sg, T = W.T, L = W.L;
  const y = b.top - 1;
  if (y < 2) return;
  const metal = scaleC(hx('#a0a4a8'), 0.3 + T.dark * 0.15, 0), dk = scaleC(metal, 0.6, 0);
  let x = b.x0 + irnd(1, 4);
  const items = [];
  if (chance(0.45) && b.w > 20) items.push('tank');
  if (chance(0.55)) items.push('antenna');
  if (chance(0.35)) items.push('rail');
  if (chance(0.3)) items.push('shed');
  if (chance(0.35)) items.push('ac');
  const put = (xx, yy, ch, c) => { if (g.inb(xx, yy)) { g.put(xx, yy, G(ch), c); g.z[yy * g.w + xx] = Z_BLD; } };
  if (items.includes('rail')) for (let i = b.x0 + 1; i < b.x1 - 1; i++) { put(i, y, (i - b.x0) % 3 === 0 ? '╥' : '─', dk); }
  for (const it of shuffle(items.filter((i) => i !== 'rail'))) {
    if (x > b.x1 - 6) break;
    if (it === 'tank') {
      const c = scaleC(hx(pick(['#c8c0a8', '#a8b8c8', '#d0d0d0'])), 0.32 + T.dark * 0.15, 0);
      put(x, y - 3, '▗', c); for (let i = 1; i < 6; i++) put(x + i, y - 3, '▄', c); put(x + 6, y - 3, '▖', c);
      for (let i = 0; i < 7; i++) { put(x + i, y - 2, '█', c); put(x + i, y - 1, i === 0 || i === 6 ? '▐' : '▀', i % 3 ? c : dk); }
      put(x + 1, y, '╱', dk); put(x + 5, y, '╲', dk); put(x + 3, y, '│', dk);
      x += 9;
    } else if (it === 'antenna') {
      const h = irnd(3, 7);
      for (let j = 0; j < h; j++) put(x, y - j, '│', dk);
      put(x - 1, y - h + 1, '─', dk); put(x + 1, y - h + 1, '─', dk);
      put(x - 2, y - h + 2, '╶', dk); put(x + 2, y - h + 2, '╴', dk);
      if (b.top < L.gTop - 30) W.avLights.push({ x, y: y - h, sp: rnd(1.5, 2.5), ph: rnd(0, 6) });
      x += 4;
    } else if (it === 'shed') {
      const w = irnd(5, 9);
      for (let j = 0; j < 3; j++) for (let i = 0; i < w; i++) put(x + i, y - j, j === 2 ? '▄' : '█', j === 2 ? metal : b.mat.lt);
      put(x + 1, y, '▐', dk); put(x + 2, y, '▌', dk);
      x += w + 2;
    } else if (it === 'ac') {
      for (let k = 0; k < irnd(1, 3); k++) { put(x, y, '▐', metal); put(x + 1, y, '◍', dk); put(x + 2, y, '▌', metal); x += 4; }
      x += 1;
    }
  }
  // rooftop billboard / neon letters
  if (b.roofSign === 'billboard') {
    const bw = Math.min(b.w - 4, irnd(18, 40)), bh = irnd(6, 9);
    const bx = b.x0 + Math.floor((b.w - bw) / 2), by = y - bh - 2;
    if (by > 2) {
      // scaffold
      for (let j = by + bh; j <= y; j++) for (let i = 1; i < bw; i += 5) { put(bx + i, j, j % 2 ? '╳' : '┼', dk); }
      genBillboard(W, bx, by, bw, bh, 'roof', b);
    }
  } else if (b.roofSign === 'neon') {
    const word = pick(['HOTEL', 'BAR', 'GAME', 'BEER', 'SAKE', 'LOVE', 'CLUB', 'ホテル', 'カラオケ', '居酒屋', '酒', 'NOODLE', 'JAZZ', 'SUSHI', 'KARAOKE']);
    const jp = isWide(word[0]);
    const m = jp ? rasterText(word, 14, PIXEL_JP_FONT) : mask5x7(word);
    const mode = jp ? 'half' : pick(['tube', 'half']);
    const mw = m.w, mh = mode === 'half' ? Math.ceil(m.h / 2) : m.h;
    if (mw <= b.w + 6) {
      const sx = b.x0 + Math.floor((b.w - mw) / 2), sy = y - mh - 1;
      if (sy > 2) {
        for (let i = 2; i < mw; i += 6) for (let j = sy + mh; j <= y; j++) put(sx + i, j, '│', dk);
        W.decor.push(new NeonText(sx, sy, m, mode, randNeon(), { z: Z_BLD - 1, setZ: true, W }));
      }
    }
  }
}

// --- billboards --------------------------------------------------------------------
function genBillboard(W, x, y, w, h, where, b) {
  const g = W.sg;
  if (w < 10 || h < 4) return;
  W.adSlots.push({ kind: where, b, x, y, w, h }); // podspace may take this spot later
  const style = pick(['text', 'text', 'gradient', 'drink', 'face']);
  const hue = rnd(0, 360);
  const bgc = hsl(hue, rnd(0.5, 0.9), rnd(0.35, 0.55), 110);
  const fgc = lum(bgc) > 0.45 ? hx('#101010', 0) : hx('#ffffff', 200);
  const put = (xx, yy, ch, f, b) => { if (g.inb(xx, yy)) { g.put(xx, yy, G(ch), f, b); g.z[yy * g.w + xx] = Z_BLD; } };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let b = bgc;
    if (style === 'gradient') b = hsl(hue + i * 3, 0.8, 0.3 + 0.25 * (j / h), 110);
    put(x + i, y + j, ' ', fgc, b);
  }
  // frame
  const fr = hx('#2a2a30');
  for (let i = 0; i < w; i++) { put(x + i, y, '▀', fr); put(x + i, y + h - 1, '▄', fr); }
  // spotlights below
  if (where === 'roof') for (let i = 3; i < w - 2; i += 8) put(x + i, y + h, '▲', hx('#fff6d0', 255));
  const word = chance(0.5) ? pick(BB_TEXT) : pick(BB_JP);
  const jp = isWide(word[0]);
  if (h >= 7) {
    const m = jp ? rasterText(word, 12, PIXEL_JP_FONT) : mask5x7(word);
    if (m.w <= w - 2) {
      const mh = Math.ceil(m.h / 2);
      const sx = style === 'drink' || style === 'face' ? x + 2 : x + Math.floor((w - m.w) / 2), sy = y + Math.floor((h - mh) / 2);
      drawMaskHalf(g, m, sx, sy, fgc, undefined, Z_BLD);
    } else g.text(x + 2, y + Math.floor(h / 2), word, fgc);
  } else {
    g.text(x + Math.floor((w - textWidth(word)) / 2), y + Math.floor(h / 2), word, fgc);
  }
  if (style === 'drink' && w > 24) { // a can
    const cx = x + w - 8, cy = y + 1, cc = hsl(hue + 180, 0.8, 0.55, 120);
    for (let j = 0; j < h - 2; j++) for (let i = 0; i < 4; i++) put(cx + i, cy + j, j === 0 ? '▄' : '█', j === 0 ? hx('#d0d0d0') : cc);
    put(cx + 1, cy + Math.floor(h / 2), '★', hx('#ffffff', 200), cc);
  } else if (style === 'face' && w > 24) {
    const cx = x + w - 10, cy = y + Math.floor(h / 2) - 2;
    const fc = hx('#ffe0c0', 120);
    put(cx + 1, cy, '▄', fc); put(cx + 2, cy, '▄', fc); put(cx + 3, cy, '▄', fc); put(cx + 4, cy, '▄', fc);
    for (let i = 0; i < 6; i++) { put(cx + i, cy + 1, '█', fc); put(cx + i, cy + 2, '█', fc); }
    put(cx + 1, cy + 1, '•', hx('#202020'), fc); put(cx + 4, cy + 1, '•', hx('#202020'), fc); put(cx + 2, cy + 2, '‿', hx('#c02020'), fc); put(cx + 3, cy + 2, '‿', hx('#c02020'), fc);
    for (let i = 1; i < 5; i++) put(cx + i, cy + 3, '▀', fc);
  }
}

// --- animated signs ----------------------------------------------------------------
// neon text from a mask; modes tube | half | char
class NeonText {
  constructor(x, y, m, mode, col, o = {}) {
    this.x = x; this.y = y; this.m = m; this.mode = mode; this.col = col; this.o = o;
    this.fx = o.fx || wpick([[6, 'steady'], [2, 'faulty'], [1.5, 'blink'], [1.2, 'seq'], [1, 'rainbow'], [1.4, 'pulse'], [0.8, 'dual']]);
    this.col2 = randNeon();
    this.ph = rnd(0, 100);
    this.letters = o.letters || Math.max(1, Math.round(m.w / 6));
    this.badLetter = irnd(0, this.letters - 1);
    this.drop = 0;
    if (o.setZ && o.W) { const mh = mode === 'half' ? Math.ceil(m.h / 2) : m.h; o.W.sg.setZ(x, y, m.w, mh, Z_BLD); }
  }
  draw(g, t, dt) {
    const fx = this.fx, m = this.m;
    let k = 1;
    if (fx === 'faulty') {
      this.drop -= dt;
      if (this.drop <= 0 && chance(dt * 0.6)) this.drop = rnd(0.05, 0.6);
      k = this.drop > 0 ? (Math.sin(t * 60) > 0 ? 0.15 : 0.7) : 0.95 + 0.05 * Math.sin(t * 50);
    } else if (fx === 'blink') k = (Math.floor((t + this.ph) * 1.2) % 2) ? 1 : 0.12;
    else if (fx === 'pulse') k = 0.55 + 0.45 * Math.sin((t + this.ph) * 2.2);
    const off = scaleC(this.col, 0.22, 0);
    const lw = m.w / this.letters;
    const seqN = Math.floor((t + this.ph) * 3) % (this.letters + 4);
    const colF = (x) => {
      const li = Math.min(this.letters - 1, Math.floor(x / lw));
      let c = this.col, kk = k;
      if (fx === 'rainbow') c = hsl((x * 6 - t * 120 + this.ph * 10) % 360, 1, 0.62, 255);
      else if (fx === 'dual') c = (li + Math.floor(t * 1.5)) % 2 ? this.col : this.col2;
      else if (fx === 'seq') kk = li < seqN || seqN >= this.letters ? (seqN >= this.letters + 2 && (Math.floor(t * 8) % 2) ? 0.12 : 1) : 0.12;
      else if (fx === 'faulty' && li !== this.badLetter) kk = 0.97;
      if (kk < 0.2) return off;
      return scaleC(c, 0.6 + 0.4 * kk, Math.floor(255 * kk));
    };
    const z = this.o.z !== undefined ? this.o.z : 0;
    if (this.mode === 'tube') drawMaskTube(g, m, this.x, this.y, (x) => colF(x), undefined, z, this.o.sx || 1);
    else if (this.mode === 'half') drawMaskHalf(g, m, this.x, this.y, (x) => colF(x), undefined, z);
    else drawMaskChar(g, m, this.x, this.y, this.o.ch || '█', (x) => colF(x), null, 0, undefined, z, this.o.sx || 1);
  }
}

// a scrolling LED dot-matrix ticker
class LedTicker {
  constructor(x, y, w, text, col, o = {}) {
    this.x = x; this.y = y; this.w = w; this.col = col; this.o = o;
    this.jp = isWide(text[0]);
    this.mode = o.mode || (this.jp ? 'half' : 'char');
    this.m = this.jp ? rasterText(text, 12, PIXEL_JP_FONT) : mask5x7(text);
    this.h = this.mode === 'half' ? Math.ceil(this.m.h / 2) : this.mode === 'braille' ? 2 : 7;
    this.sp = o.sp || rnd(6, 12);
    this.dim = scaleC(col, 0.16, 0);
  }
  draw(g, t) {
    const m = this.m, total = m.w + this.w;
    const off = Math.floor((t * this.sp) % total) - this.w;
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const mx = i + off;
      if (this.mode === 'char') {
        const on = mget(m, mx, j);
        g.put(this.x + i, this.y + j, G(on ? '●' : '·'), on ? this.col : this.dim, hx('#050505'));
      } else if (this.mode === 'half') {
        const a = mget(m, mx, j * 2), b = mget(m, mx, j * 2 + 1);
        g.put(this.x + i, this.y + j, G(a && b ? '█' : a ? '▀' : b ? '▄' : '·'), a || b ? this.col : this.dim, hx('#050505'));
      }
    }
  }
}

// chasing light bulbs around a rectangle
class Bulbs {
  constructor(x, y, w, h, col, o = {}) { this.x = x; this.y = y; this.w = w; this.h = h; this.col = col; this.sp = rnd(5, 12); this.pat = irnd(0, 2); this.o = o; this.pts = [];
    for (let i = 0; i < w; i += 2) { this.pts.push([x + i, y]); }
    for (let j = 1; j < h; j++) if (j % 1 === 0) this.pts.push([x + w - 1, y + j]);
    for (let i = w - 1; i >= 0; i -= 2) this.pts.push([x + i, y + h - 1]);
    for (let j = h - 2; j > 0; j--) this.pts.push([x, y + j]);
  }
  draw(g, t) {
    const n = Math.floor(t * this.sp);
    this.pts.forEach(([x, y], i) => {
      let on;
      if (this.pat === 0) on = (i + n) % 3 !== 0;
      else if (this.pat === 1) on = (i + n) % 2 === 0;
      else on = Math.floor(t * 2) % 2 ? i % 2 === 0 : i % 2 === 1;
      g.put(x, y, G(on ? '●' : '∘'), on ? this.col : scaleC(this.col, 0.3, 0));
    });
  }
}

// big LED screen with procedural content
class LedScreen {
  constructor(W, x, y, w, h) {
    this.W = W; this.x = x; this.y = y; this.w = w; this.h = h;
    this.prog = 0; this.timer = 0; this.progs = shuffle(['plasma', 'text', 'bars', 'rain', 'cat', 'jptext']);
    this.word = pick(BB_TEXT); this.jw = pick(BB_JP);
    this.m = mask5x7(this.word); this.mj = rasterText(this.jw, Math.min(16, (h - 2) * 2), PIXEL_JP_FONT);
    const g = W.sg;
    for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) if (g.inb(x + i, y + j)) { g.put(x + i, y + j, G(j === -1 ? '▄' : j === h ? '▀' : i === -1 ? '▐' : i === w ? '▌' : ' '), hx('#1a1a1e'), hx('#050507')); g.z[(y + j) * g.w + x + i] = Z_BLD; }
    this.hue = rnd(0, 360);
  }
  draw(g, t, dt) {
    this.timer += dt;
    if (this.timer > 9) { this.timer = 0; this.prog = (this.prog + 1) % this.progs.length; }
    const p = this.progs[this.prog], w = this.w, h = this.h, tt = this.timer;
    const fade = Math.min(1, tt * 2, (9 - tt) * 2);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      let c = 0, ch = '█';
      if (p === 'plasma') {
        const v = Math.sin(i * 0.18 + t) + Math.sin(j * 0.35 - t * 1.3) + Math.sin((i + j * 2) * 0.12 + t * 0.7);
        c = hsl(this.hue + v * 60 + t * 20, 0.9, 0.45, 150);
      } else if (p === 'bars') {
        const v = (Math.sin(i * 0.5 + t * 3) * 0.5 + 0.5) * h * (0.5 + 0.5 * Math.sin(i * 0.13 + t));
        c = h - j < v ? hsl(this.hue + j * 12, 1, 0.5, 170) : hx('#08080c');
        ch = h - j < v ? '▆' : ' ';
      } else if (p === 'rain') {
        const col = (i * 7919) % 13, sp = 6 + col, y = (t * sp + col * 5) % (h + 6);
        const d = y - j;
        c = d >= 0 && d < 5 ? hsl(130, 1, 0.55 - d * 0.1, 220 - d * 40) : hx('#030806');
        ch = d >= 0 && d < 5 ? pick(['ｱ', 'ｲ', 'ｳ', 'ｴ', '0', '1', 'ｶ', 'ﾀ', 'ﾁ', 'ﾂ', 'ﾃ', 'ﾄ']) : ' ';
        if (d < 0 || d >= 5) ch = ' ';
        if (!(d >= 0 && d < 5)) ch = ' '; else ch = '01ｱｲｳｴｶｷｸｹｺ'[(i * 3 + j + Math.floor(t * 8)) % 11];
      } else if (p === 'text' || p === 'jptext') {
        const m = p === 'text' ? this.m : this.mj;
        const sc = p === 'text' ? Math.max(1, Math.floor((h * 2) / 7 / 2)) : 1;
        const mw = m.w * sc, off = Math.floor((tt * 14) % (mw + w)) - w;
        const mx = Math.floor((i + off) / sc), my2 = Math.floor((j * 2 - (h * 2 - m.h * sc) / 2) / sc);
        const a = mget(m, mx, my2), b2 = mget(m, mx, Math.floor((j * 2 + 1 - (h * 2 - m.h * sc) / 2) / sc));
        const bgc = hsl(this.hue + 180, 0.7, 0.18, 60);
        if (a || b2) { ch = a && b2 ? '█' : a ? '▀' : '▄'; g.put(this.x + i, this.y + j, G(ch), hsl(this.hue + i * 2, 1, 0.6, 230), bgc); continue; }
        g.put(this.x + i, this.y + j, G(' '), bgc, bgc); continue;
      } else if (p === 'cat') {
        const cx = w / 2, cy = h / 2, dx = (i - cx) / (h * 0.9), dy = (j - cy) / (h * 0.5);
        const d = dx * dx + dy * dy;
        const blink = (t % 3) < 0.15;
        const bgc = hsl(this.hue + 40, 0.6, 0.25, 60);
        c = bgc; ch = ' ';
        if (d < 0.7) { c = hx('#f0f0f0', 160); ch = '█'; }
        // ears
        if (j < cy - h * 0.25 && Math.abs(Math.abs(i - cx) - h * 0.55) < (j - (cy - h * 0.55)) * 1.2 && j > cy - h * 0.55) { c = hx('#f0f0f0', 160); ch = '█'; }
        if (Math.abs(dy + 0.05) < 0.15 && Math.abs(Math.abs(dx) - 0.32) < 0.07) { c = hx('#202020'); ch = blink ? '▄' : '█'; }
        if (Math.abs(dy - 0.35) < 0.12 && Math.abs(dx) < 0.06) { c = hx('#ff7aa0', 160); ch = '▼'; }
        g.put(this.x + i, this.y + j, G(ch), c, ch === '█' ? undefined : bgc); continue;
      }
      g.put(this.x + i, this.y + j, G(ch), scaleC(c, fade, cE(c) * fade), ch === ' ' ? scaleC(c, fade, cE(c) * fade) : hx('#050507'));
    }
  }
}

// --- vertical signs (tate-kanban) ---------------------------------------------
function genVerticalSign(W, b) {
  const g = W.sg, L = W.L;
  const right = chance(0.5);
  const sw = pick([4, 4, 6]);
  const sx = right ? b.x1 - sw - 1 : b.x0 + 1;
  let y = Math.max(b.top + 2, 1);
  const yEnd = L.gTop - 2;
  if (yEnd - y < 6) return;
  // bracket line to wall
  const br = scaleC(hx('#9a9a9a'), 0.4, 0);
  const big = chance(0.25) && yEnd - y > 26;
  if (big) {
    // one big glowing vertical neon in pixel font
    const word = pick(['カラオケ', 'ホテル', '居酒屋', 'ゲーム', '焼肉', 'パチンコ', 'ラーメン', '寿司', '喫茶', 'BAR']);
    const m = isWide(word[0]) ? rasterVertical(word, 12, PIXEL_JP_FONT) : (() => { const ms = [...word].map((c) => mask5x7(c)); const h = ms.length * 8; const px = new Uint8Array(5 * h); ms.forEach((mm, k) => { for (let yy = 0; yy < 7; yy++) for (let xx = 0; xx < 5; xx++) px[(k * 8 + yy) * 5 + xx] = mm.px[yy * 5 + xx]; }); return { w: 5, h, px }; })();
    const mh = Math.ceil(m.h / 2);
    if (mh + 4 > yEnd - y) return;
    const bw = m.w + 4, bx = right ? b.x1 - bw - 1 : b.x0 + 1;
    b.vs = { x0: bx, x1: bx + bw };
    const bgc = hx(pick(['#120814', '#08101a', '#140808', '#101010']));
    for (let j = -1; j <= mh; j++) for (let i = 0; i < bw; i++) { g.put(bx + i, y + j + 1, G(i === 0 ? '▐' : i === bw - 1 ? '▌' : ' '), br, bgc); }
    W.decor.push(new NeonText(bx + 2, y + 1, m, 'half', randNeon(), { letters: [...word].length }));
    const bl = new Bulbs(bx, y, bw, mh + 2, hx('#ffd070', 255));
    if (chance(0.5)) W.decor.push(bl);
    return;
  }
  b.vs = { x0: sx, x1: sx + sw };
  while (y < yEnd - 4) {
    const word = pick(FLOOR_TENANTS);
    const chars = [...word];
    const isJP = isWide(chars[0]);
    const n = chars.length;
    const ph = Math.min(yEnd - y, n + 2);
    if (ph < 4) break;
    const bgc = pick([hx('#f4f0e8', 120), hx('#ffe14a', 120), hx('#d62f3a', 110), hx('#1a1a20', 0), hx('#2a3aa0', 90), hx('#e86a20', 110), hx('#2a8a4a', 90), hx('#f070b0', 110)]);
    const dark = lum(bgc) > 0.5;
    const fgc = cE(bgc) === 0 ? randNeon() : dark ? hx('#141414') : hx('#ffffff', 160);
    for (let j = 0; j < ph; j++) for (let i = 0; i < sw; i++) {
      const edge = i === 0 || i === sw - 1;
      g.put(sx + i, y + j, G(edge ? (i === 0 ? '▐' : '▌') : ' '), scaleC(hx('#c0c0c0'), 0.35, 0), bgc);
    }
    // text vertical
    let ty = y + 1;
    for (const c of chars) {
      if (ty >= y + ph - 1) break;
      if (isWide(c)) g.text(sx + Math.floor((sw - 2) / 2), ty, c, fgc, bgc); else g.put(sx + Math.floor(sw / 2), ty, G(c), fgc, bgc);
      ty++;
    }
    if (!isJP && n > ph - 2) { /* latin overflow ok */ }
    y += ph + 1;
    if (chance(0.25)) break;
  }
}

// --- the whole building -----------------------------------------------------------
function genBuilding(W, x0, w, type) {
  const L = W.L, T = W.T;
  const floors = wpick([[1, 1], [3, 2], [5, 3], [5, 4], [4, 5], [3, 6], [2, 7], [1, 9], [1, 13]]);
  const fh = irnd(9, 11);
  const b = { x0, w, x1: x0 + w, floors, fh, type, mat: makeMaterial(T) };
  b.top = L.gTop - floors * fh - 1;
  b.kind = wpick([[4, 'zakkyo'], [3, 'mansion'], [2, 'office'], [2, 'mixed']]);
  b.winW = irnd(6, 10); b.winGap = irnd(3, 7); b.mullion = irnd(4, 7);
  b.uses = [];
  for (let f = 0; f < floors; f++) {
    let u;
    if (b.kind === 'zakkyo') u = wpick([[6, 'biz'], [1, 'res'], [0.5, 'billboard'], [0.3, 'led']]);
    else if (b.kind === 'mansion') u = wpick([[4, 'res'], [3, 'balcony']]);
    else if (b.kind === 'office') u = 'office';
    else u = wpick([[3, 'res'], [3, 'biz'], [1, 'office'], [0.6, 'billboard'], [0.4, 'led']]);
    if (u === 'led' && (f === 0 || f >= floors - 1 || w < 24)) u = 'biz';
    if (b.uses[f - 1] === 'led') u = 'skip'; // the screen spans two floors
    b.uses.push(u);
  }
  b.roofSign = floors >= 2 && floors <= 6 ? wpick([[5, 'none'], [1.2, 'billboard'], [1, 'neon']]) : 'none';
  const vsign = chance(0.75);
  genBuildingShell(W, b);
  for (let f = 0; f < floors; f++) { subSeed(W, 'fl' + x0 + ':' + f); genFloor(W, b, L.gTop - (f + 1) * fh, fh, f); }
  subSeed(W, 'roof' + x0); genRoof(W, b);
  subSeed(W, 'vs' + x0);
  if ((b.kind === 'zakkyo' || b.kind === 'mixed') && floors >= 2 && vsign) genVerticalSign(W, b);
  W.buildings.push(b);
  subSeed(W, 'shop' + x0); type.gen(W, b);
  return b;
}

// ============================================================================
//  shops.js — ground-floor shops: fascia signs, windows, doors, interiors
// ============================================================================

// pick the biggest legible way to render a text into a w×h box
function textMask(text, w, h) {
  const jp = [...text].some((c) => isWide(c));
  const opts = [];
  if (!jp) {
    const m = mask5x7(text);
    if (h >= 7 && m.w * 2 <= w) opts.push({ m, mode: 'tube', sx: 2, w: m.w * 2, h: 7 });
    if (h >= 7 && m.w <= w) opts.push({ m, mode: 'tube', sx: 1, w: m.w, h: 7 });
    if (h >= 4 && m.w <= w) opts.push({ m, mode: 'half', w: m.w, h: 4 });
  } else {
    for (const s of [16, 14, 12]) {
      const m = rasterText(text, s, PIXEL_JP_FONT, 0.45);
      const mh = Math.ceil(m.h / 2);
      if (mh <= h && m.w <= w) { opts.push({ m, mode: 'half', w: m.w, h: mh }); break; }
    }
  }
  return opts[0] || null;
}

// draw text as sign content: static (lit box) or as animated neon
function signText(W, x, y, w, h, text, fg, bg, neonFx) {
  const g = W.sg;
  const tm = textMask(text, w, h);
  if (!tm) {
    const tw = textWidth(text);
    const tx = x + Math.max(0, Math.floor((w - tw) / 2)), ty = y + Math.floor(h / 2);
    if (neonFx) W.decor.push({ draw: (gg, t) => { const k = neonFx === 'blink' ? ((t * 1.2) % 2 < 1.4 ? 1 : 0.15) : 1; gg.text(tx, ty, text, scaleC(fg, 0.5 + 0.5 * k, 255 * k)); } });
    else g.text(tx, ty, text, fg, bg);
    return;
  }
  const tx = x + Math.floor((w - tm.w) / 2), ty = y + Math.floor((h - tm.h) / 2);
  if (neonFx) W.decor.push(new NeonText(tx, ty, tm.m, tm.mode, fg, { sx: tm.sx, fx: neonFx === true ? undefined : neonFx, letters: [...text].length }));
  else if (tm.mode === 'half') drawMaskHalf(g, tm.m, tx, ty, fg, bg);
  else drawMaskTube(g, tm.m, tx, ty, fg, bg, 0, tm.sx);
}

// --- building blocks ------------------------------------------------------------------
function gfLayout(W, b, fasH) {
  const L = W.L;
  const f = { fy: L.gTop + 1, fh: fasH, sfTop: L.gTop + fasH + 2, base: L.base };
  f.sfH = f.base - f.sfTop + 1;
  // beam under first floor
  for (let x = b.x0; x < b.x1; x++) W.sg.put(x, L.gTop, G('▀'), b.mat.dk, scaleC(b.mat.bg, 0.8, 0));
  return f;
}
function fillRect(W, x, y, w, h, ch, fg, bg) { const g = W.sg; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g.put(x + i, y + j, G(ch), fg, bg); }

function fascia(W, b, f, text, style, o = {}) {
  const g = W.sg;
  const x = b.x0 + 1, w = b.w - 2, y = f.fy, h = f.fh;
  let bg, fg, neonFx = false;
  const hue = o.hue !== undefined ? o.hue : rnd(0, 360);
  if (style === 'lit') { bg = o.bg || hsl(hue, rnd(0.55, 0.9), rnd(0.42, 0.6), 85); fg = o.fg || (lum(bg) > 0.5 ? hx('#101010') : hx('#ffffff', 150)); }
  else if (style === 'white') { bg = hx('#e8e4da', 70); fg = o.fg || pick([hx('#b80c24'), hx('#101010'), hx('#14307a'), hx('#085a30')]); }
  else if (style === 'wood') { bg = hx('#3a2414', 0); fg = o.fg || hx('#f0e2c0', 120); }
  else if (style === 'neon') { bg = hx('#0b0a10', 0); fg = o.fg || randNeon(); neonFx = o.fx || true; }
  else if (style === 'black') { bg = hx('#101014', 0); fg = o.fg || hx('#f0d080', 200); }
  fillRect(W, x, y, w, h, ' ', fg, bg);
  // trim
  const trim = style === 'wood' ? hx('#1a0e06') : style === 'neon' ? hx('#25222c') : scaleC(bg, 0.6, 0);
  for (let i = 0; i < w; i++) { g.put(x + i, y, G('▀'), trim); g.put(x + i, y + h - 1, G('▄'), trim); }
  if (style === 'wood') for (let j = 1; j < h - 1; j++) for (let i = 0; i < w; i++) if ((i * 7 + j * 3) % 11 === 0) g.put(x + i, y + j, G('─'), hx('#4a3020'), bg);
  // optional icon on the left
  let tx = x + 1, tw = w - 2;
  if (o.icon && w > 30) { o.icon(W, x + 2, y + 1, h - 2, fg, bg); tx += 9; tw -= 9; }
  if (o.sub && h >= 6 && tw > 20) {
    // main text + small subtitle row
    signText(W, tx, y + 1, tw, h - 3, text, fg, bg, neonFx);
    const sx = tx + Math.floor((tw - textWidth(o.sub)) / 2);
    g.text(sx, y + h - 2, o.sub, style === 'neon' ? scaleC(fg, 0.8, 160) : scaleC(fg, 0.8, cE(fg)), bg);
  } else signText(W, tx, y + 1, tw, h - 2, text, fg, bg, neonFx);
  if (style === 'neon' && chance(0.4)) W.decor.push(new Bulbs(x, y, w, h, hx(pick(['#ffd070', '#fff0c0', '#ff8080'])), {}));
  return { bg, fg };
}

function awning(W, x, y, w, c1, c2, style) {
  const g = W.sg;
  for (let i = 0; i < w; i++) {
    const s = Math.floor(i / 2) % 2 ? c1 : c2;
    if (style === 'stripe') {
      g.put(x + i, y, G('▄'), s); g.put(x + i, y + 1, G('█'), s); g.put(x + i, y + 2, G(i % 4 < 2 ? '▀' : ' '), s);
    } else {
      g.put(x + i, y, G('▄'), c1); g.put(x + i, y + 1, G('█'), c1); g.put(x + i, y + 2, G(i % 3 === 1 ? '▀' : '▔'), c1);
    }
  }
}

// interiors -------------------------------------------------------------------------
function interior(W, x, y, w, h, kind, lc, o = {}) {
  const g = W.sg;
  const back = scaleC(lc, o.dim || 0.42, o.e !== undefined ? o.e : 70);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g.put(x + i, y + j, G_SPACE, back, back);
  const put = (i, j, ch, c, bgc) => { if (i >= 0 && i < w && j >= 0 && j < h) g.put(x + i, y + j, G(ch), c, bgc); };
  const shade = scaleC(back, 0.55, 0);
  const items = ['#e04040', '#40a0e0', '#f0d040', '#50c070', '#f0f0f0', '#e080c0', '#f09030', '#8060e0', '#30d0c0'];
  if (kind === 'shelves' || kind === 'konbini' || kind === 'drug' || kind === 'books' || kind === 'liquor' || kind === 'bakery') {
    // ceiling lights
    for (let i = 1; i < w - 1; i += 4) put(i, 0, '▀', withE(scaleC(lc, 1.3), 255));
    const rows = kind === 'konbini' ? 3 : 4;
    for (let r = 0; r < rows; r++) {
      const sy = 2 + r * Math.max(2, Math.floor((h - 3) / rows));
      if (sy >= h - 1) break;
      for (let i = 0; i < w; i++) {
        let ch, c;
        if (kind === 'books') { ch = pick(['▌', '▐', '█', '▍']); c = hx(pick(items)); }
        else if (kind === 'liquor') { ch = pick(['▮', '▯', '▐', '▌']); c = hx(pick(['#6a3a20', '#2a6a2a', '#d0d0c0', '#8a2020', '#c0a040'])); }
        else if (kind === 'bakery') { ch = pick(['▄', '▂', '◖', '◗', '●']); c = hx(pick(['#c88a40', '#a8702c', '#e0b070', '#8a5020'])); }
        else { ch = pick(['▪', '▮', '■', '▬', '●', '▴', '▐']); c = hx(pick(items)); }
        if (hash1(x + i * 3 + sy * 13) > 0.85) ch = ' ';
        put(i, sy, ch, scaleC(c, 0.9, 30), back);
        put(i, sy + 1, '▔', shade, back);
      }
    }
  } else if (kind === 'counter' || kind === 'bar' || kind === 'sushi') {
    // back wall menu tags, hanging lamps, counter, seated people
    if (kind !== 'bar') for (let i = 1; i < w - 1; i += 3) { put(i, 1, '▐', hx('#f4ecd8', 40)); put(i, 2, '▐', hx('#f4ecd8', 40)); put(i, 3, '▝', hx('#f4ecd8', 40)); }
    else for (let i = 1; i < w - 1; i++) { put(i, 2, pick(['▮', '▯', '▐', '▌', ' ']), hx(pick(['#6a3a20', '#2a6a4a', '#c0c0b0', '#8a2040', '#c0a040']), 50)); put(i, 3, '▔', shade); }
    for (let i = 2; i < w - 2; i += 5) { put(i, 0, '│', shade); put(i, 1, kind === 'bar' ? '▾' : '▼', withE(hx('#ffd080'), 255)); }
    const cy = h - 4;
    for (let i = 0; i < w; i++) { put(i, cy, '▄', hx(kind === 'sushi' ? '#d8c8a0' : '#6a4024', 20)); put(i, cy + 1, '█', hx(kind === 'sushi' ? '#b8a880' : '#4a2c18')); put(i, cy + 2, '█', hx(kind === 'sushi' ? '#a89870' : '#3a2010')); }
    o.seats = [];
    for (let i = 2; i < w - 2; i += irnd(3, 5)) if (chance(0.6)) o.seats.push(i);
  } else if (kind === 'tables') {
    for (let i = 1; i < w - 1; i += 4) put(i, 0, '◡', withE(hx('#ffe0a0'), 220));
    const ty = h - 4;
    for (let i = 1; i < w - 4; i += 8) { for (let k = 0; k < 4; k++) put(i + k, ty, '▄', hx('#5a3a20', 20)); put(i + 1, ty + 1, '│', hx('#3a2410')); put(i + 2, ty + 1, '│', hx('#3a2410')); put(i, ty - 1, '◡', hx('#f0f0f0', 60)); }
    o.seats = []; for (let i = 0; i < w - 4; i += 8) if (chance(0.7)) o.seats.push(i);
  } else if (kind === 'racks') {
    for (let i = 1; i < w - 1; i++) put(i, 1, '─', shade);
    for (let i = 1; i < w - 1; i++) { const c = hx(pick(CLOTH)); if (hash1(i * 7 + x) > -0.3) { put(i, 2, '▟', c); put(i, 3, '█', c); put(i, 4, '▀', c); } }
  } else if (kind === 'dark') {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) put(i, j, ' ', back, scaleC(back, 0.3, 10));
    for (let i = 2; i < w - 1; i += 6) put(i, 1, '•', randNeon(200));
  }
  return o;
}

// seated customers seen from behind (animated subtle)
class Diners {
  constructor(x, y, seats, back) { this.x = x; this.y = y; this.seats = seats.map((s) => ({ s, hair: hx(wpick(HAIR)), shirt: scaleC(hx(pick(CLOTH)), 0.8, 0), ph: rnd(0, 10) })); this.back = back; }
  draw(g, t) {
    for (const p of this.seats) {
      const bob = Math.sin(t * 2 + p.ph) > 0.85 ? 1 : 0;
      g.put(this.x + p.s, this.y + bob - 1, G('▄'), p.hair);
      g.put(this.x + p.s, this.y + bob, G('█'), p.hair);
      g.put(this.x + p.s - 1, this.y + 1, G('▗'), p.shirt); g.put(this.x + p.s, this.y + 1, G('█'), p.shirt); g.put(this.x + p.s + 1, this.y + 1, G('▖'), p.shirt);
    }
  }
}

function glassWindow(W, x, y, w, h, kind, lc, o = {}) {
  const g = W.sg;
  const fr = o.frame || hx('#3a3a40');
  for (let j = 0; j < h; j++) { g.put(x, y + j, G('▐'), fr); g.put(x + w - 1, y + j, G('▌'), fr); }
  for (let i = 0; i < w; i++) { g.put(x + i, y, G('▄'), fr); g.put(x + i, y + h - 1, G('▀'), fr); }
  const io = interior(W, x + 1, y + 1, w - 2, h - 2, kind, lc, o);
  if (io.seats && io.seats.length) W.decor.push(new Diners(x + 1, y + 1 + (h - 2) - (kind === 'tables' ? 6 : 6), io.seats, 0));
  // reflections on glass
  for (let k = 0; k < 2; k++) { const rx = x + 2 + irnd(0, Math.max(0, w - 6)); for (let j = 1; j < Math.min(4, h - 2); j++) if (g.inb(rx + j, y + h - 1 - j - 1)) g.put(rx + j, y + h - 2 - j, G('╱'), scaleC(lc, 1.2, 30)); }
  W.lightSpill.push({ x0: x, x1: x + w, c: lc, k: o.spill || 0.5 });
}

// sliding door with animation; registers a door POI
class Door {
  constructor(W, x, y, w, h, lc, o = {}) {
    this.W = W; this.x = x; this.y = y; this.w = w; this.h = h; this.lc = lc; this.open = 0; this.target = 0; this.o = o;
    this.auto = o.auto;
    this.frame = o.frame || hx('#2c2c32');
    const g = W.sg;
    for (let j = 0; j < h; j++) { g.put(x - 1, y + j, G('▐'), this.frame); g.put(x + w, y + j, G('▌'), this.frame); }
    for (let i = -1; i <= w; i++) g.put(x + i, y - 1, G('▄'), this.frame);
    W.doors.push({ x: x + Math.floor(w / 2), door: this, shop: o.shop });
    W.decor.push(this);
    W.lightSpill.push({ x0: x, x1: x + w, c: lc, k: 0.8 });
  }
  draw(g, t, dt) {
    this.open += (this.target - this.open) * Math.min(1, dt * 6);
    if (this.hold > 0) { this.hold -= dt; if (this.hold <= 0) this.target = 0; }
    const w = this.w, h = this.h, inside = scaleC(this.lc, 0.5, 90), glass = scaleC(this.lc, 0.3, 45);
    const gap = Math.round(this.open * (w - 2));
    const style = this.o.style || 'glass';
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const xx = this.x + i, yy = this.y + j;
      const half = w / 2;
      const inGap = i >= Math.floor(half - gap / 2) && i < Math.ceil(half + gap / 2);
      if (inGap) { g.put(xx, yy, G(j === h - 1 ? '▁' : ' '), scaleC(inside, 0.7, 0), inside); continue; }
      let ch = ' ', fc = glass;
      if (style === 'glass') { if (i === Math.floor(half) - 1 && gap === 0) { ch = '▕'; fc = this.frame; } else if (j === Math.floor(h * 0.55) && (i === 1 || i === w - 2)) { ch = '▬'; fc = hx('#c0c0c0', 30); } else if ((i + j) % 9 === 0) { ch = '╱'; fc = scaleC(this.lc, 1.1, 40); } }
      else if (style === 'wood') { ch = (i % 2 === 0) ? '│' : (j % 3 === 0 ? '─' : ' '); fc = hx('#6a4426'); if (j > h * 0.3 && j < h * 0.8 && i % 2) { ch = '░'; fc = scaleC(this.lc, 0.8, 40); } }
      else if (style === 'auto') { if (i === Math.floor(half) - 1 && gap === 0) { ch = '▕'; fc = hx('#a0a0a0'); } }
      g.put(xx, yy, G(ch), fc, style === 'wood' && !(j > h * 0.3 && j < h * 0.8 && i % 2) ? hx('#3a2414') : glass);
    }
    if (this.auto && this.open < 0.05 && this.target === 0) g.text(this.x + Math.floor(w / 2) - 2, this.y + Math.floor(h / 2) - 2, 'AUTO', hx('#e8e8e8', 30));
  }
  pass() { this.target = 1; this.hold = 1.2; }
}

// noren curtain over a door
class Noren {
  constructor(W, x, y, w, h, col, text) {
    this.x = x; this.y = y; this.w = w; this.h = h; this.col = col; this.text = [...text]; this.ph = rnd(0, 10);
    this.panels = Math.max(2, Math.min(this.text.length || 3, Math.floor(w / 3)));
    W.decor.push(this);
  }
  draw(g, t) {
    const pw = this.w / this.panels, tc = lum(this.col) > 0.5 ? hx('#202020') : hx('#ffffff', 60);
    // rod
    for (let i = -1; i <= this.w; i++) g.put(this.x + i, this.y - 1, G('━'), hx('#5a3a20'));
    for (let p = 0; p < this.panels; p++) {
      const px0 = Math.round(this.x + p * pw), px1 = Math.round(this.x + (p + 1) * pw) - 1;
      const sway = Math.sin(t * 1.3 + p * 0.9 + this.ph) * 0.8 + Math.sin(t * 2.7 + p) * 0.3;
      for (let j = 0; j < this.h; j++) {
        const dx = Math.round(sway * (j / this.h));
        for (let i = px0; i < px1; i++) {
          const bottom = j === this.h - 1;
          g.put(i + dx, this.y + j, G(bottom ? '▀' : '█'), this.col);
        }
      }
      const ch = this.text[p];
      if (ch) { const cx = Math.round((px0 + px1 - 1) / 2) - (isWide(ch) ? 0 : 0); g.text(cx + Math.round(sway * 0.4), this.y + Math.floor(this.h / 2), ch, tc, this.col); }
    }
  }
}

// paper lantern (chochin), static with a gentle flicker
function lantern(W, x, y, col, ch) {
  const g = W.sg, dk = hx('#1a1210');
  g.text(x + 1, y, '▄▄', dk);
  g.put(x, y + 1, G('▗'), col); g.put(x + 1, y + 1, G('█'), col); g.put(x + 2, y + 1, G('█'), col); g.put(x + 3, y + 1, G('▖'), col);
  g.put(x, y + 2, G('▐'), col); g.text(x + 1, y + 2, ch, hx('#141010'), col); g.put(x + 3, y + 2, G('▌'), col);
  g.put(x, y + 3, G('▝'), col); g.put(x + 1, y + 3, G('█'), col); g.put(x + 2, y + 3, G('█'), col); g.put(x + 3, y + 3, G('▘'), col);
  g.text(x + 1, y + 4, '▀▀', dk);
  g.put(x + 1, y - 1, G('╷'), dk);
  W.decor.push({ draw(gg, t) { const k = 0.9 + 0.1 * noise1(t * 4 + x); for (const [dx, dy] of [[1, 1], [2, 1], [1, 3], [2, 3]]) gg.put(x + dx, y + dy, G('█'), scaleC(col, k, cE(col) * k)); } });
}

// --- sidewalk props helpers (depth-sorted with people) -------------------------------
function addProp(W, x, gy, draw, o = {}) { W.props.push(Object.assign({ x, y: gy, draw }, o)); }

function propMenuBoard(W, x, gy) {
  const t1 = pick(['本日の', 'おすすめ', 'TODAY', 'LUNCH', 'MENU', 'ランチ', '日替り']), t2 = pick(['¥880', '¥980', '¥500', '¥1200', '¥680', '定食', 'ビール']);
  addProp(W, x, gy, (g) => {
    const y = gy - 5, fr = hx('#6a4426'), bd = hx('#1e2a22');
    g.text(x, y, '▗▄▄▄▄▄▖', fr);
    for (let j = 1; j <= 3; j++) { g.put(x, y + j, G('▐'), fr); g.text(x + 1, y + j, '     ', 0, bd); g.put(x + 6, y + j, G('▌'), fr); }
    g.text(x + 1, y + 1, t1.slice(0, textWidth(t1) > 5 ? 2 : 5), hx('#f0f0e0', 30), bd);
    g.text(x + 1, y + 2, t2.slice(0, 5), hx('#ffd060', 40), bd);
    g.text(x + 1, y + 3, '♨ ★', hx('#ff8080', 30), bd);
    g.text(x, y + 4, '▝▀▀▀▀▀▘', fr);
    g.put(x + 1, y + 5, G('╱'), fr); g.put(x + 5, y + 5, G('╲'), fr);
  });
}
function propNobori(W, x, gy, col, text) {
  const chars = [...text].slice(0, 6);
  const ph = rnd(0, 10);
  addProp(W, x, gy, (g, t) => {
    const top = gy - 13, tc = lum(col) > 0.5 ? hx('#141414') : hx('#ffffff', 40);
    for (let j = top; j <= gy; j++) g.put(x, j, G('│'), hx('#8a8a8a'));
    g.put(x, top - 1, G('•'), hx('#c0c0c0'));
    for (let i = 1; i <= 3; i++) g.put(x + i, top, G('━'), hx('#8a8a8a'));
    for (let j = 0; j < 9; j++) {
      const wv = Math.sin(t * 3 + j * 0.6 + ph) > 0.6 ? 1 : 0;
      g.put(x + 1, top + 1 + j, G(' '), col, col); g.put(x + 2, top + 1 + j, G(' '), col, col);
      g.put(x + 3 + wv, top + 1 + j, G(wv ? '▌' : '▌'), col);
      if (wv) g.put(x + 3, top + 1 + j, G(' '), col, col);
    }
    chars.forEach((c, k) => { if (k < 8) g.text(x + 1, top + 2 + k, c, tc, col); });
  });
}
function propCrates(W, x, gy) {
  const cs = [hx(pick(['#c8a020', '#c03030', '#2a6ab0', '#2a8a4a'])), hx(pick(['#c8a020', '#c03030']))];
  const n = irnd(1, 3);
  addProp(W, x, gy, (g) => {
    for (let k = 0; k < n; k++) { const c = scaleC(cs[k % 2], 0.65, 0), y = gy - 2 * (k + 1) + 1; g.text(x, y, '▛▀▀▀▜', c); g.text(x, y + 1, '▙▄▄▄▟', c); g.text(x + 1, y + 1, '▒▒▒', scaleC(c, 0.6, 0)); }
  });
}
function propPlant(W, x, gy) {
  const pot = hx(pick(['#8a4a2a', '#5a5a60', '#a06a40', '#304050'])), leaf = scaleC(hx(pick(['#3a8a3a', '#4aa04a', '#2a7a5a'])), 0.7, 0);
  const tall = chance(0.4);
  addProp(W, x, gy, (g, t) => {
    g.text(x, gy, '▝█▘', pot); g.text(x, gy - 1, '▐█▌', pot);
    const s = Math.sin(t * 1.5 + x) > 0.7 ? 1 : 0;
    g.text(x - 1 + s, gy - 2, '╲ψ╱', leaf); g.text(x, gy - 3, '♣♣', leaf);
    if (tall) { g.text(x - 1, gy - 4, '♠♣♠', leaf); g.put(x + 1, gy - 5, G('♣'), leaf); }
  });
}
function propBike(W, x, gy, flip) {
  const c = scaleC(hx(pick(['#c0c0c8', '#3050a0', '#a02020', '#e0d0b0', '#202020', '#40a060', '#e090b0'])), 0.75, 0), tire = hx('#141414');
  addProp(W, x, gy, (g) => {
    const s = flip ? (str) => [...str].reverse().map(mirrorCh).join('') : (s2) => s2;
    g.text(x, gy - 3, s(' ▁▁   ▗▖'), c);
    g.text(x, gy - 2, s('  ╲▁▁╱│ '), c);
    g.text(x, gy - 1, s('◯  ╲╱ ◯ '), tire);
    g.text(x, gy - 1, s('   ╲╱   '), c);
    if (chance(0.0)) return;
  });
}
function propTrash(W, x, gy) {
  addProp(W, x, gy, (g) => {
    const cs = [hx('#2a5ab0'), hx('#2a8a4a'), hx('#c0a020')];
    cs.forEach((c, k) => { const xx = x + k * 3; g.text(xx, gy - 3, '▄▄', scaleC(c, 0.6, 0)); g.text(xx, gy - 2, '██', scaleC(c, 0.5, 0)); g.text(xx, gy - 1, '██', scaleC(c, 0.45, 0)); g.put(xx, gy - 2, G('◦'), hx('#101010'), scaleC(c, 0.5, 0)); });
  });
}
function propVending(W, x, gy, kind) {
  const body = hx(pick(['#f0f0f0', '#d02020', '#2050c0', '#1a1a1a', '#e8e0c8', '#20a050', '#f0a020']));
  const lit = withE(hx('#f4f8ff'), 140);
  const drinks = [];
  for (let k = 0; k < 18; k++) drinks.push(hx(pick(['#e02020', '#2060e0', '#f0c020', '#20a040', '#f0f0f0', '#a05020', '#e060a0', '#202020', '#40c0e0'])));
  const vm = { x, w: 9, gy, lit: true, buy: 0 };
  W.vending.push(vm);
  addProp(W, x, gy, (g, t) => {
    const y = gy - 12;
    const bc = scaleC(body, 0.55, 0);
    for (let j = 0; j < 12; j++) for (let i = 0; i < 9; i++) g.put(x + i, y + j, G(' '), bc, bc);
    // display window with drinks
    for (let r = 0; r < 3; r++) {
      const ry = y + 1 + r * 2;
      for (let i = 1; i < 8; i++) g.put(x + i, ry, G(pick(['▮'])), scaleC(drinks[(r * 7 + i) % 18], 0.85, 60), lit);
      for (let i = 1; i < 8; i++) g.put(x + i, ry + 1, G('•'), (Math.floor(t * 2 + i + r) % 9 === 0) ? hx('#ff4040', 255) : hx('#40a0ff', 120), scaleC(lit, 0.8, 120));
    }
    g.text(x + 1, y + 7, '¥ 130', hx('#ff3030', 160), hx('#101010'));
    g.put(x + 7, y + 7, G('▣'), hx('#c0c0c0'), bc);
    g.text(x + 1, y + 9, '▁▁▁▁▁▁▁', hx('#101010'), bc);
    g.text(x + 1, y + 10, '▔▔▔▔▔▔▔', hx('#303030'), bc);
    g.text(x, y + 11, '▀▀▀▀▀▀▀▀▀', hx('#202020'), bc);
    if (vm.buy > 0) { vm.buy -= 1 / 60; if (Math.floor(t * 10) % 2) g.put(x + 4, y + 9, G('▮'), hx(pick(['#e02020', '#2060e0', '#f0c020'])), hx('#101010')); }
  }, { solidW: 9 });
  W.lightSpill.push({ x0: x - 2, x1: x + 11, c: hx('#e8f0ff'), k: 0.9 });
}
function propGacha(W, x, gy) {
  const n = irnd(2, 4);
  const cols = []; for (let k = 0; k < n * 2; k++) cols.push(hx(pick(['#ff6080', '#60c0ff', '#ffe060', '#80ff90', '#c080ff', '#ff9040'])));
  addProp(W, x, gy, (g, t) => {
    for (let k = 0; k < n; k++) for (let lv = 0; lv < 2; lv++) {
      const xx = x + k * 5, y = gy - 4 - lv * 4, c = cols[k * 2 + lv];
      g.text(xx, y - 1, '▄▄▄▄', scaleC(c, 0.8, 30));
      g.put(xx, y, G('▐'), hx('#d0d0d0'), hx('#202830')); g.text(xx + 1, y, '●◐', scaleC(c, 1, 120), hx('#c0d8f0', 60)); g.put(xx + 3, y, G('▌'), hx('#d0d0d0'), hx('#202830'));
      g.text(xx, y + 1, '▐◍ ▌', hx('#c0c0c0'), scaleC(c, 0.7, 40));
      g.text(xx, y + 2, '▐▁▁▌', hx('#c0c0c0'), scaleC(c, 0.6, 30));
    }
    g.text(x, gy, '▀'.repeat(n * 5 - 1), hx('#303030'));
  });
  W.lightSpill.push({ x0: x, x1: x + n * 5, c: hx('#ffd0e0'), k: 0.6 });
}
function propAshtray(W, x, gy) {
  W.ashtrays.push({ x, gy });
  addProp(W, x, gy, (g) => {
    g.text(x, gy - 4, '▄▄▄', hx('#8a8a8a')); g.text(x, gy - 3, '▀█▀', hx('#5a5a5a')); g.put(x + 1, gy - 2, G('┃'), hx('#5a5a5a')); g.put(x + 1, gy - 1, G('┃'), hx('#5a5a5a')); g.text(x, gy, '▀▀▀', hx('#4a4a4a'));
    g.put(x + 3, gy - 6, G('灰'), hx('#a0a0a0', 20)); g.put(x + 4, gy - 6, G_SPACE + 0);
  });
}
function propFlowers(W, x, gy, w) {
  const fl = []; for (let i = 0; i < w; i++) fl.push([hx(pick(['#ff5070', '#ffd040', '#ff90c0', '#c070ff', '#ffffff', '#ff8030', '#70a0ff'])), pick(['✿', '❀', '*', '✾', '●', '♣'])]);
  addProp(W, x, gy, (g, t) => {
    for (let i = 0; i < w; i += 3) { g.text(x + i, gy, '▐█▌', hx('#3a4048')); g.text(x + i, gy - 1, '▐█▌', hx('#4a5058')); }
    for (let i = 0; i < w; i++) { g.put(x + i, gy - 2, G('ψ'), hx('#3a7a3a')); g.put(x + i, gy - 3 - (i % 2), G(fl[i][1]), scaleC(fl[i][0], 0.9, 30)); }
  });
}
function propBench(W, x, gy) {
  addProp(W, x, gy, (g) => { const c = hx('#6a4a2a'); g.text(x, gy - 2, '▄▄▄▄▄▄▄▄', c); g.text(x, gy - 1, '▐      ▌', hx('#505050')); g.text(x, gy, '▀      ▀', hx('#404040')); });
  W.benches.push({ x, gy, w: 8 });
}
function propTicketMachine(W, x, gy) {
  addProp(W, x, gy, (g, t) => {
    const c = hx('#c0c4c8'), d = hx('#60646a');
    g.text(x, gy - 9, '▄▄▄▄▄', d);
    for (let j = 8; j >= 1; j--) g.text(x, gy - j, '▐   ▌', d);
    for (let j = 7; j >= 4; j--) g.text(x + 1, gy - j, '▪▪▪', Math.floor(t * 3 + j) % 5 === 0 ? hx('#ffd040', 220) : hx('#f0f0f0', 80), hx('#303438'));
    g.text(x + 1, gy - 3, '¥¥¥', hx('#ffa040', 100), hx('#303438'));
    g.text(x, gy, '▀▀▀▀▀', d);
  });
}
function propCones(W, x, gy) {
  addProp(W, x, gy, (g, t) => {
    for (let k = 0; k < 2; k++) { const xx = x + k * 5; g.put(xx + 1, gy - 3, G('▲'), hx('#ff6020', 20)); g.text(xx, gy - 2, '▗█▖', hx('#ff6020')); g.text(xx, gy - 1, '▐▒▌', hx('#f0f0f0', 20)); g.text(xx, gy, '▀▀▀', hx('#303030')); }
    if (Math.floor(t * 2) % 2) g.put(x + 6, gy - 4, G('●'), hx('#ff3010', 255));
  });
}

// --- shop types --------------------------------------------------------------------------
function storeFront(W, b, f, o) {
  // generic: door + glass windows + interior; returns door
  const w = b.w - 2, x = b.x0 + 1;
  const dw = o.doorW || irnd(6, 9);
  const dPos = o.doorPos !== undefined ? o.doorPos : wpick([[2, 'l'], [3, 'c'], [2, 'r']]);
  const dx = dPos === 'l' ? x + 2 : dPos === 'r' ? x + w - dw - 2 : x + Math.floor((w - dw) / 2);
  const dy = f.sfTop + 1, dh = f.base - dy + 1;
  // windows left and right of the door
  const gy = f.sfTop + (o.winTop || 1), gh = f.base - gy - (o.winBottom !== undefined ? o.winBottom : 1);
  if (dx - 1 - x >= 5) glassWindow(W, x, gy, dx - 1 - x, gh, o.kind, o.lc, o);
  if (x + w - (dx + dw + 1) >= 5) glassWindow(W, dx + dw + 1, gy, x + w - (dx + dw + 1), gh, o.kind, o.lc, o);
  // base / kick plate
  for (let i = x; i < x + w; i++) if (i < dx - 1 || i > dx + dw) W.sg.put(i, f.base, G('▀'), scaleC(b.mat.dk, 0.8, 0), scaleC(b.mat.dk, 0.6, 0));
  const door = new Door(W, dx, dy, dw, dh, o.lc, { style: o.doorStyle || 'glass', auto: o.auto, shop: b, frame: o.frame });
  return door;
}

function iconBowl(W, x, y, h, fg, bg) { const g = W.sg; g.text(x, y + Math.max(0, h - 3), ' ≈≈≈ ', withE(hx('#ffffff'), 80), bg); g.text(x, y + Math.max(1, h - 2), '▀███▀', fg, bg); g.text(x + 1, y + Math.max(2, h - 1), '▀▀▀', fg, bg); }
function iconCup(W, x, y, h, fg, bg) { const g = W.sg; g.text(x + 1, y, '§ §', withE(hx('#ffffff'), 60), bg); g.text(x, y + 1, '█▀▀█▖', fg, bg); g.text(x, y + 2, '▀▄▄▀▘', fg, bg); }
function iconFish(W, x, y, h, fg, bg) { const g = W.sg; g.text(x, y + Math.floor(h / 2), '◀▓▓▓◖●', fg, bg); }
function iconMic(W, x, y, h, fg, bg) { const g = W.sg; g.text(x + 1, y, '▄█▄', fg, bg); g.text(x + 1, y + 1, '▀█▀', fg, bg); g.text(x + 2, y + 2, '║', fg, bg); }
function iconGlass(W, x, y, h, fg, bg) { const g = W.sg; g.text(x, y, '▀▄▄▄▀', fg, bg); g.text(x + 1, y + 1, '▀█▀', fg, bg); g.text(x + 2, y + 2, '┃', fg, bg); g.text(x + 1, y + 3, '▀▀▀', fg, bg); }

const SHOP_TYPES = {
  ramen: {
    w: [26, 42], weight: 5, gen(W, b) {
      const f = gfLayout(W, b, irnd(5, 7));
      const name = pick(['ラーメン', 'らーめん', '中華そば', '麺屋' + pick(JP_NAMES), 'つけ麺', '豚骨ラーメン', 'RAMEN']);
      fascia(W, b, f, name, pick(['lit', 'wood', 'white', 'black']), { hue: pick([0, 10, 40, 50]), sub: pick(['営業中', 'OPEN 11:00-3:00', '名物 味噌ラーメン', '替玉無料']), icon: iconBowl });
      const lc = hx('#ffcf8a');
      const door = storeFront(W, b, f, { kind: 'counter', lc, doorStyle: 'glass' });
      new Noren(W, door.x, door.y, door.w, Math.floor(door.h * 0.35), hx(pick(['#b01818', '#1a2a5a', '#f0f0e8', '#202020'])), pick(['ラーメン', '麺', 'らーめん', '中華']));
      if (chance(0.7)) lantern(W, door.x - 5, f.sfTop, hx('#e02020', 170), pick(['麺', '拉', '味']));
      propTicketMachine(W, b.x1 - 7, W.L.walkTop);
      if (chance(0.6)) propNobori(W, b.x0 + 2, W.L.walkTop + 1, hx(pick(['#d02020', '#f0d020', '#f0f0f0'])), pick(['ラーメン', '営業中', 'つけ麺', '大盛無料']));
      W.steamVents.push({ x: b.x0 + Math.floor(b.w * 0.7), y: f.sfTop - 1 });
    },
  },
  izakaya: {
    w: [28, 46], weight: 5, gen(W, b) {
      const f = gfLayout(W, b, irnd(5, 7));
      fascia(W, b, f, pick(['居酒屋 ' + pick(JP_NAMES), '酒場 ' + pick(JP_NAMES), '炉端', '大衆酒場', 'IZAKAYA']), pick(['wood', 'wood', 'black', 'white']), { sub: pick(['生ビール', '焼鳥・刺身', '飲み放題', '日本酒']) });
      const lc = hx('#ffb870');
      const door = storeFront(W, b, f, { kind: chance(0.5) ? 'counter' : 'tables', lc, doorStyle: 'wood' });
      new Noren(W, door.x, door.y, door.w, Math.floor(door.h * 0.4), hx(pick(['#1a2a5a', '#3a2010', '#b01818'])), pick(['酒', '居酒屋', 'いざかや', '大衆']));
      const lc2 = hx(pick(['#e02020', '#f0e8d0']), 170), lc3 = hx('#e02020', 170);
      for (let k = 0; k < irnd(2, 4); k++) lantern(W, b.x0 + 3 + k * 6, f.sfTop, k % 2 ? lc2 : lc3, pick(['酒', '焼', '鳥', '呑', '祭', '酒']));
      propCrates(W, b.x1 - 8, W.L.walkTop);
      if (chance(0.6)) propMenuBoard(W, door.x + door.w + 2, W.L.walkTop + 1);
      W.touts.push({ x: door.x + door.w + 1, b });
    },
  },
  konbini: {
    w: [40, 58], weight: 4, gen(W, b) {
      const f = gfLayout(W, b, 4);
      const hue = pick([120, 20, 210, 0, 280, 45]);
      const name = pick(['SUNNY MART', 'DAILY 24', 'HAPPY MART', 'QUICK STOP', 'STAR MART', 'GOOD DAY', 'CITY MART', 'MINI STOP 24']);
      fascia(W, b, f, name, 'white', { fg: hsl(hue, 0.95, 0.28, 0) });
      // stripes band
      const sy = f.fy + f.fh;
      for (let i = b.x0 + 1; i < b.x1 - 1; i++) { W.sg.put(i, sy, G('▀'), hsl(hue, 0.9, 0.45, 160), hsl(hue + 30, 0.9, 0.5, 160)); }
      const lc = hx('#f4f8ff');
      const door = storeFront(W, b, f, { kind: 'konbini', lc, doorStyle: 'auto', auto: true, dim: 0.62, e: 140, winTop: 1, spill: 1.2 });
      W.sg.text(door.x - 6, f.sfTop + 2, '24H', hx('#ff3030', 200));
      propTrash(W, b.x0 + 3, W.L.walkTop);
      if (chance(0.5)) propBike(W, b.x1 - 12, W.L.walkTop + 1);
      if (chance(0.5)) propAshtray(W, b.x0 + 13, W.L.walkTop + 1);
    },
  },
  arcade: {
    w: [36, 56], weight: 3, gen(W, b) {
      const f = gfLayout(W, b, irnd(7, 8));
      fascia(W, b, f, pick(['GAME', 'ゲーム', 'ARCADE', 'GAMES', 'PLAY LAND', 'UFO']), 'neon', { fx: pick(['rainbow', 'seq', 'dual', 'steady']) });
      W.decor.push(new Bulbs(b.x0 + 1, f.fy, b.w - 2, f.fh, hx('#ffe080', 255)));
      // claw machines inside the window
      const x = b.x0 + 1, w = b.w - 2;
      const dw = 8, dx = x + Math.floor(w / 2) - 4;
      const lc = hx('#e0b0ff');
      for (const [mx, mw] of [[x + 1, dx - x - 2], [dx + dw + 1, x + w - dx - dw - 2]]) {
        if (mw < 9) continue;
        glassWindow(W, mx, f.sfTop + 1, mw, f.base - f.sfTop - 1, 'none', lc, { dim: 0.25, e: 30 });
        for (let k = 0; k + 9 <= mw - 1; k += 9) W.decor.push(new ClawMachine(mx + 1 + k, f.sfTop + 2, f.base - f.sfTop - 3));
      }
      new Door(W, dx, f.sfTop + 1, dw, f.base - f.sfTop, lc, { style: 'auto', auto: true, shop: b });
      W.sg.text(dx - 1, f.sfTop, ' UFO CATCHER ', hx('#ffff60', 200));
    },
  },
  karaoke: {
    w: [32, 50], weight: 3, gen(W, b) {
      const f = gfLayout(W, b, irnd(7, 8));
      fascia(W, b, f, pick(['KARAOKE', 'カラオケ', 'SING!', 'MIC', 'ECHO']), 'neon', { icon: iconMic, fx: pick(['seq', 'pulse', 'steady', 'rainbow']) });
      const lc = hx('#c890ff');
      const door = storeFront(W, b, f, { kind: 'dark', lc, doorStyle: 'auto', auto: true, dim: 0.5, e: 90 });
      W.decor.push(new LedTicker(b.x0 + 2, f.sfTop - 0, Math.min(b.w - 4, 40), pick(['KARAOKE ¥500/30MIN', '1H ¥980 ALL DRINK', 'OPEN 24H WELCOME', 'カラオケ 30分 ¥500']), hx('#ff60c0', 255), { mode: 'braille' }));
      W.touts.push({ x: door.x - 3, b });
    },
  },
  sushi: {
    w: [28, 40], weight: 3, gen(W, b) {
      const f = gfLayout(W, b, irnd(5, 6));
      fascia(W, b, f, pick(['寿司', 'すし', '鮨 ' + pick(JP_NAMES), 'SUSHI', '回転寿司']), 'white', { fg: hx(pick(['#141414', '#1a2a6a', '#b01020'])), icon: iconFish });
      const lc = hx('#fff4e0');
      const door = storeFront(W, b, f, { kind: 'sushi', lc, doorStyle: 'wood' });
      new Noren(W, door.x, door.y, door.w, Math.floor(door.h * 0.35), hx(pick(['#1a2a5a', '#f0ece0', '#5a1a1a'])), pick(['寿司', 'すし', '鮨']));
      lantern(W, door.x + door.w + 1, f.sfTop, hx('#f4ecd8', 170), '鮨');
      if (chance(0.5)) propPlant(W, b.x0 + 3, W.L.walkTop);
    },
  },
  cafe: {
    w: [26, 40], weight: 4, gen(W, b) {
      const f = gfLayout(W, b, irnd(4, 6));
      const style = pick(['neon', 'wood', 'black']);
      fascia(W, b, f, pick(['CAFE', 'COFFEE', '喫茶 ' + pick(JP_NAMES), 'カフェ', 'CAFE ' + pick(EN_NAMES), '珈琲']), style, { icon: iconCup, fx: 'steady' });
      awning(W, b.x0 + 1, f.sfTop - 1, b.w - 2, hx(pick(['#2a4a3a', '#5a2020', '#20304a', '#3a2a1a'])), hx('#d8d0c0'), pick(['stripe', 'plain']));
      const lc = hx('#ffc070');
      storeFront(W, b, f, { kind: 'tables', lc, doorStyle: 'glass', winTop: 3 });
      propMenuBoard(W, b.x0 + 3, W.L.walkTop + 1);
      propPlant(W, b.x1 - 5, W.L.walkTop);
    },
  },
  bar: {
    w: [22, 34], weight: 3, gen(W, b) {
      const f = gfLayout(W, b, irnd(4, 6));
      fascia(W, b, f, pick(['BAR', 'BAR ' + pick(EN_NAMES), 'PUB', 'JAZZ', 'LOUNGE', 'BAR ' + pick(JP_NAMES)]), 'neon', { icon: iconGlass, fx: pick(['blink', 'faulty', 'steady', 'pulse']) });
      const lc = hx(pick(['#6a8aff', '#ff5aa0', '#a070ff']));
      storeFront(W, b, f, { kind: 'bar', lc, doorStyle: 'wood', dim: 0.35, e: 50 });
      W.sg.text(b.x0 + 2, f.sfTop, pick(['B1 ↓', '2F ↑', 'OPEN', 'B1F']), hx('#ffffff', 160));
    },
  },
  drug: {
    w: [34, 52], weight: 3, gen(W, b) {
      const f = gfLayout(W, b, irnd(5, 7));
      fascia(W, b, f, pick(['薬', 'くすり', 'DRUG', 'ドラッグ']), 'lit', { bg: hx(pick(['#ffe030', '#f04050', '#30a0f0']), 150), fg: hx('#141414'), sub: pick(['化粧品・日用品', 'TAX FREE', '医薬品 大特価']) });
      const lc = hx('#f8fbff');
      storeFront(W, b, f, { kind: 'drug', lc, doorStyle: 'auto', auto: true, dim: 0.6, e: 130, spill: 1.2 });
      // goods racks & price POPs out front
      const x0 = b.x0 + 2;
      for (let k = 0; k < Math.floor((b.w - 6) / 9); k++) {
        const xx = x0 + k * 9; if (k === Math.floor((b.w - 6) / 18)) continue;
        const items = []; for (let i = 0; i < 14; i++) items.push(hx(pick(['#ff4060', '#40a0ff', '#ffd030', '#60e080', '#ffffff', '#ff80c0'])));
        const price = pick(['¥98', '¥198', '¥298', '¥398', '特価', '激安']);
        addProp(W, xx, W.L.walkTop, (g) => {
          g.text(xx, W.L.walkTop - 5, price.padEnd(4, ' '), hx('#e02020', 60), hx('#ffe040', 120));
          for (let r = 0; r < 2; r++) for (let i = 0; i < 7; i++) g.put(xx + i, W.L.walkTop - 3 + r * 2, G(pick(['▪', '■', '▮', '●'])), scaleC(items[r * 7 + i], 0.9, 40), hx('#303040'));
          g.text(xx, W.L.walkTop - 2, '▔▔▔▔▔▔▔', hx('#808090'));
          g.text(xx, W.L.walkTop, '▀▀▀▀▀▀▀', hx('#505060'));
        });
      }
    },
  },
  books: {
    w: [26, 40], weight: 2, gen(W, b) {
      const f = gfLayout(W, b, irnd(5, 6));
      fascia(W, b, f, pick(['本', 'BOOKS', '書店', 'MANGA', '古本', 'マンガ']), pick(['lit', 'white', 'wood']));
      storeFront(W, b, f, { kind: 'books', lc: hx('#fff0d0'), doorStyle: 'glass' });
    },
  },
  electronics: {
    w: [34, 52], weight: 2, gen(W, b) {
      const f = gfLayout(W, b, irnd(5, 7));
      fascia(W, b, f, pick(['家電', 'ELECTRONICS', 'カメラ', 'DIGITAL', 'PC SHOP']), 'lit', { hue: pick([0, 210, 50]), sub: pick(['免税 TAX FREE', 'ポイント10倍', '最安値に挑戦']) });
      const lc = hx('#e8f0ff');
      const x = b.x0 + 2, w = b.w - 4;
      const dw = 8, dx = x + w - dw - 1;
      const wy = f.sfTop + 1, wh = f.base - wy;
      glassWindow(W, x, wy, dx - x - 1, wh, 'none', lc, { dim: 0.3, e: 30 });
      // TV wall
      for (let ty = wy + 1; ty + 3 < wy + wh - 1; ty += 4) for (let tx = x + 1; tx + 6 < dx - 1; tx += 7) W.decor.push(new TV(tx, ty, 6, 3));
      new Door(W, dx, f.sfTop + 1, dw, f.base - f.sfTop, lc, { style: 'auto', auto: true, shop: b });
    },
  },
  laundry: {
    w: [24, 36], weight: 2, gen(W, b) {
      const f = gfLayout(W, b, irnd(4, 5));
      fascia(W, b, f, pick(['コインランドリー', 'LAUNDRY', 'COIN LAUNDRY', 'ランドリー']), pick(['lit', 'white']), { hue: 200 });
      const lc = hx('#e0f4ff');
      const x = b.x0 + 2, w = b.w - 4, dw = 7, dx = x + w - dw - 1;
      glassWindow(W, x, f.sfTop + 1, dx - x - 1, f.base - f.sfTop - 1, 'none', lc, { dim: 0.55, e: 110, spill: 1 });
      for (let k = 0; x + 2 + k * 7 + 6 < dx - 1; k++) W.decor.push(new Washer(x + 2 + k * 7, f.base - 7, chance(0.6)));
      new Door(W, dx, f.sfTop + 1, dw, f.base - f.sfTop, lc, { style: 'glass', shop: b });
    },
  },
  barber: {
    w: [22, 32], weight: 2, gen(W, b) {
      const f = gfLayout(W, b, irnd(4, 5));
      fascia(W, b, f, pick(['HAIR', 'BARBER', '理容', 'CUT ' + pick(EN_NAMES), '美容室']), pick(['white', 'lit', 'black']));
      const lc = hx('#fff8f0');
      const door = storeFront(W, b, f, { kind: 'none', lc, doorStyle: 'glass', dim: 0.5, e: 80 });
      W.decor.push(new BarberPole(b.x0 + 2, f.sfTop + 1));
      // mirror & chairs
      W.sg.text(door.x + door.w + 3, f.sfTop + 3, '▛▀▀▜ ▛▀▀▜', hx('#c0d8f0', 40));
      W.sg.text(door.x + door.w + 3, f.sfTop + 7, '▙██▟ ▙██▟', hx('#2a2a2a'));
    },
  },
  takoyaki: {
    w: [22, 30], weight: 2, gen(W, b) {
      const f = gfLayout(W, b, irnd(5, 6));
      fascia(W, b, f, pick(['たこ焼', 'たこやき', 'TAKOYAKI', '焼きそば', '大判焼']), 'lit', { bg: hx('#f05020', 140), fg: hx('#ffffff', 200) });
      // open counter stall
      const lc = hx('#ffd080');
      const x = b.x0 + 2, w = b.w - 4, y = f.sfTop + 1;
      interior(W, x, y, w, f.base - y - 4, 'none', lc, { dim: 0.6, e: 120 });
      for (let i = 0; i < w; i++) { W.sg.put(x + i, f.base - 4, G('▄'), hx('#c0c0c0', 30)); for (let j = f.base - 3; j <= f.base; j++) W.sg.put(x + i, j, G(j === f.base - 3 ? '◍' : '█'), hx(j === f.base - 3 ? '#6a3010' : '#8a2a10'), j === f.base - 3 ? hx('#2a2a2a') : undefined); }
      W.cooks.push({ x: x + Math.floor(w / 2) - 1, y: f.base - 4 });
      W.steamVents.push({ x: x + 4, y: f.base - 5 }); W.steamVents.push({ x: x + w - 5, y: f.base - 5 });
      W.lightSpill.push({ x0: x, x1: x + w, c: lc, k: 1 });
      propNobori(W, b.x1 - 4, W.L.walkTop + 1, hx('#f0d020'), pick(['たこ焼', '焼きたて', '8個500円']));
    },
  },
  yakitori: {
    w: [24, 34], weight: 2, gen(W, b) {
      const f = gfLayout(W, b, irnd(5, 6));
      fascia(W, b, f, pick(['焼鳥', 'やきとり', '串焼', 'YAKITORI', 'もつ焼']), pick(['wood', 'black']), { sub: '炭火焼' });
      const lc = hx('#ffa860');
      const door = storeFront(W, b, f, { kind: 'counter', lc, doorStyle: 'wood' });
      for (let k = 0; k < 3; k++) lantern(W, b.x0 + 2 + k * 5, f.sfTop, hx('#e02020', 170), pick(['焼', '鳥', '串']));
      W.smokeVents.push({ x: door.x + door.w + 3, y: f.sfTop + 2 });
      propCrates(W, b.x1 - 7, W.L.walkTop);
    },
  },
  florist: {
    w: [22, 32], weight: 2, gen(W, b) {
      const f = gfLayout(W, b, irnd(4, 5));
      fascia(W, b, f, pick(['FLOWER', '花', 'FLORIST', 'フラワー', 'BLOOM']), pick(['white', 'wood', 'lit']), { hue: 330 });
      storeFront(W, b, f, { kind: 'none', lc: hx('#fff0e0'), doorStyle: 'glass' });
      propFlowers(W, b.x0 + 2, W.L.walkTop, b.w - 12);
    },
  },
  vintage: {
    w: [26, 40], weight: 2, gen(W, b) {
      const f = gfLayout(W, b, irnd(4, 6));
      fascia(W, b, f, pick(['VINTAGE', '古着', 'USED', 'SELECT', 'FASHION', 'STREET']), pick(['neon', 'black', 'white']), { fx: 'steady' });
      storeFront(W, b, f, { kind: 'racks', lc: hx('#fff0e0'), doorStyle: 'glass' });
      if (chance(0.5)) addProp(W, b.x0 + 3, W.L.walkTop, (g) => { const c = hx(pick(CLOTH)); g.text(b.x0 + 3, W.L.walkTop - 8, '▁▄▁', hx('#d0c0b0')); g.text(b.x0 + 3, W.L.walkTop - 7, '▐█▌', hx('#d0c0b0')); g.text(b.x0 + 2, W.L.walkTop - 6, '▟███▙', c); g.text(b.x0 + 2, W.L.walkTop - 5, '▐███▌', c); g.text(b.x0 + 3, W.L.walkTop - 4, '███', c); g.text(b.x0 + 3, W.L.walkTop - 3, '▌ ▐', hx('#c0b0a0')); g.text(b.x0 + 3, W.L.walkTop - 2, '▌ ▐', hx('#c0b0a0')); g.text(b.x0 + 3, W.L.walkTop - 1, '┴─┴', hx('#606060')); });
    },
  },
  pachinko: {
    w: [44, 64], weight: 1.5, gen(W, b) {
      const f = gfLayout(W, b, 8);
      fascia(W, b, f, pick(['パチンコ', 'SLOT', 'PACHINKO', '777']), 'neon', { fx: pick(['rainbow', 'seq', 'dual']) });
      W.decor.push(new Bulbs(b.x0 + 1, f.fy, b.w - 2, f.fh, hx('#fff0a0', 255)));
      const lc = hx('#ffe0a0');
      storeFront(W, b, f, { kind: 'none', lc, doorStyle: 'auto', auto: true, dim: 0.5, e: 120, spill: 1.3 });
      W.decor.push(new Bulbs(b.x0 + 1, f.sfTop, b.w - 2, f.base - f.sfTop + 1, hx('#ff60a0', 255)));
    },
  },
  bakery: {
    w: [24, 34], weight: 2, gen(W, b) {
      const f = gfLayout(W, b, irnd(4, 5));
      fascia(W, b, f, pick(['パン', 'BAKERY', 'BOULANGERIE', 'ベーカリー', 'BREAD']), pick(['wood', 'white']));
      awning(W, b.x0 + 1, f.sfTop - 1, b.w - 2, hx('#8a2a2a'), hx('#e8e0d0'), 'stripe');
      storeFront(W, b, f, { kind: 'bakery', lc: hx('#ffd8a0'), doorStyle: 'glass', winTop: 3 });
    },
  },
  liquor: {
    w: [24, 34], weight: 1.5, gen(W, b) {
      const f = gfLayout(W, b, irnd(5, 6));
      fascia(W, b, f, pick(['酒', '酒店', 'LIQUOR', '地酒']), pick(['wood', 'white']), { sub: '日本酒・焼酎・ワイン' });
      storeFront(W, b, f, { kind: 'liquor', lc: hx('#fff0d0'), doorStyle: 'glass' });
      propCrates(W, b.x0 + 3, W.L.walkTop); propCrates(W, b.x1 - 9, W.L.walkTop);
      // sugidama (cedar ball)
      W.sg.text(b.x0 + 2, f.sfTop + 1, '▄██▄', hx('#3a5a2a')); W.sg.text(b.x0 + 2, f.sfTop + 2, '████', hx('#4a6a3a')); W.sg.text(b.x0 + 2, f.sfTop + 3, '▀██▀', hx('#3a5a2a'));
    },
  },
  shutter: {
    w: [22, 40], weight: 2, gen(W, b) {
      const f = gfLayout(W, b, irnd(4, 5));
      fascia(W, b, f, pick(['テナント募集', 'CLOSED', '定休日', 'FOR RENT', '貸店舗']), pick(['white', 'black']), {});
      const g = W.sg, c = scaleC(hx('#8a9098'), 0.35 + W.T.dark * 0.15, 0);
      for (let j = f.sfTop; j <= f.base; j++) for (let i = b.x0 + 1; i < b.x1 - 1; i++) g.put(i, j, G(j % 2 ? '═' : '─'), scaleC(c, j % 2 ? 1 : 0.8, 0), scaleC(c, 0.55, 0));
      // graffiti
      if (chance(0.7)) {
        const tag = pick(['TOKYO', 'KAWAII', 'NEKO', 'ZZZ', 'LOVE', 'YO', 'REAL', 'DAMN', '夢', 'X']);
        const m = mask5x7(tag.replace(/[^A-Z]/g, '') || 'XO');
        if (m.w < b.w - 4) drawMaskHalf(g, m, b.x0 + 2 + irnd(0, Math.max(0, b.w - 4 - m.w)), f.sfTop + irnd(2, 5), hsl(rnd(0, 360), 0.8, 0.55, 30), undefined);
      }
      g.text(b.x0 + 3, f.base - 3, '□ 0120-' + irnd(100, 999) + '-' + irnd(100, 999), hx('#e0e0e0', 10), hx('#d0d0d0', 0));
    },
  },
};

// alley between buildings — lanterns receding, warm glow
function genAlley(W, x0, w) {
  const g = W.sg, L = W.L;
  const top = L.gTop - irnd(10, 30);
  for (let y = Math.max(0, top); y <= L.base; y++) for (let x = x0; x < x0 + w; x++) {
    if (!g.inb(x, y)) continue;
    const i = y * g.w + x;
    if (y < L.gTop - 2) { g.ch[i] = 0; g.bg[i] = hx('#07070c'); g.z[i] = Z_BLD - 1; continue; }
    const d = Math.abs(x - x0 - w / 2) / (w / 2);
    g.ch[i] = 0; g.bg[i] = mixC(hx('#3a2418', 40), hx('#0a0808'), d * 0.8, 30); g.z[i] = Z_BLD;
  }
  // receding side walls
  for (let y = L.gTop - 2; y <= L.base; y++) { g.put(x0, y, G('▌'), hx('#1a1414')); g.put(x0 + w - 1, y, G('▐'), hx('#1a1414')); }
  // lantern string
  for (let k = 0; k < 3; k++) {
    const yy = L.gTop + 1 + k * 3, xx = x0 + 1 + (k % 2);
    g.text(x0 + 1, yy - 1, '╌'.repeat(Math.max(1, w - 2)), hx('#5a4030'));
    g.put(xx + 1, yy, G('●'), hx(k % 2 ? '#ff5030' : '#ffb060', 220));
    g.put(xx + 3, yy + 1, G('●'), hx('#ff5030', 220));
  }
  g.text(x0 + 1, L.gTop + 10, pick(['横丁', '路地', '小道']).slice(0, Math.floor((w - 2) / 2)), hx('#ffd080', 150));
  W.lightSpill.push({ x0, x1: x0 + w, c: hx('#ff9a50'), k: 0.6 });
}

// a small torii and stone lanterns between buildings
function genShrine(W, x0, w) {
  const g = W.sg, L = W.L;
  for (let y = L.gTop - 14; y <= L.base; y++) for (let x = x0; x < x0 + w; x++) {
    if (!g.inb(x, y)) continue; const i = y * g.w + x;
    g.ch[i] = 0; g.bg[i] = y < L.gTop - 6 ? g.bg[i] : hx('#0b0d0c'); g.z[i] = y < L.gTop - 6 ? g.z[i] : Z_BLD;
  }
  // trees silhouette
  for (let y = L.gTop - 14; y < L.gTop + 2; y++) for (let x = x0; x < x0 + w; x++) {
    const dx = (x - x0 - w / 2) / (w / 2), dy = (y - (L.gTop - 6)) / 8;
    if (dx * dx + dy * dy < 1 + noise1(x * 0.5 + y) * 0.3 && g.inb(x, y)) { const i = y * g.w + x; g.ch[i] = G(pick(['♣', '▓', '♠'])); g.fg[i] = hx('#14281a'); g.bg[i] = hx('#0a140c'); g.z[i] = Z_BLD; }
  }
  const red = hx('#d0301c', 60), cx = x0 + Math.floor(w / 2);
  const tw = Math.min(w - 2, 18), tx = cx - Math.floor(tw / 2), ty = L.gTop + 3;
  for (let i = -1; i <= tw; i++) { g.put(tx + i, ty, G('▄'), hx('#202020')); g.put(tx + i, ty + 1, G('▀'), red); }
  for (let i = 0; i < tw; i++) g.put(tx + i, ty + 3, G('━'), red);
  g.put(cx - 1, ty + 2, G('▐'), red); g.put(cx, ty + 2, G('█'), hx('#202020')); g.put(cx + 1, ty + 2, G('▌'), red);
  for (let j = ty + 1; j <= L.base; j++) { g.put(tx + 2, j, G('█'), red); g.put(tx + tw - 3, j, G('█'), red); }
  // stone lanterns
  for (const sx of [x0 + 1, x0 + w - 4]) { g.text(sx, L.base - 5, '▗▄▖', hx('#6a6a6a')); g.text(sx, L.base - 4, '▐●▌', hx('#ffd080', 200), hx('#5a5a5a')); g.text(sx, L.base - 3, '▀█▀', hx('#5a5a5a')); g.text(sx + 1, L.base - 2, '█', hx('#5a5a5a')); g.text(sx, L.base - 1, '▄█▄', hx('#5a5a5a')); }
  // steps
  for (let i = tx + 3; i < tx + tw - 3; i++) g.put(i, L.base, G('▁'), hx('#7a7a7a'));
}

// a coin parking lot with a big P sign
function genParking(W, x0, w) {
  const g = W.sg, L = W.L;
  for (let y = L.gTop - 4; y <= L.base; y++) for (let x = x0; x < x0 + w; x++) {
    if (!g.inb(x, y)) continue; const i = y * g.w + x;
    if (y < L.base - 2) { g.z[i] = g.z[i] > Z_BLD - 1 ? g.z[i] : Z_SKY; continue; }
    g.ch[i] = 0; g.bg[i] = hx('#121216'); g.z[i] = Z_BLD;
  }
  // back fence
  for (let x = x0; x < x0 + w; x++) { g.put(x, L.base - 6, G('┬'), hx('#4a4a50')); for (let j = L.base - 5; j < L.base - 2; j++) g.put(x, j, G((x - x0) % 2 ? '│' : '╳'), hx('#2a2a30')); }
  // P sign on a pole
  const px = x0 + 3;
  for (let j = L.gTop - 2; j <= L.base; j++) g.put(px + 2, j, G('┃'), hx('#6a6a70'));
  for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) g.put(px - 1 + i, L.gTop - 8 + j, G(' '), 0, hx('#1a50c0', 150));
  drawMaskHalf(g, mask5x7('P'), px + 1, L.gTop - 7, hx('#ffffff', 255));
  g.text(px - 1, L.gTop - 3, '¥300/20分', hx('#ffe040', 200), hx('#101010'));
  W.lightSpill.push({ x0: x0, x1: x0 + w, c: hx('#c0d0ff'), k: 0.3 });
  W.parking = { x0, w };
}

// a nook with vending machines
function genVendingNook(W, x0, w) {
  const g = W.sg, L = W.L;
  for (let y = L.gTop; y <= L.base; y++) for (let x = x0; x < x0 + w; x++) {
    if (!g.inb(x, y)) continue; const i = y * g.w + x;
    g.ch[i] = 0; g.bg[i] = hx('#0e0e12'); g.z[i] = Z_BLD;
  }
  for (let x = x0; x < x0 + w; x++) g.put(x, L.gTop, G('▀'), hx('#3a3a40'));
  const n = Math.floor(w / 10);
  for (let k = 0; k < n; k++) propVending(W, x0 + 1 + k * 10, L.walkTop);
  if (chance(0.6)) propAshtray(W, x0 + w - 3, L.walkTop + 2);
}

// --- animated shop details -------------------------------------------------------
class ClawMachine {
  constructor(x, y, h) { this.x = x; this.y = y; this.h = Math.max(6, h); this.c = hsl(rnd(0, 360), 0.8, 0.55, 160); this.ph = rnd(0, 20); this.toys = []; for (let i = 0; i < 6; i++) this.toys.push([pick(['●', '◕', '♥', '★', '◉', '▲']), hsl(rnd(0, 360), 0.7, 0.65, 60)]); }
  draw(g, t) {
    const x = this.x, y = this.y, h = this.h, c = this.c;
    g.text(x, y, '▛▀▀▀▀▀▀▜', c);
    for (let j = 1; j < h - 2; j++) { g.put(x, y + j, G('▌'), c); g.put(x + 7, y + j, G('▐'), c); for (let i = 1; i < 7; i++) g.put(x + i, y + j, G(' '), 0, hx('#3a2a50', 50)); }
    this.toys.forEach(([ch, tc], i) => g.put(x + 1 + i, y + h - 3, G(ch), tc, hx('#3a2a50', 50)));
    const cyc = (t + this.ph) % 8;
    const cx = x + 1 + Math.round(2.5 + 2.5 * Math.sin((t + this.ph) * 0.7));
    const drop = cyc < 3 ? 0 : cyc < 4.5 ? (cyc - 3) / 1.5 : cyc < 6 ? 1 - (cyc - 4.5) / 1.5 : 0;
    const len = Math.round(drop * (h - 5));
    for (let j = 1; j <= len; j++) g.put(cx, y + j, G('│'), hx('#d0d0d0', 40), hx('#3a2a50', 50));
    g.put(cx, y + 1 + len, G(drop > 0.9 ? 'Ѫ' : 'ψ'), hx('#e0e0e0', 80), hx('#3a2a50', 50));
    g.text(x, y + h - 2, '▙▄▄▄▄▄▄▟', c);
    g.text(x + 1, y + h - 1, '█▀██▀█', scaleC(c, 0.6, 30));
  }
}
class TV {
  constructor(x, y, w, h) { this.x = x; this.y = y; this.w = w; this.h = h; this.prog = irnd(0, 4); this.ph = rnd(0, 30); }
  draw(g, t) {
    const p = (this.prog + Math.floor((t + this.ph) / 6)) % 5;
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      let c, ch = ' ';
      if (p === 0) c = hsl(i * 50, 0.9, 0.5, 150); // color bars
      else if (p === 1) { c = hx('#202020', 40); ch = pick(['░', '▒', '▓', ' ']); } // static
      else if (p === 2) c = hsl(200 + 30 * Math.sin(t + i * 0.5), 0.8, 0.35 + 0.15 * Math.sin(t * 2 + j), 140);
      else if (p === 3) c = hsl((t * 60 + i * 20 + j * 30) % 360, 0.9, 0.45, 150);
      else { c = hx('#102040', 80); if (j === 1 && i > 0 && i < this.w - 1) { ch = 'NEWS'[Math.floor(i + t * 4) % 4]; } }
      g.put(this.x + i, this.y + j, G(ch), p === 1 ? hx('#d0d0d0', 60) : hx('#ffffff', 120), c);
    }
    g.text(this.x, this.y + this.h, '▀'.repeat(this.w), hx('#1a1a1a'));
  }
}
class Washer {
  constructor(x, y, on) { this.x = x; this.y = y; this.on = on; this.c = hsl(rnd(0, 360), 0.5, 0.6); this.sp = rnd(2, 5); }
  draw(g, t) {
    const x = this.x, y = this.y, b = hx('#d8dce0', 30);
    g.text(x, y, '▄▄▄▄▄▄', b);
    for (let j = 1; j <= 5; j++) g.text(x, y + j, '██████', b);
    g.text(x + 1, y + 1, '▪ ◦◦', this.on ? hx('#40ff80', 200) : hx('#404040'), b);
    const f = Math.floor(t * this.sp * 4) % 4;
    g.put(x + 1, y + 2, G('╭'), hx('#606870'), b); g.put(x + 4, y + 2, G('╮'), hx('#606870'), b);
    g.put(x + 1, y + 4, G('╰'), hx('#606870'), b); g.put(x + 4, y + 4, G('╯'), hx('#606870'), b);
    const inner = hx('#203040', 20);
    for (let j = 2; j <= 4; j++) for (let i = 2; i <= 3; i++) g.put(x + i, y + j, G(' '), 0, inner);
    if (this.on) { const sp = ['◜', '◝', '◞', '◟'][f]; g.put(x + 2, y + 3, G(sp), this.c, inner); g.put(x + 3, y + 3, G('◝◞◟◜'[f]), this.c, inner); g.put(x + 2 + (f % 2), y + 2 + (f > 1 ? 2 : 0), G('≈'), hx('#a0d0ff', 40), inner); }
  }
}
class BarberPole {
  constructor(x, y) { this.x = x; this.y = y; }
  draw(g, t) {
    g.text(this.x, this.y, '▄▄', hx('#d0d0d0'));
    for (let j = 1; j <= 6; j++) {
      const k = Math.floor(j + t * 4) % 3;
      const c = [hx('#e02020', 150), hx('#f0f0f0', 150), hx('#2040e0', 150)][k];
      const c2 = [hx('#e02020', 150), hx('#f0f0f0', 150), hx('#2040e0', 150)][(k + 1) % 3];
      g.put(this.x, this.y + j, G('▞'), c, c2); g.put(this.x + 1, this.y + j, G('▞'), c2, c);
    }
    g.text(this.x, this.y + 7, '▀▀', hx('#d0d0d0'));
  }
}

// a deck that deals shop types with few repeats
function makeShopDeck(T, seed) {
  const rng = mulberry32(seed >>> 0);
  const names = Object.keys(SHOP_TYPES);
  let deck = [];
  const refill = () => { deck = []; for (const n of names) { const w = SHOP_TYPES[n].weight; const c = Math.max(1, Math.round(w * rnd(0.3, 1))); for (let i = 0; i < c; i++) deck.push(n); } shuffle(deck); };
  withRng(rng, refill);
  let last = null;
  return {
    next() {
      return withRng(rng, () => {
        if (!deck.length) refill();
        let n = deck.pop();
        if (n === last && deck.length) { deck.unshift(n); n = deck.pop(); }
        const closed = R() < T.closed;
        last = n;
        const orig = SHOP_TYPES[n];
        if (T.time === 'late' && closed) n = 'shutter';
        return Object.assign({ name: n, wOrig: orig.w }, SHOP_TYPES[n]);
      });
    },
  };
}

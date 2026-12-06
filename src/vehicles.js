// ============================================================================
//  vehicles.js — procedural pixel cars (half-block), traffic signal, lanes
// ============================================================================

const CAR_COLORS = ['#e8e8e8', '#f4f4f4', '#101014', '#1c1c22', '#8a8e96', '#b8bcc4', '#2a3a6a', '#8a1a1a', '#c02030', '#1a4a3a',
  '#d8c8a0', '#4a3a2a', '#2a5ab0', '#e0a020', '#3a6a4a', '#6a2a5a', '#f0d0d8', '#5a7a8a', '#c86a20', '#202a3a'];

// Pixel buffer helper: pixels are 1 col wide, 1/2 row tall (nearly square).
class PixBuf {
  constructor(w, h) { this.w = w; this.h = h; this.c = new Array(w * h).fill(0); this.det = []; }
  set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.c[y * this.w + x] = c; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.c[y * this.w + x] : 0; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  // detail char on cell (cx, cy) in cell coords
  d(cx, cy, ch, fg) { this.det.push([cx, cy, ch, fg]); }
  // compile to cell list: [dx, dy, glyph, fg, bg, flags]
  compile(flip) {
    const rows = Math.ceil(this.h / 2), cells = [];
    const dmap = new Map();
    for (const [cx, cy, ch, fg] of this.det) dmap.set(cy * 1000 + cx, [ch, fg]);
    for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < this.w; cx++) {
      const t = this.get(cx, cy * 2), b = this.get(cx, cy * 2 + 1);
      const det = dmap.get(cy * 1000 + cx);
      const X = flip ? this.w - 1 - cx : cx;
      if (det && (t || b)) {
        const bgc = b || t;
        cells.push([X, cy, G(flip ? mirrorCh(det[0]) : det[0]), det[1], t && b ? bgc : undefined, 0]);
        if (t && b && t !== b) { /* detail sits on bottom colour */ }
        continue;
      }
      if (!t && !b) continue;
      if (t && b) { if (t === b) cells.push([X, cy, G_SPACE, t, t, 0]); else cells.push([X, cy, G('▀'), t, b, 0]); }
      else if (t) cells.push([X, cy, G('▀'), t, undefined, 0]);
      else cells.push([X, cy, G('▄'), b, undefined, 0]);
    }
    return { cells, w: this.w, h: rows };
  }
}


// --- pixel drawing helpers -----------------------------------------------------------
function pbDisc(pb, cx, cy, r, c) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
    if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.15) pb.set(x, y, c);
}
function pbLine(pb, x0, y0, x1, y1, c, th = 1) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2) + 1;
  for (let i = 0; i <= n; i++) {
    const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
    if (th <= 1) pb.set(Math.round(x), Math.round(y), c); else pbDisc(pb, x, y, th / 2, c);
  }
}
function pbPoly(pb, pts, c) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    if (inside) pb.set(x, y, c);
  }
}

// --- motorcycles: bike + rider (+ passenger) painted into one pixel sprite ------------------
const MOTO_TYPES = {
  //        w   r    rear front  colours
  sport:   { w: 22, r: 2.6, rx: 4, fx: 17.5, cols: ['#d01c24', '#1c4cc8', '#2fae3a', '#101012', '#f0f0f0', '#f07818', '#e8c020', '#6a1aa8'] },
  naked:   { w: 20, r: 2.6, rx: 3.6, fx: 16, cols: ['#202024', '#8a1a1a', '#2a3a6a', '#c0c4c8', '#c86a20', '#3a5a3a'] },
  cruiser: { w: 25, r: 2.7, rx: 4, fx: 21, cols: ['#0c0c0e', '#4a0c14', '#1a2448', '#2a2a2e', '#5a4a3a'] },
  scooter: { w: 17, r: 2.0, rx: 3.8, fx: 13.5, cols: ['#f0f0f0', '#d02020', '#202020', '#2050c0', '#e0a020', '#e888b0', '#30a0a0'] },
  cub:     { w: 17, r: 2.4, rx: 3.6, fx: 13.6, cols: ['#c82020', '#2a5ab0', '#2a7a4a', '#e8e8e8', '#202020'] },
  vespa:   { w: 16, r: 1.9, rx: 3.6, fx: 12.6, cols: ['#9ed8c4', '#f0e6c8', '#a8c8ec', '#d83040', '#f0d060', '#f4b8c8', '#3a4a6a'] },
  maxi:    { w: 21, r: 2.2, rx: 4, fx: 17, cols: ['#c0c4c8', '#202024', '#f0f0f0', '#2a3a5a', '#6a6e74'] },
};
function buildMoto(v, T, amb) {
  const sub = v.moto = wpick([[3, 'scooter'], [2.2, 'sport'], [1.6, 'naked'], [1.2, 'cruiser'], [1.6, 'cub'], [1.2, 'vespa'], [1.2, 'maxi']]);
  const M = MOTO_TYPES[sub];
  const w = M.w, h = 22, G0 = h - 1, r = M.r, yc = G0 - r + 0.3;
  const pb = new PixBuf(w, h);
  const A = (hex, k = 1) => scaleC(hx(hex), amb * k, 0);
  const bodyHex = pick(M.cols);
  const B = A(bodyHex, 0.9), Bd = A(bodyHex, 0.62), Bh = A(bodyHex, 1.12);
  const K = A('#18181c'), Kd = A('#0c0c0e'), Mt = A('#b8bcc4', 0.85), Md = A('#6a6e76', 0.85), S = A('#1a1412');
  const LIGHT = withE(hx('#fff4d8'), 255), TAIL = withE(hx('#ff1a1a'), 210);
  const rx = M.rx, fx = M.fx;
  // rider & passenger looks
  const rider = makeLook('adult', T);
  const helmet = A(pick(['#f0f0f0', '#101012', '#c01c24', '#e8c020', '#5a5e66', '#e888b0', '#2050c0', '#f07818']), 0.95);
  const visor = withE(hx(pick(['#1a2a3a', '#2a1a3a', '#101018', '#3a2a10'])), 30);
  const jacket = scaleC(rider.topC, amb * 0.85, 0);
  const pants = scaleC(rider.botC, amb * 0.8, 0), shoe = scaleC(rider.shoes, amb * 0.8, 0), glove = A('#141414');
  const hairC = scaleC(rider.hair, amb * 0.9, 0);
  const longHair = rider.fem && chance(0.55);
  // ---- bike ----
  const wheelsAt = [[rx, yc], [fx, yc]];
  let hip, bar, peg, lean = 0, floor = null;
  if (sub === 'sport') {
    pbPoly(pb, [[0.5, yc - 7.5], [8, yc - 5.5], [8, yc - 3.5], [3, yc - 5]], B);           // tail
    pbLine(pb, 3.5, yc - 3.2, 7.5, yc - 2.2, Mt, 1.6);                                        // exhaust
    pbLine(pb, rx, yc, 8.5, yc - 2, Md, 1.4);                                                 // swingarm
    pbPoly(pb, [[6.5, yc - 3.8], [13, yc - 3.8], [12.5, yc - 0.2], [7.5, yc - 0.2]], K);    // engine
    pbPoly(pb, [[9, yc - 4.5], [11, yc - 7.2], [14, yc - 7.4], [14.5, yc - 4.5]], Bh);      // tank
    pbPoly(pb, [[12.5, yc - 6], [19.5, yc - 8.2], [21, yc - 5], [18.5, yc - 1.2], [12, yc - 1.5]], B); // fairing
    pbLine(pb, 17, yc - 9, 19.5, yc - 8.4, withE(hx('#506070'), 20), 1);                       // screen
    pbLine(pb, 4, yc - 6.6, 9.5, yc - 5.3, S, 1.4);                                           // seat
    pbLine(pb, fx, yc, 16.6, yc - 5, Mt, 1.2);                                                // fork
    pb.set(20.5, yc - 5, LIGHT); pb.set(1, yc - 7, TAIL);
    hip = [7.5, yc - 7]; bar = [16, yc - 8]; peg = [9.5, yc - 2.5]; lean = 0.95;
  } else if (sub === 'naked') {
    pbPoly(pb, [[1, yc - 6.5], [7, yc - 5.5], [6.5, yc - 4], [2.5, yc - 4.8]], B);
    pbLine(pb, 3, yc - 3, 8, yc - 2, Mt, 1.6);
    pbLine(pb, rx, yc, 8, yc - 2, Md, 1.4);
    pbPoly(pb, [[6, yc - 4.5], [12.5, yc - 4.5], [12, yc - 0.5], [7, yc - 0.5]], K);
    pbLine(pb, 7.5, yc - 1.5, 11, yc - 1.5, Mt, 1);
    pbPoly(pb, [[8, yc - 5], [9.5, yc - 8.2], [13.5, yc - 8.2], [14, yc - 5]], Bh);
    pbLine(pb, 3.5, yc - 6.4, 8.5, yc - 6, S, 1.4);
    pbLine(pb, fx, yc, 14.6, yc - 8, Mt, 1.2);
    pbDisc(pb, 16.4, yc - 7.2, 1.1, LIGHT); pb.set(1, yc - 6.5, TAIL);
    pbLine(pb, 13.5, yc - 9.6, 15, yc - 9.2, K, 1);
    hip = [7, yc - 7]; bar = [14, yc - 9.6]; peg = [9, yc - 2.5]; lean = 0.35;
  } else if (sub === 'cruiser') {
    pbPoly(pb, [[0.5, yc - 3.5], [2, yc - 5.6], [6, yc - 5.6], [7.5, yc - 3]], B);        // rear fender
    pbLine(pb, 2, yc - 1.8, 9, yc - 1.4, Mt, 1.8);                                          // pipes
    pbLine(pb, 3, yc - 2.8, 10, yc - 2.3, Mt, 1.2);
    pbPoly(pb, [[8.5, yc - 4.8], [13.5, yc - 4.8], [13, yc - 0.6], [9, yc - 0.6]], Mt);   // v-twin chrome
    pbLine(pb, 10, yc - 4, 11.5, yc - 1, Md, 1);
    pbPoly(pb, [[10.5, yc - 5], [12, yc - 7.6], [16, yc - 7.4], [16.5, yc - 5]], Bh);    // tank
    pbLine(pb, 4.5, yc - 5.6, 10.5, yc - 5.2, S, 1.8);                                      // low seat
    pbLine(pb, fx, yc, 16.5, yc - 9, Mt, 1.2);                                              // raked fork
    pbPoly(pb, [[18.5, yc - 2.5], [21, yc - 3.6], [23.5, yc - 2.5]], B);                  // front fender
    pbDisc(pb, 18.6, yc - 8.2, 1.2, LIGHT); pb.set(0.5, yc - 4.5, TAIL);
    pbLine(pb, 16.5, yc - 9, 16, yc - 12, Mt, 1);                                           // ape bars
    hip = [7.5, yc - 6.2]; bar = [15.6, yc - 12]; peg = [15, yc - 2]; lean = -0.2;
  } else if (sub === 'scooter' || sub === 'cub' || sub === 'vespa' || sub === 'maxi') {
    if (sub === 'vespa') {
      pbDisc(pb, 3.6, yc - 2.6, 3.8, B); pbDisc(pb, 4.2, yc - 2.2, 3.6, B);
      pbLine(pb, 1.5, yc - 4.5, 4, yc - 5.6, Bh, 1);
    } else if (sub === 'maxi') {
      pbPoly(pb, [[0.5, yc - 5], [10, yc - 6], [11, yc - 1.4], [2, yc - 1.4]], B);
      pbPoly(pb, [[13, yc - 1], [14, yc - 7.5], [16.5, yc - 9], [18, yc - 4], [16, yc - 1]], B);
      pbLine(pb, 15.5, yc - 13, 17.5, yc - 9, withE(hx('#5a6a7a'), 18), 1.2);              // tall screen
      pb.set(17.6, yc - 5, LIGHT); pb.set(18, yc - 5, LIGHT);
    } else {
      pbPoly(pb, [[1, yc - 4.4], [8, yc - 5.2], [8.5, yc - 1.2], [2, yc - 1.4]], sub === 'cub' ? Bd : B);
      if (sub === 'cub') pbLine(pb, 4.5, yc - 1, 9, yc - 1.5, Mt, 1.4);
    }
    // floorboard & leg shield
    const ls = sub === 'maxi' ? null : [[10.5, yc - 1], [11.2, yc - 7.4], [13, yc - 8], [13.2, yc - 2]];
    if (ls) pbPoly(pb, ls, sub === 'cub' ? A('#e8e0c8', 0.85) : Bh);
    pbLine(pb, 7.5, yc - 1, 11.5, yc - 1, K, 1.2);
    floor = [9.5, yc - 1.8];
    pbLine(pb, 1.5, yc - 5.4, 8.5, yc - 5.6, S, 1.4);                                        // seat
    pbLine(pb, fx, yc, fx - 1, yc - 7, Md, 1);                                                // fork
    if (sub !== 'maxi') pbDisc(pb, 13.4, yc - 8.4, 0.9, LIGHT);
    pb.set(0.6, yc - 4.2, TAIL);
    if (sub === 'cub' && chance(0.5)) { pbPoly(pb, [[13.5, yc - 7.5], [16, yc - 7.5], [16, yc - 5.5], [13.8, yc - 5.5]], A('#8a8a90')); }
    hip = [5.5, yc - 6.5]; bar = sub === 'maxi' ? [15, yc - 9.5] : [12.2, yc - 9.8]; peg = floor; lean = sub === 'maxi' ? -0.15 : 0.08;
    // delivery box
    if ((sub === 'scooter' || sub === 'cub') && chance(0.5)) {
      const bc = A(pick(['#e02020', '#f0f0f0', '#20a040', '#f0a020', '#202020', '#30b0e0']), 0.9);
      pbPoly(pb, [[-0.4, yc - 12.5], [4.4, yc - 12.5], [4.4, yc - 5.8], [-0.4, yc - 5.8]], bc);
      pbLine(pb, 0, yc - 9.2, 4, yc - 9.2, scaleC(bc, 0.7, 0), 1);
      v.box = true; hip = [6, yc - 6.5];
    }
  }
  // ---- rider ----
  const ang = lean, torso = 5.4;
  const sh = [hip[0] + Math.sin(ang) * torso, hip[1] - Math.cos(ang) * torso];
  const head = [sh[0] + Math.sin(ang) * 2.2 + 0.4, sh[1] - Math.cos(ang) * 2.2 - 0.3];
  // passenger behind
  if (sub !== 'cruiser' && !v.box && chance(0.18)) {
    const pl = makeLook('adult', T), ph = [hip[0] - 3.2, hip[1] - 0.6];
    const pang = ang * 0.8, ps = [ph[0] + Math.sin(pang) * 5, ph[1] - Math.cos(pang) * 5];
    const pc = scaleC(pl.topC, amb * 0.8, 0), pp = scaleC(pl.botC, amb * 0.75, 0);
    pbLine(pb, ph[0], ph[1], ph[0] + 2, ph[1] + 1.5, pp, 2); pbLine(pb, ph[0] + 2, ph[1] + 1.5, ph[0] + 1.6, ph[1] + 4, pp, 1.6);
    pbLine(pb, ph[0], ph[1], ps[0], ps[1], pc, 2.6);
    if (pl.fem && chance(0.6)) pbLine(pb, ps[0] - 0.8, ps[1] - 1.4, ps[0] - 2.6, ps[1] + 1.2, scaleC(pl.hair, amb * 0.9, 0), 1.4);
    pbDisc(pb, ps[0] + Math.sin(pang) * 2 + 0.3, ps[1] - Math.cos(pang) * 2, 1.75, A(pick(['#f0f0f0', '#202020', '#e888b0', '#c0c4c8']), 0.9));
    pbLine(pb, ps[0], ps[1] + 0.6, sh[0] - 0.5, sh[1] + 1.8, pc, 1.2);
    v.passenger = true;
  }
  // legs: thigh to knee, shin to foot
  const foot = [peg[0], peg[1]];
  const knee = sub === 'cruiser' ? [hip[0] + 4.2, hip[1] - 0.6] : [hip[0] + 3.2 + (lean > 0.5 ? 1 : 0), hip[1] - (lean > 0.5 ? 0.6 : 0.2)];
  pbLine(pb, hip[0], hip[1], knee[0], knee[1], pants, 2.2);
  pbLine(pb, knee[0], knee[1], foot[0], foot[1] - 0.6, scaleC(pants, 0.85, 0), 1.7);
  pbLine(pb, foot[0] - 0.3, foot[1], foot[0] + 1.2, foot[1], shoe, 1);
  // torso
  pbLine(pb, hip[0], hip[1], sh[0], sh[1], jacket, 3);
  pbLine(pb, hip[0] - 0.8, hip[1] - 0.4, sh[0] - 0.9, sh[1] + 0.2, scaleC(jacket, 0.75, 0), 1);
  // arm
  const elbow = [(sh[0] + bar[0]) / 2, (sh[1] + bar[1]) / 2 + 1];
  pbLine(pb, sh[0] + 0.4, sh[1] + 0.4, elbow[0], elbow[1], scaleC(jacket, 0.82, 0), 1.6);
  pbLine(pb, elbow[0], elbow[1], bar[0] - 0.4, bar[1], scaleC(jacket, 0.82, 0), 1.4);
  pb.set(bar[0], bar[1], glove);
  // hair flowing out from under the helmet
  if (longHair) { pbLine(pb, head[0] - 1.4, head[1] + 0.8, head[0] - 4, head[1] + 3.2, hairC, 1.6); pbLine(pb, head[0] - 3.5, head[1] + 3, head[0] - 4.8, head[1] + 4.2, hairC, 1); }
  // helmet + visor
  pbDisc(pb, head[0], head[1], 1.85, helmet);
  pb.set(head[0] - 0.6, head[1] - 1.4, scaleC(helmet, 1.25, 0));
  pb.set(Math.round(head[0] + 1.2), Math.round(head[1]), visor); pb.set(Math.round(head[0] + 1.2), Math.round(head[1] + 0.8), visor);
  pb.set(Math.round(head[0] + 0.4), Math.round(head[1] + 1.8), scaleC(rider.skin, amb, 0));
  v.riderLook = rider; v.longHair = longHair;
  return { pb, w, h, wheels: wheelsAt.map(([x, y]) => [Math.round(x), Math.round(y)]), r };
}

// --- body generator -----------------------------------------------------------------
// coordinates: x from rear (0) to front (w-1); y from top (0) down; ground at y = h-1
function buildVehicle(kind, T) {
  const amb = 0.55 + T.dark * 0.45;
  let col = hx(pick(CAR_COLORS));
  const v = { kind };
  let w, h;
  const glass = hx('#1a2433'), glassHi = hx('#2c3a50'), dark = hx('#0c0c0e'), tire = hx('#0a0a0a'), rim = hx('#9aa0a8');
  const P = {};
  // profile params (in pixels)
  if (kind === 'sedan' || kind === 'taxi' || kind === 'police') { w = irnd(36, 42); h = 15; Object.assign(P, { roof: 3, belt: 8, hood: Math.floor(w * 0.26), trunk: Math.floor(w * 0.18), ws: 6, rw: 5, frontH: 8, rearH: 8 }); }
  else if (kind === 'hatch') { w = irnd(32, 36); h = 15; Object.assign(P, { roof: 3, belt: 8, hood: Math.floor(w * 0.22), trunk: 1, ws: 6, rw: 3, frontH: 8, rearH: 4 }); }
  else if (kind === 'kei') { w = irnd(27, 30); h = 15; Object.assign(P, { roof: 1, belt: 8, hood: 4, trunk: 0, ws: 3, rw: 1, frontH: 8, rearH: 2 }); }
  else if (kind === 'van') { w = irnd(38, 44); h = 16; Object.assign(P, { roof: 1, belt: 8, hood: 6, trunk: 0, ws: 4, rw: 1, frontH: 9, rearH: 2 }); }
  else if (kind === 'sports') { w = irnd(36, 40); h = 13; Object.assign(P, { roof: 4, belt: 8, hood: Math.floor(w * 0.34), trunk: Math.floor(w * 0.16), ws: 8, rw: 7, frontH: 8, rearH: 7 }); }
  else if (kind === 'truck') { w = irnd(52, 60); h = 24; }
  else if (kind === 'bus') { w = irnd(86, 96); h = 25; }
  else if (kind === 'moto') { w = 1; h = 1; }
  else if (kind === 'limo') { w = irnd(64, 72); h = 15; Object.assign(P, { roof: 3, belt: 8, hood: Math.floor(w * 0.16), trunk: Math.floor(w * 0.1), ws: 6, rw: 5, frontH: 8, rearH: 8 }); }
  else if (kind === 'ambulance') { w = irnd(44, 47); h = 19; }
  else if (kind === 'fire') { w = irnd(60, 66); h = 23; }
  if (kind === 'taxi') col = hx(pick(['#f0c020', '#1a1a1a', '#2a5a3a', '#e8e8e8', '#e07020', '#3050a0', '#8a1a2a']));
  if (kind === 'police' || kind === 'ambulance') col = hx('#f2f2f0');
  if (kind === 'fire') col = hx('#d0141c');
  if (kind === 'limo') col = hx(wpick([[6, '#0c0c10'], [3, '#f0f0ee'], [0.6, '#f0a0c0'], [1, '#2a2a30']]));
  if (kind === 'bus') col = hx(pick(['#e8e8e0', '#e8e4d8', '#f0f0f0']));
  const body = scaleC(col, amb * 0.85, 0), bodyDk = scaleC(col, amb * 0.6, 0), bodyHi = scaleC(col, amb * 1.05, 0);
  v.col = col; v.w = w;
  const pb = new PixBuf(w, h);
  const G0 = h - 1; // ground pixel row
  let wheelR = kind === 'bus' || kind === 'truck' || kind === 'fire' ? 3.2 : 2.6;
  const wheels = [];
  if (kind === 'moto') {
    const m = buildMoto(v, T, amb);
    v.w = m.w; v.pb = m.pb;
    // spoked wheels
    for (const [wx, wy] of m.wheels) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
      const d = Math.sqrt(x * x + y * y);
      if (d <= m.r + 0.2) m.pb.set(wx + x, wy + y, d > m.r - 0.9 ? tire : d < 0.8 ? scaleC(rim, amb, 0) : scaleC(hx('#3a3c42'), amb, 0));
    }
    v.wheels = m.wheels.map(([x, y]) => [x, Math.floor(y / 2)]);
    v.spr = m.pb.compile(false); v.sprF = m.pb.compile(true);
    v.h = v.spr.h; v.pxh = m.h;
    return v;
  } else if (kind === 'ambulance') {
    // high-roof van: white, red stripe, red beacons, 救急
    const G1 = G0 - 2, roofY = 2, hoodY = 9, ws0 = w - 12, ws1 = w - 7;
    for (let x = 0; x < w; x++) {
      let top = x > ws1 ? hoodY + (x > w - 2 ? 1 : 0) : x > ws0 ? Math.round(lerp(roofY, hoodY, (x - ws0) / (ws1 - ws0))) : roofY + (x < 1 ? 1 : 0);
      for (let y = top; y <= G1; y++) pb.set(x, y, y >= G1 - 1 ? bodyDk : y === top ? bodyHi : body);
    }
    for (let x = ws0 + 1; x < ws1 + 1; x++) for (let y = Math.round(lerp(roofY, hoodY, (x - ws0) / (ws1 - ws0))) + 1; y < hoodY + 1; y++) pb.set(x, y, glass);
    for (let x = ws0 - 7; x < ws0 - 1; x++) for (let y = roofY + 3; y < hoodY + 1; y++) pb.set(x, y, glass);           // cab side window
    for (let x = 3; x < 15; x++) for (let y = roofY + 3; y < roofY + 7; y++) pb.set(x, y, scaleC(hx('#c8d4dc'), amb * 0.7, 0)); // frosted rear windows
    const red = scaleC(hx('#d41c24'), amb, 0);
    for (let x = 0; x < w - 1; x++) { pb.set(x, 11, red); pb.set(x, 12, red); }
    for (let y = roofY + 1; y < G1 - 1; y++) pb.set(ws0 - 9, y, scaleC(body, 0.75, 0));                                 // side door seam
    pb.rect(ws0 - 6, 0, 8, 2, hx('#601010')); v.bar = { x: ws0 - 6, y: 0, n: 8 };
    pb.set(1, 1, hx('#601010')); pb.set(2, 1, hx('#601010'));
    pb.set(w - 1, hoodY + 2, withE(hx('#fff6dc'), 255)); pb.set(w - 2, hoodY + 2, withE(hx('#fff6dc'), 255));
    pb.set(0, 8, withE(hx('#ff1a1a'), 190)); pb.set(0, 9, withE(hx('#ff1a1a'), 190));
    wheels.push([8, G0 - 2], [w - 10, G0 - 2]);
    v.text = pick(['救急車', '救急', 'AMBULANCE']); v.textY = 7;
    v.seats = [ws0 - 4]; v.glassY = roofY + 5;
  } else if (kind === 'fire') {
    // fire engine: cab at the front, equipment lockers, ladder on top
    const cab = 15, G1 = G0 - 3, red = body, redDk = bodyDk;
    for (let x = 0; x < w - cab; x++) for (let y = 7; y <= G1; y++) pb.set(x, y, y >= G1 - 1 ? redDk : red);
    for (let x = w - cab; x < w; x++) { const top = x > w - 3 ? 6 : 4; for (let y = top; y <= G1; y++) pb.set(x, y, y >= G1 - 1 ? redDk : y === top ? bodyHi : red); }
    for (let x = w - cab + 4; x < w - 1; x++) for (let y = 6; y < 11; y++) pb.set(x, y, glass);
    pb.set(w - cab + 9, 6, red); pb.set(w - cab + 9, 7, red); pb.set(w - cab + 9, 8, red); pb.set(w - cab + 9, 9, red); pb.set(w - cab + 9, 10, red);
    // lockers with roll-up shutters
    const sh = scaleC(hx('#c8ccd2'), amb * 0.75, 0), shd = scaleC(sh, 0.75, 0);
    for (let lx = 2; lx < w - cab - 6; lx += 9) for (let x = lx; x < lx + 7; x++) for (let y = 9; y < 15; y++) pb.set(x, y, y % 2 ? sh : shd);
    const white = scaleC(hx('#f0f0f0'), amb * 0.9, 0);
    for (let x = 0; x < w - 1; x++) pb.set(x, 16, white);
    // ladder
    const lad = scaleC(hx('#b8bcc4'), amb * 0.8, 0);
    for (let x = 1; x < w - 6; x++) { pb.set(x, 3, lad); pb.set(x, 5, lad); if (x % 3 === 0) pb.set(x, 4, lad); }
    for (let y = 5; y < 7; y++) { pb.set(4, y, dark); pb.set(w - cab - 4, y, dark); }
    pb.rect(w - cab + 3, 2, 8, 2, hx('#601010')); v.bar = { x: w - cab + 3, y: 2, n: 8 };
    pb.set(w - 1, 13, withE(hx('#fff6dc'), 255)); pb.set(w - 1, 14, withE(hx('#fff6dc'), 255));
    pb.set(0, 9, withE(hx('#ff1a1a'), 190)); pb.set(0, 10, withE(hx('#ff1a1a'), 190));
    wheels.push([9, G0 - 3], [17, G0 - 3], [w - 9, G0 - 3]);
    v.text = pick(['消防', 'FIRE DEPT', '消防署', '119']); v.textY = 17;
    v.seats = [w - cab + 6, w - cab + 11]; v.glassY = 8;
  } else if (kind === 'bus') {
    const top = 1, belt = 12, stripe = scaleC(hx(pick(['#2a8a4a', '#2050c0', '#c02030', '#e08020', '#20a0a0'])), amb, 0);
    for (let x = 0; x < w; x++) for (let y = top; y <= G0 - 3; y++) {
      const round = (x < 2 && y < top + 2) || (x > w - 3 && y < top + 2);
      if (round) continue;
      pb.set(x, y, y > G0 - 6 ? bodyDk : body);
    }
    // windows row
    for (let x = 4; x < w - 3; x++) for (let y = top + 3; y < belt; y++) pb.set(x, y, (x % 9 === 3) ? body : glass);
    // front windshield
    for (let y = top + 2; y < belt + 4; y++) { pb.set(w - 2, y, glass); pb.set(w - 3, y, glass); }
    for (let x = 0; x < w; x++) { pb.set(x, belt + 2, stripe); pb.set(x, belt + 3, stripe); }
    // doors
    for (const dx of [w - 12, Math.floor(w * 0.45)]) for (let y = top + 3; y < G0 - 3; y++) { pb.set(dx, y, dark); pb.set(dx + 1, y, glass); pb.set(dx + 2, y, glass); pb.set(dx + 3, y, glass); pb.set(dx + 4, y, dark); }
    v.doors = [w - 10, Math.floor(w * 0.45) + 2];
    pb.set(w - 1, G0 - 5, withE(hx('#fff4d0'), 255)); pb.set(w - 1, G0 - 6, withE(hx('#fff4d0'), 255));
    pb.set(0, G0 - 5, withE(hx('#ff2020'), 200)); pb.set(0, G0 - 6, withE(hx('#ff2020'), 200));
    wheels.push([10, G0 - 3], [w - 16, G0 - 3]);
    v.dest = pick(['駅前 行', '中央公園 行', '港 行', '市役所 行', '車庫 行', 'STATION', '病院 行', '大学 行']);
    v.windows = { y0: top + 3, y1: belt - 1, x0: 4, x1: w - 4 };
    v.num = String(irnd(1, 99));
  } else if (kind === 'truck') {
    const cab = 15, boxTop = 1, cabTop = 8;
    const boxC = scaleC(hx(pick(['#e8e8e8', '#d0d4d8', '#f0f0f0', '#2a4a8a', '#a0a8b0'])), amb * 0.9, 0);
    for (let x = 0; x < w - cab - 1; x++) for (let y = boxTop; y <= G0 - 4; y++) pb.set(x, y, (x % 12 === 0) ? scaleC(boxC, 0.85, 0) : boxC);
    for (let x = w - cab; x < w; x++) for (let y = cabTop; y <= G0 - 3; y++) {
      if (x > w - 4 && y < cabTop + 2) continue;
      pb.set(x, y, body);
    }
    for (let x = w - cab + 3; x < w - 2; x++) for (let y = cabTop + 2; y < cabTop + 7; y++) pb.set(x, y, glass);
    for (let x = 0; x < w; x++) pb.set(x, G0 - 3, dark);
    pb.set(w - 1, G0 - 5, withE(hx('#fff4d0'), 255)); pb.set(0, G0 - 5, withE(hx('#ff2020'), 200));
    wheels.push([8, G0 - 3], [16, G0 - 3], [w - 7, G0 - 3]);
    v.text = pick(['引越センター', '宅配便', 'EXPRESS', '冷凍食品', 'FRESH FOOD', '運送', 'LOGISTICS', 'ICE & DRINKS', '花屋 配達']);
    v.textC = scaleC(hx(pick(['#c02020', '#2050c0', '#20803a', '#202020', '#e07020'])), amb, 0);
    v.boxH = G0 - 4 - boxTop;
  } else {
    // generic car profile
    const roofY = G0 - (kind === 'sports' ? 11 : kind === 'van' ? 14 : kind === 'kei' ? 14 : 13);
    const beltY = roofY + (kind === 'sports' ? 4 : 5);
    const hoodY = beltY + (kind === 'kei' || kind === 'van' ? 0 : 1);
    const bot = G0 - 2;
    const fx = w - 1, rx = 0;
    const wsStart = fx - P.hood, roofF = wsStart - P.ws;
    const roofR = rx + P.trunk + P.rw;
    const trunkY = kind === 'hatch' || kind === 'kei' || kind === 'van' ? roofY : beltY;
    for (let x = 0; x < w; x++) {
      // top edge of body at x
      let top;
      if (x > wsStart) top = hoodY + (x > fx - 2 ? 1 : 0);
      else if (x > roofF) top = Math.round(lerp(roofY, hoodY - 1, (x - roofF) / Math.max(1, wsStart - roofF)));
      else if (x >= roofR) top = roofY;
      else if (x >= P.trunk) top = Math.round(lerp(trunkY, roofY, (x - P.trunk) / Math.max(1, roofR - P.trunk)));
      else top = trunkY + (x < 1 ? 1 : 0);
      if (kind === 'van' || kind === 'kei') { if (x > wsStart) top = hoodY + (x > fx - 1 ? 1 : 0); }
      for (let y = top; y <= bot; y++) {
        let c = body;
        if (y === top && x > 1 && x < w - 2) c = bodyHi;
        if (y >= bot - 1) c = bodyDk;
        if (kind === 'police' && y > beltY + 1) c = scaleC(hx('#101014'), amb, 0);
        pb.set(x, y, c);
      }
      // greenhouse (windows)
      if (x > roofR - P.rw + 1 && x < wsStart && kind !== 'none') {
        for (let y = top + 1; y < beltY; y++) pb.set(x, y, (y === top + 1 && x % 7 === 0) ? glassHi : glass);
      }
    }
    // pillars
    const bpx = Math.round((roofF + roofR) / 2);
    for (let y = roofY; y < beltY; y++) { pb.set(bpx, y, kind === 'police' ? dark : body); if (kind === 'van') pb.set(Math.round(roofR + (bpx - roofR) / 2), y, body); }
    if (kind === 'limo') for (let px = roofR + 7; px < roofF - 5; px += 9) if (Math.abs(px - bpx) > 3) for (let y = roofY; y < beltY; y++) pb.set(px, y, body);
    // lights
    pb.set(fx, hoodY + 1, withE(hx('#fff6dc'), 255)); pb.set(fx - 1, hoodY + 1, withE(hx('#fff6dc'), 255));
    pb.set(rx, trunkY + 1, withE(hx('#ff1a1a'), 190)); pb.set(rx, trunkY + 2, withE(hx('#ff1a1a'), 190));
    if (kind === 'van' || kind === 'kei') { pb.set(rx, trunkY + 4, withE(hx('#ff1a1a'), 190)); pb.set(rx, trunkY + 5, withE(hx('#ff1a1a'), 190)); }
    // bumpers
    for (let x = 0; x < 3; x++) pb.set(x, bot - 1, dark);
    for (let x = w - 3; x < w; x++) pb.set(x, bot - 1, dark);
    if (kind === 'limo') wheels.push([Math.round(P.trunk + 6), G0 - 2], [Math.round(w - P.hood + 4), G0 - 2]);
    else wheels.push([Math.round(w * 0.2), G0 - 2], [Math.round(w * 0.8), G0 - 2]);
    // roof extras
    if (kind === 'taxi') { const tx = Math.round((roofF + roofR) / 2) - 2; pb.rect(tx, roofY - 2, 5, 2, withE(hx(pick(['#ffe8a0', '#ffffff', '#ff9a40'])), 160)); v.roofSign = { x: tx, y: roofY - 2 }; v.vacant = chance(0.6); v.ws = { x: wsStart - 2, y: beltY - 1 }; }
    if (kind === 'police') { const tx = Math.round((roofF + roofR) / 2) - 3; pb.rect(tx, roofY - 1, 6, 1, dark); v.bar = { x: tx, y: roofY - 2 }; }
    v.seats = [wsStart - 3, Math.max(roofR + 2, bpx - 3)];
    if (kind === 'limo') { v.seats = [wsStart - 3]; for (let sx = roofR + 3; sx < wsStart - 8; sx += irnd(4, 7)) v.seats.push(sx); v.party = chance(0.5); v.chrome = true; }
    v.glassY = Math.floor((roofY + beltY) / 2);
    v.beltY = beltY; v.hoodY = hoodY; v.doorX = [bpx, Math.round((bpx + wsStart) / 2)];
    // door seams & handles
    pb.d(Math.round(bpx), Math.floor((beltY + 2) / 2), '│', scaleC(body, 0.6, 0));
    pb.d(Math.round(bpx) + 3, Math.floor((beltY + 2) / 2), '▬', scaleC(body, 1.3, 0));
    if (kind !== 'kei') pb.d(Math.round(roofR) + 2, Math.floor((beltY + 2) / 2), '▬', scaleC(body, 1.3, 0));
    if (kind === 'police') { v.text = 'POLICE'; v.textC = hx('#e8e8e8'); }
    // character line along the flank + sill
    const cy = Math.floor((beltY + 3) / 2);
    for (let x = 3; x < w - 3; x++) {
      if (x === Math.round(bpx) || x === Math.round(bpx) + 3 || x === Math.round(roofR) + 2) continue;
      if (pb.get(x, cy * 2) === body && pb.get(x, cy * 2 + 1) === body) pb.d(x, cy, '─', scaleC(body, 1.25, 0));
    }
  }
  // wheels (cut arches, then tires)
  for (const [wx, wy] of wheels) {
    for (let y = -wheelR - 1; y <= wheelR + 1; y++) for (let x = -wheelR - 1; x <= wheelR + 1; x++) {
      const d = Math.sqrt(x * x + (y * 1) ** 2);
      if (d <= wheelR + 0.9 && y <= 0) pb.set(wx + x, wy + y, dark);
    }
    for (let y = -wheelR; y <= wheelR; y++) for (let x = -wheelR; x <= wheelR; x++) {
      const d = Math.sqrt(x * x + y * y);
      if (d <= wheelR) pb.set(wx + x, wy + y, d < wheelR * 0.45 ? scaleC(rim, amb, 0) : tire);
    }
  }
  v.wheels = wheels.map(([x, y]) => [x, Math.floor(y / 2)]);
  v.pb = pb;
  v.spr = pb.compile(false); v.sprF = pb.compile(true);
  v.h = v.spr.h; v.pxh = h;
  return v;
}

// --- traffic signal controller -------------------------------------------------------
function makeSignal() {
  const phases = [['g', 'r', 14], ['y', 'r', 3], ['r', 'r', 1.5], ['r', 'g', 9], ['r', 'f', 4], ['r', 'r', 2]];
  const s = { i: irnd(0, 5), t: 0, car: 'g', ped: 'r', left: 0, phases };
  s.update = (dt) => {
    s.t += dt;
    const ph = phases[s.i];
    if (s.t >= ph[2]) { s.t = 0; s.i = (s.i + 1) % phases.length; }
    const p = phases[s.i];
    s.car = p[0]; s.ped = p[1];
    s.left = (s.ped === 'g' ? p[2] - s.t + phases[(s.i + 1) % phases.length][2] : p[2] - s.t);
    s.req = s.ped === 'r' && s.i >= 0;
  };
  s.update(0);
  return s;
}

// --- vehicle instances ----------------------------------------------------------------
let VID = 1;
class Vehicle {
  constructor(W, lane, kind) {
    this.W = W; this.lane = lane; this.id = VID++;
    this.kind = kind;
    this.v = buildVehicle(kind, W.T);
    this.w = this.v.w;
    this.dir = lane === 'far' ? 1 : -1;
    this.x = this.dir > 0 ? -this.w - irnd(2, 20) : W.L.W + irnd(2, 20);
    const base = lane === 'far' ? W.L.farBase : W.L.nearBase;
    this.base = base;
    this.vmax = kind === 'bus' || kind === 'truck' || kind === 'fire' ? rnd(14, 18) : kind === 'moto' ? (this.v.moto === 'sport' ? rnd(26, 36) : this.v.moto === 'cruiser' ? rnd(16, 22) : rnd(18, 27)) : kind === 'sports' ? rnd(24, 34) : kind === 'limo' ? rnd(14, 19) : rnd(17, 26);
    const sirenP = { police: 0.4, ambulance: 0.65, fire: 0.55 }[kind] || 0;
    if (chance(sirenP)) { this.siren = true; this.vmax = kind === 'fire' ? 24 : 30; }
    this.speed = this.vmax * 0.9;
    this.brake = false; this.dead = false;
    this.wheel = 0;
    this.stopT = 0;
    // passengers
    this.pass = [];
    if (this.v.seats) for (const s of this.v.seats) if (s === this.v.seats[0] || chance(0.4)) this.pass.push({ x: s, hair: hx(wpick(HAIR)), skin: hx(pick(SKIN)) });
    if (kind === 'bus') { this.pass = []; for (let x = this.v.windows.x0 + 1; x < this.v.windows.x1 - 2; x += irnd(3, 6)) if (chance(0.6)) this.pass.push({ x, hair: hx(wpick(HAIR)), skin: hx(pick(SKIN)), stand: chance(0.3) }); }
    this.blinker = 0;
  }
  front() { return this.dir > 0 ? this.x + this.w : this.x; }
  update(dt, t, lead) {
    const W = this.W, s = W.signal;
    let target = this.vmax;
    const fr = this.front();
    // signal
    const stopX = this.dir > 0 ? W.stopFar : W.stopNear;
    const distStop = this.dir > 0 ? stopX - fr : fr - stopX;
    if (s.car !== 'g' && distStop > -1 && distStop < 70) {
      if (s.car === 'r' || (s.car === 'y' && distStop > this.speed * 0.45)) target = Math.min(target, Math.max(0, (distStop - 1) * 1.6));
    }
    // leader
    if (lead) {
      const gap = this.dir > 0 ? lead.x - fr : fr - (lead.x + lead.w);
      target = Math.min(target, Math.max(0, (gap - 4) * 1.5));
    }
    // planned stop (taxi pickup / bus stop)
    if (this.plan) {
      const d = this.dir > 0 ? this.plan.x - fr : fr - this.plan.x;
      if (d < -2 && !this.plan.done) this.plan = null;
      else if (!this.plan.done) {
        target = Math.min(target, Math.max(0, d * 1.3));
        if (d < 1.2 && this.speed < 0.5) { this.plan.done = true; this.stopT = this.plan.dur; this.plan.onStop && this.plan.onStop(this); }
      }
    }
    if (this.stopT > 0) { this.stopT -= dt; target = 0; if (this.stopT <= 0) { this.plan = null; this.blinker = 0; } }
    const acc = target > this.speed ? 7 : 22;
    const dv = clamp(target - this.speed, -acc * dt, acc * dt);
    this.brake = dv < -0.05 || (this.speed < 0.3 && target < 0.3);
    this.speed = Math.max(0, this.speed + dv);
    this.x += this.dir * this.speed * dt;
    this.wheel += this.speed * dt * 0.8;
    if (this.dir > 0 && this.x > W.L.W + 30) this.dead = true;
    if (this.dir < 0 && this.x + this.w < -30) this.dead = true;
  }
  // headlight beams: a soft cone lying on the asphalt in front of the car
  drawBeam(g, t) {
    const W = this.W, L = W.L;
    const sc = this.kind === 'moto', big = this.kind === 'bus' || this.kind === 'truck' || this.kind === 'fire';
    const len = sc ? 15 : big ? 34 : 28;
    const K = W.T.beamK * (sc ? 0.75 : 1) * (W.T.wet ? 1.25 : 1);
    const col = sc ? hx('#fff4dc') : this.kind === 'sports' ? hx('#e8f0ff') : hx('#ffe9bc');
    const fr = this.front(), yc = this.base + 0.15;
    for (let i = 1; i < len; i++) {
      const u = i / len;
      const fall = Math.pow(1 - u, 1.7) * Math.min(1, i / 2.5);
      const sp = 0.45 + u * (big ? 1.7 : 1.4);
      const xx = Math.round(fr + this.dir * i);
      for (let yy = Math.floor(yc - sp - 1); yy <= Math.ceil(yc + sp); yy++) {
        if (yy < L.roadTop || yy > L.roadBot + 1) continue;
        const dy = (yy - yc) / sp;
        const k = fall * Math.exp(-dy * dy * 1.6) * 0.5 * K;
        if (k < 0.008) continue;
        g.glow(xx, yy, col, k, k * 160);
      }
    }
    // emergency lights wash over the street
    if (this.siren) {
      const ph = Math.floor(t * 5) % 2, police = this.kind === 'police';
      const col = police ? (ph ? hx('#ff2020') : hx('#2050ff')) : (ph ? hx('#ff1818') : hx('#ff5030'));
      const cx = this.x + this.w / 2, R0 = 30;
      if (police || ph) for (let yy = L.walkTop; yy <= L.roadBot + 1; yy++) for (let xx = Math.floor(cx - R0); xx <= cx + R0; xx++) {
        const d = Math.hypot((xx - cx) / R0, (yy - this.base) / 16);
        if (d < 1) g.glow(xx, yy, col, (1 - d) * (1 - d) * 0.16, 0);
      }
    }
    // tail/brake light wash behind
    const rr = this.dir > 0 ? this.x : this.x + this.w;
    const bk = this.brake ? 0.2 : 0.07;
    for (let i = 1; i < 9; i++) for (let dy = -1; dy <= 1; dy++) {
      const yy = this.base + dy; if (yy < L.roadTop || yy > L.roadBot + 1) continue;
      const k = Math.pow(1 - i / 9, 1.5) * bk * (dy === 0 ? 1 : 0.35);
      g.glow(Math.round(rr - this.dir * i), yy, hx('#ff2424'), k, k * 200);
    }
  }
  draw(g, t) {
    const v = this.v, W = this.W;
    const spr = this.dir > 0 ? v.spr : v.sprF;
    const x0 = Math.round(this.x), y0 = this.base - spr.h + 1;
    for (const [dx, dy, gl, fg, bg] of spr.cells) {
      let f = fg;
      if (this.brake && cE(fg) > 150 && cR(fg) > 200 && cG(fg) < 80) f = hx('#ff3030', 255);
      g.put(x0 + dx, y0 + dy, gl, f, bg);
    }
    const X = (dx) => (this.dir > 0 ? x0 + dx : x0 + spr.w - 1 - dx);
    // passengers (heads in the windows)
    if (v.glassY !== undefined) {
      const gy = y0 + Math.floor(v.glassY / 2);
      for (const p of this.pass) { g.put(X(p.x), gy, G('▄'), scaleC(p.hair, 0.5, 0)); g.put(X(p.x), gy + 1, G('▀'), scaleC(p.skin, 0.35, 0)); }
    }
    if (this.kind === 'bus') {
      const wy = y0 + Math.ceil(v.windows.y0 / 2);
      const lit = hx('#e8f0ff', 0);
      for (let dx = v.windows.x0; dx < v.windows.x1; dx++) {
        if (dx % 9 === 3) continue;
        for (let r = 0; r < Math.floor((v.windows.y1 - v.windows.y0) / 2); r++) g.put(X(dx), wy + r, G(' '), 0, scaleC(lit, 0.42, 70));
      }
      for (const p of this.pass) { const hy = wy + (p.stand ? 0 : 1); g.put(X(p.x), hy, G('▄'), scaleC(p.hair, 0.6, 0)); g.put(X(p.x), hy + 1, G('█'), scaleC(p.skin, 0.6, 0)); }
      // destination sign
      const ds = v.dest, dsx = this.dir > 0 ? x0 + spr.w - 3 - textWidth(ds) - 4 : x0 + 4;
      g.text(dsx, y0, ' ' + v.num + ' ' + ds + ' ', hx('#ffb030', 230), hx('#101010'));
      // hub text
      if (this.doorOpen) for (const dxd of v.doors) for (let r = 2; r < spr.h - 2; r++) g.put(X(dxd), y0 + r, G(' '), 0, hx('#f0f0e0', 120));
    }
    if (this.kind === 'truck' && v.text) {
      const tw = textWidth(v.text), bx = this.dir > 0 ? x0 + Math.floor((spr.w - 16 - tw) / 2) : x0 + 16 + Math.floor((spr.w - 16 - tw) / 2);
      g.text(bx, y0 + Math.floor(v.boxH / 4) + 1, v.text, v.textC, scaleC(hx('#e8e8e8'), 0.75, 0));
    }
    if (this.kind === 'police') {
      const on = Math.floor(t * 6) % 2;
      const bx = X(v.bar.x), by = y0 + Math.floor(v.bar.y / 2);
      for (let i = 0; i < 6; i++) g.put(this.dir > 0 ? bx + i : bx - i, by, G('▄'), (i < 3) === !!on ? hx('#ff1010', this.siren ? 255 : 60) : hx('#601010'));
      g.text(this.dir > 0 ? x0 + Math.floor(spr.w / 2) - 3 : x0 + Math.floor(spr.w / 2) - 2, y0 + spr.h - 3, 'POLICE', hx('#e8e8e8', 10), hx('#101014'));
      if (this.siren && on) W.siren = 0.3;
    }
    if (this.kind === 'taxi') {
      const s = v.roofSign;
      g.text(this.dir > 0 ? x0 + s.x : x0 + spr.w - s.x - 5, y0 + Math.floor(s.y / 2), 'TAXI', hx('#202020'), undefined);
      const wsx = X(v.ws.x) - (this.dir > 0 ? 1 : 0), wsy = y0 + Math.floor(v.ws.y / 2);
      g.text(wsx, wsy, v.vacant ? '空車' : '賃走', v.vacant ? hx('#ff2a2a', 255) : hx('#30ff60', 200), hx('#101010'));
    }
    // wheels: rotating hubs
    const spin = Math.floor(this.wheel) % 4;
    for (const [wx, wy] of v.wheels) {
      const xx = X(wx), yy = y0 + wy;
      if (this.kind === 'moto') continue;
      g.put(xx, yy, G(['┼', '╳', '┼', '╳'][spin]), scaleC(hx('#b0b4bc'), 0.8, 0), hx('#141416'));
    }
    // indicator when stopping at curb
    if (this.blinker && Math.floor(t * 3) % 2) g.put(this.dir > 0 ? x0 + spr.w - 1 : x0, y0 + spr.h - 3, G('▪'), hx('#ffa020', 255));
    // emergency beacons, lettering, siren call
    if (v.bar && (this.kind === 'ambulance' || this.kind === 'fire')) {
      const on = Math.floor(t * 7) % 2, by = y0 + Math.floor(v.bar.y / 2);
      for (let i = 0; i < v.bar.n; i++) {
        const lit = this.siren ? ((i < v.bar.n / 2) === !!on) : false;
        g.put(X(v.bar.x + i), by, G('▄'), lit ? hx('#ff1414', 255) : hx('#5a1010'));
      }
    }
    if (v.text && (this.kind === 'ambulance' || this.kind === 'fire')) {
      const tw = textWidth(v.text), ty = y0 + Math.floor(v.textY / 2);
      const cx = this.kind === 'fire' ? (this.dir > 0 ? x0 + Math.floor((spr.w - 15 - tw) / 2) : x0 + 15 + Math.floor((spr.w - 15 - tw) / 2)) : x0 + Math.floor((spr.w - tw) / 2) + (this.dir > 0 ? -3 : 3);
      const bgc = g.getBg(cx, ty);
      g.text(cx, ty, v.text, this.kind === 'fire' ? hx('#f4f4f4') : scaleC(hx('#d41c24'), 0.9, 0), bgc);
    }
    if (this.kind === 'limo') {
      if (v.party && W.T.time !== 'dusk') {
        const gy = y0 + Math.floor(v.glassY / 2), hue = (t * 40) % 360;
        for (let dx = 2; dx < spr.w - 2; dx++) { const i = gy * g.w + X(dx); if (g.inb(X(dx), gy) && cB(g.bg[i]) > cR(g.bg[i]) && lum(g.bg[i]) < 0.25) g.bg[i] = hsl(hue + dx * 4, 0.7, 0.22, 60); }
      }
    }
    if (this.siren && (this.kind === 'ambulance' || this.kind === 'fire' || this.kind === 'police')) {
      const call = { ambulance: 'ピーポー ピーポー', fire: 'ウーー カンカン', police: 'ウーー ウーー' }[this.kind];
      if (Math.floor(t * 1.5) % 2) g.text(x0 + Math.floor(spr.w / 2) - Math.floor(textWidth(call) / 2), y0 - 2, call, hx('#ff6060', 180));
    }
  }
  drawRider(g, t, x0, y0, spr) {
    const lk = this.v.rider, X = (dx) => (this.dir > 0 ? x0 + dx : x0 + spr.w - 1 - dx);
    const top = y0 - 3;
    const c = scaleC(lk.topC, 0.8, 0), pc = scaleC(lk.botC, 0.8, 0), hel = hx(pick(['#f0f0f0']));
    g.put(X(7), top, G(this.dir > 0 ? '▟' : '▙'), hx('#e8e8e8')); g.put(X(8), top, G(this.dir > 0 ? '▙' : '▟'), hx('#e8e8e8'));
    g.put(X(7), top + 1, G('█'), scaleC(lk.hair, 0.8, 0)); g.put(X(8), top + 1, G('▪'), hx('#202020'), scaleC(lk.skin, 0.8, 0));
    g.put(X(7), top + 2, G('█'), c); g.put(X(8), top + 2, G('█'), c); g.put(X(9), top + 2, G(this.dir > 0 ? '▄' : '▄'), c);
    g.put(X(7), top + 3, G('█'), c); g.put(X(8), top + 3, G('▀'), pc); g.put(X(9), top + 3, G('▀'), pc);
    g.put(X(9), top + 4, G(this.dir > 0 ? '▌' : '▐'), pc);
  }
}

// --- bicycles on the sidewalk -------------------------------------------------------------
class Cyclist {
  constructor(W) {
    this.W = W; this.dir = chance(0.5) ? 1 : -1;
    this.x = this.dir > 0 ? -10 : W.L.W + 10; this.y = irnd(W.L.walkTop + 2, W.L.walkBot);
    this.look = makeLook(chance(0.15) ? 'elder' : 'adult', W.T);
    this.speed = rnd(7, 11); this.ph = 0; this.dead = false;
    this.bc = hx(pick(['#c0c0c8', '#3050a0', '#a02020', '#e0d0b0', '#202020', '#40a060', '#e090b0', '#f0f0f0']));
    this.basket = chance(0.6); this.childSeat = chance(0.15); this.delivery = chance(0.12);
    this.umb = W.T.weather === 'rain' && chance(0.5);
    this.bell = 0;
  }
  update(dt) { this.x += this.dir * this.speed * dt; this.ph += this.speed * dt; if (this.x < -14 || this.x > this.W.L.W + 14) this.dead = true; if (chance(dt / 25)) this.bell = 0.6; if (this.bell > 0) this.bell -= dt; }
  draw(g, t) {
    const W = this.W, lk = this.look;
    const lx = clamp(Math.round(this.x), 0, W.L.W - 1);
    const k = clamp(0.45 + 0.5 * W.light[lx], 0.45, 1.2);
    const Lc = (c) => scaleC(c, k, 0);
    const x = Math.round(this.x), y = Math.round(this.y), f = this.dir < 0;
    const cells = [];
    const P = (dx, dy, ch, fc, b) => cells.push([dx, dy, ch, fc, b]);
    const bc = Lc(this.bc), tire = hx('#101010');
    // bike (8 wide), wheels at 0..2 and 6..8, rows y-2..y
    const sp = Math.floor(this.ph * 1.5) % 2;
    P(0, 0, '▝', tire); P(1, 0, '▀', tire); P(2, 0, '▘', tire); P(0, -1, '▗', tire); P(1, -1, sp ? '┼' : '╳', bc, undefined); P(2, -1, '▖', tire);
    P(6, 0, '▝', tire); P(7, 0, '▀', tire); P(8, 0, '▘', tire); P(6, -1, '▗', tire); P(7, -1, sp ? '╳' : '┼', bc); P(8, -1, '▖', tire);
    P(3, -1, '▄', bc); P(4, -1, '▄', bc); P(5, -1, '▄', bc); P(2, -2, '▗', bc); P(6, -2, '▐', bc); P(6, -3, '▐', bc); P(7, -3, '▀', bc);
    P(3, -2, '▄', hx('#202020'));
    if (this.basket) { P(7, -2, '▙', Lc(hx('#8a8a90'))); P(8, -2, '▟', Lc(hx('#8a8a90'))); }
    if (this.childSeat) { P(0, -3, '▟', Lc(hx('#f0a020'))); P(1, -3, '▙', Lc(hx('#f0a020'))); P(0, -4, '▄', Lc(hx('#2a1a10'))); P(1, -4, '▄', Lc(hx('#2a1a10'))); }
    if (this.delivery) { for (let j = 3; j <= 6; j++) { P(1, -j, '█', Lc(hx('#e02020'))); P(2, -j, '█', Lc(hx('#e02020'))); P(0, -j, '▐', Lc(hx('#e02020'))); } P(1, -5, '◆', hx('#ffffff')); }
    // rider
    const top = Math.round(-lk.h + 3);
    P(3, top, '▄', Lc(lk.hair)); P(4, top, '▄', Lc(lk.hair));
    P(3, top + 1, '█', Lc(lk.hair)); P(4, top + 1, lk.mask ? '▄' : '•', lk.mask ? hx('#f0f0f0') : hx('#202020'), Lc(lk.skin));
    for (let r = top + 2; r <= -4; r++) { P(3, r, '█', Lc(lk.topC)); P(4, r, '█', Lc(lk.topC)); }
    P(5, top + 3, '▄', Lc(lk.topC)); P(6, top + 3, '▄', Lc(lk.topC)); P(6, top + 4, '▝', Lc(lk.skin));
    P(3, -3, '█', Lc(lk.botC)); P(4, -3, '▄', Lc(lk.botC));
    const ped = Math.floor(this.ph * 1.2) % 2;
    P(4 + ped, -2, ped ? '▌' : '▐', Lc(lk.botC)); P(4, -1, ped ? '▘' : '▝', Lc(lk.shoes));
    if (this.umb) { const uc = hx('#d8e4ec', 10); P(5, top - 2, '▄', uc); for (let i = 2; i <= 8; i++) P(i, top - 1, '▄', uc); P(5, top, '│', hx('#888888')); }
    for (const [dx, dy, ch, fc, b] of cells) g.put(f ? x + 8 - dx : x + dx, y + dy, G(f ? mirrorCh(ch) : ch), fc, b);
    // headlight
    g.put(f ? x - 1 : x + 9, y - 2, G('·'), hx('#fff0c0', 220));
    if (this.bell > 0) g.text(f ? x - 6 : x + 9, y - lk.h - 1, 'チリン♪', hx('#ffe080', 120));
  }
}

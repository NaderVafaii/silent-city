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
  else if (kind === 'scooter') { w = 14; h = 15; }
  if (kind === 'taxi') col = hx(pick(['#f0c020', '#1a1a1a', '#2a5a3a', '#e8e8e8', '#e07020', '#3050a0', '#8a1a2a']));
  if (kind === 'police') col = hx('#f0f0f0');
  if (kind === 'bus') col = hx(pick(['#e8e8e0', '#e8e4d8', '#f0f0f0']));
  const body = scaleC(col, amb * 0.85, 0), bodyDk = scaleC(col, amb * 0.6, 0), bodyHi = scaleC(col, amb * 1.05, 0);
  v.col = col; v.w = w;
  const pb = new PixBuf(w, h);
  const G0 = h - 1; // ground pixel row
  const wheelR = kind === 'bus' || kind === 'truck' ? 3.2 : kind === 'scooter' ? 2.2 : 2.6;
  const wheels = [];
  if (kind === 'scooter') {
    // a delivery scooter with rider
    const c2 = hx(pick(['#d02020', '#f0f0f0', '#2050c0', '#202020', '#e0a020']));
    const bc = scaleC(c2, amb * 0.9, 0);
    pb.rect(3, G0 - 5, 9, 2, bc); pb.rect(9, G0 - 9, 2, 5, bc); pb.rect(10, G0 - 10, 3, 1, dark); pb.rect(2, G0 - 6, 6, 1, dark);
    pb.rect(11, G0 - 7, 1, 1, withE(hx('#fff4d0'), 255));
    pb.rect(1, G0 - 5, 1, 1, withE(hx('#ff2020'), 220));
    if (chance(0.7)) { const box = scaleC(hx(pick(['#e02020', '#f0f0f0', '#20a040', '#f0a020', '#202020'])), amb, 0); pb.rect(0, G0 - 12, 5, 6, box); v.box = true; }
    wheels.push([3, G0 - 2], [11, G0 - 2]);
    v.rider = makeLook('adult', T); v.rider.hat = 'helmet';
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
    // lights
    pb.set(fx, hoodY + 1, withE(hx('#fff6dc'), 255)); pb.set(fx - 1, hoodY + 1, withE(hx('#fff6dc'), 255));
    pb.set(rx, trunkY + 1, withE(hx('#ff1a1a'), 190)); pb.set(rx, trunkY + 2, withE(hx('#ff1a1a'), 190));
    if (kind === 'van' || kind === 'kei') { pb.set(rx, trunkY + 4, withE(hx('#ff1a1a'), 190)); pb.set(rx, trunkY + 5, withE(hx('#ff1a1a'), 190)); }
    // bumpers
    for (let x = 0; x < 3; x++) pb.set(x, bot - 1, dark);
    for (let x = w - 3; x < w; x++) pb.set(x, bot - 1, dark);
    wheels.push([Math.round(w * 0.2), G0 - 2], [Math.round(w * 0.8), G0 - 2]);
    // roof extras
    if (kind === 'taxi') { const tx = Math.round((roofF + roofR) / 2) - 2; pb.rect(tx, roofY - 2, 5, 2, withE(hx(pick(['#ffe8a0', '#ffffff', '#ff9a40'])), 160)); v.roofSign = { x: tx, y: roofY - 2 }; v.vacant = chance(0.6); v.ws = { x: wsStart - 2, y: beltY - 1 }; }
    if (kind === 'police') { const tx = Math.round((roofF + roofR) / 2) - 3; pb.rect(tx, roofY - 1, 6, 1, dark); v.bar = { x: tx, y: roofY - 2 }; }
    v.seats = [wsStart - 3, Math.max(roofR + 2, bpx - 3)];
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
    this.vmax = kind === 'bus' || kind === 'truck' ? rnd(14, 18) : kind === 'scooter' ? rnd(18, 26) : kind === 'sports' ? rnd(24, 34) : rnd(17, 26);
    if (kind === 'police' && chance(0.4)) { this.siren = true; this.vmax = 30; }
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
    if (s.car !== 'g' && !this.siren && distStop > -1 && distStop < 70) {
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
    const sc = this.kind === 'scooter', big = this.kind === 'bus' || this.kind === 'truck';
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
      g.put(xx, yy, G(['┼', '╳', '┼', '╳'][spin]), scaleC(hx('#b0b4bc'), 0.8, 0), hx('#141416'));
    }
    // indicator when stopping at curb
    if (this.blinker && Math.floor(t * 3) % 2) g.put(this.dir > 0 ? x0 + spr.w - 1 : x0, y0 + spr.h - 3, G('▪'), hx('#ffa020', 255));
    // scooter rider
    if (this.kind === 'scooter') this.drawRider(g, t, x0, y0, spr);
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

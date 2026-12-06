// ============================================================================
//  street.js — lots, ground, road, crosswalk, signals, poles & wires, light
// ============================================================================

function genCity(W) {
  const L = W.L, T = W.T;
  // crosswalk first so lots can avoid nothing in particular
  const cwW = irnd(16, 22);
  W.cw = { x: irnd(Math.floor(L.W * 0.28), Math.floor(L.W * 0.62)), w: cwW };
  const deck = makeShopDeck(T, W.seed ^ 0x5ec7d00d);
  let x = -irnd(2, 14);
  let lastGap = -100, lot = 0;
  while (x < L.W + 2) {
    subSeed(W, 'lot' + lot++);
    const r = R();
    if (x > 12 && x - lastGap > 60) {
      if (r < 0.06) { const w = irnd(7, 11); genAlley(W, x, w); x += w; lastGap = x; continue; }
      if (r < 0.09 && !W.parking) { const w = irnd(30, 44); genParking(W, x, w); x += w; lastGap = x; continue; }
      if (r < 0.11 && !W.shrine) { const w = irnd(20, 26); genShrine(W, x, w); W.shrine = true; x += w; lastGap = x; continue; }
      if (r < 0.17) { const w = irnd(1, 3) * 10 + 2; genVendingNook(W, x, w); x += w; lastGap = x; continue; }
    }
    const type = deck.next();
    const w = irnd(type.wOrig[0], type.wOrig[1]);
    genBuilding(W, x, w, type);
    x += w;
  }
}

// ---------------------------------------------------------------------------
function genGround(W) {
  const g = W.sg, L = W.L, T = W.T;
  const amb = 0.55 + T.dark * 0.45;
  const pave1 = scaleC(hx('#3a3a40'), amb * 0.75, 0), pave2 = scaleC(hx('#34343a'), amb * 0.75, 0);
  const joint = scaleC(hx('#4c4c54'), amb * 0.7, 0);
  const asph = scaleC(hx(T.wet ? '#15161c' : '#1d1e24'), amb, 0);
  const grit = scaleC(hx('#3a3a44'), amb, 0);
  const curbTop = scaleC(hx('#8a8a8c'), amb * 0.8, 0), curbFace = scaleC(hx('#55555a'), amb * 0.8, 0);
  const paint = scaleC(hx('#d8d8d0'), amb * 0.85, 0);
  const yel = scaleC(hx('#c8a020'), amb * 0.8, 0);
  const put = (x, y, ch, f, b) => { const i = y * g.w + x; g.ch[i] = ch; g.fg[i] = f; g.bg[i] = b; g.z[i] = Z_BLD; };
  // far sidewalk
  for (let y = L.walkTop; y <= L.walkBot; y++) for (let x = 0; x < L.W; x++) {
    const px = Math.floor((x + (y % 2) * 3) / 6), py = Math.floor((y - L.walkTop) / 2);
    let b = (px + py) % 2 ? pave1 : pave2;
    let ch = 0, f = joint;
    if ((x + (y % 2) * 3) % 6 === 0) ch = G('▏');
    else if (hash1(x * 31 + y * 7) > 0.92) { ch = G(pick(['.', ',', '`'])); f = grit; }
    if (y === L.walkTop + 2) { b = yel; ch = G(x % 2 ? '▬' : ' '); f = scaleC(yel, 0.7, 0); }
    put(x, y, ch, f, b);
  }
  // far curb + gutter
  for (let x = 0; x < L.W; x++) {
    put(x, L.farCurb, G('▀'), curbTop, curbFace);
    put(x, L.roadTop, G(x % 9 === 0 ? '▪' : '▔'), scaleC(curbFace, 0.6, 0), scaleC(asph, 0.85, 0));
  }
  // road
  for (let y = L.roadTop + 1; y <= L.roadBot; y++) for (let x = 0; x < L.W; x++) {
    let ch = 0, f = grit;
    const hsh = hash1(x * 13 + y * 101);
    if (hsh > 0.93) ch = G(pick(['.', ',', '·', '`', "'"]));
    else if (hsh < -0.995) { ch = G(pick(['╱', '╲', '~'])); f = scaleC(asph, 0.6, 0); }
    put(x, y, ch, f, asph);
  }
  // edge lines and center line
  const center = pick(['dash', 'dash', 'solidY', 'double']);
  for (let x = 0; x < L.W; x++) {
    put(x, L.roadTop + 1, G('▁'), paint, asph);
    put(x, L.roadBot, G('▁'), paint, asph);
    if (center === 'dash') { if (x % 14 < 8) put(x, L.center, G('▬'), paint, asph); }
    else if (center === 'solidY') put(x, L.center, G('▬'), yel, asph);
    else put(x, L.center, G('═'), yel, asph);
  }
  // near curb and near sidewalk
  for (let x = 0; x < L.W; x++) {
    put(x, L.nearCurb, G('▄'), curbTop, asph);
    for (let y = L.nearCurb + 1; y < L.H; y++) {
      let b = Math.floor((x + (y % 2) * 4) / 8) % 2 ? pave1 : pave2, ch = 0;
      b = scaleC(b, 1.1, 0);
      if ((x + (y % 2) * 4) % 8 === 0) ch = G('▏');
      if (y === L.H - 2) { b = yel; ch = G(x % 2 ? '●' : ' '); }
      put(x, y, ch, scaleC(joint, 1.1, 0), b);
    }
  }
  // crosswalk
  const cw = W.cw;
  for (let y = L.roadTop + 1; y <= L.roadBot; y++) {
    if ((y - L.roadTop) % 2) continue;
    for (let x = cw.x; x < cw.x + cw.w; x++) {
      const worn = hash1(x * 7 + y * 3) > 0.75;
      put(x, y, G(worn ? '▃' : '▄'), scaleC(paint, worn ? 0.75 : 1, 0), asph);
    }
  }
  // stop lines + painted 止まれ
  const s1 = cw.x - 4, s2 = cw.x + cw.w + 3;
  for (let y = L.roadTop + 2; y < L.center; y++) put(s1, y, G('▐'), paint, asph);
  for (let y = L.center + 1; y < L.roadBot; y++) put(s2, y, G('▌'), paint, asph);
  W.stopFar = s1 - 1; W.stopNear = s2 + 1;
  if (chance(0.7)) g.text(s1 - 10, L.center - 3, '止まれ', scaleC(paint, 0.7, 0), asph);
  if (chance(0.5)) g.text(s2 + 5, L.center + 4, '止まれ', scaleC(paint, 0.7, 0), asph);
  // speed marks and manholes
  for (let k = 0; k < Math.floor(L.W / 120) + 1; k++) {
    const mx = irnd(4, L.W - 10), my = pick([L.center - 4, L.center + 5]);
    if (Math.abs(mx - cw.x) < cw.w + 12) continue;
    g.text(mx, my, '(≡≡≡)', scaleC(hx('#5a5a60'), amb, 0), asph);
    W.steamVents.push({ x: mx + 2, y: my, man: true });
  }
  if (chance(0.6)) { const sx = irnd(5, L.W - 10); if (Math.abs(sx - cw.x) > cw.w + 10) g.text(sx, L.center + 5, '30', scaleC(paint, 0.6, 0), asph); }
  // puddles on the sidewalk when wet
  W.puddles = [];
  if (T.wet) for (let k = 0; k < Math.floor(L.W / 30); k++) {
    const px = irnd(0, L.W - 10), py = irnd(L.walkTop + 1, L.walkBot), pw = irnd(4, 10);
    W.puddles.push({ x: px, y: py, w: pw });
  }
}

// ---------------------------------------------------------------------------
// traffic signals; state is driven by W.signal (see vehicles.js)
function genSignals(W) {
  const L = W.L, cw = W.cw;
  const px = cw.x - 3, gy = L.walkBot;
  const top = L.gTop - 4;
  addProp(W, px, gy, (g, t) => {
    const pc = hx('#8a8c90'), dk = hx('#4a4c50');
    for (let y = top; y <= gy; y++) { g.put(px, y, G('▐'), pc); g.put(px + 1, y, G('▌'), dk); }
    g.text(px - 1, gy, '▄██▄', dk);
    // vehicle signal (horizontal, facing us for clarity)
    const s = W.signal, hy = top - 2, hx0 = px - 4;
    const housing = hx('#1a1c20');
    g.text(hx0, hy - 1, '▗▄▄▄▄▄▄▄▄▄▖', housing);
    g.put(hx0, hy, G('▐'), housing, housing); g.put(hx0 + 10, hy, G('▌'), housing, housing);
    const lamps = [['g', '#2affb0'], ['y', '#ffbf20'], ['r', '#ff2a2a']];
    lamps.forEach(([k, c], i) => {
      const on = s.car === k;
      g.put(hx0 + 1 + i * 3, hy, G(' '), housing, housing);
      g.put(hx0 + 2 + i * 3, hy, G('●'), on ? hx(c, 255) : scaleC(hx(c), 0.18, 0), housing);
      g.put(hx0 + 3 + i * 3, hy, G(' '), housing, housing);
    });
    g.text(hx0, hy + 1, '▝▀▀▀▀▀▀▀▀▀▘', housing);
    for (let x = hx0 + 10; x < px; x++) g.put(x + 1, hy, G('━'), pc);
    // pedestrian signal
    const py = top + 3, bx = px + 2;
    const box = hx('#202226');
    for (let j = 0; j < 9; j++) for (let i = 0; i < 5; i++) g.put(bx + i, py + j, G(' '), box, box);
    const redOn = s.ped === 'r', grnOn = s.ped === 'g' || (s.ped === 'f' && Math.floor(t * 3) % 2 === 0);
    const red = redOn ? hx('#ff3030', 255) : hx('#401010'), grn = grnOn ? hx('#30ffb0', 255) : hx('#0c3020');
    g.put(bx + 2, py + 1, G('●'), red, box); g.text(bx + 1, py + 2, '▐█▌', red, box); g.text(bx + 1, py + 3, '▐ ▌', red, box);
    const step = Math.floor(t * 3) % 2;
    g.put(bx + 2, py + 5, G('●'), grn, box); g.text(bx + 1, py + 6, step ? '╱█╲' : '▐█╲', grn, box); g.text(bx + 1, py + 7, step ? '╱ ╲' : '▐╲ ', grn, box);
    // countdown bars (blue lamps that shrink)
    if (s.ped === 'g' || s.ped === 'f') { const n = Math.ceil(s.left / 2.5); for (let i = 0; i < 4; i++) g.put(bx + 4, py + 4 + i, G(i < n ? '▪' : ' '), hx('#30ffb0', 200), box); }
  }, { tall: true });
  // push-button box on the near side, foreground
  W.fgProps.push({ draw: (g, t) => {
    const nx = cw.x + cw.w + 2, by = L.H - 1;
    const pc = hx('#9a9ca0'), dk = hx('#5a5c60');
    for (let y = L.center + 2; y <= by; y++) { g.put(nx, y, G('▐'), pc); g.put(nx + 1, y, G('▌'), dk); }
    g.text(nx - 2, L.center + 6, '▐▀▀▀▌', hx('#e8c020'), hx('#e8c020', 40));
    g.text(nx - 1, L.center + 7, '押', hx('#202020'), hx('#e8c020', 40)); g.put(nx + 1, L.center + 7, G('●'), W.signal.ped === 'r' && W.signal.req ? hx('#ff4040', 255) : hx('#802020'), hx('#e8c020', 40));
    g.text(nx - 2, L.center + 8, '▐▄▄▄▌', hx('#e8c020'), hx('#e8c020', 40));
  } });
}

// ---------------------------------------------------------------------------
// utility poles carry the wires; also street lamps
function genPoles(W) {
  const L = W.L, T = W.T;
  W.poles = []; W.wireDots = [];
  let x = irnd(8, 40);
  while (x < L.W + 40) {
    if (Math.abs(x - (W.cw.x - 3)) > 8 && Math.abs(x - (W.cw.x + W.cw.w)) > 4) W.poles.push(x);
    x += irnd(55, 90);
  }
  const top = Math.max(3, L.gTop - irnd(26, 38));
  const arms = [top + 1, top + 4];
  const pc = scaleC(hx('#9a9a96'), 0.5 + T.dark * 0.25, 0), pd = scaleC(pc, 0.6, 0);
  const lampC = hx(pick(['#ffd9a0', '#f0f4ff', '#ffc070']));
  for (const px of W.poles) {
    const gy = L.walkBot;
    const tr = chance(0.5), lamp = chance(0.75);
    const plate = chance(0.6) ? `${irnd(1, 4)}-${irnd(1, 30)}` : null;
    addProp(W, px, gy, (g, t) => {
      for (let y = top; y <= gy; y++) { g.put(px, y, G('▐'), pc); g.put(px + 1, y, G('▌'), pd); if ((y - top) % 3 === 1 && y < gy - 12) g.put(y % 2 ? px - 1 : px + 2, y, G('-'), pd); }
      g.put(px, top - 1, G('▗'), pc); g.put(px + 1, top - 1, G('▖'), pd);
      for (const ay of arms) { for (let i = -6; i <= 7; i++) g.put(px + i, ay, G('━'), pd); for (const i of [-5, -2, 3, 6]) g.put(px + i, ay - 1, G('╨'), hx('#c8c8c0', 10)); }
      if (tr) { const tx = px + 2; g.text(tx, arms[1] + 2, '▗▄▖', pc); for (let j = 3; j < 6; j++) g.text(tx, arms[1] + j, '▐█▌', pc); g.text(tx, arms[1] + 6, '▝▀▘', pc); }
      if (lamp) {
        const ly = L.gTop + 2;
        g.text(px - 3, ly, '━━━', pd); g.put(px - 4, ly, G('◖'), pc); g.put(px - 3, ly + 1, G('▀'), T.time === 'day' ? scaleC(lampC, 0.5, 0) : withE(lampC, 255));
      }
      if (plate) { g.text(px - 1, gy - 9, plate.padEnd(4, ' ').slice(0, 4), hx('#ffffff', 20), hx('#1a3a8a')); }
      // yellow-black guard
      g.text(px, gy - 2, '▚▚', hx('#f0c020'), hx('#101010')); g.text(px, gy - 1, '▚▚', hx('#f0c020'), hx('#101010'));
    }, { tall: true, solidW: 2 });
    if (lamp) W.lamps.push({ x: px - 3, y: L.gTop + 3, c: lampC });
  }
  // wires between poles (computed in braille pixel space, drawn every frame)
  const ps = [-60, ...W.poles, L.W + 80];
  for (let k = 0; k < ps.length - 1; k++) {
    const a = ps[k], b = ps[k + 1];
    for (const ay of arms) for (const off of [-5, -2, 3, 6]) {
      if (chance(0.15)) continue;
      const x0 = (a + off) * 2, x1 = (b + off) * 2, y0 = (ay - 1) * 4 + 1;
      const sag = (b - a) * rnd(0.1, 0.22);
      const n = Math.abs(x1 - x0);
      for (let i = 0; i <= n; i++) { const u = i / n; W.wireDots.push(x0 + (x1 - x0) * u, y0 + sag * 4 * u * (1 - u)); }
    }
    // a thick cable
    if (chance(0.7)) { const x0 = (a + 1) * 2, x1 = (b + 1) * 2, y0 = (arms[1] + 3) * 4, sag = (b - a) * rnd(0.25, 0.4); for (let i = 0; i <= Math.abs(x1 - x0); i++) { const u = i / Math.abs(x1 - x0); W.wireDots.push(x0 + (x1 - x0) * u, y0 + sag * 4 * u * (1 - u), x0 + (x1 - x0) * u, y0 + 1 + sag * 4 * u * (1 - u)); } }
  }
  // service drops toward the viewer (go up out of frame)
  for (const px of W.poles) if (chance(0.7)) {
    const x0 = (px + 1) * 2, y0 = arms[0] * 4, x1 = x0 + irnd(-80, 80), y1 = -4;
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) { const u = i / n; W.wireDots.push(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + 18 * u * (1 - u)); }
  }
  W.wireArms = arms;
  // birds on wires
  W.birds = [];
  for (let i = 0; i < irnd(0, 6); i++) { const k = irnd(0, Math.max(0, W.wireDots.length / 2 - 1)) * 2; W.birds.push({ px: W.wireDots[k], py: W.wireDots[k + 1], ph: rnd(0, 10), fly: 0 }); }
}

function drawWires(W, g, t) {
  const d = W.dots, wc = hx('#3c3c48');
  const a = W.wireDots;
  for (let i = 0; i < a.length; i += 2) d.plot(a[i], a[i + 1], wc, Z_WIRE);
  for (const b of W.birds) {
    const x = Math.floor(b.px / 2), y = Math.floor(b.py / 4) - 1;
    if (b.fly > 0) { b.fly += 1 / 60; b.py -= 2; b.px += 3; if (b.py < -20) { b.fly = 0; const k = irnd(0, a.length / 2 - 1) * 2; b.px = a[k]; b.py = a[k + 1]; } }
    const peck = Math.sin(t * 2 + b.ph) > 0.9;
    g.put(x, y, G(b.fly > 0 ? (Math.floor(t * 8) % 2 ? 'v' : '^') : peck ? '▖' : '▗'), hx('#0a0a0e'));
    if (!b.fly) g.put(x + 1, y, G(peck ? '▖' : '▘'), hx('#0a0a0e'));
  }
}

// ---------------------------------------------------------------------------
// trees on the sidewalk (sakura in spring)
function genTrees(W) {
  const L = W.L, T = W.T;
  W.petalSources = [];
  const sakura = T.weather === 'sakura';
  if (!sakura && chance(0.6)) return;
  let x = irnd(10, 60);
  while (x < L.W - 5) {
    const near = W.poles.some((p) => Math.abs(p - x) < 14) || Math.abs(x - W.cw.x - W.cw.w / 2) < W.cw.w;
    if (!near) {
      const tx = x, gy = L.walkBot - 1, h = irnd(19, 26), r = irnd(9, 14);
      const cells = [];
      const cy = gy - h;
      for (let j = -Math.ceil(r / 1.8); j <= Math.ceil(r / 1.8); j++) for (let i = -r; i <= r; i++) {
        const d = (i * i) / (r * r) + (j * j) / ((r / 1.8) ** 2) + noise1(i * 0.6 + j * 2 + tx) * 0.35;
        if (d < 1) cells.push([i, j, d, hash1(i * 7 + j * 13 + tx)]);
      }
      const leaf = sakura ? (T.grade ? [hxD(T, '#f7a6c4'), hxD(T, '#ee8cb4'), hxD(T, '#ffcfe1'), hxD(T, '#d66c98')]
        : [hx('#ffb7d0', 40), hx('#ff9ac0', 30), hx('#ffd6e6', 50), hx('#e37aa4', 20)]) : [hx('#3e7a3a'), hx('#4e8e44'), hx('#2e5a32'), hx('#62984a')];
      addProp(W, tx, gy, (g, t) => {
        for (let j = cy + 2; j <= gy; j++) { g.put(tx, j, G('▐'), hx('#3a2a20')); g.put(tx + 1, j, G('▌'), hx('#2a1c14')); }
        g.put(tx - 1, cy + 4, G('╲'), hx('#3a2a20')); g.put(tx + 2, cy + 3, G('╱'), hx('#3a2a20'));
        g.text(tx - 2, gy, '▀▀▀▀▀▀', hx('#2a2a2a'));
        const sw = Math.sin(t * 0.8 + tx) * 0.5;
        for (const [i, j, d, h] of cells) {
          const ch = sakura ? (d < 0.35 ? (h > 0.2 ? '@' : '❀') : d < 0.7 ? (h > 0 ? '✿' : '%') : (h > 0.3 ? '*' : '.'))
            : (d < 0.35 ? (h > 0.3 ? '#' : '@') : d < 0.7 ? (h > 0 ? '%' : '&') : (h > 0.2 ? '*' : (h > -0.4 ? ';' : ',')));
          const c = leaf[Math.floor((h + 1) * 2) % 4];
          g.put(tx + i + (d > 0.7 ? Math.round(sw) : 0), cy + j, G(ch), c);
        }
      }, { tall: true, solidW: 2 });
      if (sakura) W.petalSources.push({ x: tx, y: cy, r });
    }
    x += irnd(40, 80);
  }
}

// ---------------------------------------------------------------------------
// character grain on flat surfaces so everything reads as ASCII
function bakeAscii(W) {
  const g = W.sg, L = W.L;
  const wallR = ['.', '.', ':', '·', "'", ',', '-'], roadR = ['.', ',', ':', '·', '`', "'", '.', '_'];
  for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) {
    const i = y * L.W + x;
    if (g.ch[i] !== 0) continue;
    const z = g.z[i], bg = g.bg[i];
    if (cE(bg) > 20) continue;
    const n = hash1(x * 73 + y * 151) * 0.5 + 0.5;
    let ch = null, k = 1.3;
    if (z === Z_FAR || z === Z_FAR + 1) { if (n > 0.72) { ch = n > 0.93 ? ':' : '.'; k = 1.5; } }
    else if (z >= Z_BLD) {
      if (y > L.roadTop && y < L.roadBot) { if (n > 0.42) { ch = roadR[Math.floor(n * 97) % roadR.length]; k = W.T.wet ? 1.9 : 1.6; } }
      else if (y <= L.base) { if (n > 0.62) { ch = wallR[Math.floor(n * 89) % wallR.length]; k = 1.32; } }
    }
    if (ch) { g.ch[i] = G(ch); g.fg[i] = scaleC(bg, k, 0); }
  }
}

// ---------------------------------------------------------------------------
// bake shop light spilling onto the sidewalk + street lamp pools; per-column light
function bakeLight(W) {
  const g = W.sg, L = W.L;
  const day = W.T.time === 'day';
  // by day the sun lights everything evenly (the renderer brightens the rest)
  W.light = new Float32Array(L.W).fill(day ? 0.12 : 0.35);
  if (day) { for (const s of W.lightSpill) for (let x = s.x0; x < s.x1; x++) for (let y = L.walkTop; y <= L.walkBot - 2; y++) g.tintBg(x, y, s.c, 0.04 * s.k, 0); return; }
  const add = (x, k) => { if (x >= 0 && x < L.W) W.light[x] = Math.min(1.6, W.light[x] + k); };
  for (const s of W.lightSpill) {
    for (let x = s.x0 - 6; x < s.x1 + 6; x++) {
      if (x < 0 || x >= L.W) continue;
      const fall = x < s.x0 ? (x - s.x0 + 6) / 6 : x >= s.x1 ? (s.x1 + 6 - x) / 6 : 1;
      add(x, 0.4 * s.k * fall);
      for (let y = L.walkTop; y <= L.walkBot + 1; y++) {
        const d = (y - L.walkTop) / (L.walkBot - L.walkTop + 2);
        g.tintBg(x, y, s.c, 0.16 * s.k * fall * (1 - d), 0);
      }
    }
  }
  for (const lp of W.lamps) {
    for (let y = lp.y; y <= L.walkBot + 2; y++) {
      const spread = (y - lp.y) * 0.9 + 2;
      for (let x = Math.floor(lp.x - spread); x <= lp.x + spread; x++) {
        if (x < 0 || x >= L.W) continue;
        const k = (1 - Math.abs(x - lp.x) / (spread + 1)) * (y >= L.walkTop ? 0.3 : 0.06);
        if (y >= L.walkTop) g.tintBg(x, y, lp.c, k * 0.6, 0);
      }
    }
    for (let x = lp.x - 10; x <= lp.x + 10; x++) add(x, 0.5 * (1 - Math.abs(x - lp.x) / 11));
  }
}

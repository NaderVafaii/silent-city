// ============================================================================
//  world.js — layout, theme (time / weather), sky and far skyline
// ============================================================================

// depth values for the static layer
const Z_SKY = 0, Z_CLOUD = 1, Z_FAR = 2, Z_TRAIN = 3, Z_BLD = 5, Z_WIRE = 6;

function makeLayout(W, H) {
  const L = { W, H };
  L.nearWalkTop = H - 3;
  L.nearCurb = H - 4;
  L.nearBase = H - 6;     // bottom row of near-lane wheels
  L.center = H - 15;      // lane divider
  L.farBase = H - 17;     // bottom row of far-lane wheels
  L.farCurb = H - 26;
  L.walkTop = H - 32;     // far sidewalk rows walkTop..walkBot
  L.walkBot = H - 27;
  L.base = H - 33;        // last row of the facades
  L.groundH = 19;
  L.gTop = L.base - L.groundH + 1;
  L.roadTop = L.farCurb + 1; L.roadBot = L.nearCurb - 1;
  return L;
}

const TIMES = ['day', 'dusk', 'night', 'late'];

// daylight: the renderer multiplies every non-glowing colour by gain and adds
// a little sky light (T.grade). Colours drawn for the sky and the hazy far
// skyline are given in their final look and divided back here, so they come
// out exactly as written.
function preC(T, c) {
  if (!T.grade) return c;
  const [gn, lr, lg, lb] = T.grade;
  const f = (v, l) => clamp(Math.round((v - l * 255) / gn), 0, 255);
  return C(f(cR(c), lr), f(cG(c), lg), f(cB(c), lb), cE(c));
}
const hxD = (T, h, e = 0) => preC(T, hx(h, e));
const WEATHERS = ['clear', 'rain', 'snow', 'sakura'];
function makeTheme(over = {}) {
  const T = {};
  // every random draw happens up front, so overriding time or weather leaves
  // the rest of the city exactly as it was
  const time = wpick([[2.5, 'day'], [2, 'dusk'], [5, 'night'], [1.8, 'late']]);
  const weather = wpick([[52, 'clear'], [26, 'rain'], [9, 'snow'], [13, 'sakura']]);
  const rLate = R(), rWet = R(), rMoon = R(), moonPhase = rnd(0.15, 1), train = chance(0.5), tower = chance(0.35);
  T.time = over.time || time;
  T.weather = over.weather || weather;
  if (!over.time && T.weather === 'sakura' && T.time === 'late' && rLate < 0.5) T.time = 'night';
  T.wet = T.weather === 'rain' || (T.weather === 'clear' && rWet < 0.3);
  const day = T.time === 'day';
  T.grade = day ? [2.0, 10 / 255, 12 / 255, 17 / 255] : null;
  T.moon = !day && (T.weather === 'clear' || T.weather === 'sakura') ? rMoon < 0.75 : false;
  T.sun = day && (T.weather === 'clear' || T.weather === 'sakura') && rMoon < 0.8;
  T.moonPhase = moonPhase;
  T.train = train;
  T.tower = tower;
  T.hue = rnd(0, 360); // global accent hue for the skyline glow
  const skies = {
    dusk: ['#0e1a40', '#2a2456', '#6a3a72', '#d0667a', '#f6a96a'],
    night: ['#03040b', '#070a1c', '#110f2c', '#241638', '#4a2346'],
    late: ['#010207', '#040612', '#090a1e', '#13112a', '#291a33'],
  };
  if (day) {
    const ds = {
      clear: ['#2e6cc0', '#4d8ad6', '#7cb0e6', '#abcfee', '#d8e8f2'],
      sakura: ['#4a86d0', '#6fa3de', '#9dc1ea', '#cadbf0', '#f2dde8'],
      rain: ['#4e5662', '#5e6672', '#6e7682', '#7e8590', '#949aa2'],
      snow: ['#8a929e', '#9ca3ae', '#aeb4be', '#c0c5cc', '#d6d9de'],
    };
    T.sky = ds[T.weather].map((h) => hxD(T, h));
  } else {
    T.sky = skies[T.time].map((h) => hx(h));
    if (T.weather === 'rain') T.sky = ['#07080d', '#0d0f17', '#161722', '#24212f', '#3a2c3c'].map((h) => hx(h));
    if (T.weather === 'snow') T.sky = ['#0b0d16', '#141826', '#1f2336', '#2f3248', '#4b4560'].map((h) => hx(h));
  }
  T.dark = day ? 0.9 : T.time === 'dusk' ? 0.85 : T.time === 'night' ? 0.62 : 0.5;  // ambient light on materials
  T.crowd = T.time === 'late' ? 0.45 : T.time === 'dusk' || day ? 1.0 : 0.85;
  T.closed = T.time === 'late' ? 0.3 : day ? 0.1 : 0.06;  // share of shops with shutters down
  T.glowK = day ? 0.5 : T.time === 'dusk' ? 0.85 : 1;  // bloom strength
  T.emK = day ? 0.45 : 1;  // how much glowing colours feed the bloom
  return T;
}

function skyColor(T, y, top, bot) {
  const t = clamp((y - top) / Math.max(1, bot - top), 0, 1);
  const s = T.sky, n = s.length - 1;
  const f = Math.pow(t, 1.35) * n, i = Math.min(n - 1, Math.floor(f));
  return mixC(s[i], s[i + 1], f - i, 0);
}

// ---------------------------------------------------------------------------
function genSky(W) {
  const g = W.sg, L = W.L, T = W.T;
  // the sky is drawn as an ASCII gradient: quantised bands, with character
  // density (' .:-=+*#') carrying the fraction toward the next band.
  const RAMP = [' ', ' ', '.', '·', ':', '-', '=', '+', '*'];
  const NB = 22, bands = [];
  for (let b = 0; b <= NB; b++) { const t = b / NB, s = T.sky, n = s.length - 1, f = Math.pow(t, 1.35) * n, i = Math.min(n - 1, Math.floor(f)); bands.push(mixC(s[i], s[i + 1], f - i, 0)); }
  const span = L.gTop + 4;
  for (let y = 0; y < L.H; y++) {
    for (let x = 0; x < L.W; x++) {
      const i = y * L.W + x;
      const tt = clamp((y + noise1(x * 0.07 + y * 0.31) * 1.2) / span, 0, 0.9999) * NB;
      const b = Math.floor(tt), fr = tt - b;
      const dither = (hash1(x * 7 + y * 13) * 0.5 + 0.5) * 0.25;
      const k = Math.floor(clamp(fr + dither - 0.1, 0, 0.999) * RAMP.length);
      g.ch[i] = RAMP[k] === ' ' ? 0 : G(RAMP[k]); g.bg[i] = bands[b]; g.fg[i] = scaleC(bands[Math.min(NB, b + 1)], 1.12, 0); g.z[i] = Z_SKY;
    }
  }
  // stars (animated twinkle)
  W.stars = [];
  const nStars = T.time !== 'day' && (T.weather === 'clear' || T.weather === 'sakura') ? Math.floor(L.W * L.H / (T.time === 'dusk' ? 700 : 220)) : 0;
  for (let i = 0; i < nStars; i++) {
    const y = Math.floor(Math.pow(R(), 1.6) * (L.gTop - 10));
    W.stars.push({ x: irnd(0, L.W - 1), y, ch: wpick([[6, '.'], [3, '·'], [1, '+'], [1, '*'], [0.4, '✦']]), ph: rnd(0, 6.28), sp: rnd(0.5, 3), b: rnd(0.35, 1) });
  }
  // moon
  if (T.moon) {
    const mx = irnd(Math.floor(L.W * 0.08), Math.floor(L.W * 0.9)), my = irnd(3, Math.max(4, Math.floor(L.gTop * 0.35)));
    W.moon = { x: mx, y: my };
    drawMoon(g, mx, my, T.moonPhase, T);
  }
  // the sun, high up in a clear daytime sky
  if (T.sun) {
    const sx = irnd(Math.floor(L.W * 0.12), Math.floor(L.W * 0.88)), sy = irnd(3, Math.max(4, Math.floor(L.gTop * 0.25)));
    W.sun = { x: sx, y: sy };
    for (let y = -9; y <= 9; y++) for (let x = -22; x <= 22; x++) {
      const d = Math.sqrt((x / 2.2) ** 2 + y * y);
      if (d > 9 || !g.inb(sx + x, sy + y)) continue;
      g.tintBg(sx + x, sy + y, hxD(T, '#fff6dc'), 0.55 * Math.pow(1 - d / 9, 1.6), 0);
    }
    const disc = hx('#fffdf2', 255);
    for (let y = -2; y <= 2; y++) for (let x = -5; x <= 5; x++) {
      const d = (x * x) / 25 + (y * y) / 5.3;
      if (d > 1 || !g.inb(sx + x, sy + y)) continue;
      const i = (sy + y) * g.w + sx + x;
      g.ch[i] = G(y === -2 ? '▄' : y === 2 ? '▀' : '█'); g.fg[i] = disc; g.z[i] = Z_CLOUD;
    }
  }
  // clouds (animated drift)
  W.clouds = [];
  const nC = T.weather === 'rain' ? 9 : T.weather === 'snow' ? 7 : T.time === 'day' ? irnd(3, 7) : irnd(1, 5);
  for (let i = 0; i < nC; i++) W.clouds.push(makeCloud(L, T, rnd(-0.3, 1.1) * L.W));
}

function drawMoon(g, cx, cy, phase, T) {
  // a round moon ~ 11 x 5 cells with craters; phase darkens the left side
  const rx = 5.5, ry = 2.9;
  const lit = hx('#f4efd2', 200), shade = hx('#b9b39a', 130), dark = hx('#2a2a33');
  for (let y = -3; y <= 3; y++) for (let x = -7; x <= 7; x++) {
    const d = (x * x) / (rx * rx) + (y * y) / (ry * ry);
    if (d > 1.05) continue;
    const xx = cx + x, yy = cy + y;
    if (!g.inb(xx, yy)) continue;
    const term = (x / rx) < (1 - phase * 2); // crude terminator
    const crater = (hash1(x * 31 + y * 7 + 3) > 0.55);
    let ch = d > 0.8 ? (y < 0 ? '▄' : y > 0 ? '▀' : '█') : crater ? '░' : '█';
    if (d > 0.8 && y === 0) ch = '█';
    const col = term ? dark : crater ? shade : lit;
    const i = yy * g.w + xx;
    if (ch === '█' || ch === '░') { g.ch[i] = G(ch); g.fg[i] = col; if (ch === '░') g.bg[i] = withE(lit, 170); }
    else { g.ch[i] = G(ch); g.fg[i] = col; }
    g.z[i] = Z_CLOUD;
  }
  // halo
  for (let y = -7; y <= 7; y++) for (let x = -16; x <= 16; x++) {
    const d = Math.sqrt((x / 2.2) ** 2 + y * y);
    if (d < 3.2 || d > 7.5) continue;
    if (!g.inb(cx + x, cy + y)) continue;
    g.tintBg(cx + x, cy + y, hx('#3a3a5a'), 0.25 * (1 - (d - 3.2) / 4.3), 0);
  }
}

function makeCloud(L, T, x) {
  const w = irnd(18, 60), h = irnd(2, 5);
  const y = irnd(1, Math.max(2, Math.floor(L.gTop * (T.weather === 'rain' ? 0.6 : 0.45))));
  const cells = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const dx = (i - w / 2) / (w / 2), dy = (j - h / 2) / (h / 2 + 0.5);
    const d = dx * dx + dy * dy * 1.5 + noise1(i * 0.3 + j * 5.1 + x) * 0.35;
    if (d < 0.75) cells.push([i, j, d < 0.25 ? '▓' : d < 0.5 ? '▒' : '░']);
  }
  const base = T.time === 'day' ? hxD(T, T.weather === 'rain' ? '#6a707a' : T.weather === 'snow' ? '#c4c8d0' : T.weather === 'sakura' ? '#f8f0f4' : '#f4f6fa')
    : T.time === 'dusk' ? hx('#7a5a86') : T.weather === 'rain' ? hx('#2a2a38') : hx('#2b2440');
  return { x, y, w, h, cells, sp: rnd(0.4, 1.6) * (T.weather === 'rain' ? 1.6 : 1), col: base };
}

function drawSkyAnim(W, g, t, dt) {
  const L = W.L;
  for (const s of W.stars) {
    const tw = 0.55 + 0.45 * Math.sin(t * s.sp + s.ph);
    const v = Math.floor(120 + 135 * tw * s.b);
    g.putZ(s.x, s.y, G(s.ch), C(v, v, Math.min(255, v + 20), Math.floor(90 * tw * s.b)), undefined, Z_SKY);
  }
  for (const c of W.clouds) {
    c.x += c.sp * dt;
    if (c.x > L.W + 5) { Object.assign(c, makeCloud(L, W.T, -70)); c.x = -c.w - rnd(0, 40); }
    const x0 = Math.floor(c.x);
    for (const [i, j, ch] of c.cells) g.putZ(x0 + i, c.y + j, G(ch), c.col, undefined, Z_CLOUD);
  }
  // airplane
  if (!W.plane && chance(dt / 25)) W.plane = { x: chance(0.5) ? -2 : L.W + 2, y: irnd(2, Math.max(3, Math.floor(L.gTop * 0.3))), v: 0 };
  if (W.plane) {
    const p = W.plane; if (p.v === 0) p.v = p.x < 0 ? rnd(3, 6) : -rnd(3, 6);
    p.x += p.v * dt;
    const blink = (t * 1.3) % 1 < 0.12, strobe = (t * 0.9 + 0.5) % 1 < 0.06;
    g.putZ(p.x, p.y, G('·'), hx('#9aa0b0', 60), undefined, Z_CLOUD);
    if (blink) g.putZ(p.x + (p.v > 0 ? -1 : 1), p.y, G('•'), hx('#ff3030', 255), undefined, Z_CLOUD);
    if (strobe) g.putZ(p.x, p.y, G('*'), hx('#ffffff', 255), undefined, Z_CLOUD);
    if (p.x < -10 || p.x > L.W + 10) W.plane = null;
  }
  // aviation lights on far skyline & tower
  for (const a of W.avLights) {
    const on = Math.sin(t * a.sp + a.ph) > 0.2;
    if (on) g.putZ(a.x, a.y, G('•'), hx('#ff2a2a', 255), undefined, Z_FAR + 1);
  }
}

// ---------------------------------------------------------------------------
// far skyline: tall towers far away, low contrast, tiny lit windows
function genSkyline(W) {
  const g = W.sg, L = W.L, T = W.T;
  W.avLights = [];
  const baseY = L.gTop + 2;
  const amb = T.time === 'dusk' ? 1.3 : 1;
  const day = T.time === 'day', grey = T.weather === 'rain' || T.weather === 'snow';
  // by day the far towers are hazy blue-grey shapes, lighter the further they are
  const silh = day ? (grey ? ['#8a9099', '#868c96', '#7a818c', '#767d88'] : ['#9cb2cc', '#97adc8', '#8399b4', '#7f95b0']).map((h) => hxD(T, h))
    : [hx('#0c1024'), hx('#0e1228'), hx('#10142c'), hx('#121630')].map((c) => scaleC(c, amb));
  // two depth rows of towers
  for (let layer = 0; layer < 2; layer++) {
    let x = -irnd(0, 20);
    while (x < L.W) {
      const w = irnd(8, 26);
      const hMax = layer === 0 ? L.gTop * 0.9 : L.gTop * 0.6;
      const h = irnd(Math.floor(hMax * 0.25), Math.floor(hMax));
      const top = Math.max(2, baseY - h);
      const col = layer === 0 ? silh[irnd(0, 1)] : silh[irnd(2, 3)];
      const winC0 = pick([hx('#d8b46a', 30), hx('#b9c8e0', 25), hx('#e0a868', 30)]);
      const winC = day ? scaleC(col, 0.82, 0) : winC0;
      const style = irnd(0, 3);
      for (let y = top; y < baseY; y++) for (let i = 0; i < w; i++) {
        const xx = x + i; if (xx < 0 || xx >= L.W) continue;
        const k = y * L.W + xx;
        if (g.z[k] > Z_FAR) continue;
        g.ch[k] = 0; g.bg[k] = col; g.fg[k] = col; g.z[k] = Z_FAR;
        // windows
        if (i > 0 && i < w - 1 && y > top + 1) {
          let lit = false, ch = '.';
          if (style === 0) lit = (i % 2 === 1) && ((y - top) % 2 === 0) && hash1(xx * 13 + y * 7 + layer) > 0.35;
          else if (style === 1) { lit = (y - top) % 3 === 0 && hash1(xx + y * 3) > 0.1; ch = '-'; }
          else if (style === 2) { lit = (i % 3 === 1) && hash1(xx * 5 + y * 11) > 0.45; ch = ':'; }
          else lit = hash1(xx * 7 + y * 17) > 0.8;
          if (lit) { g.ch[k] = G(ch); g.fg[k] = day ? winC : scaleC(winC, layer ? 0.7 : 0.55); }
        }
      }
      // crown details
      if (chance(0.35) && top > 3) {
        const ax = x + Math.floor(w / 2), ah = irnd(2, 6);
        for (let j = 1; j <= ah; j++) if (g.inb(ax, top - j) && g.z[(top - j) * L.W + ax] <= Z_FAR) { const k = (top - j) * L.W + ax; g.ch[k] = G('│'); g.fg[k] = col; g.z[k] = Z_FAR; }
        W.avLights.push({ x: ax, y: top - ah - 1, sp: rnd(1.5, 2.5), ph: rnd(0, 6) });
      } else if (chance(0.3)) {
        W.avLights.push({ x: x + 1, y: top, sp: rnd(1.5, 2.5), ph: rnd(0, 6) });
        W.avLights.push({ x: x + w - 2, y: top, sp: rnd(1.5, 2.5), ph: rnd(0, 6) });
      }
      if (chance(0.15) && w > 12) { // stepped crown
        const sw = Math.floor(w * 0.6), sx = x + Math.floor((w - sw) / 2), sh = irnd(3, 8);
        for (let y = top - sh; y < top; y++) for (let i = 0; i < sw; i++) {
          const xx = sx + i; if (!g.inb(xx, y)) continue; const k = y * L.W + xx;
          if (g.z[k] > Z_FAR) continue; g.ch[k] = 0; g.bg[k] = col; g.z[k] = Z_FAR;
        }
      }
      x += w + irnd(0, layer ? 2 : 8);
    }
  }
  // lattice tower
  if (T.tower) {
    const tx = irnd(Math.floor(L.W * 0.1), Math.floor(L.W * 0.9));
    const th = Math.floor(L.gTop * 0.85), ty = Math.max(1, baseY - th);
    const red = day ? hxD(T, '#c8553e') : hx('#c8452e', 45), white = day ? hxD(T, '#e4e0d8') : hx('#d9d4cc', 40);
    for (let y = ty; y < baseY; y++) {
      const f = (y - ty) / th;
      const half = Math.max(0, Math.floor(1 + f * f * 9));
      const band = Math.floor(f * 9) % 2 === 0 ? red : white;
      for (let i = -half; i <= half; i++) {
        const xx = tx + i; if (!g.inb(xx, y)) continue; const k = y * L.W + xx;
        if (g.z[k] > Z_FAR + 1) continue;
        const edge = i === -half || i === half;
        const lattice = (i + y) % 3 === 0 || (i - y) % 3 === 0;
        if (!edge && !lattice && half > 1) continue;
        g.ch[k] = G(edge ? (i < 0 ? '╱' : '╲') : half <= 1 ? '│' : (i + y) % 3 === 0 ? '╱' : '╲'); g.fg[k] = band; g.z[k] = Z_FAR + 1;
        if (half <= 1) g.ch[k] = G('║');
      }
      // observation decks
      if (Math.abs(f - 0.42) < 0.012 || Math.abs(f - 0.62) < 0.012) for (let i = -half - 1; i <= half + 1; i++) {
        const xx = tx + i; if (!g.inb(xx, y)) continue; const k = y * L.W + xx;
        g.ch[k] = G('█'); g.fg[k] = day ? hxD(T, '#c8ccd4') : hx('#e8c88a', 90); g.z[k] = Z_FAR + 1;
      }
    }
    W.avLights.push({ x: tx, y: ty - 1, sp: 2, ph: 0 });
  }
}

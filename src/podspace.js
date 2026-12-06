// ============================================================================
//  podspace.js — one sky-blue "podspace" sign with the box logo. It takes over
//  one of the street's own billboard spots at random (a wall billboard, an LED
//  screen or a rooftop board) and fits itself to that spot's size
// ============================================================================

// 4x9 lowercase pixel font (x-height 5, ascenders and descenders 2)
const FONT_LC = {
  p: ['....', '....', '###.', '#..#', '#..#', '#..#', '###.', '#...', '#...'],
  o: ['....', '....', '.##.', '#..#', '#..#', '#..#', '.##.', '....', '....'],
  d: ['...#', '...#', '.###', '#..#', '#..#', '#..#', '.###', '....', '....'],
  s: ['....', '....', '.###', '#...', '.##.', '...#', '###.', '....', '....'],
  a: ['....', '....', '.##.', '...#', '.###', '#..#', '.###', '....', '....'],
  c: ['....', '....', '.###', '#...', '#...', '#...', '.###', '....', '....'],
  e: ['....', '....', '.##.', '#..#', '####', '#...', '.###', '....', '....'],
};

// the podspace app icon (an open box), traced from the real icon
const POD_LOGO = {
  '16x18': [
    '.......##.......',
    '.....##..##.....',
    '...##....####...',
    '.###.....##..##.',
    '.##....##....##.',
    '.##...##.....##.',
    '#.....#........#',
    '###...#......###',
    '####........####',
    '######....######',
    '################',
    '################',
    '################',
    '################',
    '.##############.',
    '...##########...',
    '.....######.....',
    '.......##.......',
  ],
  '10x11': [
    '....##....',
    '..##..##..',
    '##...##.##',
    '#...#....#',
    '##..#...##',
    '###....###',
    '##########',
    '##########',
    '##########',
    '..######..',
    '....##....',
  ],
  '12x14': [
    '.....##.....',
    '...##..##...',
    '.##...####..',
    '##...##..##.',
    '##..##....##',
    '#...#......#',
    '###.#....###',
    '#####..#####',
    '############',
    '############',
    '############',
    '.##########.',
    '...######...',
    '.....##.....',
  ],
};

// pixel kinds
const PK = { NONE: 0, BOARD: 1, TOP: 2, LEFT: 3, RIGHT: 4, EDGE: 5, TEXT: 6, RIM: 7, SEAM: 8 };
const POD_TW = 8 * 5 - 1, POD_TH = 9;

// layouts, from the logo over the wordmark down to a small logo next to plain text
const POD_VARIANTS = [
  { size: '16x18', stacked: true, cell: false },
  { size: '12x14', stacked: true, cell: false },
  { size: '12x14', stacked: false, cell: false },
  { size: '10x11', stacked: false, cell: false },
  { size: '16x18', stacked: true, cell: true },
  { size: '12x14', stacked: true, cell: true },
  { size: '12x14', stacked: false, cell: true },
  { size: '10x11', stacked: false, cell: true },
];

// content size of a layout (without the board); cell text is 'podspace' in the
// terminal font: 8 cells wide and one cell (2 pixels) high
function podContent(v) {
  const bmp = POD_LOGO[v.size], lw = bmp[0].length, lh = bmp.length;
  const tw = v.cell ? 8 : POD_TW, th = v.cell ? 2 : POD_TH, gap = v.cell ? 2 : 3;
  return v.stacked ? { w: Math.max(lw, tw), h: lh + 2 + th + (v.cell ? 1 : 0), lw, lh, tw, th, gap }
    : { w: lw + gap + tw, h: Math.max(lh, th), lw, lh, tw, th, gap };
}
const podFits = (v, pw, ph) => { const c = podContent(v); return pw >= c.w + 4 && ph >= c.h + 3; };

// the biggest layout that fits a board of pw x ph pixels
function podChoose(pw, ph) {
  let best = null, ba = 0;
  for (const v of POD_VARIANTS) if (podFits(v, pw, ph)) { const c = podContent(v), a = c.w * c.h; if (a > ba) { ba = a; best = v; } }
  return best;
}

// a board of pw x ph pixels with the logo and wordmark centred
function podLayout(v, pw, ph) {
  const bmp = POD_LOGO[v.size], c = podContent(v), lw = c.lw, lh = c.lh;
  if (ph % 2) ph--;
  const ox = Math.floor((pw - c.w) / 2), oy = Math.floor((ph - c.h) / 2);
  let lx0, ly0, tx0, ty0;
  if (v.stacked) { lx0 = ox + Math.floor((c.w - lw) / 2); ly0 = oy; tx0 = ox + Math.floor((c.w - c.tw) / 2); ty0 = oy + lh + 2; }
  else { lx0 = ox; ly0 = oy + Math.floor((c.h - lh) / 2); tx0 = ox + lw + c.gap; ty0 = oy + Math.floor((c.h - c.th) / 2); }
  if (v.cell && ty0 % 2) ty0 += v.stacked ? 1 : (ty0 + 1 < ph - 2 ? 1 : -1); // plain text sits on a cell row
  const word = 'podspace';
  const k = new Uint8Array(pw * ph), letter = new Int8Array(pw * ph).fill(-1);
  // board with rounded corners and a thin rim
  for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
    const cr = 2, ex = Math.max(0, cr - x, x - (pw - 1 - cr)), ey = Math.max(0, cr - y, y - (ph - 1 - cr));
    if (ex * ex + ey * ey > cr * cr + 0.5) continue;
    const rim = x === 0 || y === 0 || x === pw - 1 || y === ph - 1 || ex * ex + ey * ey > (cr - 1) * (cr - 1) + 0.8;
    k[y * pw + x] = rim ? PK.RIM : PK.BOARD;
  }
  // the box: the solid lower part (two side faces) sits below a V,
  // the open top shows the rim and the curved divider
  const on = (x, y) => x >= 0 && y >= 0 && x < lw && y < lh && bmp[y][x] === '#';
  const vTop = Math.round(lh * 0.34), vDrop = lh * 0.2, mid = (lw - 1) / 2;
  for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
    if (!on(x, y)) continue;
    const vy = vTop + vDrop * (1 - Math.abs(x - mid) / mid);
    const f = y >= vy - 0.5 ? (x <= mid ? PK.LEFT : PK.RIGHT) : PK.TOP;
    const j = (ly0 + y) * pw + lx0 + x;
    k[j] = f;
    if (!on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1)) letter[j] = 100 + f;
  }
  // wordmark: pixel letters, or plain text drawn by the sign itself
  if (!v.cell) [...word].forEach((ch, i) => {
    const gl = FONT_LC[ch];
    for (let r = 0; r < 9; r++) for (let cc = 0; cc < 4; cc++) if (gl[r][cc] === '#') {
      const j = (ty0 + r) * pw + tx0 + i * 5 + cc;
      k[j] = PK.TEXT; letter[j] = i;
    }
  });
  return { pw, ph, k, letter, word, cell: v.cell ? { x: tx0, row: ty0 / 2 } : null };
}

const POD_STYLES = {
  // dark panel, glowing sky-blue logo and letters
  dark: {
    board: hx('#030c16', 0), rim: hx('#2a7fb8', 70),
    top: hx('#a8e2ff', 80), left: hx('#5cc3f2', 70), right: hx('#3a9fdc', 60),
    edge: hx('#dff6ff', 150), text: hx('#8ad8ff', 165), cellText: hx('#c8eeff', 210), glowEdge: true,
  },
  // a lit sky-blue board with the navy box, like the app icon
  sky: {
    board: hx('#1b8fd6', 60), rim: hx('#9fdcff', 70),
    top: hx('#ffffff', 150), left: hx('#123c70', 20), right: hx('#0b2a55', 10),
    edge: hx('#ffffff', 150), text: hx('#0b2447', 0), cellText: hx('#04172e', 0), glowEdge: false,
  },
};

class PodspaceSign {
  constructor(W, x, y, lay, z, style = 'dark') {
    this.W = W; this.x = x; this.y = y; this.lay = lay; this.z = z;
    this.rows = lay.ph / 2;
    this.t0 = rnd(0, 30);
    this.col = POD_STYLES[style];
  }
  // power-on sequence every ~45 s: letters wake one by one with a flicker
  letterOn(li, t) {
    const tt = (t + this.t0) % 45;
    if (tt >= 1.6) return 1;
    const on = tt * 7 - li;
    if (on < 0) return 0;
    if (on < 1 && Math.sin(t * 90 + li) > 0) return 0.35;
    return 1;
  }
  pixel(x, y, t) {
    const L = this.lay, j = y * L.pw + x, kind = L.k[j];
    if (!kind) return null;
    const c = this.col;
    let col;
    switch (kind) {
      case PK.BOARD: case PK.SEAM: col = c.board; break;
      case PK.RIM: col = c.rim; break;
      case PK.TOP: col = c.top; break;
      case PK.LEFT: col = c.left; break;
      case PK.RIGHT: col = c.right; break;
      case PK.EDGE: col = c.edge; break;
      case PK.TEXT: col = c.text; break;
    }
    if (c.glowEdge && L.letter[j] >= 100) col = withE(col, cE(col) + 50); // outline: brighter glow only
    const tt = (t + this.t0) % 45;
    if (kind === PK.TEXT) {
      const k = this.letterOn(L.letter[j], t);
      if (k === 0) return c.board;
      if (k < 1) return mixC(c.board, col, k);
    }
    if ((kind === PK.TOP || kind === PK.LEFT || kind === PK.RIGHT || kind === PK.EDGE) && tt < 0.5) {
      if (Math.sin(t * 70) > 0.2) return mixC(c.board, col, 0.45);
    }
    if (kind === PK.BOARD || kind === PK.SEAM) return this.breathe(col, t);
    // a soft shine that sweeps across the sign every 8 s
    const sw = ((t + this.t0) % 8) / 1.6;
    if (sw < 1 && kind !== PK.RIM) {
      const u = (x + y * 0.9) / (L.pw + L.ph * 0.9);
      const d = Math.abs(u - (sw * 1.3 - 0.15));
      if (d < 0.05) col = mixC(col, hx('#ffffff', 200), (1 - d / 0.05) * 0.6);
    }
    if (kind !== PK.EDGE && kind !== PK.RIM) col = this.breathe(col, t);
    return col;
  }
  breathe(col, t) {
    if (!cE(col)) return col;
    return scaleC(col, 0.93 + 0.07 * Math.sin((t + this.t0) * 1.4));
  }
  draw(g, t) {
    const L = this.lay, z = this.z;
    for (let r = 0; r < this.rows; r++) for (let x = 0; x < L.pw; x++) {
      const a = this.pixel(x, r * 2, t), b = this.pixel(x, r * 2 + 1, t);
      if (a === null && b === null) continue;
      const X = this.x + x, Y = this.y + r;
      if (a === null) g.putZ(X, Y, G('▄'), b, undefined, z);
      else if (b === null) g.putZ(X, Y, G('▀'), a, undefined, z);
      else if (a === b) g.putZ(X, Y, G_SPACE, a, a, z);
      else g.putZ(X, Y, G('▀'), a, b, z);
    }
    if (L.cell) {
      const bg = this.breathe(this.col.board, t);
      [...L.word].forEach((ch, i) => {
        const k = this.letterOn(i, t);
        const tc = this.col.cellText, fg = k === 1 ? tc : mixC(this.col.board, tc, k);
        g.putZ(this.x + L.cell.x + i, this.y + L.cell.row, G(ch), fg, bg, z);
      });
    }
  }
}

// podspace takes one of the billboard spots the buildings already have
// (W.adSlots). Only when the street in view has none does it put up a new
// board where a billboard could be: across one floor of a shop building or on
// a roof frame.
function genPodspace(W) {
  const L = W.L, g = W.sg, T = W.T;
  const inView = (s) => s.x >= 1 && s.x + s.w <= L.W - 1 && s.y >= 1;
  // the part of a spot not covered by the building's vertical sign
  const usable = (s) => {
    let x = s.x, w = s.w;
    const vs = s.b && s.b.vs;
    if (vs && s.kind !== 'roof' && vs.x1 > x && vs.x0 < x + w) {
      if (vs.x0 + vs.x1 < 2 * x + w) { const nx = vs.x1 + 1; w -= nx - x; x = nx; } else w = vs.x0 - 1 - x;
    }
    return { x, w };
  };
  const cands = [];
  for (const s of W.adSlots) {
    if (!inView(s)) continue;
    const u = usable(s);
    const v = podChoose(u.w, s.h * 2);
    if (v) cands.push([s.kind === 'led' ? 0.7 : 1, { s, u, v }]);
  }
  let c = cands.length ? wpick(cands) : null;
  if (!c) {
    // a new billboard across one floor of a building in view
    const fl = [];
    for (const b of W.buildings) {
      if (b.x0 + 2 < 1 || b.x1 - 2 > L.W - 1) continue;
      for (let f = 1; f < b.floors; f++) {
        if (b.uses[f] === 'skip' || b.uses[f] === 'led' || b.uses[f + 1] === 'skip') continue;
        const s = { kind: 'wall', b, x: b.x0 + 2, y: L.gTop - (f + 1) * b.fh + 1, w: b.w - 4, h: b.fh - 1, made: true };
        const u = usable(s), v = podChoose(u.w, s.h * 2);
        if (v) fl.push([b.kind === 'mansion' ? 0.05 : 1, { s, u, v }]);
      }
    }
    if (fl.length) c = wpick(fl);
  }
  if (!c) return;
  const { s, u, v } = c;
  const style = R() < (T.time === 'day' ? 0.7 : 0.4) ? 'sky' : 'dark';
  const x = u.x, y = s.y, w = u.w, rows = s.h;
  // take down whatever was in the spot: the old board, an LED screen, windows
  W.decor = W.decor.filter((d) => !(typeof d.x === 'number' && typeof d.y === 'number' && d.x >= s.x && d.x < s.x + s.w && d.y >= s.y && d.y < s.y + s.h));
  W.litWindows = W.litWindows.filter((wd) => !(wd.x + wd.w > s.x && wd.x < s.x + s.w && wd.y + wd.h > s.y && wd.y < s.y + s.h));
  const vs = s.b && s.b.vs, panel = hx('#0b0e14'), frame = hx('#2a2a30');
  for (let j = s.y; j < s.y + s.h; j++) for (let i = s.x; i < s.x + s.w; i++) {
    if (!g.inb(i, j) || (vs && s.kind !== 'roof' && i >= vs.x0 && i < vs.x1)) continue;
    const ch = j === s.y ? '▀' : j === s.y + s.h - 1 ? '▄' : ' ';
    g.put(i, j, G(ch), frame, panel); g.z[j * g.w + i] = Z_BLD;
  }
  W.decor.push(new PodspaceSign(W, x, y, podLayout(v, w, rows * 2), Z_BLD, style));
  W.podspace = { x, y, w, h: rows, kind: s.kind + (s.made ? '+' : ''), style, size: v.size + (v.stacked ? 's' : 'h') + (v.cell ? 'c' : '') };
}

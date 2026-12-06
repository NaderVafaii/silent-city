// ============================================================================
//  podspace.js — one big sky-blue "podspace" sign with a glowing cube logo,
//  placed somewhere new on every street (usually on a rooftop)
// ============================================================================

// 5x9 lowercase pixel font (x-height 5, ascenders and descenders 2)
const FONT_LC = {
  p: ['.....', '.....', '####.', '#...#', '#...#', '#...#', '####.', '#....', '#....'],
  o: ['.....', '.....', '.###.', '#...#', '#...#', '#...#', '.###.', '.....', '.....'],
  d: ['....#', '....#', '.####', '#...#', '#...#', '#...#', '.####', '.....', '.....'],
  s: ['.....', '.....', '.####', '#....', '.###.', '....#', '####.', '.....', '.....'],
  a: ['.....', '.....', '.###.', '....#', '.####', '#...#', '.####', '.....', '.....'],
  c: ['.....', '.....', '.####', '#....', '#....', '#....', '.####', '.....', '.....'],
  e: ['.....', '.....', '.###.', '#...#', '#####', '#....', '.####', '.....', '.....'],
};

// the podspace app icon (an open box), traced at three sizes
const POD_LOGO = {
  '26x30': [
    '...........####...........',
    '..........###..##.........',
    '........###....###........',
    '......###......#####......',
    '.....###.......######.....',
    '...###.........###...##...',
    '..###.........###....####.',
    '.####.......###......####.',
    '.####......##........####.',
    '...##.....##.........##...',
    '#.........#..............#',
    '###......##............###',
    '#####....##...........####',
    '######....#.........######',
    '########..........########',
    '##########.......#########',
    '###########....###########',
    '##########################',
    '##########################',
    '##########################',
    '##########################',
    '##########################',
    '.#########################',
    '.########################.',
    '...####################...',
    '.....################.....',
    '......##############......',
    '........##########........',
    '..........######..........',
    '...........####...........',
  ],
  '22x26': [
    '.........####.........',
    '........##...#........',
    '......###....###......',
    '.....##......#####....',
    '...##........###..#...',
    '.###........##....###.',
    '.###......###.....###.',
    '.###.....##.......###.',
    '...#....##........#...',
    '##......#............#',
    '###.....#..........###',
    '#####...#........#####',
    '#######.........######',
    '########......########',
    '##########..##########',
    '######################',
    '######################',
    '######################',
    '######################',
    '.#####################',
    '.####################.',
    '...################...',
    '.....############.....',
    '......##########......',
    '........######........',
    '..........###.........',
  ],
  '18x21': [
    '........##........',
    '......##...#......',
    '....##.....###....',
    '...##......##..#..',
    '.###......##...##.',
    '.##.....##.....##.',
    '..#....#.......#..',
    '#......#.........#',
    '###....#.......###',
    '####...#......####',
    '######......######',
    '########..########',
    '##################',
    '##################',
    '##################',
    '##################',
    '.################.',
    '...############...',
    '....##########....',
    '......######......',
    '........##........',
  ],
};

// pixel kinds
const PK = { NONE: 0, BOARD: 1, TOP: 2, LEFT: 3, RIGHT: 4, EDGE: 5, TEXT: 6, RIM: 7, SEAM: 8 };

function podLayout(stacked, size) {
  const bmp = POD_LOGO[size], lw = bmp[0].length, lh = bmp.length;
  const word = 'podspace', tw = word.length * 6 - 1, th = 9;
  let pw, ph, lx0, ly0, tx0, ty0;
  if (stacked) {
    pw = Math.max(lw, tw) + 8; ph = lh + th + 10;
    lx0 = Math.floor((pw - lw) / 2); ly0 = 3;
    tx0 = Math.floor((pw - tw) / 2); ty0 = ly0 + lh + 3;
  } else {
    pw = 4 + lw + 5 + tw + 5; ph = Math.max(lh, th) + 6;
    lx0 = 4; ly0 = Math.floor((ph - lh) / 2);
    tx0 = lx0 + lw + 5; ty0 = Math.floor((ph - th) / 2) - 1;
  }
  if (ph % 2) ph++;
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
  // wordmark
  [...word].forEach((ch, i) => {
    const gl = FONT_LC[ch];
    for (let r = 0; r < 9; r++) for (let c = 0; c < 5; c++) if (gl[r][c] === '#') {
      const x = tx0 + i * 6 + c, y = ty0 + r, j = y * pw + x;
      k[j] = PK.TEXT; letter[j] = i;
    }
  });
  return { pw, ph, k, letter, word };
}

class PodspaceSign {
  constructor(W, x, y, lay, z) {
    this.W = W; this.x = x; this.y = y; this.lay = lay; this.z = z;
    this.rows = lay.ph / 2;
    this.t0 = rnd(0, 30);
    this.col = {
      board: hx('#030c16', 0), rim: hx('#2a7fb8', 70),
      top: hx('#a8e2ff', 80), left: hx('#5cc3f2', 70), right: hx('#3a9fdc', 60),
      edge: hx('#dff6ff', 150), text: hx('#8ad8ff', 165),
    };
  }
  pixel(x, y, t) {
    const L = this.lay, j = y * L.pw + x, kind = L.k[j];
    if (!kind) return null;
    const c = this.col;
    let col;
    switch (kind) {
      case PK.BOARD: case PK.SEAM: return c.board;
      case PK.RIM: col = c.rim; break;
      case PK.TOP: col = c.top; break;
      case PK.LEFT: col = c.left; break;
      case PK.RIGHT: col = c.right; break;
      case PK.EDGE: col = c.edge; break;
      case PK.TEXT: col = c.text; break;
    }
    if (L.letter[j] >= 100) col = withE(col, cE(col) + 50); // outline: brighter glow only
    // power-on sequence every ~45 s: letters wake one by one with a flicker
    const tt = (t + this.t0) % 45;
    if (kind === PK.TEXT && tt < 1.6) {
      const li = L.letter[j], on = tt * 7 - li;
      if (on < 0) return c.board;
      if (on < 1 && Math.sin(t * 90 + li) > 0) return scaleC(col, 0.35, 40);
    }
    if ((kind === PK.TOP || kind === PK.LEFT || kind === PK.RIGHT || kind === PK.EDGE) && tt < 0.5) {
      if (Math.sin(t * 70) > 0.2) return scaleC(col, 0.45, 60);
    }
    // a soft shine that sweeps across the sign every 8 s
    const sw = ((t + this.t0) % 8) / 1.6;
    if (sw < 1 && kind !== PK.RIM) {
      const u = (x + y * 0.9) / (L.pw + L.ph * 0.9);
      const d = Math.abs(u - (sw * 1.3 - 0.15));
      if (d < 0.05) col = mixC(col, hx('#ffffff', 200), (1 - d / 0.05) * 0.6);
    }
    // gentle breathing
    if (kind !== PK.EDGE && kind !== PK.RIM) {
      const k = 0.93 + 0.07 * Math.sin((t + this.t0) * 1.4);
      col = scaleC(col, k);
    }
    return col;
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
  }
}

function genPodspace(W) {
  const L = W.L, g = W.sg;
  const visible = (b, w) => { const c = b.x0 + b.w / 2; return c - w / 2 > 2 && c + w / 2 < L.W - 2; };
  const layouts = [podLayout(false, '22x26'), podLayout(true, '26x30'), podLayout(true, '22x26'), podLayout(false, '18x21'), podLayout(true, '18x21')];
  const fitsRoof = (b, lay) => b.top - 4 - lay.ph / 2 >= 1 && visible(b, lay.pw) && lay.pw <= b.w + 18;
  // nothing taller may stand in front of the sign
  const clear = (x, y, w, h) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (g.inb(i, j) && g.z[j * g.w + i] > Z_BLD - 1) return false;
    return true;
  };
  const place = (b, lay) => ({ x: Math.round(b.x0 + b.w / 2 - lay.pw / 2), y: b.top - 4 - lay.ph / 2 });
  // 1) a rooftop: prefer buildings with nothing on the roof yet
  const opts = [];
  for (const b of W.buildings) for (const lay of layouts) {
    if (!fitsRoof(b, lay)) continue;
    const pl = place(b, lay);
    if (!clear(pl.x, pl.y, lay.pw, lay.ph / 2 + 4)) continue;
    let score = rnd(0, 1) + (b.roofSign === 'none' ? 1 : 0) - Math.max(0, lay.pw - b.w) * 0.04 + [0.6, 0.5, 0.3, 0.1, 0][layouts.indexOf(lay)];
    opts.push([score, b, lay]);
  }
  if (opts.length) {
    opts.sort((p, q) => q[0] - p[0]);
    const [, b, lay] = opts[0];
    const rows = lay.ph / 2;
    const { x, y } = place(b, lay);
    // the steel frame it stands on
    const steel = scaleC(hx('#5a6470'), 0.35 + W.T.dark * 0.25, 0), dk = scaleC(steel, 0.6, 0);
    const put = (xx, yy, ch, f) => { if (!g.inb(xx, yy)) return; const i = yy * g.w + xx; if (g.z[i] > Z_BLD - 1) return; g.ch[i] = G(ch); g.fg[i] = f; g.z[i] = Z_BLD - 1; };
    const x0 = Math.max(x + 2, b.x0), x1 = Math.min(x + lay.pw - 3, b.x1 - 1);
    for (let xx = x0; xx <= x1; xx += 5) for (let yy = y + rows; yy < b.top; yy++) put(xx, yy, (yy - y) % 2 ? '╂' : '┃', steel);
    for (let xx = x0; xx <= x1; xx++) { put(xx, y + rows, '━', dk); if ((xx - x0) % 5 && b.top - y - rows > 2) put(xx, y + rows + 2, (xx + y) % 2 ? '╱' : '╲', dk); }
    // drop whatever neon sign was already standing on that roof
    if (b.roofSign === 'neon') W.decor = W.decor.filter((d) => !(d instanceof NeonText && d.y < b.top && d.x >= b.x0 - 4 && d.x < b.x1));
    W.decor.push(new PodspaceSign(W, x, y, lay, Z_BLD - 1));
    W.podspace = { x, y, w: lay.pw, h: rows };
    return;
  }
  // 2) no room above any roof: hang it on the face of a tall building
  const tall = W.buildings.filter((b) => b.floors >= 3 && visible(b, Math.min(b.w, 60)));
  if (!tall.length) return;
  const b = tall.reduce((m, o) => (o.w > m.w ? o : m));
  const lay = layouts.find((l) => l.pw <= b.w + 4) || layouts[2];
  const rows = lay.ph / 2;
  const x = Math.round(b.x0 + b.w / 2 - lay.pw / 2), y = Math.max(b.top + 2, 1);
  if (y + rows > L.gTop - 10) return;
  W.decor.push(new PodspaceSign(W, x, y, lay, Z_BLD));
  W.podspace = { x, y, w: lay.pw, h: rows };
}

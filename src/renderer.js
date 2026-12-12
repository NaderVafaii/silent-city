// ============================================================================
//  renderer.js — character grid, glyph atlas and the WebGL renderer (+bloom)
// ============================================================================

// ---------- glyph registry --------------------------------------------------------
// Every character gets a stable id. Wide (CJK) characters take two atlas slots,
// left half and right half, so the grid can treat them as two cells.
const ATLAS_COLS = 64;
const Glyphs = {
  list: [{ ch: ' ', half: 0 }],
  map: new Map([[' ', 0]]),
  version: 1,
};
function G(ch) {
  let id = Glyphs.map.get(ch);
  if (id !== undefined) return id;
  const L = Glyphs.list;
  if (isWide(ch)) {
    if (L.length % ATLAS_COLS === ATLAS_COLS - 1) L.push({ ch: ' ', half: 0 });
    id = L.length;
    L.push({ ch, half: 1 }, { ch, half: 2 });
  } else {
    id = L.length;
    L.push({ ch, half: 0 });
  }
  Glyphs.map.set(ch, id);
  Glyphs.version++;
  return id;
}
// braille block 0x2800..0x28FF registered contiguously so id = BRAILLE + bits
const BRAILLE = (function () {
  while (Glyphs.list.length % ATLAS_COLS !== 0) Glyphs.list.push({ ch: ' ', half: 0 });
  const base = Glyphs.list.length;
  for (let i = 0; i < 256; i++) {
    const ch = String.fromCharCode(0x2800 + i);
    Glyphs.map.set(ch, base + i);
    Glyphs.list.push({ ch, half: 0 });
  }
  return base;
})();
const G_SPACE = 0;

// ---------- the grid ----------------------------------------------------------------
class Grid {
  constructor(w, h) {
    this.w = w; this.h = h;
    const n = w * h;
    this.ch = new Uint16Array(n);
    this.fg = new Uint32Array(n);
    this.bg = new Uint32Array(n);
    this.z = new Uint8Array(n); // depth of static layer: 0 sky .. 255 foreground
  }
  copyFrom(o) { this.ch.set(o.ch); this.fg.set(o.fg); this.bg.set(o.bg); this.z.set(o.z); }
  inb(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  // put a glyph id. fg / bg may be undefined (= keep)
  put(x, y, g, fg, bg) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    this.ch[i] = g;
    if (fg !== undefined) this.fg[i] = fg;
    if (bg !== undefined) this.bg[i] = bg;
  }
  // put only where the existing depth is below z
  putZ(x, y, g, fg, bg, z) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    if (this.z[i] > z) return;
    this.ch[i] = g;
    if (fg !== undefined) this.fg[i] = fg;
    if (bg !== undefined) this.bg[i] = bg;
  }
  setBg(x, y, bg) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; this.bg[y * this.w + x] = bg; }
  getBg(x, y) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0; return this.bg[y * this.w + x]; }
  // write a string; handles wide characters. returns x after the text
  text(x, y, s, fg, bg) {
    x |= 0;
    for (const c of s) {
      if (c === ' ' && bg === undefined) { x++; continue; }
      const g = G(c);
      if (Glyphs.list[g].half === 1) {
        this.put(x, y, g, fg, bg); this.put(x + 1, y, g + 1, fg, bg); x += 2;
      } else { this.put(x, y, g, fg, bg); x++; }
    }
    return x;
  }
  textZ(x, y, s, fg, bg, z) {
    x |= 0;
    for (const c of s) {
      if (c === ' ' && bg === undefined) { x++; continue; }
      const g = G(c);
      if (Glyphs.list[g].half === 1) { this.putZ(x, y, g, fg, bg, z); this.putZ(x + 1, y, g + 1, fg, bg, z); x += 2; }
      else { this.putZ(x, y, g, fg, bg, z); x++; }
    }
    return x;
  }
  fill(x, y, w, h, ch, fg, bg, z) {
    const g = typeof ch === 'number' ? ch : G(ch);
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      if (z !== undefined) { this.putZ(i, j, g, fg, bg, z); if (this.inb(i, j)) { const k = j * this.w + i; if (this.z[k] <= z) this.z[k] = z; } }
      else this.put(i, j, g, fg, bg);
    }
  }
  setZ(x, y, w, h, z) {
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++)
      for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) this.z[j * this.w + i] = z;
  }
  // tint background: blend existing bg toward colour c by t (keeps text)
  tintBg(x, y, c, t, e) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    this.bg[i] = mixC(this.bg[i], c, t, e);
  }
  // additive light on bg and fg
  light(x, y, c, k) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    this.bg[i] = addC(this.bg[i], c, k);
    this.fg[i] = addC(this.fg[i], c, k * 0.6);
  }
  // soft additive light that also glows a little (bloom smooths cell edges)
  glow(x, y, c, k, e) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x, b = this.bg[i];
    const ne = Math.max(cE(b), Math.min(255, e | 0));
    this.bg[i] = withE(addC(b, c, k), ne);
    this.fg[i] = addC(this.fg[i], c, k * 0.9);
  }
}

// ---------- glyph atlas -------------------------------------------------------------
const MONO_FONT = '"JetBrains Mono","DejaVu Sans Mono","SF Mono",Menlo,Consolas,"Liberation Mono",monospace';
const JP_FONT = '"Noto Sans JP","Hiragino Kaku Gothic ProN","Hiragino Sans","Yu Gothic","Meiryo","MS Gothic","IPAGothic","Noto Sans CJK JP",sans-serif';

class Atlas {
  constructor() { this.canvas = document.createElement('canvas'); this.ctx = this.canvas.getContext('2d'); this.drawn = 0; this.cw = 0; this.chh = 0; this.rows = 0; }
  setCell(cw, ch) {
    this.cw = cw; this.chh = ch; this.drawn = 0; this.rows = 0;
    this.ensure(Glyphs.list.length);
  }
  ensure(n) {
    const rows = Math.max(16, Math.ceil(n / ATLAS_COLS) + 8);
    if (rows > this.rows || this.canvas.width !== ATLAS_COLS * this.cw) {
      const old = this.drawn ? this.canvas : null;
      const nc = document.createElement('canvas');
      nc.width = ATLAS_COLS * this.cw; nc.height = Math.max(rows, this.rows) * this.chh;
      const nctx = nc.getContext('2d');
      if (old && old.width === nc.width) nctx.drawImage(old, 0, 0); else this.drawn = 0;
      this.canvas = nc; this.ctx = nctx; this.rows = Math.max(rows, this.rows);
      return true;
    }
    return false;
  }
  // draws glyphs that are not drawn yet; returns true if texture must be re-uploaded
  update() {
    const L = Glyphs.list;
    if (this.drawn >= L.length) return false;
    this.ensure(L.length);
    const ctx = this.ctx, w = this.cw, h = this.chh;
    for (let i = this.drawn; i < L.length; i++) {
      const gl = L[i];
      const x = (i % ATLAS_COLS) * w, y = Math.floor(i / ATLAS_COLS) * h;
      if (gl.half === 2) continue; // drawn together with half 1
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, gl.half === 1 ? w * 2 : w, h);
      ctx.clip();
      ctx.fillStyle = '#fff';
      drawGlyph(ctx, gl.ch, x, y, w, h, gl.half === 1);
      ctx.restore();
    }
    this.drawn = L.length;
    return true;
  }
}

// procedural glyphs give seamless blocks / lines / braille
function drawGlyph(ctx, ch, x, y, w, h, wide) {
  const code = ch.charCodeAt(0);
  const R_ = (a, b, c, d) => ctx.fillRect(x + a, y + b, c, d);
  const hw = w / 2, hh = h / 2;
  // braille
  if (code >= 0x2800 && code <= 0x28ff) {
    const bits = code - 0x2800;
    const pos = [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [0, 3], [1, 3]];
    const ds = Math.max(1, Math.round(Math.min(w / 2, h / 4) * 0.62));
    for (let b = 0; b < 8; b++) if (bits & (1 << b)) {
      const cx = x + (pos[b][0] + 0.5) * w / 2, cy = y + (pos[b][1] + 0.5) * h / 4;
      ctx.fillRect(Math.round(cx - ds / 2), Math.round(cy - ds / 2), ds, ds);
    }
    return;
  }
  // block elements
  const blocks = {
    '█': () => R_(0, 0, w, h), '▀': () => R_(0, 0, w, Math.round(hh)), '▄': () => R_(0, Math.round(hh), w, h - Math.round(hh)),
    '▌': () => R_(0, 0, Math.round(hw), h), '▐': () => R_(Math.round(hw), 0, w - Math.round(hw), h),
    '▔': () => R_(0, 0, w, Math.max(1, Math.round(h / 8))), '▏': () => R_(0, 0, Math.max(1, Math.round(w / 8)), h),
    '▕': () => R_(w - Math.max(1, Math.round(w / 8)), 0, Math.max(1, Math.round(w / 8)), h),
    '▖': () => R_(0, Math.round(hh), Math.round(hw), h - Math.round(hh)), '▗': () => R_(Math.round(hw), Math.round(hh), w - Math.round(hw), h - Math.round(hh)),
    '▘': () => R_(0, 0, Math.round(hw), Math.round(hh)), '▝': () => R_(Math.round(hw), 0, w - Math.round(hw), Math.round(hh)),
    '▚': () => { blocks['▘'](); blocks['▗'](); }, '▞': () => { blocks['▝'](); blocks['▖'](); },
    '▙': () => { blocks['▌'](); blocks['▗'](); }, '▛': () => { blocks['▀'](); blocks['▖'](); },
    '▜': () => { blocks['▀'](); blocks['▗'](); }, '▟': () => { blocks['▄'](); blocks['▝'](); },
  };
  if (blocks[ch]) { blocks[ch](); return; }
  if (code >= 0x2581 && code <= 0x2587) { const k = code - 0x2580; const hh2 = Math.round(h * k / 8); R_(0, h - hh2, w, hh2); return; }
  if (code >= 0x2589 && code <= 0x258f) { const k = 0x2590 - code; R_(0, 0, Math.round(w * k / 8), h); return; }
  if (ch === '░' || ch === '▒' || ch === '▓') {
    ctx.globalAlpha = ch === '░' ? 0.22 : ch === '▒' ? 0.45 : 0.72; R_(0, 0, w, h); ctx.globalAlpha = 1; return;
  }
  // box drawing
  const t = Math.max(1, Math.round(w * 0.14)), T = Math.max(2, Math.round(w * 0.3));
  const cx = Math.round(hw - t / 2), cy = Math.round(hh - t / 2);
  const L = (th) => R_(0, Math.round(hh - th / 2), Math.round(hw + th / 2), th);
  const Rr = (th) => R_(Math.round(hw - th / 2), Math.round(hh - th / 2), w - Math.round(hw - th / 2), th);
  const U = (th) => R_(Math.round(hw - th / 2), 0, th, Math.round(hh + th / 2));
  const D = (th) => R_(Math.round(hw - th / 2), Math.round(hh - th / 2), th, h - Math.round(hh - th / 2));
  const box = {
    '─': 'LR', '│': 'UD', '┌': 'RD', '┐': 'LD', '└': 'UR', '┘': 'UL', '├': 'UDR', '┤': 'UDL', '┬': 'LRD', '┴': 'LRU', '┼': 'LRUD',
  };
  const heavy = { '━': 'LR', '┃': 'UD', '┏': 'RD', '┓': 'LD', '┗': 'UR', '┛': 'UL', '┣': 'UDR', '┫': 'UDL', '┳': 'LRD', '┻': 'LRU', '╋': 'LRUD' };
  const segs = box[ch] || heavy[ch];
  if (segs) {
    const th = heavy[ch] ? T : t;
    for (const s of segs) ({ L, R: Rr, U, D })[s](th);
    return;
  }
  const dbl = { '═': 'LR', '║': 'UD', '╔': 'RD', '╗': 'LD', '╚': 'UR', '╝': 'UL', '╠': 'UDR', '╣': 'UDL', '╦': 'LRD', '╩': 'LRU', '╬': 'LRUD' };
  if (dbl[ch]) {
    const s = dbl[ch], g = Math.max(2, Math.round(w * 0.3));
    const hy1 = Math.round(hh - g / 2 - t / 2), hy2 = Math.round(hh + g / 2 - t / 2);
    const vx1 = Math.round(hw - g / 2 - t / 2), vx2 = Math.round(hw + g / 2 - t / 2);
    if (s === 'LR') { R_(0, hy1, w, t); R_(0, hy2, w, t); return; }
    if (s === 'UD') { R_(vx1, 0, t, h); R_(vx2, 0, t, h); return; }
    // corners (approximate, good enough at small sizes)
    const hasL = s.includes('L'), hasR = s.includes('R'), hasU = s.includes('U'), hasD = s.includes('D');
    if (hasL) { R_(0, hy1, hasD ? vx2 + t : vx1 + t, t); R_(0, hy2, hasU ? vx2 + t : vx1 + t, t); }
    if (hasR) { R_(hasD ? vx1 : vx2, hy1, w, t); R_(hasU ? vx1 : vx2, hy2, w, t); }
    if (hasU) { R_(vx1, 0, t, hasR ? hy2 + t : hy1 + t); R_(vx2, 0, t, hasL ? hy2 + t : hy1 + t); }
    if (hasD) { R_(vx1, hasR ? hy1 : hy2, t, h); R_(vx2, hasL ? hy1 : hy2, t, h); }
    return;
  }
  const round = { '╭': [1, 1], '╮': [-1, 1], '╯': [-1, -1], '╰': [1, -1] };
  if (round[ch]) {
    const [sx, sy] = round[ch];
    ctx.save();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = t;
    ctx.beginPath();
    const ox = x + hw, oy = y + hh;
    const r = Math.min(hw, hh);
    ctx.moveTo(sx > 0 ? x + w : x, oy);
    ctx.arcTo(ox, oy, ox, sy > 0 ? y + h : y, r);
    ctx.lineTo(ox, sy > 0 ? y + h : y);
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (ch === '╱' || ch === '╲' || ch === '╳') {
    ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineWidth = t; ctx.beginPath();
    if (ch !== '╲') { ctx.moveTo(x, y + h); ctx.lineTo(x + w, y); }
    if (ch !== '╱') { ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); }
    ctx.stroke(); ctx.restore(); return;
  }
  // text glyphs
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (wide) {
    const fs = Math.round(Math.min(h * 0.98, w * 2 * 0.98));
    ctx.font = `${h < 16 ? 'bold ' : ''}${fs}px ${JP_FONT}`;
    ctx.fillText(ch, x + w, y + h * 0.54);
  } else {
    const fs = Math.min(h * 0.92, w / 0.6);
    const bold = h < 22 ? '600 ' : '';
    ctx.font = `${bold}${fs.toFixed(1)}px ${MONO_FONT}, ${JP_FONT}`;
    ctx.fillText(ch, x + hw, y + h * 0.54);
  }
}

// ---------- WebGL renderer ------------------------------------------------------
const VS = `attribute vec2 aPos; varying vec2 vUv; void main(){ vUv = aPos*0.5+0.5; gl_Position = vec4(aPos,0.0,1.0); }`;
const FS_SCENE = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uAtlas, uGlyph, uFg, uBg, uGlow, uGlow2;
uniform vec2 uGrid, uCell, uAtlasPx, uView, uOff;
uniform float uMode, uGlowK, uTime, uEmK;
uniform vec4 uGrade;
// daylight grade: dim colours get brighter and pick up some sky light,
// glowing ones keep their colour
vec3 grade(vec4 c){ return mix(c.rgb*uGrade.x + uGrade.yzw, c.rgb, smoothstep(0.06, 0.3, c.a)); }
void cellSample(vec2 px, out vec3 col, out vec3 em){
  vec2 cell = floor(px / uCell);
  vec2 local = px - cell*uCell;
  vec2 tc = (cell + 0.5) / uGrid;
  vec4 g = texture2D(uGlyph, tc);
  float idx = floor(g.r*255.0+0.5) + floor(g.a*255.0+0.5)*256.0;
  vec2 slot = vec2(mod(idx, ${ATLAS_COLS}.0), floor(idx / ${ATLAS_COLS}.0));
  float a = texture2D(uAtlas, (slot*uCell + local) / uAtlasPx).a;
  vec4 fg = texture2D(uFg, tc);
  vec4 bg = texture2D(uBg, tc);
  col = min(mix(grade(bg), grade(fg), a), vec3(1.0));
  em = (bg.rgb*bg.a + fg.rgb*(fg.a*a))*uEmK;
}
void main(){
  vec2 px = vec2(vUv.x*uView.x, (1.0-vUv.y)*uView.y) + uOff;
  vec3 col, em;
  if (uMode > 0.5) {
    vec3 c2, e2, acc = vec3(0.0);
    cellSample(px + vec2(-0.5,-0.5), c2, e2); acc += e2;
    cellSample(px + vec2( 0.5,-0.5), c2, e2); acc += e2;
    cellSample(px + vec2(-0.5, 0.5), c2, e2); acc += e2;
    cellSample(px + vec2( 0.5, 0.5), c2, e2); acc += e2;
    gl_FragColor = vec4(acc*0.25, 1.0);
    return;
  }
  cellSample(px, col, em);
  vec3 glow = texture2D(uGlow, vUv).rgb;
  vec3 glow2 = texture2D(uGlow2, vUv).rgb;
  col += glow*uGlowK + glow2*uGlowK*0.6;
  // vignette
  vec2 d = vUv - 0.5;
  col *= 1.0 - dot(d*vec2(0.9,1.2), d*vec2(0.9,1.2))*0.55;
  // tone map softly
  col = col / (1.0 + max(col - 0.85, 0.0));
  gl_FragColor = vec4(col, 1.0);
}`;
const FS_BLUR = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uTex; uniform vec2 uDir; uniform float uGain;
void main(){
  vec3 c = texture2D(uTex, vUv).rgb * 0.227;
  c += (texture2D(uTex, vUv + uDir*1.385).rgb + texture2D(uTex, vUv - uDir*1.385).rgb) * 0.316;
  c += (texture2D(uTex, vUv + uDir*3.231).rgb + texture2D(uTex, vUv - uDir*3.231).rgb) * 0.070;
  gl_FragColor = vec4(c*uGain, 1.0);
}`;

class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const opts = { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'high-performance' };
    const gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
    if (!gl) throw new Error('WebGL not available');
    this.gl = gl;
    this.atlas = new Atlas();
    this.pScene = this.program(VS, FS_SCENE);
    this.pBlur = this.program(VS, FS_BLUR);
    this.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    this.tAtlas = this.tex(); this.tGlyph = this.tex(); this.tFg = this.tex(); this.tBg = this.tex();
    this.fbos = [];
    this.glowK = 1.0; this.grade = [1, 0, 0, 0]; this.emK = 1; this.lite = false;
  }
  program(vs, fs) {
    const gl = this.gl;
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name] = gl.getUniformLocation(p, info.name); }
    return { p, u };
  }
  tex(linear) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, linear ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, linear ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  fbo(w, h) {
    const gl = this.gl, t = this.tex(true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { f, t, w, h };
  }
  // cols/rows of the grid, cell size and canvas size in device pixels
  setup(cols, rows, cw, ch, vw, vh) {
    const gl = this.gl;
    this.cols = cols; this.rows = rows; this.cw = cw; this.ch = ch; this.vw = vw; this.vh = vh;
    this.canvas.width = vw; this.canvas.height = vh;
    this.atlas.setCell(cw, ch);
    this.atlasDirty = true;
    for (const t of [this.tGlyph]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE_ALPHA, cols, rows, 0, gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, null); }
    for (const t of [this.tFg, this.tBg]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); }
    for (const f of this.fbos) { gl.deleteFramebuffer(f.f); gl.deleteTexture(f.t); }
    const hw = Math.max(1, Math.ceil(vw / 2)), hh = Math.max(1, Math.ceil(vh / 2));
    const qw = Math.max(1, Math.ceil(vw / 4)), qh = Math.max(1, Math.ceil(vh / 4));
    const ew = Math.max(1, Math.ceil(vw / 10)), eh = Math.max(1, Math.ceil(vh / 10));
    this.fE = this.fbo(hw, hh); this.fA = this.fbo(qw, qh); this.fB = this.fbo(qw, qh);
    this.fC = this.fbo(ew, eh); this.fD = this.fbo(ew, eh);
    this.fbos = [this.fE, this.fA, this.fB, this.fC, this.fD];
    // grid is bottom-anchored: the last row ends at the bottom edge
    this.offY = rows * ch - vh;
    this.offX = Math.floor((cols * cw - vw) / 2);
  }
  blur(src, dst, dx, dy, gain) {
    const gl = this.gl, P = this.pBlur;
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f);
    gl.viewport(0, 0, dst.w, dst.h);
    gl.useProgram(P.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.t);
    gl.uniform1i(P.u.uTex, 0);
    gl.uniform2f(P.u.uDir, dx / src.w, dy / src.h);
    gl.uniform1f(P.u.uGain, gain || 1);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
  draw(grid, time) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    // atlas
    if (this.atlas.update() || this.atlasDirty) {
      gl.bindTexture(gl.TEXTURE_2D, this.tAtlas);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.atlas.canvas);
      this.atlasDirty = false;
    }
    // grid data
    gl.bindTexture(gl.TEXTURE_2D, this.tGlyph);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.cols, this.rows, gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, new Uint8Array(grid.ch.buffer));
    gl.bindTexture(gl.TEXTURE_2D, this.tFg);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.cols, this.rows, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(grid.fg.buffer));
    gl.bindTexture(gl.TEXTURE_2D, this.tBg);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.cols, this.rows, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(grid.bg.buffer));

    const P = this.pScene;
    gl.useProgram(P.p);
    const bindT = (unit, t, name) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(P.u[name], unit); };
    bindT(0, this.tAtlas, 'uAtlas'); bindT(1, this.tGlyph, 'uGlyph'); bindT(2, this.tFg, 'uFg'); bindT(3, this.tBg, 'uBg');
    gl.uniform2f(P.u.uGrid, this.cols, this.rows);
    gl.uniform2f(P.u.uCell, this.cw, this.ch);
    gl.uniform2f(P.u.uAtlasPx, this.atlas.canvas.width, this.atlas.canvas.height);
    gl.uniform2f(P.u.uView, this.vw, this.vh);
    gl.uniform2f(P.u.uOff, this.offX, this.offY);
    gl.uniform1f(P.u.uTime, time);
    gl.uniform1f(P.u.uGlowK, this.glowK);
    gl.uniform1f(P.u.uEmK, this.emK);
    gl.uniform4f(P.u.uGrade, this.grade[0], this.grade[1], this.grade[2], this.grade[3]);
    let glow = this.fB;
    if (this.lite) {
      // light mode (slow TV boxes): emissive pass straight at 1/4, one blur each
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fA.f);
      gl.viewport(0, 0, this.fA.w, this.fA.h);
      gl.uniform1f(P.u.uMode, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      this.blur(this.fA, this.fB, 1.5, 0, 1);
      this.blur(this.fB, this.fA, 0, 1.5, 1);
      this.blur(this.fA, this.fC, 2, 0, 1);
      this.blur(this.fC, this.fD, 0, 2.2, 1);
      glow = this.fA;
    } else {
      // 1) emissive pass at half resolution
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fE.f);
      gl.viewport(0, 0, this.fE.w, this.fE.h);
      gl.uniform1f(P.u.uMode, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      // 2) blur chain: tight glow at 1/4, wide haze at 1/10
      this.blur(this.fE, this.fA, 1, 0, 1);
      this.blur(this.fA, this.fB, 0, 1, 1);
      this.blur(this.fB, this.fA, 2, 0, 1);
      this.blur(this.fA, this.fB, 0, 2, 1);
      this.blur(this.fB, this.fC, 1, 0, 1);
      this.blur(this.fC, this.fD, 0, 1, 1);
      this.blur(this.fD, this.fC, 2.2, 0, 1);
      this.blur(this.fC, this.fD, 0, 2.2, 1);
    }
    // 3) final
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.vw, this.vh);
    gl.useProgram(P.p);
    bindT(0, this.tAtlas, 'uAtlas'); bindT(1, this.tGlyph, 'uGlyph'); bindT(2, this.tFg, 'uFg'); bindT(3, this.tBg, 'uBg');
    bindT(4, glow.t, 'uGlow'); bindT(5, this.fD.t, 'uGlow2');
    gl.uniform1f(P.u.uMode, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
}

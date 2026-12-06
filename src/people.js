// ============================================================================
//  people.js — procedural pedestrians: looks, poses, behaviours
// ============================================================================

const SAY = {
  chat: ['やばい', 'まじで?', 'うける', 'おつかれ!', 'それな', 'え、ほんと?', 'lol', 'ね~', 'またね!', 'かわいい!', 'お腹すいた', 'どこ行く?',
    'ラーメン食べよ', '終電やばい', '明日はやい', '...', 'w', 'すごい!', 'いいね', 'たしかに', 'ちょっと待って', 'あはは', 'なるほど', 'へぇ~', 'どうしよう', 'さむい', 'あつい', '眠い...'],
  phone: ['もしもし?', '今どこ?', 'うん、うん', '了解!', 'すぐ行く', 'え、今?', 'はい、はい', 'またあとで'],
  tout: ['いらっしゃいませ!', 'どうぞー!', '飲み放題!', '空いてますよ!', '一名様?', 'いかがですか~'],
  tourist: ['WOW', 'So cool!', 'Tokyo!!', 'Look!', 'Which way?', 'Amazing', 'Sugoi!', 'One more pic'],
  kid: ['ママ!', 'あれ見て!', 'アイス!', 'まって~', 'パパ!', 'ねえねえ', 'わぁ!'],
  drunk: ['うぃ~', 'もう一軒!', 'ヒック', 'かんぱーい!', 'カラオケ行こう!'],
  smoke: ['ふぅ~', '...', 'はぁ'],
  sorry: ['すみません', 'あ、ごめん', 'ごめんなさい'],
};

// ---------- appearance ------------------------------------------------------------
function makeLook(kind, T) {
  const lk = {};
  lk.kind = kind;
  lk.fem = chance(0.5);
  lk.skin = hx(pick(SKIN));
  lk.hair = hx(kind === 'elder' ? pick(['#d8d8d0', '#b0b0b0', '#8a8a8a', '#e8e8e0', '#4a4a4a']) : wpick(HAIR));
  const hs = lk.fem ? [[4, 'long'], [3, 'bob'], [2, 'pony'], [2, 'bun'], [2, 'short'], [0.6, 'twin'], [0.5, 'afro']]
    : [[6, 'short'], [2, 'spiky'], [1.5, 'bald'], [1.2, 'long'], [1, 'pony'], [0.5, 'afro'], [1, 'mohawk']];
  lk.hairStyle = wpick(hs);
  if (kind === 'elder' && chance(0.35)) lk.hairStyle = lk.fem ? 'bun' : 'bald';
  lk.hat = wpick([[10, null], [2, 'cap'], [1.5, 'beanie'], [1, 'hat'], [0.6, 'hood'], [0.3, 'helmet'], [0.3, 'bucket']]);
  if (T.weather === 'snow' && chance(0.4)) lk.hat = pick(['beanie', 'hood', 'beanie']);
  lk.glasses = chance(0.18) ? pick(['◦', '▪', '◦']) : null;
  lk.mask = chance(0.14);
  lk.phones = chance(0.12) ? 'over' : chance(0.12) ? 'buds' : null;
  // clothes
  const tops = lk.fem ? [[3, 'tee'], [2, 'coat'], [2, 'dress'], [1.5, 'hoodie'], [1.2, 'jacket'], [0.8, 'sailor'], [0.5, 'kimono'], [1, 'suit']]
    : [[3, 'tee'], [2.5, 'suit'], [2, 'coat'], [2, 'hoodie'], [1.5, 'jacket'], [0.5, 'kimono'], [0.6, 'sport']];
  lk.top = wpick(tops);
  if (kind === 'child') lk.top = pick(['tee', 'hoodie', 'jacket', 'tee', lk.fem ? 'dress' : 'sport']);
  if (T.weather === 'snow' && lk.top === 'tee') lk.top = pick(['coat', 'puffer', 'hoodie']);
  if (T.weather === 'snow' && chance(0.3)) lk.top = 'puffer';
  lk.topC = hx(pick(CLOTH));
  lk.topC2 = hx(pick(CLOTH));
  if (lk.top === 'suit') { lk.topC = hx(pick(['#1c1c22', '#22283a', '#2e2e34', '#3a3a42', '#1a2030'])); lk.tie = hx(pick(['#c02030', '#2040a0', '#a08020', '#305030', '#802060'])); }
  if (lk.top === 'sailor') { lk.topC = hx('#1a2440'); lk.tie = hx('#c02030'); }
  lk.pattern = chance(0.25) ? pick(['stripe', 'dots', 'print', 'print']) : null;
  lk.printCh = pick(['★', '♥', '◆', '✚', '☺', '♪', '☯', '✿', '⚡', 'Ω', 'Y', 'N', '♠']);
  lk.bottom = lk.top === 'dress' || lk.top === 'kimono' ? 'none' : lk.fem ? wpick([[4, 'pants'], [3, 'skirt'], [1, 'shorts'], [1, 'long']]) : wpick([[8, 'pants'], [1, 'shorts']]);
  if (lk.top === 'sailor') lk.bottom = 'pleat';
  lk.botC = lk.top === 'suit' && chance(0.8) ? lk.topC : hx(pick(PANTS));
  lk.shoes = hx(pick(SHOES));
  lk.legC = chance(0.4) && lk.fem ? hx(pick(['#1a1a1a', '#3a3030', '#f0e8e0'])) : lk.skin;
  lk.back = wpick([[8, null], [2, 'pack'], [0.7, 'guitar'], [0.6, 'shoulder']]);
  if (kind === 'child' && chance(0.5)) { lk.back = 'randoseru'; }
  lk.packC = hx(pick(['#202020', '#c02020', '#2050a0', '#e0e0e0', '#3a5a3a', '#d0a040', '#8a3060']));
  lk.h = kind === 'child' ? 7 : kind === 'elder' ? 9 : irnd(9, 11) - (lk.fem && chance(0.5) ? 1 : 0);
  if (lk.h > 10 && kind === 'adult') lk.h = chance(0.5) ? 10 : 11;
  // small details for everyone
  lk.belt = (lk.bottom === 'pants' || lk.bottom === 'long' || lk.bottom === 'shorts') && chance(0.45) ? hx(pick(['#2a1a10', '#101010', '#6a4a2a', '#c0a060'])) : null;
  lk.beard = !lk.fem && kind !== 'child' && chance(kind === 'elder' ? 0.3 : 0.14);
  lk.scarf = kind !== 'child' && chance(T.weather === 'snow' ? 0.5 : T.time === 'late' ? 0.12 : 0.06) ? hx(pick(['#c02030', '#e0d0b0', '#2a4a8a', '#3a3a3a', '#d0a040', '#7a2a4a', '#f0f0f0'])) : null;
  lk.lips = lk.fem && kind === 'adult' && chance(0.45) ? hx(pick(['#c8283c', '#d84a6a', '#b01830', '#e06a7a', '#a02848'])) : null;
  if (lk.fem && kind === 'adult' && chance(0.42)) glamLook(lk, T);
  return lk;
}

// fashionable women: coordinated outfits, long glossy hair, lipstick, heels
function glamLook(lk, T) {
  lk.glam = true;
  lk.hair = hx(wpick([[5, '#16100e'], [4, '#3a2418'], [2.5, '#6a3a20'], [1.6, '#b8884a'], [1.2, '#8a7464'], [0.7, '#e4d8bc'], [0.7, '#e890b0'], [0.6, '#b8a0e0'], [0.8, '#7a1a2a']]));
  lk.hairHi = scaleC(lk.hair, 1.45, 0);
  lk.hairStyle = wpick([[4, 'long'], [3, 'wavy'], [2, 'hime'], [1.4, 'pony'], [1.2, 'bun'], [1.6, 'bob']]);
  lk.hat = wpick([[12, null], [1, 'beret'], [0.6, 'hat']]);
  lk.mask = chance(0.06); lk.glasses = chance(0.1) ? '▪' : null;
  lk.lips = hx(pick(['#d0283e', '#e04870', '#b81830', '#e87a88', '#c8304a']));
  lk.heels = chance(0.7);
  const outfit = wpick([[4, 'dress'], [2.5, 'trench'], [2, 'mini'], [1.6, 'office'], [1.5, 'street'], [0.6, 'yukata']]);
  lk.outfit = outfit;
  lk.pattern = null; lk.back = chance(0.35) ? 'shoulder' : null;
  lk.packC = hx(pick(['#101010', '#7a1a20', '#e8d8c0', '#c8a060', '#f0f0f0', '#e090a8', '#3a2a20']));
  if (outfit === 'dress') {
    lk.top = 'dress'; lk.bottom = 'none'; lk.dressLen = wpick([[3, 'mini'], [3, 'midi'], [1.5, 'maxi']]);
    lk.topC = hx(pick(['#101012', '#5a0c1e', '#b81428', '#0c4a38', '#1a2244', '#e8a0b4', '#f2eee6', '#d8bc94', '#6a3a8a', '#202a3a']));
    lk.topC2 = scaleC(lk.topC, 1.35, 0);
  } else if (outfit === 'trench') {
    lk.top = 'coat'; lk.topC = hx(pick(['#c8a878', '#b89868', '#2a2a2e', '#8a6a4a', '#e8e0d0', '#5a1a24']));
    lk.topC2 = scaleC(lk.topC, 0.7, 0); lk.belted = true;
    lk.bottom = pick(['skirt', 'long']); lk.botC = hx(pick(['#101010', '#2a2a30', '#e8e0d0']));
  } else if (outfit === 'mini') {
    lk.top = pick(['jacket', 'tee']); lk.topC = hx(pick(['#101010', '#f0f0f0', '#e8a0b4', '#c8b8e8', '#3a3a3a', '#b81428', '#d8c8a8']));
    lk.topC2 = hx(pick(['#f0f0f0', '#101010', '#c0a060']));
    lk.bottom = 'skirt'; lk.botC = hx(pick(['#101010', '#3a2a50', '#e8e0d0', '#7a1a2a', '#2a3a5a', '#c8b090']));
    lk.boots = chance(0.5);
  } else if (outfit === 'office') {
    lk.top = 'jacket'; lk.topC = hx(pick(['#1a1a20', '#2e2e36', '#e8e0d0', '#3a2a2a', '#1a2440']));
    lk.topC2 = hx('#f0ece4'); lk.bottom = 'skirt'; lk.botC = lk.topC; lk.hairStyle = pick(['bun', 'pony', 'bob', 'long']);
  } else if (outfit === 'street') {
    lk.top = pick(['hoodie', 'tee', 'jacket']); lk.topC = hx(pick(['#f0f0f0', '#101010', '#e8a0b4', '#b8a8e8', '#a8d8c8', '#f0d060']));
    lk.topC2 = hx(pick(['#101010', '#f0f0f0'])); lk.bottom = pick(['shorts', 'pants', 'skirt']); lk.botC = hx(pick(['#2a3a5a', '#101010', '#e8e0d0', '#5a6a7a']));
    lk.heels = false; lk.hair = hx(pick(['#e890b0', '#b8a0e0', '#e4d8bc', '#16100e', '#a8d0e8'])); lk.hairHi = scaleC(lk.hair, 1.3, 0);
    lk.phones = chance(0.4) ? 'over' : lk.phones;
  } else {
    lk.top = 'kimono'; lk.bottom = 'none'; lk.topC = hx(pick(['#1a2a5a', '#e8a0b4', '#f0f0f0', '#5a1a2a', '#2a5a4a'])); lk.topC2 = hx(pick(['#f0c040', '#e04060', '#f0f0f0', '#80c0f0']));
    lk.hairStyle = pick(['bun', 'bun', 'hime']); lk.heels = false;
  }
  if (T.weather === 'snow' && outfit !== 'trench') { lk.top = 'coat'; lk.topC = hx(pick(['#f0ece4', '#c8a878', '#2a2a2e', '#e8a0b4', '#8a1a2a'])); lk.topC2 = scaleC(lk.topC, 0.75, 0); lk.scarf = hx(pick(['#f0f0f0', '#c02030', '#d8c8a8'])); lk.fur = chance(0.4); }
  lk.legC = lk.bottom === 'pants' || lk.bottom === 'long' ? lk.legC : chance(0.45) ? hx(pick(['#141414', '#2a2020', '#3a3030'])) : lk.skin;
  lk.shoes = lk.boots ? hx(pick(['#101010', '#3a2418', '#e8e0d0'])) : lk.heels ? hx(pick(['#101010', '#b81428', '#d8bc94', '#f0f0f0', '#c8a060'])) : hx(pick(['#f0f0f0', '#101010', '#e8a0b4']));
  lk.h = chance(0.55) ? 11 : 10;
  lk.clutch = chance(0.3);
}

// ---------- the person ------------------------------------------------------------
let PID = 1;
class Person {
  constructor(W, o = {}) {
    this.W = W; this.id = PID++;
    this.kind = o.kind || wpick([[8, 'adult'], [1.3, 'child'], [1, 'elder']]);
    this.look = o.look || makeLook(this.kind, W.T);
    this.h = this.look.h;
    this.x = o.x !== undefined ? o.x : 0; this.y = o.y !== undefined ? o.y : W.L.walkTop + 2;
    this.dir = o.dir || 1;
    this.view = o.view || 'side';
    this.speed = o.speed || (this.kind === 'child' ? rnd(4, 6.5) : this.kind === 'elder' ? rnd(1.8, 2.8) : rnd(3.2, 5.6));
    this.baseSpeed = this.speed;
    this.phase = rnd(0, 10);
    this.state = o.state || 'walk';
    this.hold = o.hold !== undefined ? o.hold : this.pickHold();
    this.holdC = hx(pick(['#f04060', '#40b0f0', '#f0d040', '#60e080', '#ffffff', '#c080f0', '#ff9040']));
    this.foodC = hx(pick(['#f0e0c0', '#ffd0e0', '#d0f0ff', '#e0b080']));
    this.umbC = W.T.weather === 'rain' || W.T.weather === 'snow' ? hx(wpick([[4, '#d8e4ec'], [1, '#202024'], [1, '#2a4a8a'], [1, '#c02040'], [1, '#e0a020'], [1, '#2a7a4a'], [1, '#f090b0']])) : 0;
    this.clearUmb = this.umbC === hx('#d8e4ec');
    this.timer = 0; this.act = 0; this.actT = rnd(2, 6);
    this.bubble = null;
    this.goal = o.goal || null;
    this.dead = false;
    this.mood = o.mood || null; // drunk, tourist, ...
    this.puff = rnd(0, 5);
    this.notes = rnd(0, 3);
    this.lean = 0;
  }
  pickHold() {
    const T = this.W.T, k = this.kind;
    if ((T.weather === 'rain' && chance(0.85)) || (T.weather === 'snow' && chance(0.45))) return 'umbrella';
    if (k === 'child') return wpick([[6, 'none'], [1.5, 'balloon'], [1.5, 'icecream'], [1, 'toy']]);
    if (k === 'elder') return wpick([[3, 'cane'], [3, 'none'], [1.5, 'shopping'], [1, 'bag']]);
    if (this.look.glam) return wpick([[3, this.look.clutch ? 'clutch' : 'none'], [2.5, 'phone'], [1, 'shopping'], [0.8, 'boba'], [0.6, 'drink'], [0.4, 'flowers'], [0.4, 'icecream'], [0.4, 'crepe']]);
    return wpick([[7, 'none'], [4.5, 'phone'], [1.2, 'cig'], [1.1, 'food'], [1.2, 'drink'], [1.2, 'bag'], [1, 'shopping'], [0.9, 'briefcase'],
      [0.5, 'icecream'], [0.4, 'crepe'], [0.4, 'camera'], [0.4, 'suitcase'], [0.3, 'flowers'], [0.5, 'boba'], [0.3, 'leash']]);
  }
  say(text, dur = 2.6) { this.bubble = { text, t: dur }; }

  // ------------------------------------------------------------------------------
  update(dt, t) {
    const W = this.W, L = W.L;
    if (this.bubble) { this.bubble.t -= dt; if (this.bubble.t <= 0) this.bubble = null; }
    this.timer += dt;
    // idle chatter
    if (!this.bubble && chance(dt / 40)) {
      if (this.hold === 'phone' && chance(0.5)) this.say(pick(SAY.phone));
      else if (this.mood === 'drunk') this.say(pick(SAY.drunk));
      else if (this.mood === 'tourist') this.say(pick(SAY.tourist));
      else if (this.kind === 'child' && chance(0.5)) this.say(pick(SAY.kid));
    }
    // music notes
    if (this.look.phones) { this.notes -= dt; if (this.notes < 0) { this.notes = rnd(0.8, 2.5); W.fx.push(new Note(this.x + 0.5, this.y - this.h, this.dir)); } }
    // smoke
    if (this.hold === 'cig') {
      this.puff -= dt;
      if (this.puff < 0) { this.puff = rnd(0.1, 0.35); const p = this.handPos(); W.fx.push(new Smoke(p.x, p.y, this.dir)); }
    }
    if ((this.hold === 'food' || this.hold === 'takoyaki') && chance(dt * 2)) { const p = this.handPos(); W.fx.push(new Steam(p.x, p.y - 1)); }
    // per state
    const st = this.state;
    if (st === 'walk') {
      let sp = this.speed;
      if (this.mood === 'drunk') { this.lean = Math.sin(t * 1.7 + this.id) * 0.8; sp *= 0.6 + 0.4 * Math.abs(Math.sin(t * 0.9 + this.id)); }
      this.x += this.dir * sp * dt;
      this.phase += sp * dt * 1.25;
      if (this.mood === 'drunk' && chance(dt * 0.3)) this.y = clamp(this.y + pick([-1, 1]), L.walkTop + 1, L.walkBot);
      // goals
      const goal = this.goal;
      if (goal && Math.abs(this.x - goal.x) < 0.6) this.arrive(goal);
      if (this.x < -14 || this.x > L.W + 14) this.dead = true;
      // occasional random stop
      if (!goal && chance(dt / 70) && this.x > 5 && this.x < L.W - 5 && this.kind !== 'child') this.setStand(rnd(3, 10), pick(['phone', 'look', 'look', 'phone', 'stretch']));
    } else if (st === 'stand') {
      this.act -= dt;
      if (this.act <= 0) this.leave();
      if (this.stand === 'smoke') this.hold = 'cig';
    } else if (st === 'waitcross') {
      const s = W.signal;
      if (s.ped === 'g' && s.left > 3) { this.state = 'cross'; this.view = this.crossDir > 0 ? 'front' : 'back'; this.speed = this.baseSpeed * 0.9; }
    } else if (st === 'cross') {
      this.y += this.crossDir * this.speed * 0.9 * dt;
      this.phase += this.speed * dt * 1.4;
      if (W.signal.ped === 'f' && !this.hurry) { this.hurry = true; this.speed *= 1.5; }
      if (this.crossDir > 0 && this.y > L.H + this.h + 2) this.dead = true;
      if (this.crossDir < 0 && this.y <= L.walkBot - (this.lane || 0)) {
        this.y = L.walkBot - (this.lane || 0); this.state = 'walk'; this.view = 'side'; this.dir = chance(0.5) ? 1 : -1; this.speed = this.baseSpeed;
      }
    } else if (st === 'enter') {
      this.act -= dt; if (this.act <= 0) this.dead = true;
    } else if (st === 'vend') {
      this.act -= dt;
      if (this.act < 1.5 && !this.gotDrink) { this.gotDrink = true; this.goal.vm.buy = 1; }
      if (this.act <= 0) { this.hold = 'drink'; this.holdC = hx(pick(['#e02020', '#2060e0', '#f0c020', '#20a040'])); this.leave(); }
    } else if (st === 'board') {
      this.act -= dt; if (this.act <= 0) this.dead = true;
    }
  }
  setStand(d, what) {
    this.state = 'stand'; this.act = d; this.stand = what;
    if (what === 'phone') this.hold = 'phone';
    if (what === 'look') this.dir = 0 || this.dir;
  }
  leave() {
    this.state = 'walk'; this.goal = null; this.stand = null;
    if (chance(0.5)) this.dir = -this.dir;
    if (this.hold === 'cig' && chance(0.8)) this.hold = 'none';
  }
  arrive(goal) {
    const W = this.W;
    this.x = goal.x;
    if (goal.type === 'door') { goal.door.pass(); this.state = 'enter'; this.view = 'back'; this.act = 0.5; }
    else if (goal.type === 'ash') { this.setStand(rnd(15, 40), 'smoke'); this.hold = 'cig'; this.dir = chance(0.5) ? 1 : -1; }
    else if (goal.type === 'vend') { this.state = 'vend'; this.view = 'back'; this.act = rnd(3, 5); this.y = W.L.walkTop + 1; }
    else if (goal.type === 'cross') { this.state = 'waitcross'; this.view = 'front'; this.crossDir = 1; this.y = W.L.walkBot; this.x = goal.x; }
    else if (goal.type === 'stop') this.setStand(rnd(4, 14), goal.what || 'phone');
    else if (goal.type === 'boardgo') { this.state = 'board'; this.act = 0.6; this.view = 'back'; }
    else if (goal.type === 'bus') { this.state = 'stand'; this.stand = 'bus'; this.act = 999; this.view = 'side'; W.busQueue.push(this); }
    this.goal = this.state === 'walk' ? null : goal;
  }
  handPos() {
    const up = this.armUp(), gm = this.geom();
    const off = up ? gm.F + 2 : gm.F + 1;
    const dx = this.dir > 0 ? off + 0.5 : gm.F - off + 0.5;
    return { x: this.x + dx, y: this.y - this.h + 1 + (up ? 1 : gm.rT1 + 1) };
  }
  armUp() {
    if (this.hold === 'cig') return Math.sin(this.timer * 0.9 + this.id) > 0.55;
    if (this.hold === 'food' || this.hold === 'icecream' || this.hold === 'crepe' || this.hold === 'boba' || this.hold === 'drink') return Math.sin(this.timer * 0.7 + this.id) > 0.75;
    if (this.hold === 'camera') return this.state === 'stand';
    return false;
  }

  // ------------------------------------------------------------------------------
  //  drawing. Everything is built from cells relative to the head's top-left,
  //  facing right; mirrored for people walking left.
  // ------------------------------------------------------------------------------
  geom() {
    const h = this.h, kid = this.kind === 'child';
    const bw = kid ? 2 : 3, F = bw - 1;
    const legRows = kid ? 1 : h >= 10 ? 3 : 2;
    const rFeet = h - 1, rHip = rFeet - legRows - 1, rT1 = rHip - 1, rT0 = 2;
    return { bw, F, legRows, rFeet, rHip, rT1, rT0, rFace: 1, rHair: 0, kid };
  }
  draw(g, t) {
    const W = this.W, lk = this.look;
    const cx = Math.round(this.x), fy = Math.round(this.y);
    const top = fy - this.h + 1;
    const lx = clamp(cx, 0, W.L.W - 1);
    const lightK = this.fg ? (W.T.time === 'day' ? 0.52 : 0.8) : clamp(0.45 + 0.5 * (W.light ? W.light[lx] : 0.6), 0.45, 1.2);
    const L = (c) => scaleC(c, lightK, 0);
    const side = this.view === 'side';
    const flip = side && this.dir < 0;
    const gm = this.geom();
    const cells = [];
    const P = (dx, dy, ch, f, b) => cells.push([dx, dy, ch, f, b]);
    const walking = this.state === 'walk' || this.state === 'cross';
    const C_ = {
      skin: L(lk.skin), hair: L(lk.hair), top: L(lk.topC), top2: L(lk.topC2), bot: L(lk.botC), shoe: L(lk.shoes), leg: L(lk.legC),
      pack: L(lk.packC), dark: L(hx('#141016')), hairHi: L(lk.hairHi || scaleC(lk.hair, 1.4, 0)),
    };
    C_.sleeve = scaleC(C_.top, 0.72, 0);
    if (side) this.drawSide(P, gm, C_, L, walking);
    else this.drawFront(P, gm, C_, L, walking, this.view === 'front');
    // render
    const ox = flip ? cx + gm.F : cx;
    for (const [dx, dy, ch, f, b] of cells) {
      if (ch === ' ' && b === undefined) continue;
      const xx = flip ? ox - dx : ox + dx;
      g.put(xx, top + dy, G(flip ? mirrorCh(ch) : ch), f, b);
    }
    // contact shadow
    if (side || this.state !== 'cross') {
      const sy = fy + 1;
      if (sy >= 0 && sy < g.h) for (let i = -1; i <= gm.bw; i++) {
        const xx = cx + i; if (!g.inb(xx, sy)) continue;
        const k = sy * g.w + xx; if (g.ch[k] === 0) { g.ch[k] = G('▔'); g.fg[k] = scaleC(g.bg[k], 0.5, 0); }
      }
    }
  }

  // legs as 1-column strips positioned in half-columns
  legs(P, gm, C_, walking, look, startR, colU, colL) {
    const { bw, rFeet } = gm;
    const c = bw; // body centre in half-columns
    const strides = [[-3, 3], [-2, 2], [-1, 1], [0, 0], [-1, 1], [-2, 2]];
    let [b, f] = walking ? strides[Math.floor(this.phase) % 6] : [-1, 1];
    if (this.state === 'cross') [b, f] = [-1, 1];
    const swap = Math.floor(this.phase / 6) % 2;
    const n = rFeet - startR;
    const rows = [];
    const legsDef = [[c - 2 + b, swap], [c + f - 0, 1 - swap]]; // [footHalf, isBack]
    for (let r = 0; r < n; r++) rows.push(new Map());
    const startHalf = [c - 2, c];
    legsDef.forEach(([foot, back], li) => {
      for (let r = 0; r < n; r++) {
        const u = n <= 1 ? 1 : r / (n - 1);
        const p = Math.round(lerp(startHalf[li], foot, u));
        for (const hh of [p, p + 1]) { const m = rows[r]; const prev = m.get(hh); if (prev === undefined || !back) m.set(hh, back); }
      }
    });
    for (let r = 0; r < n; r++) {
      const m = rows[r];
      const cols = new Set([...m.keys()].map((hh) => Math.floor(hh / 2)));
      for (const col of cols) {
        const l = m.has(col * 2), rr = m.has(col * 2 + 1);
        const back = (l ? m.get(col * 2) : 1) && (rr ? m.get(col * 2 + 1) : 1);
        let cc = r < Math.ceil(n / 2) ? colU : colL;
        if (back) cc = scaleC(cc, 0.62, 0);
        P(col, startR + r, l && rr ? '█' : l ? '▌' : '▐', cc);
      }
    }
    // shoes
    for (const [foot, back] of [[c - 2 + b, swap], [c + f, 1 - swap]]) {
      const sc = back ? scaleC(C_.shoe, 0.75, 0) : C_.shoe;
      const col = Math.floor(foot / 2);
      if (foot % 2 === 0) { P(col, rFeet, '▙', sc); }
      else { P(col, rFeet, '▐', sc); P(col + 1, rFeet, '▖', sc); }
    }
  }

  drawSide(P, gm, C_, L, walking) {
    const lk = this.look, { bw, F, rT0, rT1, rHip, rFeet, rFace, rHair, kid } = gm;
    const eld = this.kind === 'elder';
    const hs = lk.hairStyle, hat = lk.hat;
    const ho = eld ? 1 : 0; // stoop: head forward
    const H = (dx) => dx + ho;
    // ---- hair / hat (row 0 and above) ----
    const fillRow = (r, ch, c, from = 0, to = F) => { for (let i = from; i <= to; i++) P(H(i), r, ch, c); };
    if (hat === 'cap') { fillRow(rHair, '▄', L(lk.topC2)); P(H(F + 1), rHair, '▂', scaleC(L(lk.topC2), 0.7, 0)); }
    else if (hat === 'beanie') { P(H(0), rHair, '▟', C_.pack); for (let i = 1; i < F; i++) P(H(i), rHair, '█', C_.pack); P(H(F), rHair, '▙', C_.pack); P(H(1), rHair - 1, '▄', L(lk.topC2)); }
    else if (hat === 'hat' || hat === 'bucket') { P(H(-1), rHair, '▁', L(lk.topC2)); fillRow(rHair, hat === 'hat' ? '▆' : '▅', L(lk.topC2)); P(H(F + 1), rHair, '▁', L(lk.topC2)); if (hat === 'hat') fillRow(rHair - 1, '▄', L(lk.topC2), 0, F - 1); }
    else if (hat === 'beret') { const bc = L(lk.topC2); P(H(-1), rHair, '▗', bc); fillRow(rHair, '█', bc, 0, F - 1); P(H(F), rHair, '▖', bc); P(H(0), rHair - 1, '▗', bc); P(H(1), rHair - 1, '▄', bc); }
    else if (hat === 'hood') { P(H(0), rHair, '▟', C_.top); fillRow(rHair, '█', C_.top, 1, F - 1); P(H(F), rHair, '▄', C_.top); }
    else if (hat === 'helmet') { P(H(0), rHair, '▟', L(hx('#f0f0f0'))); fillRow(rHair, '█', L(hx('#f0f0f0')), 1, F - 1); P(H(F), rHair, '▙', L(hx('#f0f0f0'))); }
    else if (hs === 'bald') { P(H(0), rHair, '▗', C_.skin); fillRow(rHair, '▄', C_.skin, 1, F); }
    else if (hs === 'spiky') { P(H(0), rHair, '▟', C_.hair); fillRow(rHair, '█', C_.hair, 1, F - 1); P(H(F), rHair, '▙', C_.hair); P(H(0), rHair - 1, '▗', C_.hair); P(H(1), rHair - 1, '▖', C_.hair); P(H(F), rHair - 1, '▗', C_.hair); }
    else if (hs === 'mohawk') { fillRow(rHair, '▄', C_.skin); P(H(1), rHair, '█', C_.hair); P(H(1), rHair - 1, '▄', C_.hair); }
    else if (hs === 'afro') { fillRow(rHair - 1, '▄', C_.hair, -1, F); fillRow(rHair, '█', C_.hair, -1, F); P(H(-1), rFace, '▜', C_.hair); }
    else if (hs === 'hime') { P(H(0), rHair, '▗', C_.hair); fillRow(rHair, '█', C_.hair, 1, F); P(H(1), rHair, '▀', C_.hairHi, C_.hair); }
    else { P(H(0), rHair, '▗', C_.hair); fillRow(rHair, '▄', C_.hair, 1, F); if (lk.glam) P(H(1), rHair, '▄', C_.hairHi); }
    if (!hat) {
      if (hs === 'bun') { P(H(0), rHair - 1, '▗', C_.hair); P(H(1), rHair - 1, '▖', C_.hair); }
      if (hs === 'pony') { P(H(-1), rFace, '▜', C_.hair); P(H(-1), rFace + 1, '▝', C_.hair); }
      if (hs === 'twin') { P(H(-1), rFace, '▐', C_.hair); P(H(-1), rFace + 1, '▐', C_.hair); }
    }
    // ---- face ----
    const hood = hat === 'hood';
    const backC = hood ? C_.top : hs === 'bald' && !hat ? C_.skin : C_.hair;
    const longish = hs === 'long' || hs === 'wavy' || hs === 'hime';
    P(H(0), rFace, longish || hood ? '█' : '▛', backC, longish || hood ? undefined : C_.skin);
    if (hood) P(H(-1), rFace, '▐', C_.top);
    const eyeC = this.mood === 'drunk' ? L(hx('#701818')) : L(hx('#120c10'));
    // cheek (bw 3 only)
    if (bw === 3) {
      let ch = ' ', fc = C_.skin;
      if (lk.mask) { ch = '▄'; fc = L(hx('#f2f2f2')); }
      else if (this.mood === 'drunk') { ch = '▄'; fc = L(hx('#e07070')); }
      else if (hs === 'bob' && !hat) { ch = '▀'; fc = C_.hair; }
      else if (lk.lips) { ch = '⢀'; fc = L(lk.lips); }
      else if (lk.beard) { ch = '▄'; fc = scaleC(C_.hair, 0.9, 0); }
      P(H(1), rFace, ch, fc, C_.skin);
    }
    // front of face: eye (braille dots) + mouth / glasses
    let fch = lk.mask ? '▄' : lk.lips ? '⠖' : lk.beard ? '⣆' : '⢆', fcc = lk.mask ? L(hx('#f2f2f2')) : eyeC;
    if (lk.glasses === '▪') { fch = '▀'; fcc = L(hx('#101010')); }
    else if (lk.glasses) { fch = '⠶'; }
    if (this.state === 'stand' && (this.stand === 'smoke' || this.hold === 'cig') && this.armUp()) fch = '⠆';
    P(H(F), rFace, fch, fcc, C_.skin);
    if (lk.glasses === '▪') P(H(F + 1), rFace, '▘', L(hx('#202020')));
    // headphones / earbuds
    if (lk.phones === 'over') { const pc = C_.pack; fillRow(rHair, '▀', pc, 0, F); P(H(bw === 3 ? 1 : 0), rFace, '●', pc, C_.skin); }
    else if (lk.phones === 'buds') P(H(bw === 3 ? 1 : 0), rFace, '⠂', L(hx('#ffffff')), C_.skin);
    if (this.tout) fillRow(rHair, '▀', L(hx('#f4f4f4')), 0, F);
    if (this.mood === 'drunk' && lk.top === 'suit') P(H(-1), rHair, '≈', L(lk.tie));
    // long hair over the shoulders
    if (longish && (!hat || hat === 'beret')) {
      const fl = walking ? Math.floor(this.phase * 0.5) % 3 : 0;
      P(0, rT0, '▌', C_.hair, C_.top);
      if (hs === 'wavy') {
        P(-1, rT0, '▐', C_.hair); P(-1, rFace, '▐', C_.hair);
        if (!kid) { P(0, rT0 + 1, '▌', C_.hair, C_.top); P(-1, rT0 + 1, ['▝', '▐', '▗'][fl], C_.hair); P(0, rT0 + 2, ['▘', '▖', '▘'][fl], C_.hair, C_.top); }
      } else if (!kid) {
        P(0, rT0 + 1, hs === 'hime' ? '▌' : '▘', C_.hair, C_.top);
        if (walking) P(-1, rT0 + 1, ['▝', ' ', '▗'][fl], C_.hair);
      }
      if (lk.glam) P(0, rT0, '▌', C_.hairHi, C_.top);
    }

    // ---- torso ----
    const tp = lk.top;
    for (let r = rT0; r <= rT1; r++) for (let i = 0; i <= F; i++) {
      let ch = '█', c = C_.top, b;
      if (r === rT0 && i === 0) ch = '▟';
      if (r === rT0 && i === F) ch = '▙';
      if (lk.pattern === 'stripe' && ch === '█') { ch = '▀'; c = C_.top2; b = C_.top; }
      if (lk.pattern === 'dots' && ch === '█' && (r + i) % 2 === 0) { ch = '•'; c = C_.top2; b = C_.top; }
      if (tp === 'puffer' && ch === '█') { ch = '▀'; c = scaleC(C_.top, 0.8, 0); b = C_.top; }
      P(i, r, ch, c, b);
    }
    if (eld) P(F + 1, rT0, '▖', C_.top);
    if (lk.pattern === 'print' && rT1 > rT0) P(F - 1 < 0 ? 0 : 1, rT0 + 1, lk.printCh, L(lk.topC2), C_.top);
    if (tp === 'suit') { P(F, rT0, '▼', L(lk.tie), L(hx('#ececec'))); if (rT1 > rT0) P(F, rT0 + 1, '▐', L(lk.tie), C_.top); }
    else if (tp === 'sailor') { for (let i = 0; i <= F; i++) P(i, rT0, i === F ? '▼' : '▀', i === F ? L(lk.tie) : L(hx('#f2f2f2')), i === F ? L(hx('#f2f2f2')) : C_.top); }
    else if (tp === 'jacket') { for (let r = rT0 + 1; r <= rT1; r++) P(F, r, '▐', C_.top2, C_.top); }
    else if (tp === 'hoodie' && !hood) { P(-1, rT0, '▗', C_.top); P(F, rT0 + 1, '╎', L(hx('#e8e8e8')), C_.top); }
    else if (tp === 'sport') { P(1 % (F + 1), rT0 + 1, '▀', L(hx('#ffffff')), C_.top); }
    else if (tp === 'apron') { for (let r = rT0 + 1; r <= rHip + 1; r++) for (let i = Math.max(1, F - 1); i <= F; i++) P(i, r, '█', C_.top2); }
    else if (tp === 'puffer') { for (let r = rT0; r <= rT1; r++) P(-1, r, '▐', C_.top); }
    else if (tp === 'kimono') { for (let i = 0; i <= F; i++) P(i, rT1, '▬', L(lk.topC2), C_.top); P(-1, rT0 + 1, '▐', C_.top); }

    if (lk.scarf || lk.fur) {
      const sc = lk.fur ? L(hx('#ece6dc')) : L(lk.scarf);
      for (let i = 0; i <= F; i++) P(i, rT0, i === 0 ? '▟' : i === F ? '▙' : '▀', sc, i === 0 || i === F ? undefined : C_.top);
      if (lk.scarf && !lk.fur && !kid) P(-1, rT0 + 1, walking && Math.floor(this.phase) % 2 ? '▝' : '▐', sc);
    }
    if (lk.belted && rT1 > rT0) for (let i = 0; i <= F; i++) P(i, rT1, '▄', L(lk.topC2), C_.top);

    // ---- back gear ----
    if (lk.back === 'pack') { P(-1, rT0, '▗', C_.pack); for (let r = rT0 + 1; r <= rT1; r++) P(-1, r, '█', C_.pack); }
    else if (lk.back === 'randoseru') { P(-1, rT0, '▐', C_.pack); P(-1, rT0 + 1, '█', C_.pack); P(-2, rT0 + 1, '▐', C_.pack); }
    else if (lk.back === 'guitar') { P(-1, rHair - 1, '▐', C_.dark); P(-1, rHair, '▐', C_.dark); for (let r = rFace; r <= rHip + 1; r++) P(-1, r, r >= rT1 ? '█' : '▐', C_.dark); }
    else if (lk.back === 'shoulder') { P(-1, rHip, '▐', C_.pack); P(-1, rHip - 1, '▗', C_.pack); }

    // ---- hips & legs ----
    const longCoat = tp === 'coat' || tp === 'dress' || tp === 'kimono';
    const skirt = lk.bottom === 'skirt' || lk.bottom === 'pleat';
    let legStart = rHip + 1;
    if (tp === 'kimono') {
      for (let r = rHip; r < rFeet; r++) for (let i = 0; i <= F; i++) P(i, r, (r + i) % 3 === 0 ? '✿' : '█', (r + i) % 3 === 0 ? L(lk.topC2) : C_.top, (r + i) % 3 === 0 ? C_.top : undefined);
      const st = walking && Math.floor(this.phase) % 6 < 3 ? 1 : 0;
      P(st, rFeet, '▄', C_.shoe); P(F - st + 1, rFeet, '▖', C_.shoe);
    } else {
      if (longCoat) {
        for (let i = 0; i <= F; i++) P(i, rHip, '█', C_.top);
        if (tp === 'dress') { P(-1, rHip, '▗', C_.top); P(F + 1, rHip, '▖', C_.top); }
        else if (!kid && gm.legRows >= 3) { for (let i = 0; i <= F; i++) P(i, rHip + 1, i === 0 ? '▜' : i === F ? '▛' : '█', C_.top); legStart = rHip + 1; }
      } else if (skirt) {
        P(-1, rHip, '▗', C_.bot); for (let i = 0; i <= F; i++) P(i, rHip, lk.bottom === 'pleat' ? '▓' : '█', C_.bot, lk.bottom === 'pleat' ? scaleC(C_.bot, 0.7, 0) : undefined); P(F + 1, rHip, '▖', C_.bot);
      } else for (let i = 0; i <= F; i++) P(i, rHip, lk.belt ? '▀' : '█', lk.belt ? L(lk.belt) : C_.bot, lk.belt ? C_.bot : undefined);
      // longer dresses cover the legs, the hem swings as she walks
      if (tp === 'dress' && lk.dressLen && lk.dressLen !== 'mini' && !kid) {
        const end = lk.dressLen === 'maxi' ? rFeet - 1 : Math.min(rFeet - 1, rHip + 1);
        const sw = walking ? Math.floor(this.phase) % 6 < 3 : false;
        for (let r = rHip + 1; r <= end; r++) {
          for (let i = 0; i <= F; i++) P(i, r, '█', C_.top);
          const last = r === end;
          P(-1, r, last ? (sw ? '▗' : '▐') : '▐', C_.top); P(F + 1, r, last ? (sw ? '▌' : '▖') : '▌', C_.top);
          if (last) for (let i = 0; i <= F; i++) P(i, r, '█', C_.top);
        }
        P(1, rHip + 1, '▀', C_.top2, C_.top);
        legStart = end + 1;
      }
      const pants = (lk.bottom === 'pants' || lk.bottom === 'long') && !longCoat;
      const up = pants || lk.bottom === 'shorts' ? C_.bot : C_.leg;
      const lo = pants ? C_.bot : lk.boots ? C_.shoe : C_.leg;
      if (legStart < rFeet) this.legs(P, gm, C_, walking, lk, legStart, up, lo);
      else this.legs(P, gm, C_, walking, lk, rFeet - 1, C_.top, C_.top);
      if (longCoat && tp === 'coat' && gm.legRows >= 3) { for (let i = 0; i <= F; i++) P(i, rHip + 1, i === 0 ? '▜' : i === F ? '▛' : '█', C_.top); }
    }
    this.drawArm(P, gm, C_, L, walking);
  }

  drawArm(P, gm, C_, L, walking) {
    const { bw, F, rT0, rT1, rHip, rFace, rHair, kid } = gm;
    const hold = this.hold, sl = C_.sleeve, sk = C_.skin, top = C_.top;
    const up = this.armUp();
    const S = 1 % (F + 1); // shoulder column (middle)
    const HAND = (x, y) => P(x, y, '▘', sk);
    if (this.state === 'hail') { P(F, rT0, '▐', sl, top); P(F + 1, rFace, '▐', sl); P(F + 1, rHair, '▝', sk); return; }
    if (this.tout && this.state === 'stand') {
      const wave = Math.sin(this.timer * 5) > 0;
      P(F, rT0, '▐', sl, top); P(F + 1, rT0, wave ? '▀' : '▄', sl); HAND(F + 2, rT0 - (wave ? 1 : 0)); return;
    }
    if (this.busk) {
      // guitar held in front, strumming
      const gc = L(hx('#9a5a2a')), dk = L(hx('#2a1a10'));
      P(F, rT1, '▟', gc); P(F + 1, rT1, '█', gc); P(F + 1, rT1 - 1, '▄', gc); P(F + 2, rT1 - 1, '━', dk); P(F + 3, rT1 - 1, '━', dk); P(F + 4, rT1 - 1, '╸', dk);
      P(F + 1, rT1, '◎', dk, gc); P(F, rHip, '▜', gc); P(F + 1, rHip, '▀', gc);
      const s = Math.floor(this.timer * 6) % 2;
      P(S, rT0 + 1, '▐', sl, top); HAND(F + 1, rT1 - (s ? 1 : 0));
      return;
    }
    if (hold === 'umbrella') { P(F, rT0, '▐', sl, top); HAND(F + 1, rT0); this.drawUmbrella(P, F + 1, rT0, L); return; }
    if (hold === 'phone' && (!walking || this.id % 3 === 0)) {
      P(F, rT0 + 1, '▐', sl, top); P(F + 1, rT0 + 1, '▗', sk); P(F + 1, rT0, '▗', withE(hx('#a8e0ff'), 220));
      return;
    }
    if (hold === 'phone') { P(F, rT0, '▐', sl, top); P(F + 1, rFace, '▖', withE(hx('#a8e0ff'), 140)); P(F, rT0 + 1, '▐', sl, top); return; }
    if (hold === 'camera' && up) { P(F, rT0, '▐', sl, top); P(F + 1, rFace, '▣', L(hx('#303030'))); if (this.timer % 6 < 0.05) this.W.fx.push(new Flash(this.x + (this.dir > 0 ? F + 2 : -2), this.y - this.h + 1 + rFace)); return; }
    if (up) {
      P(F, rT0, '▐', sl, top); HAND(F + 1, rT0);
      if (hold === 'cig') { P(F + 1, rFace, '╴', L(hx('#f0f0f0'))); P(F + 2, rFace, '·', hx('#ff7020', 255)); }
      else this.drawItem(P, F + 1, rFace, L, true);
      return;
    }
    let pos = 1;
    const carry = ['shopping', 'bag', 'briefcase', 'suitcase', 'flowers'].includes(hold);
    if (walking && !carry) pos = [2, 2, 1, 0, 0, 1][Math.floor(this.phase) % 6];
    if (this.mood === 'drunk' || hold === 'leash' || hold === 'balloon' || hold === 'cane') pos = 2;
    if (this.parent && hold === 'none') pos = 2;
    if (this.stand === 'look') pos = 1;
    if (this.stand === 'stretch' && this.state === 'stand') { P(S, rT0, '▐', sl, top); P(S, rFace, '▐', sl); P(S, rHair - 1, '▝', sk); return; }
    let hx_, hy_;
    if (pos === 1) { for (let r = rT0 + 1; r <= rT1; r++) P(S, r, '▐', sl, top); hx_ = S; hy_ = rHip; P(S, rHip, '▝', sk, undefined); }
    else if (pos === 2) { P(F, rT0 + 1, '▐', sl, top); P(F + 1, rT1, '▛', sl); hx_ = F + 1; hy_ = rT1 + 1; P(F + 1, rT1 + 1, '▘', sk); }
    else { P(0, rT0 + 1, '▌', sl, top); P(-1, rT1, '▜', sl); hx_ = -1; hy_ = rT1 + 1; P(-1, rT1 + 1, '▝', sk); }
    this.drawItem(P, hx_, hy_, L, false);
  }

  drawFront(P, gm, C_, L, walking, front) {
    const lk = this.look, { bw, F, rT0, rT1, rHip, rFeet, rFace, rHair } = gm;
    const hs = lk.hairStyle, hat = lk.hat;
    const row = (r, ch, c, a = 0, b = F) => { for (let i = a; i <= b; i++) P(i, r, ch, c); };
    if (hat && hat !== 'hood') { const hc = hat === 'helmet' ? L(hx('#f0f0f0')) : hat === 'beanie' ? C_.pack : L(lk.topC2); row(rHair, hat === 'hat' ? '▆' : '▄', hc); if (hat === 'hat' || hat === 'cap') { P(-1, rHair, '▁', hc); P(F + 1, rHair, '▁', hc); } }
    else if (hs === 'bald') { P(0, rHair, '▗', C_.skin); row(rHair, '▄', C_.skin, 1, F - 1); P(F, rHair, '▖', C_.skin); }
    else if (hs === 'afro') { row(rHair - 1, '▄', C_.hair, -1, F + 1); row(rHair, '█', C_.hair, -1, F + 1); }
    else { P(0, rHair, '▗', hat === 'hood' ? C_.top : C_.hair); row(rHair, '▄', hat === 'hood' ? C_.top : C_.hair, 1, F - 1); P(F, rHair, '▖', hat === 'hood' ? C_.top : C_.hair); }
    if (hs === 'bun' && !hat) P(Math.floor(F / 2), rHair - 1, '▄', C_.hair);
    const eyeC = L(hx('#120c10'));
    if (front) {
      if (bw === 3) {
        P(0, rFace, lk.glasses ? '⠶' : '⠰', eyeC, C_.skin);
        P(1, rFace, lk.mask ? '▄' : this.bubble ? '⣤' : '⣀', lk.mask ? L(hx('#f2f2f2')) : lk.lips ? L(lk.lips) : L(hx('#7a3030')), C_.skin);
        P(2, rFace, lk.glasses ? '⠶' : '⠆', eyeC, C_.skin);
        if (lk.mask) { P(0, rFace, '⠰', eyeC, C_.skin); }
      } else { P(0, rFace, '⠰', eyeC, C_.skin); P(1, rFace, '⠆', eyeC, C_.skin); }
    } else row(rFace, '█', hs === 'bald' && !hat ? C_.skin : hat === 'hood' ? C_.top : C_.hair);
    if (['long', 'twin', 'bob', 'afro', 'wavy', 'hime'].includes(hs) && (!hat || hat === 'beret')) {
      P(-1, rFace, '▐', C_.hair); P(F + 1, rFace, '▌', C_.hair);
      if (hs === 'long' || hs === 'hime') { P(-1, rT0, '▝', C_.hair); P(F + 1, rT0, '▘', C_.hair); }
      if (hs === 'wavy') { P(-1, rT0, '▐', C_.hair); P(F + 1, rT0, '▌', C_.hair); P(-1, rT0 + 1, '▝', C_.hair); P(F + 1, rT0 + 1, '▘', C_.hair); }
      if (lk.glam) P(0, rHair, '▄', C_.hairHi);
    }
    if (lk.phones === 'over') { P(-1, rFace, '▐', C_.pack); P(F + 1, rFace, '▌', C_.pack); row(rHair, '▀', C_.pack); }
    // torso
    for (let r = rT0; r <= rT1; r++) row(r, '█', C_.top);
    if (front) {
      if (lk.top === 'suit') { P(Math.floor(F / 2), rT0, '▼', L(lk.tie), L(hx('#ececec'))); }
      if (lk.top === 'sailor') { row(rT0, '▀', L(hx('#f2f2f2')), 0, F); P(Math.floor(F / 2), rT0, '▼', L(lk.tie), L(hx('#f2f2f2'))); }
      if (lk.top === 'jacket') P(Math.floor(F / 2), rT0 + 1, '▐', C_.top2, C_.top);
      if (lk.pattern === 'print') P(Math.floor(F / 2), rT1, lk.printCh, L(lk.topC2), C_.top);
    } else if (lk.back === 'pack' || lk.back === 'randoseru') for (let r = rT0; r <= rT1; r++) row(r, '█', C_.pack);
    // arms
    const sw = walking ? (Math.floor(this.phase) % 6 < 3 ? 1 : -1) : 0;
    P(-1, rT0, '▗', C_.top); P(F + 1, rT0, '▖', C_.top);
    for (let r = rT0 + 1; r <= rT1; r++) { P(-1, r, '▐', C_.sleeve); P(F + 1, r, '▌', C_.sleeve); }
    P(-1, rT1 + 1 - (sw > 0 ? 1 : 0), '▝', C_.skin); P(F + 1, rT1 + 1 - (sw < 0 ? 1 : 0), '▘', C_.skin);
    if (this.hold === 'umbrella') this.drawUmbrella(P, Math.floor(F / 2) + 1, rT0, L);
    else if (this.hold === 'phone' && front) P(Math.floor(F / 2), rT1, '▬', withE(hx('#a8e0ff'), 180), C_.top);
    else if (this.hold === 'balloon') this.drawBalloon(P, F + 1, rT1, L);
    // hips
    const longCoat = lk.top === 'coat' || lk.top === 'dress' || lk.top === 'kimono';
    const hc = longCoat ? C_.top : C_.bot;
    row(rHip, '█', hc);
    if (lk.top === 'dress' || lk.bottom === 'skirt' || lk.bottom === 'pleat') { P(-1, rHip, '▗', hc); P(F + 1, rHip, '▖', hc); }
    // legs
    const lc = (lk.bottom === 'pants' || lk.bottom === 'long') && !longCoat ? C_.bot : C_.leg;
    const lL = 0, lR = F;
    for (let r = rHip + 1; r < rFeet; r++) {
      const last = r === rFeet - 1;
      P(lL, r, last && sw > 0 ? '▀' : '█', lc); P(lR, r, last && sw < 0 ? '▀' : '█', lc);
    }
    if (sw <= 0) P(lL, rFeet, '▀', C_.shoe); else P(lL, rFeet - 1, '▄', C_.shoe, lc);
    if (sw >= 0) P(lR, rFeet, '▀', C_.shoe); else P(lR, rFeet - 1, '▄', C_.shoe, lc);
    if (this.hold === 'cane') for (let r = rT1; r <= rFeet; r++) P(F + 2, r, '│', L(hx('#6a4426')));
  }

  drawItem(P, x, y, L, up) {
    const h = this.hold, c = L(this.holdC);
    switch (h) {
      case 'cig': P(x + 1, y, '·', hx('#ff7020', 255)); break;
      case 'food': P(x + 1, y, '▲', L(hx('#f4f4f4'))); P(x + 1, y + 1, '▀', L(hx('#1a1a1a'))); break; // onigiri
      case 'drink': P(x + 1, y, '▮', c); break;
      case 'boba': P(x + 1, y - 1, '╷', L(hx('#202020'))); P(x + 1, y, '▮', L(hx('#d8b890'))); break;
      case 'icecream': P(x + 1, y - 1, '●', L(this.foodC)); P(x + 1, y, '▼', L(hx('#d8a060'))); break;
      case 'crepe': P(x + 1, y - 1, '▄', L(hx('#ffffff'))); P(x + 1, y, '▼', L(hx('#e8c090'))); break;
      case 'toy': P(x + 1, y, '★', L(hx('#ffd040'))); break;
      case 'bag': P(x, y + 1, '▐', c); P(x + 1, y + 1, '▌', c); P(x, y + 2, '▝', c); P(x + 1, y + 2, '▘', c); break;
      case 'shopping': P(x, y + 1, '█', L(hx('#f0f0f0'))); P(x + 1, y + 1, '▌', L(hx('#dcdcdc'))); P(x, y + 2, '▀', L(hx('#e0e0e0'))); P(x, y, '▖', L(hx('#c0c0c0'))); break;
      case 'briefcase': P(x - 1, y + 1, '▄', L(hx('#3a2414'))); P(x, y + 1, '▄', L(hx('#3a2414'))); P(x - 1, y + 2, '▀', L(hx('#4a2c18'))); P(x, y + 2, '▀', L(hx('#4a2c18'))); break;
      case 'flowers': P(x + 1, y - 1, '✿', L(hx('#ff6090'))); P(x + 1, y, '▼', L(hx('#60a060'))); break;
      case 'camera': P(x, y, '▪', L(hx('#202020'))); break;
      case 'clutch': P(x, y + 1, '▄', L(this.look.packC)); P(x + 1, y + 1, '▖', L(this.look.packC)); P(x, y + 1, '▄', L(this.look.packC)); break;
      case 'suitcase': {
        const sc = c;
        P(x - 1, y, '╲', L(hx('#a0a0a0')));
        for (let r = 1; r <= 3; r++) { P(x - 4, y + r, '▐', sc); P(x - 3, y + r, '█', sc); P(x - 2, y + r, '▌', sc); }
        P(x - 3, y + 4, '•', L(hx('#202020'))); break;
      }
      case 'balloon': this.drawBalloon(P, x, y, L); break;
      case 'cane': for (let r = y; r < this.h; r++) P(x, r, '│', L(hx('#6a4426'))); P(x, y - 1, '╮', L(hx('#6a4426'))); break;
    }
  }
  drawBalloon(P, x, y, L) {
    const sway = Math.round(Math.sin(this.timer * 1.3 + this.id) * 0.6);
    for (let r = 1; r <= 5; r++) P(x + (r > 3 ? sway : 0), y - r, '│', L(hx('#d0d0d0')));
    const bc = withE(this.holdC, 70);
    P(x + sway, y - 6, '▀', bc); P(x + sway - 1, y - 7, '▐', bc); P(x + sway, y - 7, '█', bc); P(x + sway + 1, y - 7, '▌', bc);
    P(x + sway - 1, y - 8, '▗', bc); P(x + sway, y - 8, '▄', bc); P(x + sway + 1, y - 8, '▖', bc);
    P(x + sway, y - 7, '▘', withE(hx('#ffffff'), 80), bc);
  }
  drawUmbrella(P, hxp, rT0, L) {
    const c = this.umbC || hx('#d8e4ec');
    const top = -3;
    for (let r = top + 2; r <= rT0; r++) P(hxp, r, '│', L(hx('#8a8a8a')));
    const cc = this.clearUmb ? withE(scaleC(c, 0.75), 25) : L(c);
    const ch = this.clearUmb ? '▒' : '█';
    for (let i = -3; i <= 3; i++) P(hxp + i, top + 1, Math.abs(i) === 3 ? (i < 0 ? '▗' : '▖') : ch, cc);
    for (let i = -2; i <= 2; i++) P(hxp + i, top, Math.abs(i) === 2 ? (i < 0 ? '▗' : '▖') : '▄', cc);
    P(hxp - 4, top + 2, '▝', cc); P(hxp + 4, top + 2, '▘', cc);
    if (!this.clearUmb) for (const i of [-2, 0, 2]) P(hxp + i, top + 2, '▔', scaleC(cc, 0.6, 0));
    if (this.W.T.weather === 'snow') { for (let i = -1; i <= 1; i++) P(hxp + i, top - 1, '▄', L(hx('#ffffff'))); }
  }
  drawBubble(g) {
    if (!this.bubble) return;
    const text = this.bubble.text, tw = textWidth(text);
    const x = Math.round(this.x) - Math.floor(tw / 2) + 1, y = Math.round(this.y) - this.h - (this.hold === 'umbrella' ? 6 : 3);
    const bgc = hx('#f4f4f0', 70), fc = hx('#141414'), bc = hx('#c8c8c4', 40);
    const a = Math.min(1, this.bubble.t * 3);
    if (a < 0.3) return;
    g.text(x - 1, y - 1, '╭' + '─'.repeat(tw) + '╮', bc);
    g.put(x - 1, y, G('│'), bc); g.text(x, y, text, fc, bgc); g.put(x + tw, y, G('│'), bc);
    g.text(x - 1, y + 1, '╰' + '─'.repeat(tw) + '╯', bc);
    g.put(Math.round(this.x) + 1, y + 1, G('┬'), bc); g.put(Math.round(this.x) + 1, y + 2, G('╵'), bc);
  }
}

// a dog that follows its owner on a leash
class Dog {
  constructor(W, owner) {
    this.W = W; this.owner = owner; owner.dog = this;
    this.x = owner.x + owner.dir * 5; this.y = owner.y; this.ph = 0;
    this.kind = pick(['shiba', 'shiba', 'poodle', 'dachs', 'pug', 'husky']);
    this.c = hx({ shiba: '#d08a40', poodle: '#e8dcc8', dachs: '#7a4a2a', pug: '#d8c09a', husky: '#a0a4a8' }[this.kind]);
    this.dead = false; this.sniff = 0;
  }
  update(dt, t) {
    const o = this.owner;
    if (o.dead) { this.dead = true; return; }
    const tx = o.x + o.dir * 6;
    if (this.sniff > 0) this.sniff -= dt; else if (chance(dt / 8)) this.sniff = rnd(0.5, 2);
    const d = tx - this.x;
    if (this.sniff <= 0 || Math.abs(d) > 9) { this.x += clamp(d, -1, 1) * Math.min(Math.abs(d), (o.speed + 2) * dt * 1.2); this.ph += Math.abs(d) > 0.3 ? dt * 10 : 0; }
    this.y = o.y + 1 > this.W.L.walkBot ? o.y : o.y + 1;
    this.dir = o.dir;
  }
  draw(g, t) {
    const c = scaleC(this.c, clamp(0.45 + 0.5 * this.W.light[clamp(Math.round(this.x), 0, this.W.L.W - 1)], 0.45, 1.2), 0);
    const x = Math.round(this.x), y = Math.round(this.y), f = this.dir < 0;
    const leg = Math.floor(this.ph) % 2;
    const cells = [];
    const P = (dx, dy, ch, fc, b) => cells.push([dx, dy, ch, fc, b]);
    // body 4 wide, 3 tall, facing right
    const dk = scaleC(c, 0.7, 0);
    if (this.kind === 'dachs') { P(-1, -1, '▄', c); P(0, -1, '▄', c); P(1, -1, '▄', c); P(2, -1, '▄', c); P(3, -2, '▄', c); P(3, -1, '█', c); P(4, -1, '▖', dk); P(-2, -2, '╲', c); }
    else {
      P(0, -1, '▄', c); P(1, -1, '▄', c); P(2, -1, '▄', c); P(3, -2, '▟', c); P(4, -2, '▖', c); P(3, -1, '▀', c); P(-1, -2, this.kind === 'shiba' || this.kind === 'husky' ? '◝' : '╲', c);
      if (this.kind === 'poodle') { P(3, -3, '▄', c); P(-1, -2, '●', c); }
      if (this.kind === 'pug') { P(4, -2, '▖', hx('#202020')); }
      P(3, -2, '▟', c);
    }
    P(0, 0, leg ? '▘' : '▝', dk); P(2, 0, leg ? '▝' : '▘', dk);
    for (const [dx, dy, ch, fc, b] of cells) g.put(f ? x + 3 - dx : x + dx, y + dy, G(f ? mirrorCh(ch) : ch), fc, b);
    // leash
    const o = this.owner;
    const hx0 = Math.round(o.x) + (o.dir > 0 ? 2 : -1), hy0 = Math.round(o.y) - o.h + 1 + o.h - 5;
    const nx = f ? x : x + 3, ny = y - 2;
    const d = this.W.dots;
    d.line(hx0 * 2 + 1, hy0 * 4 + 2, nx * 2 + 1, ny * 4 + 2, hx('#c03030'), 255);
  }
}

// ---------- small particle effects -------------------------------------------------
class Smoke {
  constructor(x, y, dir) { this.x = x; this.y = y; this.vx = dir * 0.3 + rnd(-0.4, 0.6); this.vy = -rnd(1.2, 2.4); this.t = 0; this.life = rnd(1.8, 3.5); }
  update(dt) { this.t += dt; this.x += this.vx * dt + Math.sin(this.t * 3 + this.life) * 0.02; this.y += this.vy * dt; this.vy *= 0.995; return this.t < this.life; }
  draw(g, d) {
    const a = 1 - this.t / this.life, v = Math.floor(90 + 80 * a);
    if (this.t < 0.6) d.plot(this.x * 2, this.y * 4, C(v, v, v + 10, 0), 255);
    else g.put(this.x, this.y, G(a > 0.6 ? '°' : a > 0.3 ? '~' : '·'), C(v, v, v + 8, 0));
  }
}
class Steam {
  constructor(x, y) { this.x = x + rnd(-1, 1); this.y = y; this.t = 0; this.life = rnd(1, 2.4); this.vx = rnd(-0.3, 0.3); }
  update(dt) { this.t += dt; this.y -= dt * 1.6; this.x += this.vx * dt + Math.sin(this.t * 4) * 0.03; return this.t < this.life; }
  draw(g, d) { const a = 1 - this.t / this.life, v = Math.floor(120 + 100 * a); g.put(this.x, this.y, G(a > 0.6 ? '§' : a > 0.3 ? '~' : '˜'), C(v, v, v, 30 * a)); }
}
class Note {
  constructor(x, y, dir) { this.x = x; this.y = y; this.t = 0; this.life = rnd(1.4, 2.4); this.ch = pick(['♪', '♫', '♬', '♩']); this.c = hsl(rnd(0, 360), 0.8, 0.7, 180); this.vx = rnd(-0.6, 0.6); }
  update(dt) { this.t += dt; this.y -= dt * 1.5; this.x += this.vx * dt + Math.sin(this.t * 5) * 0.05; return this.t < this.life; }
  draw(g) { const a = 1 - this.t / this.life; g.put(this.x, this.y, G(this.ch), scaleC(this.c, 0.4 + 0.6 * a, 180 * a)); }
}
class Flash {
  constructor(x, y) { this.x = x; this.y = y; this.t = 0; }
  update(dt) { this.t += dt; return this.t < 0.18; }
  draw(g) {
    for (let j = -3; j <= 3; j++) for (let i = -6; i <= 6; i++) { const d = Math.sqrt((i / 2) ** 2 + j * j); if (d < 3.5) g.light(this.x + i, this.y + j, hx('#ffffff'), (1 - d / 3.5) * 0.8); }
    g.put(this.x, this.y, G('✦'), hx('#ffffff', 255));
  }
}
class Spark { constructor() { this.t = 1; } update() { return false; } draw() { } }

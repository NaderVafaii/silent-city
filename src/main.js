// ============================================================================
//  main.js — the world: generation, simulation, effects, render loop
// ============================================================================

class World {
  constructor(cols, rows, seed, over = {}) {
    this.seed = seed;
    R = mulberry32(seed);
    const L = this.L = makeLayout(cols, rows);
    const T = this.T = makeTheme(over);
    T.beamK = T.time === 'day' ? 0 : T.time === 'dusk' ? 0.6 : 1;
    this.sg = new Grid(cols, rows); this.g = new Grid(cols, rows); this.dots = new Dots(this.g);
    for (const k of ['decor', 'props', 'fgProps', 'doors', 'ashtrays', 'vending', 'benches', 'touts', 'cooks', 'steamVents', 'smokeVents',
      'lightSpill', 'litWindows', 'lamps', 'busQueue', 'fx', 'people', 'vehicles', 'cyclists', 'dogs', 'buildings', 'avLights', 'adSlots']) this[k] = [];
    const S = (k) => subSeed(this, k);
    S('sky'); genSky(this);
    S('skyline'); genSkyline(this);
    S('viaduct'); if (T.train) genViaduct(this);
    S('city'); genCity(this);
    S('podspace'); genPodspace(this);
    S('ground'); genGround(this);
    S('poles'); genPoles(this);
    S('trees'); genTrees(this);
    S('signals'); genSignals(this);
    S('bus'); genBusStop(this);
    S('light'); bakeLight(this);
    S('ascii'); bakeAscii(this);
    S('life'); this.decor.push(new WindowLife(this));
    S('weather'); this.weather = new Weather(this);
    // runtime randomness from here on (people, cars)
    R = Math.random;
    this.signal = makeSignal();
    this.t = 0;
    this.spawnT = { far: rnd(0, 2), near: rnd(0, 2), people: 0, cyc: rnd(3, 10), fg: rnd(8, 20), bus: rnd(20, 45), hail: rnd(15, 40), train: rnd(4, 15) };
    this.populate();
  }

  // ---------------------------------------------------------------------------
  populate() {
    const L = this.L;
    const n = Math.floor(L.W / 10 * this.T.crowd);
    for (let i = 0; i < n; i++) {
      const p = this.spawnPerson({ x: rnd(0, L.W) });
      if (p && chance(0.25) && p.kind !== 'child') p.setStand(rnd(2, 15), pick(['phone', 'look']));
    }
    // smokers at ashtrays
    for (const a of this.ashtrays) for (let k = 0; k < irnd(0, 3); k++) {
      const p = this.addPerson(new Person(this, { kind: 'adult', x: a.x - 3 + k * 5 + rnd(-1, 1), y: a.gy - irnd(0, 1), dir: k % 2 ? -1 : 1, hold: 'cig' }));
      p.setStand(rnd(10, 60), 'smoke');
    }
    // touts in front of izakaya / karaoke
    for (const tt of this.touts) if (chance(0.7) && this.T.time !== 'dusk' || chance(0.4)) {
      const lk = makeLook('adult', this.T); lk.top = 'apron'; lk.topC = hx(pick(['#1a1a2a', '#202020', '#3a2010'])); lk.topC2 = hx('#f0f0f0'); lk.hat = null;
      const p = this.addPerson(new Person(this, { kind: 'adult', look: lk, x: tt.x, y: L.walkTop + 2, dir: chance(0.5) ? 1 : -1, hold: 'none' }));
      p.setStand(1e9, 'tout'); p.tout = true;
    }
    // takoyaki cooks
    for (const c of this.cooks) this.decor.push(new Cook(this, c.x, c.y));
    // a busker
    if (chance(0.45)) {
      const bx = irnd(10, L.W - 20);
      if (Math.abs(bx - this.cw.x) > 30) {
        const p = this.addPerson(new Person(this, { kind: 'adult', x: bx, y: L.walkTop + 1, dir: 1, hold: 'none' }));
        p.setStand(1e9, 'busk'); p.busk = true; p.look.phones = null;
      }
    }
    // initial cars
    for (const lane of ['far', 'near']) {
      let x = rnd(-20, 30);
      while (x < L.W) {
        const v = this.spawnVehicle(lane, true);
        if (!v) break;
        if (lane === 'far') v.x = x; else v.x = L.W - x - v.w;
        x += v.w + rnd(15, 80);
      }
    }
    for (let i = 0; i < irnd(0, 3); i++) { const c = new Cyclist(this); c.x = rnd(0, L.W); this.cyclists.push(c); }
  }

  addPerson(p) { this.people.push(p); if (p.hold === 'leash') this.dogs.push(new Dog(this, p)); return p; }

  spawnPerson(o = {}) {
    const L = this.L, T = this.T;
    const dir = o.dir || (chance(0.5) ? 1 : -1);
    const x = o.x !== undefined ? o.x : dir > 0 ? -rnd(4, 10) : L.W + rnd(4, 10);
    const y = o.y !== undefined ? o.y : irnd(L.walkTop + 1, L.walkBot);
    const r = R();
    // groups
    if (!o.solo && r < 0.14) return this.spawnGroup(x, y, dir);
    if (!o.solo && r < 0.20) return this.spawnFamily(x, y, dir);
    const p = new Person(this, { x, y, dir });
    if ((T.time === 'late' || T.time === 'night') && chance(0.06) && p.kind === 'adult') { p.mood = 'drunk'; p.look.top = 'suit'; p.look.topC = hx('#22283a'); p.look.tie = hx('#c02030'); p.speed *= 0.7; p.hold = 'none'; }
    else if (chance(0.08) && p.kind === 'adult') { p.mood = 'tourist'; p.hold = pick(['camera', 'suitcase', 'camera', p.hold]); p.look.back = chance(0.5) ? 'pack' : p.look.back; }
    this.addPerson(p);
    this.assignGoal(p);
    return p;
  }
  spawnGroup(x, y, dir) {
    const n = irnd(2, 3), speed = rnd(3, 4.6), ps = [];
    const teen = chance(0.4);
    for (let i = 0; i < n; i++) {
      const p = new Person(this, { kind: 'adult', x: x - dir * i * rnd(4, 6), y: clamp(y + (i % 2 ? 1 : -1) * (i ? 1 : 0), this.L.walkTop + 1, this.L.walkBot), dir, speed });
      if (teen && chance(0.6)) { p.look.top = 'sailor'; p.look.topC = hx('#1a2440'); p.look.tie = hx('#c02030'); p.look.bottom = 'pleat'; p.look.botC = hx('#1a2440'); p.look.fem = true; }
      p.group = ps; ps.push(p); this.addPerson(p);
    }
    ps.forEach((p) => (p.chatty = true));
    return ps[0];
  }
  spawnFamily(x, y, dir) {
    const speed = rnd(2.6, 3.6);
    const a = new Person(this, { kind: 'adult', x, y: clamp(y, this.L.walkTop + 1, this.L.walkBot - 1), dir, speed, hold: chance(0.3) ? 'shopping' : 'none' });
    const c = new Person(this, { kind: 'child', x: x + dir * 3, y: a.y + 1, dir, speed, hold: wpick([[3, 'none'], [1, 'balloon'], [1, 'icecream']]) });
    c.parent = a; a.child = c;
    this.addPerson(a); this.addPerson(c);
    if (chance(0.3)) { const b = new Person(this, { kind: 'adult', x: x - dir * 5, y: a.y - 1 < this.L.walkTop + 1 ? a.y : a.y - 1, dir, speed }); this.addPerson(b); }
    return a;
  }
  assignGoal(p) {
    const L = this.L, dir = p.dir;
    const ahead = (x) => (dir > 0 ? x > p.x + 4 : x < p.x - 4);
    const g = wpick([[50, 'pass'], [11, 'door'], [10, 'cross'], [6, 'stop'], [5, 'ash'], [3, 'vend'], [5, 'bus'], [2, 'hail']]);
    if (g === 'door') { const ds = this.doors.filter((d) => ahead(d.x)); if (ds.length) { const d = pick(ds); p.goal = { type: 'door', x: d.x, door: d.door }; } }
    else if (g === 'cross') { const cx = this.cw.x + irnd(2, this.cw.w - 4); if (ahead(cx)) p.goal = { type: 'cross', x: cx }; }
    else if (g === 'stop') p.goal = { type: 'stop', x: clamp(p.x + dir * rnd(20, 150), 4, L.W - 6), what: pick(['phone', 'look', 'phone', 'stretch']) };
    else if (g === 'ash' && p.kind === 'adult') { const as = this.ashtrays.filter((a) => ahead(a.x)); if (as.length) { const a = pick(as); p.goal = { type: 'ash', x: a.x + pick([-3, 4, -5, 6]) }; } }
    else if (g === 'vend') { const vs = this.vending.filter((v) => ahead(v.x + 4)); if (vs.length) { const v = pick(vs); p.goal = { type: 'vend', x: v.x + 4, vm: v }; } }
    else if (g === 'bus' && this.busStop && ahead(this.busStop.x)) p.goal = { type: 'bus', x: this.busStop.x - 3 - this.busQueue.length * 4 * (dir > 0 ? 1 : -1) * 0 + rnd(-2, 2) };
    if (p.goal && p.goal.type === 'cross' && p.group) p.goal = null;
  }

  spawnVehicle(lane, init) {
    const T = this.T;
    let kind = wpick([[10, 'sedan'], [6, 'kei'], [5, 'hatch'], [5, 'taxi'], [3, 'van'], [1.5, 'sports'], [1.2, 'truck'], [0.6, 'police'], [4.5, 'moto'],
      [0.35, 'ambulance'], [0.22, 'fire'], [T.time === 'dusk' ? 0.2 : 0.45, 'limo']]);
    // only one emergency vehicle on the street at a time
    if ((kind === 'ambulance' || kind === 'fire') && this.vehicles.some((o) => o.kind === 'ambulance' || o.kind === 'fire')) kind = 'sedan';
    if (T.time === 'late') kind = wpick([[4, 'taxi'], [3, kind]]);
    const v = new Vehicle(this, lane, kind);
    if (!init) {
      // keep distance from the last car in this lane
      const same = this.vehicles.filter((o) => o.lane === lane);
      const last = lane === 'far' ? same.reduce((m, o) => (!m || o.x < m.x ? o : m), null) : same.reduce((m, o) => (!m || o.x > m.x ? o : m), null);
      if (last) {
        if (lane === 'far' && last.x < v.x + v.w + 8) return null;
        if (lane === 'near' && last.x + last.w > v.x - 8) return null;
      }
    }
    this.vehicles.push(v);
    return v;
  }

  // ---------------------------------------------------------------------------
  update(dt) {
    const L = this.L, T = this.T;
    this.t += dt;
    const t = this.t;
    this.signal.update(dt);
    // spawn cars
    for (const lane of ['far', 'near']) {
      this.spawnT[lane] -= dt;
      if (this.spawnT[lane] <= 0) {
        const v = this.spawnVehicle(lane);
        this.spawnT[lane] = v ? rnd(1.2, T.time === 'late' ? 9 : 5.5) : 0.5;
      }
    }
    // buses
    this.spawnT.bus -= dt;
    if (this.spawnT.bus <= 0 && this.busStop) {
      const v = new Vehicle(this, 'far', 'bus');
      const same = this.vehicles.filter((o) => o.lane === 'far');
      if (!same.some((o) => o.x < v.x + v.w + 10)) {
        this.vehicles.push(v); this.spawnT.bus = rnd(40, 80);
        v.plan = { x: this.busStop.x + 10, dur: 6, onStop: (bus) => this.busArrive(bus) };
      } else this.spawnT.bus = 1;
    }
    // taxi hail
    this.spawnT.hail -= dt;
    if (this.spawnT.hail <= 0 && !this.hailer) {
      this.spawnT.hail = rnd(20, 50);
      const c = this.people.filter((p) => p.state === 'walk' && p.kind === 'adult' && !p.group && !p.child && p.x > L.W * 0.3 && p.x < L.W - 20 && Math.abs(p.x - this.cw.x) > 30 && Math.abs(p.x - (this.busStop ? this.busStop.x : -999)) > 30);
      if (c.length) { const p = pick(c); p.state = 'hail'; p.y = L.walkBot; p.act = 40; this.hailer = p; p.say(pick(['タクシー!', 'TAXI!', 'すみません!'])); }
    }
    if (this.hailer) {
      const h = this.hailer;
      if (h.dead || h.state !== 'hail') this.hailer = null;
      else {
        h.act -= dt; if (h.act < 0) { h.leave(); this.hailer = null; }
        for (const v of this.vehicles) if (v.kind === 'taxi' && v.v.vacant && v.lane === 'far' && !v.plan && v.front() < h.x - 14 && v.front() > h.x - 90) {
          v.plan = { x: h.x + 6, dur: 3.5, onStop: (tx) => { tx.blinker = 1; h.state = 'board'; h.act = 1.2; h.view = 'front'; setTimeout(() => { tx.v.vacant = false; }, 1200); } };
          v.blinker = 1; break;
        }
      }
    }
    // spawn people
    const target = Math.floor(L.W / 10 * T.crowd);
    this.spawnT.people -= dt;
    if (this.spawnT.people <= 0) {
      this.spawnT.people = rnd(0.3, 1.4) * (this.people.length > target ? 4 : 1);
      if (this.people.length < target * 1.15) {
        if (chance(0.12) && this.doors.length) { const d = pick(this.doors); const p = this.spawnPerson({ x: d.x, y: L.walkTop + 1, solo: true }); d.door.pass(); if (p) { p.goal = null; } }
        else this.spawnPerson();
      }
    }
    // people coming across from our side when the light is green
    if (this.signal.ped === 'g' && this.signal.t < 0.05 && !this.crossSpawned) {
      this.crossSpawned = true;
      for (let i = 0; i < irnd(1, 4); i++) {
        const p = new Person(this, { x: this.cw.x + irnd(1, this.cw.w - 4), y: L.H + 11 + i * 3, dir: 1, view: 'back' });
        p.state = 'cross'; p.crossDir = -1; p.lane = irnd(0, 3); p.view = 'back';
        if (p.hold === 'leash' || p.hold === 'suitcase') p.hold = 'none';
        this.addPerson(p);
      }
    }
    if (this.signal.ped !== 'g') this.crossSpawned = false;
    // foreground passersby on our sidewalk
    this.spawnT.fg -= dt;
    if (this.spawnT.fg <= 0) {
      this.spawnT.fg = rnd(10, 25);
      const dir = chance(0.5) ? 1 : -1;
      const p = new Person(this, { x: dir > 0 ? -6 : L.W + 6, y: L.H - 1, dir, kind: 'adult' });
      p.fg = true; p.speed *= 1.3;
      this.addPerson(p);
    }
    // cyclists
    this.spawnT.cyc -= dt;
    if (this.spawnT.cyc <= 0) { this.spawnT.cyc = rnd(6, 20); this.cyclists.push(new Cyclist(this)); }
    // train
    if (this.viaduct) {
      this.spawnT.train -= dt;
      if (this.spawnT.train <= 0 && !this.train) { this.train = new Train(this); this.spawnT.train = rnd(25, 60); }
      if (this.train) { this.train.update(dt); if (this.train.dead) this.train = null; }
    }
    // simulate
    for (const p of this.people) p.update(dt, t);
    this.groupChat(dt);
    for (const d of this.dogs) d.update(dt, t);
    for (const c of this.cyclists) c.update(dt);
    // vehicles with car following
    for (const lane of ['far', 'near']) {
      const vs = this.vehicles.filter((v) => v.lane === lane).sort((a, b) => (lane === 'far' ? b.x - a.x : a.x - b.x));
      for (let i = 0; i < vs.length; i++) vs[i].update(dt, t, i > 0 ? vs[i - 1] : null);
    }
    // doors: people walking right past glass doors trigger auto doors sometimes
    this.people = this.people.filter((p) => !p.dead);
    this.dogs = this.dogs.filter((d) => !d.dead);
    this.vehicles = this.vehicles.filter((v) => !v.dead);
    this.cyclists = this.cyclists.filter((c) => !c.dead);
    this.fx = this.fx.filter((f) => f.update(dt));
    // vents
    for (const s of this.steamVents) if (chance(dt * (s.man ? 2.5 : 4))) this.fx.push(new Steam(s.x + rnd(-1, 1), s.y));
    for (const s of this.smokeVents) if (chance(dt * 9)) this.fx.push(new Smoke(s.x + rnd(-2, 2), s.y, 1));
    this.weather.update(dt);
  }

  groupChat(dt) {
    for (const p of this.people) {
      if (p.tout) { if (!p.bubble && chance(dt / 6)) p.say(pick(SAY.tout)); if (p.state === 'stand') p.dir = Math.sin(this.t * 0.3 + p.id) > 0 ? 1 : -1; }
      if (p.chatty && p.group && !p.bubble && chance(dt / 7) && !p.group.some((q) => q.bubble)) p.say(pick(SAY.chat));
      if (p.group && p.state === 'walk') { const lead = p.group[0]; if (lead !== p && !lead.dead) { p.dir = lead.dir; p.speed = lead.speed; if (lead.state !== 'walk' && Math.abs(p.x - lead.x) < 8) { p.setStand(lead.act || 3, 'look'); } } }
      if (p.child && !p.child.dead) { const c = p.child; c.dir = p.dir; c.speed = p.speed; c.state = p.state === 'walk' ? 'walk' : 'stand'; c.act = 1; c.x = p.x + p.dir * 3; }
      if (p.state === 'stand' && p.stand === 'smoke' && !p.bubble && chance(dt / 30)) p.say(pick(SAY.smoke));
      if (p.busk && chance(dt * 1.5)) this.fx.push(new Note(p.x + 2, p.y - 7, 1));
    }
  }

  busArrive(bus) {
    bus.doorOpen = true;
    const L = this.L;
    const doorX = bus.dir > 0 ? bus.x + bus.v.doors[0] : bus.x + bus.w - bus.v.doors[0];
    const q = this.busQueue.splice(0);
    q.forEach((p, i) => { if (!p.dead) { p.state = 'walk'; p.goal = { type: 'boardgo', x: doorX }; p.dir = doorX > p.x ? 1 : -1; p.speed = p.baseSpeed; p.boardBus = bus; } });
    for (let i = 0; i < irnd(0, 3); i++) setTimeout(() => { const p = this.spawnPerson({ x: doorX + rnd(-1, 1), y: L.walkBot, solo: true }); if (p) p.goal = null; }, 600 + i * 700);
    setTimeout(() => { bus.doorOpen = false; }, 5200);
  }

  // ---------------------------------------------------------------------------
  render(t, dt) {
    const g = this.g, L = this.L;
    g.copyFrom(this.sg);
    drawSkyAnim(this, g, t, dt);
    if (this.train) this.train.draw(g, t);
    for (const d of this.decor) d.draw(g, t, dt);
    drawWires(this, g, t);
    if (this.T.wet) this.drawReflections(g, t);
    for (const v of this.vehicles) v.drawBeam(g, t);
    // depth-sorted entities
    const ents = [];
    for (const p of this.props) ents.push([p.y, 0, p]);
    for (const p of this.people) ents.push([Math.round(p.y) + (p.fg ? 100 : 0), 1, p]);
    for (const d of this.dogs) ents.push([Math.round(d.y) + 0.5, 1, d]);
    for (const c of this.cyclists) ents.push([c.y, 2, c]);
    for (const v of this.vehicles) ents.push([v.base, 3, v]);
    ents.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const [, k, e] of ents) {
      if (k === 0) e.draw(g, t); else e.draw(g, t);
    }
    for (const f of this.fgProps) f.draw(g, t);
    for (const f of this.fx) f.draw(g, this.dots);
    this.weather.draw(g, t);
    for (const p of this.people) if (p.bubble) p.drawBubble(g);
    // siren wash
    if (this.siren > 0) { this.siren -= dt; }
  }

  drawReflections(g, t) {
    // wet asphalt: every column of the street front is smeared into a vertical
    // streak of light (strongest for neon), drawn with ASCII rain-streak chars
    const L = this.L, W_ = L.W;
    if (!this.refl || this.refl.length !== W_ * 4) this.refl = new Float32Array(W_ * 4);
    const cl = this.refl;
    const y1 = L.base - 1, y0 = Math.max(0, L.base - 34);
    for (let x = 0; x < W_; x++) {
      let r = 0, gg = 0, b = 0, w = 0;
      for (let sy = y1; sy >= y0; sy--) {
        const si = sy * W_ + x, wgt = 1 - (y1 - sy) / (y1 - y0 + 6);
        const fg = g.fg[si], bg = g.bg[si];
        const fe = g.ch[si] ? cE(fg) / 255 : 0, be = cE(bg) / 255;
        const e1 = fe * fe * 0.6 * wgt, e2 = be * be * wgt;
        r += cR(fg) * e1 + cR(bg) * e2; gg += cG(fg) * e1 + cG(bg) * e2; b += cB(fg) * e1 + cB(bg) * e2; w += e1 + e2;
      }
      const o = x * 4;
      if (w > 0.001) { cl[o] = r / w; cl[o + 1] = gg / w; cl[o + 2] = b / w; } else { cl[o] = cl[o + 1] = cl[o + 2] = 0; }
      cl[o + 3] = w;
    }
    const span = L.roadBot - L.roadTop + 3;
    const RAMP = ['.', ':', '¦', '|', '│'];
    const dayK = this.T.time === 'day' ? 0.35 : 1; // daylight washes most of the reflection out
    for (let y = L.roadTop + 1; y <= L.roadBot; y++) {
      const d = y - L.roadTop;
      const fade = Math.pow(1 - d / span, 1.1);
      for (let x = 0; x < W_; x++) {
        const xl = (x > 0 ? x - 1 : x) * 4, xr = (x < W_ - 1 ? x + 1 : x) * 4, o = x * 4;
        const w = cl[o + 3] * 0.6 + (cl[xl + 3] + cl[xr + 3]) * 0.2;
        if (w < 0.06) continue;
        // broken, slowly drifting ripples
        const n = noise1(x * 0.9 + y * 7.3 + t * 0.7) * 0.5 + noise1(y * 2.1 - t * 1.6 + x * 0.13) * 0.5;
        const k = fade * clamp(0.6 + n * 0.9, 0, 1.3);
        if (k <= 0.03) continue;
        const lv = Math.min(1, w / 2.2) * k * dayK;
        if (lv < 0.025) continue;
        const cr = (cl[o] * 2 + cl[xl] + cl[xr]) * 0.25, cg = (cl[o + 1] * 2 + cl[xl + 1] + cl[xr + 1]) * 0.25, cb = (cl[o + 2] * 2 + cl[xl + 2] + cl[xr + 2]) * 0.25;
        const i = y * W_ + x;
        g.bg[i] = withE(addC(g.bg[i], C(cr, cg, cb), lv * 0.55), Math.max(cE(g.bg[i]), lv * 90));
        if (lv > 0.06 && (g.ch[i] === 0 || (cE(g.fg[i]) < 30 && lum(g.fg[i]) < 0.42))) {
          const ri = Math.min(RAMP.length - 1, Math.floor(lv * 5 + (hash1(x * 31 + y * 17) * 0.5 + 0.5) * 1.5));
          g.ch[i] = G(RAMP[ri]);
          const kk = 0.35 + lv * 0.9;
          g.fg[i] = C(Math.min(255, cr * kk + 12), Math.min(255, cg * kk + 12), Math.min(255, cb * kk + 16), Math.min(170, 40 + lv * 160));
        }
      }
    }
    // puddles on the sidewalk
    for (const pd of this.puddles) for (let i = 0; i < pd.w; i++) {
      const x = pd.x + i, sy = L.base - 2 - (pd.y - L.walkTop) * 2;
      if (x < 0 || x >= W_ || sy < 0) continue;
      const si = sy * W_ + x, bg = g.bg[si], fg = g.fg[si];
      const e = cE(bg) / 255 + (g.ch[si] ? cE(fg) / 255 * 0.5 : 0);
      const c = e > 0.1 ? mixC(bg, fg, 0.4) : hx('#20242e');
      const k = (0.3 + 0.12 * Math.sin(t * 2 + i)) * (i === 0 || i === pd.w - 1 ? 0.5 : 1);
      g.tintBg(x, pd.y, c, k, 0);
      if ((i + Math.floor(t * 3)) % 4 === 0) { g.put(x, pd.y, G('~'), scaleC(c, 0.8, 0)); }
    }
  }
}

// ---------------------------------------------------------------------------
// people at the shop counters & bus stop sign & cook
class Cook {
  constructor(W, x, y) { this.W = W; this.x = x; this.y = y; this.lk = makeLook('adult', W.T); this.ph = rnd(0, 5); }
  draw(g, t) {
    const x = this.x, y = this.y, lk = this.lk;
    g.text(x, y - 4, '▄▄', hx('#f0f0f0', 20));
    g.put(x, y - 3, G('█'), lk.hair); g.put(x + 1, y - 3, G('•'), hx('#202020'), lk.skin);
    g.text(x - 1, y - 2, '▐██▌', hx('#f0f0f0', 10));
    const flip = Math.floor((t + this.ph) * 2.5) % 3;
    g.put(x + 2 + (flip === 0 ? 1 : 0), y - 2 + (flip === 1 ? 1 : 0), G('╲'), hx('#c0c0c0'));
    if (flip === 2) g.put(x + 3, y - 3, G('●'), hx('#c06020', 60));
    g.text(x - 1, y - 1, '▐██▌', hx('#1a2a5a'));
  }
}

function genBusStop(W) {
  const L = W.L;
  let x = irnd(Math.floor(L.W * 0.1), Math.floor(L.W * 0.85));
  if (Math.abs(x - W.cw.x) < 45) x = (x + Math.floor(L.W * 0.45)) % (L.W - 20) + 10;
  if (W.poles.some((p) => Math.abs(p - x) < 4)) x += 6;
  if (!chance(0.75)) return;
  W.busStop = { x };
  const gy = L.walkBot - 1;
  addProp(W, x, gy, (g, t) => {
    for (let y = gy - 13; y <= gy; y++) g.put(x, y, G('┃'), hx('#9a9a9a'));
    g.text(x - 2, gy - 16, '▗▄▄▄▖', hx('#e02020', 60)); g.text(x - 2, gy - 15, '▐バス▌', hx('#ffffff', 120), hx('#e02020', 80)); g.text(x - 2, gy - 14, '▝▀▀▀▘', hx('#e02020', 60));
    g.text(x - 2, gy - 11, '▐   ▌', hx('#a0a0a0'), hx('#e8e8e0', 90)); g.text(x - 1, gy - 10, '時刻', hx('#202020'), hx('#e8e8e0', 90)); g.text(x - 2, gy - 9, '▐   ▌', hx('#a0a0a0'), hx('#e8e8e0', 90));
    g.text(x - 1, gy - 9, '...', hx('#404040'), hx('#e8e8e0', 90));
    g.text(x - 2, gy, '▄███▄', hx('#5a5a5a'));
  }, { tall: true });
  propBench(W, x + 4, gy);
  W.lightSpill.push({ x0: x - 2, x1: x + 3, c: hx('#e8e8e0'), k: 0.4 });
}

// elevated railway behind the buildings
function genViaduct(W) {
  const g = W.sg, L = W.L;
  const y = Math.max(4, L.gTop - irnd(12, 22));
  W.viaduct = { y };
  const c = hx('#2a2c34'), c2 = hx('#1c1e24'), lt = hx('#3a3c44');
  for (let x = 0; x < L.W; x++) {
    const put = (yy, ch, f, b) => { const i = yy * g.w + x; if (g.z[i] > Z_TRAIN) return; g.ch[i] = G(ch); g.fg[i] = f; if (b !== undefined) g.bg[i] = b; g.z[i] = Z_TRAIN; };
    put(y + 5, '▀', lt, c); put(y + 6, ' ', c, c); put(y + 7, '▄', c2, c2);
    if (x % 30 < 4) for (let yy = y + 8; yy < L.gTop + 4; yy++) put(yy, x % 30 === 0 || x % 30 === 3 ? '▐' : '█', c2, c2);
    if (x % 18 === 0) { for (let yy = y - 4; yy < y + 5; yy++) put(yy, '│', hx('#30323a')); put(y - 4, '┬', hx('#30323a')); }
    if (x % 18 !== 0 && x % 2 === 0) put(y - 3, '─', hx('#26282e'));
  }
}
class Train {
  constructor(W) {
    this.W = W; this.dir = chance(0.5) ? 1 : -1; this.n = irnd(5, 9); this.carW = 34;
    this.len = this.n * (this.carW + 1);
    this.x = this.dir > 0 ? -this.len - 5 : W.L.W + 5;
    this.v = rnd(30, 45); this.dead = false;
    this.stripe = hx(pick(['#30b050', '#f08020', '#f0c020', '#2080e0', '#e03050', '#80b030']), 30);
    this.seed = irnd(0, 1e6);
  }
  update(dt) { this.x += this.dir * this.v * dt; if ((this.dir > 0 && this.x > this.W.L.W + 5) || (this.dir < 0 && this.x + this.len < -5)) this.dead = true; }
  draw(g, t) {
    const y = this.W.viaduct.y;
    const body = hx('#b8bcc4'), dark = hx('#3a3c44'), win = hx('#f0ecd8', 0);
    for (let k = 0; k < this.n; k++) {
      const cx = Math.round(this.x) + k * (this.carW + 1);
      for (let i = 0; i < this.carW; i++) {
        const xx = cx + i; if (xx < 0 || xx >= g.w) continue;
        const nose = (k === 0 && i < 2 && this.dir < 0) || (k === this.n - 1 && i > this.carW - 3 && this.dir > 0);
        g.putZ(xx, y, G(nose ? '▄' : '▄'), scaleC(body, 0.5, 0), undefined, Z_TRAIN);
        const isWin = i % 6 > 0 && i % 6 < 5 && i > 1 && i < this.carW - 2;
        const h = hash1(this.seed + k * 97 + i);
        g.putZ(xx, y + 1, G(isWin ? (h > 0.5 ? '▄' : ' ') : '█'), isWin ? scaleC(hx('#202020'), 1, 0) : scaleC(body, 0.45, 0), isWin ? scaleC(win, 0.55, 110) : undefined, Z_TRAIN);
        g.putZ(xx, y + 2, G(isWin ? (h > 0.2 && h < 0.5 ? '█' : ' ') : '█'), isWin ? hx('#1a1a1a') : scaleC(body, 0.45, 0), isWin ? scaleC(win, 0.5, 100) : undefined, Z_TRAIN);
        g.putZ(xx, y + 3, G('▀'), this.stripe, scaleC(body, 0.4, 0), Z_TRAIN);
        g.putZ(xx, y + 4, G(i % 8 === 2 || i % 8 === 5 ? '◘' : '▀'), dark, undefined, Z_TRAIN);
      }
      if (k === (this.dir > 0 ? this.n - 1 : 0)) { const hx0 = this.dir > 0 ? cx + this.carW - 1 : cx; g.putZ(hx0, y + 2, G('●'), hx('#fff4d0', 255), undefined, Z_TRAIN); }
      // pantograph
      g.putZ(cx + 10, y - 1, G('◇'), hx('#505050'), undefined, Z_TRAIN);
      if (Math.random() < 0.02) g.putZ(cx + 10, y - 2, G('✦'), hx('#a0c0ff', 255), undefined, Z_TRAIN);
    }
  }
}

// ---------------------------------------------------------------------------
class Weather {
  constructor(W) {
    this.W = W; this.kind = W.T.weather; this.p = [];
    const L = W.L;
    const n = this.kind === 'rain' ? Math.floor(L.W * L.H / 55) : this.kind === 'snow' ? Math.floor(L.W * L.H / 120) : this.kind === 'sakura' ? Math.floor(L.W / 4) : 0;
    this.wind = this.kind === 'rain' ? rnd(-0.35, 0.35) : rnd(-1, 1);
    for (let i = 0; i < n; i++) this.p.push(this.spawn(true));
    this.splash = [];
  }
  spawn(init) {
    const L = this.W.L;
    if (this.kind === 'rain') return { x: rnd(-10, L.W + 10) * 2, y: init ? rnd(0, L.H * 4) : rnd(-20, 0), v: rnd(150, 230), l: irnd(3, 7) };
    if (this.kind === 'snow') return { x: rnd(0, L.W), y: init ? rnd(0, L.H) : -1, v: rnd(2, 5), ph: rnd(0, 6), s: chance(0.25) };
    // sakura
    const src = this.W.petalSources.length && chance(0.6) ? pick(this.W.petalSources) : null;
    return { x: src ? src.x + rnd(-src.r, src.r) : rnd(0, L.W), y: init ? rnd(0, L.H) : src ? src.y + rnd(-2, 2) : -1, v: rnd(1.5, 3.5), ph: rnd(0, 6), c: pick(['#ffb7d0', '#ffd6e6', '#ff9ac0', '#fff0f4']) };
  }
  update(dt) {
    const L = this.W.L;
    for (let i = 0; i < this.p.length; i++) {
      const q = this.p[i];
      if (this.kind === 'rain') {
        q.y += q.v * dt; q.x += q.v * this.wind * dt * 0.5;
        const groundY = (q.x % 7 < 3.5 ? L.H - 1 : L.walkTop + (Math.floor(q.x) % 6)) * 4;
        if (q.y > groundY && q.y > L.walkTop * 4) { if (chance(0.25)) this.splash.push({ x: q.x / 2, y: q.y / 4, t: 0 }); this.p[i] = this.spawn(false); }
      } else if (this.kind === 'snow') {
        q.y += q.v * dt; q.x += (Math.sin(this.W.t * 0.8 + q.ph) * 1.2 + this.wind) * dt;
        if (q.y > L.H) this.p[i] = this.spawn(false);
      } else {
        q.y += q.v * dt * 0.8; q.x += (Math.sin(this.W.t * 1.5 + q.ph) * 2 + this.wind * 2 + 1.5) * dt;
        if (q.y > L.H || q.x > L.W + 2) this.p[i] = this.spawn(false);
      }
    }
    this.splash = this.splash.filter((s) => (s.t += dt) < 0.25);
  }
  draw(g, t) {
    const d = this.W.dots;
    if (this.kind === 'rain') {
      const c1 = hx('#b4c4e4', 55), c2 = hx('#8494b8', 30);
      for (const q of this.p) for (let k = 0; k < q.l; k++) d.plot(q.x - this.wind * k * 1.2, q.y - k * 1.3, k < 2 ? c1 : c2, 255);
      for (const s of this.splash) g.put(s.x, s.y, G(s.t < 0.08 ? '˙' : s.t < 0.16 ? '◦' : '·'), hx('#c0d0ea', 60));
    } else if (this.kind === 'snow') {
      for (const q of this.p) { if (q.s) g.put(q.x, q.y, G(pick(['*', '❄', '*'])), hx('#f0f4ff', 60)); else d.plot(q.x * 2, q.y * 4, hx('#e8eeff', 60), 255); }
    } else if (this.kind === 'sakura') {
      for (const q of this.p) { const f = Math.floor(t * 4 + q.ph) % 3; g.put(q.x, q.y, G(['❀', '✿', '·'][f]), hx(q.c, 40)); }
    }
  }
}

// ============================================================================
//  app: canvas, sizing, loop, input
// ============================================================================
// live mode: the time of day follows the real local clock. Sunrise and sunset
// move with the season (about 6:40 / 16:30 in December, 4:30 / 19:00 in June).
function liveTime(d = new Date()) {
  const doy = (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5;
  const sunset = 17.8 + 1.2 * Math.cos((doy - 172) / 365.25 * 2 * Math.PI), sunrise = 24 - sunset - 0.8;
  const h = d.getHours() + d.getMinutes() / 60;
  if (h >= sunrise + 0.6 && h < sunset - 0.6) return 'day';
  if (h >= sunrise - 0.6 && h < sunrise + 0.6) return 'dusk'; // dawn
  if (h >= sunset - 0.6 && h < sunset + 0.7) return 'dusk';
  if (h >= sunset + 0.7) return 'night';
  return 'late'; // after midnight
}
const pad2 = (n) => String(n).padStart(2, '0');

const TIME_LABEL = { day: ['昼', 'day'], dusk: ['黄昏', 'dusk'], night: ['夜', 'night'], late: ['深夜', 'late night'] };
const WX_LABEL = { clear: ['晴れ', 'clear'], rain: ['雨', 'rain'], snow: ['雪', 'snow'], sakura: ['桜', 'sakura'] };
const App = {
  zoomStep: 0, paused: false, over: {},
  init() {
    this.canvas = document.getElementById('c');
    try { this.r = new Renderer(this.canvas); }
    catch (e) { document.getElementById('err').style.display = 'block'; console.error(e); return; }
    const params = new URLSearchParams(location.search);
    this.fixedSeed = params.get('seed');
    if (TIMES.includes(params.get('time'))) this.over.time = params.get('time');
    if (WEATHERS.includes(params.get('weather'))) this.over.weather = params.get('weather');
    let stored = null; try { stored = localStorage.getItem('silentcity.live'); } catch (e) { /* private mode */ }
    this.live = params.get('live') !== null ? params.get('live') !== '0' : !this.over.time && stored === '1';
    if (this.live) this.over.time = liveTime();
    // tv mode (the Android TV app and screen saver): no menu; the app's own
    // settings (tv.js) decide time, weather, zoom, quality and photos
    this.tv = params.get('tv') !== null && params.get('tv') !== '0';
    if (this.tv) { document.body.classList.add('tv'); TVApp.pre(this, params); }
    // in live mode, check the clock and move to the next part of the day when it comes
    setInterval(() => this.tickLive(), 1000);
    this.make(this.fixedSeed ? hashStr(this.fixedSeed) : this.newSeed());
    addEventListener('resize', () => { clearTimeout(this.rt); this.rt = setTimeout(() => this.make(this.world.seed), 250); });
    // every action works with the mouse (menu buttons) and the keyboard
    const act = {
      time: () => this.cycleTime(), weather: () => this.cycleWeather(), street: () => this.newStreet(), random: () => this.randomAll(), live: () => this.toggleLive(),
      zin: () => this.zoomBy(1), zout: () => this.zoomBy(-1), pause: () => this.togglePause(), full: () => this.toggleFull(), hide: () => this.toggleMenu(),
    };
    this.act = act;
    for (const b of document.querySelectorAll('#menu [data-act]')) {
      b.addEventListener('click', (e) => { e.stopPropagation(); act[b.dataset.act](); b.blur(); });
    }
    this.canvas.addEventListener('click', () => this.wake());
    this.canvas.addEventListener('dblclick', () => act.full());
    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (this.tv) { // the app in a browser: keys act like the remote; the screen saver takes none
        const rk = { arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right', enter: 'ok', ' ': 'ok', escape: 'back', backspace: 'back', m: 'menu', contextmenu: 'menu' }[k];
        if (rk && TVApp.remoteOn) { e.preventDefault(); this.remote(rk); }
        return;
      }
      const map = { t: 'time', w: 'weather', n: 'street', r: 'random', enter: 'random', l: 'live',
        '+': 'zin', '=': 'zin', '-': 'zout', '_': 'zout', ' ': 'pause', p: 'pause', f: 'full', h: 'hide',
        arrowup: 'time', arrowdown: 'weather', arrowright: 'street', arrowleft: 'live' }; // arrows: a TV remote's d-pad
      const a = map[k];
      if (!a) return;
      e.preventDefault();
      this.flash(a); act[a]();
    });
    const fsEv = () => this.syncMenu();
    document.addEventListener('fullscreenchange', fsEv); document.addEventListener('webkitfullscreenchange', fsEv);
    this.last = performance.now();
    requestAnimationFrame((ts) => this.frame(ts));
    if (this.tv) TVApp.post();
  },
  // a TV remote key from the Android app: up down left right ok menu back.
  // Returns true if the page used it (an unused back closes the app).
  remote(k) { return TVApp.key(k); },
  newSeed() { return (Math.random() * 2 ** 32) >>> 0; },
  // fade out, rebuild, fade in
  transition(fn) {
    if (this.busy) return;
    this.busy = true;
    this.canvas.classList.add('fade');
    setTimeout(() => { fn(); this.canvas.classList.remove('fade'); this.busy = false; }, 280);
  },
  cycleTime() {
    const cur = this.world.T.time;
    this.setLive(false); // choosing a time by hand leaves live mode
    this.over.time = TIMES[(TIMES.indexOf(cur) + 1) % TIMES.length];
    this.transition(() => this.make(this.world.seed));
  },
  setLive(on) {
    this.live = on;
    try { localStorage.setItem('silentcity.live', on ? '1' : '0'); } catch (e) { /* private mode */ }
    this.syncMenu();
  },
  toggleLive() {
    this.setLive(!this.live);
    if (this.live && this.world.T.time !== liveTime()) { this.over.time = liveTime(); this.transition(() => this.make(this.world.seed)); }
  },
  tickLive() {
    if (!this.world) return;
    if (this.live && !this.hidden) {
      const lt = liveTime();
      if (lt !== this.world.T.time && !this.busy) { this.over.time = lt; this.transition(() => this.make(this.world.seed)); }
    }
    const el = document.getElementById('vLive'), d = new Date();
    if (el) el.textContent = this.live ? 'live ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) : 'live';
  },
  cycleWeather() {
    const cur = this.world.T.weather;
    this.over.weather = WEATHERS[(WEATHERS.indexOf(cur) + 1) % WEATHERS.length];
    this.transition(() => this.make(this.world.seed));
  },
  newStreet() { // new shops & people, keep the time and weather
    this.over = { time: this.world.T.time, weather: this.world.T.weather };
    this.transition(() => this.make(this.newSeed()));
  },
  randomAll() { this.over = this.tv ? TVApp.over() : this.live ? { time: liveTime() } : {}; this.transition(() => this.make(this.newSeed())); },
  // zoom moves the cell size in whole device pixels, so every step is visible
  cellSize(step) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), vw = innerWidth, vh = innerHeight;
    const H = Math.round(vh * dpr), Wd = Math.round(vw * dpr);
    const base = Math.max(5, Math.round(clamp(vh / 112, 6, 13) * dpr));
    const lo = Math.max(4, Math.round(5 * dpr)), hi = Math.max(lo, Math.min(Math.floor(H / 70), Math.floor(Wd / 180 / 0.55)));
    const chd = clamp(base + step * Math.max(1, Math.round(base * 0.1)), lo, hi);
    return { chd, base, dpr, H, Wd };
  },
  zoomBy(d) {
    const cur = this.cellSize(this.zoomStep).chd;
    let s = this.zoomStep + d;
    for (let i = 0; i < 6 && this.cellSize(s).chd === cur; i++) s += d; // skip steps that change nothing
    if (this.cellSize(s).chd === cur) return;
    this.zoomStep = s; this.make(this.world.seed);
  },
  togglePause() { this.paused = !this.paused; this.syncMenu(); },
  isFull() { return !!(document.fullscreenElement || document.webkitFullscreenElement); },
  toggleFull() {
    const d = document, el = d.documentElement;
    if (!this.isFull()) (el.requestFullscreen || el.webkitRequestFullscreen || (() => {})).call(el);
    else (d.exitFullscreen || d.webkitExitFullscreen || (() => {})).call(d);
  },
  toggleMenu() { document.getElementById('menu').classList.toggle('mini'); this.wake(); },
  wake() { if (window.__wake) window.__wake(); },
  flash(a) { for (const b of document.querySelectorAll(`#menu [data-act="${a}"]`)) { b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 220); } this.wake(); },
  syncMenu() {
    if (!this.world) return;
    const T = this.world.T, $ = (id) => document.getElementById(id);
    const tl = TIME_LABEL[T.time], wl = WX_LABEL[T.weather];
    $('vTime').textContent = tl[0] + ' ' + tl[1];
    $('vWx').textContent = wl[0] + ' ' + wl[1];
    const cs = this.cellSize(this.zoomStep);
    $('vZoom').textContent = Math.round(100 * cs.chd / cs.base) + '%';
    $('vPause').textContent = this.paused ? 'play' : 'pause';
    $('vFull').textContent = this.isFull() ? 'exit fullscreen' : 'fullscreen';
    $('seed').textContent = '#' + this.world.seed.toString(36);
    $('mLive').classList.toggle('on', !!this.live);
    this.tickLive();
  },
  make(seed) {
    const vw = innerWidth, vh = innerHeight;
    const { chd: chd0, H, Wd: W } = this.cellSize(this.zoomStep);
    const chd = Math.max(5, chd0), cwd = Math.max(3, Math.round(chd * 0.55));
    const cols = Math.ceil(W / cwd), rows = Math.ceil(H / chd);
    this.r.setup(cols, rows, cwd, chd, W, H);
    this.canvas.style.width = vw + 'px'; this.canvas.style.height = vh + 'px';
    const t0 = performance.now();
    this.world = new World(cols, rows, seed, this.over);
    const T = this.world.T;
    this.r.glowK = T.glowK; this.r.grade = T.grade || [1, 0, 0, 0]; this.r.emK = T.emK; this.r.lite = !!this.lite;
    // warm up a few seconds so the street is alive from the first frame
    for (let i = 0; i < 40; i++) this.world.update(1 / 20);
    this.world.render(this.world.t, 0);
    this.syncMenu();
    console.log(`street ${cols}x${rows}, gen ${(performance.now() - t0).toFixed(0)}ms`);
  },
  frame(ts) {
    if (this.fpsCap && ts - this.last < 1000 / this.fpsCap - 3) { requestAnimationFrame((t) => this.frame(t)); return; }
    const dt = Math.min(0.05, (ts - this.last) / 1000);
    this.last = ts;
    if (this.world && !this.paused && !this.hidden) {
      this.world.update(dt);
      this.world.render(this.world.t, dt);
    }
    if (this.world && !this.hidden) this.r.draw(this.world.g, ts / 1000);
    requestAnimationFrame((t) => this.frame(t));
  },
};

// ============================================================================
//  tv.js — the Android TV app: settings panel (remote friendly), photo
//  slideshow, clock / date / temperature, real weather, night dimming.
//  Active only in tv mode (?tv=1). The settings panel opens only when the page
//  was opened from the app (?remote=1), never in the screen saver.
//  The app (android/) exposes window.SilentCityApp:
//    photos()  JSON list of cached photos [{src, bg, name, w, h}]
//    refresh() fetch new photos and the newest page now
//    status()  JSON {busy, lastOk, lastTry, error, photos, page, build, version}
//    ready()   this page started fine (a downloaded page that never does is dropped)
//  and calls window.SC_onSync(status) after every fetch.
// ============================================================================
const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const fa = (s) => String(s).replace(/\d/g, (d) => FA_DIGITS[d]);
const JMONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
const FA_DAYS = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];
const EN_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Gregorian -> Jalali (solar hijri), the well known jdf algorithm
function toJalali(gy, gm, gd) {
  const gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days = 355666 + 365 * gy + Math.floor((gy2 + 3) / 4) - Math.floor((gy2 + 99) / 100) + Math.floor((gy2 + 399) / 400) + gd + gdm[gm - 1];
  let jy = -1595 + 33 * Math.floor(days / 12053); days %= 12053;
  jy += 4 * Math.floor(days / 1461); days %= 1461;
  if (days > 365) { jy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
  const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return [jy, jm, jd];
}

const CITIES = [
  { fa: 'تهران', lat: 35.6892, lon: 51.389 }, { fa: 'مشهد', lat: 36.2605, lon: 59.6168 }, { fa: 'اصفهان', lat: 32.6546, lon: 51.668 },
  { fa: 'شیراز', lat: 29.5918, lon: 52.5837 }, { fa: 'تبریز', lat: 38.08, lon: 46.2919 }, { fa: 'کرج', lat: 35.84, lon: 50.9391 },
  { fa: 'رشت', lat: 37.2808, lon: 49.5832 }, { fa: 'اهواز', lat: 31.3183, lon: 48.6706 }, { fa: 'کرمان', lat: 30.2839, lon: 57.0834 },
  { fa: 'یزد', lat: 31.8974, lon: 54.3569 }, { fa: 'قم', lat: 34.6416, lon: 50.8746 }, { fa: 'ساری', lat: 36.5633, lon: 53.0601 },
  { fa: 'کیش', lat: 26.5578, lon: 54.0194 }, { fa: 'توکیو', lat: 35.6762, lon: 139.6503 },
];

// WMO weather code (Open-Meteo) -> the street's weather
function wxKind(code, jMonth) {
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  return jMonth === 1 ? 'sakura' : 'clear'; // Farvardin: blossoms
}
const wxGlyph = (code, day) => (code >= 95 ? '☈' : (code >= 51 && code <= 67) || (code >= 80 && code <= 82) ? '☂' : (code >= 71 && code <= 77) || code === 85 || code === 86 ? '❄'
  : code >= 2 ? '☁' : day ? '☀' : '☾');

const TVApp = {
  KEY: 'silentcity.tv',
  DEF: { mode: 'city', photoSec: 30, time: 'live', weather: 'random', rotate: 15, quality: 'high', zoom: 0, clock: true, date: 'jalali', city: 0, dim: false },
  s: null, photos: [], order: [], pos: 0, showing: false, panelOn: false, focus: 0, history: [],

  // -- settings ---------------------------------------------------------------
  rows() {
    const app = this.app;
    const zoomOpts = [-3, -2, -1, 0, 1, 2, 3, 4].map((z) => {
      const cs = app.cellSize(z);
      return [z, fa(Math.round(100 * cs.chd / cs.base)) + '٪'];
    });
    return [
      { k: 'mode', t: 'نمایش', o: [['city', 'سایلنت سیتی'], ['photos', 'عکس‌ها']] },
      { k: 'photoSec', t: 'هر عکس', only: 'photos', o: [[10, '۱۰ ثانیه'], [20, '۲۰ ثانیه'], [30, '۳۰ ثانیه'], [60, '۱ دقیقه'], [120, '۲ دقیقه'], [300, '۵ دقیقه']] },
      { k: 'time', t: 'زمان', only: 'city', o: [['live', 'زنده، با ساعت واقعی'], ['day', 'روز'], ['dusk', 'غروب'], ['night', 'شب'], ['late', 'نیمه‌شب']] },
      { k: 'weather', t: 'هوا', only: 'city', o: [['random', 'تصادفی'], ['live', 'هوای واقعی شهر'], ['clear', 'صاف'], ['rain', 'بارانی'], ['snow', 'برفی'], ['sakura', 'شکوفه‌ی گیلاس']] },
      { k: 'rotate', t: 'خیابان تازه', only: 'city', o: [[5, 'هر ۵ دقیقه'], [15, 'هر ۱۵ دقیقه'], [30, 'هر ۳۰ دقیقه'], [0, 'هرگز']] },
      { k: 'quality', t: 'کیفیت', only: 'city', o: [['high', 'بالا'], ['lite', 'سبک، برای دستگاه کُند']] },
      { k: 'zoom', t: 'بزرگنمایی', only: 'city', o: zoomOpts },
      { k: 'clock', t: 'ساعت و دما', o: [[true, 'نمایش'], [false, 'پنهان']] },
      { k: 'date', t: 'تاریخ', o: [['jalali', 'شمسی'], ['gregorian', 'میلادی'], ['off', 'نمایش نده']] },
      { k: 'city', t: 'شهر برای دما و هوا', o: CITIES.map((c, i) => [i, c.fa]) },
      { k: 'dim', t: 'کم‌نور بعد از نیمه‌شب', o: [[false, 'خاموش'], [true, 'روشن، ۰ تا ۶ صبح']] },
      { act: 'sync', t: 'دریافت تازه‌ها', sub: true },
      { act: 'close', t: 'بستن' },
    ];
  },
  load() {
    let s = {};
    try { s = JSON.parse(localStorage.getItem(this.KEY) || '{}') || {}; } catch (e) { s = {}; }
    this.s = Object.assign({}, this.DEF, s);
    // drop values this version does not know
    for (const r of this.rows()) if (r.k && !r.o.some((o) => o[0] === this.s[r.k])) this.s[r.k] = this.DEF[r.k];
  },
  save() { try { localStorage.setItem(this.KEY, JSON.stringify(this.s)); } catch (e) { /* private mode */ } },

  // the scene overrides the settings ask for
  over() {
    const o = { time: this.s.time === 'live' ? liveTime() : this.s.time };
    const w = this.wxOver(); if (w) o.weather = w;
    return o;
  },
  wxOver() {
    const w = this.s.weather;
    if (w === 'random') return null;
    if (w === 'live') return this.liveWx || null;
    return w;
  },

  // -- start ------------------------------------------------------------------
  // before the first street: settings decide time, weather, zoom and quality
  pre(app, params) {
    this.app = app;
    this.bridge = window.SilentCityApp || null;
    this.remoteOn = params.get('remote') !== null; // opened from the app, not the screen saver
    this.load();
    try { const c = JSON.parse(localStorage.getItem('silentcity.wx') || 'null'); if (c && c.city === this.s.city && Date.now() - c.at < 3 * 3600e3) this.wx = c; } catch (e) { /* none */ }
    if (this.wx) this.liveWx = wxKind(this.wx.code, this.jNow()[1]);
    app.live = this.s.time === 'live';
    app.over = this.over();
    app.zoomStep = this.s.zoom;
    this.fpsParam = +params.get('fps') || 0;
    this.setQuality();
    this.setRotate();
  },
  // after the first street: overlays, photos, the app bridge
  post() {
    const $ = (id) => document.getElementById(id);
    this.el = { clock: $('clock'), panel: $('panel'), hint: $('hint'), toast: $('toast'), photos: $('photos') };
    this.layers = [...this.el.photos.querySelectorAll('.ph')];
    for (const ph of this.layers) ph.querySelector('img').addEventListener('error', () => { if (ph.classList.contains('want')) this.photoFailed(); });
    window.SC_onSync = (st) => this.onSync(st);
    this.loadPhotos();
    this.applyMode();
    this.renderClock(true);
    setInterval(() => { this.renderClock(); this.updateDim(); }, 1000);
    setInterval(() => this.drift(), 60e3);
    this.updateDim();
    this.fetchWx();
    if (this.remoteOn) {
      document.body.classList.add('remote');
      this.buildPanel();
      this.showHint(8000);
      // touch screens: a tap opens the settings, a tap outside closes them
      const tap = () => (this.panelOn ? this.closePanel() : this.key('ok'));
      this.app.canvas.addEventListener('click', tap);
      this.el.photos.addEventListener('click', tap);
      try { if (sessionStorage.getItem('sc.updated')) { sessionStorage.removeItem('sc.updated'); this.toast('نسخه‌ی تازه‌ی سایلنت سیتی آمد'); } } catch (e) { /* none */ }
    }
    if (this.bridge && this.bridge.ready) try { this.bridge.ready(); } catch (e) { /* old app */ }
  },

  setQuality() {
    const app = this.app, lite = this.s.quality === 'lite';
    app.lite = lite;
    if (app.r) app.r.lite = lite;
    app.fpsCap = this.fpsParam || (lite ? 20 : 30);
  },
  setRotate() {
    clearInterval(this.rotT);
    const every = this.s.rotate;
    if (every > 0) this.rotT = setInterval(() => { if (!this.app.paused && !this.showing && !this.panelOn) this.newStreet(); }, every * 60e3);
  },
  // rebuild the street after a change; quick key presses fold into one rebuild
  applyScene(newStreet) {
    const app = this.app;
    app.live = this.s.time === 'live';
    app.over = this.over();
    if (newStreet) this.nextSeed = app.newSeed();
    clearTimeout(this.sceneT);
    const go = () => {
      if (app.busy) { this.sceneT = setTimeout(go, 150); return; }
      const seed = this.nextSeed || app.world.seed; this.nextSeed = 0;
      app.over = this.over();
      app.transition(() => app.make(seed));
    };
    this.sceneT = setTimeout(go, 220);
  },
  newStreet() {
    if (this.app.world) { this.history.push(this.app.world.seed); if (this.history.length > 20) this.history.shift(); }
    this.applyScene(true);
  },
  prevStreet() {
    const seed = this.history.pop();
    if (seed === undefined) { this.toast('خیابان قبلی‌ای نیست'); return; }
    this.nextSeed = seed; this.applyScene(false);
  },

  // -- remote ---------------------------------------------------------------
  // keys: up down left right ok menu back. Returns true if the key was used.
  key(k) {
    if (!this.remoteOn) return false;
    if (this.panelOn) return this.panelKey(k);
    if (k === 'back') return false; // closes the app
    if (k === 'ok' || k === 'menu') { this.openPanel(); return true; }
    this.showHint();
    if (this.showing) {
      if (k === 'right') this.slide(1); else if (k === 'left') this.slide(-1);
      return true;
    }
    if (k === 'up') this.step('time', 1, true);
    else if (k === 'down') this.step('weather', 1, true);
    else if (k === 'right') { this.newStreet(); this.toast('خیابان تازه'); }
    else if (k === 'left') this.prevStreet();
    return true;
  },
  // move a setting to its next / previous value
  step(k, d, say) {
    const row = this.rows().find((r) => r.k === k);
    const i = row.o.findIndex((o) => o[0] === this.s[k]);
    const o = row.o[(i + d + row.o.length) % row.o.length];
    this.set(k, o[0]);
    if (say) this.toast(row.t + ': ' + o[1]);
  },
  set(k, v) {
    if (this.s[k] === v) return;
    this.s[k] = v; this.save();
    const app = this.app;
    if (k === 'mode') this.applyMode();
    else if (k === 'photoSec') { if (this.showing) this.timeSlide(); }
    else if (k === 'time' || k === 'weather') { if (k === 'weather' && v === 'live') this.fetchWx(); this.applyScene(false); }
    else if (k === 'rotate') this.setRotate();
    else if (k === 'quality') this.setQuality();
    else if (k === 'zoom') { app.zoomStep = v; clearTimeout(this.zoomT); this.zoomT = setTimeout(() => app.make(app.world.seed), 200); }
    else if (k === 'clock' || k === 'date') this.renderClock(true);
    else if (k === 'city') { this.wx = null; this.renderClock(true); this.fetchWx(); }
    else if (k === 'dim') this.updateDim();
    if (this.panelOn) this.renderPanel();
  },

  // -- settings panel ---------------------------------------------------------
  buildPanel() {
    const p = this.el.panel;
    p.innerHTML = '<h2>تنظیمات <small></small></h2><div class="rows"></div><div class="foot">▲▼ انتخاب · ◀ ▶ تغییر · OK · BACK بستن</div>';
    p.querySelector('small').textContent = 'SILENT CITY ' + this.version();
    const box = p.querySelector('.rows');
    this.rowEls = this.rows().map((r, i) => {
      const el = document.createElement('div');
      el.className = 'row' + (r.act ? ' act' : '');
      el.innerHTML = '<span class="t"></span><span class="v"></span>' + (r.sub ? '<span class="sub"></span>' : '');
      el.querySelector('.t').textContent = r.t;
      el.addEventListener('click', (e) => { e.stopPropagation(); this.focus = i; this.panelKey('ok'); });
      box.appendChild(el);
      return el;
    });
    p.addEventListener('click', (e) => e.stopPropagation());
  },
  openPanel() {
    if (!this.el.panel.firstChild) return;
    this.panelOn = true; this.hideHint();
    document.body.classList.add('panel');
    this.status = this.readStatus();
    this.renderPanel();
  },
  closePanel() {
    this.panelOn = false; document.body.classList.remove('panel'); this.showHint(4000);
    if (this.reloadLater) this.reload();
  },
  panelKey(k) {
    const rows = this.rows(), n = rows.length, r = rows[this.focus];
    if (k === 'back' || k === 'menu') { this.closePanel(); return true; }
    if (k === 'up') this.focus = (this.focus - 1 + n) % n;
    else if (k === 'down') this.focus = (this.focus + 1) % n;
    else if (r.act) { if (k === 'ok') this.doAct(r.act); }
    else if (k === 'left') this.step(r.k, -1);
    else if (k === 'right' || k === 'ok') this.step(r.k, 1);
    this.renderPanel();
    return true;
  },
  doAct(a) {
    if (a === 'close') { this.closePanel(); return; }
    if (a === 'sync') {
      if (!this.bridge) { this.toast('فقط در اپ اندروید'); return; }
      this.manual = true;
      try { this.bridge.refresh(); } catch (e) { /* old app */ }
      this.status = Object.assign({}, this.status, { busy: true });
    }
  },
  renderPanel() {
    if (!this.rowEls) return;
    const rows = this.rows(), mode = this.s.mode;
    rows.forEach((r, i) => {
      const el = this.rowEls[i];
      el.classList.toggle('f', i === this.focus);
      el.classList.toggle('off', !!r.only && r.only !== mode);
      const v = el.querySelector('.v');
      if (r.k) { const o = r.o.find((x) => x[0] === this.s[r.k]); v.textContent = o ? o[1] : ''; }
      if (r.act === 'sync') el.querySelector('.sub').textContent = this.statusText();
    });
    const f = this.rowEls[this.focus];
    if (f && f.scrollIntoView) f.scrollIntoView({ block: 'nearest' });
  },
  readStatus() {
    if (!this.bridge || !this.bridge.status) return null;
    try { return JSON.parse(this.bridge.status()); } catch (e) { return null; }
  },
  statusText() {
    const st = this.status;
    if (!this.bridge) return 'فقط در اپ اندروید کار می‌کند';
    if (!st) return '';
    if (st.busy) return 'در حال دریافت…';
    const parts = [];
    if (st.lastOk) { const d = new Date(st.lastOk); parts.push('آخرین دریافت ' + fa(pad2(d.getHours()) + ':' + pad2(d.getMinutes()))); }
    parts.push(fa(st.photos || 0) + ' عکس');
    const ERR = { net: 'اتصال برقرار نشد', list: 'فهرست پوشه خوانده نشد' };
    if (st.error && (!st.lastOk || st.lastTry > st.lastOk)) parts.push('خطا: ' + (ERR[st.error] || st.error));
    return parts.join(' · ');
  },
  version() { try { return this.bridge && this.bridge.version ? this.bridge.version() : ''; } catch (e) { return ''; } },

  // the app finished a fetch
  onSync(st) {
    this.status = st;
    if (this.panelOn) this.renderPanel();
    if (st && st.pageChanged) { // the page on GitHub changed: show it (after the settings are closed, unless asked for)
      if (this.panelOn && !this.manual) this.reloadLater = true; else this.reload();
      return;
    }
    if (st && st.photosChanged) { this.loadPhotos(); this.applyMode(); }
    if (this.manual) {
      this.manual = false;
      this.toast(st && st.ok ? 'به‌روز است · ' + fa(this.photos.length) + ' عکس' : 'دریافت نشد، اتصال را ببین');
    }
  },

  reload() {
    try { sessionStorage.setItem('sc.updated', '1'); } catch (e) { /* none */ }
    setTimeout(() => location.reload(), 400);
  },

  // -- photos -----------------------------------------------------------------
  loadPhotos() {
    let list = [];
    try { list = JSON.parse(this.bridge && this.bridge.photos ? this.bridge.photos() : '[]'); } catch (e) { list = []; }
    this.photos = Array.isArray(list) ? list.filter((p) => p && typeof p.src === 'string') : [];
    this.order = [];
    this.bad = 0;
  },
  // photos mode with no photos falls back to the street
  applyMode() {
    const want = this.s.mode === 'photos' && this.photos.length > 0;
    if (want === this.showing) { // same mode, maybe a new list: keep the photo on screen if it is still there
      if (want && !this.photos.some((p) => p.src === this.curSrc)) this.slide(1);
      return;
    }
    this.showing = want;
    document.body.classList.toggle('photos', want);
    this.app.hidden = want;
    if (this.remoteOn && this.el && !this.el.hint.classList.contains('gone')) this.showHint(4000); // the keys differ per mode
    if (want) { this.order = []; this.slide(1); }
    else {
      clearTimeout(this.slideT); this.curSrc = null;
      for (const ph of this.layers) ph.classList.remove('on', 'want');
      this.app.last = performance.now();
      if (this.app.world) this.applyScene(false); // the clock may have moved on while the photos were up
    }
  },
  // a fresh shuffled order every round, never the same photo twice in a row
  nextIndex(d) {
    const n = this.photos.length;
    if (this.order.length !== n) this.order = [];
    if (d < 0 && this.order.length) { this.pos = Math.max(0, this.pos - 1); return this.order[this.pos]; }
    if (!this.order.length || this.pos >= n - 1) {
      const last = this.order.length ? this.order[this.pos] : -1;
      const o = [...Array(n).keys()];
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
      if (n > 1 && o[0] === last) [o[0], o[n - 1]] = [o[n - 1], o[0]];
      this.order = o; this.pos = 0;
      return o[0];
    }
    return this.order[++this.pos];
  },
  slide(d) {
    if (!this.showing || !this.photos.length) return;
    const p = this.photos[this.nextIndex(d)];
    this.curSrc = p.src;
    this.flip = 1 - (this.flip || 0);
    const ph = this.layers[this.flip], other = this.layers[1 - this.flip];
    const img = ph.querySelector('img'), bg = ph.querySelector('.bg');
    ph.classList.add('want'); other.classList.remove('want');
    bg.style.backgroundImage = `url("${p.bg || p.src}")`;
    bg.classList.toggle('blur', !p.bg);
    img.src = p.src;
    const show = () => {
      if (!ph.classList.contains('want')) return;
      this.bad = 0;
      ph.classList.add('on'); other.classList.remove('on');
      this.timeSlide();
    };
    (img.decode ? img.decode() : Promise.resolve()).then(show, () => { if (img.complete && img.naturalWidth) show(); });
    clearTimeout(this.slideT);
  },
  timeSlide() { clearTimeout(this.slideT); this.slideT = setTimeout(() => this.slide(1), this.s.photoSec * 1000); },
  photoFailed() {
    // skip a photo that will not load; if none load, show the street
    if (++this.bad >= this.photos.length) { this.photos = []; this.applyMode(); return; }
    clearTimeout(this.slideT); this.slideT = setTimeout(() => this.slide(1), 300);
  },

  // -- clock, date, temperature ----------------------------------------------
  jNow(d = new Date()) { return toJalali(d.getFullYear(), d.getMonth() + 1, d.getDate()); },
  renderClock(force) {
    const el = this.el && this.el.clock; if (!el) return;
    const s = this.s, d = new Date();
    const key = s.clock + s.date + d.getMinutes() + (this.wx ? this.wx.t + ':' + this.wx.code : '') + s.city;
    if (!force && key === this.clockKey) return;
    this.clockKey = key;
    el.style.display = s.clock ? '' : 'none';
    if (!s.clock) return;
    let date = '';
    if (s.date === 'jalali') { const [jy, jm, jd] = this.jNow(d); date = FA_DAYS[d.getDay()] + ' ' + fa(jd) + ' ' + JMONTHS[jm - 1] + ' ' + fa(jy); }
    else if (s.date === 'gregorian') date = EN_DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + EN_MONTHS[d.getMonth()] + ' ' + d.getFullYear();
    const w = this.wx;
    const temp = w ? CITIES[s.city].fa + ' ' + (wxGlyph(w.code, w.day) + ' ') + fa(Math.round(w.t)).replace('-', '−') + '°' : '';
    el.innerHTML = '<div class="t"></div><div class="d"></div><div class="w"></div>';
    el.querySelector('.t').textContent = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    const dd = el.querySelector('.d'); dd.textContent = date; dd.classList.toggle('en', s.date === 'gregorian');
    el.querySelector('.w').textContent = temp;
  },
  // move the clock a few pixels every minute so it does not burn into the screen
  drift() { if (this.el) this.el.clock.style.transform = `translate(${-Math.round(Math.random() * 14)}px, ${Math.round(Math.random() * 10)}px)`; },
  updateDim() { const h = new Date().getHours(); document.body.classList.toggle('dimmed', !!this.s.dim && h < 6); },

  // the real weather in the chosen city (Open-Meteo, no key needed)
  async fetchWx() {
    clearTimeout(this.wxT);
    if (!this.s.clock && this.s.weather !== 'live') { this.wxT = setTimeout(() => this.fetchWx(), 15 * 60e3); return; }
    const ci = this.s.city, c = CITIES[ci];
    let ok = false;
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&current=temperature_2m,weather_code,is_day&timezone=auto`;
      const r = await fetch(url, { cache: 'no-store' });
      const j = await r.json(), cur = j && j.current;
      if (cur && typeof cur.temperature_2m === 'number' && ci === this.s.city) {
        this.wx = { t: cur.temperature_2m, code: cur.weather_code | 0, day: !!cur.is_day, at: Date.now(), city: ci };
        try { localStorage.setItem('silentcity.wx', JSON.stringify(this.wx)); } catch (e) { /* private mode */ }
        ok = true;
      }
    } catch (e) { /* offline: keep the last reading for a while */ }
    if (this.wx && Date.now() - this.wx.at > 3 * 3600e3) this.wx = null;
    this.renderClock(true);
    if (this.wx) {
      const kind = wxKind(this.wx.code, this.jNow()[1]);
      if (kind !== this.liveWx) {
        this.liveWx = kind;
        if (this.s.weather === 'live' && this.app.world && this.app.world.T.weather !== kind && !this.showing) this.applyScene(false);
      }
    }
    this.wxT = setTimeout(() => this.fetchWx(), (ok ? 15 : 2) * 60e3);
  },

  // -- hints and toasts -------------------------------------------------------
  showHint(ms = 6000) {
    if (!this.remoteOn || !this.el) return;
    const h = this.el.hint;
    h.innerHTML = this.showing
      ? '<span class="k">OK</span> تنظیمات · <span class="k">◀ ▶</span> عکس قبلی و بعدی · <span class="k">BACK</span> خروج'
      : '<span class="k">OK</span> تنظیمات · <span class="k">▲</span> زمان · <span class="k">▼</span> هوا · <span class="k">▶</span> خیابان تازه · <span class="k">◀</span> خیابان قبلی';
    h.classList.remove('gone');
    clearTimeout(this.hintT); this.hintT = setTimeout(() => h.classList.add('gone'), ms);
  },
  hideHint() { if (this.el) this.el.hint.classList.add('gone'); },
  toast(text) {
    if (!this.el) return;
    const t = this.el.toast;
    t.textContent = text; t.classList.add('on');
    clearTimeout(this.toastT); this.toastT = setTimeout(() => t.classList.remove('on'), 2600);
  },
};

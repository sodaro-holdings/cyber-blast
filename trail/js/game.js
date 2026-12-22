/* Cyber Blast: Byte Trail — journey across America with cyber awareness challenges. */
(function () {
  'use strict';
  const D = window.TRAIL_DATA, A = window.TRAIL_ART, T = window.TOWER;
  const $ = (id) => document.getElementById(id);
  const el = (parent, tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; if (parent) parent.appendChild(n); return n; };
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const SAVE_KEY = 'bytetrail.save', BEST_KEY = 'bytetrail.best.';
  let FUTURE = false;
  function setFuture(on) { FUTURE = !!on; document.body.classList.toggle('future', FUTURE); store.set('bytetrail.future', FUTURE ? '1' : '0'); if (typeof J !== 'undefined' && J) drawScene(); }
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } }, del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } } };
  FUTURE = store.get('bytetrail.future') === '1'; document.body.classList.toggle('future', FUTURE);

  const DAY_SEC = 0.5;
  const PACE = { easy: { label: 'Leisurely', miles: 0.7, eat: 0.8, hp: 1, morale: 1 }, steady: { label: 'Steady', miles: 1, eat: 1, hp: 0, morale: 0 }, fast: { label: 'Grueling', miles: 1.4, eat: 1.25, hp: -2, morale: -1 } };
  const SHOP = [
    { id: 'supplies', label: 'Food & fuel', desc: '+10 supplies', price: 25, apply: (j) => (j.supplies += 10) },
    { id: 'patch', label: 'Patch kit', desc: '+25 device security', price: 40, apply: (j) => (j.sec = clamp(j.sec + 25, 0, 100)) },
    { id: 'snacks', label: 'Road snacks', desc: '+15 morale', price: 20, apply: (j) => (j.morale = clamp(j.morale + 15, 0, 100)) },
    { id: 'aid', label: 'First-aid & rest kit', desc: '+20 health for the crew', price: 35, apply: (j) => j.crew.forEach((c) => { if (c.hp > 0) c.hp = clamp(c.hp + 20, 0, 100); }) },
  ];

  // ---------------- sound ----------------
  const Sound = {
    ctx: null, on: true,
    init() { if (this.ctx) return; try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.on = false; } },
    tone(freqs, type, dur, vol) {
      if (!this.on || !this.ctx) return;
      const t0 = this.ctx.currentTime;
      freqs.forEach((f, i) => {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type || 'square'; o.frequency.value = f;
        g.gain.setValueAtTime(vol || 0.05, t0 + i * dur); g.gain.exponentialRampToValueAtTime(0.0001, t0 + (i + 1) * dur);
        o.connect(g); g.connect(this.ctx.destination); o.start(t0 + i * dur); o.stop(t0 + (i + 1) * dur + 0.02);
      });
    },
    play(name) {
      const m = { good: [[523, 659, 784], 'square', 0.08], bad: [[200, 140], 'sawtooth', 0.14], jump: [[440, 660], 'square', 0.05], zap: [[880, 1320], 'triangle', 0.05], hit: [[300, 200, 120], 'sawtooth', 0.1], win: [[523, 659, 784, 1046], 'square', 0.1], arrive: [[392, 523, 659], 'triangle', 0.12], blip: [[660], 'square', 0.04] }[name];
      if (m) this.tone(m[0], m[1], m[2], 0.05);
    },
  };

  // ---------------- packs ----------------
  let packs = [];
  function validPack(p) {
    if (!p || !Array.isArray(p.challenges)) return null;
    const ch = p.challenges.filter((c) => {
      const ok = c && typeof c.question === 'string' && Array.isArray(c.choices) && c.choices.length >= 2 && c.choices.length <= 4 && Number.isInteger(c.answer) && c.answer >= 0 && c.answer < c.choices.length;
      if (!ok) console.warn('[Byte Trail] Skipping malformed challenge', p.id, c && c.id);
      return ok;
    });
    return ch.length ? { ...p, challenges: ch } : null;
  }
  function loadPacks() {
    const list = window.CYBER_MANIFEST || [];
    return Promise.all(list.map((src) => new Promise((res) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { console.warn('[Byte Trail] Could not load', src); res(); }; document.head.appendChild(s); })))
      .then(() => {
        packs = (window.CYBER_PACKS || []).map(validPack).filter(Boolean);
        const weekly = packs.filter((p) => p.type === 'weekly').sort((a, b) => String(b.released).localeCompare(String(a.released)));
        if (weekly[0]) weekly[0].isNew = true;
      });
  }
  function questionPool(packId) {
    if (packId === 'mixed') return packs.flatMap((p) => p.challenges);
    const p = packs.find((q) => q.id === packId); return p ? p.challenges : packs.flatMap((q) => q.challenges);
  }

  // ---------------- journey state ----------------
  let J = null;
  const route = () => D.ROUTES.find((r) => r.id === J.routeId);
  const dateOf = () => new Date(J.date);
  const fmtDate = (d) => d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const alive = () => J.crew.filter((c) => c.hp > 0);
  const legMiles = () => { const r = route(); return r.stops[J.stop + 1] ? r.stops[J.stop + 1].miles : 0; };
  const totalMiles = (r) => r.stops.reduce((s, x) => s + (x.miles || 0), 0);

  function newJourney(cfg) {
    const r = D.ROUTES.find((q) => q.id === cfg.routeId);
    J = {
      v: 1, routeId: r.id, packId: cfg.packId, stop: 0, legDone: 0, milesDone: 0, atStop: true, stopCleared: true,
      date: cfg.date.toISOString(), startDate: cfg.date.toISOString(), days: 0,
      crew: cfg.names.map((n) => ({ name: n, hp: 100 })), cash: r.id === 'oregon' ? 900 : 700, supplies: 30, morale: 80, sec: 80, pace: 'steady', weather: 'clear',
      score: 0, qRight: 0, qTotal: 0, firstTry: 0, evGood: 0, evTotal: 0, towers: 0, towerFails: 0,
      usedQ: [], usedEv: [], holidays: [], log: [], over: false,
    };
    save();
  }
  function save() { if (J) store.set(SAVE_KEY, JSON.stringify(J)); }
  function loadSave() { try { const s = JSON.parse(store.get(SAVE_KEY) || 'null'); return s && s.v === 1 && D.ROUTES.some((r) => r.id === s.routeId) ? s : null; } catch (e) { return null; } }
  function logLesson(type, title, lesson, ok) { J.log.push({ type, title, lesson, ok }); }

  // ---------------- screens ----------------
  function show(id) { ['title', 'setup', 'play', 'tower-screen', 'end'].forEach((s) => $(s).classList.toggle('hidden', s !== id)); screen = id; }
  let screen = 'title';

  // ---------------- title ----------------
  function buildTitle() {
    const saved = loadSave();
    $('continue').classList.toggle('hidden', !saved);
    if (saved) { const r = D.ROUTES.find((q) => q.id === saved.routeId); $('continue').textContent = 'Continue: ' + r.name + ' · ' + r.stops[saved.stop].name; }
    show('title');
  }

  // ---------------- setup ----------------
  const setup = { routeId: 'r66', month: 'today', packId: 'mixed' };
  function buildSetup() {
    const box = $('routes'); box.innerHTML = '';
    D.ROUTES.forEach((r) => {
      const b = el(box, 'button', 'route' + (setup.routeId === r.id ? ' sel' : ''));
      b.style.setProperty('--rc', r.color);
      el(b, 'span', 'r-era', r.era);
      el(b, 'strong', 'r-name', r.name);
      el(b, 'span', 'r-blurb', r.blurb);
      el(b, 'span', 'r-meta', r.stops[0].name + ' → ' + r.stops[r.stops.length - 1].name + ' · ~' + totalMiles(r).toLocaleString() + ' mi · ' + r.difficulty);
      b.onclick = () => { setup.routeId = r.id; Sound.init(); Sound.play('blip'); buildSetup(); };
    });
    const mSel = $('month'); if (!mSel.options.length) {
      const now = new Date(); const o = el(mSel, 'option', '', 'Today (' + now.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ')'); o.value = 'today';
      D.MONTHS.forEach((m, i) => { const op = el(mSel, 'option', '', m + ' 1'); op.value = String(i); });
      mSel.onchange = () => { setup.month = mSel.value; holidayPreview(); };
    }
    const pSel = $('pack'); if (!pSel.options.length) {
      const o = el(pSel, 'option', '', 'Mixed: every pack (' + packs.reduce((s, p) => s + p.challenges.length, 0) + ' questions)'); o.value = 'mixed';
      packs.forEach((p) => { const op = el(pSel, 'option', '', (p.isNew ? '★ NEW: ' : '') + p.name + ' (' + p.challenges.length + ')'); op.value = p.id; });
      pSel.onchange = () => (setup.packId = pSel.value);
    }
    drawMap($('setup-map'), setup.routeId, null);
    holidayPreview();
    show('setup');
  }
  function departDate() {
    const now = new Date(); now.setHours(9, 0, 0, 0);
    if (setup.month === 'today') return now;
    const m = +setup.month; let y = now.getFullYear(); if (m < now.getMonth()) y++;
    return new Date(y, m, 1, 9);
  }
  function holidaysBetween(d0, days) {
    const out = [];
    for (let i = 0; i <= days; i++) { const d = new Date(d0); d.setDate(d.getDate() + i); const h = holidayOn(d); if (h) out.push({ h, d }); }
    return out;
  }
  function holidayOn(d) { return D.HOLIDAYS.find((h) => { const [m, day] = h.when(d.getFullYear()); return d.getMonth() === m && d.getDate() === day; }); }
  function holidayPreview() {
    const r = D.ROUTES.find((q) => q.id === setup.routeId);
    const days = Math.ceil(totalMiles(r) / r.mpd) + r.stops.length;
    const d0 = departDate();
    const hs = holidaysBetween(d0, days);
    const season = D.season(d0.getMonth());
    $('trip-est').textContent = 'About ' + days + ' days on the road · departs ' + fmtDate(d0) + ' · ' + season[0].toUpperCase() + season.slice(1);
    $('trip-hol').textContent = hs.length ? 'Holidays on this trip: ' + hs.map((x) => x.h.icon + ' ' + x.h.name).join(', ') : 'No holidays expected on this trip. Try another month for holiday adventures.';
  }
  function startFromSetup() {
    const names = [...document.querySelectorAll('#crew-names input')].map((i, k) => (i.value.trim() || ['Byte', 'Nova', 'Patch', 'Echo'][k]).slice(0, 12));
    newJourney({ routeId: setup.routeId, packId: setup.packId, date: departDate(), names });
    enterPlay();
    const r = route();
    modal({
      kicker: 'DAY 1 · ' + fmtDate(dateOf()), title: r.stops[0].name + ', ' + r.stops[0].state, icon: '🧭',
      body: [r.stops[0].note, 'Your crew of four security analysts sets out on ' + r.name + '. Stock up at the outfitter before you leave: the trail is long and the scammers are busy.'],
      choices: [{ label: 'Visit the outfitter', primary: true, fn: () => openShop(true) }],
    });
  }

  // ---------------- play screen ----------------
  let traveling = false, dayClock = 0, off = 0, sceneT = 0, rafId = 0, lastT = 0, eventQueue = [];
  function enterPlay() { show('play'); updateDash(); cancelAnimationFrame(rafId); lastT = performance.now(); rafId = requestAnimationFrame(frame); }

  function frame(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now; sceneT += dt;
    if (screen === 'play') {
      if (traveling && !modalOpen()) {
        off += dt * 70; dayClock += dt / DAY_SEC;
        while (dayClock >= 1 && traveling) { dayClock -= 1; dayTick(); }
      }
      drawScene();
      if (mapOpen) drawMap($('map-canvas'), J.routeId, progress());
    }
    rafId = requestAnimationFrame(frame);
  }
  function progress() { const lm = legMiles(); return { stop: J.stop, t: lm ? clamp(J.legDone / lm, 0, 1) : 0 }; }

  function currentDeco() {
    const d = dateOf();
    for (const h of D.HOLIDAYS) { const [m, day] = h.when(d.getFullYear()); const hd = new Date(d.getFullYear(), m, day); const diff = Math.abs((d - hd) / 864e5); if (diff <= 3 && h.deco !== 'none') return h.deco; }
    if (d.getMonth() === 11) return 'lights';
    return null;
  }
  function drawScene() {
    const cv = $('scene'), ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
    const r = route(), d = dateOf(), season = D.season(d.getMonth()), theme = r.theme;
    const tod = traveling ? 0.2 + dayClock * 0.65 : 0.55;
    const deco = currentDeco();
    A.sky(ctx, tod, season, J.weather);
    if (deco === 'fireworks' && (tod > 0.75 || tod < 0.25 || !traveling)) A.fireworks(ctx, sceneT);
    A.farLayer(ctx, theme, off, season);
    A.ground(ctx, theme, season, off);
    const lm = legMiles(), p = lm ? J.legDone / lm : 0;
    let lx = null, art = null;
    if (J.atStop) { lx = 290; art = r.stops[J.stop].art; }
    else if (p > 0.85 && r.stops[J.stop + 1]) { lx = 480 - (p - 0.85) / 0.15 * 190; art = r.stops[J.stop + 1].art; }
    A.props(ctx, theme, season, off, deco);
    if (art) A.landmark(ctx, art, lx, season, r.color);
    if (FUTURE) A.future(ctx, sceneT, off, traveling);
    A.vehicle(ctx, r.vehicle, J.atStop ? 150 : 170, A.ROAD_Y + 6, FUTURE || traveling ? sceneT : 0, deco, FUTURE);
    let part = null;
    if (J.weather === 'snow') part = 'snow'; else if (J.weather === 'rain') part = 'rain';
    else if (deco === 'hearts') part = 'hearts'; else if (season === 'fall' && theme !== 'tropics') part = 'leaves'; else if (season === 'spring' && theme !== 'desert') part = 'petals';
    A.particles(ctx, sceneT, part, part === 'leaves' || part === 'petals' ? 0.25 : 1);
  }

  function updateDash() {
    if (!J) return;
    const r = route(), d = dateOf(), season = D.season(d.getMonth()), h = holidayOn(d);
    $('d-date').textContent = fmtDate(d);
    $('d-season').textContent = (h ? h.icon + ' ' + h.name + ' · ' : '') + season[0].toUpperCase() + season.slice(1) + ' · ' + ({ clear: '☀ Clear', rain: '🌧 Rain', snow: '❄ Snow' }[J.weather]) + ' · Day ' + (J.days + 1);
    $('d-route').textContent = r.name;
    const next = r.stops[J.stop + 1];
    $('d-next').textContent = J.atStop ? 'At ' + r.stops[J.stop].name + ', ' + r.stops[J.stop].state : 'Next: ' + next.name + ' · ' + Math.max(0, Math.round(legMiles() - J.legDone)) + ' mi';
    $('d-prog').style.width = (100 * J.milesDone / totalMiles(r)) + '%';
    $('d-miles').textContent = Math.round(J.milesDone).toLocaleString() + ' / ' + totalMiles(r).toLocaleString() + ' mi';
    setBar('b-sup', clamp(J.supplies, 0, 100), Math.round(J.supplies) + '');
    setBar('b-mor', J.morale, Math.round(J.morale) + '%');
    setBar('b-sec', J.sec, Math.round(J.sec) + '%');
    $('d-cash').textContent = '$' + Math.round(J.cash);
    $('d-score').textContent = J.score.toLocaleString();
    const crew = $('crew'); crew.innerHTML = '';
    J.crew.forEach((c) => {
      const chip = el(crew, 'div', 'chip' + (c.hp <= 0 ? ' off' : c.hp < 35 ? ' low' : ''));
      el(chip, 'span', 'cn', c.name);
      const bar = el(chip, 'span', 'cb'); el(bar, 'i').style.width = Math.max(0, c.hp) + '%';
      el(chip, 'span', 'cs', c.hp <= 0 ? 'offline' : c.hp < 35 ? 'exhausted' : c.hp < 70 ? 'tired' : 'good');
    });
    $('btn-go').textContent = traveling ? '❚❚ Stop' : J.atStop ? '▶ Continue the trail' : '▶ Travel';
    $('btn-go').disabled = J.atStop && !J.stopCleared;
    $('btn-pace').textContent = 'Pace: ' + PACE[J.pace].label;
    $('btn-shop').classList.toggle('hidden', !J.atStop);
    $('btn-challenge').classList.toggle('hidden', !(J.atStop && !J.stopCleared));
  }
  function setBar(id, pct, label) { const b = $(id); b.querySelector('i').style.width = clamp(pct, 0, 100) + '%'; b.querySelector('b').textContent = label; b.classList.toggle('warn', pct < 30); }

  // ---------------- travel ----------------
  function toggleTravel() {
    if (!J || J.over) return;
    if (J.atStop && !J.stopCleared) { openStop(); return; }
    if (J.atStop) {
      if (!route().stops[J.stop + 1]) return;
      J.atStop = false; J.legDone = 0;
    }
    traveling = !traveling; dayClock = 0; Sound.init(); Sound.play('blip'); updateDash();
  }

  function dayTick() {
    const r = route(), P = PACE[J.pace];
    const d = dateOf(); d.setDate(d.getDate() + 1); J.date = d.toISOString(); J.days++;
    const season = D.season(d.getMonth());
    // weather
    const wr = Math.random();
    const snowy = A.THEMES[r.theme].snow && season === 'winter';
    J.weather = snowy && wr < 0.3 ? 'snow' : wr < (r.theme === 'desert' ? 0.05 : 0.12) ? 'rain' : 'clear';
    const wMul = J.weather === 'clear' ? 1 : 0.75;
    const miles = r.mpd * P.miles * wMul * (J.supplies <= 0 ? 0.6 : 1);
    const lm = legMiles();
    const step = Math.min(miles, lm - J.legDone);
    J.legDone += step; J.milesDone += step;
    // consumption + health
    const crewN = alive().length;
    J.supplies = Math.max(0, J.supplies - crewN * 0.5 * P.eat);
    J.morale = clamp(J.morale + P.morale - (J.weather !== 'clear' ? 1 : 0) + (J.morale < 50 ? 0 : 0), 0, 100);
    J.crew.forEach((c) => {
      if (c.hp <= 0) return;
      let dh = P.hp;
      if (J.supplies <= 0) dh -= 6;
      if (J.morale < 25) dh -= 2;
      if (J.weather === 'snow') dh -= 1;
      if (Math.random() < 0.02) { dh -= 15; toast(c.name + ' caught a cold. -15 health'); }
      c.hp = clamp(c.hp + dh, 0, 100);
      if (c.hp <= 0) { toast(c.name + ' is exhausted and heads home to recover.'); logLesson('crew', c.name + ' went offline', 'Rest, supplies and morale keep the crew going. Pace yourself.', false); }
    });
    if (J.supplies <= 0 && J.days % 2 === 0) toast('Out of food and fuel! Buy supplies at the next stop.');
    if (!alive().length) { traveling = false; endJourney(false); return; }
    // holiday?
    const h = holidayOn(d);
    if (h && !J.holidays.includes(h.id + d.getFullYear())) { J.holidays.push(h.id + d.getFullYear()); eventQueue.push({ kind: 'holiday', h }); }
    // arrival?
    if (J.legDone >= lm - 0.01) {
      // every leg of two days or more brings at least one scam to spot
      if (!J.legEvents && lm / r.mpd >= 2) eventQueue.push({ kind: 'cyber' });
      J.stop++; J.atStop = true; J.stopCleared = false; J.legDone = 0; J.legEvents = 0; traveling = false; eventQueue.push({ kind: 'arrive' });
    } else if (!eventQueue.length && Math.random() < 0.22) { const kind = Math.random() < 0.72 ? 'cyber' : 'trail'; if (kind === 'cyber') J.legEvents = (J.legEvents || 0) + 1; eventQueue.push({ kind }); }
    updateDash(); save();
    if (eventQueue.length) { traveling = false; runQueue(); }
  }

  function runQueue() {
    const e = eventQueue.shift();
    if (!e) { updateDash(); return; }
    if (e.kind === 'holiday') holidayEvent(e.h);
    else if (e.kind === 'cyber') cyberEvent();
    else if (e.kind === 'trail') trailEvent();
    else if (e.kind === 'arrive') { Sound.play('arrive'); openStop(); }
  }
  function afterEvent(resume) { updateDash(); save(); if (eventQueue.length) runQueue(); else if (resume && !J.atStop && !J.over) { traveling = true; updateDash(); } }

  function applyFx(fx) {
    if (!fx) return [];
    const out = [];
    if (fx.cash) { J.cash = Math.max(0, J.cash + fx.cash); out.push((fx.cash > 0 ? '+$' : '-$') + Math.abs(fx.cash)); }
    if (fx.sec) { J.sec = clamp(J.sec + fx.sec, 0, 100); out.push((fx.sec > 0 ? '+' : '') + fx.sec + ' security'); }
    if (fx.morale) { J.morale = clamp(J.morale + fx.morale, 0, 100); out.push((fx.morale > 0 ? '+' : '') + fx.morale + ' morale'); }
    if (fx.supplies) { J.supplies = Math.max(0, J.supplies + fx.supplies); out.push((fx.supplies > 0 ? '+' : '') + fx.supplies + ' supplies'); }
    if (fx.health) { const a = alive(); if (a.length) { const c = a[Math.floor(Math.random() * a.length)]; c.hp = clamp(c.hp + fx.health, 0, 100); out.push(c.name + ' ' + fx.health + ' health'); } }
    if (fx.days) { const d = dateOf(); d.setDate(d.getDate() + fx.days); J.date = d.toISOString(); J.days += fx.days; out.push('lost ' + fx.days + ' day' + (fx.days > 1 ? 's' : '')); }
    return out;
  }
  // Low device security makes cyber mistakes cost more.
  function secPenalty(fx) { if (!fx) return fx; const m = J.sec < 30 ? 1.5 : 1; const o = { ...fx }; ['cash', 'sec', 'morale'].forEach((k) => { if (o[k] < 0) o[k] = Math.round(o[k] * m); }); return o; }

  function cyberEvent() {
    let pool = D.CYBER_EVENTS.filter((e) => !J.usedEv.includes(e.id));
    if (!pool.length) { J.usedEv = []; pool = D.CYBER_EVENTS; }
    const ev = pool[Math.floor(Math.random() * pool.length)]; J.usedEv.push(ev.id);
    Sound.play('blip');
    modal({
      kicker: 'ON THE ROAD · ' + fmtDate(dateOf()), title: ev.title, icon: ev.icon, cls: 'cyber',
      body: [ev.text], prompt: 'What does the crew do?',
      choices: shuffle(ev.choices).map((c) => ({ label: c.t, fn: () => {
        J.evTotal++;
        let fxText;
        if (c.good) { J.evGood++; J.score += 200; fxText = applyFx({ morale: 4, sec: 5 }); Sound.play('good'); }
        else { fxText = applyFx(secPenalty(c.fx)); Sound.play('bad'); }
        logLesson('road', ev.title, ev.lesson, c.good);
        modal({
          kicker: c.good ? '✔ SAFE CHOICE · +200' : '✖ SCAMMED', title: ev.title, icon: ev.icon, cls: c.good ? 'good' : 'bad',
          body: [c.out, '🛡 ' + ev.lesson], fx: fxText,
          choices: [{ label: 'Keep going', primary: true, fn: () => { closeModal(); afterEvent(true); } }],
        });
      } })),
    });
  }
  function trailEvent() {
    const ev = D.TRAIL_EVENTS[Math.floor(Math.random() * D.TRAIL_EVENTS.length)];
    const fxText = applyFx(ev.fx);
    modal({ kicker: 'ON THE ROAD · ' + fmtDate(dateOf()), title: ev.title, icon: ev.icon, body: [ev.text], fx: fxText, choices: [{ label: 'Keep going', primary: true, fn: () => { closeModal(); afterEvent(true); } }] });
  }
  function holidayEvent(h) {
    Sound.play('win');
    quiz({
      kicker: h.icon + ' HOLIDAY ON THE ROAD · ' + fmtDate(dateOf()), title: h.name, cls: 'holiday',
      pre: [{ t: '📜 ' + h.history, cls: 'history' }, { t: h.scenario }],
      c: { question: h.question, choices: h.choices, answer: h.answer, explain: h.explain, hint: 'Think about what the scammer wants you to do quickly.' },
      onDone: (attempts) => {
        const ok = attempts === 1;
        const fxText = applyFx(ok ? { morale: 10, cash: 40 } : { morale: -5, sec: -5 });
        logLesson('holiday', h.icon + ' ' + h.name, h.explain, ok);
        return { fx: fxText, label: 'Celebrate and keep going', fn: () => { closeModal(); afterEvent(true); } };
      },
    });
  }

  // ---------------- stops ----------------
  function openStop() {
    const r = route(), s = r.stops[J.stop], last = !r.stops[J.stop + 1];
    updateDash();
    if (J.stopCleared) { stopMenu(); return; }
    const needsTower = s.tower;
    modal({
      kicker: 'ARRIVED · DAY ' + (J.days + 1) + ' · ' + fmtDate(dateOf()), title: s.name + ', ' + s.state, icon: '📍', cls: 'stop',
      body: [{ t: '📜 ' + s.year + ' · ' + s.note, cls: 'history' },
        needsTower ? 'Uh-oh: the BOTLORD has seized the town\'s network tower. Climb past its malware orbs, reach the locked terminal and answer the security challenge to free the network.' : 'A firewall checkpoint blocks the road out of town. Answer the security challenge to open it.'],
      choices: [{ label: needsTower ? '🧗 Breach the tower' : '🔐 Take the challenge', primary: true, fn: () => { closeModal(); needsTower ? startTower() : stopQuiz(false); } },
        { label: 'Look around first', fn: () => { closeModal(); updateDash(); } }],
    });
    if (last) $('modal').classList.add('final');
  }
  function stopQuiz(fromTower) {
    const r = route(), s = r.stops[J.stop];
    quiz({
      kicker: (fromTower ? 'TOWER TERMINAL' : 'FIREWALL CHECKPOINT') + ' · ' + s.name, title: 'Security Challenge', cls: 'stop',
      c: nextQuestion(),
      onDone: (attempts, c) => {
        const pts = [300, 150, 50][Math.min(attempts, 3) - 1] * (fromTower ? 2 : 1);
        J.score += pts; J.qTotal++; if (attempts === 1) { J.qRight++; J.firstTry++; }
        const cash = attempts === 1 ? (fromTower ? 120 : 60) : 20;
        const fxText = ['+' + pts + ' points'].concat(applyFx({ cash, morale: attempts === 1 ? 5 : 0 }));
        logLesson('quiz', c.title || 'Security challenge', c.tip || c.explain || '', attempts === 1);
        J.stopCleared = true; save();
        const last = !r.stops[J.stop + 1];
        return { fx: fxText, label: last ? '🏁 Finish the journey' : 'Open the gate', fn: () => { closeModal(); last ? endJourney(true) : stopMenu(); } };
      },
    });
  }
  function nextQuestion() {
    const pool = questionPool(J.packId);
    let avail = pool.filter((c) => !J.usedQ.includes(c.id || c.question));
    if (!avail.length) { J.usedQ = []; avail = pool; }
    const c = avail[Math.floor(Math.random() * avail.length)];
    J.usedQ.push(c.id || c.question);
    return c;
  }
  function stopMenu() {
    const r = route(), s = r.stops[J.stop];
    updateDash();
    toast('Gate open at ' + s.name + '. Shop, rest or continue the trail.');
  }

  // ---------------- tower ----------------
  function startTower() {
    traveling = false;
    show('tower-screen');
    const r = route(), s = r.stops[J.stop];
    $('tw-title').textContent = 'Network Tower · ' + s.name;
    const lvl = 1 + J.towers + (r.difficulty === 'Hard' ? 1 : r.difficulty === 'Easy' ? -0.5 : 0);
    T.start({
      canvas: $('tower'), theme: r.theme, season: D.season(dateOf().getMonth()), level: lvl,
      sound: (n) => Sound.play(n),
      onWin: (sc) => { J.towers++; J.score += sc; show('play'); updateDash(); toast('Tower cleared! +' + sc); stopQuiz(true); },
      onFail: (sc) => {
        J.towerFails++; J.score += Math.round(sc / 2);
        const a = alive(); if (a.length) { const c = a[0]; c.hp = clamp(c.hp - 12, 0, 100); }
        J.morale = clamp(J.morale - 8, 0, 100);
        show('play'); updateDash();
        modal({
          kicker: 'SYSTEM DOWN', title: 'The BOTLORD held the tower', icon: '🤖', cls: 'bad',
          body: ['The malware orbs knocked the crew back down. The climber lost 12 health and morale dropped.', 'Tip: jump over orbs, watch for ones that drop down ladders, and grab the PATCH power-up to delete orbs on contact.'],
          choices: [{ label: '🧗 Try again', primary: true, fn: () => { closeModal(); startTower(); } }].concat(J.towerFails >= 2 ? [{ label: 'Hire a local tech instead ($100)', fn: () => { J.cash = Math.max(0, J.cash - 100); closeModal(); stopQuiz(true); } }] : []),
        });
      },
    });
    towerHud();
  }
  function towerHud() {
    if (screen !== 'tower-screen') return;
    const s = T.stats; if (s) { $('tw-score').textContent = s.score; $('tw-bonus').textContent = s.bonus; $('tw-lives').textContent = '♥'.repeat(Math.max(0, s.lives)); $('tw-shield').classList.toggle('hidden', !s.shield); }
    requestAnimationFrame(towerHud);
  }

  // ---------------- shop / rest / pace / map ----------------
  function openShop(departing) {
    traveling = false; updateDash();
    const body = document.createElement('div');
    const cashLine = el(body, 'p', 'shop-cash');
    const list = el(body, 'div', 'shop');
    const refresh = () => {
      cashLine.textContent = 'Cash: $' + Math.round(J.cash) + ' · Supplies: ' + Math.round(J.supplies) + ' · Security: ' + Math.round(J.sec) + '% · Morale: ' + Math.round(J.morale) + '%';
      list.querySelectorAll('button').forEach((b) => (b.disabled = J.cash < +b.dataset.price));
    };
    SHOP.forEach((it) => {
      const b = el(list, 'button', 'item'); b.dataset.price = it.price;
      el(b, 'strong', '', it.label); el(b, 'span', '', it.desc); el(b, 'em', '', '$' + it.price);
      b.onclick = () => { if (J.cash < it.price) return; J.cash -= it.price; it.apply(J); Sound.play('blip'); refresh(); updateDash(); save(); };
    });
    el(body, 'p', 'muted', departing ? 'Tip: plan on about 1 supply per crew member every 2 days. Patch kits protect you when scammers strike.' : 'Prices are the same at every stop.');
    refresh();
    modal({ kicker: departing ? 'OUTFITTER' : 'GENERAL STORE', title: route().stops[J.stop].name + ' Supply Co.', icon: '🏪', node: body,
      choices: [{ label: departing ? '▶ Hit the road' : 'Done', primary: true, fn: () => { closeModal(); updateDash(); if (departing) { toggleTravel(); } } }] });
  }
  function rest() {
    if (!J || J.over) return;
    traveling = false;
    const d = dateOf(); d.setDate(d.getDate() + 1); J.date = d.toISOString(); J.days++;
    J.supplies = Math.max(0, J.supplies - alive().length * 0.5);
    J.crew.forEach((c) => { if (c.hp > 0) c.hp = clamp(c.hp + (J.supplies > 0 ? 12 : 2), 0, 100); });
    J.morale = clamp(J.morale + 6, 0, 100);
    toast('The crew rests for a day. +health, +morale');
    const h = holidayOn(d);
    if (h && !J.holidays.includes(h.id + d.getFullYear())) { J.holidays.push(h.id + d.getFullYear()); eventQueue.push({ kind: 'holiday', h }); runQueue(); }
    updateDash(); save();
  }
  function cyclePace() { const k = Object.keys(PACE); J.pace = k[(k.indexOf(J.pace) + 1) % k.length]; Sound.play('blip'); updateDash(); }
  let mapOpen = false;
  function openMap() {
    mapOpen = true; const wasTraveling = traveling; traveling = false;
    const r = route();
    const body = document.createElement('div');
    const cv = el(body, 'canvas'); cv.id = 'map-canvas'; cv.width = 480; cv.height = 300;
    const ul = el(body, 'ol', 'stops');
    r.stops.forEach((s, i) => { const li = el(ul, 'li', i < J.stop || (i === J.stop && J.stopCleared) ? 'done' : i === J.stop ? 'here' : ''); el(li, 'strong', '', s.name + ', ' + s.state); el(li, 'span', '', (s.miles ? s.miles + ' mi' : 'start') + (s.tower ? ' · 🗼 tower' : '')); });
    modal({ kicker: 'ROUTE MAP', title: r.name, icon: '🗺', node: body, wide: true, choices: [{ label: 'Close map', primary: true, fn: () => { mapOpen = false; closeModal(); if (wasTraveling) toggleTravel(); } }] });
  }
  function drawMap(cv, routeId, prog) { if (!cv) return; A.map(cv.getContext('2d'), cv.width, cv.height, D.ROUTES, routeId, prog); }

  // ---------------- end ----------------
  function endJourney(success) {
    traveling = false; J.over = true;
    const r = route();
    const crewBonus = alive().length * 500, cashBonus = Math.round(J.cash), secBonus = Math.round(J.sec * 5), morBonus = Math.round(J.morale * 3);
    const final = J.score + (success ? crewBonus + cashBonus + secBonus + morBonus + 1000 : 0);
    const bestK = BEST_KEY + r.id; const prev = +(store.get(bestK) || 0); const isBest = final > prev; if (isBest) store.set(bestK, String(final));
    store.del(SAVE_KEY);
    show('end');
    $('end-title').textContent = success ? (r.stops[r.stops.length - 1].name + '! Journey complete') : 'Journey ended';
    $('end-sub').textContent = success ? rank(final) : 'Your whole crew had to head home. Rest more, keep supplies up and avoid scams next time.';
    const stats = $('end-stats'); stats.innerHTML = '';
    [['Final score', final.toLocaleString()], ['Days on the road', J.days], ['Miles', Math.round(J.milesDone).toLocaleString()], ['Challenges first try', J.firstTry + ' / ' + J.qTotal],
      ['Safe road choices', J.evGood + ' / ' + J.evTotal], ['Towers cleared', J.towers], ['Crew still going', alive().length + ' / 4'], [isBest ? 'NEW BEST!' : 'Best', (isBest ? final : prev).toLocaleString()]]
      .forEach(([k, v]) => { const d = el(stats, 'div', 'stat'); el(d, 'span', '', k); el(d, 'b', '', String(v)); });
    if (success) { const bd = el(stats, 'p', 'muted wide', 'Includes bonuses: crew $' + crewBonus + ', cash ' + cashBonus + ', security ' + secBonus + ', morale ' + morBonus + ', finish 1000.'); bd.style.gridColumn = '1/-1'; }
    const log = $('end-log'); log.innerHTML = '';
    const seen = new Set();
    J.log.filter((l) => l.lesson && !seen.has(l.title) && seen.add(l.title)).forEach((l) => {
      const li = el(log, 'li', l.ok ? 'ok' : 'retry');
      el(li, 'strong', '', (l.ok ? '✔ ' : '↻ ') + l.title); el(li, 'span', '', l.lesson);
    });
    Sound.play(success ? 'win' : 'bad');
  }
  function rank(s) { return s > 14000 ? 'Rank: Cyber Trail Legend 🏆' : s > 10000 ? 'Rank: Trail Guardian 🛡' : s > 6500 ? 'Rank: Road-Wise Defender' : 'Rank: Trail Rookie'; }

  // ---------------- modal + quiz ----------------
  function modalOpen() { return !$('modal').classList.contains('hidden'); }
  function closeModal() { $('modal').classList.add('hidden'); $('modal').className = 'modal hidden'; }
  function modal(o) {
    const m = $('modal'); m.className = 'modal' + (o.cls ? ' ' + o.cls : '') + (o.wide ? ' wide' : '');
    const card = $('m-card'); card.innerHTML = '';
    const head = el(card, 'div', 'm-head');
    if (o.icon) el(head, 'span', 'm-icon', o.icon);
    const ht = el(head, 'div'); el(ht, 'div', 'm-kicker', o.kicker || ''); el(ht, 'h2', 'm-title', o.title || '');
    (o.body || []).forEach((b) => { if (typeof b === 'string') el(card, 'p', '', b); else el(card, 'p', b.cls || '', b.t); });
    if (o.node) card.appendChild(o.node);
    if (o.fx && o.fx.length) el(card, 'p', 'fx', o.fx.join(' · '));
    if (o.prompt) el(card, 'p', 'm-prompt', o.prompt);
    const ch = el(card, 'div', 'm-choices' + (o.choices && o.choices.length > 2 ? ' stack' : ''));
    (o.choices || []).forEach((c, i) => { const b = el(ch, 'button', c.primary ? 'btn primary' : 'btn'); if (o.prompt) b.classList.add('opt'); b.textContent = c.label; b.onclick = () => { Sound.init(); c.fn(); }; b.dataset.k = i + 1; });
    m.classList.remove('hidden'); card.scrollTop = 0;
    const first = ch.querySelector('button.primary') || ch.querySelector('button'); if (first) setTimeout(() => first.focus({ preventScroll: true }), 30);
  }
  function quiz(o) {
    const c = o.c; let attempts = 0, done = false;
    const m = $('modal'); m.className = 'modal quiz' + (o.cls ? ' ' + o.cls : '');
    const card = $('m-card'); card.innerHTML = '';
    const head = el(card, 'div', 'm-head'); el(head, 'span', 'm-icon', '🔐');
    const ht = el(head, 'div'); el(ht, 'div', 'm-kicker', o.kicker); el(ht, 'h2', 'm-title', o.title);
    (o.pre || []).forEach((p) => el(card, 'p', p.cls || '', p.t));
    if (c.title && !o.pre) { const meta = [c.category, c.year].filter(Boolean).join(' · '); el(card, 'div', 'q-meta', c.title + (meta ? ' · ' + meta : '')); }
    if (c.briefing) el(card, 'p', 'brief', c.briefing);
    el(card, 'p', 'm-prompt', c.question);
    const box = el(card, 'div', 'm-choices stack');
    const fb = el(card, 'div', 'feedback hidden');
    const cont = el(card, 'div', 'm-choices');
    shuffle(c.choices.map((_, i) => i)).forEach((orig, i) => {
      const b = el(box, 'button', 'btn opt'); b.dataset.k = i + 1;
      el(b, 'span', 'key', String(i + 1)); el(b, 'span', '', c.choices[orig]);
      b.onclick = () => {
        if (done || b.disabled) return; attempts++;
        fb.innerHTML = ''; fb.classList.remove('hidden');
        if (orig === c.answer) {
          done = true; b.classList.add('correct'); box.querySelectorAll('button').forEach((x) => (x.disabled = true));
          fb.className = 'feedback good'; el(fb, 'strong', '', attempts === 1 ? '✔ Correct on the first try!' : '✔ Correct');
          if (c.explain) el(fb, 'p', '', c.explain);
          if (c.tip) el(fb, 'p', 'tip', '🛡 ' + c.tip);
          if (c.source) el(fb, 'p', 'src', 'Source: ' + c.source);
          Sound.play('good');
          const res = o.onDone(attempts, c);
          if (res.fx && res.fx.length) el(fb, 'p', 'fx', res.fx.join(' · '));
          const nb = el(cont, 'button', 'btn primary', res.label); nb.onclick = res.fn; setTimeout(() => nb.focus({ preventScroll: true }), 30);
          updateDash();
        } else {
          b.classList.add('wrong'); b.disabled = true;
          fb.className = 'feedback bad'; el(fb, 'strong', '', '✖ Not quite. Try again.'); el(fb, 'p', '', c.hint || 'Re-read the question carefully.');
          Sound.play('bad');
        }
      };
    });
    m.classList.remove('hidden'); card.scrollTop = 0;
  }
  let toastT = 0;
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), 2600); }

  // ---------------- input ----------------
  const keyMap = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down' };
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    if (screen === 'tower-screen') {
      if (keyMap[e.key]) { T.input[keyMap[e.key]] = true; e.preventDefault(); }
      if (e.key === ' ' || e.key === 'z' || e.key === 'Z' || e.key === 'x') { if (!e.repeat) T.input.jump = true; e.preventDefault(); }
      return;
    }
    if (modalOpen()) {
      if (/^[1-4]$/.test(e.key)) { const b = $('m-card').querySelector('.opt[data-k="' + e.key + '"]'); if (b && !b.disabled) b.click(); }
      return;
    }
    if (screen === 'play') {
      if (e.key === ' ') { e.preventDefault(); toggleTravel(); }
      if (e.key === 'm' || e.key === 'M') { Sound.on = !Sound.on; toast('Sound ' + (Sound.on ? 'on' : 'off')); }
    }
  });
  addEventListener('keyup', (e) => { if (keyMap[e.key]) T.input[keyMap[e.key]] = false; });
  function bindTouch() {
    document.querySelectorAll('#pad [data-in]').forEach((b) => {
      const k = b.dataset.in;
      const on = (e) => { e.preventDefault(); if (k === 'jump') T.input.jump = true; else T.input[k] = true; b.classList.add('on'); };
      const off2 = (e) => { e.preventDefault(); if (k !== 'jump') T.input[k] = false; b.classList.remove('on'); };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off2); b.addEventListener('pointercancel', off2); b.addEventListener('pointerleave', off2);
    });
  }

  // ---------------- wiring ----------------
  function wire() {
    $('new').onclick = () => { Sound.init(); buildSetup(); };
    $('continue').onclick = () => { Sound.init(); J = loadSave(); if (!J) return buildTitle(); enterPlay(); if (J.atStop && !J.stopCleared) openStop(); };
    $('how').onclick = () => $('howto').classList.toggle('hidden');
    $('setup-back').onclick = buildTitle;
    $('setup-go').onclick = startFromSetup;
    const fm = $('future-mode'); fm.checked = FUTURE; fm.onchange = () => setFuture(fm.checked);
    $('btn-go').onclick = toggleTravel;
    $('btn-pace').onclick = cyclePace;
    $('btn-rest').onclick = rest;
    $('btn-map').onclick = openMap;
    $('btn-shop').onclick = () => openShop(false);
    $('btn-challenge').onclick = openStop;
    $('btn-quit').onclick = () => { traveling = false; save(); buildTitle(); };
    $('tw-quit').onclick = () => { T.stop(); show('play'); updateDash(); openStop(); };
    $('end-again').onclick = buildSetup;
    $('end-title-btn').onclick = buildTitle;
    bindTouch();
  }

  window.ByteTrail = { get J() { return J; }, get screen() { return screen; }, packs: () => packs.map((p) => p.id), dayTick: () => dayTick(), toggleTravel, openStop };

  wire();
  loadPacks().then(() => { $('loading').classList.add('hidden'); buildTitle(); });
})();

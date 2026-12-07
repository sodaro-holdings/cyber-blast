/* Cyber Blast: Silicon Sands — pseudo-3D kart racer with cybersecurity quiz checkpoints.
   Engine: classic segment-projection road renderer (written from scratch for this project). */
(function () {
  'use strict';
  const ART = window.ART;
  const $ = (id) => document.getElementById(id);
  const canvas = $('game'), ctx = canvas.getContext('2d');
  let W = 0, H = 0;

  // ---------------- tuning ----------------
  const STEP = 1 / 60;
  const SEGMENT_LENGTH = 200, RUMBLE_LENGTH = 3, ROAD_WIDTH = 2000, LANES = 3;
  const FOV = 100, CAMERA_HEIGHT = 1000, DRAW_DISTANCE = 300, FOG_DENSITY = 5;
  const CAMERA_DEPTH = 1 / Math.tan((FOV / 2) * Math.PI / 180);
  const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
  const MAX_SPEED = SEGMENT_LENGTH / STEP;
  const ACCEL = MAX_SPEED / 5, BRAKING = -MAX_SPEED, DECEL = -MAX_SPEED / 5;
  const OFFROAD_DECEL = -MAX_SPEED / 2, OFFROAD_LIMIT = MAX_SPEED / 4, CENTRIFUGAL = 0.3;
  const SKY_SPEED = 0.001, NEAR_SPEED = 0.002;
  const KART_W = 460;
  const GATE_FRACTIONS = [0.2, 0.43, 0.66, 0.88];
  const BOOST_FRACTIONS = [0.1, 0.32, 0.55, 0.77, 0.95];
  const MODES = { sprint: { laps: 1, label: 'Sprint' }, gp: { laps: 3, label: 'Grand Prix' } };
  const PLACE_BONUS = [1500, 1000, 700, 500, 300, 200, 100];

  const COLORS = {
    LIGHT: { road: '#3a3242', grass: '#e2ad66', rumble: '#f3e9d6', lane: 'rgba(120,250,255,0.8)' },
    DARK: { road: '#342c3b', grass: '#d59d58', rumble: '#8f3a22' },
    START: { road: '#f5f5f5', grass: '#e2ad66', rumble: '#f5f5f5' },
    FINISH: { road: '#15101c', grass: '#d59d58', rumble: '#15101c' },
    GATE: { road: '#1d5f6c', grass: '#e2ad66', rumble: '#36f1ff', lane: '#c9ffff' },
    FOG: '#efc48c',
  };

  // ---------------- math helpers ----------------
  const U = {
    limit: (v, min, max) => Math.max(min, Math.min(v, max)),
    accelerate: (v, a, dt) => v + a * dt,
    interpolate: (a, b, p) => a + (b - a) * p,
    easeIn: (a, b, p) => a + (b - a) * Math.pow(p, 2),
    easeInOut: (a, b, p) => a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5),
    percentRemaining: (n, total) => (n % total) / total,
    increase(start, inc, max) { let r = start + inc; while (r >= max) r -= max; while (r < 0) r += max; return r; },
    overlap(x1, w1, x2, w2, pct) {
      const half = (pct || 1) / 2;
      return !((x1 + w1 * half < x2 - w2 * half) || (x1 - w1 * half > x2 + w2 * half));
    },
    fog: (d, density) => 1 / Math.pow(Math.E, d * d * density),
    project(p, cx, cy, cz) {
      p.camera.x = (p.world.x || 0) - cx;
      p.camera.y = (p.world.y || 0) - cy;
      p.camera.z = (p.world.z || 0) - cz;
      p.screen.scale = CAMERA_DEPTH / p.camera.z;
      p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * W / 2);
      p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * H / 2);
      p.screen.w = Math.round(p.screen.scale * ROAD_WIDTH * W / 2);
    },
  };
  const wrap = (v, m) => ((v % m) + m) % m;
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function ordinal(n) { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function fmtTime(t) { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); }
  function el(parent, tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; parent.appendChild(e); return e; }

  // ---------------- sound (tiny WebAudio synth, no files) ----------------
  const Sound = {
    ctx: null, on: true, eng: null,
    init() {
      if (this.ctx) return;
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
        o.type = 'sawtooth'; o.frequency.value = 50; f.type = 'lowpass'; f.frequency.value = 380; g.gain.value = 0;
        o.connect(f); f.connect(g); g.connect(this.ctx.destination); o.start();
        this.eng = { o, g };
      } catch (e) { this.ctx = null; }
    },
    resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
    engine(p, active) {
      if (!this.eng) return;
      const t = this.ctx.currentTime;
      this.eng.o.frequency.setTargetAtTime(45 + p * 115, t, 0.1);
      this.eng.g.gain.setTargetAtTime(this.on && active ? 0.035 : 0, t, 0.1);
    },
    blip(freqs, type, dur, vol) {
      if (!this.ctx || !this.on) return;
      const t0 = this.ctx.currentTime; dur = dur || 0.09; vol = vol || 0.05;
      freqs.forEach((fr, i) => {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain(), t = t0 + i * dur;
        o.type = type || 'square'; o.frequency.value = fr;
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(this.ctx.destination); o.start(t); o.stop(t + dur + 0.02);
      });
    },
    boost() { this.blip([220, 330, 495, 740], 'sawtooth', 0.05, 0.035); },
    thud() { this.blip([110, 70], 'square', 0.08, 0.07); },
  };

  // ---------------- state ----------------
  let segments = [], trackLength = 0, gates = [], cars = [];
  let position = 0, speed = 0, playerX = 0, playerY = 0, steer = 0;
  let skyOffset = 0, nearOffset = 0;
  let state = 'loading', prevState = null;
  let race = null;
  let boostT = 0, throttleT = 0, shield = false;
  let msgT = 0, countdownT = 0, lastCount = 0, finishT = 0;
  const keys = { left: false, right: false, faster: false, slower: false };
  const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  let packs = [], selectedPack = null, selectedMode = 'sprint';
  const dust = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), s: Math.random() * 2 + 0.6, v: Math.random() * 0.12 + 0.04 }));

  // ---------------- track ----------------
  const LEN = { SHORT: 25, MEDIUM: 50, LONG: 100 };
  const CURVE = { EASY: 2, MEDIUM: 4, HARD: 6 };
  const HILL = { LOW: 20, MEDIUM: 40, HIGH: 60 };

  function lastY() { return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y; }
  function findSegment(z) { return segments[Math.floor(z / SEGMENT_LENGTH) % segments.length]; }
  function addSegment(curve, y) {
    const n = segments.length;
    segments.push({
      index: n,
      p1: { world: { y: lastY(), z: n * SEGMENT_LENGTH }, camera: {}, screen: {} },
      p2: { world: { y, z: (n + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
      curve, sprites: [], cars: [],
      color: Math.floor(n / RUMBLE_LENGTH) % 2 ? COLORS.DARK : COLORS.LIGHT,
    });
  }
  function addRoad(enter, hold, leave, curve, y) {
    const startY = lastY(), endY = startY + (y || 0) * SEGMENT_LENGTH, total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSegment(U.easeIn(0, curve, n / enter), U.easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) addSegment(curve, U.easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) addSegment(U.easeInOut(curve, 0, n / leave), U.easeInOut(startY, endY, (enter + hold + n) / total));
  }
  const straight = (n) => addRoad(n, n, n, 0, 0);
  const curveRd = (n, c, h) => addRoad(n, n, n, c, h || 0);
  const hill = (n, h) => addRoad(n, n, n, 0, h);
  function sCurves() {
    const M = LEN.MEDIUM;
    addRoad(M, M, M, -CURVE.EASY, 0); addRoad(M, M, M, CURVE.MEDIUM, HILL.MEDIUM);
    addRoad(M, M, M, CURVE.EASY, -HILL.LOW); addRoad(M, M, M, -CURVE.EASY, HILL.MEDIUM);
    addRoad(M, M, M, -CURVE.MEDIUM, -HILL.MEDIUM);
  }
  function bumps() { [5, -2, -5, 8, 5, -7, 5, -2].forEach((h) => addRoad(10, 10, 10, 0, h)); }

  function buildTrack() {
    segments = []; gates = [];
    straight(LEN.SHORT);
    hill(LEN.SHORT, HILL.LOW);
    curveRd(LEN.MEDIUM, CURVE.MEDIUM, HILL.LOW);
    straight(LEN.MEDIUM);
    sCurves();
    hill(LEN.MEDIUM, HILL.HIGH);
    curveRd(LEN.MEDIUM, -CURVE.HARD, 0);
    bumps();
    straight(LEN.SHORT);
    curveRd(LEN.LONG, CURVE.MEDIUM, -HILL.MEDIUM);
    curveRd(LEN.MEDIUM, -CURVE.EASY, HILL.LOW);
    curveRd(LEN.MEDIUM, -CURVE.MEDIUM, 0);
    curveRd(LEN.MEDIUM, CURVE.HARD, -HILL.LOW);
    const n = LEN.MEDIUM; addRoad(n, n, n, -CURVE.EASY, -lastY() / SEGMENT_LENGTH); // glide back to start height
    trackLength = segments.length * SEGMENT_LENGTH;

    const startIdx = findSegment(PLAYER_Z).index;
    segments[startIdx + 2].color = COLORS.START;
    segments[startIdx + 3].color = COLORS.START;
    for (let i = 0; i < RUMBLE_LENGTH; i++) segments[segments.length - 1 - i].color = COLORS.FINISH;
    populate();
  }

  function addSprite(n, def, offset) { if (segments[n]) segments[n].sprites.push({ def, offset }); }

  function populate() {
    const S = ART.sprites, len = segments.length;
    let seed = 7; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const pick = (a) => a[Math.floor(r() * a.length)];
    const reserved = new Set();

    GATE_FRACTIONS.forEach((f, i) => {
      const idx = Math.floor(f * len);
      gates.push({ id: i, segIndex: idx });
      addSprite(idx, S.gate, 0);
      for (let k = -2; k <= 2; k++) segments[idx + k].color = COLORS.GATE;
      for (let j = 6; j <= 46; j += 8) { addSprite(idx - j, S.pylon, -1.15); addSprite(idx - j, S.pylon, 1.15); }
      addSprite(idx - 70, S.checkpointSign, -1.3);
      for (let k = -80; k <= 10; k++) reserved.add(idx + k);
    });
    BOOST_FRACTIONS.forEach((f, i) => {
      const idx = Math.floor(f * len), off = [0, -0.5, 0.5][i % 3];
      for (let k = 0; k < 12; k++) segments[idx + k].boost = off;
    });
    let signNo = 0;
    for (let n = 120; n < len - 60; n += 150 + Math.floor(r() * 60)) {
      if (reserved.has(n)) continue;
      addSprite(n, S.signs[signNo++ % S.signs.length], signNo % 2 ? 1.3 : -1.3);
    }
    for (let n = 12; n < len; n += 3 + Math.floor(r() * 5)) {
      const side = r() < 0.5 ? -1 : 1, roll = r();
      if (roll < 0.33) addSprite(n, pick(S.spires), side * (1.7 + r() * 2.5));
      else if (roll < 0.52) addSprite(n, pick(S.boulders), side * (1.3 + r() * 1.6));
      else if (roll < 0.68) addSprite(n, pick(S.mesas), side * (4 + r() * 4));
      else if (roll < 0.73) addSprite(n, S.ribs, side * (2.6 + r() * 2));
      else if (roll < 0.8) addSprite(n, pick(S.obelisks), side * (1.6 + r() * 1.5));
      else if (roll < 0.84) addSprite(n, S.dish, side * (2.2 + r() * 2));
    }
  }

  // ---------------- rivals ----------------
  function resetCars() {
    segments.forEach((s) => (s.cars.length = 0));
    cars = ART.rivals.map((rv, i) => {
      const car = {
        name: rv.name, img: rv.img, color: rv.color,
        offset: i % 2 ? 0.5 : -0.5,
        z: (PLAYER_Z + (i + 1) * SEGMENT_LENGTH * 6) % trackLength,
        lap: 0, percent: 0,
        baseSpeed: MAX_SPEED * (0.7 + i * 0.03 + Math.random() * 0.03),
      };
      car.speed = car.baseSpeed;
      findSegment(car.z).cars.push(car);
      return car;
    });
  }
  const carTotal = (c) => c.lap * trackLength + c.z;
  const playerTotal = () => (race.lap - 1) * trackLength + position + PLAYER_Z;
  function racePosition() { const p = playerTotal(); return 1 + cars.filter((c) => carTotal(c) > p).length; }

  function carSteer(car, carSeg, playerSeg, playerW) {
    const carW = KART_W / ROAD_WIDTH;
    for (let i = 1; i < 20; i++) {
      const seg = segments[(carSeg.index + i) % segments.length];
      if (seg === playerSeg && car.speed > speed && U.overlap(playerX, playerW, car.offset, carW, 1.2)) {
        const dir = playerX > 0.5 ? -1 : playerX < -0.5 ? 1 : car.offset > playerX ? 1 : -1;
        return (dir / i) * (car.speed - speed) / MAX_SPEED;
      }
      for (const o of seg.cars) {
        if (o !== car && car.speed > o.speed && U.overlap(car.offset, carW, o.offset, carW, 1.2)) {
          const dir = o.offset > 0.5 ? -1 : o.offset < -0.5 ? 1 : car.offset > o.offset ? 1 : -1;
          return (dir / i) * (car.speed - o.speed) / MAX_SPEED;
        }
      }
    }
    if (car.offset < -0.9) return 0.05;
    if (car.offset > 0.9) return -0.05;
    return 0;
  }

  function moveCars(dt, playerSeg, racing) {
    const pTot = racing ? playerTotal() : 0, playerW = KART_W / ROAD_WIDTH;
    for (const car of cars) {
      const oldSeg = findSegment(car.z);
      if (racing) { // gentle rubber-banding keeps the pack in sight
        const diff = carTotal(car) - pTot;
        car.speed = car.baseSpeed * (diff < -trackLength * 0.2 ? 1.15 : diff > trackLength * 0.2 ? 0.9 : 1);
      }
      car.offset = U.limit(car.offset + carSteer(car, oldSeg, playerSeg, playerW), -1.5, 1.5);
      const oldZ = car.z;
      car.z = U.increase(car.z, dt * car.speed, trackLength);
      if (car.z < oldZ) car.lap++;
      car.percent = U.percentRemaining(car.z, SEGMENT_LENGTH);
      const newSeg = findSegment(car.z);
      if (oldSeg !== newSeg) { const i = oldSeg.cars.indexOf(car); if (i >= 0) oldSeg.cars.splice(i, 1); newSeg.cars.push(car); }
    }
  }

  // ---------------- update ----------------
  function scroll(seg, start) {
    let d = position - start;
    if (d < -trackLength / 2) d += trackLength;
    skyOffset = U.increase(skyOffset, SKY_SPEED * seg.curve * d / SEGMENT_LENGTH, 1);
    nearOffset = U.increase(nearOffset, NEAR_SPEED * seg.curve * d / SEGMENT_LENGTH, 1);
  }

  function attract(dt) { // auto-drive used behind menus
    const seg = findSegment(position + PLAYER_Z), start = position;
    speed = U.limit(U.accelerate(speed, speed < MAX_SPEED * 0.6 ? ACCEL : DECEL, dt), 0, MAX_SPEED);
    playerX += (-seg.curve * 0.12 - playerX) * Math.min(1, dt * 2);
    steer = 0; boostT = Math.max(0, boostT - dt); throttleT = 0;
    moveCars(dt, seg, false);
    position = U.increase(position, dt * speed, trackLength);
    scroll(seg, start);
  }

  function drive(dt) {
    const seg = findSegment(position + PLAYER_Z);
    const playerW = KART_W / ROAD_WIDTH, sp = speed / MAX_SPEED, dx = dt * 2 * sp, start = position;
    if (isTouch && touchUsed) keys.faster = !keys.slower;

    moveCars(dt, seg, true);
    position = U.increase(position, dt * speed, trackLength);

    steer = keys.left ? -1 : keys.right ? 1 : 0;
    playerX += steer * dx;
    playerX -= dx * sp * seg.curve * CENTRIFUGAL;

    boostT = Math.max(0, boostT - dt);
    throttleT = Math.max(0, throttleT - dt);
    const cap = MAX_SPEED * (boostT > 0 ? 1.4 : 1) * (throttleT > 0 ? 0.55 : 1);
    if (keys.slower) speed = U.accelerate(speed, BRAKING, dt);
    else if (boostT > 0) speed = U.accelerate(speed, ACCEL * 2, dt);
    else if (keys.faster) speed = U.accelerate(speed, ACCEL, dt);
    else speed = U.accelerate(speed, DECEL, dt);

    if (playerX < -1 || playerX > 1) {
      if (speed > OFFROAD_LIMIT) speed = U.accelerate(speed, OFFROAD_DECEL, dt);
      for (const s of seg.sprites) {
        if (!s.def.collide) continue;
        const sw = s.def.w / ROAD_WIDTH, sx = s.offset + (s.offset > 0 ? sw / 2 : -sw / 2);
        if (U.overlap(playerX, playerW, sx, sw)) {
          speed = MAX_SPEED / 5;
          position = U.increase(seg.p1.world.z, -PLAYER_Z, trackLength);
          if (msgT <= 0) setMsg('CRASH! Stay on the road', 'bad', 0.8);
          Sound.thud();
          break;
        }
      }
    }
    for (const car of seg.cars) {
      if (speed > car.speed && U.overlap(playerX, playerW, car.offset, KART_W / ROAD_WIDTH, 0.8)) {
        if (shield) {
          shield = false;
          car.offset = U.limit(car.offset + (car.offset > playerX ? 0.8 : -0.8), -1.5, 1.5);
          setMsg('SHIELD DEFLECTED ' + car.name, 'cyan', 1.3);
          Sound.blip([660, 990], 'triangle', 0.08);
        } else {
          speed = car.speed * (car.speed / speed);
          position = U.increase(car.z, -PLAYER_Z, trackLength);
          setMsg('BLOCKED BY ' + car.name, 'bad', 0.9);
          Sound.thud();
        }
        break;
      }
    }
    playerX = U.limit(playerX, -3, 3);
    if (speed > cap) speed = Math.max(cap, U.accelerate(speed, DECEL * 3, dt));
    speed = Math.max(0, speed);

    const now = findSegment(position + PLAYER_Z);
    if (now.boost !== undefined && Math.abs(playerX - now.boost) < 0.3 && boostT < 0.5) {
      boostT = 1.2; Sound.boost(); setMsg('DATA STREAM BOOST', 'cyan', 0.8);
    }

    // laps (detect wrap-around in either direction)
    if (start - position > trackLength / 2) {
      race.lap++; race.cleared.clear(); race.lastSeg = -1;
      if (race.lap > race.laps) { finishRace(); return; }
      setMsg(race.lap === race.laps ? 'FINAL LAP' : 'LAP ' + race.lap, 'sand', 1.5);
      Sound.blip([660, 880], 'square', 0.1);
    } else if (position - start > trackLength / 2) {
      race.lap = Math.max(1, race.lap - 1);
    }
    scroll(seg, start);

    // checkpoints
    const idx = now.index;
    for (const g of gates) {
      if (!race.cleared.has(g.id) && race.lastSeg < g.segIndex && idx >= g.segIndex) {
        race.lastSeg = idx; openChallenge(g); return;
      }
    }
    race.lastSeg = idx;
  }

  function update(dt) {
    updateDust(dt);
    if (msgT > 0) { msgT -= dt; if (msgT <= 0) $('hud-msg').classList.add('hidden'); }
    switch (state) {
      case 'title': case 'results': attract(dt); break;
      case 'countdown': {
        countdownT -= dt;
        const n = Math.ceil(countdownT - 0.4);
        if (n !== lastCount && n >= 1) { lastCount = n; Sound.blip([440], 'square', 0.15); }
        if (countdownT <= 0.4) { state = 'racing'; setMsg('GO!', 'good', 0.9); Sound.blip([880], 'square', 0.3); }
        break;
      }
      case 'racing': race.time += dt; drive(dt); break;
      case 'finished': finishT -= dt; attract(dt); if (finishT <= 0) showResults(); break;
    }
  }

  function updateDust(dt) {
    const seg = segments.length ? findSegment(position + PLAYER_Z) : null;
    const drift = seg ? -seg.curve * (speed / MAX_SPEED) * 0.05 : 0;
    const moving = state === 'challenge' || state === 'paused' ? 0 : 1;
    for (const p of dust) {
      p.x = wrap(p.x + (p.v + drift) * dt * moving, 1);
      p.y = wrap(p.y + 0.015 * dt * moving, 1);
    }
  }

  // ---------------- rendering ----------------
  function quad(x1, y1, x2, y2, x3, y3, x4, y4, color) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4); ctx.closePath(); ctx.fill();
  }

  function drawSegment(seg) {
    const a = seg.p1.screen, b = seg.p2.screen, c = seg.color;
    const x1 = a.x, y1 = a.y, w1 = a.w, x2 = b.x, y2 = b.y, w2 = b.w;
    const r1 = w1 / Math.max(6, 2 * LANES), r2 = w2 / Math.max(6, 2 * LANES);
    const l1 = w1 / Math.max(32, 8 * LANES), l2 = w2 / Math.max(32, 8 * LANES);
    ctx.fillStyle = c.grass; ctx.fillRect(0, y2, W, y1 - y2);
    quad(x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, c.rumble);
    quad(x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, c.rumble);
    quad(x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, c.road);
    if (seg.boost !== undefined) {
      const o = seg.boost, h = 0.2;
      quad(x1 + w1 * (o - h), y1, x1 + w1 * (o + h), y1, x2 + w2 * (o + h), y2, x2 + w2 * (o - h), y2, seg.index % 2 ? '#00e1ff' : '#a6fdff');
    }
    if (c.lane) {
      const lw1 = (w1 * 2) / LANES, lw2 = (w2 * 2) / LANES;
      let lx1 = x1 - w1 + lw1, lx2 = x2 - w2 + lw2;
      for (let l = 1; l < LANES; l++, lx1 += lw1, lx2 += lw2) quad(lx1 - l1 / 2, y1, lx1 + l1 / 2, y1, lx2 + l2 / 2, y2, lx2 - l2 / 2, y2, c.lane);
    }
    if (seg.fog < 1) { ctx.globalAlpha = 1 - seg.fog; ctx.fillStyle = COLORS.FOG; ctx.fillRect(0, y2, W, y1 - y2); ctx.globalAlpha = 1; }
  }

  function drawSprite(img, worldW, scale, x, y, ox, oy, clipY) {
    const dw = Math.min(worldW * scale * W / 2, W * 4), dh = dw * img.height / img.width;
    x += dw * ox; y += dh * oy;
    const clipH = clipY ? Math.max(0, y + dh - clipY) : 0;
    if (clipH < dh && dw > 0.5) ctx.drawImage(img, 0, 0, img.width, img.height - img.height * clipH / dh, x, y, dw, dh - clipH);
    return { x, y, dw, dh, visible: clipH < dh };
  }

  function drawSun(x, y, r, color) {
    const g = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 3.2);
    g.addColorStop(0, 'rgba(255,236,200,0.55)'); g.addColorStop(1, 'rgba(255,200,140,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r * 3.2, y - r * 3.2, r * 6.4, r * 6.4);
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }

  function drawLayer(img, offset, bottomY, drawH) {
    const drawW = drawH * img.width / img.height;
    for (let x = -wrap(offset, 1) * drawW; x < W; x += drawW) ctx.drawImage(img, x, bottomY - drawH, drawW + 1, drawH);
  }

  function drawBackground() {
    const hz = H / 2;
    const g = ctx.createLinearGradient(0, 0, 0, hz);
    g.addColorStop(0, '#1a1030'); g.addColorStop(0.35, '#4a2440'); g.addColorStop(0.72, '#b4573c'); g.addColorStop(1, '#f3bd7c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, hz + 2);
    ctx.fillStyle = COLORS.FOG; ctx.fillRect(0, hz, W, H - hz);
    for (const s of ART.stars) { ctx.globalAlpha = s.a; ctx.fillStyle = '#fff'; ctx.fillRect(wrap(s.x - skyOffset * 0.5, 1) * W, s.y * H, 2, 2); }
    ctx.globalAlpha = 1;
    const span = W * 1.8, r = Math.min(W, H) * 0.075;
    drawSun(wrap(W * 0.72 - skyOffset * W * 3, span) - W * 0.4, hz * 0.45, r, '#fff3d6');
    drawSun(wrap(W * 0.5 - skyOffset * W * 3, span) - W * 0.4, hz * 0.66, r * 0.45, '#ffd2a0');
    drawLayer(ART.layers.far, skyOffset, hz + H * 0.02, H * 0.26);
    drawLayer(ART.layers.near, nearOffset, hz + H * 0.05, H * 0.2);
  }

  function drawPlayer(seg, pct, sp) {
    const scale = CAMERA_DEPTH / PLAYER_Z;
    const camY = U.interpolate(seg.p1.camera.y, seg.p2.camera.y, pct);
    const bounce = (state === 'racing' ? Math.random() * 2 * sp : 0) * (H / 480);
    let dw = KART_W * scale * W / 2;
    dw = Math.min(dw, H * 0.55);
    const dh = dw * ART.player.height / ART.player.width;
    const x = W / 2, y = H / 2 - scale * camY * H / 2 - H * 0.015 + bounce;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(steer * 0.05 + (state === 'racing' ? -seg.curve * 0.006 * sp : 0));
    if (shield) {
      ctx.fillStyle = 'rgba(120,250,255,0.18)'; ctx.strokeStyle = 'rgba(160,255,255,0.8)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, -dh * 0.5, dw * 0.62, dh * 0.75, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.drawImage(ART.player, -dw / 2, -dh, dw, dh);
    // thruster flames
    ctx.globalCompositeOperation = 'lighter';
    const fr = dw * 0.075 * (0.7 + sp * 0.6 + (boostT > 0 ? 0.7 : 0)) * (0.85 + Math.random() * 0.3);
    [-0.3, 0.3].forEach((fx) => {
      const cx = fx * dw, cy = -dh * 0.29;
      const fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, fr * 1.8);
      fg.addColorStop(0, boostT > 0 ? 'rgba(220,255,255,1)' : 'rgba(255,240,200,1)');
      fg.addColorStop(0.4, boostT > 0 ? 'rgba(0,220,255,0.8)' : 'rgba(255,140,40,0.7)');
      fg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(cx, cy, fr * 1.8, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
  }

  function render() {
    if (!segments.length) return;
    const baseSeg = findSegment(position), basePct = U.percentRemaining(position, SEGMENT_LENGTH);
    const playerSeg = findSegment(position + PLAYER_Z), playerPct = U.percentRemaining(position + PLAYER_Z, SEGMENT_LENGTH);
    const sp = speed / MAX_SPEED;
    playerY = U.interpolate(playerSeg.p1.world.y, playerSeg.p2.world.y, playerPct);

    drawBackground();

    let maxy = H, x = 0, dx = -(baseSeg.curve * basePct);
    for (let n = 0; n < DRAW_DISTANCE; n++) {
      const seg = segments[(baseSeg.index + n) % segments.length];
      const looped = seg.index < baseSeg.index;
      seg.fog = U.fog(n / DRAW_DISTANCE, FOG_DENSITY);
      seg.clip = maxy;
      const camZ = position - (looped ? trackLength : 0);
      U.project(seg.p1, playerX * ROAD_WIDTH - x, playerY + CAMERA_HEIGHT, camZ);
      U.project(seg.p2, playerX * ROAD_WIDTH - x - dx, playerY + CAMERA_HEIGHT, camZ);
      x += dx; dx += seg.curve;
      if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;
      drawSegment(seg);
      maxy = seg.p1.screen.y;
    }

    for (let n = DRAW_DISTANCE - 1; n > 0; n--) {
      const seg = segments[(baseSeg.index + n) % segments.length];
      if (seg.p1.camera.z > CAMERA_DEPTH) {
        for (const car of seg.cars) {
          const sc = U.interpolate(seg.p1.screen.scale, seg.p2.screen.scale, car.percent);
          const sx = U.interpolate(seg.p1.screen.x, seg.p2.screen.x, car.percent) + sc * car.offset * ROAD_WIDTH * W / 2;
          const sy = U.interpolate(seg.p1.screen.y, seg.p2.screen.y, car.percent);
          const d = drawSprite(car.img, KART_W, sc, sx, sy, -0.5, -1, seg.clip);
          if (d.visible && d.dw > 55 && state !== 'title') {
            ctx.font = '700 ' + Math.round(U.limit(d.dw * 0.11, 10, 18)) + "px Orbitron, sans-serif";
            ctx.textAlign = 'center'; ctx.fillStyle = car.color; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 3;
            ctx.strokeText(car.name, d.x + d.dw / 2, d.y - 6); ctx.fillText(car.name, d.x + d.dw / 2, d.y - 6);
          }
        }
        for (const s of seg.sprites) {
          const sc = seg.p1.screen.scale;
          const sx = seg.p1.screen.x + sc * s.offset * ROAD_WIDTH * W / 2;
          drawSprite(s.def.img, s.def.w, sc, sx, seg.p1.screen.y, s.def.center ? -0.5 : s.offset < 0 ? -1 : 0, -1, seg.clip);
        }
      }
      if (seg === playerSeg) drawPlayer(playerSeg, playerPct, sp);
    }

    // blowing sand
    ctx.fillStyle = 'rgba(255,222,170,0.35)';
    for (const p of dust) ctx.fillRect(p.x * W, (0.3 + p.y * 0.7) * H, p.s * 3, p.s);

    // boost speed lines
    if (boostT > 0 && state === 'racing') {
      ctx.strokeStyle = 'rgba(150,255,255,0.35)'; ctx.lineWidth = 2;
      for (let i = 0; i < 16; i++) {
        const a = Math.random() * Math.PI * 2, r1 = Math.max(W, H) * (0.35 + Math.random() * 0.2), r2 = r1 + H * 0.2;
        ctx.beginPath(); ctx.moveTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1); ctx.lineTo(W / 2 + Math.cos(a) * r2, H / 2 + Math.sin(a) * r2); ctx.stroke();
      }
    }

    if (state === 'countdown') {
      const n = Math.ceil(countdownT - 0.4);
      if (n >= 1) {
        ctx.font = '900 ' + Math.round(H * 0.22) + 'px Orbitron, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#36f1ff'; ctx.strokeStyle = '#062027'; ctx.lineWidth = 10;
        ctx.strokeText(n, W / 2, H * 0.36); ctx.fillText(n, W / 2, H * 0.36);
        ctx.textBaseline = 'alphabetic';
      }
    }
  }

  // ---------------- HUD ----------------
  const hudCache = {};
  function setText(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; } }
  function setMsg(text, cls, secs) {
    const m = $('hud-msg'); m.textContent = text; m.className = 'hud-msg ' + (cls || ''); msgT = secs || 1.2;
  }
  function updateHud() {
    Sound.engine(speed / MAX_SPEED, state === 'racing' || state === 'countdown');
    if (!race || !['racing', 'countdown', 'challenge', 'finished'].includes(state)) return;
    setText('hud-lap', Math.min(race.lap, race.laps) + '/' + race.laps);
    setText('hud-pos', ordinal(race.finished ? race.place : racePosition()));
    setText('hud-score', String(race.score));
    setText('hud-time', fmtTime(race.time));
    setText('hud-intel', race.log.length + '/' + race.totalGates);
    setText('hud-speed', String(Math.round(speed / MAX_SPEED * 240)));
    $('hud-bar').style.width = Math.min(100, speed / (MAX_SPEED * 1.4) * 100) + '%';
    const st = (boostT > 0 ? '<span class="boost">TURBO</span>' : '') + (shield ? '<span class="shield">SHIELD</span>' : '') + (throttleT > 0 ? '<span class="lag">LAG</span>' : '');
    if (hudCache.status !== st) { hudCache.status = st; $('hud-status').innerHTML = st; }
    let near = false;
    if (state === 'racing') {
      const idx = findSegment(position + PLAYER_Z).index;
      for (const g of gates) { const d = g.segIndex - idx; if (!race.cleared.has(g.id) && d > 0 && d < 70) near = true; }
    }
    $('hud-alert').classList.toggle('hidden', !near);
  }

  // ---------------- content packs ----------------
  function validatePack(p) {
    if (!p || !p.id || !Array.isArray(p.challenges)) { console.warn('[CyberBlast] Skipping invalid pack (needs id + challenges[]):', p); return null; }
    const good = p.challenges.filter((c, i) => {
      const ok = c && c.question && Array.isArray(c.choices) && c.choices.length >= 2 && c.choices.length <= 4 &&
        Number.isInteger(c.answer) && c.answer >= 0 && c.answer < c.choices.length;
      if (!ok) console.warn('[CyberBlast] Pack "' + p.id + '": skipping challenge #' + i + ' (' + (c && c.id) + ') — needs question, 2–4 choices and a valid answer index.');
      return ok;
    });
    return Object.assign({}, p, { challenges: good });
  }
  function loadPacks() {
    const list = window.CYBER_MANIFEST || [];
    return new Promise((resolve) => {
      let i = 0;
      const next = () => {
        if (i >= list.length) return resolve();
        const s = document.createElement('script');
        s.src = list[i++]; s.onload = next;
        s.onerror = () => { console.warn('[CyberBlast] Could not load pack file:', s.src); next(); };
        document.head.appendChild(s);
      };
      next();
    }).then(() => { packs = (window.CYBER_PACKS || []).map(validatePack).filter((p) => p && p.challenges.length); });
  }
  function poolFor(id) {
    if (id === '__all__') return packs.reduce((a, p) => a.concat(p.challenges), []);
    const p = packs.find((x) => x.id === id);
    return p ? p.challenges.slice() : [];
  }

  // ---------------- menus ----------------
  const TYPE_LABEL = { weekly: 'WEEKLY BRIEFING', history: 'HALL OF INFAMY', basics: 'TRAINING', mixed: 'ALL PACKS' };
  function bestKey() { return 'cyberblast.best.' + selectedPack + '.' + selectedMode; }
  function getBest(k) { try { return parseInt(localStorage.getItem(k) || '0', 10) || 0; } catch (e) { return 0; } }
  function updateBest() { const b = getBest(bestKey()); $('best').textContent = b ? 'Best score on this mission: ' + b : ''; }

  function buildTitle() {
    const box = $('packs'); box.innerHTML = '';
    const weekly = packs.filter((p) => p.type === 'weekly').sort((a, b) => (b.released || '').localeCompare(a.released || ''));
    const others = packs.filter((p) => p.type !== 'weekly');
    const total = packs.reduce((n, p) => n + p.challenges.length, 0);
    const entries = weekly.concat(others).map((p) => ({ id: p.id, name: p.name, type: p.type, desc: p.description, count: p.challenges.length, isNew: p === weekly[0], released: p.released }));
    if (packs.length > 1) entries.push({ id: '__all__', name: 'Mixed Mission', type: 'mixed', desc: 'Every challenge from every pack, shuffled together.', count: total });
    if (!entries.length) { el(box, 'div', 'loading', 'No mission packs found. Check content/manifest.js.'); return; }
    if (!entries.find((e) => e.id === selectedPack)) selectedPack = entries[0].id;
    entries.forEach((e) => {
      const b = el(box, 'button', 'pack' + (e.id === selectedPack ? ' active' : ''));
      el(b, 'span', 'pack-type', TYPE_LABEL[e.type] || (e.type || 'PACK').toUpperCase());
      el(b, 'span', 'pack-name', e.name);
      if (e.desc) el(b, 'span', 'pack-desc', e.desc);
      el(b, 'span', 'pack-meta', e.count + ' challenges' + (e.released ? ' · ' + e.released : ''));
      if (e.isNew) el(b, 'span', 'badge', 'NEW THIS WEEK');
      b.addEventListener('click', () => {
        selectedPack = e.id;
        box.querySelectorAll('.pack').forEach((x) => x.classList.toggle('active', x === b));
        updateBest();
      });
    });
    $('start').disabled = false; $('start').textContent = 'START ENGINES';
    updateBest();
  }

  function showTitle() {
    state = 'title';
    ['hud', 'results', 'pause', 'challenge', 'touch'].forEach((id) => $(id).classList.add('hidden'));
    $('title').classList.remove('hidden');
    shield = false; boostT = 0; resetCars();
    updateBest();
  }

  // ---------------- race flow ----------------
  function startRace() {
    const pool = poolFor(selectedPack);
    if (!pool.length) return;
    const laps = MODES[selectedMode].laps, total = laps * gates.length;
    let queue = [];
    while (queue.length < total) queue = queue.concat(shuffle(pool.slice()));
    race = {
      laps, lap: 1, time: 0, score: 0, queue: queue.slice(0, total), totalGates: total, gateCount: 0,
      cleared: new Set(), lastSeg: -1, log: [], streak: 0, firstTry: 0, finished: false, cur: null, place: 0,
    };
    position = 0; speed = 0; playerX = 0; boostT = 0; throttleT = 0; shield = false; steer = 0;
    resetCars();
    Sound.init(); Sound.resume();
    ['title', 'results', 'pause', 'challenge'].forEach((id) => $(id).classList.add('hidden'));
    $('hud').classList.remove('hidden');
    $('touch').classList.toggle('hidden', !isTouch);
    Object.keys(hudCache).forEach((k) => delete hudCache[k]);
    state = 'countdown'; countdownT = 3.4; lastCount = 0;
  }

  function finishRace() {
    race.finished = true;
    race.place = racePosition();
    race.placeBonus = PLACE_BONUS[race.place - 1] || 0;
    race.score += race.placeBonus;
    state = 'finished'; finishT = 3;
    $('hud-alert').classList.add('hidden');
    setMsg(race.place === 1 ? 'FINISH! 1ST PLACE' : 'FINISH! ' + ordinal(race.place).toUpperCase(), 'sand', 3);
    Sound.blip([523, 659, 784, 1047], 'square', 0.12);
    try {
      const k = bestKey(), prev = getBest(k);
      race.prevBest = prev;
      if (race.score > prev) localStorage.setItem(k, String(race.score));
    } catch (e) { /* storage unavailable: best score just isn't saved */ }
  }

  function showResults() {
    state = 'results';
    $('hud').classList.add('hidden'); $('touch').classList.add('hidden');
    $('res-title').textContent = race.place === 1 ? '1ST PLACE — NETWORK DEFENDED' : ordinal(race.place).toUpperCase() + ' PLACE — THREATS GOT AHEAD';
    const stats = $('res-stats'); stats.innerHTML = '';
    const acc = race.log.length ? Math.round(race.firstTry / race.log.length * 100) : 0;
    [['SCORE', race.score], ['TIME', fmtTime(race.time)], ['FIRST-TRY', race.firstTry + '/' + race.log.length + ' (' + acc + '%)'],
      ['PLACE BONUS', '+' + race.placeBonus], [race.score > race.prevBest ? 'NEW BEST!' : 'BEST', Math.max(race.score, race.prevBest || 0)]]
      .forEach(([l, v]) => { const s = el(stats, 'div', 'stat'); el(s, 'span', 'lbl', l); el(s, 'span', 'val', String(v)); });
    const log = $('res-log'); log.innerHTML = '';
    race.log.forEach((e) => {
      const li = el(log, 'li', e.attempts === 1 ? '' : 'missed');
      el(li, 'div', 't', (e.attempts === 1 ? '✔ ' : '↻ ') + (e.c.title || e.c.question) + (e.attempts > 1 ? '  (' + e.attempts + ' tries)' : ''));
      el(li, 'div', 'd', e.c.tip || e.c.explain || '');
    });
    $('results').classList.remove('hidden');
  }

  // ---------------- checkpoint challenges ----------------
  function openChallenge(gate) {
    const c = race.queue[race.gateCount % race.queue.length];
    race.gateCount++;
    const order = shuffle(c.choices.map((_, i) => i));
    race.cur = { c, gate, attempts: 0, solved: false, order };
    state = 'challenge';
    $('hud-alert').classList.add('hidden');
    Sound.blip([392, 523], 'triangle', 0.1);
    $('ch-gate').textContent = 'FIREWALL CHECKPOINT ' + race.gateCount + ' / ' + race.totalGates;
    const cat = [c.category, c.year].filter(Boolean).join(' · ');
    $('ch-cat').textContent = cat; $('ch-cat').classList.toggle('hidden', !cat);
    $('ch-title').textContent = c.title || 'Intel Challenge';
    $('ch-brief').textContent = c.briefing || ''; $('ch-brief').classList.toggle('hidden', !c.briefing);
    $('ch-q').textContent = c.question;
    const box = $('ch-choices'); box.innerHTML = '';
    order.forEach((orig, i) => {
      const b = el(box, 'button', 'choice');
      el(b, 'span', 'key', String(i + 1)); el(b, 'span', 'txt', c.choices[orig]);
      b.addEventListener('click', () => answer(orig, b));
    });
    $('ch-feedback').className = 'feedback hidden';
    $('ch-continue').classList.add('hidden');
    $('challenge').classList.remove('hidden');
    $('challenge').scrollTop = 0;
  }

  function answer(orig, btn) {
    const cur = race && race.cur;
    if (!cur || cur.solved || btn.disabled) return;
    cur.attempts++;
    const c = cur.c, fb = $('ch-feedback');
    fb.innerHTML = '';
    if (orig === c.answer) {
      cur.solved = true; btn.classList.add('correct');
      $('ch-choices').querySelectorAll('button').forEach((b) => (b.disabled = true));
      const pts = [500, 250, 100][Math.min(cur.attempts, 3) - 1];
      race.score += pts;
      if (cur.attempts === 1) { race.firstTry++; race.streak++; } else race.streak = 0;
      fb.className = 'feedback good';
      el(fb, 'div', 'fb-head', cur.attempts === 1 ? '✔ CORRECT · +' + pts + ' · TURBO UNLOCKED' : '✔ GATE UNLOCKED · +' + pts);
      if (c.explain) el(fb, 'p', '', c.explain);
      if (c.tip) el(fb, 'p', 'tip', '🛡 Defender tip: ' + c.tip);
      if (c.source) el(fb, 'p', 'src', 'Source: ' + c.source);
      $('ch-continue').classList.remove('hidden');
      $('ch-continue').focus();
      Sound.blip([523, 659, 784], 'square', 0.08);
    } else {
      btn.classList.add('wrong'); btn.disabled = true;
      fb.className = 'feedback bad';
      el(fb, 'div', 'fb-head', '✖ ACCESS DENIED — try again');
      el(fb, 'p', '', c.hint || 'Re-read the briefing: the clue is in there.');
      Sound.blip([180, 120], 'sawtooth', 0.12);
    }
  }

  function closeChallenge() {
    const cur = race && race.cur;
    if (!cur || !cur.solved) return;
    $('challenge').classList.add('hidden');
    race.cleared.add(cur.gate.id);
    race.log.push({ c: cur.c, attempts: cur.attempts });
    race.cur = null;
    if (cur.attempts === 1) {
      boostT = 2.5; Sound.boost();
      if (race.streak % 3 === 0 && !shield) { shield = true; setMsg('3 IN A ROW · SHIELD ONLINE', 'cyan', 2); }
      else setMsg('TURBO BOOST!', 'cyan', 1.2);
    } else {
      throttleT = Math.min(4, 1.5 * (cur.attempts - 1));
      setMsg('SYSTEM LAG · SPEED THROTTLED', 'bad', 1.5);
    }
    state = 'racing';
  }

  function togglePause() {
    if (state === 'racing' || state === 'countdown') { prevState = state; state = 'paused'; $('pause').classList.remove('hidden'); }
    else if (state === 'paused') { state = prevState; $('pause').classList.add('hidden'); }
  }

  // ---------------- input ----------------
  const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'faster', KeyW: 'faster', ArrowDown: 'slower', KeyS: 'slower' };
  let touchUsed = false;
  document.addEventListener('keydown', (e) => {
    if (KEYMAP[e.code]) { keys[KEYMAP[e.code]] = true; e.preventDefault(); }
    if (state === 'challenge') {
      const m = /^(Digit|Numpad)([1-4])$/.exec(e.code);
      if (m) { const btns = $('ch-choices').querySelectorAll('button'); const b = btns[+m[2] - 1]; if (b) b.click(); }
      if ((e.code === 'Enter' || e.code === 'Space') && race.cur && race.cur.solved) { e.preventDefault(); closeChallenge(); }
      return;
    }
    if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    if (e.code === 'KeyM') { Sound.on = !Sound.on; setMsg(Sound.on ? 'SOUND ON' : 'SOUND OFF', 'sand', 0.8); }
    if (e.code === 'Enter' && state === 'title' && document.activeElement.tagName !== 'BUTTON' && !$('start').disabled) startRace();
  });
  document.addEventListener('keyup', (e) => { if (KEYMAP[e.code]) { keys[KEYMAP[e.code]] = false; e.preventDefault(); } });
  window.addEventListener('blur', () => { Object.keys(keys).forEach((k) => (keys[k] = false)); if (state === 'racing') togglePause(); });

  document.querySelectorAll('.t-btn').forEach((b) => {
    const k = b.dataset.k;
    const on = (e) => { e.preventDefault(); touchUsed = true; keys[k] = true; b.classList.add('on'); };
    const off = (e) => { e.preventDefault(); keys[k] = false; b.classList.remove('on'); };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off);
    b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
  });
  if (isTouch) touchUsed = true;

  document.querySelectorAll('.mode').forEach((b) => b.addEventListener('click', () => {
    selectedMode = b.dataset.mode;
    document.querySelectorAll('.mode').forEach((x) => x.classList.toggle('active', x === b));
    updateBest();
  }));
  $('start').addEventListener('click', startRace);
  $('ch-continue').addEventListener('click', closeChallenge);
  $('res-again').addEventListener('click', startRace);
  $('res-menu').addEventListener('click', showTitle);
  $('pause-resume').addEventListener('click', togglePause);
  $('pause-quit').addEventListener('click', showTitle);

  // ---------------- boot ----------------
  function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }
  window.addEventListener('resize', resize);

  let last = performance.now(), acc = 0;
  function frame(now) {
    acc += Math.min(0.25, (now - last) / 1000); last = now;
    while (acc >= STEP) { update(STEP); acc -= STEP; }
    render(); updateHud();
    requestAnimationFrame(frame);
  }

  async function init() {
    resize();
    const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
    await Promise.race([fontsReady, new Promise((r) => setTimeout(r, 1500))]);
    ART.build();
    buildTrack();
    resetCars();
    state = 'title';
    requestAnimationFrame(frame);
    await loadPacks();
    buildTitle();
  }

  // Small hook for testing/debugging from the browser console.
  window.CyberBlast = {
    get state() { return state; },
    get trackSeconds() { return trackLength / MAX_SPEED; },
    get packs() { return packs.map((p) => ({ id: p.id, challenges: p.challenges.length })); },
    jumpToNextGate() {
      if (!race) return;
      const g = gates.find((x) => !race.cleared.has(x.id));
      if (g) position = (g.segIndex - 3) * SEGMENT_LENGTH - PLAYER_Z;
    },
  };

  init();
})();

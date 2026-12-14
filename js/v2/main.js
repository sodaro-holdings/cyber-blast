// Cyber Blast 2.0 — game loop, physics, rivals, hacker visions, quiz checkpoints, HUD and input.
import * as THREE from 'three';
import { PLATFORM, Q } from './config.js';
import { World } from './world.js';
import { buildCar, makeLabel, threatRing } from './cars.js';
import { createPost, CodeRain, Rain } from './fx.js';

window.__cbBooted = true;
const $ = (id) => document.getElementById(id);
const isTouch = PLATFORM === 'mobile' || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
const reducedMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------- tuning ----------------
const MAX_SPEED = 74, ACCEL = MAX_SPEED / 4.2, BRAKE = -MAX_SPEED * 1.1, DECEL = -MAX_SPEED / 6;
const OFFROAD_DECEL = -MAX_SPEED / 1.5, OFFROAD_LIMIT = MAX_SPEED / 3.2;
const CENTRIFUGAL = 46, STEER_RATE = 1.9, CAR_W = 0.27, CAR_LEN = 4.6, BARRIER = 1.16;
const GATE_FRACTIONS = [0.2, 0.43, 0.66, 0.88], BOOST_FRACTIONS = [0.1, 0.32, 0.55, 0.77, 0.95];
const MODES = { sprint: { laps: 1 }, gp: { laps: 3 } };
const PLACE_BONUS = [1500, 1000, 700, 500, 300, 200, 100];
const HACK_DRAIN = 11, HACK_RECHARGE = 9;
const VISIONS = ['cinematic', 'anon', 'defcon'];
const VISION_LABEL = { cinematic: 'CINEMATIC', anon: 'ANON VISION', defcon: 'DEFCON VISION' };
const RIVALS = [
  { name: 'PHISHER', threat: 'CREDENTIAL PHISHING', color: 0xff3b55, accent: '#ff9fb0' },
  { name: 'RANSOMRAX', threat: 'RANSOMWARE', color: 0x6a24ff, accent: '#ff2bd6' },
  { name: 'WORMLING', threat: 'SELF-SPREADING WORM', color: 0x3f9d16, accent: '#b6ff3b' },
  { name: 'BOTNET-9', threat: 'DDoS BOTNET', color: 0xff7a00, accent: '#ffc04d' },
  { name: 'ZERO-DAY', threat: 'UNPATCHED EXPLOIT', color: 0x15161f, accent: '#ff00a8' },
  { name: 'SPOOFER', threat: 'DOMAIN SPOOFING', color: 0xd9b800, accent: '#2ef6ff' },
];

// ---------------- helpers ----------------
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function ordinal(n) { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
function fmtTime(t) { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); }
function el(parent, tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; parent.appendChild(e); return e; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const nextFrame = () => new Promise((r) => setTimeout(r, 30));

// ---------------- sound (synthesized, no files) ----------------
const Sound = {
  ctx: null, on: true, eng: null,
  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const o = this.ctx.createOscillator(), o2 = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      o.type = 'sawtooth'; o2.type = 'square'; o2.detune.value = 7; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0;
      o.connect(f); o2.connect(f); f.connect(g); g.connect(this.ctx.destination); o.start(); o2.start();
      this.eng = { o, o2, g };
    } catch (e) { this.ctx = null; }
  },
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  engine(p, active) {
    if (!this.eng) return;
    const t = this.ctx.currentTime;
    this.eng.o.frequency.setTargetAtTime(40 + p * 120, t, 0.1); this.eng.o2.frequency.setTargetAtTime(20 + p * 60, t, 0.1);
    this.eng.g.gain.setTargetAtTime(this.on && active ? 0.03 : 0, t, 0.1);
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
  boost() { this.blip([220, 330, 495, 740, 990], 'sawtooth', 0.045, 0.035); },
  thud() { this.blip([110, 65], 'square', 0.08, 0.07); },
  vision() { this.blip([1200, 600, 1800], 'square', 0.035, 0.03); },
};

// ---------------- renderer / scene ----------------
const renderer = new THREE.WebGLRenderer({ antialias: Q.antialias, powerPreference: 'high-performance' });
let pixelRatio = Q.pixelRatio;
renderer.setPixelRatio(pixelRatio);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
$('stage').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.3, Q.far);

let world, post, codeRain, rain;
const player = { s: 0, x: 0, speed: 0, steer: 0, car: null };
let rivals = [];

// ---------------- game state ----------------
let state = 'boot', prevState = null, race = null, vision = 'cinematic';
let boostT = 0, throttleT = 0, shield = false, hack = 100, shake = 0, msgT = 0, countdownT = 0, lastCount = 0, finishT = 0;
const keys = { left: false, right: false, faster: false, slower: false };
let analog = 0, touchActive = false;
let packs = [], selectedPack = null, selectedMode = 'sprint';

function setMsg(text, cls, secs) { const m = $('hud-msg'); m.textContent = text; m.className = 'hud-msg ' + (cls || ''); msgT = secs || 1.2; }
function letterbox(on) { $('letterbox').classList.toggle('on', on); }

// ---------------- rivals ----------------
function buildRivals() {
  rivals = RIVALS.map((r, i) => {
    const car = buildCar(r.color, r.accent);
    const label = makeLabel([r.name], r.accent);
    const threatLabel = makeLabel([r.name, '⚠ ' + r.threat], '#ff4d5e');
    const ring = threatRing(0xff2a3a); ring.visible = false; car.add(ring);
    scene.add(car, label, threatLabel);
    return Object.assign({}, r, { car, label, threatLabel, ring, s: 0, x: 0, lap: 0, lane: 0, speed: 0, baseSpeed: 0, laneT: 0, idx: i });
  });
}
function resetRivals() {
  const L = world.track.length;
  rivals.forEach((r, i) => {
    r.s = (12 * (i + 1)) % L; r.x = i % 2 ? 0.5 : -0.5; r.lane = r.x; r.lap = 0;
    r.baseSpeed = MAX_SPEED * (0.72 + i * 0.03 + Math.random() * 0.03); r.speed = r.baseSpeed;
  });
}
const wrapDelta = (d) => { const L = world.track.length; return ((((d + L / 2) % L) + L) % L) - L / 2; };
const rivalTotal = (r) => r.lap * world.track.length + r.s;
const playerTotal = () => (race.lap - 1) * world.track.length + player.s;
function racePosition() { const p = playerTotal(); return 1 + rivals.filter((r) => rivalTotal(r) > p).length; }

function moveRivals(dt, racing) {
  const T = world.track, pTot = racing ? playerTotal() : 0;
  for (const r of rivals) {
    if (racing) {
      const diff = rivalTotal(r) - pTot;
      r.speed = r.baseSpeed * (diff < -T.length * 0.2 ? 1.15 : diff > T.length * 0.2 ? 0.9 : 1);
    }
    r.laneT -= dt;
    if (r.laneT <= 0) { r.laneT = 3 + Math.random() * 5; r.lane = [-0.6, 0, 0.6][Math.floor(Math.random() * 3)]; }
    let dir = 0;
    const blockers = [{ s: player.s, x: player.x, speed: player.speed }].concat(rivals.filter((o) => o !== r));
    for (const o of blockers) {
      const ds = wrapDelta(o.s - r.s);
      if (ds > 0 && ds < 26 && r.speed > o.speed && Math.abs(o.x - r.x) < CAR_W * 1.5) { dir = o.x > 0.4 ? -1 : o.x < -0.4 ? 1 : r.x > o.x ? 1 : -1; break; }
    }
    r.x += dir ? dir * dt * 1.1 : (r.lane - r.x) * dt * 0.6;
    r.x = clamp(r.x, -0.92, 0.92);
    const old = r.s;
    r.s = T.wrap(r.s + r.speed * dt);
    if (r.s < old - T.length / 2) r.lap++;
  }
}

// ---------------- physics ----------------
function attract(dt) {
  const T = world.track;
  player.speed += ((MAX_SPEED * 0.62) - player.speed) * Math.min(1, dt);
  player.x += (-T.curvature(player.s) * 14 - player.x) * Math.min(1, dt * 1.5);
  player.steer = 0;
  player.s = T.wrap(player.s + player.speed * dt);
  moveRivals(dt, false);
}

function drive(dt) {
  const T = world.track, L = T.length, start = player.s;
  const sp = player.speed / MAX_SPEED;
  if (touchActive) keys.faster = !keys.slower;
  moveRivals(dt, true);
  player.s = T.wrap(player.s + player.speed * dt);

  let steer = keys.left ? -1 : keys.right ? 1 : 0;
  if (analog) steer = analog;
  player.steer += (steer - player.steer) * Math.min(1, dt * 10);
  player.x += steer * dt * STEER_RATE * (0.35 + 0.65 * Math.min(1, sp));
  player.x -= dt * sp * sp * T.curvature(player.s) * CENTRIFUGAL;

  boostT = Math.max(0, boostT - dt); throttleT = Math.max(0, throttleT - dt);
  const cap = MAX_SPEED * (boostT > 0 ? 1.4 : 1) * (throttleT > 0 ? 0.55 : 1);
  if (keys.slower) player.speed += BRAKE * dt;
  else if (boostT > 0) player.speed += ACCEL * 2 * dt;
  else if (keys.faster) player.speed += ACCEL * dt;
  else player.speed += DECEL * dt;

  if (Math.abs(player.x) > 1 && player.speed > OFFROAD_LIMIT) player.speed += OFFROAD_DECEL * dt;
  if (Math.abs(player.x) > BARRIER) {
    player.x = Math.sign(player.x) * BARRIER;
    if (player.speed > MAX_SPEED * 0.3) { player.speed *= 0.72; shake = 0.35; Sound.thud(); if (msgT <= 0) setMsg('BARRIER HIT', 'bad', 0.7); }
  }
  for (const r of rivals) {
    const ds = wrapDelta(r.s - player.s);
    if (ds > 0 && ds < CAR_LEN && Math.abs(r.x - player.x) < CAR_W && player.speed > r.speed) {
      if (shield) {
        shield = false; r.x = clamp(r.x + (r.x > player.x ? 0.6 : -0.6), -0.92, 0.92);
        setMsg('SHIELD DEFLECTED ' + r.name, 'cyan', 1.3); Sound.blip([660, 990], 'triangle', 0.08);
      } else {
        player.speed = r.speed * 0.85; player.s = T.wrap(r.s - CAR_LEN); shake = 0.45;
        setMsg('BLOCKED BY ' + r.name, 'bad', 0.9); Sound.thud();
      }
      break;
    }
  }
  if (player.speed > cap) player.speed = Math.max(cap, player.speed + DECEL * 3 * dt);
  player.speed = Math.max(0, player.speed);

  for (const p of world.pads) {
    const into = wrapDelta(player.s - p.s0);
    if (into >= 0 && into <= p.s1 - p.s0 && Math.abs(player.x - p.x) < 0.3 && boostT < 0.5) { boostT = 1.2; Sound.boost(); setMsg('DATA STREAM BOOST', 'cyan', 0.8); }
  }
  if (vision === 'anon') {
    for (const sh of world.shards) {
      if (!sh.taken && Math.abs(wrapDelta(sh.s - player.s)) < 3 && Math.abs(sh.x - player.x) < 0.3) {
        sh.taken = true; sh.grp.visible = false; race.score += 100; race.shards++;
        Sound.blip([1320, 1760], 'triangle', 0.06, 0.04); setMsg('+100 DATA SHARD', 'good', 0.7);
      }
    }
  }

  if (start - player.s > L / 2) {
    race.lap++; race.cleared.clear(); world.gates.forEach((g, i) => world.setGateState(i, false)); world.resetShards();
    if (race.lap > race.laps) { finishRace(); return; }
    setMsg(race.lap === race.laps ? 'FINAL LAP' : 'LAP ' + race.lap, 'amber', 1.5); Sound.blip([660, 880], 'square', 0.1);
  } else if (player.s - start > L / 2) race.lap = Math.max(1, race.lap - 1);

  world.gates.forEach((g, i) => {
    if (!race.cleared.has(i) && start < g.s && player.s >= g.s && state === 'racing') openChallenge(i);
  });
}

function update(dt) {
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) $('hud-msg').classList.add('hidden'); }
  shake = Math.max(0, shake - dt);
  if (post) post.grade.uniforms.glitch.value = Math.max(0, post.grade.uniforms.glitch.value - dt * 2.5);
  switch (state) {
    case 'title': case 'results': attract(dt); break;
    case 'countdown': {
      countdownT -= dt;
      const n = Math.ceil(countdownT - 0.4);
      if (n !== lastCount && n >= 1) { lastCount = n; setMsg(String(n), 'cyan', 0.9); Sound.blip([440], 'square', 0.15); }
      if (countdownT <= 0.4) { state = 'racing'; letterbox(false); setMsg('GO!', 'good', 0.9); Sound.blip([880], 'square', 0.3); }
      break;
    }
    case 'racing':
      race.time += dt;
      drive(dt);
      if (vision !== 'cinematic') {
        hack -= HACK_DRAIN * dt;
        if (hack <= 0) { hack = 0; setVision('cinematic', true); setMsg('HACK BUFFER DEPLETED', 'amber', 1.2); }
      } else hack = Math.min(100, hack + HACK_RECHARGE * dt);
      break;
    case 'finished': finishT -= dt; attract(dt); if (finishT <= 0) showResults(); break;
  }
}

// ---------------- visuals per frame ----------------
const UP = new THREE.Vector3(0, 1, 0);
const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _r = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _m = new THREE.Matrix4();
let clock = 0;
function poseCar(car, s, x, steer, speedPct, boosting) {
  world.track.at(s, x, 0.62 + Math.sin(clock * 3 + s) * 0.05, _p, _t, _r);
  car.position.copy(_p);
  _x.crossVectors(UP, _t).normalize(); _y.crossVectors(_t, _x);
  _m.makeBasis(_x, _y, _t); car.quaternion.setFromRotationMatrix(_m);
  car.rotateZ(steer * 0.16); car.rotateY(-steer * 0.09);
  const f = (1 + speedPct * 1.8 + (boosting ? 1.6 : 0)) * (0.85 + Math.random() * 0.3);
  car.userData.flames.forEach((sp) => sp.scale.setScalar(f));
}
function updateCars() {
  const sp = player.speed / MAX_SPEED;
  poseCar(player.car, player.s, player.x, player.steer, sp, boostT > 0);
  player.car.userData.paint.emissive.set(shield ? 0x0a4a55 : 0x000000);
  const showTags = state !== 'title' && state !== 'boot';
  for (const r of rivals) {
    poseCar(r.car, r.s, r.x, 0, r.speed / MAX_SPEED, false);
    const near = Math.abs(wrapDelta(r.s - player.s)) < 140;
    r.label.position.copy(r.car.position).addScaledVector(UP, 2.9);
    r.threatLabel.position.copy(r.label.position);
    r.label.visible = showTags && near && vision !== 'defcon';
    r.threatLabel.visible = showTags && vision === 'defcon';
    r.ring.visible = vision === 'defcon';
    r.threatLabel.scale.set(vision === 'defcon' ? 9 : 7, vision === 'defcon' ? 2.8 : 2.2, 1);
  }
}

const cam = { pos: new THREE.Vector3(0, 20, -40), look: new THREE.Vector3(), orbit: 0, shot: 0, shotT: 0 };
const SHOTS = ['drone', 'side', 'front', 'low'];
function updateCamera(dt) {
  const T = world.track, s = player.s, x = player.x, sp = player.speed / MAX_SPEED;
  const dp = new THREE.Vector3(), dl = new THREE.Vector3();
  let snap = false, k;
  if (state === 'countdown' || state === 'finished') {
    cam.orbit += dt * 0.55;
    const C = player.car.position;
    dp.set(C.x + Math.cos(cam.orbit) * 10, C.y + 3, C.z + Math.sin(cam.orbit) * 10); dl.copy(C);
    k = 1 - Math.exp(-dt * 3);
  } else if (state === 'title' || state === 'results' || state === 'boot') {
    cam.shotT -= dt;
    if (cam.shotT <= 0) { cam.shot = (cam.shot + 1) % SHOTS.length; cam.shotT = 6; snap = true; }
    const C = player.car.position;
    switch (SHOTS[cam.shot]) {
      case 'drone': T.at(s - 34, 1.4, 18, dp, _t, _r); T.at(s + 24, 0, 0, dl, _t, _r); break;
      case 'side': T.at(s + 2, x + 1.9, 1.8, dp, _t, _r); dl.copy(C); break;
      case 'front': T.at(s + 13, x + 0.35, 2.0, dp, _t, _r); dl.copy(C); break;
      default: T.at(s - 9, x - 0.25, 1.3, dp, _t, _r); T.at(s + 22, 0, 1, dl, _t, _r);
    }
    k = 1 - Math.exp(-dt * 4);
  } else {
    T.at(s - 11, x * 0.85, 4.4, dp, _t, _r); T.at(s + 14, x * 0.5, 1.2, dl, _t, _r);
    k = 1 - Math.exp(-dt * 7);
  }
  if (snap) { cam.pos.copy(dp); cam.look.copy(dl); } else { cam.pos.lerp(dp, k); cam.look.lerp(dl, k); }
  camera.position.copy(cam.pos);
  if (shake > 0) camera.position.add(new THREE.Vector3((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, 0));
  camera.lookAt(cam.look);
  const baseFov = camera.aspect < 1 ? 82 : 62;
  const target = baseFov + (state === 'racing' ? sp * 14 + (boostT > 0 ? 8 : 0) : 0);
  if (Math.abs(camera.fov - target) > 0.05) { camera.fov += (target - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix(); }
}

// ---------------- hacker visions ----------------
function setVision(v, silent) {
  vision = v;
  world.setVision(v);
  post.grade.uniforms.mode.value = v === 'anon' ? 1 : v === 'defcon' ? 2 : 0;
  post.grade.uniforms.glitch.value = 1;
  codeRain.set(v === 'anon');
  if (rain) rain.visible = v === 'cinematic';
  document.body.classList.toggle('v-anon', v === 'anon');
  document.body.classList.toggle('v-defcon', v === 'defcon');
  $('hud-vision').textContent = VISION_LABEL[v];
  if (!silent) { Sound.vision(); if (state === 'racing') setMsg(VISION_LABEL[v], v === 'anon' ? 'good' : v === 'defcon' ? 'bad' : 'amber', 0.9); }
}
function cycleVision() {
  if (!world) return;
  const next = VISIONS[(VISIONS.indexOf(vision) + 1) % VISIONS.length];
  if (state === 'racing' && next !== 'cinematic' && hack < 15) { setMsg('HACK BUFFER RECHARGING', 'amber', 0.9); return; }
  setVision(next);
}

// ---------------- HUD ----------------
const hudCache = {};
function setText(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; } }
function defconLevel(pos) { let d = clamp(5 - Math.floor(((pos - 1) * 4) / 6), 1, 5); if (throttleT > 0) d = Math.max(1, d - 1); return d; }
function updateHud() {
  Sound.engine(player.speed / MAX_SPEED, state === 'racing' || state === 'countdown');
  if (!race || !['racing', 'countdown', 'challenge', 'finished'].includes(state)) return;
  const pos = race.finished ? race.place : racePosition();
  setText('hud-lap', Math.min(race.lap, race.laps) + '/' + race.laps);
  setText('hud-pos', ordinal(pos));
  setText('hud-score', String(race.score));
  setText('hud-time', fmtTime(race.time));
  setText('hud-intel', race.log.length + '/' + race.totalGates);
  setText('hud-speed', String(Math.round((player.speed / MAX_SPEED) * 260)));
  $('hud-bar').style.width = Math.min(100, (player.speed / (MAX_SPEED * 1.4)) * 100) + '%';
  $('hud-hack').style.width = hack + '%';
  const d = defconLevel(pos);
  if (hudCache.defcon !== d) { hudCache.defcon = d; const e = $('hud-defcon'); e.textContent = 'DEFCON ' + d; e.className = 'defcon d' + d; }
  const st = (boostT > 0 ? '<span class="boost">TURBO</span>' : '') + (shield ? '<span class="shield">SHIELD</span>' : '') + (throttleT > 0 ? '<span class="lag">LAG</span>' : '');
  if (hudCache.status !== st) { hudCache.status = st; $('hud-status').innerHTML = st; }
  let near = false;
  if (state === 'racing') world.gates.forEach((g, i) => { const dd = wrapDelta(g.s - player.s); if (!race.cleared.has(i) && dd > 0 && dd < 90) near = true; });
  $('hud-alert').classList.toggle('hidden', !near);
}

// minimap / threat radar
const mm = $('minimap'), mg = mm.getContext('2d');
let mapPts = null, mapFrame = 0;
function buildMap() {
  const T = world.track; let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (let i = 0; i < T.N; i += 15) { const x = T.P[i * 3], z = T.P[i * 3 + 2]; minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
  const pad = 26, size = mm.width - pad * 2, sc = size / Math.max(maxX - minX, maxZ - minZ);
  const ox = pad + (size - (maxX - minX) * sc) / 2, oz = pad + (size - (maxZ - minZ) * sc) / 2;
  const map = (x, z) => [ox + (maxX - x) * sc, oz + (maxZ - z) * sc];
  mapPts = { map, path: [] };
  for (let i = 0; i < T.N; i += 15) mapPts.path.push(map(T.P[i * 3], T.P[i * 3 + 2]));
}
function drawMap() {
  if (!mapPts || !race || (++mapFrame % 2)) return;
  const W = mm.width, g = mg, T = world.track, def = vision === 'defcon', anon = vision === 'anon';
  const col = def ? '#ff3b4e' : anon ? '#39ff8a' : '#2ef6ff';
  g.clearRect(0, 0, W, W);
  g.lineWidth = 3; g.strokeStyle = col; g.globalAlpha = 0.55; g.beginPath();
  mapPts.path.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke(); g.globalAlpha = 1;
  const pt = (s) => { T.at(s, 0, 0, _p, _t, _r); return mapPts.map(_p.x, _p.z); };
  world.gates.forEach((gt, i) => { const [x, y] = pt(gt.s); g.fillStyle = race.cleared.has(i) ? '#39ff8a' : '#2ef6ff'; g.fillRect(x - 4, y - 4, 8, 8); });
  for (const r of rivals) {
    const [x, y] = pt(r.s);
    if (def) { g.strokeStyle = 'rgba(255,59,78,' + (0.5 + 0.5 * Math.sin(clock * 6)) + ')'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 9, 0, 7); g.stroke(); }
    g.fillStyle = def ? '#ff3b4e' : r.accent; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill();
  }
  const [px, py] = pt(player.s);
  g.fillStyle = '#ffffff'; g.shadowColor = col; g.shadowBlur = 10; g.beginPath(); g.arc(px, py, 6, 0, 7); g.fill(); g.shadowBlur = 0;
}

// ---------------- content packs ----------------
function validatePack(p) {
  if (!p || !p.id || !Array.isArray(p.challenges)) { console.warn('[CyberBlast] Skipping invalid pack (needs id + challenges[]):', p); return null; }
  const good = p.challenges.filter((c, i) => {
    const ok = c && c.question && Array.isArray(c.choices) && c.choices.length >= 2 && c.choices.length <= 4 && Number.isInteger(c.answer) && c.answer >= 0 && c.answer < c.choices.length;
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
  const p = packs.find((x) => x.id === id); return p ? p.challenges.slice() : [];
}

// ---------------- menus ----------------
const TYPE_LABEL = { weekly: 'WEEKLY BRIEFING', history: 'HALL OF INFAMY', basics: 'TRAINING', mixed: 'ALL PACKS' };
const bestKey = () => 'cyberblast2.best.' + selectedPack + '.' + selectedMode;
function getBest(k) { try { return parseInt(localStorage.getItem(k) || '0', 10) || 0; } catch (e) { return 0; } }
function updateBest() { const b = getBest(bestKey()); $('best').textContent = b ? 'Best score on this mission: ' + b : ''; }

function buildTitle() {
  const box = $('packs'); box.innerHTML = '';
  const weekly = packs.filter((p) => p.type === 'weekly').sort((a, b) => (b.released || '').localeCompare(a.released || ''));
  const total = packs.reduce((n, p) => n + p.challenges.length, 0);
  const entries = weekly.concat(packs.filter((p) => p.type !== 'weekly')).map((p) => ({ id: p.id, name: p.name, type: p.type, desc: p.description, count: p.challenges.length, isNew: p === weekly[0], released: p.released }));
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
    b.addEventListener('click', () => { selectedPack = e.id; box.querySelectorAll('.pack').forEach((x) => x.classList.toggle('active', x === b)); updateBest(); });
  });
  $('start').disabled = false; $('start').textContent = 'START ENGINES';
  updateBest();
}

function showTitle() {
  state = 'title'; letterbox(false);
  ['hud', 'results', 'pause', 'challenge', 'touch'].forEach((id) => $(id).classList.add('hidden'));
  $('title').classList.remove('hidden');
  shield = false; boostT = 0; throttleT = 0; resetRivals(); setVision('cinematic', true);
  updateBest();
}

// ---------------- race flow ----------------
function startRace() {
  const pool = poolFor(selectedPack); if (!pool.length) return;
  const laps = MODES[selectedMode].laps, total = laps * world.gates.length;
  let queue = []; while (queue.length < total) queue = queue.concat(shuffle(pool.slice()));
  race = { laps, lap: 1, time: 0, score: 0, queue: queue.slice(0, total), totalGates: total, gateCount: 0, cleared: new Set(), log: [], streak: 0, firstTry: 0, shards: 0, finished: false, cur: null, place: 0 };
  player.s = 0; player.x = 0; player.speed = 0; player.steer = 0;
  boostT = 0; throttleT = 0; shield = false; hack = 100; analog = 0;
  resetRivals(); world.resetShards(); world.gates.forEach((g, i) => world.setGateState(i, false));
  setVision('cinematic', true);
  Sound.init(); Sound.resume();
  ['title', 'results', 'pause', 'challenge'].forEach((id) => $(id).classList.add('hidden'));
  $('hud').classList.remove('hidden');
  $('touch').classList.toggle('hidden', !isTouch);
  Object.keys(hudCache).forEach((k) => delete hudCache[k]);
  letterbox(true); cam.orbit = Math.PI * 1.5;
  state = 'countdown'; countdownT = 3.6; lastCount = 0;
}

function finishRace() {
  race.finished = true; race.place = racePosition();
  race.placeBonus = PLACE_BONUS[race.place - 1] || 0; race.score += race.placeBonus;
  state = 'finished'; finishT = 3.5; letterbox(true);
  $('hud-alert').classList.add('hidden'); $('touch').classList.add('hidden');
  setMsg(race.place === 1 ? 'FINISH! 1ST PLACE' : 'FINISH! ' + ordinal(race.place).toUpperCase(), 'amber', 3);
  Sound.blip([523, 659, 784, 1047], 'square', 0.12);
  try { const k = bestKey(); race.prevBest = getBest(k); if (race.score > race.prevBest) localStorage.setItem(k, String(race.score)); } catch (e) { /* storage blocked: best score not saved */ }
}

function showResults() {
  state = 'results'; letterbox(false); setVision('cinematic', true);
  $('hud').classList.add('hidden');
  $('res-title').textContent = race.place === 1 ? '1ST PLACE — NETWORK DEFENDED' : ordinal(race.place).toUpperCase() + ' PLACE — THREATS GOT AHEAD';
  const stats = $('res-stats'); stats.innerHTML = '';
  const acc = race.log.length ? Math.round((race.firstTry / race.log.length) * 100) : 0;
  [['SCORE', race.score], ['TIME', fmtTime(race.time)], ['FIRST-TRY', race.firstTry + '/' + race.log.length + ' (' + acc + '%)'], ['DATA SHARDS', race.shards],
    ['PLACE BONUS', '+' + race.placeBonus], [race.score > (race.prevBest || 0) ? 'NEW BEST!' : 'BEST', Math.max(race.score, race.prevBest || 0)]]
    .forEach(([l, v]) => { const s = el(stats, 'div', 'stat'); el(s, 'span', 'lbl', l); el(s, 'span', 'val', String(v)); });
  const log = $('res-log'); log.innerHTML = '';
  race.log.forEach((e) => {
    const li = el(log, 'li', e.attempts === 1 ? '' : 'missed');
    el(li, 'div', 't', (e.attempts === 1 ? '✔ ' : '↻ ') + (e.c.title || e.c.question) + (e.attempts > 1 ? '  (' + e.attempts + ' tries)' : ''));
    el(li, 'div', 'd', e.c.tip || e.c.explain || '');
  });
  $('results').classList.remove('hidden');
}

// ---------------- checkpoint challenge (terminal) ----------------
let typer = 0;
function typeText(node, text) {
  cancelAnimationFrame(typer);
  if (reducedMotion) { node.textContent = text; return; }
  let i = 0;
  const step = () => { i = Math.min(text.length, i + Q.typeSpeed); node.textContent = text.slice(0, i) + (i < text.length ? '▌' : ''); if (i < text.length) typer = requestAnimationFrame(step); };
  node.onclick = () => { cancelAnimationFrame(typer); node.textContent = text; };
  step();
}

function openChallenge(gi) {
  const c = race.queue[race.gateCount % race.queue.length];
  race.gateCount++;
  race.cur = { c, gi, attempts: 0, solved: false };
  state = 'challenge';
  $('hud-alert').classList.add('hidden'); $('touch').classList.add('hidden');
  post.grade.uniforms.glitch.value = 0.8;
  Sound.blip([392, 523, 784], 'triangle', 0.08);
  $('ch-gate').textContent = 'firewall://checkpoint-' + String(race.gateCount).padStart(2, '0') + ' [' + race.gateCount + '/' + race.totalGates + ']';
  const cat = [c.category, c.year].filter(Boolean).join(' · ');
  $('ch-cat').textContent = cat; $('ch-cat').classList.toggle('hidden', !cat);
  $('ch-title').textContent = c.title || 'Intel Challenge';
  $('ch-brief').classList.toggle('hidden', !c.briefing);
  typeText($('ch-brief'), c.briefing || '');
  $('ch-q').textContent = c.question;
  const box = $('ch-choices'); box.innerHTML = '';
  shuffle(c.choices.map((_, i) => i)).forEach((orig, i) => {
    const b = el(box, 'button', 'choice');
    el(b, 'span', 'key', String(i + 1)); el(b, 'span', 'txt', c.choices[orig]);
    b.addEventListener('click', () => answer(orig, b));
  });
  $('ch-feedback').className = 'feedback hidden';
  $('ch-continue').classList.add('hidden');
  $('challenge').classList.remove('hidden'); $('challenge').scrollTop = 0;
}

function answer(orig, btn) {
  const cur = race && race.cur;
  if (!cur || cur.solved || btn.disabled) return;
  cur.attempts++;
  const c = cur.c, fb = $('ch-feedback'); fb.innerHTML = '';
  if (orig === c.answer) {
    cur.solved = true; btn.classList.add('correct');
    $('ch-choices').querySelectorAll('button').forEach((b) => (b.disabled = true));
    const pts = [500, 250, 100][Math.min(cur.attempts, 3) - 1];
    race.score += pts;
    if (cur.attempts === 1) { race.firstTry++; race.streak++; } else race.streak = 0;
    fb.className = 'feedback good';
    el(fb, 'div', 'fb-head', cur.attempts === 1 ? '> ACCESS GRANTED · +' + pts + ' · TURBO UNLOCKED' : '> ACCESS GRANTED · +' + pts);
    if (c.explain) el(fb, 'p', '', c.explain);
    if (c.tip) el(fb, 'p', 'tip', '🛡 Defender tip: ' + c.tip);
    if (c.source) el(fb, 'p', 'src', 'Source: ' + c.source);
    $('ch-continue').classList.remove('hidden'); $('ch-continue').focus();
    Sound.blip([523, 659, 784], 'square', 0.08);
  } else {
    btn.classList.add('wrong'); btn.disabled = true;
    fb.className = 'feedback bad';
    el(fb, 'div', 'fb-head', '> ACCESS DENIED — try again');
    el(fb, 'p', '', c.hint || 'Re-read the briefing: the clue is in there.');
    post.grade.uniforms.glitch.value = 1;
    Sound.blip([180, 120], 'sawtooth', 0.12);
  }
}

function closeChallenge() {
  const cur = race && race.cur; if (!cur || !cur.solved) return;
  cancelAnimationFrame(typer);
  $('challenge').classList.add('hidden'); $('touch').classList.toggle('hidden', !isTouch);
  race.cleared.add(cur.gi); world.setGateState(cur.gi, true);
  race.log.push({ c: cur.c, attempts: cur.attempts }); race.cur = null;
  if (cur.attempts === 1) {
    boostT = 2.5; Sound.boost();
    if (race.streak % 3 === 0 && !shield) { shield = true; setMsg('3 IN A ROW · SHIELD ONLINE', 'cyan', 2); } else setMsg('TURBO BOOST!', 'cyan', 1.2);
  } else { throttleT = Math.min(4, 1.5 * (cur.attempts - 1)); setMsg('SYSTEM LAG · SPEED THROTTLED', 'bad', 1.5); }
  state = 'racing';
}

function togglePause() {
  if (state === 'racing' || state === 'countdown') { prevState = state; state = 'paused'; $('pause').classList.remove('hidden'); }
  else if (state === 'paused') { state = prevState; $('pause').classList.add('hidden'); }
}

// ---------------- input ----------------
const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'faster', KeyW: 'faster', ArrowDown: 'slower', KeyS: 'slower' };
document.addEventListener('keydown', (e) => {
  if (KEYMAP[e.code]) { keys[KEYMAP[e.code]] = true; e.preventDefault(); }
  if (state === 'challenge') {
    const m = /^(Digit|Numpad)([1-4])$/.exec(e.code);
    if (m) { const b = $('ch-choices').querySelectorAll('button')[+m[2] - 1]; if (b) b.click(); }
    if ((e.code === 'Enter' || e.code === 'Space') && race.cur && race.cur.solved) { e.preventDefault(); closeChallenge(); }
    return;
  }
  if (e.code === 'KeyV' && state !== 'paused') cycleVision();
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  if (e.code === 'KeyM') { Sound.on = !Sound.on; setMsg(Sound.on ? 'SOUND ON' : 'SOUND OFF', 'amber', 0.8); }
  if (e.code === 'Enter' && state === 'title' && document.activeElement.tagName !== 'BUTTON' && !$('start').disabled) startRace();
});
document.addEventListener('keyup', (e) => { if (KEYMAP[e.code]) { keys[KEYMAP[e.code]] = false; e.preventDefault(); } });
window.addEventListener('blur', () => { Object.keys(keys).forEach((k) => (keys[k] = false)); analog = 0; if (state === 'racing') togglePause(); });

// touch: drag anywhere to steer (analog), brake + vision buttons
const zone = $('steer-zone');
let steerId = null, steerX = 0;
zone.addEventListener('pointerdown', (e) => { touchActive = true; steerId = e.pointerId; steerX = e.clientX; zone.setPointerCapture(e.pointerId); });
zone.addEventListener('pointermove', (e) => { if (e.pointerId === steerId) analog = clamp((e.clientX - steerX) / (Math.min(innerWidth, 900) * 0.14), -1, 1); });
const endSteer = (e) => { if (e.pointerId === steerId) { steerId = null; analog = 0; } };
zone.addEventListener('pointerup', endSteer); zone.addEventListener('pointercancel', endSteer);
const brake = $('t-brake');
brake.addEventListener('pointerdown', (e) => { e.preventDefault(); touchActive = true; keys.slower = true; brake.classList.add('on'); });
['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => brake.addEventListener(ev, () => { keys.slower = false; brake.classList.remove('on'); }));
$('t-vision').addEventListener('pointerdown', (e) => { e.preventDefault(); touchActive = true; cycleVision(); });
if (PLATFORM === 'mobile') touchActive = true;

document.querySelectorAll('.mode').forEach((b) => b.addEventListener('click', () => {
  selectedMode = b.dataset.mode;
  document.querySelectorAll('.mode').forEach((x) => x.classList.toggle('active', x === b)); updateBest();
}));
$('start').addEventListener('click', startRace);
$('ch-continue').addEventListener('click', closeChallenge);
$('res-again').addEventListener('click', startRace);
$('res-menu').addEventListener('click', showTitle);
$('pause-resume').addEventListener('click', togglePause);
$('pause-quit').addEventListener('click', showTitle);

// ---------------- resize + adaptive quality ----------------
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (post) post.setSize(innerWidth, innerHeight);
  if (codeRain) codeRain.resize();
}
window.addEventListener('resize', resize);
let fpsFrames = 0, fpsTime = 0;
function adapt(dt) {
  fpsFrames++; fpsTime += dt;
  if (fpsTime < 2) return;
  const fps = fpsFrames / fpsTime; fpsFrames = 0; fpsTime = 0;
  if (fps < 42 && pixelRatio > Q.minPixelRatio && !document.hidden) {
    pixelRatio = Math.max(Q.minPixelRatio, pixelRatio - 0.2);
    renderer.setPixelRatio(pixelRatio); post.setPixelRatio(pixelRatio); post.setSize(innerWidth, innerHeight);
  }
}

// ---------------- loop + boot ----------------
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt;
  if (state !== 'paused') update(dt);
  updateCars(); updateCamera(dt);
  world.update(dt, camera);
  if (rain) rain.update(dt, camera.position);
  post.grade.uniforms.time.value = clock;
  post.composer.render(dt);
  codeRain.draw(dt);
  updateHud(); drawMap(); adapt(dt);
}

function bootStep(text, pct) { $('boot-line').textContent = text; $('boot-bar').style.width = pct * 100 + '%'; }

async function boot() {
  bootStep('> generating neon grid…', 0.15); await nextFrame();
  world = new World(renderer, scene, { gateFractions: GATE_FRACTIONS, boostFractions: BOOST_FRACTIONS });
  bootStep('> fabricating hover cars…', 0.5); await nextFrame();
  player.car = buildCar(0xeef4ff, '#2ef6ff'); scene.add(player.car);
  buildRivals(); resetRivals(); buildMap();
  bootStep('> calibrating optics…', 0.65); await nextFrame();
  post = createPost(renderer, scene, camera); post.setSize(innerWidth, innerHeight);
  codeRain = new CodeRain($('rain'));
  if (Q.rain) rain = new Rain(scene, Q.rainDrops);
  setVision('cinematic', true);
  state = 'title'; cam.shotT = 0;
  requestAnimationFrame((t) => { last = t; loop(t); });
  bootStep('> loading mission packs…', 0.85);
  await loadPacks();
  buildTitle();
  bootStep('> online', 1);
  setTimeout(() => $('boot').classList.add('fade'), 250);
}

// Small hook for testing from the browser console.
window.CyberBlast = {
  get state() { return state; }, get vision() { return vision; }, platform: PLATFORM,
  get trackSeconds() { return world ? world.track.length / MAX_SPEED : 0; },
  get packs() { return packs.map((p) => ({ id: p.id, challenges: p.challenges.length })); },
  get pixelRatio() { return pixelRatio; },
  setVision: (v) => setVision(v),
  jumpToNextGate() {
    if (!race) return;
    const i = world.gates.findIndex((g, k) => !race.cleared.has(k));
    if (i >= 0) player.s = world.track.wrap(world.gates[i].s - 3);
  },
};

boot().catch((err) => { console.error(err); bootStep('> boot failed: ' + err.message, 1); });

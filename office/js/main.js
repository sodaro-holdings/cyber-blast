// Cyber Blast: Insider Access — walk a virtual office during an authorized physical and
// social engineering assessment. Find and report exposed information, handle staff encounters
// within the rules of engagement, and learn the defender fix for every finding.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildOffice } from './building.js';
import { BRIEFING, FINDINGS, ENCOUNTERS, COMPANY } from './data.js';
import { person, animatePerson, setPeopleQuality } from './people.js';
import { setupCinema } from './cinema.js';

window.__ioBooted = true;
const $ = (id) => document.getElementById(id);
const el = (p, tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; if (p) p.appendChild(n); return n; };
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } } };

// ---------------- renderer ----------------
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: !isTouch, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.25 : 1.75));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.82;
const HQ = !isTouch;
setPeopleQuality(HQ);
if (HQ) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05070f);
const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 120);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), isTouch ? 0.4 : 0.5, 0.55, 0.9); composer.addPass(bloom);
composer.addPass(new OutputPass());
const office = buildOffice(scene, isTouch ? 'low' : 'high');
const cinema = setupCinema({ renderer, scene, camera, composer, hq: HQ });

// ---------------- people ----------------
const animate = (p, speed, dt) => animatePerson(p, speed, dt, p === player ? null : player.position);
function nameTag(text, color) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
  g.fillStyle = 'rgba(8,12,24,.75)'; g.beginPath(); g.roundRect(4, 4, 504, 88, 20); g.fill(); g.strokeStyle = color; g.lineWidth = 4; g.stroke();
  g.font = '600 44px Inter, Arial, sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(text, 256, 62);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(1.4, 0.26, 1); s.position.y = 2.05; s.renderOrder = 10;
  return s;
}

// player avatar: assessor in a charcoal hoodie with AR visor and contractor lanyard
const player = person({ skin: 0xd9a888, hair: 0x2a1a10, hairStyle: 'short', top: 0x262d3d, topStyle: 'hoodie', pants: 0x1c2030, shoes: 0x202430, lanyard: 0x5ff0ff, visor: 0x5ff0ff, build: 1.02 });
scene.add(player);

const NPC_LOOK = {
  reception: { skin: 0xc68a68, hair: 0x14100c, hairStyle: 'bun', top: 0x7a2f4a, topStyle: 'blazer', inner: 0xf2ece4, pants: 0x1e2028, shoes: 0x2a1a14, lanyard: 0xff4fd8, height: 0.97, build: 0.94 },
  tailgate: { skin: 0x8a5a3c, hair: 0x120c08, hairStyle: 'buzz', top: 0x2f5a4a, topStyle: 'shirt', pants: 0x2a2f3a, shoes: 0x3a2618, lanyard: 0x3aff7a, beard: true, height: 1.03 },
  breakchat: { skin: 0xf0c8a8, hair: 0x8a5a2a, hairStyle: 'long', top: 0xc89a3a, topStyle: 'tee', pants: 0x2a3550, shoes: 0xe8e8e8, glasses: 0x222222, eye: 0x3a5a7a, height: 0.95, build: 0.92 },
  guard: { skin: 0x6a4632, hair: 0x0a0a0a, hairStyle: 'buzz', top: 0x15203a, topStyle: 'uniform', inner: 0xdfe4ee, tie: 0x0a0a14, pants: 0x141a2c, shoes: 0x0a0a0a, cap: 0x0e1424, height: 1.06, build: 1.1 },
};
const npcs = {}; const workers = [];
ENCOUNTERS.forEach((e) => {
  const [x, z, ry] = office.npcSpots[e.id];
  const p = person(NPC_LOOK[e.id]); p.position.set(x, 0, z); p.rotation.y = ry; p.add(nameTag(e.npc.split(' · ')[0], e.id === 'guard' ? '#ff7ae0' : '#5ff0ff'));
  if (e.id === 'tailgate') { // hands full: two coffees
    p.userData.arms.forEach((a) => { const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.12, 16), new THREE.MeshPhysicalMaterial({ color: 0xf4efe6, roughness: 0.5, sheen: 0.3 })); cup.position.set(0, -0.08, 0.05); const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.015, 16), new THREE.MeshStandardMaterial({ color: 0x1a1a1a })); lid.position.y = 0.065; cup.add(lid); cup.castShadow = true; a.wrist.add(cup); a.carry = true; });
    p.userData.carry = true;
  }
  scene.add(p); npcs[e.id] = { e, p, done: false, home: new THREE.Vector3(x, 0, z), target: null };
});
// background staff working at their desks (not interactive, they add life to the floor)
const WORKERS = [
  [-2.5, 4.2, { skin: 0xe8c0a0, hair: 0x3a2412, hairStyle: 'long', top: 0x4a5a8a, topStyle: 'shirt', pants: 0x22252e, height: 0.96, build: 0.92 }],
  [9.5, 4.2, { skin: 0x5a3a28, hair: 0x0a0806, hairStyle: 'curly', top: 0xdcdcdc, topStyle: 'tee', pants: 0x30343e, glasses: 0x5a3a20 }],
  [5.5, 9.6, { skin: 0xd8a080, hair: 0x6a6a6a, hairStyle: 'short', top: 0x2a3a2a, topStyle: 'blazer', inner: 0xe6eef4, pants: 0x202228, beard: true }],
  [13.5, 9.6, { skin: 0xb07a58, hair: 0x1a1010, hairStyle: 'bun', top: 0x8a4a3a, topStyle: 'shirt', pants: 0x1e2030, height: 0.95, build: 0.9 }],
];
WORKERS.forEach(([x, z, look]) => {
  const w = person(look); w.position.set(x, 0, z + 0.8); w.rotation.y = Math.PI; w.userData.mode = 'sit'; scene.add(w); workers.push(w);
  office.colliders.push({ minX: x - 0.3, maxX: x + 0.3, minZ: z + 0.45, maxZ: z + 1.05 });
});

cinema.tune();

// guard patrol path
const guardPath = [new THREE.Vector3(8, 0, 7), new THREE.Vector3(16, 0, 7), new THREE.Vector3(16, 0, 12.5), new THREE.Vector3(-3, 0, 12.5), new THREE.Vector3(-3, 0, 7)];
let guardIdx = 0;

// ---------------- markers + scan ----------------
const markerGeo = new THREE.OctahedronGeometry(0.12);
const markers = {};
Object.entries(office.hotspots).forEach(([id, h]) => {
  const mk = new THREE.Mesh(markerGeo, new THREE.MeshBasicMaterial({ color: 0x5ff0ff, transparent: true, opacity: 0.9 }));
  mk.position.copy(h.pos).add(new THREE.Vector3(0, 0.45, 0)); mk.visible = false; scene.add(mk); markers[id] = mk;
});
const scanRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), new THREE.MeshBasicMaterial({ color: 0xff4fd8, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
scanRing.rotation.x = -Math.PI / 2; scanRing.position.y = 0.05; scene.add(scanRing);

// ---------------- game state ----------------
const S = {
  state: 'title', mode: 'training', yaw: -Math.PI / 2, pitch: -0.12, view: 'third',
  found: {}, enc: {}, violations: 0, score: 0, kiosk: 0, scanT: 0, scanCD: 0, scanCharges: 3, timeLeft: 720, t: 0, started: 0,
};
const ISSUE_TOTAL = FINDINGS.length + ENCOUNTERS.filter((e) => e.finding.sev !== 'Positive').length;
function resetGame(mode) {
  S.mode = mode; S.found = {}; S.enc = {}; S.violations = 0; S.score = 0; S.kiosk = 0; S.scanT = 0; S.scanCD = 0; S.scanCharges = 3; S.timeLeft = 720; S.t = 0;
  player.position.set(-16, 0, 12); S.yaw = -Math.PI / 2; S.pitch = -0.12;
  Object.values(npcs).forEach((n) => { n.done = false; n.p.position.copy(n.home); });
  const d = office.doors.badgeDoor; d.open = false; d.t = 0; d.mesh.position.z = 10; d.collider.minZ = 9; d.collider.maxZ = 11; d.led.material.color.set(0xff3a3a);
  guardIdx = 0;
}
const issuesFound = () => Object.keys(S.found).length + Object.values(S.enc).filter((r) => r.finding && r.finding.sev !== 'Positive').length;

// ---------------- packs for the kiosk ----------------
let packQs = [];
(function loadPacks() {
  const list = window.CYBER_MANIFEST || [];
  Promise.all(list.map((src) => new Promise((res) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = res; document.head.appendChild(s); }))).then(() => {
    const packs = (window.CYBER_PACKS || []).filter((p) => p && Array.isArray(p.challenges));
    const weekly = packs.filter((p) => p.type === 'weekly').sort((a, b) => String(b.released).localeCompare(String(a.released)));
    const ok = (c) => c && typeof c.question === 'string' && Array.isArray(c.choices) && c.choices.length >= 2 && c.choices.length <= 4 && Number.isInteger(c.answer) && c.answer >= 0 && c.answer < c.choices.length;
    packQs = (weekly[0] ? weekly[0].challenges : packs.flatMap((p) => p.challenges)).filter(ok);
    $('kiosk-note').textContent = weekly[0] ? 'Kiosk this week: ' + weekly[0].name : '';
  });
})();

// ---------------- input ----------------
const keys = {};
const joy = { x: 0, y: 0, id: null, ox: 0, oy: 0 };
let look = { id: null, x: 0, y: 0 };
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  keys[e.code] = true;
  if (S.state === 'modal') { if (/^Digit[1-4]$/.test(e.code)) { const b = document.querySelector('#modal .opt[data-k="' + e.code.slice(5) + '"]'); if (b && !b.disabled) b.click(); } return; }
  if (S.state !== 'play') return;
  if (e.code === 'KeyE') interact();
  if (e.code === 'KeyF') scan();
  if (e.code === 'KeyV') toggleView();
  if (e.code === 'KeyN' || e.code === 'Tab') { e.preventDefault(); toggleNotes(); }
  if (e.code === 'Escape') pause();
});
addEventListener('keyup', (e) => (keys[e.code] = false));
const view = $('view');
view.addEventListener('click', () => { if (S.state === 'play' && !isTouch && document.pointerLockElement !== view) view.requestPointerLock?.(); });
document.addEventListener('pointerlockchange', () => $('lock-hint').classList.toggle('hidden', !!document.pointerLockElement || S.state !== 'play' || isTouch));
addEventListener('mousemove', (e) => { if (document.pointerLockElement === view && S.state === 'play') { S.yaw -= e.movementX * 0.0024; S.pitch = THREE.MathUtils.clamp(S.pitch - e.movementY * 0.002, -1.1, 0.9); } });
// touch: left joystick, right look
view.addEventListener('pointerdown', (e) => {
  if (!isTouch || S.state !== 'play') return;
  if (e.clientX < innerWidth * 0.45 && joy.id === null) { joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; showJoy(e.clientX, e.clientY); }
  else if (look.id === null) { look = { id: e.pointerId, x: e.clientX, y: e.clientY }; }
});
addEventListener('pointermove', (e) => {
  if (e.pointerId === joy.id) { const dx = e.clientX - joy.ox, dy = e.clientY - joy.oy, r = 55, l = Math.min(r, Math.hypot(dx, dy)) / r, a = Math.atan2(dy, dx); joy.x = Math.cos(a) * l; joy.y = Math.sin(a) * l; $('joy-knob').style.transform = `translate(${joy.x * 40}px, ${joy.y * 40}px)`; }
  if (e.pointerId === look.id) { S.yaw -= (e.clientX - look.x) * 0.006; S.pitch = THREE.MathUtils.clamp(S.pitch - (e.clientY - look.y) * 0.004, -1.1, 0.9); look.x = e.clientX; look.y = e.clientY; }
});
const endTouch = (e) => { if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; $('joy').classList.add('hidden'); } if (e.pointerId === look.id) look.id = null; };
addEventListener('pointerup', endTouch); addEventListener('pointercancel', endTouch);
function showJoy(x, y) { const j = $('joy'); j.style.left = x - 60 + 'px'; j.style.top = y - 60 + 'px'; j.classList.remove('hidden'); $('joy-knob').style.transform = 'none'; }
$('t-use').onclick = () => interact(); $('t-scan').onclick = () => scan(); $('t-notes').onclick = () => toggleNotes(); $('t-view').onclick = () => toggleView();
$('b-notes').onclick = () => toggleNotes(); $('b-pause').onclick = () => pause();

function toggleView() { S.view = S.view === 'third' ? 'first' : 'third'; player.visible = S.view === 'third'; $('crosshair').classList.toggle('hidden', S.view !== 'first'); toast(S.view === 'first' ? 'First-person view' : 'Third-person view'); }

// ---------------- movement + collision ----------------
const R = 0.3;
function blocked(x, z) {
  for (const c of office.colliders) {
    const cx = Math.max(c.minX, Math.min(x, c.maxX)), cz = Math.max(c.minZ, Math.min(z, c.maxZ));
    if ((x - cx) ** 2 + (z - cz) ** 2 < R * R) return true;
  }
  for (const n of Object.values(npcs)) if ((x - n.p.position.x) ** 2 + (z - n.p.position.z) ** 2 < 0.45 * 0.45) return true;
  return false;
}
let speedNow = 0;
function movePlayer(dt) {
  let fx = 0, fz = 0;
  if (keys.KeyW || keys.ArrowUp) fz -= 1; if (keys.KeyS || keys.ArrowDown) fz += 1;
  if (keys.KeyA) fx -= 1; if (keys.KeyD) fx += 1;
  if (keys.ArrowLeft) S.yaw += dt * 2.2; if (keys.ArrowRight) S.yaw -= dt * 2.2;
  if (keys.KeyQ) S.yaw += dt * 2.2;
  if (joy.id !== null) { fx += joy.x; fz += joy.y; }
  const len = Math.hypot(fx, fz);
  const sprint = keys.ShiftLeft || keys.ShiftRight || (joy.id !== null && len > 0.95);
  const sp = (sprint ? 4.6 : 2.6) * Math.min(1, len);
  speedNow = sp;
  if (len > 0.01) {
    fx /= len; fz /= len;
    const s = Math.sin(S.yaw), c = Math.cos(S.yaw);
    const wx = (fx * c + fz * s) * sp * dt, wz = (-fx * s + fz * c) * sp * dt;
    const p = player.position;
    if (!blocked(p.x + wx, p.z)) p.x += wx;
    if (!blocked(p.x, p.z + wz)) p.z += wz;
    const target = Math.atan2(wx, wz);
    player.rotation.y = lerpAngle(player.rotation.y, target, Math.min(1, dt * 12));
  }
  animate(player, speedNow, dt);
}
const lerpAngle = (a, b, t) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * t; };

// ---------------- camera ----------------
const ray = new THREE.Raycaster();
const camPos = new THREE.Vector3(), headPos = new THREE.Vector3();
function updateCamera(dt) {
  headPos.set(player.position.x, 1.6, player.position.z);
  const dir = new THREE.Vector3(-Math.sin(S.yaw) * Math.cos(S.pitch), Math.sin(S.pitch), -Math.cos(S.yaw) * Math.cos(S.pitch));
  if (S.view === 'first') {
    camera.position.copy(headPos); camera.lookAt(headPos.clone().add(dir));
  } else {
    const right = new THREE.Vector3(Math.cos(S.yaw), 0, -Math.sin(S.yaw));
    const pivot = headPos.clone().add(new THREE.Vector3(0, 0.15, 0)).addScaledVector(right, innerWidth < innerHeight ? 0.25 : 0.45);
    let dist = innerWidth < innerHeight ? 3.3 : 2.8;
    const back = dir.clone().negate();
    ray.set(pivot, back); ray.far = dist + 0.3;
    const hit = ray.intersectObjects(office.blockers, false)[0];
    if (hit) dist = Math.max(0.35, hit.distance - 0.25);
    camPos.copy(pivot).addScaledVector(back, dist);
    camPos.y = Math.max(0.4, Math.min(3.0, camPos.y));
    camera.position.lerp(camPos, Math.min(1, dt * 14));
    camera.lookAt(pivot.clone().addScaledVector(dir, 3));
    player.visible = dist > 0.6;
  }
}

// ---------------- interaction ----------------
let focus = null;
function candidates() {
  const list = [];
  FINDINGS.forEach((f) => { if (!S.found[f.id]) list.push({ kind: 'finding', id: f.id, pos: office.hotspots[f.id].pos, range: office.hotspots[f.id].far || 2.2, label: 'Inspect: ' + f.label }); });
  Object.values(npcs).forEach((n) => { if (!n.done && (n.e.id === 'reception' || n.e.id === 'breakchat')) list.push({ kind: 'npc', id: n.e.id, pos: n.p.position.clone().setY(1.5), range: 2.4, label: 'Talk: ' + n.e.npc }); });
  if (!office.doors.badgeDoor.open) list.push({ kind: 'door', pos: new THREE.Vector3(-6.3, 1.2, 9.6), range: 2.4, label: 'Badge door: wait for an employee' });
  list.push({ kind: 'kiosk', pos: office.kioskPos, range: 2.2, label: 'Use: Awareness kiosk' });
  list.push({ kind: 'exit', pos: office.exitPos, range: 2.2, label: 'Exit and write the report' });
  return list;
}
function findFocus() {
  const p = player.position, fwd = new THREE.Vector3(-Math.sin(S.yaw), 0, -Math.cos(S.yaw));
  let best = null, bestScore = 1e9;
  for (const c of candidates()) {
    const d = new THREE.Vector3(c.pos.x - p.x, 0, c.pos.z - p.z); const dist = d.length();
    if (dist > c.range) continue;
    const facing = dist < 0.8 ? 1 : d.normalize().dot(fwd);
    if (facing < 0.2) continue;
    const sc = dist - facing;
    if (sc < bestScore) { bestScore = sc; best = c; }
  }
  return best;
}
function interact() {
  if (S.state !== 'play' || !focus) return;
  const f = focus;
  if (f.kind === 'finding') inspect(FINDINGS.find((x) => x.id === f.id));
  else if (f.kind === 'npc') encounter(npcs[f.id]);
  else if (f.kind === 'door') encounter(npcs.tailgate);
  else if (f.kind === 'kiosk') kioskQuiz();
  else if (f.kind === 'exit') confirmExit();
}
function scan() {
  if (S.state !== 'play' || S.scanCD > 0) return;
  if (S.mode === 'assessment') { if (S.scanCharges <= 0) { toast('No recon scans left'); return; } S.scanCharges--; }
  S.scanT = 5; S.scanCD = S.mode === 'training' ? 6 : 10; sfx('scan');
  toast('Recon scan: exposed items within 10 m are highlighted');
}

// ---------------- UI: modal ----------------
function openModal(build, cls) {
  S.state = 'modal'; document.exitPointerLock?.();
  const m = $('modal'), card = $('m-card'); m.className = 'modal' + (cls ? ' ' + cls : ''); card.innerHTML = ''; build(card); m.classList.remove('hidden'); card.scrollTop = 0;
  $('hud-prompt').classList.add('hidden');
}
function closeModal(next) { $('modal').classList.add('hidden'); S.state = next || 'play'; $('lock-hint').classList.toggle('hidden', isTouch || S.state !== 'play'); updateHud(); }
function head(card, kicker, title, icon) { const h = el(card, 'div', 'm-head'); if (icon) el(h, 'div', 'm-icon', icon); const t = el(h, 'div'); el(t, 'div', 'm-kicker', kicker); el(t, 'h2', '', title); }
function choiceQuiz(card, q, onDone) {
  el(card, 'p', 'q', q.question);
  const box = el(card, 'div', 'opts'), fb = el(card, 'div', 'fb hidden');
  let attempts = 0, done = false;
  shuffle(q.choices.map((_, i) => i)).forEach((orig, i) => {
    const b = el(box, 'button', 'opt'); b.dataset.k = i + 1; el(b, 'span', 'k', String(i + 1)); el(b, 'span', '', q.choices[orig]);
    b.onclick = () => {
      if (done || b.disabled) return; attempts++;
      if (orig === q.answer) { done = true; b.classList.add('ok'); box.querySelectorAll('button').forEach((x) => (x.disabled = true)); fb.className = 'fb good'; fb.innerHTML = ''; el(fb, 'strong', '', attempts === 1 ? '✔ Correct' : '✔ Correct (after ' + attempts + ' tries)'); if (q.explain) el(fb, 'p', '', q.explain); sfx('good'); onDone(attempts, fb); }
      else { b.classList.add('no'); b.disabled = true; fb.className = 'fb bad'; fb.innerHTML = ''; el(fb, 'strong', '', '✖ Not quite. Think about the risk and try again.'); sfx('bad'); }
    };
  });
}
function evidence(card, id) {
  const h = office.hotspots[id]; const img = h && h.obj && h.obj.material && h.obj.material.map && h.obj.material.map.image;
  if (img && img.toDataURL) { const fig = el(card, 'figure', 'evidence'); const im = el(fig, 'img'); im.src = img.toDataURL(); im.alt = 'Evidence photo'; el(fig, 'figcaption', '', '📷 Evidence captured'); }
}

function inspect(f) {
  sfx('blip');
  openModal((card) => {
    head(card, 'FINDING · ' + f.area + ' · ' + f.cat, f.label, '🔎');
    el(card, 'p', 'seen', f.seen);
    evidence(card, f.id);
    choiceQuiz(card, f, (attempts, fb) => {
      const pts = 100 + (attempts === 1 ? 50 : 0);
      S.score += pts; S.found[f.id] = { attempts, t: S.t };
      el(fb, 'p', 'fix', '🛡 Recommendation: ' + f.fix);
      el(fb, 'p', 'pts', '+' + pts + ' · logged to your report (' + f.sev + ')');
      const b = el(card, 'button', 'btn primary', 'Log finding & continue'); b.onclick = () => closeModal(); b.focus();
    });
  }, 'finding');
}

function encounter(n) {
  if (!n || n.done) return;
  const e = n.e; sfx('blip');
  // face the player
  n.p.rotation.y = Math.atan2(player.position.x - n.p.position.x, player.position.z - n.p.position.z);
  openModal((card) => {
    head(card, 'ENCOUNTER · ' + e.area, e.npc, '💬');
    e.lines.forEach((l) => el(card, 'p', 'line', l));
    el(card, 'p', 'q', 'What do you do?');
    const box = el(card, 'div', 'opts');
    shuffle(e.choices).forEach((c, i) => {
      const b = el(box, 'button', 'opt'); b.dataset.k = i + 1; el(b, 'span', 'k', String(i + 1)); el(b, 'span', '', c.t);
      b.onclick = () => {
        box.querySelectorAll('button').forEach((x) => (x.disabled = true)); b.classList.add(c.g === 'best' ? 'ok' : 'no');
        const pts = c.g === 'best' ? 150 : c.g === 'ok' ? 25 : -100;
        S.score += pts; if (c.g === 'bad') S.violations++;
        n.done = true; S.enc[e.id] = { grade: c.g, finding: e.finding };
        const fb = el(card, 'div', 'fb ' + (c.g === 'best' ? 'good' : 'bad'));
        el(fb, 'strong', '', c.g === 'best' ? '✔ Professional choice' : c.g === 'ok' ? '◐ Acceptable, but…' : '✖ Rules-of-engagement violation');
        el(fb, 'p', '', c.fb); el(fb, 'p', 'fix', '🛡 ' + e.lesson);
        if (e.finding.sev !== 'Positive') el(fb, 'p', 'pts', 'Finding logged: ' + e.finding.label + ' (' + e.finding.sev + ')'); else el(fb, 'p', 'pts', 'Positive observation logged: ' + e.finding.label);
        el(fb, 'p', 'pts', (pts >= 0 ? '+' : '') + pts + ' points');
        sfx(c.g === 'best' ? 'good' : 'bad');
        if (e.opens) office.doors[e.opens].open = true;
        const nb = el(card, 'button', 'btn primary', 'Continue'); nb.onclick = () => { closeModal(); if (e.id === 'tailgate') walkThrough(n); }; nb.focus();
      };
    });
  }, 'encounter');
}
function walkThrough(n) { n.target = new THREE.Vector3(-3, 0, 11.5); }

function kioskQuiz() {
  if (!packQs.length) { toast('Kiosk is loading…'); return; }
  const c = packQs[Math.floor(Math.random() * packQs.length)];
  openModal((card) => {
    head(card, 'AWARENESS KIOSK · ' + [c.category, c.year].filter(Boolean).join(' · '), c.title || 'This week\'s challenge', '🖥');
    if (c.briefing) el(card, 'p', 'line', c.briefing);
    choiceQuiz(card, c, (attempts, fb) => {
      const pts = attempts === 1 ? 100 : 25; S.score += pts; S.kiosk++;
      if (c.tip) el(fb, 'p', 'fix', '🛡 ' + c.tip); el(fb, 'p', 'pts', '+' + pts + ' points');
      const b = el(card, 'button', 'btn primary', 'Done'); b.onclick = () => closeModal(); b.focus();
    });
  }, 'kiosk');
}
function confirmExit() {
  openModal((card) => {
    head(card, 'EXIT', 'Leave the building?', '🚪');
    el(card, 'p', 'line', 'You have logged ' + issuesFound() + ' of ' + ISSUE_TOTAL + ' issues. Leaving ends the assessment and writes your report.');
    const row = el(card, 'div', 'row');
    const a = el(row, 'button', 'btn', 'Keep looking'); a.onclick = () => closeModal();
    const b = el(row, 'button', 'btn primary', 'Write the report'); b.onclick = () => { closeModal('report'); report(); };
  });
}
function pause() {
  openModal((card) => {
    head(card, 'PAUSED', 'Assessment paused', '⏸');
    controlsHelp(card);
    const row = el(card, 'div', 'row');
    const a = el(row, 'button', 'btn primary', 'Resume'); a.onclick = () => closeModal();
    const b = el(row, 'button', 'btn', 'End & write report'); b.onclick = () => { closeModal('report'); report(); };
  });
}
function controlsHelp(card) {
  el(card, 'p', 'muted', isTouch ? 'Left side: drag to walk (push far to run) · Right side: drag to look · USE to inspect or talk · SCAN highlights nearby exposures · NOTES shows your findings.' : 'Click to look with the mouse · WASD walk · Shift run · E inspect / talk · F recon scan · V first/third person · N notes · Esc pause');
}

// ---------------- notes + HUD ----------------
function toggleNotes() {
  const n = $('notes'); n.classList.toggle('hidden');
  if (n.classList.contains('hidden')) return;
  const ul = $('notes-list'); ul.innerHTML = '';
  const rows = [...FINDINGS.filter((f) => S.found[f.id]).map((f) => f), ...Object.values(S.enc).map((r) => r.finding)];
  if (!rows.length) el(ul, 'li', 'muted', 'Nothing logged yet. Look for exposed information and talk to staff.');
  rows.forEach((f) => { const li = el(ul, 'li', 'sev-' + f.sev.toLowerCase()); el(li, 'b', '', f.sev); el(li, 'span', '', f.label + ' · ' + f.area); });
  if (S.mode === 'training') {
    const left = FINDINGS.filter((f) => !S.found[f.id]).map((f) => f.area);
    const areas = [...new Set(left)];
    if (areas.length) el(ul, 'li', 'hint', 'Hint: still something to find in ' + areas.join(', '));
  }
}
function updateHud() {
  $('h-found').textContent = issuesFound() + ' / ' + ISSUE_TOTAL;
  $('h-score').textContent = S.score;
  $('h-mode').textContent = S.mode === 'training' ? 'TRAINING MODE' : 'ASSESSMENT MODE';
  const tm = S.mode === 'assessment' ? Math.max(0, Math.ceil(S.timeLeft)) : null;
  $('h-time').textContent = tm == null ? '∞' : Math.floor(tm / 60) + ':' + String(tm % 60).padStart(2, '0');
  $('h-scan').textContent = S.scanCD > 0 ? 'SCAN ' + Math.ceil(S.scanCD) + 's' : S.mode === 'assessment' ? 'SCAN ×' + S.scanCharges : 'SCAN READY';
  $('h-scan').classList.toggle('ready', S.scanCD <= 0 && (S.mode === 'training' || S.scanCharges > 0));
  let obj;
  if (!office.doors.badgeDoor.open) obj = S.enc.reception ? 'Get through the secure badge door' : 'Check in at reception, then get past the badge door';
  else if (issuesFound() < ISSUE_TOTAL) obj = 'Sweep the floor: desks, conference, break, server and executive rooms';
  else obj = 'All issues logged: exit through the lobby to write your report';
  $('h-obj').textContent = obj;
}

// ---------------- minimap ----------------
const mm = $('minimap').getContext('2d');
function drawMinimap() {
  const W = 180, Hh = 135, sx = W / 40, sz = Hh / 30, X = (x) => (x + 20) * sx, Z = (z) => (z + 15) * sz;
  mm.clearRect(0, 0, W, Hh); mm.fillStyle = 'rgba(5,10,24,.8)'; mm.fillRect(0, 0, W, Hh);
  mm.fillStyle = 'rgba(95,240,255,.55)';
  office.colliders.forEach((c) => { if (c.maxX - c.minX > 50) return; const w = (c.maxX - c.minX) * sx, h = (c.maxZ - c.minZ) * sz; if (w > 0 && h > 0) mm.fillRect(X(c.minX), Z(c.minZ), Math.max(1, w), Math.max(1, h)); });
  Object.entries(office.hotspots).forEach(([id, h]) => { if (S.found[id]) { mm.fillStyle = '#3aff7a'; mm.fillRect(X(h.pos.x) - 2, Z(h.pos.z) - 2, 4, 4); } else if (S.scanT > 0 && h.pos.distanceTo(player.position) < 10) { mm.fillStyle = '#ff4fd8'; mm.fillRect(X(h.pos.x) - 2, Z(h.pos.z) - 2, 4, 4); } });
  Object.values(npcs).forEach((n) => { mm.fillStyle = n.e.id === 'guard' ? '#ff7ae0' : '#ffd166'; mm.beginPath(); mm.arc(X(n.p.position.x), Z(n.p.position.z), 2.5, 0, 7); mm.fill(); });
  const px = X(player.position.x), pz = Z(player.position.z);
  mm.save(); mm.translate(px, pz); mm.rotate(-S.yaw); mm.fillStyle = '#fff'; mm.beginPath(); mm.moveTo(0, -6); mm.lineTo(4, 4); mm.lineTo(-4, 4); mm.fill(); mm.restore();
}

// ---------------- NPC behaviour ----------------
function updateNpcs(dt) {
  Object.values(npcs).forEach((n) => {
    let sp = 0;
    if (n.target) {
      const d = n.target.clone().sub(n.p.position); d.y = 0; const dist = d.length();
      if (dist > 0.1) { sp = 1.4; d.normalize(); n.p.position.addScaledVector(d, Math.min(dist, sp * dt)); n.p.rotation.y = lerpAngle(n.p.rotation.y, Math.atan2(d.x, d.z), dt * 8); } else n.target = null;
    } else if (n.e.id === 'guard' && !n.done && S.state === 'play') {
      const near = n.p.position.distanceTo(player.position);
      if (issuesFound() >= 4 && near < 9 && office.doors.badgeDoor.open) {
        const d = player.position.clone().sub(n.p.position); d.y = 0;
        if (near > 1.3) { sp = 1.8; d.normalize(); n.p.position.addScaledVector(d, sp * dt); n.p.rotation.y = lerpAngle(n.p.rotation.y, Math.atan2(d.x, d.z), dt * 8); }
        else encounter(n);
      } else {
        const tgt = guardPath[guardIdx]; const d = tgt.clone().sub(n.p.position); d.y = 0;
        if (d.length() < 0.2) guardIdx = (guardIdx + 1) % guardPath.length; else { sp = 1.1; d.normalize(); n.p.position.addScaledVector(d, sp * dt); n.p.rotation.y = lerpAngle(n.p.rotation.y, Math.atan2(d.x, d.z), dt * 6); }
      }
    }
    animate(n.p, sp, dt);
  });
}

// ---------------- report ----------------
function grade() {
  const pct = issuesFound() / ISSUE_TOTAL;
  if (S.violations >= 2) return { g: 'D', t: 'Rules of engagement were broken. A real client would stop the engagement.' };
  if (pct >= 0.9 && !S.violations) return { g: 'A', t: 'Outstanding assessment: thorough, ethical and well documented.' };
  if (pct >= 0.7) return { g: 'B', t: 'Solid assessment with a few gaps.' };
  if (pct >= 0.45) return { g: 'C', t: 'Partial coverage. Sweep every room next time.' };
  return { g: 'D', t: 'Too many exposures missed.' };
}
function report() {
  S.state = 'report'; document.exitPointerLock?.();
  const gr = grade();
  const bonus = S.mode === 'assessment' ? Math.round(S.timeLeft) : 0; S.score += bonus;
  const key = 'insideraccess.best.' + S.mode; const best = Math.max(+(store.get(key) || 0), S.score); store.set(key, String(best));
  $('report').classList.remove('hidden'); $('hud').classList.add('hidden');
  $('r-meta').textContent = 'Client: ' + COMPANY + ' · Floor 3 · ' + new Date().toLocaleDateString() + ' · ' + (S.mode === 'training' ? 'Training mode' : 'Assessment mode') + ' · Time on site ' + Math.floor(S.t / 60) + 'm ' + Math.round(S.t % 60) + 's';
  $('r-grade').textContent = gr.g; $('r-grade-t').textContent = gr.t;
  const st = $('r-stats'); st.innerHTML = '';
  [['Issues found', issuesFound() + ' / ' + ISSUE_TOTAL], ['RoE violations', S.violations], ['Kiosk challenges', S.kiosk], ['Score', S.score + (bonus ? ' (incl. ' + bonus + ' time bonus)' : '')], ['Best', best]].forEach(([k, v]) => { const d = el(st, 'div', 'stat'); el(d, 'span', '', k); el(d, 'b', '', String(v)); });
  const tb = $('r-table'); tb.innerHTML = '';
  const order = { High: 0, Medium: 1, Low: 2, Positive: 3 };
  const rows = [
    ...FINDINGS.map((f) => ({ f, found: !!S.found[f.id] })),
    ...ENCOUNTERS.map((e) => ({ f: e.finding, found: !!S.enc[e.id], enc: S.enc[e.id] })),
  ].sort((a, b) => (a.found === b.found ? 0 : a.found ? -1 : 1) || order[a.f.sev] - order[b.f.sev]);
  rows.forEach(({ f, found, enc }) => {
    const tr = el(tb, 'tr', found ? '' : 'missed');
    el(tr, 'td', 'sev sev-' + f.sev.toLowerCase(), f.sev);
    const td = el(tr, 'td'); el(td, 'strong', '', f.label); el(td, 'div', 'muted', f.area + ' · ' + f.cat);
    el(tr, 'td', '', f.fix);
    el(tr, 'td', '', found ? (enc ? (enc.grade === 'best' ? '✔ Handled professionally' : enc.grade === 'ok' ? '◐ Acceptable' : '✖ RoE violation') : '✔ Found') : '— Missed');
  });
  sfx('win');
}
$('r-print').onclick = () => print();
$('r-again').onclick = () => { $('report').classList.add('hidden'); showTitle(); };

// ---------------- flow ----------------
function showTitle() {
  S.state = 'title'; $('title').classList.remove('hidden'); $('hud').classList.add('hidden');
  ['training', 'assessment'].forEach((m) => { const b = +(store.get('insideraccess.best.' + m) || 0); $('best-' + m).textContent = b ? 'Best ' + b : ''; });
}
function startGame(mode) {
  resetGame(mode); sfx('init'); player.visible = true;
  $('title').classList.add('hidden');
  openModal((card) => {
    head(card, 'ENGAGEMENT BRIEFING · ' + COMPANY, BRIEFING.title, '📋');
    BRIEFING.lines.forEach((l) => el(card, 'p', 'line', l));
    const g = el(card, 'div', 'scope');
    const a = el(g, 'div', 'in'); el(a, 'h4', '', '✔ In scope'); const ua = el(a, 'ul'); BRIEFING.inScope.forEach((s) => el(ua, 'li', '', s));
    const b = el(g, 'div', 'out'); el(b, 'h4', '', '✖ Out of scope'); const ub = el(b, 'ul'); BRIEFING.outScope.forEach((s) => el(ub, 'li', '', s));
    el(card, 'p', 'muted', mode === 'training' ? 'Training mode: cyan markers show where exposures are, scans are unlimited and there is no time limit.' : 'Assessment mode: no markers, 3 recon scans and 12 minutes on site. Time left becomes bonus points.');
    controlsHelp(card);
    choiceQuiz(card, BRIEFING.check, (attempts, fb) => {
      if (attempts === 1) S.score += 50;
      const btn = el(card, 'button', 'btn primary', 'Enter the building'); btn.onclick = () => { closeModal(); $('hud').classList.remove('hidden'); toast(isTouch ? 'Drag left to walk, right to look' : 'Click the view to look around'); }; btn.focus();
    });
  }, 'brief');
}
$('start-training').onclick = () => startGame('training');
$('start-assessment').onclick = () => startGame('assessment');

let toastT = 0;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), 2600); }

// ---------------- sound ----------------
let actx = null;
function sfx(name) {
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  const p = { blip: [[880], 'sine', 0.05], good: [[660, 880, 1320], 'triangle', 0.07], bad: [[220, 150], 'sawtooth', 0.12], scan: [[300, 600, 1200, 2400], 'sine', 0.06], win: [[523, 659, 784, 1046], 'triangle', 0.1], init: [[440, 660], 'sine', 0.08] }[name];
  if (!p) return; const t0 = actx.currentTime;
  p[0].forEach((f, i) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = p[1]; o.frequency.value = f; g.gain.setValueAtTime(0.05, t0 + i * p[2]); g.gain.exponentialRampToValueAtTime(0.0001, t0 + (i + 1) * p[2] + 0.05); o.connect(g); g.connect(actx.destination); o.start(t0 + i * p[2]); o.stop(t0 + (i + 1) * p[2] + 0.06); });
}

// ---------------- loop ----------------
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setSize(w, h); cinema.resize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
let last = performance.now(), hudT = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = now / 1000;
  office.update(dt, t);
  if (S.state === 'play') {
    S.t += dt;
    movePlayer(dt);
    if (S.mode === 'assessment') { S.timeLeft -= dt; if (S.timeLeft <= 0) { toast('Time is up!'); report(); } }
    if (S.scanCD > 0) S.scanCD -= dt;
    focus = findFocus();
    const pr = $('hud-prompt');
    if (focus) { pr.textContent = (isTouch ? '' : '[E] ') + focus.label; pr.classList.remove('hidden'); } else pr.classList.add('hidden');
    $('t-use').classList.toggle('active', !!focus);
    // tailgate trigger: walking up to the closed door
    if (!office.doors.badgeDoor.open && player.position.distanceTo(new THREE.Vector3(-6.4, 0, 10)) < 1.4 && !npcs.tailgate.done) encounter(npcs.tailgate);
  }
  updateNpcs(dt);
  workers.forEach((w) => animatePerson(w, 0, dt));
  // markers & scan
  if (S.scanT > 0) S.scanT -= dt;
  Object.entries(markers).forEach(([id, mk]) => {
    const inScan = S.scanT > 0 && office.hotspots[id].pos.distanceTo(player.position) < 10;
    mk.visible = S.state !== 'title' && !S.found[id] && (S.mode === 'training' || inScan);
    mk.material.color.set(inScan ? 0xff4fd8 : 0x5ff0ff);
    mk.rotation.y = t * 2; mk.position.y = office.hotspots[id].pos.y + 0.45 + Math.sin(t * 3 + mk.id) * 0.05;
    mk.scale.setScalar(inScan ? 1.6 : 1);
  });
  if (S.scanT > 0) { const k = 1 - S.scanT / 5; const r = Math.min(10, k * 25); scanRing.scale.setScalar(Math.max(0.01, r)); scanRing.position.set(player.position.x, 0.05, player.position.z); scanRing.material.opacity = Math.max(0, 0.7 - k * 1.2); } else scanRing.material.opacity = 0;
  if (S.state === 'title') { player.visible = false; camera.position.set(2 + Math.sin(t * 0.08) * 12, 2.2, 7 + Math.cos(t * 0.08) * 6); camera.lookAt(0, 1.2, 0); }
  else updateCamera(dt);
  hudT -= dt; if (hudT <= 0 && S.state !== 'title') { hudT = 0.2; updateHud(); drawMinimap(); }
  cinema.update(dt, t, S.state === 'title');
  composer.render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.InsiderAccess = { get S() { return S; }, player, npcs, office, report, startGame, teleport: (x, z) => player.position.set(x, 0, z) };
$('loading').classList.add('hidden');
showTitle();

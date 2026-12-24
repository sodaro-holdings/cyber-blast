// CTF-Sodaro-Holdings — game logic and UI.
// Each round: DEFEND as White Squirrel (white hat lane defense), then ATTACK as Nightpaw (black hat,
// break through an AI-built defense and capture the flag). Before each half, the rival spy leaves a
// booby trap you defuse with a question from this week's current-events pack.
import { createScene } from './scene.js';
import { GRID, DEFENSES, ATTACKS, COUNTERS, ROUNDS, threatTypeFor, SPY_LINES, THEATERS, MISSIONS } from './data.js';

window.__ctfBooted = true;
const $ = (id) => document.getElementById(id);
const el = (p, tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; if (p) p.appendChild(n); return n; };
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const isTouch = matchMedia('(pointer: coarse)').matches;
const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private */ } } };

const S3 = createScene($('view'), { mobile: isTouch });

// ---------------- theater (world map) rules ----------------
const TH = () => G.theater || THEATERS[0];
const r5 = (n) => Math.max(5, Math.round(n / 5) * 5);
const defCost = (id) => r5(DEFENSES[id].cost * ((TH().discount || {})[id] || 1));
const atkCost = (id) => id === 'nightpaw' ? 300 : r5(ATTACKS[id].cost * (TH().sig === id ? 0.7 : 1));
const unlocked = (id, d, r) => d.round <= r.n || (TH().early || []).includes(id);

// ---------------- content: weekly threats + question pool ----------------
const INTEL = { weekly: null, threats: [], pool: [], used: new Set() };
(function loadPacks() {
  const list = window.CYBER_MANIFEST || [];
  Promise.all(list.map((src) => new Promise((res) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = res; document.head.appendChild(s); }))).then(() => {
    const ok = (c) => c && typeof c.question === 'string' && Array.isArray(c.choices) && c.choices.length >= 2 && c.choices.length <= 4 && Number.isInteger(c.answer) && c.answer >= 0 && c.answer < c.choices.length;
    const packs = (window.CYBER_PACKS || []).filter((p) => p && Array.isArray(p.challenges));
    const weekly = packs.filter((p) => p.type === 'weekly').sort((a, b) => String(b.released).localeCompare(String(a.released)));
    INTEL.weekly = weekly[0] || null;
    INTEL.threats = (INTEL.weekly ? INTEL.weekly.challenges : []).filter(ok).map((c) => ({ ch: c, type: threatTypeFor(c) }));
    INTEL.pool = [...(INTEL.weekly ? INTEL.weekly.challenges : []), ...weekly.slice(1).flatMap((p) => p.challenges), ...packs.filter((p) => p.type !== 'weekly').flatMap((p) => p.challenges)].filter(ok);
    renderIntel();
  });
})();
function renderIntel() {
  const w = INTEL.weekly;
  $('t-week').textContent = w ? w.name : 'Core training';
  const items = INTEL.threats.length ? INTEL.threats.map((t) => ATTACKS[t.type].icon + ' ' + t.ch.title + ' — ' + (t.ch.category || '')) : ['Phishing · Credential attacks · Ransomware · Zero-days'];
  const tick = items.join('   ///   ');
  ['ticker', 'hud-ticker'].forEach((id) => { $(id).innerHTML = ''; el($(id), 'span', '', tick + '   ///   ' + tick); });
  const feed = $('feed'); feed.innerHTML = '';
  INTEL.threats.slice(0, 5).forEach((t) => { const d = el(feed, 'div', 'feed-item'); el(d, 'b', '', (w ? w.released : '') + ' · ' + (t.ch.category || 'Threat')); el(d, 'span', '', t.ch.title); el(d, 'em', '', 'Spawns as: ' + ATTACKS[t.type].name); });
}
function nextQuestion() {
  const avail = INTEL.pool.filter((c) => !INTEL.used.has(c.id || c.question));
  const c = avail[0] || rnd(INTEL.pool); if (!c) return null; INTEL.used.add(c.id || c.question); return c;
}

// ---------------- state ----------------
const G = {
  phase: 'title', roundIdx: 0, paused: true, t: 0, nid: 1,
  credits: 0, hearts: 3, ir: [], defs: [], atks: [], shots: [], chips: [],
  selected: null, cool: {}, waveIdx: -1, queue: [], spawnT: 0, prep: 0, waveHeadline: null, lastLane: -1, passiveT: 0,
  timeLeft: 0, breaches: 0, aiT: 0, revealHoney: false, trapPenalty: false,
  score: { defend: 0, attack: 0, quiz: 0 }, rounds: [], lessons: [], kills: 0,
  hero: null, foe: null, targeting: null, layered: [], layerShown: new Set(),
};
// ---------------- heroes: the two operatives fight on the board ----------------
const HERO = {
  ws: { name: 'White Squirrel', range: 1.3, dmg: 34, rate: 0.55,
    q: { key: 'Q', icon: '⚔', name: 'Blade Sweep', cd: 16, text: 'Slash every attack in this lane up to 4 tiles ahead (160 damage).' },
    e: { key: 'E', icon: '📣', name: 'Rally the Line', cd: 28, text: 'Repair defenses in this lane by half and double their fire rate for 8 seconds.' } },
  np: { name: 'Nightpaw',
    q: { key: 'Q', icon: '🌫', name: 'Shadow Step', cd: 20, text: 'Your next 3 attacks stay invisible until they are close to the vault.' },
    e: { key: 'E', icon: '⚡', name: 'Signal Jam', cd: 22, text: 'Pick a defense to jam: it stops working for 7 seconds.' } },
};
const QUIPS = {
  ws: { start: ['Not on my line.', 'Honor. Blade. Line.'], sweep: ['Cleared!', 'Lane secure.', 'Not today.'], rally: ['Hold the line!', 'Layers up!'], breach: ['They got through. Adapt!', 'Patch that gap!'], jam: ['Reboot it!', 'Jammed? Isolate and restore.'], kill: ['Every packet answers to me.', 'Denied.'] },
  np: { start: ['Your walls have cracks.', 'I only need one way in.'], jam: ['Static in your wires…', 'Signal jammed.'], shadow: ['Silence is my exploit.', 'Now you see me…'], capture: ['Flag taken.', 'Too slow, Squirrel.'], blocked: ['Hmph. Layers.', 'Next time.'] },
};
let bubbleH = 0;
function say(who, kind) {
  const line = rnd(QUIPS[who][kind] || ['…']); const b = $('bubble'); if (!b) return;
  b.textContent = line; b.className = 'bubble ' + who; b.dataset.who = who; clearTimeout(bubbleH); bubbleH = setTimeout(() => b.classList.add('hidden'), 2200);
}
const side = () => (G.phase === 'attack' ? 'black' : 'white');

// ---------------- audio ----------------
let actx = null;
function sfx(kind) {
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  const P = { place: [[520, 780], 'triangle', 0.06], shoot: [[880], 'square', 0.03], hit: [[220], 'sawtooth', 0.04], kill: [[660, 330], 'square', 0.05], chip: [[990, 1320], 'sine', 0.05], breach: [[160, 90], 'sawtooth', 0.18], good: [[523, 659, 784], 'triangle', 0.08], bad: [[300, 200], 'sawtooth', 0.12], wave: [[392, 523, 659], 'square', 0.1], win: [[523, 659, 784, 1046], 'triangle', 0.12] }[kind];
  if (!P) return; const t0 = actx.currentTime;
  P[0].forEach((f, i) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = P[1]; o.frequency.value = f; g.gain.setValueAtTime(0.04, t0 + i * P[2]); g.gain.exponentialRampToValueAtTime(0.0001, t0 + (i + 1) * P[2] + 0.06); o.connect(g); g.connect(actx.destination); o.start(t0 + i * P[2]); o.stop(t0 + (i + 1) * P[2] + 0.08); });
}

// ---------------- UI helpers ----------------
function toast(msg, cls) { const t = $('toast'); t.textContent = msg; t.className = 'toast ' + (cls || ''); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.add('hidden'), 2600); }
function banner(big, small, cls) { const b = $('banner'); b.className = 'banner ' + (cls || ''); b.innerHTML = ''; el(b, 'b', '', big); if (small) el(b, 'span', '', small); clearTimeout(banner.h); banner.h = setTimeout(() => b.classList.add('hidden'), 2800); }
function modal(build, cls) {
  G.paused = true; const m = $('modal'), c = $('m-card'); m.className = 'modal ' + (cls || ''); c.innerHTML = ''; build(c); m.classList.remove('hidden'); c.scrollTop = 0;
}
function closeModal() { $('modal').classList.add('hidden'); G.paused = false; }
function spyHead(card, who, kicker, title) {
  const h = el(card, 'div', 'spy-head ' + who); const img = el(h, 'img'); img.src = who === 'ws' ? 'ctf/art/ws.png' : 'ctf/art/np.png'; img.alt = who === 'ws' ? 'White Squirrel' : 'Nightpaw';
  const t = el(h, 'div'); el(t, 'div', 'kicker', kicker); el(t, 'h2', '', title);
}
function quiz(card, q, onDone) {
  if (q.briefing) el(card, 'p', 'brief', q.briefing);
  el(card, 'p', 'q', q.question);
  const box = el(card, 'div', 'opts'), fb = el(card, 'div', 'fb hidden'); let first = true, done = false;
  shuffle(q.choices.map((_, i) => i)).forEach((orig, i) => {
    const b = el(box, 'button', 'opt'); b.dataset.k = i + 1; el(b, 'span', 'k', String(i + 1)); el(b, 'span', '', q.choices[orig]);
    b.onclick = () => {
      if (done) return; done = true; const right = orig === q.answer;
      box.querySelectorAll('button').forEach((x, j) => { x.disabled = true; });
      b.classList.add(right ? 'ok' : 'no'); if (!right) [...box.children].forEach((x) => { if (x.lastChild.textContent === q.choices[q.answer]) x.classList.add('ok'); });
      fb.className = 'fb ' + (right ? 'good' : 'bad'); el(fb, 'strong', '', right ? '✔ Correct' : '✖ Not this time');
      if (q.explain) el(fb, 'p', '', q.explain); if (q.tip) el(fb, 'p', 'tip', '🛡 ' + q.tip);
      sfx(right ? 'good' : 'bad'); G.lessons.push({ title: q.title || 'Field question', right, tip: q.tip || q.explain || '' });
      if (right) G.score.quiz += 150; onDone(right, fb); first = false; void first;
    };
  });
}

// ---------------- cards ----------------
function buildCards() {
  const bar = $('cards'); bar.innerHTML = ''; const r = ROUNDS[G.roundIdx];
  const list = side() === 'white'
    ? Object.entries(DEFENSES).filter(([id, d]) => unlocked(id, d, r))
    : Object.entries(ATTACKS).filter(([k]) => k !== 'nightpaw' || r.n === 3);
  list.forEach(([id, d]) => {
    const cost = side() === 'white' ? defCost(id) : atkCost(id);
    const b = el(bar, 'button', 'card'); b.dataset.id = id; b.dataset.cost = cost;
    el(b, 'span', 'ci', d.icon); el(b, 'span', 'cn', d.name); el(b, 'span', 'cc', '₵' + cost); el(b, 'i', 'cool');
    b.title = d.blurb + (d.counter ? ' Countered by: ' + d.counter + '.' : '');
    b.onclick = () => { G.selected = G.selected === id ? null : id; G.targeting = null; closeDefPopup(); refreshCards(); refreshHeroPanel(); showTip(id); sfx('chip'); };
  });
  refreshCards();
}
function refreshCards() {
  document.querySelectorAll('#cards .card').forEach((b) => {
    const id = b.dataset.id, cool = G.cool[id] || 0;
    b.classList.toggle('sel', G.selected === id); b.classList.toggle('poor', G.credits < +b.dataset.cost); b.classList.toggle('cooling', cool > 0);
    const max = side() === 'white' ? (DEFENSES[id] ? DEFENSES[id].cd : 1) : 3; b.querySelector('.cool').style.height = (cool > 0 ? (cool / max) * 100 : 0) + '%';
  });
}
function showTip(id) {
  const d = side() === 'white' ? DEFENSES[id] : ATTACKS[id]; const tip = $('tip'); if (!d || G.selected !== id) { tip.classList.add('hidden'); return; }
  tip.innerHTML = ''; el(tip, 'b', '', d.icon + ' ' + d.name); el(tip, 'p', '', d.blurb);
  if (d.teaches) el(tip, 'p', 'teach', '📘 ' + d.teaches); if (d.counter) el(tip, 'p', 'teach', '🛡 Countered by: ' + d.counter);
  el(tip, 'p', 'muted', side() === 'white' ? 'Tap a tile to place it.' : 'Tap any tile in a lane to send it down that lane.');
  tip.classList.remove('hidden');
}

// ---------------- entities ----------------
function placeDefense(type, lane, col, free) {
  const d = DEFENSES[type]; if (!d) return false;
  if (G.defs.some((x) => x.lane === lane && x.col === col)) return false;
  if (!free) { const c = defCost(type); if (G.credits < c || (G.cool[type] || 0) > 0) return false; G.credits -= c; G.cool[type] = d.cd; }
  const o = { id: G.nid++, type, lane, col, hp: d.hp, max: d.hp, t: Math.random() * (d.rate || 1), armed: false, armT: d.arm || 0, hidden: false, lvl: 1, jam: 0 };
  if (type === 'honey' && G.phase === 'attack' && !G.revealHoney) o.hidden = true;
  G.defs.push(o); if (!o.hidden) S3.addDefense(o.id, type, lane, col); return true;
}
function spawnAttack(type, lane, opts = {}) {
  const a = ATTACKS[type]; if (!a) return;
  const n = a.swarm || 1;
  for (let i = 0; i < n; i++) {
    const L = a.swarm ? Math.max(0, Math.min(GRID.lanes - 1, lane + (i % 2 ? 1 : 0) * (i > 1 ? -1 : 1))) : lane;
    const x = (a.mid ? 4.5 : GRID.cols + 0.3) + i * 0.35;
    const o = { id: G.nid++, type, lane: L, x, hp: a.hp, max: a.hp, hopped: false, hop: null, stealth: !!a.stealth || !!opts.shadow, revealed: false, slow: 0, name: opts.name };
    G.atks.push(o); S3.addAttack(o.id, type, L, x);
  }
}
function dmgMult(defType, atkType) { const tag = ATTACKS[atkType].tag; const m = COUNTERS[defType]; return m && m[tag] !== undefined ? m[tag] : 1; }
function killAttack(a, by) {
  a.dead = true; S3.removeAttack(a.id, true); sfx('kill');
  if (G.phase === 'defend') { G.kills++; G.score.defend += Math.round(ATTACKS[a.type].hp / 10) * 10; }
  if (a.type === 'nightpaw' && G.phase === 'defend') banner('NIGHTPAW REPELLED', 'The black hat retreats into the dark…', 'good');
  void by;
}

// ---------------- phases ----------------
function setHud() {
  const white = side() === 'white';
  document.body.classList.toggle('black', !white);
  $('hud-side').className = 'side ' + (white ? 'white' : 'black');
  $('hud-portrait').src = white ? 'ctf/art/ws.png' : 'ctf/art/np.png';
  $('hud-role').textContent = white ? 'WHITE HAT · DEFEND THE FLAG' : 'BLACK HAT · CAPTURE THE FLAG';
  $('hud-name').textContent = white ? 'WHITE SQUIRREL' : 'NIGHTPAW';
  $('hud-round').textContent = TH().region + ' · ' + ROUNDS[G.roundIdx].title;
  S3.setTheme(white ? 'white' : 'black');
}
function startRound() {
  G.roundIdx = Math.min(G.roundIdx, ROUNDS.length - 1); G.rounds[G.roundIdx] = { defend: 0, attack: 0, held: false, captured: 0 };
  intro('ws', () => trapBefore('defend', () => startDefend()));
}
function intro(who, next) {
  G.phase = 'intro'; S3.clear(); S3.setMode(who === 'ws' ? 'intro-ws' : 'intro-np'); S3.focusStandee(who); S3.setTheme(who === 'ws' ? 'white' : 'black');
  $('hud').classList.add('hidden');
  const r = ROUNDS[G.roundIdx]; const box = $('intro'); box.className = 'intro ' + who; box.innerHTML = '';
  el(box, 'div', 'kicker', TH().op.toUpperCase() + ' · ' + r.title + (who === 'ws' ? ' · DEFEND' : ' · ATTACK'));
  el(box, 'h1', '', who === 'ws' ? 'WHITE SQUIRREL' : 'NIGHTPAW');
  el(box, 'div', 'role', who === 'ws' ? 'WHITE HAT · SWORD OPERATIVE' : 'BLACK HAT · STEALTH OPERATIVE');
  el(box, 'p', 'line', '“' + rnd(SPY_LINES[who]) + '”');
  el(box, 'p', 'goal', who === 'ws' ? 'Hold the Cyber Line. Stop every wave before it reaches the data vault.' : 'Break through White Squirrel\'s defenses and capture the flag 3 times before time runs out.');
  const b = el(box, 'button', 'btn primary', 'CONTINUE ▶'); b.onclick = () => { box.classList.add('hidden'); next(); };
  sfx('wave');
}
function trapBefore(half, next) {
  const q = nextQuestion(); if (!q) { next(); return; }
  S3.setMode('play'); const np = half === 'defend';
  modal((card) => {
    spyHead(card, np ? 'np' : 'ws', np ? 'SPY DUEL · BOOBY TRAP' : 'SPY DUEL · HONEYTOKEN', np ? 'Nightpaw planted a trap in your network' : 'White Squirrel left a honeytoken');
    el(card, 'p', 'muted', np ? 'Defuse it by answering correctly. Get it wrong and the trap springs during your defense.' : 'Answer correctly to spot the hidden honeypots in White Squirrel\'s defense.');
    if (q.title) el(card, 'div', 'qtitle', (q.category ? q.category + ' · ' : '') + q.title);
    quiz(card, q, (right, fb) => {
      if (np) { G.trapPenalty = !right; el(fb, 'p', 'pts', right ? 'Trap defused: +75 credits.' : 'The trap is armed: a supply-chain implant will appear mid-lane and you start 50 credits short.'); }
      else { G.revealHoney = right; el(fb, 'p', 'pts', right ? 'Honeypots revealed: you can see every decoy.' : 'The honeypots stay hidden. Watch for sudden traps.'); }
      const go = el(card, 'button', 'btn primary', np ? 'Start defending ▶' : 'Start the attack ▶'); go.onclick = () => { closeModal(); next(); };
    });
  }, 'trap');
}
function setupHeroes(me, foe) {
  const homeX = (k) => k === 'ws' ? -0.6 : GRID.cols - 0.1;
  G.hero = { key: me, lane: 2, x: homeX(me), cdQ: 4, cdE: 8, t: 0, rally: 0, rallyLane: -1, shadow: 0 };
  G.foe = { key: foe, lane: 2, x: homeX(foe), cdQ: 10, t: 0, act: foe === 'np' ? 16 - G.roundIdx * 2 : 1, rally: 0, rallyLane: -1 };
  G.targeting = null; G.layered = Array(GRID.lanes).fill(false); G.layerShown = new Set();
  ['ws', 'np'].forEach((k) => S3.heroShow(k, true));
  S3.heroMove(me, 2, G.hero.x); S3.heroMove(foe, 2, G.foe.x); S3.heroSelect(me, false); S3.heroSelect(foe, false);
  buildHeroPanel();
}
function buildHeroPanel() {
  const p = $('heroes'); p.innerHTML = ''; const k = G.hero.key, H = HERO[k];
  const port = el(p, 'div', 'hp-port ' + k); const im = el(port, 'img'); im.src = 'ctf/art/' + k + '.png'; im.alt = H.name;
  const info = el(port, 'div'); el(info, 'b', '', H.name.toUpperCase()); el(info, 'span', '', k === 'ws' ? 'Tap an empty tile to move' : 'Moves to the lane you attack');
  ['q', 'e'].forEach((slot) => { const A = H[slot]; const b = el(p, 'button', 'ab'); b.dataset.slot = slot; el(b, 'span', 'ai', A.icon); el(b, 'span', 'an', A.name); el(b, 'span', 'ak', A.key); el(b, 'i', 'cool'); b.title = A.text; b.onclick = () => useAbility(slot); });
}
function refreshHeroPanel() {
  if (!G.hero) return; const H = HERO[G.hero.key];
  document.querySelectorAll('#heroes .ab').forEach((b) => { const slot = b.dataset.slot, cd = slot === 'q' ? G.hero.cdQ : G.hero.cdE; b.classList.toggle('ready', cd <= 0); b.classList.toggle('aim', G.targeting === slot); b.querySelector('.cool').style.height = (cd > 0 ? (cd / H[slot].cd) * 100 : 0) + '%'; });
}
function moveHero(h, lane, x) { h.lane = lane; h.x = x; S3.heroMove(h.key, lane, x); }
function heroDamage(a, dmg) { a.hp -= dmg * (a.type === 'nightpaw' ? 0.5 : 1); S3.updateAttack(a.id, a.lane, a.x, a.hp / a.max, { hit: true }); if (a.hp <= 0) killAttack(a); }
function bladeSweep(h) {
  const x0 = h.x - 0.5, x1 = h.x + 4; S3.heroSweep('ws', h.lane, x0, x1); sfx('hit');
  let n = 0; G.atks.forEach((a) => { if (!a.dead && a.lane === h.lane && a.x >= x0 && a.x <= x1 && !(a.stealth && !a.revealed)) { heroDamage(a, 160); n++; } }); return n;
}
function rallyLine(h) {
  S3.rally(h.lane); h.rally = 8; h.rallyLane = h.lane;
  G.defs.forEach((d) => { if (d.lane === h.lane && !d.dead) { d.hp = Math.min(d.max, d.hp + d.max * 0.5); S3.updateDefense(d.id, d.hp / d.max); } });
}
function jamDefense(d, secs) { d.jam = secs; S3.jam(d.id, true); }
function useAbility(slot) {
  if (!G.hero || G.paused || (G.phase !== 'defend' && G.phase !== 'attack')) return;
  const h = G.hero, A = HERO[h.key][slot], cdKey = slot === 'q' ? 'cdQ' : 'cdE';
  if (h[cdKey] > 0) { toast(A.name + ' recharging (' + Math.ceil(h[cdKey]) + 's).', 'warn'); return; }
  if (h.key === 'ws') {
    if (slot === 'q') { const n = bladeSweep(h); say('ws', 'sweep'); if (!n) toast('Blade Sweep hit nothing. Move White Squirrel to a busy lane first.', 'info'); }
    else { rallyLine(h); say('ws', 'rally'); toast('Rally: lane ' + (h.lane + 1) + ' repaired, firing twice as fast for 8 s.', 'good'); }
    h[cdKey] = A.cd; sfx('wave');
  } else {
    if (slot === 'q') { h.shadow = 3; h[cdKey] = A.cd; S3.smoke(h.lane, h.x); say('np', 'shadow'); toast('Shadow Step: your next 3 attacks are invisible until they get close.', 'good'); sfx('wave'); }
    else { G.targeting = G.targeting === 'e' ? null : 'e'; G.selected = null; refreshCards(); toast(G.targeting ? 'Signal Jam: tap a defense to jam it.' : 'Signal Jam cancelled.', 'info'); }
  }
  refreshHeroPanel();
}
function updateHeroes(dt) {
  const h = G.hero, f = G.foe; if (!h) return;
  [h, f].forEach((u) => { u.cdQ = Math.max(0, u.cdQ - dt); if (u.cdE !== undefined) u.cdE = Math.max(0, u.cdE - dt); if (u.rally > 0) u.rally -= dt; });
  // White Squirrel's sword: whoever controls her
  const ws = h.key === 'ws' ? h : f; ws.t -= dt;
  if (ws.t <= 0) {
    const tgt = G.atks.filter((a) => !a.dead && a.lane === ws.lane && a.x >= ws.x - 0.5 && a.x <= ws.x + HERO.ws.range && !(a.stealth && !a.revealed)).sort((p, q) => p.x - q.x)[0];
    if (tgt) { ws.t = HERO.ws.rate; S3.heroSlash('ws', tgt.lane, tgt.x); heroDamage(tgt, HERO.ws.dmg * (1 + G.roundIdx * 0.15)); } else ws.t = 0.15;
  }
  if (f.key === 'ws') { // AI White Squirrel defends against you (attack phase)
    f.act -= dt;
    if (f.act <= 0) {
      f.act = 0.9 - G.roundIdx * 0.15;
      const threat = G.atks.filter((a) => !a.dead && !(a.stealth && !a.revealed)).sort((p, q) => p.x - q.x)[0];
      if (threat) { const tx = Math.max(-0.6, Math.min(3, threat.x - 0.8)); if (threat.lane !== f.lane || Math.abs(tx - f.x) > 0.6) moveHero(f, threat.lane, tx); }
      else if (f.lane !== 2 || f.x > 0) moveHero(f, 2, -0.6);
      const inLane = G.atks.filter((a) => !a.dead && a.lane === f.lane && a.x >= f.x - 0.5 && a.x <= f.x + 4 && !(a.stealth && !a.revealed)).length;
      if (f.cdQ <= 0 && inLane >= 2) { bladeSweep(f); f.cdQ = 18 - G.roundIdx * 2; say('ws', 'sweep'); }
    }
  } else { // AI Nightpaw harasses your defense (defend phase)
    f.act -= dt;
    if (f.act <= 0 && G.waveIdx >= 0) {
      f.act = 22 - G.roundIdx * 4 + Math.random() * 4;
      const cand = G.defs.filter((d) => !d.dead && !d.jam && ['shooter', 'aoe', 'gen'].includes(DEFENSES[d.type].kind)).sort((p, q) => (DEFENSES[q.type].cost * q.lvl) - (DEFENSES[p.type].cost * p.lvl));
      const d = cand[0];
      if (d) { moveHero(f, d.lane, GRID.cols - 0.1); jamDefense(d, 6 + G.roundIdx); say('np', 'jam'); banner('SIGNAL JAMMED', 'Nightpaw jammed your ' + DEFENSES[d.type].name + '. Tap it to reboot.', 'bad'); }
    }
  }
}
function updateLayers() {
  for (let l = 0; l < GRID.lanes; l++) {
    const ds = G.defs.filter((d) => d.lane === l && !d.dead), kinds = new Set(ds.map((d) => DEFENSES[d.type].kind)), types = new Set(ds.map((d) => d.type));
    const on = types.size >= 3 && kinds.has('blocker') && (kinds.has('shooter') || kinds.has('aoe'));
    if (on !== G.layered[l]) { G.layered[l] = on; S3.layered(l, on); if (on && G.phase === 'defend' && !G.layerShown.has(l)) { G.layerShown.add(l); toast('🛡 Defense in depth: lane ' + (l + 1) + ' is layered, +25% damage.', 'good'); } }
  }
}
// upgrade / sell popup for a placed defense
const upCost = (d) => r5(defCost(d.type) * (d.lvl === 1 ? 0.6 : 0.9));
function openDefPopup(d) {
  const p = $('defpop'), D = DEFENSES[d.type], pos = S3.screenOf(d.lane, d.col, 1.6); p.innerHTML = '';
  el(p, 'b', '', D.icon + ' ' + D.name + ' · Lv ' + d.lvl);
  if (d.lvl < 3) { const c = upCost(d), u = el(p, 'button', 'btn primary', '⬆ Upgrade ₵' + c); u.disabled = G.credits < c; u.onclick = (e) => { e.stopPropagation(); upgradeDefense(d); closeDefPopup(); }; }
  else el(p, 'span', 'muted', 'Max level');
  const refund = r5(defCost(d.type) * 0.5 + (d.lvl - 1) * defCost(d.type) * 0.3);
  const sb = el(p, 'button', 'btn', '♻ Sell +₵' + refund); sb.onclick = (e) => { e.stopPropagation(); d.dead = true; S3.removeDefense(d.id, false); G.credits += refund; sfx('chip'); closeDefPopup(); };
  el(p, 'small', 'muted', d.lvl < 3 ? (D.kind === 'gen' ? 'Upgrade: +10 credits per chip, tougher.' : 'Upgrade: +50% toughness, +40% damage.') : '');
  p.style.left = Math.max(8, Math.min(innerWidth - 220, pos.x - 105)) + 'px'; p.style.top = Math.max(60, pos.y - 140) + 'px'; p.classList.remove('hidden'); G.popup = d.id;
}
function closeDefPopup() { $('defpop').classList.add('hidden'); G.popup = null; }
function upgradeDefense(d) {
  const c = upCost(d); if (G.credits < c || d.lvl >= 3) return; G.credits -= c; d.lvl++; d.max = Math.round(d.max * 1.5); d.hp = d.max; S3.defLevel(d.id, d.lvl); S3.updateDefense(d.id, 1); sfx('place');
  toast(DEFENSES[d.type].name + ' upgraded to level ' + d.lvl + '.', 'good');
}
function resetBoard() { closeDefPopup(); G.hero = null; G.foe = null; S3.clear(); G.defs = []; G.atks = []; G.shots = []; G.chips = []; G.cool = {}; G.selected = null; G.ir = Array(GRID.lanes).fill(true); }
function startDefend() {
  resetBoard(); const r = ROUNDS[G.roundIdx];
  G.phase = 'defend'; G.paused = false; G.credits = r.start + (G.trapPenalty ? -50 : 75); G.hearts = 3; G.waveIdx = -1; G.queue = []; G.prep = 18; G.passiveT = 0;
  S3.setMode('play'); setHud(); buildCards(); $('hud').classList.remove('hidden'); $('h-flags').parentElement.querySelector('span').textContent = 'VAULT';
  setupHeroes('ws', 'np'); setTimeout(() => say('ws', 'start'), 900);
  banner('DEFEND THE FLAG', TH().region + ' · ' + TH().event + '. First wave in 18 seconds.');
  setTimeout(() => toast('🗺 Theater strategy: ' + TH().defend, 'info'), 1200);
  if (G.roundIdx === 0) setTimeout(() => toast('Tip: start with SOC Analysts on the left for credits, then Patch Cannons.', 'info'), 5200);
}
function nextWave() {
  const r = ROUNDS[G.roundIdx]; G.waveIdx++;
  if (G.waveIdx >= r.waves.length) { endDefend(true); return; }
  const raw = r.waves[G.waveIdx].slice(); G.waveHeadline = null;
  const wi = raw.indexOf('WEEKLY');
  if (wi >= 0) {
    const th = INTEL.threats[(G.roundIdx) % Math.max(1, INTEL.threats.length)];
    if (th) { G.waveHeadline = th; raw.splice(wi, 1, th.type, th.type); } else raw.splice(wi, 1, 'ransom');
  }
  const mix = TH().mix || [], lastW = G.waveIdx === r.waves.length - 1;
  if (mix.length) { if (lastW) raw.push(...mix); else raw.splice(1 + Math.floor(Math.random() * (raw.length - 1)), 0, mix[G.waveIdx % mix.length]); }
  G.queue = raw; G.spawnT = 1.5;
  if (G.trapPenalty && G.waveIdx === 0) { G.queue.splice(1, 0, 'supply'); G.trapPenalty = false; }
  const last = G.waveIdx === r.waves.length - 1;
  if (G.waveHeadline) banner('THIS WEEK: ' + G.waveHeadline.ch.title, ATTACKS[G.waveHeadline.type].icon + ' ' + (G.waveHeadline.ch.category || '') + ' · spawns as ' + ATTACKS[G.waveHeadline.type].name, 'weekly');
  else banner(last ? 'FINAL WAVE' : 'WAVE ' + (G.waveIdx + 1), 'Incoming from the threat portal');
  sfx('wave');
}
function endDefend(held) {
  G.phase = 'between'; G.paused = true; const rr = G.rounds[G.roundIdx];
  const bonus = held ? G.hearts * 200 + 300 : 0; G.score.defend += bonus; rr.held = held; rr.defend = bonus;
  sfx(held ? 'win' : 'bad');
  modal((card) => {
    spyHead(card, held ? 'ws' : 'np', 'DEFENSE REPORT', held ? 'The Cyber Line holds' : 'The vault was breached');
    el(card, 'p', '', held ? 'Every wave stopped. Vault integrity: ' + G.hearts + ' / 3. Bonus +' + bonus + '.' : 'Nightpaw got through three times. Look at which attacks reached the vault and which defenses counter them.');
    if (G.waveHeadline) { const d = el(card, 'div', 'debrief'); el(d, 'b', '', '📰 This week: ' + G.waveHeadline.ch.title); el(d, 'p', '', G.waveHeadline.ch.briefing || ''); if (G.waveHeadline.ch.tip) el(d, 'p', 'tip', '🛡 ' + G.waveHeadline.ch.tip); }
    el(card, 'p', 'muted', 'Now switch sides. Think like the black hat: where would you break in?');
    const b = el(card, 'button', 'btn primary', 'Play as Nightpaw ▶'); b.onclick = () => { closeModal(); intro('np', () => trapBefore('attack', () => startAttack())); };
  });
}
function startAttack() {
  resetBoard(); const r = ROUNDS[G.roundIdx];
  G.phase = 'attack'; G.paused = false; G.credits = r.attackBudget; G.timeLeft = r.attackTime; G.breaches = 0; G.passiveT = 0; G.aiT = 8;
  S3.setMode('play'); setHud(); buildCards(); $('hud').classList.remove('hidden'); $('h-flags').parentElement.querySelector('span').textContent = 'FLAGS';
  setupHeroes('np', 'ws'); setTimeout(() => say('np', 'start'), 900);
  aiBuild(r.ai);
  banner('CAPTURE THE FLAG', 'Send attacks down weak lanes. Read the defenses: each one counters something.', 'black');
  setTimeout(() => toast('🗺 Theater strategy: ' + TH().attack, 'info'), 1200);
}
function aiBuild(list) {
  const colFor = { soc: [0], patch: [1, 2], train: [1, 2], edr: [2, 3], seg: [3], backup: [4], fw: [5, 6], mfa: [6, 5], honey: [7, 6, 4] };
  const laneCount = Array(GRID.lanes).fill(0);
  shuffle(list).forEach((type) => {
    const lanes = [...Array(GRID.lanes).keys()].sort((a, b) => laneCount[a] - laneCount[b] || Math.random() - 0.5);
    for (const l of lanes) { const col = (colFor[type] || [3]).find((c) => !G.defs.some((d) => d.lane === l && d.col === c)); if (col !== undefined) { placeDefense(type, l, col, true); laneCount[l]++; break; } }
  });
}
function endAttack() {
  G.phase = 'between'; G.paused = true; const rr = G.rounds[G.roundIdx];
  const won = G.breaches >= 3; const pts = G.breaches * 300 + (won ? 400 : 0); G.score.attack += pts; rr.attack = pts; rr.captured = G.breaches;
  sfx(won ? 'win' : 'bad');
  modal((card) => {
    spyHead(card, won ? 'np' : 'ws', 'ATTACK REPORT', won ? 'Flag captured' : 'White Squirrel held the line');
    el(card, 'p', '', 'Flags captured: ' + G.breaches + ' / 3. ' + (won ? 'Bonus +400.' : '') + ' Score +' + pts + '.');
    el(card, 'p', 'teach', won ? '📘 Attackers only need one gap. Defenders need layers: the lanes you broke through were missing a counter.' : '📘 Layered defenses with the right counters (MFA vs passwords, EDR vs zero-days, backups vs ransomware) are very hard to beat.');
    const last = G.roundIdx >= ROUNDS.length - 1;
    const b = el(card, 'button', 'btn primary', last ? 'See final debrief ▶' : 'Next round ▶');
    b.onclick = () => { closeModal(); if (last) results(); else { G.roundIdx++; startRound(); } };
  });
}
function results() {
  G.phase = 'results'; G.paused = true; $('hud').classList.add('hidden'); S3.setMode('title'); S3.clear();
  const total = G.score.defend + G.score.attack + G.score.quiz; const best = Math.max(+(store.get('ctf.best') || 0), total); store.set('ctf.best', String(best));
  const rank = total > 9000 ? 'CYBER LINE LEGEND' : total > 6500 ? 'ELITE OPERATIVE' : total > 4000 ? 'FIELD AGENT' : 'RECRUIT';
  const R = $('results'); R.classList.remove('hidden');
  $('r-total').textContent = total.toLocaleString(); $('r-rank').textContent = rank; $('r-best').textContent = 'Best ' + best.toLocaleString();
  const tb = $('r-rounds'); tb.innerHTML = '';
  G.rounds.forEach((r, i) => { const tr = el(tb, 'tr'); el(tr, 'td', '', ROUNDS[i].title); el(tr, 'td', '', r.held ? '🛡 Held' : '💥 Breached'); el(tr, 'td', '', '🚩 ' + r.captured + ' / 3'); el(tr, 'td', '', String(r.defend + r.attack)); });
  const ls = $('r-lessons'); ls.innerHTML = '';
  { const li = el(ls, 'li', 'ok'); el(li, 'b', '', '🗺 ' + TH().region + ' · ' + TH().event + ' (' + TH().year + ')'); el(li, 'span', '', TH().lesson); }
  const cleared = new Set((store.get('ctf.cleared') || '').split(',').filter(Boolean)); cleared.add(TH().id); store.set('ctf.cleared', [...cleared].join(','));
  $('r-rank').textContent = rank + ' · ' + TH().region.toUpperCase();
  G.lessons.forEach((l) => { const li = el(ls, 'li', l.right ? 'ok' : 'no'); el(li, 'b', '', (l.right ? '✔ ' : '✖ ') + l.title); el(li, 'span', '', l.tip); });
  sfx('win');
}

// ---------------- simulation ----------------
function frontBlocker(a) {
  // defense directly in front of an attack in its lane
  let best = null;
  for (const d of G.defs) { if (d.dead || d.lane !== a.lane) continue; const dx = a.x - d.col; if (dx > -0.1 && dx < 0.55) { if (!best || d.col > best.col) best = d; } }
  return best;
}
function update(dt) {
  G.t += dt;
  Object.keys(G.cool).forEach((k) => { G.cool[k] = Math.max(0, G.cool[k] - dt); });
  // passive income
  G.passiveT += dt; const inc = G.phase === 'attack' ? 4 : 9;
  if (G.passiveT >= inc) { G.passiveT = 0; G.credits += 25; }
  if (G.phase === 'defend') {
    if (G.prep > 0) { G.prep -= dt; if (G.prep <= 0) nextWave(); }
    else if (G.queue.length) { G.spawnT -= dt; if (G.spawnT <= 0) { let lane; do lane = Math.floor(Math.random() * GRID.lanes); while (lane === G.lastLane && Math.random() < 0.7); G.lastLane = lane; spawnAttack(G.queue.shift(), lane); G.spawnT = Math.max(2.2, 4.6 - G.roundIdx * 0.6 - G.waveIdx * 0.4) + Math.random(); } }
    else if (!G.atks.length && G.waveIdx >= 0 && G.prep <= 0) { G.prep = 7; if (G.waveIdx + 1 < ROUNDS[G.roundIdx].waves.length) toast('Wave cleared. Next wave in 7 seconds.', 'good'); }
  }
  if (G.phase === 'attack') {
    G.timeLeft -= dt; if (G.timeLeft <= 0 && !G.atks.length) { endAttack(); return; } if (G.timeLeft <= -15) { endAttack(); return; }
    // AI white hat adapts: reinforce the lane under most pressure
    G.aiT -= dt;
    if (G.aiT <= 0) { G.aiT = 11 - G.roundIdx * 1.5; const press = Array(GRID.lanes).fill(0); G.atks.forEach((a) => press[a.lane] += a.hp); const l = press.indexOf(Math.max(...press)); if (press[l] > 0) { const pick = rnd(G.roundIdx > 0 ? ['patch', 'fw', 'edr', 'train'] : ['patch', 'fw', 'train']); const col = [1, 2, 3, 5].find((c) => !G.defs.some((d) => d.lane === l && d.col === c)); if (col !== undefined) { placeDefense(pick, l, col, true); toast('White Squirrel reinforced lane ' + (l + 1) + ' with ' + DEFENSES[pick].name, 'info'); } } }
  }
  updateHeroes(dt); updateLayers();
  // defenses act
  for (const d of G.defs) {
    if (d.dead) continue; const D = DEFENSES[d.type];
    if (d.jam > 0) { d.jam -= dt; if (d.jam <= 0) { d.jam = 0; S3.jam(d.id, false); } continue; }
    const rallied = [G.hero, G.foe].some((u) => u && u.rally > 0 && u.rallyLane === d.lane);
    d.t -= dt * (rallied ? 2 : 1);
    const pow = (1 + 0.4 * (d.lvl - 1)) * (G.layered[d.lane] ? 1.25 : 1);
    if (D.kind === 'gen' && d.t <= 0) { d.t = D.rate; if (G.phase === 'defend') { const ch = { id: G.nid++, lane: d.lane, col: d.col, life: 8, amt: D.amount + (d.lvl - 1) * 10 }; G.chips.push(ch); S3.chip(ch.id, d.lane, d.col); } }
    if (D.kind === 'shooter' && d.t <= 0) {
      const target = G.atks.some((a) => !a.dead && a.lane === d.lane && a.x >= d.col - 0.2 && a.x < GRID.cols + 0.2 && !(a.stealth && !a.revealed));
      if (target) { d.t = D.rate; const s = { id: G.nid++, from: d.type, lane: d.lane, x: d.col + 0.3, dmg: D.dmg * pow }; G.shots.push(s); S3.addShot(s.id, d.type, d.lane, s.x); S3.updateDefense(d.id, d.hp / d.max, { fired: true }); if (G.phase === 'defend') sfx('shoot'); }
      else d.t = 0.2;
    }
    if (D.kind === 'aoe' && d.t <= 0) {
      const near = G.atks.filter((a) => !a.dead && Math.hypot(a.x - d.col, a.lane - d.lane) <= D.radius);
      if (near.length) { d.t = D.rate; S3.pulse(d.lane, d.col, D.radius); near.forEach((a) => { a.hp -= D.dmg * pow * dmgMult(d.type, a.type); S3.updateAttack(a.id, a.lane, a.x, a.hp / a.max, { hit: true }); if (a.hp <= 0) killAttack(a, d); }); } else d.t = 0.3;
    }
    if (D.kind === 'trap') { if (!d.armed) { d.armT -= dt; if (d.armT <= 0) { d.armed = true; S3.updateDefense(d.id, 1, { armed: true }); } } }
  }
  // shots
  for (const s of G.shots) {
    if (s.dead) continue; s.x += dt * 6;
    const hit = G.atks.filter((a) => !a.dead && a.lane === s.lane && Math.abs(a.x - s.x) < 0.25 && !(a.stealth && !a.revealed)).sort((p, q2) => p.x - q2.x)[0];
    if (hit) {
      const m = dmgMult(s.from, hit.type);
      if (m === 0) { if (!hit.immuneShown) { hit.immuneShown = true; toast('Zero-day: no patch exists yet. Use EDR!', 'warn'); } }
      else { s.dead = true; hit.hp -= s.dmg * m; S3.removeShot(s.id, true); S3.updateAttack(hit.id, hit.lane, hit.x, hit.hp / hit.max, { hit: true }); if (hit.hp <= 0) killAttack(hit, s); continue; }
    }
    if (s.x > GRID.cols + 0.5) { s.dead = true; S3.removeShot(s.id, false); continue; }
    S3.updateShot(s.id, s.x);
  }
  // attacks act
  for (const a of G.atks) {
    if (a.dead) continue; const A = ATTACKS[a.type];
    if (a.stealth && !a.revealed && a.x < (a.type === 'nightpaw' ? 4 : 2.5)) { a.revealed = true; if (G.phase === 'defend') toast('Nightpaw de-cloaked!', 'warn'); }
    if (a.hop) { a.hop.t += dt / 0.8; a.x -= dt * 1.4; if (a.hop.t >= 1) a.hop = null; S3.updateAttack(a.id, a.lane, a.x, a.hp / a.max, { hop: a.hop ? a.hop.t : undefined }); continue; }
    const blk = frontBlocker(a);
    if (blk) {
      const B = DEFENSES[blk.type];
      if (blk.type === 'honey' && blk.armed) {
        if (a.type === 'nightpaw') { a.revealed = true; a.stealth = false; toast('Honeypot revealed Nightpaw!', 'good'); }
        else killAttack(a, blk);
        S3.trap(blk.lane, blk.col); if (blk.hidden) toast('A hidden honeypot sprang!', 'warn'); blk.dead = true; S3.removeDefense(blk.id, false); continue;
      }
      if (a.type === 'cred' && blk.type === 'mfa') { killAttack(a, blk); toast('MFA stopped a credential attack cold.', 'good'); continue; }
      if (a.type === 'zday' && !a.hopped && B.kind === 'blocker') { a.hopped = true; a.hop = { t: 0 }; continue; }
      if (blk.type === 'backup' && a.type === 'ransom') { a.hp -= 40 * dt * 3; S3.updateAttack(a.id, a.lane, a.x, a.hp / a.max, { hit: Math.random() < 0.1 }); if (a.hp <= 0) killAttack(a, blk); continue; }
      blk.hp -= A.dps * dt; S3.updateDefense(blk.id, blk.hp / blk.max);
      if (blk.hp <= 0) { blk.dead = true; S3.removeDefense(blk.id, true); sfx('hit'); }
    } else a.x -= A.speed * dt;
    if (a.x < -0.55) {
      if (G.ir[a.lane]) { G.ir[a.lane] = false; S3.sweep(a.lane); G.atks.forEach((o) => { if (!o.dead && o.lane === a.lane && o.x < GRID.cols) killAttack(o); }); toast('Incident response swept lane ' + (a.lane + 1) + ' (one use per lane).', G.phase === 'defend' ? 'info' : 'warn'); continue; }
      a.dead = true; S3.removeAttack(a.id, false); S3.breach(); sfx('breach');
      if (G.phase === 'defend') { say('ws', 'breach'); G.hearts--; banner('VAULT BREACHED', ATTACKS[a.type].name + ' reached the data. ' + G.hearts + ' / 3 integrity left', 'bad'); if (G.hearts <= 0) { endDefend(false); return; } }
      else { say('np', 'capture'); G.breaches++; G.score.attack += 0; banner('🚩 FLAG CAPTURED', G.breaches + ' / 3 · ' + ATTACKS[a.type].name + ' got through', 'black'); if (G.breaches >= 3) { endAttack(); return; } }
      continue;
    }
    S3.updateAttack(a.id, a.lane, a.x, a.hp / a.max, { stealth: a.stealth ? !a.revealed : undefined });
  }
  // chips
  for (const c of G.chips) { if (c.dead) continue; c.life -= dt; if (c.life <= 0) { c.dead = true; G.credits += 15; S3.removeChip(c.id); } }
  // prune
  G.defs = G.defs.filter((d) => !d.dead); G.atks = G.atks.filter((a) => !a.dead); G.shots = G.shots.filter((s) => !s.dead); G.chips = G.chips.filter((c) => !c.dead);
  if (G.phase === 'defend' && G.waveIdx >= ROUNDS[G.roundIdx].waves.length - 1 && !G.queue.length && !G.atks.length && G.prep > 0 && G.prep <= 6.9) { G.prep = 0; endDefend(true); }
}
function hud() {
  $('h-credits').textContent = '₵' + Math.floor(G.credits);
  if (G.phase === 'defend') {
    $('h-flags').textContent = '◆'.repeat(Math.max(0, G.hearts)) + '◇'.repeat(Math.max(0, 3 - G.hearts));
    const r = ROUNDS[G.roundIdx]; $('h-wave').textContent = G.prep > 0 && G.waveIdx < 0 ? 'First wave in ' + Math.ceil(G.prep) + 's' : 'Wave ' + Math.max(1, G.waveIdx + 1) + ' / ' + r.waves.length;
    $('h-prog').style.width = (100 * Math.max(0, G.waveIdx + (G.queue.length ? 0 : 1)) / r.waves.length) + '%';
  } else if (G.phase === 'attack') {
    $('h-flags').textContent = '🚩'.repeat(G.breaches) + '⚐'.repeat(Math.max(0, 3 - G.breaches));
    $('h-wave').textContent = 'Time ' + Math.max(0, Math.ceil(G.timeLeft)) + 's'; $('h-prog').style.width = (100 * Math.max(0, G.timeLeft) / ROUNDS[G.roundIdx].attackTime) + '%';
  }
  $('h-score').textContent = (G.score.defend + G.score.attack + G.score.quiz).toLocaleString();
  $('h-ir').textContent = G.ir.map((x) => (x ? '●' : '○')).join(' ');
  refreshCards(); refreshHeroPanel();
}

// ---------------- input ----------------
const view = $('view');
function onPointer(e, click) {
  if (G.paused || (G.phase !== 'defend' && G.phase !== 'attack')) { S3.hover(null); return; }
  const cell = S3.tileAt(e.clientX, e.clientY);
  if (!click) { const ok = cell && G.selected && (side() === 'black' || !G.defs.some((d) => d.lane === cell.lane && d.col === cell.col)); S3.hover(G.selected ? cell : null, ok); return; }
  if (G.phase === 'defend') { const cid = S3.chipAt(e.clientX, e.clientY, G.chips); if (cid) { const c = G.chips.find((x) => x.id === cid); c.dead = true; G.credits += c.amt || DEFENSES.soc.amount; S3.removeChip(cid); sfx('chip'); return; } }
  if (G.popup) { closeDefPopup(); if (!cell) return; }
  if (!cell) return;
  const here = G.defs.find((x) => !x.dead && x.lane === cell.lane && x.col === cell.col && !x.hidden);
  if (G.targeting === 'e' && G.phase === 'attack') { // Nightpaw's Signal Jam
    if (!here) { toast('Tap a defense to jam it.', 'warn'); return; }
    jamDefense(here, 7); G.hero.cdE = HERO.np.e.cd; G.targeting = null; moveHero(G.hero, cell.lane, GRID.cols - 0.1); say('np', 'jam'); sfx('hit'); refreshHeroPanel(); return;
  }
  if (!G.selected) {
    if (G.phase === 'defend') {
      if (here && here.jam > 0) { here.jam = 0; S3.jam(here.id, false); sfx('chip'); say('ws', 'jam'); toast('Rebooted. Real teams isolate a jammed system, restore it from a known-good state, then watch it.', 'good'); return; }
      if (here) { openDefPopup(here); return; }
      moveHero(G.hero, cell.lane, cell.col); sfx('chip'); return;
    }
    toast('Pick an attack card first, or use Nightpaw\'s abilities (Q / E).', 'info'); return;
  }
  if (side() === 'white') {
    const d = DEFENSES[G.selected];
    if (G.defs.some((x) => x.lane === cell.lane && x.col === cell.col)) { toast('That tile is taken.', 'warn'); return; }
    if ((G.cool[G.selected] || 0) > 0) { toast(d.name + ' is still recharging.', 'warn'); return; }
    if (G.credits < defCost(G.selected)) { toast('Not enough credits. SOC Analysts earn more.', 'warn'); return; }
    placeDefense(G.selected, cell.lane, cell.col); sfx('place'); G.selected = null; $('tip').classList.add('hidden');
  } else {
    const cost = atkCost(G.selected);
    if ((G.cool[G.selected] || 0) > 0) { toast('Recharging…', 'warn'); return; }
    if (G.credits < cost) { toast('Not enough exploit credits.', 'warn'); return; }
    if (G.timeLeft <= 0) { toast('Time is up.', 'warn'); return; }
    G.credits -= cost; G.cool[G.selected] = G.selected === 'nightpaw' ? 999 : 3;
    const shadow = G.hero && G.hero.shadow > 0; if (shadow) G.hero.shadow--;
    spawnAttack(G.selected, cell.lane, { shadow }); sfx('place'); if (G.hero) moveHero(G.hero, cell.lane, GRID.cols - 0.1); if (shadow) S3.smoke(cell.lane, GRID.cols);
    S3.laneGlow(cell.lane, true, 0xff3a5a); setTimeout(() => S3.laneGlow(cell.lane, false), 400);
  }
}
view.addEventListener('pointermove', (e) => onPointer(e, false));
view.addEventListener('pointerdown', (e) => onPointer(e, true));
addEventListener('keydown', (e) => {
  if (!$('modal').classList.contains('hidden')) { if (/^Digit[1-4]$/.test(e.code)) { const b = document.querySelector('#modal .opt[data-k="' + e.code.slice(5) + '"]'); if (b && !b.disabled) b.click(); } return; }
  if (e.code === 'Escape') { G.selected = null; G.targeting = null; closeDefPopup(); $('tip').classList.add('hidden'); refreshCards(); refreshHeroPanel(); }
  if (e.code === 'KeyQ') useAbility('q'); if (e.code === 'KeyE') useAbility('e');
  if (e.code === 'KeyP') togglePause();
  if (/^Digit[1-9]$/.test(e.code) && (G.phase === 'defend' || G.phase === 'attack')) { const b = document.querySelectorAll('#cards .card')[+e.code.slice(5) - 1]; if (b) b.click(); }
});
function togglePause() {
  if (G.phase !== 'defend' && G.phase !== 'attack') return;
  if (!$('modal').classList.contains('hidden')) return;
  modal((card) => { el(card, 'h2', '', 'Paused'); el(card, 'p', 'muted', ROUNDS[G.roundIdx].title + ' · ' + (side() === 'white' ? 'Defending as White Squirrel' : 'Attacking as Nightpaw'));
    const r = el(card, 'div', 'row'); const b1 = el(r, 'button', 'btn primary', 'Resume'); b1.onclick = closeModal; const b2 = el(r, 'button', 'btn', 'Quit to title'); b2.onclick = () => { closeModal(); toTitle(); }; });
}
$('b-pause').onclick = togglePause;

// ---------------- world map: theaters + coming-soon missions ----------------
const LAND = [ // rough, stylized continent outlines on the 1000x500 map
  'M60,80 L150,58 L240,55 L330,68 L352,112 L318,150 L292,178 L272,222 L238,246 L214,292 L186,262 L150,224 L118,196 L84,150 Z',
  'M360,40 L432,34 L424,80 L384,92 Z',
  'M262,292 L330,298 L362,338 L340,402 L304,470 L284,444 L272,372 Z',
  'M462,92 L520,78 L600,84 L606,124 L566,158 L512,170 L470,150 Z', 'M452,108 L470,100 L474,130 L458,136 Z',
  'M466,190 L560,178 L612,226 L604,300 L562,382 L522,392 L500,312 L458,252 Z',
  'M580,176 L662,168 L668,232 L626,246 L590,224 Z',
  'M600,70 L800,56 L912,88 L890,150 L826,200 L768,236 L712,262 L674,230 L640,170 L612,130 Z',
  'M800,328 L882,318 L912,368 L862,402 L810,386 Z', 'M880,190 L900,186 L906,214 L888,220 Z' ];
function showMap() {
  const M = $('map'); M.classList.remove('hidden'); S3.setMode('title');
  const cleared = new Set((store.get('ctf.cleared') || '').split(',').filter(Boolean));
  const svgNS = 'http://www.w3.org/2000/svg', svg = $('m-svg'); svg.innerHTML = '';
  const mk = (tag, attrs, parent = svg) => { const n = document.createElementNS(svgNS, tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); parent.appendChild(n); return n; };
  const defs = mk('defs', {}); const pat = mk('pattern', { id: 'dots', width: 8, height: 8, patternUnits: 'userSpaceOnUse' }, defs); mk('circle', { cx: 4, cy: 4, r: 1.4, fill: '#ff8a4a' }, pat);
  for (let x = 0; x <= 1000; x += 50) mk('line', { x1: x, y1: 0, x2: x, y2: 500, class: 'grid' });
  for (let y = 0; y <= 500; y += 50) mk('line', { x1: 0, y1: y, x2: 1000, y2: y, class: 'grid' });
  LAND.forEach((d) => { mk('path', { d, class: 'land' }); mk('path', { d, class: 'land-dots', fill: 'url(#dots)' }); });
  // attack arcs between theaters, like a live threat map
  const arcs = mk('g', { class: 'arcs' });
  THEATERS.forEach((a, i) => { const b = THEATERS[(i + 2) % THEATERS.length]; const mx = (a.x + b.x) / 2, my = Math.min(a.y, b.y) - 60 - (i % 3) * 18;
    mk('path', { d: `M${a.x},${a.y} Q${mx},${my} ${b.x},${b.y}`, class: 'arc', style: `animation-delay:${i * 0.7}s` }, arcs); });
  const pins = mk('g', {});
  THEATERS.forEach((t) => {
    const g = mk('g', { class: 'pin' + (cleared.has(t.id) ? ' done' : ''), transform: `translate(${t.x},${t.y})`, tabindex: 0, role: 'button', 'aria-label': t.region + ': ' + t.event });
    mk('circle', { r: 16, class: 'pulse' }, g); mk('circle', { r: 6, class: 'dot' }, g);
    const lbl = mk('text', { x: t.lx || 0, y: t.ly ?? -14, 'text-anchor': t.la || 'middle' }, g); lbl.textContent = t.region.toUpperCase() + (cleared.has(t.id) ? ' ✓' : '');
    g.addEventListener('click', () => pickTheater(t)); g.addEventListener('keydown', (e) => { if (e.key === 'Enter') pickTheater(t); });
  });
  const ms = $('m-missions'); ms.innerHTML = '';
  MISSIONS.forEach((m) => { const c = el(ms, 'div', 'mission'); el(c, 'span', 'mi', m.icon); el(c, 'b', '', m.name); el(c, 'em', '', m.op); el(c, 'p', '', m.teaser); el(c, 'span', 'soon', 'COMING SOON'); });
  pickTheater(G.theater || THEATERS[0]);
}
function pickTheater(t) {
  G.theater = t; sfx('chip');
  document.querySelectorAll('#m-svg .pin').forEach((p, i) => p.classList.toggle('on', THEATERS[i] === t));
  const d = $('m-detail'); d.innerHTML = '';
  el(d, 'div', 'kicker', t.region.toUpperCase() + ' · ' + t.year); el(d, 'h2', '', t.op); el(d, 'div', 'ev', '📍 Real attack: ' + t.event);
  el(d, 'p', '', t.story);
  const s1 = el(d, 'div', 'strat ws'); el(s1, 'b', '', '🛡 White Squirrel strategy'); el(s1, 'p', '', t.defend);
  const s2 = el(d, 'div', 'strat np'); el(s2, 'b', '', '🚩 Nightpaw strategy'); el(s2, 'p', '', t.attack);
  el(d, 'p', 'tipline', '📘 ' + t.lesson);
  $('m-go').textContent = 'DEPLOY TO ' + t.region.toUpperCase() + ' ▶';
}

// ---------------- title / operatives / how-to ----------------
function toTitle() {
  G.phase = 'title'; G.paused = true; S3.clear(); S3.setMode('title'); S3.setTheme('white');
  ['hud', 'results', 'select', 'intro', 'map'].forEach((id) => $(id).classList.add('hidden')); $('title').classList.remove('hidden');
  const b = +(store.get('ctf.best') || 0); $('t-best').textContent = b ? 'Best score ' + b.toLocaleString() : '';
}
$('t-start').onclick = () => { sfx('chip'); $('title').classList.add('hidden'); $('select').classList.remove('hidden'); };
$('t-how').onclick = () => modal((card) => {
  el(card, 'h2', '', 'How to play');
  [['🛡 Defend (White Squirrel)', 'Choose a defense card, then a tile. Attacks walk from the threat portal (right) toward the data vault (left). SOC Analysts make credit chips: tap them to collect. Each defense counters certain attacks: read the cards.'],
   ['🚩 Attack (Nightpaw)', 'White Squirrel\'s AI builds a defense. Pick an attack card and tap a lane to send it. Capture the flag 3 times before the timer ends. Look for lanes missing the right counter.'],
   ['⚔ Heroes', 'White Squirrel and Nightpaw fight on the board. Defending: tap an empty tile to move White Squirrel; her sword hits attacks in front of her. Q Blade Sweep clears a lane, E Rally repairs and speeds up a lane. Attacking: Nightpaw follows your attacks. Q Shadow Step makes the next 3 attacks invisible, E Signal Jam shuts off a defense.'],
   ['🧠 Strategy', 'Tap a placed defense to upgrade (up to level 3) or sell it. A lane with 3 different defenses, including a blocker and a shooter, is layered: +25% damage. When Nightpaw jams a defense, tap it to reboot.'],
   ['🕵 Spy duel traps', 'Before each half the rival leaves a trap or honeytoken. Answer the question (from this week\'s real cyber news) to defuse it.'],
   ['📰 Stays current', 'Each round\'s final defense wave is a real threat from this week\'s briefing, with a debrief on how to defend against it.'],
   ['⌨ Keys', '1–9 pick a card · Q / E hero abilities · Esc cancel · P pause · 1–4 answer questions.']].forEach(([h, p]) => { const d = el(card, 'div', 'how'); el(d, 'b', '', h); el(d, 'p', '', p); });
  const b = el(card, 'button', 'btn primary', 'Got it'); b.onclick = () => { closeModal(); G.paused = true; };
});
$('s-back').onclick = () => { $('select').classList.add('hidden'); $('title').classList.remove('hidden'); };
$('s-go').onclick = () => { sfx('wave'); $('select').classList.add('hidden'); showMap(); };
$('m-back').onclick = () => { $('map').classList.add('hidden'); $('select').classList.remove('hidden'); };
$('m-go').onclick = () => {
  sfx('wave'); $('map').classList.add('hidden');
  G.roundIdx = 0; G.score = { defend: 0, attack: 0, quiz: 0 }; G.rounds = []; G.lessons = []; G.kills = 0; INTEL.used.clear();
  startRound();
};
document.querySelectorAll('.op-card').forEach((c) => c.onclick = () => { document.querySelectorAll('.op-card').forEach((x) => x.classList.toggle('on', x === c)); const ws = c.dataset.op === 'ws'; $('select').classList.toggle('np', !ws); });
$('r-again').onclick = toTitle;

// ---------------- loop ----------------
let last = performance.now(), hudT = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!G.paused && (G.phase === 'defend' || G.phase === 'attack')) update(dt);
  hudT -= dt; if (hudT <= 0 && (G.phase === 'defend' || G.phase === 'attack')) { hudT = 0.15; hud(); }
  S3.render(dt, now / 1000);
  const bub = $('bubble'); if (bub && !bub.classList.contains('hidden')) { const p = S3.heroScreen(bub.dataset.who); if (p) { const hw = bub.offsetWidth / 2 + 8; bub.style.left = Math.max(hw, Math.min(innerWidth - hw, p.x)) + 'px'; bub.style.top = Math.max(bub.offsetHeight + 70, p.y) + 'px'; } else bub.classList.add('hidden'); }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
$('loading').classList.add('hidden');
toTitle();
window.CTF = { G, S3, startDefend, startAttack, spawnAttack, placeDefense, results, nextQuestion };

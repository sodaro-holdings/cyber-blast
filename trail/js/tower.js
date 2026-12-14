/* Cyber Blast: Byte Trail — "Breach the Tower" climbing level.
   An original single-screen climber: run, jump and climb ladders past rolling malware
   orbs launched by the BOTLORD to reach the locked terminal at the top. */
(function () {
  'use strict';
  const W = 224, H = 256;
  const GRAV = 430, JUMP_V = 152, WALK = 52, CLIMB = 38, ORB_R = 5, FALL_LIMIT = 40;

  // Girders: x0..x1, surface y at left (yl) and right (yr).
  const GIRDERS = [
    { x0: 0, x1: 224, yl: 246, yr: 242 },
    { x0: 0, x1: 200, yl: 204, yr: 212 },
    { x0: 24, x1: 224, yl: 176, yr: 168 },
    { x0: 0, x1: 200, yl: 132, yr: 140 },
    { x0: 24, x1: 224, yl: 104, yr: 96 },
    { x0: 0, x1: 200, yl: 58, yr: 64 },
    { x0: 84, x1: 140, yl: 28, yr: 28 },
  ];
  const LADDERS = [
    { x: 172, lo: 0, hi: 1 }, { x: 64, lo: 1, hi: 2 }, { x: 150, lo: 1, hi: 2 },
    { x: 184, lo: 2, hi: 3 }, { x: 96, lo: 2, hi: 3 }, { x: 48, lo: 3, hi: 4 }, { x: 132, lo: 3, hi: 4 },
    { x: 180, lo: 4, hi: 5 }, { x: 116, lo: 5, hi: 6 },
  ];
  const PATCH_SPOTS = [{ g: 2, x: 40 }, { g: 4, x: 200 }];
  const surf = (g, x) => { const G = GIRDERS[g]; return G.yl + (G.yr - G.yl) * ((x - G.x0) / (G.x1 - G.x0)); };
  const onG = (g, x) => x >= GIRDERS[g].x0 && x <= GIRDERS[g].x1;
  const downhill = (g) => (GIRDERS[g].yr > GIRDERS[g].yl ? 1 : -1);

  const PAL = {
    prairie: { beam: '#c8682a', bg1: '#2a1a3a', bg2: '#5a3a3a' },
    plains: { beam: '#d84a4a', bg1: '#1a2040', bg2: '#3a3a5a' },
    desert: { beam: '#3fb6e8', bg1: '#2a1030', bg2: '#6a2a3a' },
    coast: { beam: '#3fd0b0', bg1: '#0a2030', bg2: '#1a4a5a' },
    tropics: { beam: '#ff8fb0', bg1: '#0a2a3a', bg2: '#1a5a6a' },
  };

  let S = null, raf = 0, last = 0;
  const input = { left: false, right: false, up: false, down: false, jump: false };

  function start(opts) {
    stop();
    const lvl = opts.level || 1;
    S = {
      o: opts, ctx: opts.canvas.getContext('2d'), pal: PAL[opts.theme] || PAL.plains,
      lives: 3, score: 0, bonus: 3000, lvl,
      spawnEvery: Math.max(1.15, 2.5 - lvl * 0.18), spawnT: 1.2, ladderChance: Math.min(0.5, 0.18 + lvl * 0.05), orbSpeed: 42 + lvl * 4,
      orbs: [], fx: [], patches: [], t: 0, state: 'intro', stateT: 1.6, msg: 'BREACH THE TOWER!',
    };
    opts.canvas.width = W; opts.canvas.height = H;
    resetPlayer();
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }
  function resetPlayer() {
    S.p = { x: 30, y: surf(0, 30), vx: 0, vy: 0, g: 0, air: false, ladder: null, face: 1, peakY: 0, walkT: 0, shield: 0, inv: 1.2 };
    S.orbs = [];
    S.patches = PATCH_SPOTS.map((p) => ({ ...p, y: surf(p.g, p.x), taken: false }));
    S.spawnT = 1.2;
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; S = null; }

  function loop(now) {
    if (!S) return;
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    if (!S.paused) update(dt);
    if (!S) return;
    draw();
    raf = requestAnimationFrame(loop);
  }

  function update(dt) {
    S.t += dt;
    if (S.state === 'intro' || S.state === 'dead' || S.state === 'won') {
      S.stateT -= dt;
      S.fx.forEach((f) => (f.t -= dt)); S.fx = S.fx.filter((f) => f.t > 0);
      if (S.stateT <= 0) {
        if (S.state === 'intro') S.state = 'play';
        else if (S.state === 'dead') { if (S.lives <= 0) { const o = S.o, sc = S.score; stop(); o.onFail(sc); return; } resetPlayer(); S.state = 'play'; }
        else { const o = S.o, sc = S.score + Math.max(0, Math.round(S.bonus)); stop(); o.onWin(sc); return; }
      }
      return;
    }
    S.bonus = Math.max(0, S.bonus - dt * 40);
    movePlayer(dt);
    if (S.state !== 'play') return;
    // spawn orbs
    S.spawnT -= dt;
    if (S.spawnT <= 0) { S.spawnT = S.spawnEvery * (0.75 + Math.random() * 0.5); S.orbs.push({ x: 40, y: surf(5, 40) - ORB_R, g: 5, vx: 1, vy: 0, air: false, ladder: null, rot: 0, jumped: false }); S.throwT = 0.4; }
    if (S.throwT) S.throwT = Math.max(0, S.throwT - dt);
    moveOrbs(dt);
    S.patches.forEach((pt) => { if (!pt.taken && Math.abs(pt.x - S.p.x) < 8 && Math.abs(pt.y - 6 - (S.p.y - 6)) < 12) { pt.taken = true; S.p.shield = 7; S.score += 100; pop('PATCH!', pt.x, pt.y - 14, '#5ff0ff'); } });
    S.fx.forEach((f) => (f.t -= dt)); S.fx = S.fx.filter((f) => f.t > 0);
  }

  function movePlayer(dt) {
    const p = S.p;
    if (p.inv > 0) p.inv -= dt;
    if (p.shield > 0) p.shield -= dt;
    if (p.ladder) {
      const L = LADDERS[p.ladder.i];
      const top = surf(L.hi, L.x), bot = surf(L.lo, L.x);
      if (input.up) p.y -= CLIMB * dt;
      if (input.down) p.y += CLIMB * dt;
      p.walkT += (input.up || input.down) ? dt : 0;
      if (p.y <= top) { p.y = top; p.g = L.hi; p.ladder = null; if (L.hi === 6) win(); }
      else if (p.y >= bot) { p.y = bot; p.g = L.lo; p.ladder = null; }
      return;
    }
    if (!p.air) {
      p.vx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (p.vx) p.face = p.vx;
      // ladders
      if (input.up || input.down) {
        for (let i = 0; i < LADDERS.length; i++) {
          const L = LADDERS[i];
          if (Math.abs(p.x - L.x) > 5) continue;
          if (input.up && p.g === L.lo) { p.ladder = { i }; p.x = L.x; return; }
          if (input.down && p.g === L.hi) { p.ladder = { i }; p.x = L.x; p.y += 1; return; }
        }
      }
      if (input.jump) { p.air = true; p.vy = -JUMP_V; p.peakY = p.y; input.jump = false; S.o.sound && S.o.sound('jump'); }
      p.x += p.vx * WALK * dt;
      p.x = Math.max(4, Math.min(W - 4, p.x));
      if (p.vx) p.walkT += dt;
      if (!onG(p.g, p.x)) { p.air = true; p.vy = 0; p.peakY = p.y; }
      else p.y = surf(p.g, p.x);
    } else {
      p.vy += GRAV * dt;
      const ny = p.y + p.vy * dt;
      p.x += p.vx * WALK * dt; p.x = Math.max(4, Math.min(W - 4, p.x));
      p.peakY = Math.min(p.peakY, ny);
      if (p.vy > 0) {
        for (let g = 0; g < GIRDERS.length; g++) {
          if (!onG(g, p.x)) continue;
          const sy = surf(g, p.x);
          if (p.y <= sy + 0.5 && ny >= sy) {
            p.air = false; p.g = g; p.y = sy; p.vy = 0;
            if (sy - p.peakY > FALL_LIMIT) die('FELL!');
            if (g === 6) win();
            return;
          }
        }
      }
      p.y = ny;
      if (p.y > H + 10) die('FELL!');
    }
    // jump-over scoring
    if (p.air) S.orbs.forEach((o) => { if (!o.jumped && Math.abs(o.x - p.x) < 6 && o.y > p.y && o.y - p.y < 26) { o.jumped = true; S.score += 100; pop('+100', p.x, p.y - 18, '#ffe05a'); } });
  }

  function moveOrbs(dt) {
    const p = S.p;
    for (const o of S.orbs) {
      o.rot += dt * 10 * (o.vx || 1);
      if (o.ladder) {
        const L = LADDERS[o.ladder];
        o.y += 34 * dt;
        if (o.y >= surf(L.lo, L.x) - ORB_R) { o.g = L.lo; o.ladder = null; o.vx = downhill(o.g); o.y = surf(o.g, o.x) - ORB_R; }
      } else if (o.air) {
        o.vy += GRAV * dt; const ny = o.y + o.vy * dt;
        o.x += o.vx * 26 * dt;
        let landed = false;
        for (let g = 0; g < 6; g++) {
          if (!onG(g, o.x)) continue;
          const sy = surf(g, o.x) - ORB_R;
          if (g < o.g && o.y <= sy + 0.5 && ny >= sy) { o.g = g; o.y = sy; o.air = false; o.vy = 0; o.vx = downhill(g); landed = true; break; }
        }
        if (!landed) o.y = ny;
      } else {
        const ox = o.x;
        o.x += o.vx * S.orbSpeed * dt;
        if (!onG(o.g, o.x)) { o.air = true; o.vy = 0; }
        else {
          o.y = surf(o.g, o.x) - ORB_R;
          // maybe take a ladder down
          for (let i = 0; i < LADDERS.length; i++) {
            const L = LADDERS[i];
            if (L.hi !== o.g || L.hi === 6) continue;
            if ((ox - L.x) * (o.x - L.x) <= 0 && Math.random() < S.ladderChance) { o.ladder = i; o.x = L.x; break; }
          }
        }
      }
      // hit test
      const dx = o.x - p.x, dy = o.y - (p.y - 6);
      if (dx * dx + dy * dy < 64 && S.state === 'play') {
        if (p.shield > 0) { o.dead = true; S.score += 300; pop('DELETED +300', o.x, o.y - 10, '#5ff0ff'); S.o.sound && S.o.sound('zap'); }
        else if (p.inv <= 0) die('INFECTED!');
      }
      if (o.y > H + 20 || o.x < -20 || o.x > W + 20) o.dead = true;
    }
    S.orbs = S.orbs.filter((o) => !o.dead);
  }

  function pop(text, x, y, color) { S.fx.push({ text, x, y, color, t: 1 }); }
  function die(reason) {
    if (S.state !== 'play') return;
    S.lives--; S.state = 'dead'; S.stateT = 1.4; S.msg = reason + (S.lives > 0 ? '  ' + S.lives + ' LEFT' : '  SYSTEM DOWN');
    S.o.sound && S.o.sound('hit');
  }
  function win() { if (S.state !== 'play') return; S.state = 'won'; S.stateT = 1.4; S.msg = 'TERMINAL REACHED!'; S.o.sound && S.o.sound('win'); }

  // ---------- drawing ----------
  const R = (x, y, w, h, c) => { S.ctx.fillStyle = c; S.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  function draw() {
    const ctx = S.ctx, pal = S.pal;
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, pal.bg1); g.addColorStop(1, pal.bg2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // data-stream background
    for (let i = 0; i < 18; i++) { const x = (i * 13 + 5) % W, y = ((S.t * (20 + (i % 5) * 8) + i * 37) % (H + 20)) - 20; R(x, y, 1, 6, 'rgba(95,240,255,.12)'); }
    // season particles
    if (S.o.season === 'winter' && (S.o.theme === 'prairie' || S.o.theme === 'plains')) for (let i = 0; i < 30; i++) R((i * 47 + Math.sin(S.t + i) * 6) % W, (S.t * 22 + i * 29) % H, 1, 1, '#fff');
    // ladders
    LADDERS.forEach((L) => {
      const top = surf(L.hi, L.x), bot = surf(L.lo, L.x);
      R(L.x - 5, top, 1, bot - top, '#9ad8ff'); R(L.x + 4, top, 1, bot - top, '#9ad8ff');
      for (let y = top + 3; y < bot; y += 5) R(L.x - 5, y, 10, 1, '#9ad8ff');
    });
    // girders
    GIRDERS.forEach((G, gi) => {
      for (let x = G.x0; x < G.x1; x += 8) {
        const y = surf(gi, x);
        R(x, y, 8, 6, pal.beam); R(x, y, 8, 1, '#ffffff55');
        S.ctx.strokeStyle = 'rgba(0,0,0,.35)'; S.ctx.beginPath(); S.ctx.moveTo(x + 0.5, y + 1); S.ctx.lineTo(x + 4, y + 5); S.ctx.lineTo(x + 7.5, y + 1); S.ctx.stroke();
      }
    });
    // terminal at the top
    const tx = 104;
    R(tx, 6, 22, 22, '#1a2a3a'); R(tx + 2, 8, 18, 12, (Math.floor(S.t * 3) % 2) ? '#5ff0ff' : '#2a9ab0'); R(tx + 8, 22, 6, 6, '#3a4a5a');
    ctx.fillStyle = '#000'; ctx.font = '6px monospace'; ctx.fillText('🔒', tx + 6, 17);
    // quarantine bin
    R(0, 226, 14, 16, '#3a2a4a'); ctx.fillStyle = '#ff5a8a'; ctx.font = '5px monospace'; ctx.fillText('QRN', 1, 236);
    // BOTLORD
    drawBot(18, surf(5, 18));
    // patches
    S.patches.forEach((pt) => { if (pt.taken) return; const b = Math.sin(S.t * 5) * 1.5; R(pt.x - 4, pt.y - 12 + b, 8, 8, '#5ff0ff'); R(pt.x - 1, pt.y - 11 + b, 2, 6, '#0a2030'); R(pt.x - 3, pt.y - 9 + b, 6, 2, '#0a2030'); });
    // orbs
    S.orbs.forEach((o) => {
      ctx.fillStyle = '#ff3a8a'; ctx.beginPath(); ctx.arc(o.x, o.y, ORB_R, 0, 7); ctx.fill();
      ctx.strokeStyle = '#ffe0f0'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(o.x + Math.cos(o.rot) * 4, o.y + Math.sin(o.rot) * 4); ctx.lineTo(o.x - Math.cos(o.rot) * 4, o.y - Math.sin(o.rot) * 4); ctx.stroke();
      R(o.x - 1, o.y - 1, 2, 2, '#fff');
      R(o.x - 7, o.y + 1, 2, 1, '#ff3a8a'); R(o.x + 5, o.y + 1, 2, 1, '#ff3a8a'); // bug legs
    });
    drawPlayer();
    // fx
    ctx.font = '7px "Press Start 2P", monospace'; ctx.textAlign = 'center';
    S.fx.forEach((f) => { ctx.globalAlpha = Math.min(1, f.t * 2); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y - (1 - f.t) * 10); });
    ctx.globalAlpha = 1;
    if (S.state !== 'play') {
      R(0, 110, W, 26, 'rgba(0,0,0,.65)');
      ctx.textAlign = 'center'; ctx.fillStyle = S.state === 'won' ? '#5ff0a0' : S.state === 'dead' ? '#ff5a8a' : '#ffe05a';
      ctx.font = '8px "Press Start 2P", monospace'; ctx.fillText(S.msg, W / 2, 127);
    }
    ctx.textAlign = 'left';
  }
  function drawBot(x, y) {
    const throwing = S.throwT > 0;
    R(x - 12, y - 30, 24, 22, '#4a4a5a'); R(x - 10, y - 28, 20, 18, '#5a5a6a');
    R(x - 6, y - 24, 12, 5, '#1a1a2a'); R(x - 4 + Math.sin(S.t * 3) * 2, y - 23, 4, 3, '#ff2a2a');
    R(x - 1, y - 36, 2, 6, '#8a8a9a'); R(x - 2, y - 38, 4, 3, (Math.floor(S.t * 4) % 2) ? '#ff2a2a' : '#5a1a1a');
    R(x - 8, y - 8, 5, 8, '#3a3a4a'); R(x + 3, y - 8, 5, 8, '#3a3a4a');
    R(x - 18, throwing ? y - 34 : y - 24, 6, 12, '#4a4a5a'); R(x + 12, throwing ? y - 34 : y - 24, 6, 12, '#4a4a5a');
    for (let k = 0; k < 3; k++) R(x - 8 + k * 6, y - 15, 4, 2, (Math.floor(S.t * 6) + k) % 3 ? '#5ff0a0' : '#1a4a3a');
    S.ctx.fillStyle = '#ff5a8a'; S.ctx.font = '5px monospace'; S.ctx.textAlign = 'center'; S.ctx.fillText('BOTLORD', x + 4, y - 41); S.ctx.textAlign = 'left';
  }
  function drawPlayer() {
    const p = S.p;
    if (S.state === 'dead' && Math.floor(S.t * 10) % 2) return;
    if (p.inv > 0 && Math.floor(S.t * 20) % 2) return;
    const x = Math.round(p.x), y = Math.round(p.y);
    if (p.shield > 0) { S.ctx.strokeStyle = 'rgba(95,240,255,' + (0.5 + Math.sin(S.t * 12) * 0.3) + ')'; S.ctx.lineWidth = 1.5; S.ctx.beginPath(); S.ctx.arc(x, y - 7, 10, 0, 7); S.ctx.stroke(); }
    const step = Math.floor(p.walkT * 10) % 2;
    // legs
    if (p.ladder) { R(x - 3, y - 4 + step, 2, 4, '#2a3a6a'); R(x + 1, y - 4 + (1 - step), 2, 4, '#2a3a6a'); }
    else { R(x - 3 + (step && !p.air ? 1 : 0), y - 4, 2, 4, '#2a3a6a'); R(x + 1 - (step && !p.air ? 1 : 0), y - 4, 2, 4, '#2a3a6a'); }
    R(x - 4, y - 10, 8, 6, '#ffb02a'); // hoodie
    R(x - 3, y - 15, 6, 5, '#f0c090'); // face
    R(x - 4, y - 16, 8, 2, '#3fb6e8'); R(x + (p.face > 0 ? 2 : -6), y - 15, 4, 1, '#3fb6e8'); // cap
    R(x + (p.face > 0 ? 1 : -2), y - 13, 1, 1, '#000');
  }

  window.TOWER = { start, stop, input, get stats() { return S ? { score: S.score, lives: S.lives, bonus: Math.round(S.bonus), shield: S.p.shield > 0, x: S.p.x, g: S.p.g, ladder: !!S.p.ladder, air: S.p.air, state: S.state, orbs: S.orbs.map((o) => ({ x: o.x, g: o.g, vx: o.vx, air: o.air, lad: o.ladder != null })) } : null; }, pause: (v) => { if (S) S.paused = v; }, get running() { return !!S; } };
})();

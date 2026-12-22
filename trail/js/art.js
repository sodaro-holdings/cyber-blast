/* Cyber Blast: Byte Trail — procedural pixel art (trail scene, vehicles, landmarks, map). */
(function () {
  'use strict';
  const W = 480, H = 216, ROAD_Y = 168;

  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const R = (ctx, x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

  const THEMES = {
    prairie: { far: '#7a6a8c', mid: '#8a9a5a', ground: { spring: '#7fb24a', summer: '#c2a94e', fall: '#b8823a', winter: '#e8eef2' }, snow: true },
    plains: { far: '#6f7f9a', mid: '#6f9a4a', ground: { spring: '#6fb04a', summer: '#9fb84a', fall: '#c48a3a', winter: '#e6ecf0' }, snow: true },
    desert: { far: '#b0603a', mid: '#c9804a', ground: { spring: '#d8a868', summer: '#e0a85a', fall: '#d09858', winter: '#cfa478' }, snow: false },
    coast: { far: '#4a6a7a', mid: '#5a8a5a', ground: { spring: '#6aa84a', summer: '#a8a050', fall: '#9a9048', winter: '#6a9a58' }, snow: false },
    tropics: { far: '#2aa8c0', mid: '#3ac0b0', ground: { spring: '#e8d8a0', summer: '#f0dca0', fall: '#e8d49a', winter: '#ecd8a0' }, snow: false },
  };

  // ---------- sky ----------
  function sky(ctx, tod, season, weather) {
    // tod 0..1: 0.25 = morning, 0.5 = noon, 0.75 = dusk
    const day = Math.max(0, Math.sin(tod * Math.PI));
    const dusk = Math.max(0, 1 - Math.abs(tod - 0.8) * 8) + Math.max(0, 1 - Math.abs(tod - 0.15) * 8);
    let top = mixRgb('#0b1030', season === 'winter' ? '#8fb4d8' : '#4aa0e8', day);
    let bot = mixRgb('#2a2050', season === 'winter' ? '#dde8f0' : '#bfe4ff', day);
    if (dusk > 0) { top = mixRgb(top, '#5a3a8a', Math.min(1, dusk) * 0.6); bot = mixRgb(bot, '#ff9a5a', Math.min(1, dusk)); }
    if (weather === 'rain' || weather === 'snow') { top = mixRgb(top, '#5a6470', 0.6); bot = mixRgb(bot, '#8a94a0', 0.6); }
    const g = ctx.createLinearGradient(0, 0, 0, ROAD_Y);
    g.addColorStop(0, top); g.addColorStop(1, bot);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, ROAD_Y);
    // stars
    if (day < 0.3) {
      ctx.globalAlpha = 1 - day / 0.3;
      for (let i = 0; i < 40; i++) R(ctx, hash(i) * W, hash(i + 50) * 90, 1, 1, '#fff');
      ctx.globalAlpha = 1;
    }
    // sun / moon
    const a = tod * Math.PI * 2 - Math.PI / 2;
    const sx = W / 2 + Math.cos(a - Math.PI / 2) * 200, sy = 120 - Math.sin(tod * Math.PI) * 100;
    if (weather === 'clear') {
      ctx.fillStyle = day > 0.15 ? (dusk > 0.3 ? '#ffb070' : '#fff2a8') : '#e8ecf8';
      ctx.beginPath(); ctx.arc(day > 0.15 ? sx : W - sx, day > 0.15 ? sy : 40, 9, 0, 7); ctx.fill();
    }
  }
  function mixRgb(c1, c2, t) {
    const p = (c) => c.startsWith('#') ? [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)] : c.match(/\d+/g).map(Number);
    const a = p(c1), b = p(c2);
    return 'rgb(' + a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',') + ')';
  }

  // ---------- far + mid layers ----------
  function farLayer(ctx, theme, off, season) {
    const T = THEMES[theme];
    if (theme === 'coast' || theme === 'tropics') {
      // ocean
      const g = ctx.createLinearGradient(0, 110, 0, ROAD_Y);
      g.addColorStop(0, theme === 'tropics' ? '#3ad0e0' : '#3a7aa8'); g.addColorStop(1, theme === 'tropics' ? '#7ff0e0' : '#5aa0c0');
      ctx.fillStyle = g; ctx.fillRect(0, 112, W, ROAD_Y - 112);
      for (let i = 0; i < 30; i++) { const x = ((hash(i) * W * 2 - off * 0.2) % W + W) % W; R(ctx, x, 116 + hash(i + 9) * 46, 6, 1, 'rgba(255,255,255,.55)'); }
      if (theme === 'coast') {
        ctx.fillStyle = T.far;
        for (let x = -40; x < W + 40; x += 4) {
          const wx = x + off * 0.25;
          const h = 30 + Math.sin(wx * 0.013) * 18 + Math.sin(wx * 0.041) * 8;
          if (Math.sin(wx * 0.006) > 0.1) ctx.fillRect(x, 112 - h * 0.3, 4, h * 0.3 + 4);
        }
      }
      return;
    }
    ctx.fillStyle = theme === 'desert' ? T.far : mixRgb(T.far, '#ffffff', season === 'winter' ? 0.2 : 0);
    for (let x = 0; x < W; x += 2) {
      const wx = x + off * 0.12;
      let h;
      if (theme === 'desert') { const m = Math.sin(wx * 0.01) + Math.sin(wx * 0.023) * 0.5; h = m > 0.6 ? 46 : m > 0.2 ? 30 : 12 + Math.sin(wx * 0.05) * 3; }
      else h = 26 + Math.sin(wx * 0.011) * 14 + Math.sin(wx * 0.037) * 6;
      ctx.fillRect(x, 130 - h, 2, h + 2);
      if (theme !== 'desert' && season === 'winter' && h > 34) R(ctx, x, 130 - h, 2, 3, '#f4f8ff');
    }
    ctx.fillStyle = T.mid;
    if (season === 'winter' && T.snow) ctx.fillStyle = '#c8d4dc';
    if (season === 'fall' && theme !== 'desert') ctx.fillStyle = '#a07a3a';
    for (let x = 0; x < W; x += 2) {
      const wx = x + off * 0.35;
      const h = 12 + Math.sin(wx * 0.02) * 7 + Math.sin(wx * 0.07) * 3;
      ctx.fillRect(x, 146 - h, 2, h + 4);
    }
  }

  function ground(ctx, theme, season, off) {
    const T = THEMES[theme];
    const gc = T.ground[season];
    R(ctx, 0, 146, W, H - 146, gc);
    // road
    const road = theme === 'prairie' ? '#8a6a44' : '#3a3a44';
    R(ctx, 0, ROAD_Y - 4, W, 22, road);
    R(ctx, 0, ROAD_Y - 5, W, 1, 'rgba(0,0,0,.25)');
    if (theme !== 'prairie') {
      for (let i = -1; i < 16; i++) { const x = i * 36 - (off % 36); R(ctx, x, ROAD_Y + 6, 18, 2, '#f0d050'); }
    } else {
      for (let i = -1; i < 40; i++) { const x = i * 14 - (off % 14); R(ctx, x, ROAD_Y + 1, 6, 1, '#6a4a2a'); R(ctx, x + 4, ROAD_Y + 12, 6, 1, '#6a4a2a'); }
    }
    // foreground texture
    for (let i = 0; i < 40; i++) { const x = ((hash(i + 3) * W * 1.5 - off * 1.3) % W + W) % W; R(ctx, x, 190 + hash(i) * 22, 3, 1, 'rgba(0,0,0,.12)'); }
  }

  // ---------- props ----------
  function props(ctx, theme, season, off, deco) {
    const spacing = 46;
    const first = Math.floor(off / spacing) - 1;
    for (let i = first; i < first + W / spacing + 3; i++) {
      const h = hash(i);
      if (h < 0.35) continue;
      const x = i * spacing - off + hash(i + 7) * 20;
      const kind = Math.floor(hash(i + 13) * 4);
      drawProp(ctx, theme, season, kind, x, 150 + hash(i + 2) * 6, deco, i);
    }
  }
  function tree(ctx, x, y, season, tall) {
    R(ctx, x + 3, y - 6, 2, 8, '#5a3a20');
    const c = season === 'winter' ? '#e8f0f4' : season === 'fall' ? '#d07a2a' : season === 'spring' ? '#5ab04a' : '#3a8a3a';
    const hgt = tall ? 22 : 14;
    for (let k = 0; k < hgt; k += 2) { const w = Math.round(2 + (hgt - k) * 0.45); R(ctx, x + 4 - w, y - 6 - k, w * 2, 2, k % 4 ? c : mixRgb(c, '#000000', 0.15)); }
  }
  function drawProp(ctx, theme, season, kind, x, y, deco, i) {
    if (theme === 'prairie') {
      if (kind === 0) tree(ctx, x, y, season, true);
      else if (kind === 1) { R(ctx, x, y - 6, 26, 1, '#7a5a3a'); R(ctx, x, y - 3, 26, 1, '#7a5a3a'); for (let k = 0; k < 4; k++) R(ctx, x + k * 8, y - 8, 2, 9, '#6a4a2a'); }
      else if (kind === 2) { for (let k = 0; k < 4; k++) R(ctx, x + k * 3, y - 4 - (k % 2) * 2, 1, 5 + (k % 2) * 2, season === 'winter' ? '#c0c8cc' : '#8a7a3a'); }
      else { R(ctx, x, y - 14, 2, 15, '#6a4a2a'); R(ctx, x - 6, y - 16, 14, 7, '#c8b080'); R(ctx, x - 4, y - 14, 10, 1, '#5a3a20'); R(ctx, x - 4, y - 12, 7, 1, '#5a3a20'); }
    } else if (theme === 'plains') {
      if (kind === 0) tree(ctx, x, y, season, false);
      else if (kind === 1) { R(ctx, x, y - 16, 22, 16, '#a8322a'); R(ctx, x - 2, y - 18, 26, 3, '#5a2a2a'); R(ctx, x + 8, y - 9, 6, 9, '#f0e0c0'); }
      else if (kind === 2) { R(ctx, x + 2, y - 36, 2, 36, '#6a5a4a'); R(ctx, x - 4, y - 34, 14, 1, '#6a5a4a'); }
      else { for (let k = 0; k < 6; k++) R(ctx, x + k * 3, y - 8, 1, 8, season === 'winter' ? '#d0d0c0' : season === 'fall' ? '#c8a040' : '#5a9a3a'); }
    } else if (theme === 'desert') {
      if (kind === 0 || kind === 2) { const c = '#3a7a4a'; R(ctx, x + 4, y - 18, 4, 18, c); R(ctx, x, y - 12, 4, 2, c); R(ctx, x, y - 16, 2, 4, c); R(ctx, x + 8, y - 10, 4, 2, c); R(ctx, x + 10, y - 15, 2, 5, c); }
      else if (kind === 1) { R(ctx, x + 2, y - 36, 2, 36, '#6a5a4a'); R(ctx, x - 4, y - 34, 14, 1, '#6a5a4a'); }
      else {
        // neon motel sign
        R(ctx, x + 6, y - 30, 2, 30, '#5a5a5a');
        R(ctx, x - 6, y - 44, 26, 14, '#20304a');
        ctx.fillStyle = (Math.floor(performance.now() / 500) + i) % 3 ? '#ff4fa0' : '#5ff0ff';
        ctx.font = '7px monospace'; ctx.fillText('MOTEL', x - 5, y - 34);
      }
    } else if (theme === 'coast') {
      if (kind === 0 || kind === 3) { R(ctx, x + 4, y - 14, 2, 14, '#5a3a20'); R(ctx, x - 4, y - 20, 18, 4, '#2a5a3a'); R(ctx, x, y - 23, 12, 3, '#2a5a3a'); R(ctx, x + 6, y - 16, 10, 3, '#2a5a3a'); }
      else if (kind === 1) { R(ctx, x, y - 4, 30, 2, '#c0c0c0'); R(ctx, x, y - 3, 2, 4, '#909090'); R(ctx, x + 28, y - 3, 2, 4, '#909090'); }
      else { for (let k = 0; k < 4; k++) R(ctx, x + k * 4, y - 5, 2, 5, '#c8a8c8'); }
    } else {
      if (kind <= 1) palm(ctx, x, y);
      else if (kind === 2) { R(ctx, x, y - 4, 30, 2, '#e8e8e8'); for (let k = 0; k < 4; k++) R(ctx, x + k * 9, y - 7, 2, 7, '#e8e8e8'); }
      else { R(ctx, x, y - 6, 10, 6, '#f0a0c0'); R(ctx, x + 2, y - 9, 6, 3, '#f8e0a0'); }
    }
    if (deco === 'pumpkins' && kind === 2) { R(ctx, x + 14, y - 5, 7, 5, '#f07a1a'); R(ctx, x + 17, y - 6, 1, 1, '#3a6a2a'); }
    if (deco === 'flags' && kind === 1) { R(ctx, x + 18, y - 22, 1, 22, '#ccc'); R(ctx, x + 19, y - 22, 8, 5, '#c8282a'); R(ctx, x + 19, y - 22, 3, 3, '#2a3a8a'); R(ctx, x + 22, y - 20, 5, 1, '#fff'); }
  }
  function palm(ctx, x, y) {
    for (let k = 0; k < 22; k += 2) R(ctx, x + 4 + Math.sin(k * 0.12) * 3, y - k, 3, 2, k % 4 ? '#8a6a3a' : '#6a4a2a');
    const tx = x + 4 + Math.sin(22 * 0.12) * 3, ty = y - 22;
    ctx.fillStyle = '#2a9a4a';
    [[-10, 3], [10, 3], [-8, -3], [8, -3], [0, -5]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.moveTo(tx + 1, ty); ctx.quadraticCurveTo(tx + dx * 0.5, ty + dy - 4, tx + dx, ty + dy + 3); ctx.lineTo(tx + 1, ty + 2); ctx.fill(); });
  }

  // ---------- vehicles ----------
  function vehicle(ctx, kind, x, y, t, deco, future) {
    const b = future ? Math.round(Math.sin(t * 4) * 1.5) : Math.round(Math.sin(t * 18) * 0.6);
    y += b;
    if (future) {
      y -= 9;
      const g = ctx.createRadialGradient(x + 24, y + 12, 2, x + 24, y + 12, 34);
      g.addColorStop(0, 'rgba(95,240,255,.55)'); g.addColorStop(1, 'rgba(95,240,255,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 12, y + 2, 72, 20);
    }
    const wheel = future ? (wx) => { R(ctx, wx - 4, y - 2, 9, 3, '#1a2238'); R(ctx, wx - 3, y + 1, 7, 2, (Math.floor(t * 16) % 2) ? '#5ff0ff' : '#b8fbff'); } : (wx) => { R(ctx, wx - 3, y - 4, 7, 7, '#1a1a1a'); R(ctx, wx - 1, y - 2, 3, 3, (Math.floor(t * 12) % 2) ? '#9a9a9a' : '#6a6a6a'); };
    if (kind === 'wagon') {
      R(ctx, x, y - 12, 44, 9, '#7a4a2a'); R(ctx, x, y - 12, 44, 2, '#9a6a3a');
      ctx.fillStyle = '#f0ead8'; ctx.beginPath(); ctx.moveTo(x + 2, y - 12); ctx.quadraticCurveTo(x + 22, y - 36, x + 42, y - 12); ctx.fill();
      for (let k = 0; k < 4; k++) R(ctx, x + 8 + k * 9, y - 28 + Math.abs(k - 1.5) * 3, 1, 16 - Math.abs(k - 1.5) * 3, '#c8c0a8');
      R(ctx, x + 44, y - 10, 10, 7, '#2a3a4a'); R(ctx, x + 46, y - 9, 6, 3, '#9ae0ff'); // e-cab
      R(ctx, x + 18, y - 22, 8, 3, '#5ff0ff'); // solar panel glint
      wheel(x + 8); wheel(x + 34); wheel(x + 50);
    } else if (kind === 'classic') {
      R(ctx, x, y - 10, 46, 8, '#2a2a2a'); R(ctx, x + 10, y - 20, 22, 10, '#2a2a2a'); R(ctx, x + 13, y - 18, 7, 6, '#bfe4ff'); R(ctx, x + 22, y - 18, 7, 6, '#bfe4ff');
      R(ctx, x + 40, y - 9, 6, 3, '#c0c0c0'); R(ctx, x + 44, y - 8, 2, 2, '#fff6a0'); wheel(x + 9); wheel(x + 37);
    } else if (kind === 'convertible') {
      R(ctx, x, y - 10, 50, 7, '#3fb6e8'); R(ctx, x + 2, y - 12, 46, 2, '#2a90c0'); R(ctx, x + 18, y - 17, 2, 6, '#bfe4ff'); R(ctx, x + 18, y - 17, 8, 1, '#bfe4ff');
      R(ctx, x + 0, y - 13, 6, 3, '#d04040'); R(ctx, x + 47, y - 8, 3, 2, '#fff6a0');
      R(ctx, x + 24, y - 16, 4, 4, '#f0c090'); R(ctx, x + 32, y - 16, 4, 4, '#a07050'); // riders
      wheel(x + 10); wheel(x + 40);
    } else if (kind === 'van') {
      R(ctx, x, y - 22, 48, 19, '#e8e0c8'); R(ctx, x, y - 12, 48, 9, '#3fd0b0'); R(ctx, x + 36, y - 20, 10, 7, '#bfe4ff'); R(ctx, x + 6, y - 20, 9, 6, '#bfe4ff'); R(ctx, x + 18, y - 20, 9, 6, '#bfe4ff');
      R(ctx, x + 6, y - 26, 30, 3, '#6a4a2a'); R(ctx, x + 10, y - 30, 20, 4, '#f0c040'); // surfboard
      wheel(x + 10); wheel(x + 38);
    } else {
      R(ctx, x, y - 12, 44, 9, '#ff8fb0'); R(ctx, x + 26, y - 20, 2, 8, '#2a2a2a'); R(ctx, x + 8, y - 22, 20, 2, '#2a2a2a'); R(ctx, x + 30, y - 18, 10, 6, '#bfe4ff');
      R(ctx, x - 4, y - 14, 6, 8, '#2a2a2a'); wheel(x + 9); wheel(x + 36);
    }
    if (future) { R(ctx, x - 2, y - 7, 3, 2, '#ff4fd8'); R(ctx, x + 2, y - 6, 44, 1, '#5ff0ff'); }
    if (deco === 'lights') { const cols = ['#ff4040', '#40ff60', '#ffd040', '#40a0ff']; for (let k = 0; k < 8; k++) R(ctx, x + 3 + k * 6, y - 13 - (k % 2), 2, 2, cols[(k + Math.floor(t * 4)) % 4]); }
  }

  // ---------- future overlay (2077) ----------
  function future(ctx, t, off, moving) {
    // neon road edge + scrolling grid
    R(ctx, 0, ROAD_Y - 1, W, 1, 'rgba(95,240,255,.8)'); R(ctx, 0, H - 2, W, 1, 'rgba(255,79,216,.7)');
    ctx.fillStyle = 'rgba(95,240,255,.25)';
    for (let i = -1; i < 14; i++) { const gx = ((i * 40 - off * 1.0) % 520 + 520) % 520 - 20; ctx.fillRect(gx, ROAD_Y + 2, 1, H - ROAD_Y - 4); }
    // holo billboards (parallax)
    const ads = ['PATCH TUESDAY', 'MFA = ON', 'VERIFY LINKS', 'ZERO TRUST', 'BACKUP 3-2-1'];
    for (let i = 0; i < 3; i++) {
      const bx = ((i * 190 - off * 0.35) % 570 + 570) % 570 - 90, by = 34 + (i % 2) * 18;
      const flick = (Math.sin(t * 9 + i * 3) > -0.92) ? 1 : 0.3;
      ctx.globalAlpha = 0.75 * flick; R(ctx, bx + 30, by + 20, 1, ROAD_Y - by - 40, '#5ff0ff');
      ctx.fillStyle = i % 2 ? 'rgba(255,79,216,.28)' : 'rgba(95,240,255,.25)'; ctx.fillRect(bx, by, 64, 20);
      ctx.strokeStyle = i % 2 ? '#ff4fd8' : '#5ff0ff'; ctx.strokeRect(bx + 0.5, by + 0.5, 63, 19);
      ctx.fillStyle = '#fff'; ctx.font = '7px monospace'; ctx.textAlign = 'center'; ctx.fillText(ads[(i + Math.floor(off / 570)) % ads.length], bx + 32, by + 13);
      ctx.globalAlpha = 1;
    }
    // delivery drones
    for (let i = 0; i < 4; i++) {
      const dx = ((hash(i + 40) * W + t * (18 + i * 7) * (i % 2 ? -1 : 1)) % (W + 40) + W + 40) % (W + 40) - 20;
      const dy = 20 + hash(i + 9) * 50 + Math.sin(t * 2 + i) * 3;
      R(ctx, dx - 5, dy, 10, 3, '#1a2238'); R(ctx, dx - 7, dy - 1, 4, 1, '#9aa'); R(ctx, dx + 3, dy - 1, 4, 1, '#9aa');
      R(ctx, dx - 1, dy + 3, 2, 3, '#ffd166'); R(ctx, dx - 1, dy + 1, 2, 1, (Math.floor(t * 6 + i) % 2) ? '#ff4060' : '#40ff80');
    }
    // speed lines while travelling
    if (moving) { ctx.fillStyle = 'rgba(184,251,255,.35)'; for (let i = 0; i < 6; i++) { const ly = ROAD_Y - 30 + hash(i + 70) * 40; const lx = ((hash(i + 80) * W - t * 400) % W + W) % W; ctx.fillRect(lx, ly, 26, 1); } }
  }

  // ---------- weather + holiday particles ----------
  function particles(ctx, t, kind, intensity) {
    if (!kind) return;
    const n = Math.round(60 * (intensity || 1));
    for (let i = 0; i < n; i++) {
      const sp = 20 + hash(i) * 30;
      const x = ((hash(i + 1) * W + (kind === 'rain' ? -t * 60 : Math.sin(t + i) * 10)) % W + W) % W;
      const y = ((hash(i + 2) * H + t * (kind === 'rain' ? 220 : sp)) % H);
      if (kind === 'snow') R(ctx, x, y, 2, 2, '#ffffff');
      else if (kind === 'rain') R(ctx, x, y, 1, 4, 'rgba(180,200,255,.7)');
      else if (kind === 'leaves') R(ctx, x, y, 2, 2, ['#e07a2a', '#c8402a', '#e0b02a'][i % 3]);
      else if (kind === 'petals') R(ctx, x, y, 2, 1, '#ffc0d8');
      else if (kind === 'hearts' && i % 3 === 0) { ctx.fillStyle = '#ff5a8a'; ctx.font = '8px sans-serif'; ctx.fillText('♥', x, y); }
    }
  }
  function fireworks(ctx, t) {
    for (let k = 0; k < 3; k++) {
      const cyc = (t * 0.6 + k * 0.33) % 1;
      const cx = 80 + hash(Math.floor(t * 0.6 + k * 0.33) + k * 9) * 320, cy = 30 + hash(k + Math.floor(t * 0.6)) * 50;
      const col = ['#ff5a5a', '#5ad0ff', '#ffe05a', '#ff8af0'][k % 4];
      if (cyc < 0.25) { R(ctx, cx, 140 - (140 - cy) * (cyc / 0.25), 1, 3, '#fff'); continue; }
      const r = (cyc - 0.25) * 50;
      ctx.globalAlpha = 1 - (cyc - 0.25) / 0.75;
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; R(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r + (cyc * cyc) * 8, 2, 2, col); }
      ctx.globalAlpha = 1;
    }
  }

  // ---------- landmarks ----------
  function landmark(ctx, art, x, season, routeColor) {
    const y = 150;
    const stone = '#8a7a6a', dark = '#2a2a3a';
    switch (art) {
      case 'fort': {
        for (let k = 0; k < 18; k++) R(ctx, x + k * 4, y - 26 - (k % 2) * 2, 3, 28 + (k % 2) * 2, '#7a5a3a');
        R(ctx, x - 6, y - 42, 14, 18, '#6a4a2a'); R(ctx, x + 64, y - 42, 14, 18, '#6a4a2a'); R(ctx, x - 8, y - 44, 18, 3, '#4a3020'); R(ctx, x + 62, y - 44, 18, 3, '#4a3020');
        R(ctx, x + 30, y - 14, 12, 16, '#3a2a1a'); R(ctx, x + 36, y - 58, 1, 16, '#ccc'); R(ctx, x + 37, y - 58, 10, 6, routeColor);
        break; }
      case 'spire': {
        ctx.fillStyle = '#b08a6a'; ctx.beginPath(); ctx.moveTo(x - 30, y + 2); ctx.lineTo(x + 10, y - 26); ctx.lineTo(x + 40, y - 26); ctx.lineTo(x + 80, y + 2); ctx.fill();
        R(ctx, x + 18, y - 70, 12, 46, '#c09a78'); R(ctx, x + 20, y - 76, 8, 8, '#c09a78'); R(ctx, x + 18, y - 70, 3, 46, '#9a7a5a');
        break; }
      case 'dome': {
        ctx.fillStyle = '#9a8a7a'; ctx.beginPath(); ctx.ellipse(x + 40, y + 2, 60, 34, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#7a6a5a'; for (let k = 0; k < 6; k++) ctx.fillRect(x + 10 + k * 11, y - 18 + (k % 2) * 6, 7, 1);
        ctx.fillStyle = '#fff'; ctx.font = '6px monospace'; ctx.fillText('1849', x + 30, y - 10);
        break; }
      case 'pass': {
        ctx.fillStyle = season === 'winter' ? '#dfe8f0' : '#7a8a6a'; ctx.beginPath(); ctx.moveTo(x - 60, y + 2); ctx.lineTo(x - 10, y - 60); ctx.lineTo(x + 30, y - 22); ctx.lineTo(x + 70, y - 70); ctx.lineTo(x + 130, y + 2); ctx.fill();
        R(ctx, x + 20, y - 18, 2, 18, '#5a4a3a'); R(ctx, x + 10, y - 22, 24, 7, '#e8d8a8'); ctx.fillStyle = '#3a2a1a'; ctx.font = '5px monospace'; ctx.fillText('DIVIDE', x + 12, y - 17);
        break; }
      case 'river': {
        R(ctx, x - 20, y - 6, 140, 10, '#3a7ab0'); for (let k = 0; k < 8; k++) R(ctx, x - 16 + k * 16, y - 3, 6, 1, '#bfe4ff');
        ctx.fillStyle = season === 'winter' ? '#f0f4f8' : '#e8eef4'; ctx.beginPath(); ctx.moveTo(x + 30, y - 6); ctx.lineTo(x + 60, y - 70); ctx.lineTo(x + 90, y - 6); ctx.fill();
        ctx.fillStyle = '#5a6a7a'; ctx.beginPath(); ctx.moveTo(x + 44, y - 36); ctx.lineTo(x + 60, y - 6); ctx.lineTo(x + 30, y - 6); ctx.fill();
        break; }
      case 'town': {
        const cols = ['#a8603a', '#c8a070', '#7a5a8a', '#5a7a9a'];
        for (let k = 0; k < 5; k++) { const h = 18 + hash(k + 3) * 14; R(ctx, x + k * 18, y - h, 16, h + 2, cols[k % 4]); R(ctx, x + k * 18 - 1, y - h - 2, 18, 2, '#3a2a2a'); R(ctx, x + k * 18 + 4, y - 8, 6, 10, '#3a2a1a'); }
        R(ctx, x + 96, y - 40, 3, 42, '#e8e8e8'); ctx.fillStyle = '#e8e8e8'; ctx.beginPath(); ctx.moveTo(x + 92, y - 40); ctx.lineTo(x + 97, y - 54); ctx.lineTo(x + 102, y - 40); ctx.fill();
        break; }
      case 'city': {
        for (let k = 0; k < 9; k++) {
          const h = 30 + hash(k + 11) * 50, bx = x - 20 + k * 16;
          R(ctx, bx, y - h, 14, h + 2, k % 2 ? '#3a4a6a' : '#4a5a7a');
          for (let wy = y - h + 4; wy < y - 4; wy += 6) for (let wx = 2; wx < 12; wx += 4) if (hash(k * 99 + wy + wx) > 0.4) R(ctx, bx + wx, wy, 2, 3, '#ffe08a');
        }
        break; }
      case 'monument': {
        R(ctx, x + 10, y - 8, 50, 10, '#a8a8a0'); R(ctx, x + 20, y - 16, 30, 8, '#b8b8b0'); R(ctx, x + 30, y - 46, 10, 30, '#c8c8c0'); R(ctx, x + 32, y - 54, 6, 8, '#a8a8a0');
        for (let k = 0; k < 4; k++) R(ctx, x - 30 + k * 6, y - 4, 4, 6, '#6a6a6a');
        R(ctx, x + 80, y - 14, 30, 4, '#5a4a3a'); R(ctx, x + 84, y - 10, 2, 10, '#5a4a3a'); R(ctx, x + 104, y - 10, 2, 10, '#5a4a3a'); // fence
        break; }
      case 'suspension': {
        R(ctx, x - 40, y - 30, 200, 4, '#c0442a');
        [x, x + 110].forEach((tx) => { R(ctx, tx, y - 86, 6, 90, '#c0442a'); R(ctx, tx + 10, y - 86, 6, 90, '#c0442a'); for (let k = 0; k < 4; k++) R(ctx, tx, y - 82 + k * 14, 16, 2, '#a0341a'); });
        ctx.strokeStyle = '#c0442a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 40, y - 60); ctx.quadraticCurveTo(x - 20, y - 34, x + 8, y - 86); ctx.quadraticCurveTo(x + 63, y - 26, x + 118, y - 86); ctx.quadraticCurveTo(x + 140, y - 40, x + 160, y - 50); ctx.stroke();
        for (let k = 0; k < 20; k++) { const vx = x - 30 + k * 9; R(ctx, vx, y - 50 + Math.abs(vx - x - 63) * 0.3, 1, 18, 'rgba(192,68,42,.7)'); }
        break; }
      case 'archbridge': {
        R(ctx, x - 40, y - 46, 180, 5, '#c8c0b0');
        ctx.strokeStyle = '#c8c0b0'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - 10, y + 2); ctx.quadraticCurveTo(x + 50, y - 80, x + 110, y + 2); ctx.stroke();
        for (let k = 0; k < 12; k++) { const vx = x - 30 + k * 14; const top = y - 46; R(ctx, vx, top, 3, 50, 'rgba(200,192,176,.85)'); }
        break; }
      case 'arch': {
        R(ctx, x - 40, y - 24, 190, 4, '#7a7a8a');
        for (let k = 0; k < 6; k++) { R(ctx, x - 30 + k * 34, y - 20, 4, 22, '#6a6a7a'); }
        ctx.strokeStyle = '#7a7a8a'; ctx.lineWidth = 1; for (let k = 0; k < 18; k++) { ctx.beginPath(); ctx.moveTo(x - 36 + k * 10, y - 24); ctx.lineTo(x - 31 + k * 10, y - 34); ctx.lineTo(x - 26 + k * 10, y - 24); ctx.stroke(); }
        R(ctx, x + 40, y - 36, 50, 2, '#7a7a8a');
        R(ctx, x - 40, y - 2, 190, 6, '#4a7aa0');
        break; }
      case 'cars': {
        const cols = ['#e04a8a', '#4ae0e0', '#f0e040', '#7a4af0', '#4af07a'];
        for (let k = 0; k < 6; k++) { const cx = x + k * 18; R(ctx, cx, y - 26, 10, 26, cols[k % 5]); R(ctx, cx + 2, y - 30, 6, 6, cols[(k + 2) % 5]); R(ctx, cx + 1, y - 14, 8, 3, '#2a2a2a'); }
        break; }
      case 'petrified': {
        ctx.fillStyle = '#c87a6a'; ctx.beginPath(); ctx.moveTo(x - 50, y + 2); ctx.lineTo(x - 20, y - 30); ctx.lineTo(x + 40, y - 30); ctx.lineTo(x + 70, y + 2); ctx.fill();
        R(ctx, x - 30, y - 22, 90, 3, '#e0a090'); R(ctx, x - 36, y - 14, 100, 3, '#b0607a');
        for (let k = 0; k < 4; k++) { R(ctx, x + 80 + k * 14, y - 6, 12, 5, ['#a8604a', '#c8906a', '#8a5a7a'][k % 3]); R(ctx, x + 80 + k * 14, y - 6, 2, 5, '#f0d0b0'); }
        break; }
      case 'pier': {
        R(ctx, x - 40, y - 12, 190, 4, '#8a6a4a'); for (let k = 0; k < 12; k++) R(ctx, x - 36 + k * 16, y - 8, 2, 12, '#6a4a2a');
        ctx.strokeStyle = '#ff6a8a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + 60, y - 48, 30, 0, 7); ctx.stroke();
        for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + performance.now() / 4000; ctx.beginPath(); ctx.moveTo(x + 60, y - 48); ctx.lineTo(x + 60 + Math.cos(a) * 30, y - 48 + Math.sin(a) * 30); ctx.stroke(); R(ctx, x + 58 + Math.cos(a) * 30, y - 50 + Math.sin(a) * 30, 4, 4, '#ffe05a'); }
        R(ctx, x + 56, y - 48, 2, 36, '#ff6a8a'); R(ctx, x + 63, y - 48, 2, 36, '#ff6a8a');
        R(ctx, x - 30, y - 34, 32, 12, '#2a3a6a'); ctx.fillStyle = '#ffe05a'; ctx.font = '5px monospace'; ctx.fillText('END OF', x - 27, y - 28); ctx.fillText('TRAIL', x - 25, y - 23);
        break; }
      case 'castle': {
        ctx.fillStyle = '#6a8a4a'; ctx.beginPath(); ctx.moveTo(x - 50, y + 2); ctx.lineTo(x + 40, y - 30); ctx.lineTo(x + 130, y + 2); ctx.fill();
        R(ctx, x + 20, y - 56, 40, 28, '#f0e8d8'); R(ctx, x + 14, y - 76, 10, 48, '#f0e8d8'); R(ctx, x + 56, y - 76, 10, 48, '#f0e8d8');
        R(ctx, x + 14, y - 80, 10, 4, '#c8603a'); R(ctx, x + 56, y - 80, 10, 4, '#c8603a'); R(ctx, x + 34, y - 44, 12, 16, '#5a4a3a');
        break; }
      case 'redwood': {
        for (let k = 0; k < 5; k++) { const tx = x + k * 22; R(ctx, tx + 4, y - 90, 8, 92, '#8a3a2a'); for (let j = 0; j < 7; j++) R(ctx, tx - 2 + (j % 2) * 3, y - 96 + j * 10, 18 - (j % 2) * 3, 6, '#2a5a3a'); }
        break; }
      case 'longbridge': {
        R(ctx, x - 80, y - 20, 300, 4, '#d8d8d0'); for (let k = 0; k < 14; k++) R(ctx, x - 76 + k * 22, y - 16, 4, 18, '#b8b8b0');
        R(ctx, x + 60, y - 4, 30, 6, '#3a9a5a'); R(ctx, x + 66, y - 10, 8, 6, '#e8e0c8');
        break; }
      case 'beach': default: {
        palm(ctx, x, y); palm(ctx, x + 30, y + 2); palm(ctx, x + 70, y);
        R(ctx, x + 90, y - 50, 8, 52, '#f0f0f0'); R(ctx, x + 90, y - 38, 8, 6, '#c83a3a'); R(ctx, x + 90, y - 22, 8, 6, '#c83a3a'); R(ctx, x + 88, y - 56, 12, 6, '#2a2a2a'); R(ctx, x + 91, y - 55, 6, 4, '#ffe05a');
        break; }
    }
  }

  // ---------- map ----------
  const US = [[-124.7, 48.4], [-123.0, 49.0], [-95.2, 49.0], [-95.2, 49.4], [-89.6, 48.0], [-84.8, 46.5], [-83.5, 46.0], [-84.6, 45.8], [-83.4, 45.0], [-82.4, 43.0], [-79.0, 43.3], [-76.5, 44.2], [-75.0, 45.0], [-71.5, 45.0], [-70.0, 46.7], [-69.2, 47.4], [-67.8, 47.1], [-67.0, 44.8], [-70.2, 43.6], [-70.6, 42.6], [-70.0, 41.8], [-71.9, 41.3], [-74.0, 40.6], [-74.0, 39.6], [-74.9, 38.9], [-75.6, 37.9], [-76.0, 37.0], [-75.5, 35.2], [-77.9, 33.9], [-79.9, 32.7], [-81.4, 30.7], [-80.6, 28.4], [-80.0, 26.7], [-80.4, 25.2], [-81.1, 25.1], [-81.8, 26.1], [-82.6, 27.8], [-82.8, 29.2], [-84.0, 30.0], [-85.4, 29.7], [-87.6, 30.3], [-89.4, 30.3], [-89.2, 29.2], [-90.0, 29.1], [-91.5, 29.5], [-93.8, 29.7], [-94.8, 29.3], [-97.2, 27.6], [-97.2, 25.9], [-99.5, 27.5], [-101.0, 29.8], [-103.0, 29.0], [-104.5, 29.7], [-106.5, 31.8], [-108.2, 31.3], [-111.1, 31.3], [-114.8, 32.5], [-117.1, 32.5], [-118.5, 34.0], [-120.6, 34.5], [-121.9, 36.6], [-122.5, 37.8], [-123.8, 39.4], [-124.4, 40.4], [-124.2, 42.0], [-124.0, 46.2], [-124.7, 48.4]];
  function project(lon, lat, w, h) {
    const x0 = -126, x1 = -66, y0 = 50, y1 = 24;
    const sx = (lon - x0) / (x1 - x0), sy = (lat - y0) / (y1 - y0);
    return [16 + sx * (w - 32), 12 + sy * (h - 24)];
  }
  function map(ctx, w, h, routes, activeId, progress) {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0e1a2e'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(95,240,255,.08)'; ctx.lineWidth = 1;
    for (let gx = 0; gx < w; gx += 20) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke(); }
    for (let gy = 0; gy < h; gy += 20) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke(); }
    ctx.beginPath(); US.forEach(([lo, la], i) => { const [x, y] = project(lo, la, w, h); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath();
    ctx.fillStyle = '#1e3350'; ctx.fill(); ctx.strokeStyle = '#5ff0ff'; ctx.lineWidth = 1.5; ctx.stroke();
    routes.forEach((r) => {
      const act = r.id === activeId;
      ctx.strokeStyle = r.color; ctx.globalAlpha = act ? 1 : 0.35; ctx.lineWidth = act ? 3 : 2; ctx.setLineDash(act ? [] : [4, 3]);
      ctx.beginPath(); r.stops.forEach((s, i) => { const [x, y] = project(s.lon, s.lat, w, h); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
      ctx.setLineDash([]);
      r.stops.forEach((s, i) => {
        const [x, y] = project(s.lon, s.lat, w, h);
        const done = act && progress && i <= progress.stop;
        ctx.fillStyle = done ? r.color : '#0e1a2e'; ctx.strokeStyle = r.color; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, act ? 3.5 : 2.5, 0, 7); ctx.fill(); ctx.stroke();
      });
      ctx.globalAlpha = 1;
    });
    // player marker
    if (progress) {
      const r = routes.find((q) => q.id === activeId);
      const a = r.stops[progress.stop], b = r.stops[Math.min(progress.stop + 1, r.stops.length - 1)];
      const [ax, ay] = project(a.lon, a.lat, w, h), [bx, by] = project(b.lon, b.lat, w, h);
      const px = lerp(ax, bx, progress.t), py = lerp(ay, by, progress.t);
      const pulse = 4 + Math.sin(performance.now() / 200) * 1.5;
      ctx.fillStyle = '#ffe05a'; ctx.beginPath(); ctx.arc(px, py, pulse, 0, 7); ctx.fill();
      ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke();
    }
  }

  window.TRAIL_ART = { W, H, ROAD_Y, future, sky, farLayer, ground, props, vehicle, particles, fireworks, landmark, map, THEMES, hash };
})();

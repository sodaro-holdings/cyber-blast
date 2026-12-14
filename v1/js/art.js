/* Cyber Blast — procedural art.
   Every visual is drawn in code (no image files), so the game is fully original and easy to restyle.
   ART.build() must run once (after fonts load) before the game renders. */
(function () {
  'use strict';
  const ART = (window.ART = {});
  const FONT = "'Orbitron', 'Arial Black', sans-serif";

  // ---------- helpers ----------
  function mk(w, h, fn) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    fn(c.getContext('2d'), w, h);
    return c;
  }
  function rng(seed) { // deterministic random so the scenery is the same every run
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function poly(g, pts) {
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
  }
  function rr(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function mix(a, b, t) {
    const A = hex(a), B = hex(b);
    return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',') + ')';
  }
  function strata(g, w, h, r, color, n) {
    g.strokeStyle = color;
    for (let i = 0; i < n; i++) {
      const y = h * (0.08 + 0.9 * i / n) + (r() - 0.5) * 6;
      g.lineWidth = 1 + r() * 3;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += w / 8) g.lineTo(x, y + (r() - 0.5) * 5);
      g.stroke();
    }
  }
  function sideLight(g, w, h, darkAlpha) {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(255,235,190,0.28)');
    gr.addColorStop(0.45, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(40,10,5,' + darkAlpha + ')');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }

  // ---------- scenery sprites ----------
  function spire(seed) { // tall wind-carved rock hoodoo
    return mk(150, 320, (g, w, h) => {
      const r = rng(seed), L = [], R = [], steps = 12;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, y = h - t * h * 0.92;
        const half = w * 0.44 * (1 - t * 0.6) + (t > 0.75 ? (t - 0.75) * w * 0.9 : 0);
        L.push([w / 2 - half + (r() - 0.5) * 12, y]);
        R.push([w / 2 + half + (r() - 0.5) * 12, y]);
      }
      g.save();
      poly(g, L.concat([[w / 2, h * 0.05]], R.reverse()));
      const gr = g.createLinearGradient(0, 0, w, 0);
      gr.addColorStop(0, '#f0a868'); gr.addColorStop(0.5, '#c8703f'); gr.addColorStop(1, '#7a3520');
      g.fillStyle = gr; g.fill(); g.clip();
      strata(g, w, h, r, 'rgba(90,35,20,0.35)', 14);
      const sg = g.createLinearGradient(0, h * 0.7, 0, h);
      sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(60,20,10,0.45)');
      g.fillStyle = sg; g.fillRect(0, 0, w, h);
      g.restore();
    });
  }

  function mesa(seed) { // distant flat-topped plateau
    return mk(400, 180, (g, w, h) => {
      const r = rng(seed), top = h * 0.18 + r() * h * 0.1;
      g.save();
      poly(g, [[0, h], [w * 0.1, top + 14], [w * 0.2, top], [w * 0.5, top + (r() - 0.5) * 6], [w * 0.78, top + (r() - 0.5) * 8], [w * 0.88, top + 16], [w, h]]);
      const gr = g.createLinearGradient(0, top, 0, h);
      gr.addColorStop(0, '#de9466'); gr.addColorStop(1, '#a35838');
      g.fillStyle = gr; g.fill(); g.clip();
      strata(g, w, h, r, 'rgba(80,30,20,0.28)', 8);
      sideLight(g, w, h, 0.35);
      g.fillStyle = 'rgba(245,190,130,0.22)'; g.fillRect(0, 0, w, h); // atmospheric haze
      g.restore();
    });
  }

  function boulder(seed) {
    return mk(160, 100, (g, w, h) => {
      const r = rng(seed), pts = [];
      for (let a = Math.PI; a <= Math.PI * 2.001; a += Math.PI / 9) {
        const k = 0.85 + r() * 0.2;
        pts.push([w / 2 + Math.cos(a) * w * 0.47 * k, h * 0.95 + Math.sin(a) * h * 0.9 * k]);
      }
      g.save(); poly(g, pts);
      const gr = g.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, '#e9a36a'); gr.addColorStop(1, '#7c3a22');
      g.fillStyle = gr; g.fill(); g.clip();
      strata(g, w, h, r, 'rgba(80,30,20,0.25)', 4);
      g.restore();
    });
  }

  function ribs() { // fossil ribcage of some long-gone giant desert creature
    return mk(340, 210, (g, w, h) => {
      g.lineCap = 'round';
      g.fillStyle = '#d9a35b';
      g.beginPath(); g.ellipse(w / 2, h - 6, w * 0.48, 14, 0, 0, Math.PI * 2); g.fill();
      const spineY = (t) => (1 - t) * (1 - t) * h * 0.35 + 2 * (1 - t) * t * h * 0.08 + t * t * h * 0.42;
      g.strokeStyle = '#d8c9a8'; g.lineWidth = 10;
      g.beginPath(); g.moveTo(20, h * 0.35); g.quadraticCurveTo(w * 0.5, h * 0.08, w - 20, h * 0.42); g.stroke();
      for (let i = 0; i < 7; i++) {
        const t = (i + 0.5) / 7, x = 20 + t * (w - 40), y = spineY(t);
        [-1, 1].forEach((s) => {
          g.strokeStyle = '#f1e6cc'; g.lineWidth = 7;
          g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * 40, y + (h - y) * 0.25, x + s * 18, h - 8); g.stroke();
          g.strokeStyle = 'rgba(120,85,55,0.45)'; g.lineWidth = 2;
          g.beginPath(); g.moveTo(x + 3, y + 3); g.quadraticCurveTo(x + s * 40 + 3, y + (h - y) * 0.25 + 3, x + s * 18 + 3, h - 8); g.stroke();
        });
      }
    });
  }

  function pylon() { // firewall pylon with a glowing crystal
    return mk(80, 280, (g, w, h) => {
      const gl = g.createRadialGradient(w / 2, h * 0.17, 2, w / 2, h * 0.17, w * 0.5);
      gl.addColorStop(0, 'rgba(160,255,255,0.95)'); gl.addColorStop(1, 'rgba(0,200,255,0)');
      g.fillStyle = gl; g.fillRect(0, 0, w, h * 0.4);
      poly(g, [[w * 0.3, h], [w * 0.38, h * 0.3], [w * 0.62, h * 0.3], [w * 0.7, h]]);
      const mg = g.createLinearGradient(0, 0, w, 0);
      mg.addColorStop(0, '#5a4e6a'); mg.addColorStop(1, '#1d1824');
      g.fillStyle = mg; g.fill();
      g.fillStyle = '#36f1ff';
      for (let y = h * 0.4; y < h * 0.95; y += h * 0.12) g.fillRect(w * 0.37, y, w * 0.26, 3);
      poly(g, [[w / 2, h * 0.03], [w * 0.74, h * 0.17], [w / 2, h * 0.31], [w * 0.26, h * 0.17]]);
      const cg = g.createLinearGradient(0, 0, w, h * 0.3);
      cg.addColorStop(0, '#f0ffff'); cg.addColorStop(1, '#00b8ff');
      g.fillStyle = cg; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#2b2433'; g.fillRect(w * 0.18, h * 0.95, w * 0.64, h * 0.05);
    });
  }

  function obelisk(seed) { // ancient stone slab carved with glowing data glyphs
    return mk(100, 320, (g, w, h) => {
      const r = rng(seed);
      g.save();
      poly(g, [[w * 0.12, h], [w * 0.2, h * 0.14], [w / 2, h * 0.02], [w * 0.8, h * 0.14], [w * 0.88, h]]);
      const gr = g.createLinearGradient(0, 0, w, 0);
      gr.addColorStop(0, '#3e3349'); gr.addColorStop(1, '#0f0c14');
      g.fillStyle = gr; g.fill(); g.clip();
      g.shadowColor = '#00f0ff'; g.shadowBlur = 8; g.fillStyle = '#6ff';
      for (let y = h * 0.2; y < h * 0.9; y += 14) {
        let x = w * 0.28;
        while (x < w * 0.7) { const len = 4 + r() * 12; if (r() > 0.3) g.fillRect(x, y, len, 4); x += len + 4; }
      }
      g.restore();
    });
  }

  function dish() { // listening-post antenna dish
    return mk(220, 230, (g, w, h) => {
      g.strokeStyle = '#4a4252'; g.lineWidth = 8;
      g.beginPath(); g.moveTo(w * 0.5, h * 0.55); g.lineTo(w * 0.3, h); g.moveTo(w * 0.5, h * 0.55); g.lineTo(w * 0.7, h); g.stroke();
      g.save(); g.translate(w * 0.5, h * 0.42); g.rotate(-0.35);
      g.beginPath(); g.ellipse(0, 0, w * 0.42, h * 0.3, 0, 0, Math.PI * 2);
      const dg = g.createLinearGradient(-w * 0.4, 0, w * 0.4, 0);
      dg.addColorStop(0, '#f2ede4'); dg.addColorStop(1, '#8d877d');
      g.fillStyle = dg; g.fill(); g.strokeStyle = '#5b5560'; g.lineWidth = 4; g.stroke();
      g.strokeStyle = '#3a3440'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(-w * 0.3, -h * 0.15); g.lineTo(w * 0.05, -h * 0.02); g.lineTo(w * 0.3, -h * 0.15); g.stroke();
      g.fillStyle = '#ff4040'; g.beginPath(); g.arc(w * 0.05, -h * 0.02, 6, 0, Math.PI * 2); g.fill();
      g.restore();
    });
  }

  function sign(lines, accent) { // trackside billboard with a security slogan
    return mk(300, 170, (g, w, h) => {
      g.fillStyle = '#3a3040';
      g.fillRect(w * 0.15, h * 0.6, 12, h * 0.4); g.fillRect(w * 0.85 - 12, h * 0.6, 12, h * 0.4);
      rr(g, 8, 8, w - 16, h * 0.62, 10);
      g.fillStyle = '#160f1f'; g.fill(); g.strokeStyle = accent; g.lineWidth = 5; g.stroke();
      g.fillStyle = accent; g.shadowColor = accent; g.shadowBlur = 10;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const size = lines.length > 1 ? 30 : 36;
      g.font = '900 ' + size + 'px ' + FONT;
      lines.forEach((t, i) => {
        const y = 8 + h * 0.31 + (i - (lines.length - 1) / 2) * (size + 6);
        g.fillText(t, w / 2, y, w - 40);
      });
    });
  }

  function gate() { // firewall checkpoint arch spanning the track
    return mk(800, 420, (g, w, h) => {
      const pw = 90, barH = h * 0.2;
      const fg = g.createLinearGradient(0, barH, 0, h);
      fg.addColorStop(0, 'rgba(0,240,255,0.38)'); fg.addColorStop(1, 'rgba(0,240,255,0.04)');
      g.fillStyle = fg; g.fillRect(pw, barH, w - 2 * pw, h - barH);
      g.fillStyle = 'rgba(170,255,255,0.14)';
      for (let y = barH + 6; y < h; y += 14) g.fillRect(pw, y, w - 2 * pw, 2);
      [0, w - pw].forEach((x) => {
        const pg = g.createLinearGradient(x, 0, x + pw, 0);
        pg.addColorStop(0, '#4a3f58'); pg.addColorStop(1, '#15101c');
        g.fillStyle = pg; g.fillRect(x, 0, pw, h);
        g.fillStyle = '#36f1ff';
        g.fillRect(x + (x ? 6 : pw - 12), barH, 6, h - barH);
        for (let y = barH + 30; y < h - 20; y += 50) { g.beginPath(); g.arc(x + pw / 2, y, 7, 0, Math.PI * 2); g.fill(); }
      });
      g.fillStyle = '#1a1424'; g.fillRect(0, 0, w, barH);
      g.strokeStyle = '#36f1ff'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, barH - 6);
      g.fillStyle = '#9ffcff'; g.shadowColor = '#00f0ff'; g.shadowBlur = 16;
      g.font = '900 44px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('FIREWALL CHECKPOINT', w / 2, barH / 2 + 2, w - 60);
    });
  }

  // ---------- karts (rear view, hover-skimmers) ----------
  function kart(body, accent, label) {
    return mk(200, 130, (g, w, h) => {
      g.fillStyle = 'rgba(40,15,10,0.38)';
      g.beginPath(); g.ellipse(w / 2, h - 9, w * 0.47, 9, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#1b1622';
      g.fillRect(w * 0.3, h * 0.14, 8, h * 0.3); g.fillRect(w * 0.7 - 8, h * 0.14, 8, h * 0.3);
      rr(g, w * 0.06, h * 0.05, w * 0.88, h * 0.13, 6); g.fill();
      g.fillStyle = accent; g.fillRect(w * 0.1, h * 0.09, w * 0.8, h * 0.04);
      g.fillStyle = '#f4efe6'; g.beginPath(); g.arc(w / 2, h * 0.38, h * 0.15, 0, Math.PI * 2); g.fill();
      g.fillStyle = accent; g.fillRect(w / 2 - 4, h * 0.23, 8, h * 0.26);
      poly(g, [[w * 0.1, h * 0.88], [w * 0.18, h * 0.46], [w * 0.82, h * 0.46], [w * 0.9, h * 0.88]]);
      const bg = g.createLinearGradient(0, h * 0.46, 0, h * 0.88);
      bg.addColorStop(0, mix(body, '#ffffff', 0.3)); bg.addColorStop(1, mix(body, '#000000', 0.35));
      g.fillStyle = bg; g.fill();
      rr(g, w * 0.38, h * 0.52, w * 0.24, h * 0.16, 4); g.fillStyle = '#f4efe6'; g.fill();
      g.fillStyle = '#1b1622'; g.font = '900 ' + Math.round(h * 0.12) + 'px ' + FONT;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, w / 2, h * 0.605, w * 0.22);
      [w * 0.2, w * 0.8].forEach((cx) => {
        rr(g, cx - w * 0.12, h * 0.56, w * 0.24, h * 0.3, 10); g.fillStyle = '#231d2b'; g.fill();
        g.beginPath(); g.arc(cx, h * 0.71, h * 0.1, 0, Math.PI * 2);
        g.fillStyle = '#0c0a10'; g.fill(); g.lineWidth = 3; g.strokeStyle = accent; g.stroke();
      });
      g.fillStyle = accent; g.fillRect(w * 0.32, h * 0.8, w * 0.36, h * 0.04);
    });
  }

  // ---------- parallax background layers (seamless tiles) ----------
  function duneLayer(w, h, seed, o) {
    return mk(w, h, (g) => {
      const r = rng(seed);
      const waves = o.ks.map((k, i) => ({ k, a: (o.amp / (1 + i * 0.8)) * (0.6 + r() * 0.4), p: r() * Math.PI * 2 }));
      const Y = (x) => o.base - waves.reduce((s, v) => s + v.a * Math.sin((2 * Math.PI * v.k * x) / w + v.p), 0);
      if (o.extra) o.extra(g, w, h, Y);
      for (let x = 0; x < w; x += 2) {
        const y = Y(x), slope = (Y(x + 2) - y) / 2;
        g.fillStyle = mix(o.light, o.dark, Math.max(0, Math.min(1, 0.5 + slope * o.contrast)));
        g.fillRect(x, y, 2, h - y);
      }
      if (o.haze) {
        g.globalCompositeOperation = 'source-atop';
        const hg = g.createLinearGradient(0, 0, 0, h);
        hg.addColorStop(0, o.haze); hg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = hg; g.fillRect(0, 0, w, h);
        g.globalCompositeOperation = 'source-over';
      }
    });
  }

  function citadel(g, w, h, Y) { // a distant data-citadel on the horizon
    const cx = w * 0.3, base = Y(cx) + 14;
    const towers = [[-64, 0.42, 16], [-34, 0.7, 22], [0, 0.95, 28], [36, 0.62, 20], [64, 0.38, 14]];
    g.fillStyle = '#8f5d5f';
    towers.forEach(([dx, ht, tw]) => {
      const th = ht * h * 0.55, x = cx + dx - tw / 2;
      g.fillRect(x, base - th, tw, th);
      poly(g, [[x, base - th], [x + tw / 2, base - th - tw * 1.2], [x + tw, base - th]]); g.fill();
    });
    g.fillStyle = '#8ff'; g.shadowColor = '#0ff'; g.shadowBlur = 6;
    towers.forEach(([dx, ht]) => {
      const th = ht * h * 0.55;
      for (let y = base - th + 12; y < base - 6; y += 16) g.fillRect(cx + dx - 2, y, 4, 4);
    });
    g.shadowBlur = 0;
    const dx2 = w * 0.74, b2 = Y(dx2) + 10; // small antenna farm
    g.strokeStyle = '#8f5d5f'; g.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const x = dx2 + i * 26;
      g.beginPath(); g.moveTo(x, b2); g.lineTo(x, b2 - 40 - i * 6); g.stroke();
      g.beginPath(); g.arc(x, b2 - 46 - i * 6, 9, Math.PI * 0.9, Math.PI * 2.1); g.stroke();
    }
  }

  // ---------- public build ----------
  ART.build = function () {
    const S = {};
    S.spires = [1, 2, 3, 4].map((s) => ({ img: spire(s * 11), w: 700, collide: true }));
    S.mesas = [5, 6].map((s) => ({ img: mesa(s * 7), w: 2600, collide: false }));
    S.boulders = [7, 8, 9].map((s) => ({ img: boulder(s * 5), w: 520, collide: true }));
    S.ribs = { img: ribs(), w: 2200, collide: false };
    S.pylon = { img: pylon(), w: 260, collide: true };
    S.obelisks = [10, 11].map((s) => ({ img: obelisk(s), w: 420, collide: true }));
    S.dish = { img: dish(), w: 900, collide: false };
    S.gate = { img: gate(), w: 2000 * 2.7, collide: false, center: true };
    const slogans = [
      [['PATCH', 'EARLY'], '#36f1ff'], [['USE', 'MFA'], '#f2b46a'], [['THINK', 'BEFORE U CLICK'], '#ff6b6b'],
      [['BACKUP', '3 · 2 · 1'], '#43e97b'], [['VERIFY THE', 'SENDER'], '#36f1ff'], [['LONG', 'PASSPHRASES'], '#f2b46a'],
      [['REPORT', 'PHISHING'], '#ff6b6b'], [['LEAST', 'PRIVILEGE'], '#c77dff'],
    ];
    S.signs = slogans.map(([l, c]) => ({ img: sign(l, c), w: 1300, collide: true }));
    S.checkpointSign = { img: sign(['CHECKPOINT', 'AHEAD'], '#36f1ff'), w: 1300, collide: true };
    ART.sprites = S;

    ART.player = kart('#e9edf2', '#36f1ff', 'DEF');
    ART.rivals = [
      { name: 'PHISHER', color: '#ff5a5f', accent: '#ffd1d1', label: 'PHI' },
      { name: 'RANSOMRAX', color: '#9b5de5', accent: '#f15bb5', label: 'RNX' },
      { name: 'WORMLING', color: '#80b918', accent: '#d9ed92', label: 'WRM' },
      { name: 'BOTNET-9', color: '#f77f00', accent: '#fcbf49', label: 'B-9' },
      { name: 'ZERO-DAY', color: '#2b2d42', accent: '#ff00a8', label: '0-D' },
      { name: 'SPOOFER', color: '#ffd60a', accent: '#003566', label: 'SPF' },
    ].map((r) => Object.assign(r, { img: kart(r.color, r.accent, r.label) }));

    ART.layers = {
      far: duneLayer(2048, 360, 21, { base: 270, amp: 38, ks: [1, 2, 3, 5], light: '#e6ae86', dark: '#b97a62', contrast: 1.4, haze: 'rgba(250,200,150,0.35)', extra: citadel }),
      near: duneLayer(2048, 300, 42, { base: 200, amp: 70, ks: [1, 2, 4, 7], light: '#f5b86e', dark: '#b4663a', contrast: 1.3 }),
    };
    ART.stars = Array.from({ length: 70 }, (_, i) => { const r = rng(900 + i); return { x: r(), y: r() * 0.3, a: 0.2 + r() * 0.6 }; });
  };
})();

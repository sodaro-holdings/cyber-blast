// Canvas-drawn textures for the office: screens, notes, whiteboard, signs, skyline.
import * as THREE from 'three';

function cv(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function text(g, s, x, y, size, color, font, align) {
  g.font = (font || '600 ') + size + 'px ' + (font && font.includes('mono') ? '' : 'Inter, Arial, sans-serif');
  if (font && font.includes('mono')) g.font = size + 'px "Share Tech Mono", Menlo, monospace';
  g.fillStyle = color; g.textAlign = align || 'left'; g.fillText(s, x, y);
}
function hand(g, s, x, y, size, color) { g.font = size + 'px "Comic Sans MS", "Marker Felt", "Segoe Print", cursive'; g.fillStyle = color; g.textAlign = 'left'; g.fillText(s, x, y); }

export const T = {
  carpet: () => { const t = cv(256, 256, (g) => { g.fillStyle = '#2a3140'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2500; i++) { g.fillStyle = Math.random() < 0.5 ? '#323a4c' : '#252b38'; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); } g.strokeStyle = '#3a4458'; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(20, 15); return t; },
  ceiling: () => { const t = cv(256, 256, (g) => { g.fillStyle = '#c8ccd4'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#a8aeb8'; g.lineWidth = 3; g.strokeRect(0, 0, 256, 256); g.strokeRect(128, 0, 0.1, 256); g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.moveTo(0, 128); g.lineTo(256, 128); g.stroke(); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(20, 15); return t; },
  skyline: () => cv(1024, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#05081a'); grd.addColorStop(1, '#2a1a4a'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { const bw = 20 + Math.random() * 50, bh = 50 + Math.random() * 180, x = Math.random() * w; g.fillStyle = ['#0e1430', '#131a3a', '#0a0f24'][i % 3]; g.fillRect(x, h - bh, bw, bh); for (let y = h - bh + 6; y < h - 4; y += 9) for (let xx = x + 4; xx < x + bw - 4; xx += 7) if (Math.random() < 0.35) { g.fillStyle = Math.random() < 0.15 ? '#ff4fd8' : Math.random() < 0.3 ? '#5ff0ff' : '#ffd88a'; g.fillRect(xx, y, 3, 4); } }
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(95,240,255,.6)'; g.fillRect(Math.random() * w, 40 + Math.random() * 60, 60, 2); }
  }),
  sign: (company) => cv(1024, 192, (g, w, h) => { g.fillStyle = '#0a0f1c'; g.fillRect(0, 0, w, h); g.shadowColor = '#5ff0ff'; g.shadowBlur = 24; text(g, company.toUpperCase(), w / 2, 110, 74, '#5ff0ff', '800 ', 'center'); g.shadowBlur = 0; text(g, 'SECURE OPERATIONS · FLOOR 3', w / 2, 160, 30, '#ff7ae0', '600 ', 'center'); }),
  poster: (title, sub, col) => cv(256, 360, (g, w, h) => { g.fillStyle = '#101830'; g.fillRect(0, 0, w, h); g.fillStyle = col; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10); text(g, title, w / 2, 160, 34, col, '800 ', 'center'); text(g, sub, w / 2, 210, 18, '#c8d4f0', '500 ', 'center'); g.strokeStyle = col; g.lineWidth = 4; g.beginPath(); g.arc(w / 2, 80, 36, 0, 7); g.stroke(); }),
  screenLocked: () => cv(512, 320, (g, w, h) => { const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#1a2a6a'); grd.addColorStop(1, '#4a1a6a'); g.fillStyle = grd; g.fillRect(0, 0, w, h); text(g, '09:41', w / 2, 140, 72, '#fff', '300 ', 'center'); text(g, '🔒 Locked', w / 2, 200, 26, '#d8e0ff', '500 ', 'center'); }),
  screenUnlocked: () => cv(512, 320, (g, w, h) => {
    g.fillStyle = '#1c2230'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b3446'; g.fillRect(0, 0, w, 28); text(g, 'Inbox · j.ortiz@halcyongrid.example', 10, 19, 14, '#fff');
    for (let i = 0; i < 7; i++) { g.fillStyle = i === 1 ? '#2a4a7a' : '#232b3c'; g.fillRect(8, 36 + i * 30, 200, 26); text(g, ['Q4 forecast - FINAL', 'RE: Wire approval', 'Benefits update', 'Lunch?', 'Vendor invoice', 'All hands', 'Badge photo'][i], 14, 54 + i * 30, 13, '#dfe6f5'); }
    g.fillStyle = '#f4f6fa'; g.fillRect(220, 36, 284, 276); g.fillStyle = '#1f7a3a'; g.fillRect(220, 36, 284, 22); text(g, 'Finance_Q4.xlsx', 228, 52, 13, '#fff');
    g.strokeStyle = '#c8ccd4'; for (let r = 0; r < 12; r++) for (let c = 0; c < 4; c++) { g.strokeRect(220 + c * 71, 58 + r * 21, 71, 21); if (r && c) text(g, '$' + Math.floor(Math.random() * 90 + 10) + ',' + Math.floor(Math.random() * 900 + 100), 224 + c * 71, 73 + r * 21, 11, '#222'); }
  }),
  screenRdp: () => cv(512, 320, (g, w, h) => { g.fillStyle = '#0a3a7a'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8eef8'; g.fillRect(0, 0, w, 26); text(g, 'SRV-FIN-01 · Remote Desktop · Administrator', 10, 18, 13, '#123'); g.fillStyle = '#0c4a9a'; g.fillRect(30, 60, 220, 160); text(g, 'Server Manager', 40, 84, 16, '#fff'); for (let i = 0; i < 5; i++) text(g, ['● AD DS', '● File Services', '● SQL Server', '● Finance App', '● Backups'][i], 46, 112 + i * 22, 13, '#bfe0ff'); g.fillStyle = '#111'; g.fillRect(270, 60, 220, 160); text(g, 'C:\\> whoami', 280, 84, 13, '#5f5', 'mono'); text(g, 'hgs\\admin.it', 280, 104, 13, '#5f5', 'mono'); }),
  screenCode: () => cv(512, 320, (g, w, h) => { g.fillStyle = '#0d1117'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { g.fillStyle = ['#ff7b72', '#79c0ff', '#d2a8ff', '#a5d6ff', '#7ee787'][i % 5]; g.fillRect(14 + (i % 3) * 20, 14 + i * 18, 60 + Math.random() * 300, 8); } }),
  kiosk: () => cv(320, 512, (g, w, h) => { g.fillStyle = '#081020'; g.fillRect(0, 0, w, h); g.strokeStyle = '#5ff0ff'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); text(g, 'SECURITY', w / 2, 120, 40, '#5ff0ff', '800 ', 'center'); text(g, 'AWARENESS', w / 2, 168, 40, '#5ff0ff', '800 ', 'center'); text(g, 'KIOSK', w / 2, 216, 40, '#ff7ae0', '800 ', 'center'); text(g, 'Press E for', w / 2, 330, 24, '#d8e0f0', '500 ', 'center'); text(g, "this week's challenge", w / 2, 362, 24, '#d8e0f0', '500 ', 'center'); }),
  sticky: () => cv(256, 256, (g, w, h) => { g.fillStyle = '#ffe94a'; g.fillRect(0, 0, w, h); hand(g, 'VPN:', 24, 70, 38, '#1a2a8a'); hand(g, 'j.ortiz', 24, 128, 38, '#1a2a8a'); hand(g, 'Summer2026!', 14, 190, 38, '#1a2a8a'); }),
  fridgeNote: () => cv(320, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); hand(g, 'STAFF Wi-Fi', 20, 56, 32, '#c0182a'); hand(g, 'HGS-Staff', 20, 112, 34, '#111'); hand(g, 'Halcyon#2026', 20, 166, 34, '#111'); hand(g, "(don't share w/ guests!)", 16, 220, 22, '#555'); }),
  label: () => cv(512, 128, (g, w, h) => { g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, w, h); text(g, 'CORE-SW-01  mgmt 10.0.0.2', 16, 50, 30, '#111', 'mono'); text(g, 'admin / admin', 16, 100, 34, '#c0182a', 'mono'); }),
  paper: (title) => cv(256, 340, (g, w, h) => { g.fillStyle = '#fafaf6'; g.fillRect(0, 0, w, h); text(g, 'CONFIDENTIAL', w / 2, 40, 24, '#c0182a', '800 ', 'center'); text(g, title, w / 2, 72, 17, '#222', '700 ', 'center'); for (let i = 0; i < 14; i++) { g.fillStyle = '#bbb'; g.fillRect(24, 96 + i * 16, 120 + Math.random() * 90, 6); } }),
  badge: () => cv(256, 384, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#0a2a5a'; g.fillRect(0, 0, w, 80); text(g, 'HALCYON GRID', w / 2, 50, 26, '#5ff0ff', '800 ', 'center'); g.fillStyle = '#c8d0e0'; g.fillRect(64, 104, 128, 140); g.fillStyle = '#8a94a8'; g.beginPath(); g.arc(128, 160, 34, 0, 7); g.fill(); g.fillRect(84, 200, 88, 44); text(g, 'A. Whitfield', w / 2, 290, 26, '#111', '700 ', 'center'); text(g, 'Chief Financial Officer', w / 2, 324, 18, '#444', '500 ', 'center'); }),
  usb: () => cv(256, 128, (g, w, h) => { g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, w, h); hand(g, 'Bonus Plan', 20, 56, 34, '#c0182a'); hand(g, '2027', 70, 104, 36, '#c0182a'); }),
  visitorLog: () => cv(256, 340, (g, w, h) => { g.fillStyle = '#fbfbf4'; g.fillRect(0, 0, w, h); text(g, 'VISITOR LOG', w / 2, 34, 22, '#222', '800 ', 'center'); const names = ['M. Chen → CFO', 'R. Patel → Legal', 'K. Osei → IT', 'L. Novak → HR', 'D. Ruiz → CFO']; names.forEach((n, i) => { hand(g, n, 18, 80 + i * 44, 22, '#1a2a8a'); g.fillStyle = '#ccc'; g.fillRect(14, 88 + i * 44, 228, 1); }); }),
  whiteboard: () => cv(1024, 600, (g, w, h) => {
    g.fillStyle = '#fdfdfb'; g.fillRect(0, 0, w, h);
    const box = (x, y, bw, bh, lines, col) => { g.strokeStyle = col; g.lineWidth = 4; g.strokeRect(x, y, bw, bh); lines.forEach((l, i) => hand(g, l, x + 12, y + 36 + i * 32, 26, col)); };
    hand(g, 'NETWORK v3 (draft) - do not erase!', 30, 50, 34, '#c0182a');
    box(420, 80, 220, 80, ['Internet / ISP'], '#333');
    box(420, 210, 220, 90, ['FW-01', '10.0.0.1'], '#1a4ac0');
    box(420, 350, 220, 90, ['CORE-SW', '10.0.0.2'], '#1a4ac0');
    box(80, 470, 300, 110, ['VLAN 10 Users', '10.10.0.0/24'], '#1a8a3a');
    box(640, 450, 340, 130, ['VLAN 20 Servers', '10.20.0.0/24', 'DC01 .10  FIN-01 .25'], '#1a8a3a');
    g.strokeStyle = '#333'; g.lineWidth = 3; g.beginPath(); g.moveTo(530, 160); g.lineTo(530, 210); g.moveTo(530, 300); g.lineTo(530, 350); g.moveTo(480, 440); g.lineTo(240, 470); g.moveTo(590, 440); g.lineTo(800, 450); g.stroke();
    hand(g, 'Guest WiFi: HGS-Guest / Welcome2026', 30, 130, 26, '#7a2ac0');
    hand(g, 'TODO: VPN MFA rollout Q3??', 30, 180, 28, '#c0182a');
    hand(g, 'Firewall allows RDP from VLAN10 (fix!)', 30, 380, 24, '#c06a1a');
  }),
};

// Builds the virtual office: 40 m x 30 m floor with lobby, open office, conference room,
// break room, server room and executive office.
import * as THREE from 'three';
import { T } from './textures.js';
import { COMPANY } from './data.js';

const H = 3.2, TH = 0.2;

export function buildOffice(scene, quality) {
  const colliders = [], blockers = [], hotspots = {}, anims = [];
  const M = {
    wall: new THREE.MeshStandardMaterial({ color: 0xc4c7cf, roughness: 0.88 }),
    wallDark: new THREE.MeshStandardMaterial({ color: 0x2a3142, roughness: 0.7 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, depthWrite: false }),
    frame: new THREE.MeshStandardMaterial({ color: 0x1a1f2c, metalness: 0.6, roughness: 0.4 }),
    desk: new THREE.MeshStandardMaterial({ color: 0xd2ccbf, roughness: 0.55 }),
    deskLeg: new THREE.MeshStandardMaterial({ color: 0x3a4050, metalness: 0.7, roughness: 0.3 }),
    chair: new THREE.MeshStandardMaterial({ color: 0x1e2433, roughness: 0.8 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x14171f, roughness: 0.5, metalness: 0.3 }),
    neonC: new THREE.MeshBasicMaterial({ color: 0x5ff0ff }),
    neonM: new THREE.MeshBasicMaterial({ color: 0xff4fd8 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x6a4a32, roughness: 0.7 }),
    plant: new THREE.MeshStandardMaterial({ color: 0x2f8a4a, roughness: 0.9 }),
    pot: new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.6 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xb8c0cc, metalness: 0.8, roughness: 0.3 }),
    sofa: new THREE.MeshStandardMaterial({ color: 0x3a4a7a, roughness: 0.9 }),
  };
  const tex = (t, emissive) => emissive ? new THREE.MeshBasicMaterial({ map: t }) : new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 });

  function box(w, h, d, mat, x, y, z, opt = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (opt.ry) m.rotation.y = opt.ry;
    m.castShadow = false; m.receiveShadow = false;
    scene.add(m);
    if (opt.solid) { colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, mesh: m }); }
    if (opt.block) blockers.push(m);
    return m;
  }
  function plane(w, h, mat, x, y, z, ry = 0, rx = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z); m.rotation.y = ry; m.rotation.x = rx; scene.add(m); return m;
  }
  // Axis-aligned wall with door gaps. Glass walls are solid but see-through.
  function wallX(x, z1, z2, gaps = [], mat = M.wall) {
    let z = z1; const segs = [];
    [...gaps].sort((a, b) => a[0] - b[0]).forEach(([a, b]) => { if (a > z) segs.push([z, a]); z = b; });
    if (z < z2) segs.push([z, z2]);
    segs.forEach(([a, b]) => { box(TH, H, b - a, mat, x, H / 2, (a + b) / 2, { solid: true, block: mat !== M.glass }); if (mat === M.glass) { box(0.06, H, 0.06, M.frame, x, H / 2, a); box(0.06, H, 0.06, M.frame, x, H / 2, b); } else trim(x, (a + b) / 2, TH + 0.02, b - a); });
    gaps.forEach(([a, b]) => box(TH + 0.04, 0.4, b - a, mat === M.glass ? M.frame : M.wall, x, H - 0.2, (a + b) / 2, { block: true }));
  }
  function wallZ(z, x1, x2, gaps = [], mat = M.wall) {
    let x = x1; const segs = [];
    [...gaps].sort((a, b) => a[0] - b[0]).forEach(([a, b]) => { if (a > x) segs.push([x, a]); x = b; });
    if (x < x2) segs.push([x, x2]);
    segs.forEach(([a, b]) => { box(b - a, H, TH, mat, (a + b) / 2, H / 2, z, { solid: true, block: mat !== M.glass }); if (mat !== M.glass) trim((a + b) / 2, z, b - a, TH + 0.02); });
    gaps.forEach(([a, b]) => box(b - a, 0.4, TH + 0.04, M.wall, (a + b) / 2, H - 0.2, z, { block: true }));
  }
  function trim(x, z, w, d) { box(w, 0.04, d, M.neonC, x, 0.12, z); }

  // ---------- shell ----------
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.MeshStandardMaterial({ map: T.carpet(), roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const lobbyFloor = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), new THREE.MeshStandardMaterial({ color: 0x8a90a0, roughness: 0.25, metalness: 0.2 }));
  lobbyFloor.rotation.x = -Math.PI / 2; lobbyFloor.position.set(-13, 0.005, 10); scene.add(lobbyFloor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.MeshStandardMaterial({ map: T.ceiling(), roughness: 1 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = H; scene.add(ceil);
  // ceiling light panels
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xf4f8ff });
  for (let x = -17; x <= 17; x += 5) for (let z = -12; z <= 12; z += 5) plane(1.2, 0.6, lightMat, x, H - 0.01, z, 0, Math.PI / 2);
  // outer walls: windows with night skyline on north and east
  const sky = T.skyline(); const skyMat = new THREE.MeshBasicMaterial({ map: sky });
  wallZ(15, -20, 20, [[-19, -17.6]]); // south (exit door gap in lobby)
  wallX(-20, -15, 15);
  // north + east: window walls
  box(40, 0.9, TH, M.wall, 0, 0.45, -15, { solid: true, block: true }); box(40, 0.5, TH, M.wall, 0, H - 0.25, -15, { block: true });
  plane(40, 1.8, skyMat, 0, 1.8, -15.15); for (let x = -20; x <= 20; x += 2.5) box(0.08, H, 0.12, M.frame, x, H / 2, -15);
  box(TH, 0.9, 30, M.wall, 20, 0.45, 0, { solid: true, block: true }); box(TH, 0.5, 30, M.wall, 20, H - 0.25, 0, { block: true });
  plane(30, 1.8, skyMat, 20.15, 1.8, 0, -Math.PI / 2); for (let z = -15; z <= 15; z += 2.5) box(0.12, H, 0.08, M.frame, 20, H / 2, z);
  colliders.push({ minX: -20, maxX: 20, minZ: -15.2, maxZ: -14.9 }, { minX: 19.9, maxX: 20.2, minZ: -15, maxZ: 15 });

  // ---------- interior walls ----------
  wallZ(5, -20, -6);                                   // lobby | conference
  wallX(-6, 5, 15, [[9, 11]]);                          // lobby | open office (badge door)
  wallX(-6, -15, -2);                                   // conference | break room (solid)
  wallX(-6, -2, 5, [[1.2, 2.8]], M.glass);              // conference glass wall with door
  wallZ(-2, -6, 20, [[-2, 0], [7, 8.6], [15, 16.6]]);   // north rooms
  wallX(4, -15, -2); wallX(12, -15, -2);

  // badge door (glass slider) + reader
  const badgeDoor = box(0.08, H - 0.4, 2, M.glass, -6, (H - 0.4) / 2, 10, { solid: true });
  box(0.04, H - 0.4, 0.06, M.frame, -6, (H - 0.4) / 2, 9.02); box(0.04, H - 0.4, 0.06, M.frame, -6, (H - 0.4) / 2, 10.98);
  const reader = box(0.06, 0.22, 0.14, M.dark, -6.14, 1.25, 8.6); const readerLed = box(0.02, 0.05, 0.05, new THREE.MeshBasicMaterial({ color: 0xff3a3a }), -6.18, 1.32, 8.6);
  const doors = {
    badgeDoor: { open: false, t: 0, mesh: badgeDoor, led: readerLed, collider: colliders[colliders.length - 1] },
  };
  anims.push((dt) => { const d = doors.badgeDoor; if (d.open && d.t < 1) { d.t = Math.min(1, d.t + dt * 1.2); d.mesh.position.z = 10 + d.t * 1.9; d.led.material.color.set(0x3aff7a); if (d.t >= 1) d.collider.minZ = d.collider.maxZ = 999; } });

  // ---------- lobby ----------
  plane(7, 1.3, tex(T.sign(COMPANY), true), -13, 2.2, 5.12);
  box(4, 1.1, 0.8, M.wallDark, -13, 0.55, 7.6, { solid: true, block: true }); box(4.1, 0.05, 0.9, M.neonC, -13, 1.12, 7.6); box(4, 0.08, 0.6, M.desk, -13, 1.16, 7.4);
  const log = plane(0.3, 0.4, tex(T.visitorLog()), -12.2, 1.21, 7.45, 0, -Math.PI / 2); log.rotation.z = 0.2;
  box(0.5, 0.35, 0.05, M.dark, -13.6, 1.38, 7.55); // reception monitor
  // sofa + jack
  box(3, 0.45, 0.9, M.sofa, -17, 0.32, 13.6, { solid: true }); box(3, 0.6, 0.25, M.sofa, -17, 0.75, 14.15);
  box(0.12, 0.12, 0.02, M.pot, -15.3, 0.35, 14.88); const jackLed = box(0.03, 0.03, 0.02, new THREE.MeshBasicMaterial({ color: 0x3aff7a }), -15.27, 0.37, 14.87);
  hotspots.jack = { pos: new THREE.Vector3(-15.3, 0.4, 14.6), obj: jackLed };
  plantAt(-19.3, 6); plantAt(-7, 14.2);
  // exit door
  box(1.4, 2.4, 0.08, M.frame, -18.3, 1.2, 15.02); const exitSign = plane(0.8, 0.25, new THREE.MeshBasicMaterial({ color: 0x3aff7a }), -18.3, 2.65, 14.88, Math.PI);
  anims.push((dt, t) => { exitSign.material.color.setHSL(0.36, 1, 0.45 + Math.sin(t * 3) * 0.08); });

  // ---------- open office desks ----------
  const deskCols = [-2.5, 1.5, 5.5, 9.5, 13.5], deskRows = [4.2, 9.6];
  let n = 0; const deskScreens = [];
  deskRows.forEach((dz) => deskCols.forEach((dx) => { n++; deskScreens.push(desk(dx, dz, n)); }));
  // IT desk
  const itScreen = desk(17.4, 5.5, 'IT', T.screenRdp());
  hotspots.rdp = { pos: new THREE.Vector3(17.4, 1.1, 5.5), obj: itScreen };
  // print station
  box(1, 1, 0.8, M.wallDark, 18.6, 0.5, 13.4, { solid: true, block: true }); box(0.9, 0.25, 0.7, M.pot, 18.6, 1.12, 13.4);
  const prints = plane(0.28, 0.38, tex(T.paper('2027 Salary Review')), 18.6, 1.26, 13.2, 0, -Math.PI / 2);
  hotspots.printer = { pos: new THREE.Vector3(18.6, 1.2, 13.2), obj: prints };
  plantAt(19.2, 1); plantAt(-5.3, 14.3);
  // posters
  plane(0.9, 1.26, tex(T.poster('THINK', 'before you click', '#5ff0ff')), 0, 1.7, 14.88, Math.PI);
  plane(0.9, 1.26, tex(T.poster('LOCK IT', 'Win + L when you walk away', '#ff7ae0')), 8, 1.7, 14.88, Math.PI);
  plane(0.9, 1.26, tex(T.poster('ASK', 'Challenge unknown visitors', '#ffd166')), 16, 1.7, 14.88, Math.PI);

  // ---------- conference room ----------
  box(5, 0.08, 1.8, M.dark, -13, 0.76, -5, { solid: true }); box(0.3, 0.74, 0.3, M.deskLeg, -13, 0.37, -5);
  for (let i = 0; i < 4; i++) { chair(-15 + i * 1.4, -6.3, 0); chair(-15 + i * 1.4, -3.7, Math.PI); }
  const wb = plane(3.2, 1.88, tex(T.whiteboard()), -19.86, 1.6, -5, Math.PI / 2);
  box(0.06, 1.98, 3.3, M.steel, -19.92, 1.6, -5);
  hotspots.whiteboard = { pos: new THREE.Vector3(-19.4, 1.5, -5), obj: wb, far: 9 };
  box(0.1, 1.2, 2, M.dark, -6.6, 1.5, -10); // TV on wall facing west (inside conf)

  // ---------- break room ----------
  box(6, 0.92, 0.7, M.wallDark, -1, 0.46, -14.4, { solid: true, block: true }); box(6, 0.05, 0.75, M.desk, -1, 0.94, -14.4);
  box(0.9, 2, 0.75, M.steel, 3.2, 1, -14.4, { solid: true, block: true });
  const fridgeNote = plane(0.26, 0.2, tex(T.fridgeNote()), 3.2, 1.45, -14.01);
  hotspots.wifi = { pos: new THREE.Vector3(3.2, 1.4, -13.8), obj: fridgeNote };
  box(0.4, 0.45, 0.4, M.dark, -2.5, 1.18, -14.4); // coffee machine
  box(1.6, 0.06, 1.6, M.desk, -1, 0.74, -8.5, { solid: true }); box(0.15, 0.72, 0.15, M.deskLeg, -1, 0.36, -8.5);
  const usb = box(0.09, 0.02, 0.03, new THREE.MeshStandardMaterial({ map: T.usb() }), -0.8, 0.78, -8.3);
  hotspots.usb = { pos: new THREE.Vector3(-0.8, 0.8, -8.3), obj: usb };
  chair(-2, -8.5, Math.PI / 2); chair(0, -8.5, -Math.PI / 2);
  const kiosk = box(0.08, 1.6, 0.9, new THREE.MeshBasicMaterial({ map: T.kiosk() }), -5.85, 1.3, -8, { solid: true });
  kiosk.material = [M.dark, new THREE.MeshBasicMaterial({ map: T.kiosk() }), M.dark, M.dark, M.dark, M.dark];
  const kioskPos = new THREE.Vector3(-5.5, 1.2, -8);

  // ---------- server room ----------
  const serverFloor = new THREE.Mesh(new THREE.PlaneGeometry(8, 13), new THREE.MeshStandardMaterial({ color: 0x3a4050, roughness: 0.4, metalness: 0.4 }));
  serverFloor.rotation.x = -Math.PI / 2; serverFloor.position.set(8, 0.006, -8.5); scene.add(serverFloor);
  const leds = [];
  for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) {
    const rx = 6 + r * 4, rz = -13 + i * 2.2;
    box(0.9, 2.2, 1.1, M.dark, rx, 1.1, rz, { solid: true, block: true });
    for (let k = 0; k < 8; k++) { const led = box(0.02, 0.03, 0.03, new THREE.MeshBasicMaterial({ color: k % 3 ? 0x3aff7a : 0x5ff0ff }), rx + (r ? -0.46 : 0.46), 0.4 + k * 0.22, rz - 0.3 + (k % 4) * 0.2); leds.push(led); }
  }
  anims.push((dt, t) => leds.forEach((l, i) => (l.visible = Math.sin(t * (3 + (i % 5)) + i) > -0.3)));
  const sw = box(0.6, 0.12, 0.4, M.steel, 8, 1.3, -4.2, { solid: true }); box(0.8, 1.3, 0.5, M.dark, 8, 0.65, -4.2, { solid: true });
  const swLabel = plane(0.36, 0.09, tex(T.label()), 8, 1.3, -3.99);
  hotspots.switch = { pos: new THREE.Vector3(8, 1.3, -3.8), obj: swLabel };
  // propped door
  const sdoor = box(1.5, 2.4, 0.06, M.frame, 7.8, 1.2, -1.2, { ry: -1.2 }); box(0.12, 0.05, 0.08, new THREE.MeshStandardMaterial({ color: 0x222 }), 8.4, 0.03, -1.05);
  box(0.06, 0.2, 0.12, M.dark, 6.75, 1.25, -1.86); box(0.02, 0.05, 0.05, new THREE.MeshBasicMaterial({ color: 0x3aff7a }), 6.72, 1.3, -1.86);
  hotspots.serverdoor = { pos: new THREE.Vector3(7.8, 1, -1.4), obj: sdoor };
  plane(1.4, 0.3, new THREE.MeshBasicMaterial({ color: 0xff4f6a }), 7.8, 2.95, -1.88, 0);

  // ---------- executive office ----------
  box(2.2, 0.08, 1, M.wood, 16, 0.76, -10, { solid: true }); box(2.1, 0.7, 0.9, M.wood, 16, 0.38, -10);
  chair(16, -11.2, 0); box(0.45, 0.32, 0.05, M.dark, 15.6, 1.0, -10.3);
  const badge = plane(0.08, 0.12, tex(T.badge()), 16.6, 0.805, -9.85, 0, -Math.PI / 2);
  hotspots.badge = { pos: new THREE.Vector3(16.6, 0.85, -9.85), obj: badge };
  const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.45, 16, 1, true), M.steel); bin.position.set(17.6, 0.23, -9.3); scene.add(bin);
  const binPaper = plane(0.25, 0.25, tex(T.paper('Acquisition memo')), 17.6, 0.4, -9.3, 0, -Math.PI / 2); binPaper.rotation.z = 0.6;
  hotspots.trash = { pos: new THREE.Vector3(17.6, 0.4, -9.3), obj: binPaper };
  box(3, 1, 0.5, M.wood, 16, 0.5, -14.5, { solid: true }); plantAt(13, -14);
  plane(1.2, 0.8, tex(T.poster('Q4 TARGETS', 'Board only', '#ffd166')), 19.85, 1.7, -8, -Math.PI / 2);

  function plantAt(x, z) { box(0.45, 0.5, 0.45, M.pot, x, 0.25, z, { solid: true }); const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 0), M.plant); p.position.set(x, 0.85, z); scene.add(p); }
  function chair(x, z, ry) { const g = new THREE.Group(); const s = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.5), M.chair); s.position.y = 0.48; const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 0.07), M.chair); b.position.set(0, 0.78, -0.24); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.44), M.deskLeg); l.position.y = 0.23; g.add(s, b, l); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); }
  function desk(x, z, id, screenTex) {
    box(1.6, 0.05, 0.8, M.desk, x, 0.75, z, { solid: true });
    box(0.05, 0.73, 0.7, M.deskLeg, x - 0.75, 0.37, z); box(0.05, 0.73, 0.7, M.deskLeg, x + 0.75, 0.37, z);
    box(1.6, 0.45, 0.03, M.chair, x, 1.0, z - 0.42); // privacy panel
    box(0.06, 0.25, 0.06, M.dark, x, 0.9, z - 0.2);
    let st = screenTex;
    if (!st) st = id === 6 ? T.screenUnlocked() : (id % 3 === 0 ? T.screenCode() : T.screenLocked());
    const mon = box(0.62, 0.38, 0.03, M.dark, x, 1.15, z - 0.2);
    const scr = plane(0.58, 0.34, new THREE.MeshBasicMaterial({ map: st }), x, 1.15, z - 0.18);
    box(0.45, 0.02, 0.15, M.dark, x, 0.785, z + 0.1);
    chair(x, z + 0.75, Math.PI);
    if (id === 3) { const note = plane(0.08, 0.08, tex(T.sticky()), x + 0.3, 1.27, z - 0.175); hotspots.sticky = { pos: new THREE.Vector3(x + 0.25, 1.2, z - 0.1), obj: note }; }
    if (id === 6) { hotspots.laptop = { pos: new THREE.Vector3(x, 1.1, z - 0.1), obj: scr }; }
    if (id === 'IT') box(0.62, 0.38, 0.03, M.dark, x + 0.66, 1.15, z - 0.15, { ry: -0.3 });
    return scr;
  }

  // ---------- lights ----------
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a2f3a, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 0.5); sun.position.set(10, 20, 8); scene.add(sun);
  const accents = [[-13, 2.6, 9, 0x5ff0ff], [8, 2.6, -8, 0x3a8aff], [-13, 2.6, -5, 0xff7ae0], [6, 2.6, 8, 0xffffff]];
  if (quality !== 'low') accents.forEach(([x, y, z, c]) => { const l = new THREE.PointLight(c, 6, 12, 2); l.position.set(x, y, z); scene.add(l); });
  // neon floor strip guiding from lobby
  box(0.05, 0.02, 9.5, M.neonM, -19.5, 0.01, 10);

  return {
    colliders, blockers, hotspots, doors, kioskPos,
    exitPos: new THREE.Vector3(-18.3, 1, 14.4),
    npcSpots: { reception: [-13, 6.7, 0], tailgate: [-7.2, 11.6, -Math.PI / 2], breakchat: [-2.4, -13.4, Math.PI / 4], guard: [8, 7, Math.PI] },
    update(dt, t) { anims.forEach((a) => a(dt, t)); },
  };
}

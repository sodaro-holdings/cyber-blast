// Cyber Blast: Insider Access — procedural human characters.
// Built from lathe/capsule primitives with a real joint hierarchy (hips, knees, ankles,
// shoulders, elbows, wrists, neck), skin and fabric materials, faces that blink and look
// at you, and walk / idle / seated animation. No external model files.
import * as THREE from 'three';

const UP_LIMIT = 0.9;
let HQ = true;
export function setPeopleQuality(hq) { HQ = hq; }

const cap = (r, len) => new THREE.CapsuleGeometry(r, len, 6, HQ ? 14 : 8);
const sph = (r) => new THREE.SphereGeometry(r, HQ ? 28 : 14, HQ ? 20 : 10);
function fabric(c, rough = 0.86) {
  const col = new THREE.Color(c);
  return HQ ? new THREE.MeshPhysicalMaterial({ color: col, roughness: rough, sheen: 0.7, sheenRoughness: 0.75, sheenColor: col.clone().lerp(new THREE.Color(0xffffff), 0.35) })
    : new THREE.MeshStandardMaterial({ color: col, roughness: rough });
}
function skinMat(c) {
  return HQ ? new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.52, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xff9a80), clearcoat: 0.08, clearcoatRoughness: 0.55 })
    : new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 });
}
const hairMat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.05 });

// Torso silhouette (radius, height) from waist to collar; flattened front-to-back.
const TORSO = [[0.001, 0], [0.148, 0], [0.155, 0.07], [0.142, 0.19], [0.158, 0.31], [0.176, 0.42], [0.172, 0.49], [0.13, 0.545], [0.07, 0.575], [0.001, 0.58]];
const torsoGeo = (grow = 0) => new THREE.LatheGeometry(TORSO.map(([r, y]) => new THREE.Vector2(r > 0.01 ? r + grow : r, y)), HQ ? 32 : 16);

function add(parent, geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  m.castShadow = HQ; m.receiveShadow = HQ; parent.add(m); return m;
}
const grp = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

/**
 * look = { skin, hair, hairStyle: short|long|bun|buzz|curly|bald, top, topStyle: tee|shirt|blazer|hoodie|uniform,
 *          inner, pants, shoes, height, build, glasses, beard, lanyard, cap, tie }
 */
export function person(look) {
  const L = Object.assign({ skin: 0xc8957a, hair: 0x2a1a10, hairStyle: 'short', top: 0x34405a, topStyle: 'shirt', inner: 0xe8e8ee, pants: 0x22252e, shoes: 0x15161a, height: 1, build: 1 }, look);
  const root = new THREE.Group();
  const body = grp(root); body.scale.set(L.build, L.height, L.build);
  const skin = skinMat(L.skin), top = fabric(L.top), pants = fabric(L.pants, 0.9), shoes = new THREE.MeshStandardMaterial({ color: L.shoes, roughness: 0.35, metalness: 0.1 });
  const hair = hairMat(L.hair);
  const sleeveSkin = L.topStyle === 'tee';

  // pelvis + belt
  const hips = grp(body, 0, 0.94, 0);
  add(hips, sph(1), pants, 0, 0.0, 0, 0.165, 0.12, 0.11);
  add(hips, new THREE.CylinderGeometry(0.152, 0.152, 0.035, HQ ? 28 : 12), new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.4 }), 0, 0.05, 0, 1, 1, 0.68);

  // legs: hip -> knee -> ankle
  const legs = [-1, 1].map((s) => {
    const hip = grp(hips, s * 0.085, -0.02, 0);
    add(hip, cap(0.072, 0.32), pants, 0, -0.21, 0);
    const knee = grp(hip, 0, -0.44, 0);
    add(knee, cap(0.058, 0.34), pants, 0, -0.21, -0.005);
    const ankle = grp(knee, 0, -0.44, 0);
    const shoe = add(ankle, cap(0.048, 0.15), shoes, 0, -0.035, 0.055, 1.25, 1, 1); shoe.rotation.x = Math.PI / 2;
    add(ankle, new THREE.BoxGeometry(0.11, 0.018, 0.26), new THREE.MeshStandardMaterial({ color: 0xdedad0, roughness: 0.7 }), 0, -0.078, 0.05);
    return { hip, knee, ankle };
  });

  // spine + torso
  const spine = grp(hips, 0, 0.03, 0);
  const chest = add(spine, torsoGeo(0), L.topStyle === 'blazer' ? fabric(L.inner, 0.7) : top, 0, 0, 0, 1, 1, 0.62);
  if (L.topStyle === 'blazer' || L.topStyle === 'uniform') {
    // jacket shell over a shirt, with a V opening and lapels
    const jacket = add(spine, torsoGeo(0.012), top, 0, -0.03, 0, 1, 1.02, 0.64);
    const shirtV = new THREE.Shape(); shirtV.moveTo(-0.06, 0.53); shirtV.lineTo(0.06, 0.53); shirtV.lineTo(0, 0.28); shirtV.closePath();
    add(spine, new THREE.ShapeGeometry(shirtV), fabric(L.inner, 0.7), 0, 0, 0.119);
    [-1, 1].forEach((s) => { const lap = new THREE.Shape(); lap.moveTo(0, 0.53); lap.lineTo(s * 0.035, 0.535); lap.lineTo(s * 0.075, 0.38); lap.lineTo(s * 0.012, 0.29); lap.closePath(); add(spine, new THREE.ShapeGeometry(lap), top, s * 0.06, 0, 0.121).material.side = THREE.DoubleSide; });
    if (L.tie) add(spine, new THREE.BoxGeometry(0.03, 0.2, 0.008), fabric(L.tie, 0.5), 0, 0.42, 0.122);
    for (let i = 0; i < 2; i++) add(spine, sph(0.008), new THREE.MeshStandardMaterial({ color: 0x111111 }), 0.008, 0.25 - i * 0.08, 0.112);
    void jacket;
  }
  if (L.topStyle === 'hoodie') {
    const hood = add(spine, new THREE.TorusGeometry(0.085, 0.04, 10, 24), top, 0, 0.53, -0.04, 1.15, 1, 1); hood.rotation.x = Math.PI / 2.4;
    [-1, 1].forEach((s) => add(spine, new THREE.CylinderGeometry(0.004, 0.004, 0.16, 6), new THREE.MeshStandardMaterial({ color: 0xdddddd }), s * 0.035, 0.44, 0.112));
    add(spine, new THREE.BoxGeometry(0.2, 0.09, 0.01), top, 0, 0.13, 0.104);
  }
  if (L.topStyle === 'shirt') { // collar
    [-1, 1].forEach((s) => { const c = add(spine, new THREE.BoxGeometry(0.06, 0.035, 0.01), top, s * 0.035, 0.555, 0.065); c.rotation.z = s * 0.5; c.rotation.x = -0.4; });
  }
  if (L.lanyard) {
    const lan = new THREE.MeshStandardMaterial({ color: L.lanyard, roughness: 0.6 });
    [-1, 1].forEach((s) => { const st = add(spine, new THREE.BoxGeometry(0.012, 0.25, 0.004), lan, s * 0.04, 0.42, 0.114); st.rotation.z = s * -0.18; });
    add(spine, new THREE.BoxGeometry(0.055, 0.08, 0.006), new THREE.MeshStandardMaterial({ color: 0xf4f6fa, roughness: 0.4 }), 0, 0.27, 0.118);
    add(spine, new THREE.BoxGeometry(0.045, 0.02, 0.007), new THREE.MeshBasicMaterial({ color: L.lanyard }), 0, 0.295, 0.119);
  }

  // arms: shoulder -> elbow -> wrist
  const arms = [-1, 1].map((s) => {
    const sh = grp(spine, s * 0.195, 0.49, 0);
    add(sh, sph(0.062), top, 0, 0, 0, 1, 0.9, 1);
    add(sh, cap(0.05, 0.2), sleeveSkin ? top : top, 0, -0.14, 0, sleeveSkin ? 1.05 : 1, 1, 1);
    if (sleeveSkin) add(sh, cap(0.044, 0.08), skin, 0, -0.24, 0);
    const elbow = grp(sh, 0, -0.29, 0);
    add(elbow, cap(sleeveSkin ? 0.04 : 0.045, 0.19), sleeveSkin ? skin : top, 0, -0.13, 0);
    if (!sleeveSkin) add(elbow, new THREE.CylinderGeometry(0.035, 0.035, 0.02, 12), L.topStyle === 'blazer' ? fabric(L.inner, 0.7) : top, 0, -0.245, 0);
    const wrist = grp(elbow, 0, -0.265, 0);
    add(wrist, sph(1), skin, 0, -0.045, 0.004, 0.038, 0.06, 0.02);
    for (let f = 0; f < 4; f++) add(wrist, cap(0.0085, 0.035), skin, -0.022 + f * 0.0145, -0.112 + Math.abs(f - 1.5) * 0.005, 0.004);
    const th = add(wrist, cap(0.01, 0.03), skin, s * -0.032, -0.06, 0.015); th.rotation.z = s * 0.6;
    return { sh, elbow, wrist };
  });

  // neck + head
  const neck = grp(spine, 0, 0.535, 0);
  add(neck, new THREE.CylinderGeometry(0.047, 0.056, 0.1, HQ ? 18 : 10), skin, 0, 0.04, -0.008);
  const head = grp(neck, 0, 0.07, 0.004);
  add(head, sph(0.105), skin, 0, 0.1, -0.005, 0.9, 1.06, 1.0);
  add(head, sph(0.085), skin, 0, 0.045, 0.018, 0.86, 0.78, 0.92);            // jaw / cheeks
  add(head, sph(0.03), skin, 0, 0.0, 0.055, 1.1, 0.75, 0.9);                   // chin
  const nose = add(head, new THREE.ConeGeometry(0.014, 0.04, 12), skin, 0, 0.09, 0.098); nose.rotation.x = Math.PI / 2.6;
  add(head, sph(0.011), skin, 0, 0.074, 0.106, 1.2, 0.9, 1);
  [-1, 1].forEach((s) => add(head, sph(0.026), skin, s * 0.094, 0.095, -0.01, 0.35, 0.65, 0.5));  // ears
  const lips = new THREE.MeshStandardMaterial({ color: new THREE.Color(L.skin).multiplyScalar(0.88).lerp(new THREE.Color(0xb86a6a), 0.3), roughness: 0.4 });
  add(head, new THREE.CapsuleGeometry(0.0065, 0.026, 4, 8), lips, 0, 0.047, 0.088).rotation.z = Math.PI / 2;
  const eyes = [-1, 1].map((s) => {
    const e = grp(head, s * 0.036, 0.112, 0.08);
    add(e, sph(0.016), new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.15 }), 0, 0, 0, 1, 0.8, 0.7);
    add(e, sph(0.0085), new THREE.MeshStandardMaterial({ color: L.eye || 0x3a2a1a, roughness: 0.1 }), 0, 0, 0.01);
    add(e, sph(0.0045), new THREE.MeshBasicMaterial({ color: 0x050505 }), 0, 0, 0.0155);
    add(e, sph(0.0016), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0.003, 0.003, 0.0185);
    const brow = add(head, new THREE.BoxGeometry(0.036, 0.007, 0.01), hair, s * 0.037, 0.137, 0.094); brow.rotation.z = s * -0.12;
    return e;
  });
  // hair
  const hs = L.hairStyle;
  if (hs !== 'bald') {
    const capH = add(head, new THREE.SphereGeometry(0.112, HQ ? 28 : 14, 12, 0, Math.PI * 2, 0, hs === 'buzz' ? Math.PI * 0.42 : Math.PI * 0.47), hair, 0, 0.118, -0.016, 0.94, 1.04, 1.03);
    capH.rotation.x = -0.55;
    if (hs !== 'buzz') add(head, sph(0.1), hair, 0, 0.11, -0.05, 0.95, 0.92, 0.9);   // volume at back
    if (hs === 'long') { add(head, cap(0.09, 0.16), hair, 0, -0.02, -0.055, 1.05, 1, 0.55); [-1, 1].forEach((s) => add(head, cap(0.03, 0.14), hair, s * 0.085, 0.02, -0.005)); }
    if (hs === 'bun') add(head, sph(0.048), hair, 0, 0.2, -0.085);
    if (hs === 'curly') for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; add(head, sph(0.035), hair, Math.cos(a) * 0.088, 0.15 + Math.sin(i * 2.3) * 0.03, Math.sin(a) * 0.085 - 0.02); }
  }
  if (L.beard) add(head, sph(0.088), hair, 0, 0.035, 0.02, 0.9, 0.72, 0.92).material = new THREE.MeshStandardMaterial({ color: L.hair, roughness: 0.9 });
  if (L.glasses) {
    const fm = new THREE.MeshStandardMaterial({ color: L.glasses, roughness: 0.3, metalness: 0.6 });
    [-1, 1].forEach((s) => add(head, new THREE.TorusGeometry(0.02, 0.0025, 6, 20), fm, s * 0.036, 0.112, 0.1));
    add(head, new THREE.BoxGeometry(0.025, 0.003, 0.003), fm, 0, 0.115, 0.102);
  }
  if (L.cap) { const c = add(head, new THREE.CylinderGeometry(0.11, 0.115, 0.07, 24), new THREE.MeshStandardMaterial({ color: L.cap, roughness: 0.6 }), 0, 0.2, -0.005); const brim = add(head, new THREE.CylinderGeometry(0.075, 0.075, 0.01, 20, 1, false, 0, Math.PI), c.material, 0, 0.17, 0.09); brim.rotation.y = Math.PI / 2 * 0 - Math.PI / 2; add(head, new THREE.BoxGeometry(0.03, 0.025, 0.005), new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.3 }), 0, 0.205, 0.112); }
  if (L.visor) add(head, new THREE.CapsuleGeometry(0.018, 0.07, 4, 12), new THREE.MeshBasicMaterial({ color: L.visor, transparent: true, opacity: 0.85 }), 0, 0.113, 0.1).rotation.z = Math.PI / 2;

  root.userData = { body, hips, spine, legs, arms, neck, head, eyes, phase: Math.random() * 6, blinkT: 1 + Math.random() * 3, breath: Math.random() * 6, mode: 'stand', lookYaw: 0 };
  return root;
}

const tmp = new THREE.Vector3();
/** speed in m/s; lookAt optional world position to turn the head toward. */
export function animatePerson(p, speed, dt, lookAt) {
  const u = p.userData; if (!u.legs) return;
  u.breath += dt * 1.6; u.blinkT -= dt;
  const blink = u.blinkT < 0.12 ? 0.1 : 1; if (u.blinkT < 0) u.blinkT = 2 + Math.random() * 4;
  u.eyes.forEach((e) => (e.scale.y = blink));
  const [lL, lR] = u.legs, [aL, aR] = u.arms;

  if (u.mode === 'sit') {
    lL.hip.rotation.x = lR.hip.rotation.x = -1.45; lL.knee.rotation.x = lR.knee.rotation.x = 1.5; lL.ankle.rotation.x = lR.ankle.rotation.x = 0;
    u.hips.position.y = 0.5; u.spine.rotation.x = 0.12 + Math.sin(u.breath) * 0.01;
    const type = Math.sin(u.phase += dt * 14);
    aL.sh.rotation.x = aR.sh.rotation.x = -0.55; aL.elbow.rotation.x = -0.95 + type * 0.04; aR.elbow.rotation.x = -0.95 - type * 0.04;
    aL.sh.rotation.z = 0.1; aR.sh.rotation.z = -0.1; aL.wrist.rotation.x = aR.wrist.rotation.x = 0.35;
    u.head.rotation.x = 0.15 + Math.sin(u.breath * 0.3) * 0.03; u.head.rotation.y = Math.sin(u.breath * 0.17) * 0.15;
    return;
  }
  const moving = speed > 0.12, amp = Math.min(1.15, speed / 1.6);
  u.phase += dt * (moving ? 5.2 + speed * 1.6 : 0);
  const ph = u.phase, s = Math.sin(ph), c = Math.cos(ph);
  if (moving) {
    lL.hip.rotation.x = s * 0.55 * amp; lR.hip.rotation.x = -s * 0.55 * amp;
    lL.knee.rotation.x = Math.max(0, -c) * 1.0 * amp + 0.05; lR.knee.rotation.x = Math.max(0, c) * 1.0 * amp + 0.05;
    lL.ankle.rotation.x = -Math.max(0, s) * 0.3 * amp; lR.ankle.rotation.x = -Math.max(0, -s) * 0.3 * amp;
    aL.sh.rotation.x = -s * 0.45 * amp; aR.sh.rotation.x = s * 0.45 * amp;
    aL.elbow.rotation.x = -0.25 - Math.max(0, s) * 0.35 * amp; aR.elbow.rotation.x = -0.25 - Math.max(0, -s) * 0.35 * amp;
    aL.sh.rotation.z = 0.06; aR.sh.rotation.z = -0.06;
    u.hips.position.y = 0.94 - 0.03 * amp + Math.abs(c) * 0.035 * amp;
    u.hips.rotation.y = s * 0.09 * amp; u.spine.rotation.y = -s * 0.16 * amp; u.spine.rotation.x = 0.04 * amp; u.hips.rotation.z = c * 0.03 * amp;
  } else {
    const b = Math.sin(u.breath), sway = Math.sin(u.breath * 0.23);
    lL.hip.rotation.x *= 0.85; lR.hip.rotation.x *= 0.85; lL.knee.rotation.x = 0.03; lR.knee.rotation.x = 0.06 + Math.max(0, sway) * 0.08; lL.ankle.rotation.x = lR.ankle.rotation.x = 0;
    aL.sh.rotation.x = 0.03 + b * 0.01; aR.sh.rotation.x = 0.03 - b * 0.01; aL.elbow.rotation.x = aR.elbow.rotation.x = -0.12;
    aL.sh.rotation.z = 0.07 + b * 0.008; aR.sh.rotation.z = -0.07 - b * 0.008;
    u.hips.position.y = 0.94 - Math.max(0, sway) * 0.006; u.hips.rotation.z = sway * 0.025; u.hips.rotation.y *= 0.9; u.spine.rotation.y *= 0.9;
    u.spine.rotation.x = 0.0; u.spine.scale.set(1 + b * 0.008, 1 + b * 0.004, 1 + b * 0.012);
  }
  if (u.carry) { aL.sh.rotation.x = aR.sh.rotation.x = -0.3; aL.elbow.rotation.x = aR.elbow.rotation.x = -1.25; aL.sh.rotation.z = 0.12; aR.sh.rotation.z = -0.12; aL.wrist.rotation.x = aR.wrist.rotation.x = 0.25; }
  // head: look toward a target if given, else gentle idle glances
  let want = Math.sin(u.breath * 0.21) * 0.12;
  if (lookAt) {
    p.getWorldPosition(tmp); const dx = lookAt.x - tmp.x, dz = lookAt.z - tmp.z;
    if (dx * dx + dz * dz < 25) { let a = Math.atan2(dx, dz) - p.rotation.y - u.spine.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) < 1.8) want = THREE.MathUtils.clamp(a, -UP_LIMIT, UP_LIMIT); }
  }
  u.lookYaw += (want - u.lookYaw) * Math.min(1, dt * 4);
  u.head.rotation.y = u.lookYaw * 0.7; u.neck.rotation.y = u.lookYaw * 0.3;
  u.head.rotation.x = moving ? 0.04 : -0.02 + Math.sin(u.breath * 0.5) * 0.01;
}

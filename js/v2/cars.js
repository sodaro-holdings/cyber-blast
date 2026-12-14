// Cyber Blast 2.0 — hover-car models, name tags and threat rings (all procedural).
import * as THREE from 'three';
import { glowTexture, canvasTexture } from './world.js';

let bodyGeo = null;
function getBodyGeo() {
  if (bodyGeo) return bodyGeo;
  // Side profile (x = length, y = height), extruded across the car's width.
  const s = new THREE.Shape();
  s.moveTo(-2.35, 0.15); s.lineTo(2.45, 0.08); s.lineTo(2.35, 0.42); s.lineTo(0.7, 0.7);
  s.lineTo(-0.35, 1.08); s.lineTo(-1.85, 1.0); s.lineTo(-2.4, 0.68); s.closePath();
  bodyGeo = new THREE.ExtrudeGeometry(s, { depth: 2.1, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 2 });
  bodyGeo.rotateY(-Math.PI / 2);   // length → +z (nose forward)
  bodyGeo.translate(1.05, 0, 0);   // centre across the width
  return bodyGeo;
}

export function buildCar(color, accent) {
  const g = new THREE.Group();
  const acc = new THREE.Color(accent);
  const paint = new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.26, envMapIntensity: 1.4 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0b0c14, metalness: 0.6, roughness: 0.4 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x04050a, metalness: 1, roughness: 0.04, emissive: acc, emissiveIntensity: 0.12, envMapIntensity: 2 });
  const neon = new THREE.MeshBasicMaterial({ color: acc, toneMapped: false });

  const body = new THREE.Mesh(getBodyGeo(), paint); g.add(body);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), glass);
  canopy.scale.set(0.78, 0.42, 1.35); canopy.position.set(0, 0.98, -0.3); g.add(canopy);
  [-1.13, 1.13].forEach((x) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 3.8), neon); strip.position.set(x, 0.32, 0); g.add(strip);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 1.4, 12).rotateX(Math.PI / 2), dark); pod.position.set(x * 0.72, 0.5, -2.05); g.add(pod);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.06, 8, 20), neon); ring.position.set(x * 0.72, 0.5, -2.76); g.add(ring);
  });
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.55), dark); wing.position.set(0, 1.32, -2.05); g.add(wing);
  [-0.7, 0.7].forEach((x) => { const st = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.3), dark); st.position.set(x, 1.12, -2.05); g.add(st); });
  const tail = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 0.05), new THREE.MeshBasicMaterial({ color: 0xff2a4a, toneMapped: false })); tail.position.set(0, 0.62, -2.5); g.add(tail);
  const headl = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 0.05), new THREE.MeshBasicMaterial({ color: 0xe8fbff, toneMapped: false })); headl.position.set(0, 0.36, 2.52); g.add(headl);

  const under = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 6.2).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: glowTexture(), color: acc, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  under.position.y = -0.55; g.add(under);

  const flames = [-0.72, 0.72].map((x) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: acc, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    sp.position.set(x, 0.5, -3.0); g.add(sp); return sp;
  });
  g.userData = { flames, paint, accent: acc };
  return g;
}

export function makeLabel(lines, color) {
  const tex = canvasTexture(512, 160, (g, w, h) => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 54px Orbitron, Arial Black, sans-serif';
    g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,0.75)'; g.fillStyle = color;
    g.strokeText(lines[0], w / 2, lines[1] ? 50 : h / 2); g.fillText(lines[0], w / 2, lines[1] ? 50 : h / 2);
    if (lines[1]) { g.font = '700 34px "Share Tech Mono", monospace'; g.strokeText(lines[1], w / 2, 115); g.fillText(lines[1], w / 2, 115); }
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  sp.scale.set(7, 2.2, 1);
  return sp;
}

export function threatRing(color) {
  const m = new THREE.Mesh(new THREE.RingGeometry(2.8, 3.25, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  m.position.y = -0.5;
  return m;
}

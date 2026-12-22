// Cyber Blast 2.0 — the Neon Grid: track, city, props, checkpoints and hacker-vision materials.
// Everything is generated in code (canvas textures + primitive geometry), so there are no asset files.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Q } from './config.js';

export const ROAD_HALF = 9;            // half the road width in world units
const SAMPLES = 3000;                  // track lookup resolution
const UP = new THREE.Vector3(0, 1, 0);

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

let glowTex = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  glowTex = canvasTexture(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  return glowTex;
}

function gridTexture(color, bg, line) {
  return canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = color; g.lineWidth = line || 3; g.strokeRect(0, 0, w, h);
  }, true);
}

function windowTexture(seed, palette, density) {
  return canvasTexture(128, 512, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = '#06070d'; g.fillRect(0, 0, w, h);
    const cols = 8, rows = 56, cw = w / cols, rh = h / rows;
    for (let y = 0; y < rows; y++) {
      const floorLit = r() < 0.85;
      for (let x = 0; x < cols; x++) {
        if (floorLit && r() < density) {
          g.globalAlpha = 0.35 + r() * 0.65;
          g.fillStyle = palette[Math.floor(r() * palette.length)];
          g.fillRect(x * cw + 2, y * rh + 2, cw - 4, rh - 3);
        }
      }
    }
    g.globalAlpha = 1;
    if (r() < 0.6) { g.fillStyle = palette[0]; g.fillRect(0, 0, 3, h); g.fillRect(w - 3, 0, 3, h); }
  }, true);
}

// ---------------------------------------------------------------- track
// A closed loop around a waterfront district, with a raised bridge section.
const TRACK_POINTS = [
  [0, 0, 0], [180, 1, -20], [330, 4, 20], [420, 8, 140], [380, 13, 280], [260, 17, 340],
  [120, 13, 320], [40, 6, 400], [-100, 2, 460], [-260, 0, 400], [-330, 3, 260],
  [-280, 7, 120], [-360, 3, -20], [-260, 0, -120], [-120, 0, -60],
];

export class Track {
  constructor() {
    this.curve = new THREE.CatmullRomCurve3(TRACK_POINTS.map((p) => new THREE.Vector3(p[0], p[1], p[2])), true, 'centripetal');
    this.length = this.curve.getLength();
    const N = (this.N = SAMPLES);
    this.ds = this.length / N;
    this.P = new Float32Array(N * 3); this.T = new Float32Array(N * 3); this.R = new Float32Array(N * 3);
    const p = new THREE.Vector3(), t = new THREE.Vector3(), r = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      this.curve.getPointAt(i / N, p);
      this.curve.getTangentAt(i / N, t).normalize();
      r.crossVectors(t, UP).normalize();          // "right" when looking down the track
      p.toArray(this.P, i * 3); t.toArray(this.T, i * 3); r.toArray(this.R, i * 3);
    }
    const raw = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      raw[i] = ((this.T[j * 3] - this.T[i * 3]) * this.R[i * 3] + (this.T[j * 3 + 2] - this.T[i * 3 + 2]) * this.R[i * 3 + 2]) / this.ds;
    }
    this.curv = new Float32Array(N);              // smoothed signed curvature (+ = turning right)
    for (let i = 0; i < N; i++) { let s = 0; for (let k = -10; k <= 10; k++) s += raw[(i + k + N) % N]; this.curv[i] = s / 21; }
    let cx = 0, cz = 0;
    for (let i = 0; i < N; i++) { cx += this.P[i * 3]; cz += this.P[i * 3 + 2]; }
    this.center = new THREE.Vector3(cx / N, 0, cz / N);
  }
  wrap(s) { const L = this.length; return ((s % L) + L) % L; }
  idx(s) { return Math.floor(this.wrap(s) / this.ds) % this.N; }
  curvature(s) { return this.curv[this.idx(s)]; }
  // World position at distance s, lateral offset x (road half-widths, + = right), height lift.
  at(s, x, lift, outP, outT, outR) {
    const f = this.wrap(s) / this.ds, i = Math.floor(f) % this.N, j = (i + 1) % this.N, k = f - Math.floor(f);
    const P = this.P, T = this.T, R = this.R, a = i * 3, b = j * 3;
    outT.set(T[a] + (T[b] - T[a]) * k, T[a + 1] + (T[b + 1] - T[a + 1]) * k, T[a + 2] + (T[b + 2] - T[a + 2]) * k).normalize();
    outR.set(R[a] + (R[b] - R[a]) * k, 0, R[a + 2] + (R[b + 2] - R[a + 2]) * k).normalize();
    outP.set(P[a] + (P[b] - P[a]) * k, P[a + 1] + (P[b + 1] - P[a + 1]) * k + lift, P[a + 2] + (P[b + 2] - P[a + 2]) * k);
    outP.addScaledVector(outR, x * ROAD_HALF);
    return outP;
  }
}

// ---------------------------------------------------------------- geometry helpers
const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _r = new THREE.Vector3();

function ribbon(track, s0, s1, step, xl, xr, lift, vScale) {
  const pos = [], uv = [], idx = [];
  const n = Math.max(1, Math.round((s1 - s0) / step));
  for (let i = 0; i <= n; i++) {
    const s = s0 + ((s1 - s0) * i) / n;
    track.at(s, 0, lift, _p, _t, _r);
    pos.push(_p.x + _r.x * xl * ROAD_HALF, _p.y, _p.z + _r.z * xl * ROAD_HALF, _p.x + _r.x * xr * ROAD_HALF, _p.y, _p.z + _r.z * xr * ROAD_HALF);
    uv.push(0, (s - s0) / vScale, 1, (s - s0) / vScale);
    if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function wall(track, x, y0, y1, step) {
  const pos = [], uv = [], idx = [];
  const n = Math.round(track.length / step);
  for (let i = 0; i <= n; i++) {
    const s = (track.length * i) / n;
    track.at(s, x, 0, _p, _t, _r);
    pos.push(_p.x, _p.y + y0, _p.z, _p.x, _p.y + y1, _p.z);
    uv.push(s / 8, 0, s / 8, 1);
    if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// Orient an object along the track: local +z = forward, local +x = left.
const _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3();
export function placeOnTrack(obj, track, s, x, lift) {
  track.at(s, x, lift, _p, _t, _r);
  obj.position.copy(_p);
  _x.crossVectors(UP, _t).normalize(); _y.crossVectors(_t, _x);
  _m.makeBasis(_x, _y, _t); obj.quaternion.setFromRotationMatrix(_m);
}

// ---------------------------------------------------------------- sky
const SkyShader = {
  uniforms: {
    cTop: { value: new THREE.Color('#070418') }, cMid: { value: new THREE.Color('#3a0f4d') }, cHor: { value: new THREE.Color('#ff6a3d') },
    sunCol: { value: new THREE.Color('#ffb36b') }, sunDir: { value: new THREE.Vector3(-0.35, 0.07, -1).normalize() },
    mode: { value: 0 }, time: { value: 0 },
  },
  vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform vec3 cTop, cMid, cHor, sunCol, sunDir; uniform float mode, time; varying vec3 vDir;
    float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
    void main(){
      vec3 d = normalize(vDir); float h = d.y;
      vec3 col;
      if (mode < 0.5) {
        col = mix(cHor, cMid, smoothstep(-0.03, 0.2, h));
        col = mix(col, cTop, smoothstep(0.2, 0.8, h));
        float sd = distance(d, sunDir);
        float disc = smoothstep(0.125, 0.12, sd);
        float y = (sunDir.y - d.y) / 0.12;
        if (y > 0.0) disc *= step(0.22 + y * 0.45, fract(y * 6.0));
        col += sunCol * (disc * 2.2 + 0.45 * exp(-sd * 5.0)) + cHor * 0.25 * exp(-abs(h) * 16.0);
        float star = step(0.9978, hash(floor(d * 420.0))) * smoothstep(0.18, 0.55, h);
        col += vec3(star * 0.9);
      } else if (mode < 1.5) {
        col = mix(vec3(0.0, 0.05, 0.02), vec3(0.0, 0.004, 0.0), smoothstep(0.0, 0.6, h));
        float g = step(0.985, fract(d.x * 40.0 + time * 0.05)) + step(0.985, fract(h * 40.0));
        col += vec3(0.0, 0.25, 0.1) * g * smoothstep(0.0, 0.5, h);
      } else {
        col = mix(vec3(0.22, 0.01, 0.02), vec3(0.02, 0.0, 0.01), smoothstep(0.0, 0.6, h));
      }
      gl_FragColor = vec4(col, 1.0);
    }`,
};

const FieldShader = {
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform float time; uniform vec3 color; varying vec2 vUv;
    void main(){
      float scan = 0.5 + 0.5 * sin(vUv.y * 90.0 - time * 7.0);
      float edge = smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.95, vUv.x);
      float grid = step(0.93, fract(vUv.x * 26.0)) + step(0.93, fract(vUv.y * 9.0 + time * 0.6));
      float a = (0.08 + 0.1 * scan + 0.35 * grid) * edge * (1.0 - vUv.y * 0.35);
      gl_FragColor = vec4(color * (0.7 + grid), a);
    }`,
};

const SLOGANS = [
  [['PATCH', 'EARLY'], '#2ef6ff'], [['MFA', 'ON'], '#ff2bd6'], [['THINK BEFORE', 'YOU CLICK'], '#ffb02e'],
  [['BACKUP', '3 · 2 · 1'], '#39ff8a'], [['VERIFY THE', 'SENDER'], '#2ef6ff'], [['LONG', 'PASSPHRASES'], '#ff2bd6'],
  [['REPORT', 'PHISHING'], '#ff3b4e'], [['LEAST', 'PRIVILEGE'], '#b37bff'], [['ZERO', 'TRUST'], '#39ff8a'], [['ENCRYPT', 'EVERYTHING'], '#ffb02e'],
];

function billboardTexture(lines, color) {
  return canvasTexture(512, 220, (g, w, h) => {
    g.fillStyle = 'rgba(4,5,12,0.92)'; g.fillRect(0, 0, w, h);
    g.strokeStyle = color; g.lineWidth = 8; g.shadowColor = color; g.shadowBlur = 24; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#ffffff'; g.font = '900 64px Orbitron, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((t, i) => g.fillText(t, w / 2, h / 2 + (i - (lines.length - 1) / 2) * 74, w - 50));
    g.fillStyle = color; g.globalAlpha = 0.18; for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2);
  });
}

// ---------------------------------------------------------------- world
export class World {
  constructor(renderer, scene, opts) {
    this.renderer = renderer; this.scene = scene; this.opts = opts;
    this.track = new Track();
    this.swaps = []; this.time = 0; this.vision = 'cinematic';
    this.mats = {
      anonWire: new THREE.MeshBasicMaterial({ color: 0x22ff88, wireframe: true, transparent: true, opacity: 0.45 }),
      anonDim: new THREE.MeshBasicMaterial({ color: 0x0a3a1c, wireframe: true, transparent: true, opacity: 0.35 }),
      defconWire: new THREE.MeshBasicMaterial({ color: 0xff2a3a, wireframe: true, transparent: true, opacity: 0.3 }),
      defconDark: new THREE.MeshBasicMaterial({ color: 0x1a0306 }),
    };
    scene.fog = new THREE.FogExp2(0x1b0c2c, Q.fog);
    this.buildSky(); this.buildLights(); this.buildGround(); this.buildRoad();
    this.buildCity(); this.buildProps(); this.buildGates(); this.buildPads(); this.buildShards();
    this.buildEnvironment(); this.buildSkyTraffic();
  }

  // Flying traffic: hover cars and drones cruising in lanes above the track.
  buildSkyTraffic() {
    const T = this.track, r = rng(77);
    const body = new THREE.BoxGeometry(5, 1.4, 2.4), strip = new THREE.BoxGeometry(5.1, 0.25, 2.5), tail = new THREE.BoxGeometry(0.2, 0.5, 2);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x141826, metalness: 0.8, roughness: 0.35 });
    const cyan = new THREE.MeshBasicMaterial({ color: 0x2ef6ff }), pink = new THREE.MeshBasicMaterial({ color: 0xff3ed8 }), red = new THREE.MeshBasicMaterial({ color: 0xff2040 });
    this.flyers = [];
    for (let i = 0; i < (Q.skyTraffic || 0); i++) {
      const g = new THREE.Group();
      const b = new THREE.Mesh(body, bodyMat), st = new THREE.Mesh(strip, r() > 0.5 ? cyan : pink), tl = new THREE.Mesh(tail, red);
      st.position.y = -0.55; tl.position.x = -2.6; g.add(b, st, tl);
      this.reg(b, this.mats.anonWire, this.mats.defconWire);
      this.scene.add(g);
      this.flyers.push({ g, s: r() * T.length, speed: (40 + r() * 50) * (r() > 0.5 ? 1 : -1), lat: (r() - 0.5) * 160, h: 26 + r() * 60, bob: r() * 6 });
    }
  }

  reg(mesh, anon, defcon) { this.swaps.push({ mesh, cin: mesh.material, anon, defcon }); }

  buildSky() {
    this.skyMat = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.clone(SkyShader.uniforms), vertexShader: SkyShader.vertexShader, fragmentShader: SkyShader.fragmentShader, side: THREE.BackSide, depthWrite: false, fog: false });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(Q.far * 0.88, 48, 24), this.skyMat);
    this.sky.renderOrder = -1;
    this.scene.add(this.sky);
  }

  buildLights() {
    this.hemi = new THREE.HemisphereLight(0x6a3cff, 0x14081c, 0.9);
    this.sun = new THREE.DirectionalLight(0xff9a6b, 1.6);
    this.sun.position.set(-350, 120, -1000);
    this.scene.add(this.hemi, this.sun, new THREE.AmbientLight(0x221133, 0.6));
  }

  buildGround() {
    const c = this.track.center;
    const gt = gridTexture('rgba(255,43,214,0.6)', '#000000', 2); gt.repeat.set(160, 160);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(680, 64),
      new THREE.MeshStandardMaterial({ color: 0x07060d, emissive: 0xffffff, emissiveMap: gt, emissiveIntensity: 0.22, roughness: 0.85, metalness: 0.2 }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(c.x, -0.3, c.z);
    this.scene.add(ground);
    const ga = gridTexture('#1dff7a', '#000802', 3); ga.repeat.set(160, 160);
    const gd = gridTexture('#ff2a3a', '#0a0001', 3); gd.repeat.set(160, 160);
    this.reg(ground, new THREE.MeshBasicMaterial({ map: ga }), new THREE.MeshBasicMaterial({ map: gd }));

    const water = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshStandardMaterial({ color: 0x02040c, roughness: 0.05, metalness: 1.0, envMapIntensity: 1.2 }));
    water.rotation.x = -Math.PI / 2; water.position.set(c.x, -1.6, c.z);
    this.scene.add(water);
    this.reg(water, new THREE.MeshBasicMaterial({ color: 0x000a04 }), new THREE.MeshBasicMaterial({ color: 0x0a0002 }));
  }

  buildRoad() {
    const T = this.track, L = T.length;
    const vScale = L / Math.round(L / 14);
    const lines = (g, w, h) => {
      g.fillStyle = '#2ef6ff'; g.fillRect(3, 0, 7, h); g.fillRect(w - 10, 0, 7, h);
      g.fillStyle = '#ff2bd6'; g.fillRect(15, 0, 3, h); g.fillRect(w - 18, 0, 3, h);
      g.fillStyle = 'rgba(225,240,255,0.95)'; [1 / 3, 2 / 3].forEach((f) => g.fillRect(w * f - 2, 0, 4, h * 0.45));
    };
    const map = canvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = '#0b0c14'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 3000; i++) { const v = 8 + Math.random() * 20; g.fillStyle = `rgb(${v},${v},${v + 8})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      for (let i = 0; i < 16; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,43,214,0.06)' : 'rgba(46,246,255,0.06)'; g.fillRect(Math.random() * w, 0, 3 + Math.random() * 12, h); }
      lines(g, w, h);
    }, true);
    const emis = canvasTexture(256, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); lines(g, w, h); }, true);
    const roadMat = new THREE.MeshStandardMaterial({ map, emissiveMap: emis, emissive: 0xffffff, emissiveIntensity: 1.4, roughness: 0.22, metalness: 0.65, envMapIntensity: 1.1, side: THREE.DoubleSide });
    const road = new THREE.Mesh(ribbon(T, 0, L, T.ds, -1.08, 1.08, 0.02, vScale), roadMat);
    this.scene.add(road);
    const ra = gridTexture('#2bff8f', '#000a04', 4); ra.repeat.set(6, 1);
    const rd = gridTexture('#ff3344', '#0d0002', 4); rd.repeat.set(6, 1);
    this.reg(road, new THREE.MeshBasicMaterial({ map: ra, side: THREE.DoubleSide }), new THREE.MeshBasicMaterial({ map: rd, side: THREE.DoubleSide }));

    // neon crash barriers
    const base = new THREE.MeshStandardMaterial({ color: 0x0c0e1a, roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide });
    [[-1.24, 0x2ef6ff], [1.24, 0xff2bd6]].forEach(([x, col]) => {
      const w = new THREE.Mesh(wall(T, x, 0, 0.75, 2), base);
      const strip = new THREE.Mesh(wall(T, x, 0.75, 0.95, 2), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, toneMapped: false }));
      this.scene.add(w, strip);
      this.reg(w, this.mats.anonDim, this.mats.defconDark);
      this.reg(strip, new THREE.MeshBasicMaterial({ color: 0x39ff8a, side: THREE.DoubleSide }), new THREE.MeshBasicMaterial({ color: 0xff2a3a, side: THREE.DoubleSide }));
    });

    // support pillars under raised sections
    const pillars = [];
    for (let i = 0; i < T.N; i += 40) { const y = T.P[i * 3 + 1]; if (y > 3) pillars.push([T.P[i * 3], y, T.P[i * 3 + 2]]); }
    if (pillars.length) {
      const geo = new THREE.CylinderGeometry(1.4, 1.8, 1, 10); geo.translate(0, 0.5, 0);
      const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x1a1b2a, roughness: 0.7, metalness: 0.3 }), pillars.length);
      const m = new THREE.Matrix4();
      pillars.forEach(([x, y, z], k) => im.setMatrixAt(k, m.compose(new THREE.Vector3(x, -0.3, z), new THREE.Quaternion(), new THREE.Vector3(1, y - 0.2, 1))));
      this.scene.add(im); this.reg(im, this.mats.anonWire, this.mats.defconWire);
    }
  }

  buildCity() {
    const T = this.track, r = rng(1234);
    const coarse = [];
    for (let i = 0; i < T.N; i += 10) coarse.push(T.P[i * 3], T.P[i * 3 + 2]);
    const clear = (x, z, d) => { const d2 = d * d; for (let k = 0; k < coarse.length; k += 2) { const dx = coarse[k] - x, dz = coarse[k + 1] - z; if (dx * dx + dz * dz < d2) return false; } return true; };
    const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
    const palettes = [['#ffcf8a', '#ffe6b8', '#ff9f5a'], ['#8fe9ff', '#d6f6ff', '#5ab8ff'], ['#ff5ad9', '#2ef6ff', '#b37bff']];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
    const tops = [];
    const per = Math.ceil(Q.buildings / 3);
    palettes.forEach((pal, pi) => {
      const tex = windowTexture(pi * 17 + 3, pal, 0.38);
      const mat = new THREE.MeshStandardMaterial({ color: 0x8a92b8, map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1.15, roughness: 0.5, metalness: 0.4, envMapIntensity: 0.5 });
      const def = new THREE.MeshStandardMaterial({ color: 0x1a0306, emissive: 0xff2030, emissiveMap: tex, emissiveIntensity: 0.9, roughness: 0.8 });
      const im = new THREE.InstancedMesh(box, mat, per);
      let n = 0, tries = 0;
      while (n < per && tries < per * 25) {
        tries++;
        const s = r() * T.length;
        T.at(s, 0, 0, _p, _t, _r);
        const side = r() < 0.5 ? -1 : 1, d = ROAD_HALF + 18 + Math.pow(r(), 1.5) * 190;
        const x = _p.x + _r.x * side * d, z = _p.z + _r.z * side * d;
        const w = 10 + r() * 22, dd = 10 + r() * 22;
        if (!clear(x, z, ROAD_HALF + 9 + Math.max(w, dd) * 0.72)) continue;
        if (Math.hypot(x - T.center.x, z - T.center.z) > 660) continue;
        let h = 14 + Math.pow(r(), 2.2) * 120;
        if (r() < 0.07) h = 150 + r() * 130;
        q.setFromAxisAngle(UP, Math.atan2(_t.x, _t.z));
        im.setMatrixAt(n++, m4.compose(pos.set(x, -0.3, z), q, sc.set(w, h, dd)));
        if (h > 75) tops.push(x, h + 0.6, z);
      }
      im.count = n; im.instanceMatrix.needsUpdate = true;
      this.scene.add(im); this.reg(im, this.mats.anonWire, def);
    });

    // distant skyline across the bay
    const farTex = windowTexture(99, ['#ffd9a0', '#9fe8ff', '#ff7ad9'], 0.3);
    const farMat = new THREE.MeshStandardMaterial({ color: 0x3a3f5a, map: farTex, emissive: 0xffffff, emissiveMap: farTex, emissiveIntensity: 0.95, roughness: 0.6 });
    const far = new THREE.InstancedMesh(box, farMat, Q.farBuildings);
    for (let i = 0; i < Q.farBuildings; i++) {
      const a = r() * Math.PI * 2, rad = 950 + r() * 420;
      const h = 30 + Math.pow(r(), 1.8) * 260, w = 20 + r() * 40;
      q.setFromAxisAngle(UP, r() * Math.PI);
      far.setMatrixAt(i, m4.compose(pos.set(T.center.x + Math.cos(a) * rad, -1.6, T.center.z + Math.sin(a) * rad), q, sc.set(w, h, w * (0.6 + r() * 0.8))));
      if (h > 150) tops.push(T.center.x + Math.cos(a) * rad, h, T.center.z + Math.sin(a) * rad);
    }
    far.instanceMatrix.needsUpdate = true;
    this.scene.add(far); this.reg(far, this.mats.anonDim, this.mats.defconWire);

    // blinking rooftop beacons
    this.beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2240, toneMapped: false });
    const beacons = new THREE.InstancedMesh(new THREE.SphereGeometry(1.1, 8, 6), this.beaconMat, tops.length / 3);
    for (let k = 0; k < tops.length; k += 3) beacons.setMatrixAt(k / 3, m4.compose(pos.set(tops[k], tops[k + 1], tops[k + 2]), q.identity(), sc.set(1, 1, 1)));
    beacons.instanceMatrix.needsUpdate = true;
    this.scene.add(beacons);
  }

  buildProps() {
    const T = this.track, L = T.length, r = rng(77), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);

    // street lights with glowing pools on the wet road
    const pole = new THREE.CylinderGeometry(0.12, 0.17, 8, 6); pole.translate(0, 4, 0);
    const arm = new THREE.BoxGeometry(2.6, 0.14, 0.14); arm.translate(1.3, 8, 0);
    const poleGeo = mergeGeometries([pole.toNonIndexed(), arm.toNonIndexed()]);
    const headGeo = new THREE.BoxGeometry(1.1, 0.22, 0.55); headGeo.translate(2.5, 7.85, 0);
    const lights = [];
    for (let s = 10; s < L; s += Q.lightStep) lights.push([s, -1.38], [s + Q.lightStep / 2, 1.38]);
    const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshStandardMaterial({ color: 0x23243a, metalness: 0.7, roughness: 0.4 }), lights.length);
    const heads = new THREE.InstancedMesh(headGeo, new THREE.MeshBasicMaterial({ color: 0xffd7a0, toneMapped: false }), lights.length);
    const pools = new THREE.InstancedMesh(new THREE.CircleGeometry(4.2, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0xffb070, transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false }), lights.length);
    lights.forEach(([s, x], i) => {
      T.at(s, x, 0, _p, _t, _r);
      const yaw = Math.atan2(_t.x, _t.z) + (x < 0 ? Math.PI : 0);
      q.setFromAxisAngle(UP, yaw);
      m4.compose(new THREE.Vector3(_p.x, _p.y - 0.3, _p.z), q, one);
      poles.setMatrixAt(i, m4); heads.setMatrixAt(i, m4);
      T.at(s, x * 0.6, 0.06, _p, _t, _r);
      pools.setMatrixAt(i, m4.compose(_p.clone(), q.identity(), one));
    });
    this.scene.add(poles, heads, pools);
    this.reg(poles, this.mats.anonWire, this.mats.defconWire);
    this.reg(pools, new THREE.MeshBasicMaterial({ visible: false }), new THREE.MeshBasicMaterial({ visible: false }));

    // palm-lined boulevards
    const trunk = new THREE.CylinderGeometry(0.22, 0.42, 10, 6, 4);
    const tp = trunk.attributes.position;
    for (let i = 0; i < tp.count; i++) { const y = tp.getY(i) + 5; tp.setY(i, y); tp.setX(i, tp.getX(i) + Math.pow(y / 10, 2) * 0.8); }
    const fronds = [];
    for (let k = 0; k < 7; k++) {
      const f = new THREE.PlaneGeometry(1.1, 5.4, 1, 5); f.translate(0, 2.7, 0);
      const fp = f.attributes.position;
      for (let i = 0; i < fp.count; i++) { const t = fp.getY(i) / 5.4; fp.setZ(i, -t * t * 2.2); fp.setX(i, fp.getX(i) * (1 - t * 0.7)); }
      f.rotateX(-Math.PI / 2 + 0.5); f.rotateY((k / 7) * Math.PI * 2); f.translate(0.8, 10, 0);
      fronds.push(f.toNonIndexed());
    }
    const frondGeo = mergeGeometries(fronds); frondGeo.computeVertexNormals();
    const palms = [];
    const zones = [[0.0, 0.17], [0.46, 0.6], [0.72, 0.8]];
    zones.forEach(([a, b]) => { for (let s = a * L; s < b * L; s += Q.palmsStep) palms.push([s, -1.75], [s + Q.palmsStep / 2, 1.75]); });
    const trunks = new THREE.InstancedMesh(trunk, new THREE.MeshStandardMaterial({ color: 0x2a1a24, roughness: 0.9 }), palms.length);
    const leaves = new THREE.InstancedMesh(frondGeo, new THREE.MeshStandardMaterial({ color: 0x0f2a24, emissive: 0x0a3a3a, emissiveIntensity: 0.25, roughness: 0.8, side: THREE.DoubleSide }), palms.length);
    palms.forEach(([s, x], i) => {
      T.at(s, x, 0, _p, _t, _r);
      q.setFromAxisAngle(UP, r() * Math.PI * 2);
      const sc = 0.85 + r() * 0.4;
      m4.compose(new THREE.Vector3(_p.x, _p.y - 0.3, _p.z), q, new THREE.Vector3(sc, sc, sc));
      trunks.setMatrixAt(i, m4); leaves.setMatrixAt(i, m4);
    });
    this.scene.add(trunks, leaves);
    this.reg(trunks, this.mats.anonWire, this.mats.defconWire);
    this.reg(leaves, this.mats.anonWire, this.mats.defconWire);

    // security billboards
    const boardGeo = new THREE.PlaneGeometry(14, 6);
    const postGeo = new THREE.BoxGeometry(0.4, 9, 0.4); postGeo.translate(0, 4.5, 0);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x1c1d2c, metalness: 0.6, roughness: 0.5 });
    let k = 0;
    for (let s = 60; s < L - 40; s += 175) {
      if (this.opts.gateFractions.some((f) => Math.abs(s - f * L) < 70)) continue;
      const [lines, col] = SLOGANS[k % SLOGANS.length], side = k % 2 ? 1 : -1; k++;
      const grp = new THREE.Group();
      placeOnTrack(grp, T, s, side * 2.1, -0.3);
      grp.rotateY(side * -0.55);
      const board = new THREE.Mesh(boardGeo, new THREE.MeshBasicMaterial({ map: billboardTexture(lines, col), toneMapped: false, side: THREE.DoubleSide }));
      board.position.y = 11; board.rotation.y = Math.PI;
      const p1 = new THREE.Mesh(postGeo, postMat), p2 = new THREE.Mesh(postGeo, postMat);
      p1.position.x = -4.5; p2.position.x = 4.5;
      grp.add(board, p1, p2);
      this.scene.add(grp);
      this.reg(board, this.mats.anonWire, this.mats.defconWire);
    }
  }

  buildGates() {
    const T = this.track;
    const span = ROAD_HALF + 2.4;
    const pillarGeo = new THREE.BoxGeometry(1.4, 11, 1.4); pillarGeo.translate(0, 5.5, 0);
    const beamGeo = new THREE.BoxGeometry(span * 2 + 1.4, 1.8, 1.4);
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x10121e, metalness: 0.8, roughness: 0.3 });
    this.gates = this.opts.gateFractions.map((f, i) => {
      const s = f * T.length, grp = new THREE.Group();
      placeOnTrack(grp, T, s, 0, 0);
      const edgeMat = new THREE.MeshBasicMaterial({ color: 0x2ef6ff, toneMapped: false });
      [-span, span].forEach((x) => {
        const p = new THREE.Mesh(pillarGeo, darkMat); p.position.x = x; grp.add(p);
        const e = new THREE.Mesh(new THREE.BoxGeometry(0.18, 10.6, 1.5), edgeMat); e.position.set(x - Math.sign(x) * 0.75, 5.5, 0); grp.add(e);
      });
      const beam = new THREE.Mesh(beamGeo, darkMat); beam.position.y = 11.6; grp.add(beam);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(span * 2 - 1, 1.6), new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTexture(1024, 80, (g, w, h) => {
        g.fillStyle = '#04050c'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#9ffcff'; g.shadowColor = '#2ef6ff'; g.shadowBlur = 18; g.font = '900 52px Orbitron, Arial Black, sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FIREWALL CHECKPOINT  0' + (i + 1), w / 2, h / 2 + 2);
      }) }));
      sign.position.set(0, 11.6, -0.72); sign.rotation.y = Math.PI; grp.add(sign);
      const fieldMat = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, color: { value: new THREE.Color(0x2ef6ff) } }, vertexShader: FieldShader.vertexShader, fragmentShader: FieldShader.fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      const field = new THREE.Mesh(new THREE.PlaneGeometry(span * 2, 10.8), fieldMat); field.position.y = 5.4; grp.add(field);
      this.scene.add(grp);
      return { s, grp, fieldMat, edgeMat };
    });
  }

  setGateState(i, cleared) {
    const g = this.gates[i]; if (!g) return;
    const c = cleared ? 0x39ff8a : 0x2ef6ff;
    g.fieldMat.uniforms.color.value.set(c); g.edgeMat.color.set(c);
  }

  buildPads() {
    const T = this.track;
    const chevron = canvasTexture(128, 128, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.strokeStyle = '#ffffff'; g.lineWidth = 16; g.lineCap = 'round';
      g.beginPath(); g.moveTo(18, 96); g.lineTo(64, 40); g.lineTo(110, 96); g.stroke();
    }, true);
    this.padMat = new THREE.MeshBasicMaterial({ map: chevron, color: 0x2ef6ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.pads = this.opts.boostFractions.map((f, i) => {
      const s = f * T.length, x = [0, -0.5, 0.5][i % 3];
      const m = new THREE.Mesh(ribbon(T, s, s + 26, 1, x - 0.24, x + 0.24, 0.05, 4.3), this.padMat);
      this.scene.add(m);
      return { s0: s, s1: s + 26, x };
    });
  }

  buildShards() {
    const T = this.track, r = rng(4242);
    const core = new THREE.OctahedronGeometry(0.85), shell = new THREE.OctahedronGeometry(1.35);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0x8dffc0, toneMapped: false });
    const shellMat = new THREE.MeshBasicMaterial({ color: 0x22ff88, wireframe: true, toneMapped: false });
    this.shards = [];
    for (let i = 0; i < Q.shards; i++) {
      const s = r() * T.length;
      if (this.opts.gateFractions.some((f) => Math.abs(s - f * T.length) < 30)) continue;
      const x = (r() - 0.5) * 1.6;
      const grp = new THREE.Group(); grp.add(new THREE.Mesh(core, coreMat), new THREE.Mesh(shell, shellMat));
      placeOnTrack(grp, T, s, x, 1.7);
      grp.visible = false;
      this.scene.add(grp);
      this.shards.push({ s, x, grp, taken: false });
    }
  }

  buildEnvironment() {
    // Reflection map for wet roads, glossy cars and the bay: a tiny neon "room" rendered once.
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), this.skyMat));
    const cols = [0xff2bd6, 0x2ef6ff, 0xffb070, 0x8a5cff];
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(3 + Math.random() * 4, 1 + Math.random() * 6, 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(cols[i % 4]).multiplyScalar(2.5) }));
      const a = (i / 14) * Math.PI * 2; m.position.set(Math.cos(a) * 25, 2 + Math.random() * 6, Math.sin(a) * 25); m.lookAt(0, 3, 0);
      env.add(m);
    }
    this.envMap = pmrem.fromScene(env, 0.03).texture;
    this.scene.environment = this.envMap;
    pmrem.dispose();
  }

  setVision(v) {
    this.vision = v;
    for (const s of this.swaps) s.mesh.material = (v === 'anon' ? s.anon : v === 'defcon' ? s.defcon : null) || s.cin;
    this.skyMat.uniforms.mode.value = v === 'anon' ? 1 : v === 'defcon' ? 2 : 0;
    this.scene.fog.color.set(v === 'anon' ? 0x000a04 : v === 'defcon' ? 0x140003 : 0x1b0c2c);
    this.scene.environment = v === 'cinematic' ? this.envMap : null;
    this.padMat.color.set(v === 'anon' ? 0x39ff8a : v === 'defcon' ? 0xff3b4e : 0x2ef6ff);
    for (const sh of this.shards) sh.grp.visible = v === 'anon' && !sh.taken;
  }

  resetShards() { for (const sh of this.shards) { sh.taken = false; sh.grp.visible = this.vision === 'anon'; } }

  update(dt, camera) {
    this.time += dt;
    this.sky.position.copy(camera.position);
    this.skyMat.uniforms.time.value = this.time;
    for (const g of this.gates) g.fieldMat.uniforms.time.value = this.time;
    this.padMat.map.offset.y -= dt * 2.2;
    this.beaconMat.color.setRGB(Math.sin(this.time * 3) > 0.2 ? 1 : 0.12, 0, 0.06);
    if (this.flyers) {
      const T = this.track, p = new THREE.Vector3(), q = new THREE.Vector3();
      for (const f of this.flyers) {
        f.s = T.wrap(f.s + f.speed * dt);
        T.curve.getPointAt(f.s / T.length, p); T.curve.getPointAt(T.wrap(f.s + Math.sign(f.speed) * 4) / T.length, q);
        const dir = q.clone().sub(p).normalize(), side = new THREE.Vector3(-dir.z, 0, dir.x);
        f.g.position.copy(p).addScaledVector(side, f.lat); f.g.position.y += f.h + Math.sin(this.time * 1.3 + f.bob) * 1.2;
        f.g.rotation.y = Math.atan2(-dir.z, dir.x);
      }
    }
    for (const sh of this.shards) if (sh.grp.visible) { sh.grp.children[0].rotation.y += dt * 2; sh.grp.children[1].rotation.y -= dt * 1.2; sh.grp.children[1].rotation.x += dt * 0.7; }
  }
}

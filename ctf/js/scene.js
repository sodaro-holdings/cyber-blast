// CTF-Sodaro-Holdings — cinematic 3D scene. The game logic owns all state; this module only draws it.
// Board: 5 lanes x 9 columns floating above a night city. White Squirrel guards the data vault (left),
// Nightpaw stalks from the threat portal (right). Character art comes from the Secret Squirrel Project images.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GRID } from './data.js';

export const T = 1.25;                                  // tile size in world units
export const colX = (c) => (c - (GRID.cols - 1) / 2) * T;
export const laneZ = (l) => (l - (GRID.lanes - 1) / 2) * T;

const Grade = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, bars: { value: 0 }, tint: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, bars; uniform vec3 tint; varying vec2 vUv;
    float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*47.0) * 43758.5453); }
    void main(){ vec2 d = vUv - 0.5; float r2 = dot(d,d);
      vec3 c = vec3(texture2D(tDiffuse, vUv + d*0.0025).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - d*0.0025).b);
      float l = dot(c, vec3(0.2126,0.7152,0.0722));
      c = mix(c, c*vec3(0.9,1.0,1.12), 1.0 - smoothstep(0.0,0.5,l)); c *= tint;
      c = mix(c, c*c*(3.0-2.0*c), 0.2); c *= 1.0 - 0.45*smoothstep(0.08, 0.6, r2);
      c += (rnd(vUv*900.0)-0.5)*0.04; if (abs(vUv.y-0.5) > 0.5-bars) c = vec3(0.0);
      gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }`,
};

function loadCrop(url, rect, cb) {
  // rect in 0..1 of the source image: [x, y, w, h]
  const img = new Image(); img.onload = () => {
    const w = Math.round(img.width * rect[2]), h = Math.round(img.height * rect[3]);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(img, img.width * rect[0], img.height * rect[1], w, h, 0, 0, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; cb(t, w / h);
  }; img.src = url;
}
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

export function createScene(canvas, { mobile }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.3 : 1.8));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  if (!mobile) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x12061c, 0.022);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.7, 0.55, 0.82); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(Grade); composer.addPass(grade);

  // ---------- neon reflections: a small emissive 'light room' baked into an environment map ----------
  {
    const env = new THREE.Scene(); env.background = new THREE.Color(0x05030a);
    const panel = (c, i, x, y, z, w, h, ry = 0, rx = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m); };
    panel(0x5ff0ff, 3, -8, 3, 0, 4, 10, Math.PI / 2); panel(0xff4a6a, 3, 8, 3, 0, 4, 10, -Math.PI / 2);
    panel(0xb06aff, 2, 0, 9, 0, 14, 6, 0, Math.PI / 2); panel(0xff8a3a, 2.2, 0, 2, -9, 16, 3); panel(0x3a2a6a, 1, 0, 2, 9, 16, 5);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, 0.02).texture; pm.dispose();
  }
  // ---------- sky + lights ----------
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x090418) }, mid: { value: new THREE.Color(0x3a0f4a) }, low: { value: new THREE.Color(0xff5a1f) }, time: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, mid, low; uniform float time; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      void main(){ float h = vP.y; vec3 c = mix(low, mid, smoothstep(-0.05, 0.22, h)); c = mix(c, top, smoothstep(0.2, 0.7, h));
        float cloud = sin(vP.x*9.0 + time*0.05) * sin(vP.z*7.0 - time*0.04) * 0.5 + 0.5; c += low * 0.18 * cloud * smoothstep(0.35, 0.05, abs(h-0.12));
        float st = step(0.9975, n(floor(vP.xz*380.0))) * smoothstep(0.25, 0.6, h); c += vec3(st);
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 16), skyMat); scene.add(sky);
  const hemi = new THREE.HemisphereLight(0x8a7aff, 0x1a0808, 0.55); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffc6a0, 1.3); key.position.set(-6, 14, 8); scene.add(key);
  if (!mobile) { key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -12, right: 12, top: 8, bottom: -8 }); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02; }
  const rimL = new THREE.PointLight(0x40e0ff, 30, 18, 2); rimL.position.set(-8, 3, 0); scene.add(rimL);
  const rimR = new THREE.PointLight(0xff3a6a, 30, 18, 2); rimR.position.set(8, 3, 0); scene.add(rimR);

  // ---------- city ----------
  const winTex = canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#05060c'; g.fillRect(0, 0, w, h); for (let y = 4; y < h; y += 8) for (let x = 4; x < w; x += 8) { const r = Math.random(); if (r > 0.55) { g.fillStyle = r > 0.93 ? '#ff7a3a' : r > 0.8 ? '#9a6cff' : '#ffd9a0'; g.globalAlpha = 0.5 + Math.random() * 0.5; g.fillRect(x, y, 4, 4); } } g.globalAlpha = 1; });
  winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping;
  const bMat = new THREE.MeshStandardMaterial({ color: 0x141020, roughness: 0.6, metalness: 0.4, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 0.9 });
  const bCount = mobile ? 160 : 340, city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bMat, bCount);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3();
  for (let i = 0; i < bCount; i++) {
    const a = Math.random() * Math.PI * 2, r = 22 + Math.random() * 55;
    const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8 - 6;
    if (z > 6 && Math.abs(x) < 25) { i--; continue; }
    const h = 4 + Math.pow(Math.random(), 2) * 30, w = 1.5 + Math.random() * 3;
    m4.compose(v.set(x, h / 2 - 9, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random()), s3.set(w, h, w)); city.setMatrixAt(i, m4);
  }
  scene.add(city);
  // ember-lit haze plane below the board
  const haze = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshBasicMaterial({ color: 0x3a0e06, fog: false }));
  haze.rotation.x = -Math.PI / 2; haze.position.y = -9; scene.add(haze);
  // wireframe globe from the posters
  const globe = new THREE.Mesh(new THREE.SphereGeometry(9, 28, 18), new THREE.MeshBasicMaterial({ color: 0xff5a2a, wireframe: true, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
  globe.position.set(12, 7, -22); scene.add(globe);
  // drifting embers
  const eN = mobile ? 250 : 600, eGeo = new THREE.BufferGeometry(), ePos = new Float32Array(eN * 3);
  for (let i = 0; i < eN; i++) { ePos[i * 3] = (Math.random() - 0.5) * 50; ePos[i * 3 + 1] = Math.random() * 14 - 4; ePos[i * 3 + 2] = (Math.random() - 0.5) * 40; }
  eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  const embers = new THREE.Points(eGeo, new THREE.PointsMaterial({ color: 0xff8a4a, size: 0.09, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(embers);

  // ---------- board ----------
  const board = new THREE.Group(); scene.add(board);
  const W = GRID.cols * T, D = GRID.lanes * T;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 3.4 * T, 0.5, D + 0.6), new THREE.MeshStandardMaterial({ color: 0x151a2c, roughness: 0.5, metalness: 0.3 }));
  slab.position.set(-0.6 * T, -0.26, 0); slab.receiveShadow = true; board.add(slab);
  const tileTex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#2c3460'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(150,210,255,0.6)'; g.lineWidth = 3; g.strokeRect(3, 3, w - 6, h - 6); g.fillStyle = 'rgba(140,200,255,0.08)'; for (let i = 0; i < 6; i++) g.fillRect(10 + i * 18, 60, 8, 2); });
  const tiles = [];
  for (let l = 0; l < GRID.lanes; l++) for (let c = 0; c < GRID.cols; c++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(T * 0.96, 0.06, T * 0.96), new THREE.MeshStandardMaterial({ map: tileTex, color: (l + c) % 2 ? 0x8a9ad8 : 0xa492e0, roughness: 0.45, metalness: 0.15, emissive: 0x0a0c22 }));
    m.position.set(colX(c), 0.0, laneZ(l)); m.receiveShadow = true; board.add(m); tiles.push(m);
  }
  // lane edge lights
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0x5ff0ff });
  [-1, 1].forEach((s) => { const e = new THREE.Mesh(new THREE.BoxGeometry(W + 3.4 * T, 0.04, 0.05), edgeMat); e.position.set(-0.6 * T, 0.02, s * (D / 2 + 0.28)); board.add(e); });
  const pickPlane = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ visible: false })); pickPlane.rotation.x = -Math.PI / 2; pickPlane.position.y = 0.03; board.add(pickPlane);
  const hoverMesh = new THREE.Mesh(new THREE.BoxGeometry(T * 0.98, 0.08, T * 0.98), new THREE.MeshBasicMaterial({ color: 0x5ff0ff, transparent: true, opacity: 0.35, depthWrite: false })); hoverMesh.visible = false; board.add(hoverMesh);

  // data vault (left) and threat portal (right)
  const vault = new THREE.Group(); vault.position.set(colX(-1.35), 0, 0); board.add(vault);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 1), new THREE.MeshStandardMaterial({ color: 0x5ff0ff, emissive: 0x2ad0ff, emissiveIntensity: 0.7, metalness: 0.4, roughness: 0.2, flatShading: true }));
  core.position.y = 1.4; vault.add(core);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x6ac8e8, transparent: true, opacity: 0.45 });
  const rings = [0, 1, 2].map((i) => { const r = new THREE.Mesh(new THREE.TorusGeometry(1.05 + i * 0.2, 0.025, 8, 64), ringMat); r.position.y = 1.4; vault.add(r); return r; });
  const vBase = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.5, 6), new THREE.MeshStandardMaterial({ color: 0x1a2036, metalness: 0.8, roughness: 0.3 })); vBase.position.y = 0.25; vault.add(vBase);
  const portal = new THREE.Group(); portal.position.set(colX(GRID.cols + 0.15), 0, 0); board.add(portal);
  const pRing = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.09, 10, 64), new THREE.MeshBasicMaterial({ color: 0xff2a5a })); pRing.rotation.y = Math.PI / 2; pRing.position.y = 1.6; portal.add(pRing);
  const pFill = new THREE.Mesh(new THREE.CircleGeometry(1.65, 48), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform float time; varying vec2 vUv; void main(){ vec2 d = vUv-0.5; float r = length(d); float a = atan(d.y,d.x); float sw = sin(a*6.0 + time*3.0 - r*20.0)*0.5+0.5; gl_FragColor = vec4(mix(vec3(0.5,0.0,0.15), vec3(1.0,0.2,0.4), sw)*(1.2-r*1.6), 0.75*(1.0-r*1.8)); }' }));
  pFill.rotation.y = Math.PI / 2; pFill.position.y = 1.6; portal.add(pFill);

  // ---------- character standees (Secret Squirrel Project art) ----------
  const standees = {};
  function standee(key, url, crop, height, x, z, glowColor) {
    const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g); standees[key] = g;
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2); gr.addColorStop(0, glowColor); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    g.add(glow);
    loadCrop(url, crop, (tex, aspect) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(height * aspect, height), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide, color: key === 'ws' ? 0x9a9aa6 : 0xc8c8d0 }));
      m.position.y = height / 2; m.castShadow = !mobile; g.add(m); g.userData.art = m;
      glow.scale.set(height * aspect * 1.6, height * 1.3, 1); glow.position.set(0, height * 0.5, -0.05);
    });
    return g;
  }
  // crops exclude the logo/text panels in the source images
  standee('ws', 'ctf/art/ws.png', [0.32, 0.09, 0.43, 0.64], 4.6, colX(-2.9), -1.2, 'rgba(95,240,255,0.28)');
  standee('np', 'ctf/art/np.png', [0.16, 0.09, 0.72, 0.6], 4.2, colX(GRID.cols + 1.9), -1.0, 'rgba(160,60,255,0.4)');

  // ---------- heroes on the board (the same art, as live units) ----------
  const heroes = {};
  const blobTex = canvasTex(64, 64, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  function makeHero(key, url, crop, h, color) {
    const g = new THREE.Group(); g.visible = false; scene.add(g);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.0), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.05; g.add(sh);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.6, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.07; g.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.4, 32, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); beam.position.y = 1.2; g.add(beam);
    const light = new THREE.PointLight(color, mobile ? 0 : 6, 3.5, 2); light.position.set(0, 1.2, 0.6); g.add(light);
    const hero = { g, ring, beam, light, lane: 2, x: -0.6, tl: 2, tx: -0.6, sel: false, flash: 0, h };
    loadCrop(url, crop, (tex, aspect) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(h * aspect, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide, color: key === 'ws' ? 0xa8a8b6 : 0xd8d8e2 })); m.position.y = h / 2; g.add(m); hero.art = m; });
    heroes[key] = hero;
  }
  makeHero('ws', 'ctf/art/ws.png', [0.32, 0.09, 0.43, 0.64], 1.95, 0x5ff0ff);
  makeHero('np', 'ctf/art/np.png', [0.16, 0.09, 0.72, 0.6], 1.75, 0xb06aff);
  function sweepFx(lane, x0, x1, color) {
    const len = Math.max(0.5, x1 - x0) * T;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, T * 0.85), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.set(colX(x0) + len / 2, 0.12, laneZ(lane)); scene.add(m);
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 6, 32, Math.PI), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); arc.position.set(colX(x0), 0.9, laneZ(lane)); arc.rotation.y = Math.PI / 2; scene.add(arc);
    fx.push({ t: 0, life: 0.55, upd(dt, k) { m.material.opacity = 0.9 * (1 - k); m.scale.y = 1 + k * 0.4; arc.position.x = colX(x0) + len * k; arc.rotation.z = k * Math.PI * 2; arc.material.opacity = 1 - k; }, end() { scene.remove(m, arc); } });
  }
  function slashFx(lane, x, color) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.04, 6, 24, Math.PI * 0.9), new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    arc.position.set(colX(x), 0.8, laneZ(lane)); arc.rotation.set(Math.PI / 2 - 0.4, 0, Math.random() * 6); scene.add(arc);
    fx.push({ t: 0, life: 0.25, upd(dt, k) { arc.rotation.z += dt * 18; arc.scale.setScalar(0.6 + k * 0.7); arc.material.opacity = 1 - k; }, end() { scene.remove(arc); } });
  }
  function smokeFx(x, z, color) {
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.25 + Math.random() * 0.2, 10, 8), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false }));
      p.position.set(x + (Math.random() - 0.5) * 0.8, 0.3 + Math.random() * 0.8, z + (Math.random() - 0.5) * 0.8); scene.add(p); const v = (Math.random() - 0.5) * 0.6;
      fx.push({ t: 0, life: 0.9 + Math.random() * 0.4, upd(dt, k) { p.position.y += dt * 0.8; p.position.x += v * dt; p.scale.setScalar(1 + k * 1.5); p.material.opacity = 0.5 * (1 - k); }, end() { scene.remove(p); } });
    }
  }

  // ---------- models ----------
  const mat = (c, e = 0, ei = 1, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.4, metalness: 0.5, emissive: e, emissiveIntensity: ei }, extra));
  const glowM = (c) => new THREE.MeshBasicMaterial({ color: c });
  function mesh(geo, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = !mobile; o.receiveShadow = !mobile; return o; }
  const DEF_BUILD = {
    soc(g) { g.add(mesh(new THREE.BoxGeometry(0.8, 0.08, 0.45), mat(0x2a3048), 0, 0.42)); g.add(mesh(new THREE.BoxGeometry(0.06, 0.42, 0.06), mat(0x3a4058), 0, 0.2));
      const scr = mesh(new THREE.PlaneGeometry(0.62, 0.38), new THREE.MeshBasicMaterial({ color: 0x3affc8, transparent: true, opacity: 0.8, side: THREE.DoubleSide }), 0, 0.82, -0.05); scr.rotation.y = Math.PI / 2; g.add(scr); g.userData.spin = scr;
      g.add(mesh(new THREE.SphereGeometry(0.14, 16, 12), mat(0xd9a888, 0, 1, { metalness: 0 }), 0.32, 0.72, 0)); g.add(mesh(new THREE.CapsuleGeometry(0.13, 0.25, 4, 10), mat(0x2a3a5a), 0.32, 0.42, 0)); },
    patch(g) { g.add(mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.3, 12), mat(0x2a3a5a), 0, 0.15)); const head = new THREE.Group(); head.position.y = 0.5; g.add(head);
      head.add(mesh(new THREE.SphereGeometry(0.28, 20, 14), mat(0x3a5a8a, 0x1a4aff, 0.4))); const barrel = mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.6, 12), mat(0xc0d0e0), 0.35, 0, 0); barrel.rotation.z = Math.PI / 2; head.add(barrel);
      head.add(mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 16), glowM(0x5ff0ff), 0.66, 0, 0)).rotation.y = Math.PI / 2; g.userData.head = head; },
    fw(g) { for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) { const b = mesh(new THREE.BoxGeometry(0.32, 0.22, 0.95 / 3 - 0.03), mat(0x5a2a1a, 0xff5a1a, 0.55 + Math.random() * 0.4, { roughness: 0.7 }), 0, 0.12 + r * 0.24, -0.33 + k * 0.33 + (r % 2 ? 0.08 : 0)); g.add(b); } },
    train(g) { g.add(mesh(new THREE.BoxGeometry(0.06, 0.8, 0.06), mat(0x3a4058), 0, 0.4)); const b = mesh(new THREE.PlaneGeometry(0.7, 0.45), new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.85, side: THREE.DoubleSide }), 0, 0.95, 0); b.rotation.y = Math.PI / 2; g.add(b);
      g.add(mesh(new THREE.ConeGeometry(0.22, 0.12, 4), mat(0x1a1a2a), 0, 1.3, 0)).rotation.y = Math.PI / 4; g.userData.spin = b; },
    honey(g) { const pot = mesh(new THREE.SphereGeometry(0.3, 20, 14), mat(0xffb020, 0xff8a00, 0.8, { metalness: 0.2 }), 0, 0.3); pot.scale.y = 0.85; g.add(pot); g.add(mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.1, 16), mat(0x8a5a1a), 0, 0.58)); g.userData.pot = pot; },
    mfa(g) { [-0.4, 0.4].forEach((z) => g.add(mesh(new THREE.BoxGeometry(0.18, 1.1, 0.18), mat(0x2a3048), 0, 0.55, z))); g.add(mesh(new THREE.BoxGeometry(0.2, 0.18, 1.0), mat(0x2a3048), 0, 1.15, 0));
      const beam = mesh(new THREE.BoxGeometry(0.03, 0.9, 0.62), new THREE.MeshBasicMaterial({ color: 0x3aff9a, transparent: true, opacity: 0.45 }), 0, 0.55, 0); g.add(beam); g.userData.beam = beam;
      g.add(mesh(new THREE.BoxGeometry(0.05, 0.16, 0.12), glowM(0x3aff9a), 0.1, 0.8, 0.4)); },
    edr(g) { g.add(mesh(new THREE.CylinderGeometry(0.05, 0.25, 0.6, 12), mat(0x2a3048), 0, 0.3)); const eye = mesh(new THREE.SphereGeometry(0.26, 24, 16), mat(0xffffff, 0xff2a5a, 0.3, { metalness: 0.2 }), 0, 0.85); g.add(eye);
      const iris = mesh(new THREE.SphereGeometry(0.12, 16, 12), glowM(0xff3a6a), 0.18, 0.85, 0); g.add(iris); g.userData.head = eye; g.userData.iris = iris;
      const halo = mesh(new THREE.TorusGeometry(0.38, 0.02, 8, 40), glowM(0xff3a6a), 0, 0.85); halo.rotation.x = Math.PI / 2; g.add(halo); g.userData.spin = halo; },
    seg(g) { g.add(mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.2, 10), mat(0x2a3048), 0, 0.6)); for (let i = 0; i < 3; i++) { const r = mesh(new THREE.TorusGeometry(0.28 + i * 0.06, 0.025, 8, 32), glowM(0xb06aff), 0, 0.4 + i * 0.3); r.rotation.x = Math.PI / 2; g.add(r); } g.userData.spinY = true; },
    backup(g) { const c = mesh(new THREE.BoxGeometry(0.75, 0.75, 0.75), mat(0x2a3a4a, 0x000000, 1, { metalness: 0.9, roughness: 0.25 }), 0, 0.38); g.add(c);
      for (let i = 0; i < 3; i++) g.add(mesh(new THREE.BoxGeometry(0.77, 0.04, 0.77), glowM(0x3aff9a), 0, 0.15 + i * 0.25)); g.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 20), mat(0xc0c8d0), 0.39, 0.4, 0)).rotation.z = Math.PI / 2; },
  };
  const ATK_BUILD = {
    phish(g) { const env = mesh(new THREE.BoxGeometry(0.06, 0.4, 0.58), mat(0xf4efe6, 0x442a00, 0.2, { metalness: 0 }), 0, 0.55); g.add(env); const flap = mesh(new THREE.ConeGeometry(0.29, 0.22, 4), mat(0xe6dccb), 0.03, 0.66, 0); flap.rotation.set(0, 0, Math.PI); flap.scale.z = 0.7; g.add(flap);
      const hook = mesh(new THREE.TorusGeometry(0.12, 0.025, 6, 16, Math.PI * 1.4), mat(0xd0d8e0, 0, 1, { metalness: 1, roughness: 0.2 }), 0, 1.0, 0); hook.rotation.y = Math.PI / 2; g.add(hook); g.add(mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.5), glowM(0xffffff), 0, 1.35, 0)); },
    cred(g) { const ring = mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 20), mat(0xffd166, 0xaa7700, 0.5, { metalness: 1, roughness: 0.25 }), 0, 0.85); g.add(ring);
      for (let i = 0; i < 3; i++) { const k = new THREE.Group(); k.position.y = 0.6; k.rotation.x = (i - 1) * 0.5; k.add(mesh(new THREE.BoxGeometry(0.05, 0.36, 0.06), mat(0xc0c8d0, 0, 1, { metalness: 1, roughness: 0.2 }), 0, -0.05, 0)); k.add(mesh(new THREE.TorusGeometry(0.07, 0.025, 6, 12), mat(0xc0c8d0, 0, 1, { metalness: 1 }), 0, 0.17, 0)); g.add(k); } },
    bot(g) { g.add(mesh(new THREE.OctahedronGeometry(0.16), mat(0x2a2a3a, 0xff2a5a, 0.6), 0, 0.7)); [-1, 1].forEach((s) => g.add(mesh(new THREE.BoxGeometry(0.02, 0.02, 0.4), mat(0x9aa0aa), 0, 0.78, 0)).rotation.y = s * 0.8); g.add(mesh(new THREE.SphereGeometry(0.04, 8, 8), glowM(0xff3a5a), 0.14, 0.7, 0)); },
    ransom(g) { const body = mesh(new THREE.SphereGeometry(0.42, 20, 14), mat(0x15151c, 0x550010, 0.5, { roughness: 0.3, metalness: 0.8 }), 0, 0.42); body.scale.set(1.3, 0.75, 1); g.add(body);
      for (let i = 0; i < 6; i++) { const leg = mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.5, 6), mat(0x22222a), (i % 3 - 1) * 0.3, 0.2, (i < 3 ? -1 : 1) * 0.35); leg.rotation.x = (i < 3 ? 1 : -1) * 0.8; g.add(leg); }
      const lock = new THREE.Group(); lock.position.set(0, 0.85, 0); g.add(lock); lock.add(mesh(new THREE.BoxGeometry(0.22, 0.2, 0.28), mat(0xff2a3a, 0xff1020, 0.8))); lock.add(mesh(new THREE.TorusGeometry(0.09, 0.03, 8, 16, Math.PI), mat(0xc0c8d0, 0, 1, { metalness: 1 }), 0, 0.1, 0)).rotation.y = Math.PI / 2; g.userData.legs = true; },
    zday(g) { const c = mesh(new THREE.OctahedronGeometry(0.38, 0), mat(0xff2a2a, 0xff1a00, 1.4, { flatShading: true }), 0, 0.8); c.scale.y = 1.5; g.add(c); for (let i = 0; i < 6; i++) { const sp = mesh(new THREE.ConeGeometry(0.06, 0.4, 6), mat(0xffa040, 0xff6a00, 1.2), 0, 0.8, 0); sp.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); sp.translateY(0.35); g.add(sp); } g.userData.spin = c; },
    supply(g) { g.add(mesh(new THREE.BoxGeometry(0.55, 0.45, 0.55), mat(0xa07040, 0, 1, { roughness: 0.9, metalness: 0 }), 0, 0.23)); g.add(mesh(new THREE.BoxGeometry(0.57, 0.08, 0.12), mat(0xd8c8a0, 0, 1, { metalness: 0 }), 0, 0.46, 0));
      const eye = mesh(new THREE.SphereGeometry(0.07, 10, 8), glowM(0xff3a3a), 0.28, 0.25, 0); g.add(eye); },
    ddos(g) { for (let i = 0; i < 9; i++) g.add(mesh(new THREE.SphereGeometry(0.22 + Math.random() * 0.18, 14, 10), mat(0x3a2a5a, 0x6a2aff, 0.5, { transparent: true, opacity: 0.85 }), (Math.random() - 0.5) * 0.5, 0.4 + Math.random() * 0.7, (Math.random() - 0.5) * 0.7)); g.userData.wobble = true; },
    nightpaw(g) { loadCrop('ctf/art/np.png', [0.16, 0.09, 0.72, 0.6], (tex, aspect) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9 * aspect, 1.9), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide })); m.position.y = 0.95; g.add(m); g.userData.art = m; });
      const aura = mesh(new THREE.SphereGeometry(0.9, 20, 14), new THREE.MeshBasicMaterial({ color: 0x8a3aff, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0.9, 0); g.add(aura); g.userData.billboard = true; },
  };
  const defs = new Map(), atks = new Map(), shots = new Map(), fx = [];
  function hpBar(g, y) { const bg = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.06), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.6, depthTest: false })); const fg = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.06), new THREE.MeshBasicMaterial({ color: 0x3aff7a, depthTest: false })); bg.position.y = fg.position.y = y; bg.renderOrder = fg.renderOrder = 20; g.add(bg, fg); g.userData.hp = { bg, fg }; bg.visible = fg.visible = false; }
  function setHp(g, f) { const h = g.userData.hp; if (!h) return; const show = f < 0.999; h.bg.visible = h.fg.visible = show; h.fg.scale.x = Math.max(0.001, f); h.fg.position.x = -(1 - f) * 0.3; h.fg.material.color.setHSL(0.33 * f, 1, 0.5); h.bg.quaternion.copy(camera.quaternion); h.fg.quaternion.copy(camera.quaternion); }

  function burst(x, z, color, n = 14, y = 0.6) {
    const geo = new THREE.BufferGeometry(), p = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) { p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; vel.push(new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 4, (Math.random() - 0.5) * 4)); }
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 0.14, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(pts);
    fx.push({ t: 0, life: 0.8, upd(dt, k) { const a = geo.attributes.position.array; for (let i = 0; i < n; i++) { vel[i].y -= 6 * dt; a[i * 3] += vel[i].x * dt; a[i * 3 + 1] += vel[i].y * dt; a[i * 3 + 2] += vel[i].z * dt; } geo.attributes.position.needsUpdate = true; pts.material.opacity = 1 - k; }, end() { scene.remove(pts); geo.dispose(); } });
  }
  function ringFx(x, z, radius, color) {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    r.rotation.x = -Math.PI / 2; r.position.set(x, 0.1, z); scene.add(r);
    fx.push({ t: 0, life: 0.6, upd(dt, k) { r.scale.setScalar(0.1 + k * radius * T); r.material.opacity = 1 - k; }, end() { scene.remove(r); } });
  }

  // ---------- camera ----------
  const cam = { mode: 'title', t: 0, shake: 0, target: new THREE.Vector3(-0.6, 0, 0.4) };
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  function placeCamera(dt) {
    cam.t += dt; const t = cam.t;
    let pos, look;
    const narrow = camera.aspect < 1;
    if (cam.mode === 'title') { pos = new THREE.Vector3(Math.sin(t * 0.07) * 15, 5.5 + Math.sin(t * 0.11), 14 + Math.cos(t * 0.07) * 3); look = new THREE.Vector3(0, 1.5, -2); }
    else if (cam.mode === 'intro-ws') { const k = Math.min(1, t / 3.5); pos = new THREE.Vector3(colX(-2.9) - 1.4 + k * 0.6, 2.6 + k * 0.3, 6.6 - k * 0.8); look = new THREE.Vector3(colX(-2.9) + 0.9, 2.1, -1.2); }
    else if (cam.mode === 'intro-np') { const k = Math.min(1, t / 3.5); pos = new THREE.Vector3(colX(GRID.cols + 1.9) + 1.4 - k * 0.6, 2.5 + k * 0.3, 6.4 - k * 0.8); look = new THREE.Vector3(colX(GRID.cols + 1.9) - 0.9, 2.0, -1.0); }
    else { // play
      if (narrow) { pos = new THREE.Vector3(-13.2, 17.5 + Math.sin(t * 0.15) * 0.2, Math.sin(t * 0.12) * 0.2); look = new THREE.Vector3(-3.2, 0, 0); } // portrait: lanes run up the screen
      else { pos = new THREE.Vector3(-1.0 + Math.sin(t * 0.15) * 0.25, 11.6, 10.4 + Math.cos(t * 0.12) * 0.15); look = new THREE.Vector3(-1.0, 0, 0.6); }
    }
    camPos.lerp(pos, Math.min(1, dt * (cam.mode === 'play' ? 2.5 : 3))); camLook.lerp(look, Math.min(1, dt * 3));
    camera.position.copy(camPos);
    if (cam.shake > 0) { cam.shake -= dt; camera.position.x += (Math.random() - 0.5) * 0.12; camera.position.y += (Math.random() - 0.5) * 0.12; }
    camera.lookAt(camLook);
  }

  // ---------- API ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); const layerM = {};
  let barsTarget = 0;
  const api = {
    camera,
    setMode(m) { cam.mode = m; cam.t = 0; barsTarget = m.startsWith('intro') || m === 'title' ? 0.11 : 0; },
    snap() { placeCamera(10); },
    setTheme(side) {
      const white = side === 'white';
      skyMat.uniforms.low.value.set(white ? 0x6a2aff : 0xff4a14); skyMat.uniforms.mid.value.set(white ? 0x1a0f4a : 0x4a0f1a);
      scene.fog.color.set(white ? 0x0c0820 : 0x1a0608); haze.material.color.set(white ? 0x0c0618 : 0x160604);
      globe.material.color.set(white ? 0xb06aff : 0xff5a2a); embers.material.color.set(white ? 0x9ad8ff : 0xff8a4a);
      edgeMat.color.set(white ? 0x5ff0ff : 0xff4a6a); grade.uniforms.tint.value.set(white ? 0.96 : 1.06, 1, white ? 1.08 : 0.92);
    },
    tileAt(x, y) {
      const r = canvas.getBoundingClientRect(); ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera); const h = ray.intersectObject(pickPlane)[0]; if (!h) return null;
      const c = Math.round(h.point.x / T + (GRID.cols - 1) / 2), l = Math.round(h.point.z / T + (GRID.lanes - 1) / 2);
      if (c < 0 || c >= GRID.cols || l < 0 || l >= GRID.lanes) return null; return { lane: l, col: c };
    },
    hover(cell, ok) { if (!cell) { hoverMesh.visible = false; return; } hoverMesh.visible = true; hoverMesh.position.set(colX(cell.col), 0.05, laneZ(cell.lane)); hoverMesh.material.color.set(ok ? 0x5ff0ff : 0xff3a5a); },
    laneGlow(l, on, color = 0xff3a5a) { for (let c = 0; c < GRID.cols; c++) tiles[l * GRID.cols + c].material.emissive.set(on ? color : 0x000000).multiplyScalar(on ? 0.25 : 0); },
    addDefense(id, type, lane, col) {
      const g = new THREE.Group(); (DEF_BUILD[type] || DEF_BUILD.fw)(g); g.position.set(colX(col), 0.03, laneZ(lane)); g.scale.setScalar(0.01); hpBar(g, 1.45); scene.add(g);
      defs.set(id, { g, type, born: 0, flash: 0 }); burst(colX(col), laneZ(lane), 0x5ff0ff, 18, 0.3);
    },
    updateDefense(id, hpFrac, state = {}) { const d = defs.get(id); if (!d) return; setHp(d.g, hpFrac); if (state.fired) d.flash = 0.15; if (state.armed !== undefined && d.g.userData.pot) d.g.userData.pot.material.emissiveIntensity = state.armed ? 1.6 : 0.3; },
    removeDefense(id, destroyed) { const d = defs.get(id); if (!d) return; if (destroyed) burst(d.g.position.x, d.g.position.z, 0xff6a3a, 24); scene.remove(d.g); defs.delete(id); },
    addAttack(id, type, lane, x) {
      const g = new THREE.Group(); (ATK_BUILD[type] || ATK_BUILD.phish)(g); g.position.set(colX(x), 0.03, laneZ(lane)); if (type === 'nightpaw') hpBar(g, 2.1); else hpBar(g, type === 'bot' ? 1.0 : 1.4);
      if (type === 'bot') g.scale.setScalar(0.85); scene.add(g); atks.set(id, { g, type, hit: 0, t: Math.random() * 6 });
    },
    updateAttack(id, lane, x, hpFrac, st = {}) {
      const a = atks.get(id); if (!a) return; const g = a.g;
      g.position.x = colX(x); g.position.z += (laneZ(lane) - g.position.z) * 0.2; setHp(g, hpFrac);
      if (st.hop !== undefined) g.position.y = 0.03 + Math.sin(Math.min(1, st.hop) * Math.PI) * 1.3; else g.position.y = 0.03;
      if (st.stealth !== undefined) g.traverse((o) => { if (o.material && o.material.opacity !== undefined && o !== g.userData.hp?.bg && o !== g.userData.hp?.fg) { o.material.transparent = true; o.material.opacity = st.stealth ? 0.14 : 1; } });
      if (st.hit) a.hit = 0.12;
    },
    removeAttack(id, killed) { const a = atks.get(id); if (!a) return; if (killed) burst(a.g.position.x, a.g.position.z, a.type === 'nightpaw' ? 0xb06aff : 0xff3a5a, a.type === 'bot' ? 10 : 22); scene.remove(a.g); atks.delete(id); },
    addShot(id, kind, lane, x) { const color = kind === 'train' ? 0xffd166 : kind === 'edr' ? 0xff3a6a : 0x5ff0ff; const m = new THREE.Mesh(new THREE.SphereGeometry(kind === 'edr' ? 0.07 : 0.1, 10, 8), new THREE.MeshBasicMaterial({ color })); const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.0, 0.5, 6), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6 })); trail.rotation.z = Math.PI / 2; trail.position.x = -0.28; m.add(trail); m.position.set(colX(x), 0.75, laneZ(lane)); scene.add(m); shots.set(id, m); },
    updateShot(id, x) { const m = shots.get(id); if (m) m.position.x = colX(x); },
    removeShot(id, hit) { const m = shots.get(id); if (!m) return; if (hit) burst(m.position.x, m.position.z, m.material.color.getHex(), 6, 0.75); scene.remove(m); shots.delete(id); },
    pulse(lane, col, radius) { ringFx(colX(col), laneZ(lane), radius, 0xb06aff); },
    trap(lane, col) { ringFx(colX(col), laneZ(lane), 1.2, 0xffb020); burst(colX(col), laneZ(lane), 0xffb020, 30); },
    sweep(lane) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.2, T * 0.9), new THREE.MeshBasicMaterial({ color: 0x5ff0ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending })); bar.position.set(colX(-0.8), 0.6, laneZ(lane)); scene.add(bar); fx.push({ t: 0, life: 1.4, upd(dt, k) { bar.position.x = colX(-0.8 + k * (GRID.cols + 1.5)); }, end() { scene.remove(bar); } }); },
    breach() { cam.shake = 0.5; burst(vault.position.x, 0, 0xff2a3a, 40, 1.4); core.material.emissive.set(0xff2a3a); setTimeout(() => core.material.emissive.set(0x2ad0ff), 600); },
    chip(id, lane, col) { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 6), new THREE.MeshStandardMaterial({ color: 0x3affc8, emissive: 0x3affc8, emissiveIntensity: 1.4, metalness: 0.6 })); c.rotation.x = Math.PI / 2; g.add(c); g.position.set(colX(col), 1.2, laneZ(lane)); scene.add(g); shots.set('chip' + id, g); },
    removeChip(id) { const g = shots.get('chip' + id); if (!g) return; burst(g.position.x, g.position.z, 0x3affc8, 10, g.position.y); scene.remove(g); shots.delete('chip' + id); },
    chipAt(x, y, list) { // returns chip id near pointer
      const r = canvas.getBoundingClientRect(); let best = null, bd = 60;
      for (const ch of list) { const g = shots.get('chip' + ch.id); if (!g) continue; const p = g.position.clone().project(camera); const sx = (p.x + 1) / 2 * r.width + r.left, sy = (1 - p.y) / 2 * r.height + r.top; const d = Math.hypot(sx - x, sy - y); if (d < bd) { bd = d; best = ch.id; } }
      return best;
    },
    clear() { Object.keys(layerM).forEach((k) => { scene.remove(layerM[k]); delete layerM[k]; }); Object.values(heroes).forEach((h) => { h.g.visible = false; h.sel = false; }); [...defs.keys()].forEach((k) => api.removeDefense(k)); [...atks.keys()].forEach((k) => api.removeAttack(k)); [...shots.keys()].forEach((k) => { scene.remove(shots.get(k)); shots.delete(k); }); for (let l = 0; l < GRID.lanes; l++) api.laneGlow(l, false); },
    // heroes
    heroShow(key, on) { const h = heroes[key]; h.g.visible = on; if (on) { h.g.position.set(colX(h.x), 0, laneZ(h.lane)); } },
    heroMove(key, lane, x) { const h = heroes[key]; if (h.tl !== lane || Math.abs(h.tx - x) > 0.3) smokeFx(h.g.position.x, h.g.position.z, key === 'ws' ? 0x5ff0ff : 0x6a2aaa); h.tl = lane; h.tx = x; },
    heroSelect(key, on) { heroes[key].sel = on; },
    heroHit(key) { heroes[key].flash = 0.2; },
    heroSlash(key, lane, x) { slashFx(lane, x, key === 'ws' ? 0x9af4ff : 0xc08aff); heroes[key].flash = 0.12; },
    heroSweep(key, lane, x0, x1) { sweepFx(lane, x0, x1, key === 'ws' ? 0x5ff0ff : 0xb06aff); cam.shake = 0.2; },
    smoke(lane, x, color = 0x6a2aaa) { smokeFx(colX(x), laneZ(lane), color); },
    heroScreen(key) { const h = heroes[key]; if (!h.g.visible) return null; const p = h.g.position.clone(); p.y += h.h + 0.2; p.project(camera); const r = canvas.getBoundingClientRect(); return { x: (p.x + 1) / 2 * r.width + r.left, y: (1 - p.y) / 2 * r.height + r.top }; },
    screenOf(lane, col, y = 1.2) { const p = new THREE.Vector3(colX(col), y, laneZ(lane)).project(camera); const r = canvas.getBoundingClientRect(); return { x: (p.x + 1) / 2 * r.width + r.left, y: (1 - p.y) / 2 * r.height + r.top }; },
    // defense states
    jam(id, on) { const d = defs.get(id); if (!d) return; if (on && !d.jamM) { d.jamM = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.5, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xb06aff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); d.jamM.position.y = 0.75; d.g.add(d.jamM); smokeFx(d.g.position.x, d.g.position.z, 0x6a2aaa); } if (!on && d.jamM) { d.g.remove(d.jamM); d.jamM = null; burst(d.g.position.x, d.g.position.z, 0x5ff0ff, 12, 0.7); } },
    defLevel(id, lvl) { const d = defs.get(id); if (!d) return; (d.lvlM || []).forEach((m) => d.g.remove(m)); d.lvlM = []; for (let i = 1; i < lvl; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.5 - i * 0.04, 0.03, 6, 32), new THREE.MeshBasicMaterial({ color: 0xffd166 })); r.rotation.x = Math.PI / 2; r.position.y = 0.06 + i * 0.07; d.g.add(r); d.lvlM.push(r); } d.g.scale.setScalar(1.12); d.born = 0.15; burst(d.g.position.x, d.g.position.z, 0xffd166, 20, 0.6); ringFx(d.g.position.x, d.g.position.z, 0.8, 0xffd166); },
    rally(lane) { for (const d of defs.values()) if (Math.abs(d.g.position.z - laneZ(lane)) < 0.1) burst(d.g.position.x, d.g.position.z, 0x3aff9a, 10, 0.9); ringFx(colX(3.5), laneZ(lane), 2.5, 0x3aff9a); },
    layered(lane, on) { const k = 'L' + lane; if (on && !layerM[k]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(GRID.cols * T, T * 0.96), new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending })); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.045, laneZ(lane)); scene.add(m); layerM[k] = m; } if (!on && layerM[k]) { scene.remove(layerM[k]); delete layerM[k]; } },
    focusStandee(key) { Object.entries(standees).forEach(([k, g]) => { if (g.userData.art) g.userData.art.material.color.setHex(k === key ? (k === 'ws' ? 0xb0b0bc : 0xe0e0e8) : 0x707078); }); },
    resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); },
    render(dt, t) {
      skyMat.uniforms.time.value = t; pFill.material.uniforms.time.value = t; grade.uniforms.time.value = t % 100;
      grade.uniforms.bars.value += (barsTarget - grade.uniforms.bars.value) * Math.min(1, dt * 3);
      core.rotation.y += dt * 0.6; core.rotation.x += dt * 0.25; rings.forEach((r, i) => { r.rotation.x = t * (0.4 + i * 0.2); r.rotation.y = t * (0.3 - i * 0.15); });
      pRing.rotation.x = t * 0.5; globe.rotation.y += dt * 0.05;
      const ep = embers.geometry.attributes.position.array; for (let i = 0; i < eN; i++) { ep[i * 3 + 1] += dt * (0.3 + (i % 7) * 0.05); ep[i * 3] += Math.sin(t + i) * dt * 0.1; if (ep[i * 3 + 1] > 10) ep[i * 3 + 1] = -4; } embers.geometry.attributes.position.needsUpdate = true;
      const hideSt = camera.aspect < 1 && cam.mode === 'play'; Object.values(standees).forEach((g) => { g.visible = !hideSt; g.rotation.y = Math.atan2(camera.position.x - g.position.x, camera.position.z - g.position.z) * 0.35; if (g.userData.art) g.userData.art.position.y = g.userData.art.geometry.parameters.height / 2 + Math.sin(t * 1.2 + g.position.x) * 0.04; });
      for (const d of defs.values()) {
        d.born += dt; const sc = Math.min(1, d.born * 4); d.g.scale.setScalar(sc < 1 ? sc * (1.15 - 0.15 * sc) : 1);
        const u = d.g.userData; if (u.spin) u.spin.rotation.y = Math.PI / 2 + Math.sin(t * 2) * 0.15; if (u.spinY) d.g.rotation.y += dt; if (u.beam) u.beam.material.opacity = 0.3 + Math.sin(t * 6) * 0.15;
        if (u.head) u.head.scale.setScalar(d.flash > 0 ? 1.15 : 1); if (d.flash > 0) d.flash -= dt;
      }
      for (const a of atks.values()) {
        a.t += dt; const u = a.g.userData;
        if (u.billboard && u.art) u.art.quaternion.copy(camera.quaternion);
        else a.g.rotation.y = Math.PI + Math.sin(a.t * 6) * 0.08;
        if (u.spin) u.spin.rotation.y += dt * 3; if (u.wobble) a.g.scale.setScalar(1 + Math.sin(a.t * 5) * 0.05);
        if (a.type === 'bot' || a.type === 'phish' || a.type === 'cred') a.g.children[0].position.y = (a.type === 'bot' ? 0.7 : a.type === 'phish' ? 0.55 : 0.85) + Math.sin(a.t * 4) * 0.06;
        if (a.hit > 0) { a.hit -= dt; a.g.scale.setScalar(1.12); } else if (!u.wobble) a.g.scale.setScalar(a.type === 'bot' ? 0.85 : 1);
      }
      for (const h of Object.values(heroes)) {
        if (!h.g.visible) continue;
        h.x += (h.tx - h.x) * Math.min(1, dt * 7); h.lane += (h.tl - h.lane) * Math.min(1, dt * 7);
        h.g.position.set(colX(h.x), Math.abs(Math.sin(t * 2.2)) * 0.05, laneZ(h.lane));
        if (h.art) { h.art.quaternion.copy(camera.quaternion); h.art.scale.setScalar(h.flash > 0 ? 1.08 : 1); }
        if (h.flash > 0) h.flash -= dt;
        h.ring.material.opacity = h.sel ? 0.75 + Math.sin(t * 8) * 0.2 : 0.4; h.ring.scale.setScalar(h.sel ? 1.15 + Math.sin(t * 6) * 0.05 : 1); h.ring.rotation.z = t;
        h.beam.material.opacity = h.sel ? 0.16 : 0.06;
      }
      for (const d of defs.values()) if (d.jamM) { d.jamM.material.opacity = 0.2 + Math.random() * 0.3; d.jamM.rotation.y += dt * 4; }
      for (const m of Object.values(layerM)) m.material.opacity = 0.06 + Math.sin(t * 2) * 0.03;
      for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.t += dt; const k = Math.min(1, f.t / f.life); f.upd(dt, k); if (k >= 1) { f.end(); fx.splice(i, 1); } }
      for (const [k, g] of shots) if (String(k).startsWith('chip')) { g.rotation.y += dt * 3; }
      placeCamera(dt);
      composer.render();
    },
  };
  addEventListener('resize', api.resize); api.resize();
  api.setTheme('white');
  return api;
}

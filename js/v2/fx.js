// Cyber Blast 2.0 — cinematic post-processing, code-rain overlay and weather.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Q } from './config.js';

// Colour grade + lens: teal/orange film look, ANON green phosphor, DEFCON thermal.
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, time: { value: 0 }, mode: { value: 0 }, glitch: { value: 0 },
    aberr: { value: Q.aberration }, grain: { value: Q.grain }, vignette: { value: 0.9 }, res: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, mode, glitch, aberr, grain, vignette; uniform vec2 res; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    vec3 thermal(float l){
      vec3 c = mix(vec3(0.03,0.0,0.08), vec3(0.45,0.0,0.35), smoothstep(0.0,0.25,l));
      c = mix(c, vec3(1.0,0.12,0.05), smoothstep(0.2,0.55,l));
      return mix(c, vec3(1.0,0.92,0.45), smoothstep(0.55,0.95,l));
    }
    void main(){
      vec2 uv = vUv;
      if (glitch > 0.0) {
        float line = floor(uv.y * 48.0 + floor(time * 24.0) * 7.0);
        float r = hash(vec2(line, floor(time * 30.0)));
        uv.x += (r - 0.5) * 0.12 * glitch * step(0.72, r);
      }
      vec2 d = uv - 0.5;
      float ab = aberr * 0.02 * dot(d, d) * 4.0 + glitch * 0.012;
      vec3 col = vec3(texture2D(tDiffuse, uv + d * ab).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - d * ab).b);
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      if (mode < 0.5) {
        vec3 shadows = vec3(0.0, 0.035, 0.06) * (1.0 - l);
        col = col * vec3(1.05, 0.99, 0.94) + shadows;
        col = mix(vec3(l), col, 1.12);
      } else if (mode < 1.5) {
        col = vec3(0.15, 1.0, 0.55) * pow(l, 0.85) * 1.35 + vec3(0.0, 0.03, 0.01);
        col *= 0.88 + 0.12 * sin(uv.y * res.y * 1.4);
      } else {
        col = thermal(l * 1.15);
        col *= 0.92 + 0.08 * sin(uv.y * res.y * 0.9 + time * 6.0);
      }
      col += (hash(uv * res + time) - 0.5) * grain;
      col *= 1.0 - vignette * dot(d, d) * 1.6;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export function createPost(renderer, scene, camera) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  let bloom = null;
  if (Q.bloom) {
    bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), Q.bloomStrength, 0.5, 0.78);
    composer.addPass(bloom);
  }
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  return {
    composer, bloom, grade,
    setSize(w, h) { composer.setSize(w, h); grade.uniforms.res.value.set(w, h); },
    setPixelRatio(pr) { composer.setPixelRatio(pr); },
  };
}

// 2D "code rain" drawn over the 3D view in ANON vision. Original glyph set: binary, hex and symbols.
const GLYPHS = '01ABCDEF0123456789<>/{}[]#$%&*+=:;|'.split('');
export class CodeRain {
  constructor(canvas) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.on = false; this.t = 0;
    this.resize();
  }
  resize() {
    this.c.width = innerWidth; this.c.height = innerHeight;
    this.size = Q.codeRainSize;
    const cols = Math.ceil(innerWidth / this.size);
    this.drops = [];
    for (let i = 0; i < cols; i += Q.codeRainSkip) this.drops.push({ col: i, y: -Math.random() * 60, v: 10 + Math.random() * 22, len: 8 + Math.floor(Math.random() * 20), seed: Math.random() * 1000 });
  }
  set(on) { this.on = on; this.c.classList.toggle('on', on); if (!on) this.g.clearRect(0, 0, this.c.width, this.c.height); }
  draw(dt) {
    if (!this.on) return;
    this.t += dt;
    const g = this.g, s = this.size, H = this.c.height, rows = Math.ceil(H / s) + 1;
    g.clearRect(0, 0, this.c.width, H);
    g.font = s - 2 + 'px "Share Tech Mono", monospace';
    g.textAlign = 'center';
    for (const d of this.drops) {
      d.y += d.v * dt;
      if (d.y - d.len > rows) { d.y = -Math.random() * 20; d.v = 10 + Math.random() * 22; }
      const head = Math.floor(d.y);
      for (let k = 0; k < d.len; k++) {
        const row = head - k; if (row < 0 || row > rows) continue;
        const ch = GLYPHS[Math.floor(Math.abs(Math.sin(row * 12.9 + d.seed + Math.floor(this.t * 8 + k) * 0.37)) * GLYPHS.length) % GLYPHS.length];
        const a = (1 - k / d.len) * (k === 0 ? 1 : 0.55);
        g.fillStyle = k === 0 ? `rgba(220,255,235,${a})` : `rgba(40,255,130,${a})`;
        g.fillText(ch, d.col * s + s / 2, row * s);
      }
    }
  }
}

// Night rain streaks that follow the camera (web edition).
export class Rain {
  constructor(scene, count) {
    this.count = count; this.area = new THREE.Vector3(140, 70, 140);
    this.pos = new Float32Array(count * 6); this.base = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { this.base[i * 3] = Math.random(); this.base[i * 3 + 1] = Math.random(); this.base[i * 3 + 2] = Math.random(); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.mesh = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.32, depthWrite: false }));
    this.mesh.frustumCulled = false;
    scene.add(this.mesh); this.t = 0;
  }
  update(dt, cam) {
    this.t += dt;
    const A = this.area, P = this.pos, fall = this.t * 1.1;
    for (let i = 0; i < this.count; i++) {
      const bx = this.base[i * 3], by = this.base[i * 3 + 1], bz = this.base[i * 3 + 2];
      const x = cam.x + (((bx * A.x - cam.x) % A.x) + A.x) % A.x - A.x / 2;
      const z = cam.z + (((bz * A.z - cam.z) % A.z) + A.z) % A.z - A.z / 2;
      const y = cam.y - A.y * 0.4 + ((((by - fall) % 1) + 1) % 1) * A.y;
      const o = i * 6; P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = x + 0.15; P[o + 4] = y + 1.6; P[o + 5] = z;
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
  }
  set visible(v) { this.mesh.visible = v; }
}

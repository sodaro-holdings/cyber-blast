// Cyber Blast: Insider Access — cinematic rendering: image-based lighting, ambient occlusion,
// soft key-light shadows and a film grade (lens vignette, chromatic fringe, grain, teal/amber split tone,
// letterbox bars on the title shot).
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const FilmGrade = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, vignette: { value: 0.32 }, grain: { value: 0.045 }, fringe: { value: 0.0011 }, bars: { value: 0 }, aspect: { value: 1.6 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, vignette, grain, fringe, bars, aspect; varying vec2 vUv;
    float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time * 61.7) * 43758.5453); }
    void main(){
      vec2 d = vUv - 0.5; float r2 = dot(d * vec2(aspect, 1.0), d * vec2(aspect, 1.0));
      vec3 c;
      c.r = texture2D(tDiffuse, vUv + d * fringe * (1.0 + r2 * 6.0)).r;
      c.g = texture2D(tDiffuse, vUv).g;
      c.b = texture2D(tDiffuse, vUv - d * fringe * (1.0 + r2 * 6.0)).b;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      // split tone: teal shadows, warm highlights, gentle S-curve
      c = mix(c, c * vec3(0.92, 1.0, 1.08) + vec3(0.0, 0.006, 0.014), 1.0 - smoothstep(0.0, 0.45, l));
      c = mix(c, c * vec3(1.06, 1.0, 0.92), smoothstep(0.45, 1.0, l));
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
      c *= 1.0 - vignette * smoothstep(0.12, 0.85, r2);
      c += (rnd(vUv * 1000.0) - 0.5) * grain;
      if (abs(vUv.y - 0.5) > 0.5 - bars) c = vec3(0.0);
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

export function setupCinema({ renderer, scene, camera, composer, hq }) {
  // image-based lighting for realistic reflections on skin, fabric, glass and floors
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  scene.environment = env;
  const tune = () => scene.traverse((o) => { const m = o.material; if (m && m.isMeshStandardMaterial && !m.userData.tuned) { m.envMapIntensity = m.isMeshPhysicalMaterial ? 0.45 : 0.28; m.userData.tuned = true; } });
  tune();

  // soft overhead key light with contact shadows (desktop)
  const key = new THREE.DirectionalLight(0xfff1de, hq ? 0.8 : 0.55);
  key.position.set(4, 24, 9); key.target.position.set(-1, 0, 0); scene.add(key, key.target);
  if (hq) {
    key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -22, right: 22, top: 17, bottom: -17, near: 1, far: 50 }); key.shadow.camera.updateProjectionMatrix();
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 4;
    scene.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const basic = o.material.isMeshBasicMaterial || o.material.transparent;
      const flat = o.geometry && o.geometry.type === 'PlaneGeometry';
      o.receiveShadow = !o.material.isMeshBasicMaterial && !(flat && o.position.y > 3.0);
      o.castShadow = !basic && !flat && o.position.y < 3.0;
    });
  }
  // tone down the old flat fill now that IBL + key light carry the scene
  scene.traverse((o) => { if (o.isHemisphereLight) o.intensity = hq ? 0.45 : 0.75; if (o.isDirectionalLight && o !== key) o.intensity *= 0.4; });

  // ambient occlusion (loaded on demand so a missing addon can never block the game)
  if (hq) {
    import('three/addons/postprocessing/GTAOPass.js').then(({ GTAOPass }) => {
      const ao = new GTAOPass(scene, camera, innerWidth, innerHeight);
      ao.output = GTAOPass.OUTPUT.Default; ao.blendIntensity = 0.85;
      ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: 12 });
      ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
      composer.insertPass(ao, 1); api.ao = ao;
    }).catch(() => { /* no AO on this build */ });
  }

  const grade = new ShaderPass(FilmGrade);
  if (!hq) { grade.uniforms.fringe.value = 0.0008; grade.uniforms.grain.value = 0.03; }
  composer.addPass(grade);

  let bars = 0;
  const api = {
    ao: null, tune,
    update(dt, t, letterbox) {
      grade.uniforms.time.value = t % 100;
      bars += ((letterbox ? 0.1 : 0) - bars) * Math.min(1, dt * 3); grade.uniforms.bars.value = bars;
    },
    resize(w, h) { grade.uniforms.aspect.value = w / h; if (api.ao) api.ao.setSize(w, h); },
  };
  return api;
}

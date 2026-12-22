// Cyber Blast 2.0 — per-edition quality settings.
// The web and mobile editions share one engine; these knobs are what make them different.
export const PLATFORM = window.CB_PLATFORM === 'mobile' ? 'mobile' : 'web';
const dpr = window.devicePixelRatio || 1;

export const Q = PLATFORM === 'mobile'
  ? {
      pixelRatio: Math.min(dpr, 1.25), minPixelRatio: 0.6, antialias: false,
      bloom: true, bloomStrength: 0.75, aberration: 0.35, grain: 0.03,
      buildings: 300, farBuildings: 140, palmsStep: 34, lightStep: 62,
      rain: false, rainDrops: 0, codeRainSize: 18, codeRainSkip: 2,
      fog: 0.0016, far: 2400, shards: 30, typeSpeed: 4, skyTraffic: 14,
    }
  : {
      pixelRatio: Math.min(dpr, 1.75), minPixelRatio: 0.75, antialias: true,
      bloom: true, bloomStrength: 0.85, aberration: 0.8, grain: 0.05,
      buildings: 660, farBuildings: 300, palmsStep: 24, lightStep: 44,
      rain: true, rainDrops: 1800, codeRainSize: 18, codeRainSkip: 1,
      fog: 0.0011, far: 3200, shards: 36, typeSpeed: 3, skyTraffic: 36,
    };

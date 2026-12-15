import * as THREE from 'three';

/**
 * Procedural textures built from typed arrays (expo-gl uploads typed arrays directly; no image decoding).
 */
function make(w: number, h: number, px: (x: number, y: number) => [number, number, number, number?], srgb = true) {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b, a = 255] = px(x, y);
      const i = (y * w + x) * 4;
      data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = a;
    }
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

// Small deterministic noise.
const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const cache = new Map<string, THREE.Texture>();
const once = (k: string, f: () => THREE.Texture) => cache.get(k) ?? (cache.set(k, f()), cache.get(k)!);

/** Laptop/phone wallpaper: forest-to-lime gradient with soft hills. */
export const screenTexture = () => once('screen', () => make(128, 96, (x, y) => {
  const u = x / 127, v = y / 95;
  const hill = 0.62 + 0.08 * Math.sin(u * 6.0) + 0.05 * Math.sin(u * 13 + 1);
  if (v > hill) return [Math.round(lerp(30, 22, v) ), Math.round(lerp(110, 91, v)), Math.round(lerp(70, 64, v))];
  return [Math.round(lerp(216, 120, v)), Math.round(lerp(237, 180, v)), Math.round(lerp(131, 220, v))];
}));

/** Green circuit board with copper traces. */
export const pcbTexture = () => once('pcb', () => make(128, 128, (x, y) => {
  const trace = (x % 16 === 3 && y % 32 < 24) || (y % 20 === 7 && x % 40 < 30) || (Math.abs(((x + y) % 46) - 23) < 1 && x % 64 < 40);
  const pad = x % 32 < 3 && y % 32 < 3;
  if (pad) return [210, 180, 110];
  if (trace) return [196, 150, 82];
  const n = hash(x, y) * 10;
  return [24 + n, 100 + n, 60 + n];
}));

/** Brushed aluminium (slight horizontal streaks). */
export const brushedTexture = () => once('brushed', () => make(256, 256, (x, y) => {
  // Fine horizontal streaks: per-row variation plus faint long scratches, no blocky patches.
  const row = hash(0, y) * 10 + hash(1, Math.floor(y / 2)) * 6;
  const scratch = hash(Math.floor(x / 64), y) > 0.97 ? 8 : 0;
  const c = 222 + row + scratch - 8;
  return [c, c + 1, c + 3];
}));

/** Corrugated cardboard: warm brown with fibre noise. */
export const cardboardTexture = () => once('cardboard', () => make(128, 128, (x, y) => {
  const n = hash(x, y) * 18 + hash(Math.floor(x / 3), Math.floor(y / 9)) * 10;
  return [196 + n * 0.6, 160 + n * 0.5, 112 + n * 0.4];
}));

/** Wood grain. */
export const woodTexture = () => once('wood', () => make(256, 64, (x, y) => {
  const ring = Math.sin((y + Math.sin(x * 0.03) * 6 + hash(0, y) * 2) * 0.55) * 0.5 + 0.5;
  const n = hash(x, y) * 10;
  return [lerp(214, 170, ring) + n, lerp(176, 128, ring) + n, lerp(122, 82, ring) + n];
}));

/** Woven fabric. */
export const fabricTexture = (hex: number) => once(`fabric${hex}`, () => make(64, 64, (x, y) => {
  const c = new THREE.Color(hex);
  const weave = ((x + (y % 2)) % 2 === 0 ? 1 : 0.88) * (0.94 + hash(x, y) * 0.06);
  return [c.r * 255 * weave, c.g * 255 * weave, c.b * 255 * weave];
}));

/** Generic product label: white with a coloured band and two text-like lines. */
export const labelTexture = (hex: number) => once(`label${hex}`, () => make(256, 64, (x, y) => {
  const c = new THREE.Color(hex);
  const v = y / 63;
  const wave = 0.55 + 0.08 * Math.sin((x / 255) * Math.PI * 4);
  if (v > wave) return [c.r * 255, c.g * 255, c.b * 255];
  if ((v > 0.18 && v < 0.26 && x % 256 > 40 && x % 256 < 200) || (v > 0.34 && v < 0.38 && x % 256 > 60 && x % 256 < 180)) return [60, 80, 72];
  return [250, 250, 246];
}));

/** Soft round shadow for under the model. */
export const shadowTexture = () => once('shadow-v2', () => make(256, 256, (x, y) => {
  const d = Math.hypot(x - 127.5, y - 127.5) / 128;
  const a = (Math.exp(-d * d * 5) * 0.20 + Math.exp(-d * d * 30) * 0.40) * (1 - THREE.MathUtils.smoothstep(d, 0.8, 1));
  return [24, 23, 21, a * 255];
}, false));

/**
 * Studio environment for reflections: soft grey floor, bright ceiling, two softbox panels and a rim strip.
 * Equirectangular, 8-bit, so it works without float render targets (not available in every GL driver).
 */
export const studioEnv = () => once('studio', () => {
  const t = make(256, 128, (x, y) => {
    const u = x / 255, v = y / 127;
    let c = v < 0.5 ? lerp(250, 205, v * 2) : lerp(150, 70, (v - 0.5) * 2);
    const box = (cu: number, cv: number, hw: number, hh: number) => Math.abs(u - cu) < hw && Math.abs(v - cv) < hh;
    if (box(0.2, 0.35, 0.07, 0.12) || box(0.7, 0.32, 0.09, 0.1)) c = 255;
    if (Math.abs(v - 0.5) < 0.015) c = 235;
    return [c, c, c * 0.99];
  });
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
});

/** Brushed can-end metal with a scored opening outline. */
export const canEndTexture = () => once('canEnd', () => make(128, 128, (x, y) => {
  const d = Math.hypot(x - 64, y - 64) / 64;
  const ring = Math.abs(d - 0.78) < 0.03 || Math.abs(d - 0.9) < 0.02 ? -30 : 0;
  const score = Math.abs(Math.hypot((x - 64) / 0.7, y - 40) - 22) < 1.4 ? -40 : 0;
  const n = hash(Math.floor(Math.atan2(y - 64, x - 64) * 40), Math.floor(d * 6)) * 18;
  const c = 205 + n + ring + score;
  return [c, c + 3, c + 6];
}));

/** Higher-detail motherboard: solder mask, dense traces, vias, silkscreen outlines. */
export const pcbFineTexture = () => once('pcbFine', () => make(512, 256, (x, y) => {
  const n = hash(x, y) * 8;
  let r = 18 + n, g = 92 + n, b = 58 + n;
  const tr = (y % 9 === 4 && (x + y * 3) % 70 < 52) || (x % 13 === 6 && (y + x) % 50 < 34) || (Math.abs(((x - y) % 40 + 40) % 40 - 20) < 0.6 && x % 90 < 60);
  if (tr) { r = 40; g = 140; b = 90; }
  if (x % 23 === 0 && y % 17 === 0) { r = 205; g = 170; b = 95; }
  const silk = (x % 64 === 10 || x % 64 === 40) && y % 32 > 6 && y % 32 < 26 || (y % 32 === 6 || y % 32 === 26) && x % 64 > 10 && x % 64 < 40;
  if (silk) { r = 230; g = 236; b = 232; }
  return [r, g, b];
}));

/** Battery pack label: dark wrap with a white label block, text lines and warning symbols. */
export const batteryLabelTexture = () => once('battLabel', () => make(256, 96, (x, y) => {
  const inLabel = x > 70 && x < 220 && y > 18 && y < 78;
  if (!inLabel) { const n = hash(x, y) * 6; return [44 + n, 50 + n, 48 + n]; }
  const line = [26, 34, 42, 50].some((ly) => y >= ly && y < ly + 3 && x < 200 - (ly % 3) * 20);
  const icon = Math.hypot(x - 200, y - 62) < 9 && Math.hypot(x - 200, y - 62) > 6;
  return line || icon ? [40, 52, 48] : [236, 238, 232];
}));

/** Key cap with a faint legend mark. */
export const keyTexture = () => once('key', () => make(32, 32, (x, y) => {
  const mark = x > 9 && x < 15 && y > 8 && y < 14;
  return mark ? [190, 196, 194] : [30 + hash(x, y) * 4, 34, 33];
}));

/** Uncoated kraft: small fibre variation, no painted-on dark stripes. */
export const kraftTexture = () => once('kraft-v2', () => make(512, 256, (x, y) => {
  const grain = (hash(x, y) - 0.5) * 7;
  const fibre = (hash(Math.floor(x / 2), Math.floor(y / 7)) - 0.5) * 3;
  return [190 + grain + fibre, 153 + grain * 0.8 + fibre, 108 + grain * 0.65 + fibre];
}));

export const paperFiberTexture = () => once('paper-fibre', () => make(512, 256, (x, y) => {
  const n = (hash(x, y) - 0.5) * 4 + (hash(Math.floor(x / 2), Math.floor(y / 5)) - 0.5) * 2;
  return [242 + n, 237 + n, 224 + n];
}));

/** Data maps are linear. Fine grain changes the normal, not the paper's silhouette. */
export const paperBumpTexture = () => once('paper-bump', () => make(256, 256, (x, y) => {
  const n = 125 + (hash(x, y) - 0.5) * 34 + (hash(Math.floor(x / 2), Math.floor(y / 5)) - 0.5) * 12;
  return [n, n, n];
}, false));

export const moldedPlasticBumpTexture = () => once('plastic-grain', () => make(256, 256, (x, y) => {
  const n = 128 + (hash(x, y) - 0.5) * 16;
  return [n, n, n];
}, false));

export const brushedRoughnessTexture = () => once('metal-roughness', () => make(256, 256, (x, y) => {
  const n = 204 + (hash(0, y) - 0.5) * 24 + (hash(x, y) - 0.5) * 6;
  return [n, n, n];
}, false));

/** Paper cup print: white with a muted recycling mark. */
export const cupPrintTexture = () => once('cupPrint', () => make(256, 128, (x, y) => {
  const cx = 128, cy = 70;
  const d = Math.hypot(x - cx, y - cy);
  const a = Math.atan2(y - cy, x - cx);
  const ring = d > 17 && d < 23 && Math.sin(a * 3) > -0.2;
  const n = hash(x, y) * 4;
  return ring ? [52, 112, 82] : [246 + n, 244 + n, 238 + n];
}));

/** Switched-off glossy display: near-black with a soft diagonal reflection band. */
export const displayTexture = () => once('display', () => make(256, 160, (x, y) => {
  const u = x / 255, v = y / 159;
  const band = Math.exp(-(((u - v * 0.7) - 0.18) ** 2) / 0.006) * 26 + Math.exp(-(((u - v * 0.7) - 0.34) ** 2) / 0.0015) * 12;
  const vignette = 6 * (1 - Math.abs(u - 0.5)) * (1 - Math.abs(v - 0.5));
  const c = 8 + band + vignette;
  return [c, c + 1, c + 2];
}));

/** Lid back: brushed metal with a small centred emblem outline (generic, no brand). */
export const lidTexture = () => once('lid', () => make(256, 160, (x, y) => {
  const row = hash(0, y) * 9 + hash(1, Math.floor(y / 2)) * 5;
  const d = Math.hypot((x - 128) / 1.0, (y - 80) / 1.0);
  const emblem = Math.abs(d - 13) < 1.4 ? -22 : 0;
  const c = 214 + row + emblem - 8;
  return [c, c + 1, c + 3];
}));

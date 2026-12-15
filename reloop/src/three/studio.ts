import * as THREE from 'three';

let environment: THREE.CompressedCubeTexture | undefined;

/** Original procedural studio; all mip levels are GGX-filtered on the CPU once.
 * Byte cubemaps avoid requiring float framebuffer extensions in Expo GL.
 * The mip/roughness mapping matches the installed Three.js r187 PMREM format.
 */
export function studioEnvironment() {
  if (environment) return environment;
  const size = 64, maxLod = Math.log2(size);
  const n = new THREE.Vector3(), tangent = new THREE.Vector3(), bitangent = new THREE.Vector3(), h = new THREE.Vector3(), l = new THREE.Vector3();
  const up = new THREE.Vector3();
  const panels = [
    { direction: new THREE.Vector3(-0.7, 0.6, 1).normalize(), width: 0.30, height: 0.70, power: 0.85 },
    { direction: new THREE.Vector3(0.9, 0.2, 0.5).normalize(), width: 0.18, height: 0.75, power: 0.65 },
    { direction: new THREE.Vector3(0.1, 0.8, -1).normalize(), width: 0.55, height: 0.35, power: 0.8 },
  ].map((p) => ({ ...p, right: new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), p.direction).normalize(), up: new THREE.Vector3() }));
  panels.forEach((p) => p.up.crossVectors(p.direction, p.right));
  const radiance = (d: THREE.Vector3) => {
    let value = 0.085 + 0.075 * THREE.MathUtils.smoothstep(d.y, -0.4, 0.9);
    for (const p of panels) {
      const facing = d.dot(p.direction);
      if (facing <= 0) continue;
      const x = d.dot(p.right) / facing / p.width, y = d.dot(p.up) / facing / p.height;
      value += p.power * Math.exp(-Math.pow(x, 6) - Math.pow(y, 6));
    }
    return Math.min(value, 1);
  };
  const direction = (face: number, u: number, v: number) => {
    switch (face) {
      case 0: n.set(1, -v, -u); break;
      case 1: n.set(-1, -v, u); break;
      case 2: n.set(u, 1, v); break;
      case 3: n.set(u, -1, -v); break;
      case 4: n.set(u, -v, 1); break;
      default: n.set(-u, -v, -1);
    }
    return n.normalize();
  };
  const levels: THREE.DataTexture[][] = [];
  for (let lod = 0; lod <= maxLod; lod++) {
    const width = size >> lod;
    const roughness = 1 - Math.sqrt(1 - lod / maxLod);
    const alphaSquared = roughness ** 4;
    const samples = lod === 0 ? 1 : 96;
    const faces: THREE.DataTexture[] = [];
    for (let face = 0; face < 6; face++) {
      const data = new Uint8Array(width * width * 4);
      for (let y = 0; y < width; y++) for (let x = 0; x < width; x++) {
        direction(face, (x + 0.5) / width * 2 - 1, (y + 0.5) / width * 2 - 1);
        up.set(0, Math.abs(n.y) < 0.95 ? 1 : 0, Math.abs(n.y) < 0.95 ? 0 : 1);
        tangent.crossVectors(up, n).normalize(); bitangent.crossVectors(n, tangent);
        let sum = 0, weight = 0;
        for (let k = 0; k < samples; k++) {
          if (lod === 0) { sum = radiance(n); weight = 1; break; }
          const u = (k + 0.5) / samples, phi = k * 2.399963229728653;
          const cosTheta = Math.sqrt((1 - u) / (1 + (alphaSquared - 1) * u));
          const sinTheta = Math.sqrt(1 - cosTheta * cosTheta);
          h.copy(n).multiplyScalar(cosTheta).addScaledVector(tangent, Math.cos(phi) * sinTheta).addScaledVector(bitangent, Math.sin(phi) * sinTheta);
          l.copy(h).multiplyScalar(2 * n.dot(h)).sub(n).normalize();
          const ndl = Math.max(n.dot(l), 0);
          sum += radiance(l) * ndl; weight += ndl;
        }
        const value = sum / Math.max(weight, 1e-5) * 255, index = (y * width + x) * 4;
        data[index] = value; data[index + 1] = value; data[index + 2] = value * 0.985; data[index + 3] = 255;
      }
      faces.push(new THREE.DataTexture(data, width, width, THREE.RGBAFormat));
    }
    levels.push(faces);
  }
  // Three's packed cubemap path accepts uncompressed RGBA as well as compressed formats.
  // It keeps base + mip metadata together, as required by r187's PMREM shader.
  const images = Array.from({ length: 6 }, (_, face) => ({
    width: size, height: size,
    mipmaps: levels.map((level) => level[face].image),
  }));
  const texture = new THREE.CompressedCubeTexture(images);
  texture.name = 'ReLoop procedural GGX studio';
  texture.isPMREMTexture = true;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  environment = texture;
  return texture;
}

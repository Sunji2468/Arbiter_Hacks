import * as THREE from 'three';

export type Profile = [number, number][];

/** Revolved manufacturing cross-section. V follows distance, not point index. */
export function revolve(profile: Profile, segments = 128, corrugation?: (angle: number, radius: number, y: number) => number) {
  const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const distances = [0];
  for (let j = 1; j < profile.length; j++) distances.push(distances[j - 1] + Math.hypot(profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]));
  const length = distances[distances.length - 1] || 1;
  for (let i = 0; i <= segments; i++) {
    const angle = i / segments * Math.PI * 2;
    for (let j = 0; j < profile.length; j++) {
      const index = i * profile.length + j;
      const [r, y] = profile[j];
      const radius = r + (corrugation?.(angle, r, y) ?? 0);
      position.setXYZ(index, Math.sin(angle) * radius, y, Math.cos(angle) * radius);
      uv.setXY(index, i / segments, distances[j] / length);
    }
  }
  if (corrugation) geometry.computeVertexNormals();
  return geometry;
}

/** Tiny quadratic edge fillets preserve a drawn profile's silhouette and flat faces. */
export function filletProfile(profile: Profile, radius = 0.008, steps = 4): Profile {
  const out: Profile = [profile[0]];
  for (let i = 1; i < profile.length - 1; i++) {
    const a = new THREE.Vector2(...profile[i - 1]), b = new THREE.Vector2(...profile[i]), c = new THREE.Vector2(...profile[i + 1]);
    const trim = Math.min(radius, a.distanceTo(b) * 0.24, b.distanceTo(c) * 0.24);
    const start = b.clone().lerp(a, trim / Math.max(a.distanceTo(b), 1e-6));
    const end = b.clone().lerp(c, trim / Math.max(c.distanceTo(b), 1e-6));
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      out.push([start.x * (1 - t) ** 2 + b.x * 2 * t * (1 - t) + end.x * t * t, start.y * (1 - t) ** 2 + b.y * 2 * t * (1 - t) + end.y * t * t]);
    }
  }
  out.push(profile[profile.length - 1]);
  return out;
}

/** Loft closed rounded-rectangle sections, useful for vacuum-formed trays and shell recesses. */
export function roundedTray(width: number, depth: number, height: number, corner: number, wall = 0.016) {
  const rings = [
    [0, 0, -height / 2 + wall, 0],
    [width - 0.15, depth - 0.15, -height / 2 + wall, corner * 0.8],
    [width - wall * 2, depth - wall * 2, height / 2 - wall, corner],
    [width, depth, height / 2, corner + wall],
    [width + 0.035, depth + 0.035, height / 2 - 0.006, corner + wall],
    [width + 0.035, depth + 0.035, height / 2 - wall, corner + wall],
    [width - 0.12, depth - 0.12, -height / 2, corner * 0.8],
    [0, 0, -height / 2, 0],
  ];
  const count = 128;
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  rings.forEach(([w, d, y, r], j) => {
    for (let i = 0; i <= count; i++) {
      const quadrant = Math.min(3, Math.floor(i / (count / 4)));
      const a = (i / count) * Math.PI * 2;
      const sx = quadrant < 2 ? 1 : -1, sz = quadrant === 0 || quadrant === 3 ? 1 : -1;
      positions.push(sx * (w / 2 - r) + Math.sin(a) * r, y, sz * (d / 2 - r) + Math.cos(a) * r);
      uvs.push(i / count, j / (rings.length - 1));
      if (j && i) {
        const b = j * (count + 1) + i, a0 = b - count - 1;
        indices.push(a0 - 1, b - 1, a0, b - 1, b, a0);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

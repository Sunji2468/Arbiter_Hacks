import * as THREE from 'three';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paperFiberTexture, paperBumpTexture, kraftTexture, moldedPlasticBumpTexture } from '../textures';
import { revolve, type Profile } from './surfaces';

// Model-space dimensions; roughly a 12oz cup. Sleeve clearance is radial, not a scale guess.
export const CUP = { bottomY: -1.06, topY: 0.97, bottomR: 0.443, topR: 0.645, wall: 0.013, sleeveBottom: -0.22, sleeveTop: 0.48, clearance: 0.009, sleeveWall: 0.024 };
export const cupRadius = (y: number) => THREE.MathUtils.lerp(CUP.bottomR, CUP.topR, (y - CUP.bottomY) / (CUP.topY - CUP.bottomY));
const paper = () => new THREE.MeshStandardMaterial({ color: 0xffffff, map: paperFiberTexture(), bumpMap: paperBumpTexture(), bumpScale: 0.0012, roughness: 0.86, metalness: 0, envMapIntensity: 0.45 });
const plastic = () => new THREE.MeshStandardMaterial({ color: 0x292b2a, roughness: 0.34, metalness: 0, bumpMap: moldedPlasticBumpTexture(), bumpScale: 0.00055, envMapIntensity: 0.85 });
const namedMesh = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material) => { const m = new THREE.Mesh(geometry, material); m.name = name; return m; };

export function buildCupBody() {
  // One continuous cross-section: recessed bottom, folded foot, outer wall, rolled lip,
  // inner wall and the inside floor. No cap spans the mouth of the cup.
  const profile: Profile = [[0, -1.045], [0.39, -1.045], [0.414, -1.056], [0.425, -1.093], [0.436, -1.1], [0.443, -1.093], [0.443, -1.06], [0.645, 0.97]];
  for (let i = 0; i <= 40; i++) {
    const a = -Math.PI / 3 + i / 40 * Math.PI * 5 / 3;
    profile.push([0.634 + Math.cos(a) * 0.023, 0.990 + Math.sin(a) * 0.023]);
  }
  profile.push([0.632, 0.951], [0.430, -1.014], [0.417, -1.026], [0, -1.026]);
  const body = namedMesh('Hollow paper wall and rolled rim', revolve(profile, 192), paper());
  const seam = namedMesh('Folded bottom seam', revolve([[0.441, -1.084], [0.444, -1.082], [0.445, -1.077], [0.443, -1.074]], 192), paper());
  // A narrow vertical lap, on the back, slightly proud of the paper wall.
  const lap = new THREE.CylinderGeometry(cupRadius(0.955) + 0.0015, cupRadius(-1.05) + 0.0015, 2.005, 8, 1, true, Math.PI - 0.009, 0.018);
  lap.translate(0, -0.0475, 0);
  const joint = namedMesh('Paper lap seam', lap, paper());
  return new THREE.Group().add(body, seam, joint);
}

export function buildCupSleeve() {
  const { sleeveBottom: b, sleeveTop: t, clearance: c, sleeveWall: w } = CUP;
  const inner = (y: number) => cupRadius(y) + c;
  // Closed section with chamfered cut edges, inner liner and corrugated outer paper.
  const profile: Profile = [
    [inner(b), b + 0.004], [inner(t), t - 0.004], [inner(t) + 0.003, t],
    [inner(t) + w - 0.004, t], [inner(t) + w, t - 0.005],
    [inner(t - 0.018) + w, t - 0.018], [inner(b + 0.018) + w, b + 0.018],
    [inner(b) + w, b + 0.005], [inner(b) + w - 0.004, b], [inner(b) + 0.003, b], [inner(b), b + 0.004],
  ];
  const geometry = revolve([...profile].reverse(), 768, (a, r, y) => {
    const outside = r > inner(y) + w * 0.65;
    const edgeFade = THREE.MathUtils.smoothstep(y, b, b + 0.018) * (1 - THREE.MathUtils.smoothstep(y, t - 0.018, t));
    return outside ? Math.cos(a * 96) * 0.0018 * edgeFade : 0;
  });
  const sleeve = namedMesh('Tapered cardboard sleeve with closed cut edges', geometry,
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: kraftTexture(), bumpMap: paperBumpTexture(), bumpScale: 0.0018, roughness: 0.94, metalness: 0, envMapIntensity: 0.35 }));
  return new THREE.Group().add(sleeve);
}

// Raised, smoothly molded drinking spout; continuous across the deck and outer shoulder.
function lidHeight(x: number, z: number) {
  const r = Math.hypot(x, z);
  const spout = 0.105 * THREE.MathUtils.smoothstep(z, 0.15, 0.46) * (1 - THREE.MathUtils.smoothstep(r, 0.54, 0.695));
  const recess = -0.012 * (1 - THREE.MathUtils.smoothstep(r, 0.27, 0.32));
  return spout + recess;
}
function mold(geometry: THREE.BufferGeometry) {
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + lidHeight(p.getX(i), p.getZ(i)));
  geometry.computeVertexNormals();
  return geometry;
}

function aperture(cx: number, cz: number, rx: number, rz: number) {
  const p = new THREE.Path();
  p.absellipse(cx, -cz, rx, rz, 0, Math.PI * 2, true, 0);
  return p;
}

/** Molded snap-fit lid: closed underside, recessed deck, real sip/vent holes and rounded flanges. */
export function buildCupLid() {
  const material = plastic();
  const shell = mold(revolve([
    [0.553, 1.175], [0.575, 1.175], [0.598, 1.173], [0.611, 1.165],
    [0.633, 1.125], [0.646, 1.115], [0.678, 1.113],
    [0.691, 1.106], [0.695, 1.095], [0.706, 1.091], [0.710, 1.085],
    [0.710, 1.071], [0.705, 1.065], [0.688, 1.061], [0.680, 1.048],
    [0.676, 1.020], [0.668, 1.015], [0.660, 1.020], [0.658, 1.050],
    [0.667, 1.077], [0.672, 1.087], [0.641, 1.099], [0.620, 1.113],
    [0.601, 1.151], [0.586, 1.160], [0.553, 1.160],
  ].reverse() as Profile, 192));
  const deck = new THREE.Shape();
  deck.absarc(0, 0, 0.553, 0, Math.PI * 2, false);
  deck.holes.push(aperture(0, 0.422, 0.126, 0.051), aperture(0, -0.26, 0.013, 0.013));
  const deckGeometry = new THREE.ShapeGeometry(deck, 64);
  deckGeometry.rotateX(-Math.PI / 2);
  // Subdivide the deck before deforming; long cap triangles otherwise flatten the spout.
  const tessellated = new TessellateModifier(0.09, 5).modify(deckGeometry);
  deckGeometry.dispose();
  const topGeometry = mergeVertices(tessellated);
  tessellated.dispose();
  topGeometry.translate(0, 1.175, 0);
  mold(topGeometry);
  const bottomGeometry = topGeometry.clone();
  bottomGeometry.translate(0, -0.015, 0);
  const underside = plastic(); underside.side = THREE.BackSide;
  const g = new THREE.Group().add(namedMesh('Snap-fit flange and molded shoulder', shell, material), namedMesh('Recessed lid deck and raised drinking spout', topGeometry, material), namedMesh('Lid underside', bottomGeometry, underside));
  // Rounded walls of both openings: holes run all the way through the lid.
  for (const [z, rx, rz] of [[0.422, 0.126, 0.051], [-0.26, 0.013, 0.013]]) {
    const wall = revolve([[1, 1.175], [0.96, 1.176], [0.94, 1.172], [0.96, 1.163], [1, 1.160]], 96);
    const p = wall.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * rx, p.getY(i), p.getZ(i) * rz + z);
    g.add(namedMesh(z > 0 ? 'Rounded drinking aperture' : 'Air vent', mold(wall), material));
  }
  return g;
}

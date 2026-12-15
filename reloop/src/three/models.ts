import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Component, ModelKind } from '../types';
import { buildCupBody, buildCupSleeve, buildCupLid } from './geometry/cup';
import { revolve, filletProfile, roundedTray } from './geometry/surfaces';
import { paperBumpTexture, moldedPlasticBumpTexture, brushedRoughnessTexture } from './textures';
import { MATERIALS } from '../data/materials';
import { batteryLabelTexture, displayTexture, lidTexture, brushedTexture, canEndTexture, cardboardTexture, cupPrintTexture, fabricTexture, keyTexture, kraftTexture, labelTexture, pcbFineTexture, pcbTexture, screenTexture, woodTexture } from './textures';

/**
 * Reusable, illustrative product assemblies with manufactured profiles, shell thickness and surface finishes.
 * They show typical parts and how they come apart. They are not manufacturer models; the UI says so.
 * Units: roughly 3 units across. buildModel() normalises size for the camera.
 */

export interface PartNode { id: string; node: THREE.Group; offset: THREE.Vector3; /** Accessory shown only when parts are separated. */ accessory?: boolean }
export interface BuiltModel { root: THREE.Group; parts: PartNode[]; photoTarget?: { mesh: THREE.Mesh; kind: 'cylinder' } }

// ---------- Materials ----------
// One physically based material family (fewer shader programs = fast first frame on mobile GPUs).
// All families share calibrated finishes; a filtered studio environment supplies soft reflections.
type SP = THREE.MeshStandardMaterialParameters;
const std = (o: SP) => new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0, envMapIntensity: 0.8, ...o });
const ref = std;
const phys = std;
const M = {
  alu: () => std({ color: 0xe4e8ea, map: brushedTexture(), metalness: 0.92, roughnessMap: brushedRoughnessTexture(), roughness: 0.35 }),
  aluDark: () => std({ color: 0x9aa2a7, metalness: 0.55, roughness: 0.32 }),
  spaceGrey: () => std({ color: 0xa3aaaf, map: brushedTexture(), metalness: 0.92, roughnessMap: brushedRoughnessTexture(), roughness: 0.4 }),
  steel: () => std({ color: 0xc4cacd, metalness: 0.92, roughness: 0.26 }),
  canEnd: () => std({ color: 0xffffff, map: canEndTexture(), metalness: 0.5, roughness: 0.22 }),
  chrome: () => std({ color: 0xf0f3f4, metalness: 1, roughness: 0.18 }),
  gold: () => std({ color: 0xe6b54f, metalness: 1, roughness: 0.28 }),
  copper: () => std({ color: 0xd08452, metalness: 1, roughness: 0.3 }),
  plastic: (color: number, roughness = 0.45) => std({ color, roughness, bumpMap: moldedPlasticBumpTexture(), bumpScale: 0.0008 }),
  rubber: () => std({ color: 0x1e2322, roughness: 0.92 }),
  pcb: () => std({ color: 0xffffff, map: pcbTexture(), roughness: 0.5 }),
  pcbFine: () => std({ color: 0xffffff, map: pcbFineTexture(), roughness: 0.45 }),
  chip: () => std({ color: 0x15191a, roughness: 0.35, metalness: 0.25 }),
  key: () => std({ color: 0xffffff, map: keyTexture(), roughness: 0.55 }),
  screen: () => std({ color: 0xffffff, map: displayTexture(), roughness: 0.12, metalness: 0.2 }),
  phoneScreen: () => std({ color: 0x020303, emissive: 0xffffff, emissiveMap: screenTexture(), emissiveIntensity: 0.9, roughness: 0.08 }),
  lidBack: () => std({ color: 0xffffff, map: lidTexture(), metalness: 0.92, roughnessMap: brushedRoughnessTexture(), roughness: 0.35 }),
  bezel: () => std({ color: 0x07090a, roughness: 0.08 }),
  trackpad: () => std({ color: 0xb9c0c4, roughness: 0.22, metalness: 0.25 }),
  glass: (color = 0xe4f3ee, opacity = 0.3) => std({ color, roughness: 0.05, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }),
  pet: () => std({ color: 0xeaf7fb, roughness: 0.05, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }),
  water: () => std({ color: 0xa9d8ee, roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }),
  paper: (color = 0xf5f1e8) => std({ color, roughness: 0.88, bumpMap: paperBumpTexture(), bumpScale: 0.0012 }),
  cupPaper: () => std({ color: 0xffffff, map: cupPrintTexture(), roughness: 0.75 }),
  kraft: () => std({ color: 0xffffff, map: kraftTexture(), roughness: 0.9 }),
  cardboard: () => std({ color: 0xffffff, map: cardboardTexture(), bumpMap: paperBumpTexture(), bumpScale: 0.002, roughness: 0.94 }),
  wood: () => std({ color: 0xffffff, map: woodTexture(), bumpMap: paperBumpTexture(), bumpScale: 0.0014, roughness: 0.7 }),
  fabric: (hex: number) => std({ color: 0xffffff, map: fabricTexture(hex), roughness: 0.96 }),
  label: (hex: number) => std({ color: 0xffffff, map: labelTexture(hex), roughness: 0.4, side: THREE.DoubleSide }),
  battery: () => std({ color: 0xffffff, map: batteryLabelTexture(), roughness: 0.6 }),
};
void ref; void phys;

// ---------- Geometry helpers ----------
const rbox = (w: number, h: number, d: number, r = 0.05, seg = 6) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2) * 0.999);
const lathe = (pts: [number, number][], segs = 128) => revolve(filletProfile(pts), Math.max(96, segs));
const cyl = (rt: number, rb: number, h: number, s = 48, open = false) => new THREE.CylinderGeometry(rt, rb, h, s, 1, open);
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function mesh(g: THREE.BufferGeometry, m: THREE.Material, p: [number, number, number] = [0, 0, 0], r?: [number, number, number]) {
  const x = new THREE.Mesh(g, m);
  x.position.set(...p);
  if (r) x.rotation.set(...r);
  return x;
}
const group = (...c: THREE.Object3D[]) => { const g = new THREE.Group(); c.forEach((o) => g.add(o)); return g; };

/** Many copies of one small mesh (keys, chips, cap ridges) in one draw call. */
function instanced(g: THREE.BufferGeometry, m: THREE.Material, positions: [number, number, number][], rotY?: (i: number) => number) {
  const im = new THREE.InstancedMesh(g, m, positions.length);
  const o = new THREE.Object3D();
  positions.forEach((p, i) => { o.position.set(...p); o.rotation.set(0, rotY?.(i) ?? 0, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  im.instanceMatrix.needsUpdate = true;
  return im;
}

/** Circuit board with chips, used by laptop, phone, TV and appliance internals. */
function board(w: number, d: number, chips: [number, number, number, number][], extra: THREE.Object3D[] = []) {
  const g = group(mesh(new THREE.BoxGeometry(w, 0.03, d), M.pcb()));
  chips.forEach(([x, z, cw, cd]) => g.add(mesh(rbox(cw, 0.05, cd, 0.01, 2), M.chip(), [x, 0.035, z])));
  extra.forEach((e) => g.add(e));
  return g;
}

type Slot = { ids: string[]; build: () => THREE.Group; offset: THREE.Vector3; photo?: boolean; accessory?: boolean };

// ---------- Families ----------
function slots(kind: ModelKind): Record<string, Slot> {
  switch (kind) {
    case 'can': return {
      main: { ids: ['body', 'can'], photo: true, offset: v(0, -0.35, 0), build: () => group(
        // Body: domed base, straight wall, necked shoulder. Open at the top: the lid is its own part.
        mesh(lathe([[0, -1.08], [0.28, -1.05], [0.4, -1.14], [0.47, -1.16], [0.53, -1.1], [0.56, -0.98], [0.56, 0.84], [0.53, 0.94], [0.47, 1.02], [0.455, 1.06]], 96), M.alu()),
        mesh(lathe([[0.455, 1.06], [0.445, 1.06], [0.43, 1.0], [0.51, 0.92], [0.548, 0.8], [0.548, -0.96], [0.46, -1.04], [0.28, -1.025], [0, -1.06]], 96), M.aluDark()),
      ) },
      lid: { ids: ['lid'], offset: v(0, 0.55, 0), build: () => group(
        mesh(new THREE.TorusGeometry(0.455, 0.028, 16, 96), M.chrome(), [0, 1.085, 0], [Math.PI / 2, 0, 0]),
        mesh(new THREE.CircleGeometry(0.43, 96), M.canEnd(), [0, 1.07, 0], [-Math.PI / 2, 0, 0]),
        mesh(cyl(0.43, 0.43, 0.02, 96, true), M.aluDark(), [0, 1.06, 0]),
      ) },
      tab: { ids: ['tab'], offset: v(0, 1.0, 0), build: () => {
        const s = new THREE.Shape();
        s.absarc(0, 0, 0.12, Math.PI * 0.18, Math.PI * 1.82, false);
        s.lineTo(0.26, -0.07); s.absarc(0.26, 0, 0.07, -Math.PI / 2, Math.PI / 2, false); s.lineTo(0.11, 0.07);
        const hole = new THREE.Path(); hole.absarc(0, 0, 0.07, 0, Math.PI * 2, true); s.holes.push(hole);
        const tab = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.006, bevelSegments: 3, curveSegments: 32 }), M.chrome(), [-0.14, 1.1, 0.0], [-Math.PI / 2, 0, 0]);
        return group(tab, mesh(cyl(0.03, 0.03, 0.025, 24), M.chrome(), [0.12, 1.095, 0]));
      } },
    };
    case 'paint_can': return {
      main: { ids: ['can', 'body'], photo: true, offset: v(0, -0.3, 0), build: () => group(
        mesh(lathe([[0, -0.9], [0.78, -0.9], [0.82, -0.84], [0.8, -0.8], [0.8, 0.78], [0.84, 0.84], [0.8, 0.9], [0, 0.9]]), M.steel()),
        mesh(cyl(0.805, 0.805, 0.9, 64, true), M.label(0x165b40), [0, -0.05, 0]),
        mesh(new THREE.TorusGeometry(0.8, 0.018, 8, 48, Math.PI), M.steel(), [0, 0.55, 0], [0, 0, 0]),
      ) },
      lid: { ids: ['lid'], offset: v(0, 0.8, 0), build: () => group(mesh(lathe([[0, 0.9], [0.74, 0.9], [0.76, 0.95], [0.7, 0.97], [0, 0.95]]), M.steel())) },
    };
    case 'bottle': return {
      main: { ids: ['body', 'bottle', 'jug'], photo: true, offset: v(-0.25, -0.15, 0), build: () => {
        const prof: [number, number][] = [[0, -1.55], [0.3, -1.56], [0.42, -1.5], [0.5, -1.42], [0.54, -1.3]];
        for (let y = -1.2; y <= 0.25; y += 0.1) prof.push([0.55 - (Math.round((y + 1.2) * 10) % 3 === 0 ? 0.03 : 0), y]);
        prof.push([0.53, 0.4], [0.46, 0.65], [0.34, 0.9], [0.22, 1.08], [0.2, 1.15], [0.24, 1.17], [0.24, 1.2], [0.19, 1.2], [0.19, 1.42], [0.175, 1.42], [0.175, 1.14], [0.205, 1.06], [0.32, 0.89], [0.44, 0.64], [0.515, 0.39], [0.532, 0.24], [0.532, -1.28], [0.48, -1.39], [0.4, -1.47], [0.29, -1.53], [0, -1.53]);
        return group(mesh(lathe(prof), M.pet()), mesh(lathe([[0, -1.48], [0.5, -1.4], [0.52, -1.2], [0.52, 0.2], [0.45, 0.5], [0, 0.5]]), M.water()));
      } },
      cap: { ids: ['cap', 'pump'], offset: v(0, 0.8, 0), build: () => {
        const ridges = Array.from({ length: 36 }, (_, i) => { const a = (i / 36) * Math.PI * 2; return [Math.cos(a) * 0.235, 1.52, Math.sin(a) * 0.235] as [number, number, number]; });
        return group(mesh(cyl(0.23, 0.23, 0.26, 48), M.plastic(0x2f7fc1, 0.4), [0, 1.52, 0]), mesh(cyl(0.2, 0.2, 0.02, 48), M.plastic(0x2a72ad), [0, 1.66, 0]),
          instanced(new THREE.BoxGeometry(0.02, 0.22, 0.02), M.plastic(0x2a72ad), ridges));
      } },
      label: { ids: ['sleeve', 'label'], offset: v(1.15, 0, 0), build: () => group(mesh(cyl(0.565, 0.565, 0.8, 64, true), M.label(0x3b88c6), [0, -0.55, 0])) },
    };
    case 'jar': return {
      main: { ids: ['jar', 'bottle', 'body'], photo: true, offset: v(0, -0.25, 0), build: () => group(
        mesh(lathe([[0, -1.0], [0.62, -1.0], [0.72, -0.9], [0.74, -0.7], [0.74, 0.55], [0.66, 0.72], [0.58, 0.76], [0.58, 0.95], [0.55, 0.97], [0.53, 0.95], [0.53, 0.76], [0.61, 0.69], [0.69, 0.52], [0.69, -0.75], [0.61, -0.91], [0, -0.91]]), M.glass(0xcfe9de, 0.4)),
        mesh(cyl(0.745, 0.745, 0.75, 64, true), M.label(0x6a9a3a), [0, -0.12, 0]),
        mesh(lathe([[0, -0.94], [0.68, -0.94], [0.7, 0.5], [0.55, 0.68], [0, 0.68]]), M.plastic(0x7aa83f, 0.7)),
      ) },
      lid: { ids: ['lid', 'cap'], offset: v(0, 0.85, 0), build: () => {
        const ridges = Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * Math.PI * 2; return [Math.cos(a) * 0.615, 1.02, Math.sin(a) * 0.615] as [number, number, number]; });
        return group(mesh(cyl(0.61, 0.61, 0.2, 64), M.steel(), [0, 1.02, 0]), mesh(cyl(0.58, 0.58, 0.02, 64), M.plastic(0xd9a441, 0.3), [0, 1.125, 0]),
          instanced(new THREE.BoxGeometry(0.015, 0.16, 0.02), M.steel(), ridges, (i) => -(i / 48) * Math.PI * 2));
      } },
    };
    case 'cup': return {
      main: { ids: ['cup'], offset: v(0, -0.55, 0), build: buildCupBody },
      sleeve: { ids: ['sleeve'], offset: v(0, 0.8, 0), build: buildCupSleeve },
      lid: { ids: ['lid'], offset: v(0, 0.55, 0), build: buildCupLid },
    };
    case 'box': return {
      main: { ids: ['box', 'rubble'], offset: v(0, -0.2, 0), build: () => {
        const g = group(
          mesh(rbox(2.0, 0.035, 1.4, 0.006), M.cardboard(), [0, -0.5825, 0]),
          mesh(rbox(2.0, 1.165, 0.035, 0.006), M.cardboard(), [0, 0.0175, -0.6825]),
          mesh(rbox(2.0, 1.165, 0.035, 0.006), M.cardboard(), [0, 0.0175, 0.6825]),
          mesh(rbox(0.035, 1.165, 1.33, 0.006), M.cardboard(), [-0.9825, 0.0175, 0]),
          mesh(rbox(0.035, 1.165, 1.33, 0.006), M.cardboard(), [0.9825, 0.0175, 0]),
        );
        [[0, 0.6, 0.35, -0.5], [0, 0.6, -0.35, 0.5]].forEach(([x, y, z, rx]) => {
          const flap = mesh(new THREE.BoxGeometry(2.0, 0.01, 0.7), M.cardboard(), [x, y, z]);
          flap.geometry.translate(0, 0, z > 0 ? 0.35 : -0.35); flap.position.set(x, y, z > 0 ? 0.7 : -0.7); flap.rotation.x = rx; g.add(flap);
        });
        return g;
      } },
      tape: { ids: ['tape'], offset: v(0, 0.8, 0), build: () => group(mesh(new THREE.BoxGeometry(2.02, 0.012, 0.32), phys({ color: 0xc9a46a, transparent: true, opacity: 0.85 }), [0, 0.605, 0])) },
    };
    case 'tray': return {
      main: { ids: ['clamshell', 'tray'], offset: v(0, -0.2, 0), build: () => group(
        mesh(roundedTray(2.0, 1.4, 0.5, 0.15), M.pet(), [0, -0.25, 0]),
        mesh(roundedTray(2.0, 1.4, 0.45, 0.15), M.pet(), [0, 0.25, 0], [Math.PI, 0, 0]),
        mesh(rbox(1.7, 0.25, 1.1, 0.1), M.plastic(0xe2b86c, 0.8), [0, -0.3, 0]),
      ) },
      label: { ids: ['sticker', 'label'], offset: v(0, 0.7, 0), build: () => group(mesh(rbox(0.7, 0.01, 0.4, 0.004), M.label(0xd8ed83), [0.4, 0.48, 0.2])) },
    };
    case 'tube': return {
      main: { ids: ['tube', 'case'], offset: v(0, -0.35, 0), build: () => group(
        mesh(rbox(0.5, 1.7, 0.5, 0.2, 6), M.plastic(0x1f2523, 0.25), [0, -0.5, 0]),
        mesh(cyl(0.26, 0.26, 0.5, 48, true), M.chrome(), [0, -1.1, 0]),
      ) },
      cap: { ids: ['wand', 'cap'], offset: v(0, 1.1, 0), build: () => {
        const bristles = Array.from({ length: 140 }, (_, i) => { const a = i * 2.4, y = -0.25 + (i / 140) * 0.55; return [Math.cos(a) * 0.07, y, Math.sin(a) * 0.07] as [number, number, number]; });
        return group(mesh(rbox(0.52, 0.9, 0.52, 0.2, 6), M.plastic(0x1f2523, 0.2), [0, 0.85, 0]), mesh(cyl(0.035, 0.035, 0.8, 16), M.plastic(0x333b38), [0, 0.15, 0]),
          instanced(new THREE.BoxGeometry(0.1, 0.012, 0.012), M.plastic(0x111111, 0.9), bristles, (i) => i * 2.4));
      } },
    };
    case 'plank': return {
      main: { ids: ['wood', 'board', 'carpet'], offset: v(0, 0, 0), build: () => group(
        mesh(new THREE.BoxGeometry(3.0, 0.22, 0.55), M.wood(), [0, -0.25, 0]),
        mesh(new THREE.BoxGeometry(3.0, 0.22, 0.55), M.wood(), [0.1, 0, 0.1], [0, 0.08, 0]),
        mesh(new THREE.BoxGeometry(3.0, 0.22, 0.55), M.wood(), [-0.05, 0.25, -0.05], [0, -0.06, 0]),
      ) },
    };
    case 'laptop': return laptop();
    case 'phone': return phone();
    case 'tv': return tv();
    case 'microwave': return microwave();
    case 'fridge': return fridge();
  }
}

function laptop(): Record<string, Slot> {
  // Proportions of a 14-inch laptop: 3.2 x 2.2 footprint, internals sit inside the shell.
  const W = 3.2, D = 2.2;
  const keyRows = (): { pos: [number, number, number][]; wide: { p: [number, number, number]; w: number }[] } => {
    const pos: [number, number, number][] = [];
    const wide: { p: [number, number, number]; w: number }[] = [];
    const y = 0.243, pitch = 0.185, x0 = -1.3;
    // Function row (short keys)
    for (let c = 0; c < 14; c++) pos.push([x0 + c * pitch, y, -0.86]);
    // Number row + backspace
    for (let c = 0; c < 13; c++) pos.push([x0 + c * pitch, y, -0.66]);
    wide.push({ p: [x0 + 13 * pitch + 0.09, y, -0.66], w: 0.34 });
    // QWERTY
    wide.push({ p: [x0 + 0.08, y, -0.47], w: 0.32 });
    for (let c = 0; c < 13; c++) pos.push([x0 + 0.32 + c * pitch, y, -0.47]);
    // Home row
    wide.push({ p: [x0 + 0.1, y, -0.28], w: 0.36 });
    for (let c = 0; c < 11; c++) pos.push([x0 + 0.36 + c * pitch, y, -0.28]);
    wide.push({ p: [x0 + 0.36 + 11 * pitch + 0.15, y, -0.28], w: 0.4 });
    // Shift row
    wide.push({ p: [x0 + 0.2, y, -0.09], w: 0.56 });
    for (let c = 0; c < 10; c++) pos.push([x0 + 0.5 + c * pitch, y, -0.09]);
    wide.push({ p: [x0 + 0.5 + 10 * pitch + 0.26, y, -0.09], w: 0.5 });
    // Bottom row: modifiers, space, arrows
    for (let c = 0; c < 4; c++) pos.push([x0 + c * pitch, y, 0.1]);
    wide.push({ p: [0.02, y, 0.1], w: 1.2 });
    for (let c = 0; c < 2; c++) pos.push([0.75 + c * pitch, y, 0.1]);
    pos.push([1.13, y, 0.13], [1.32, y, 0.13], [1.51, y, 0.13]);
    return { pos, wide };
  };
  return {
    casing: { ids: ['casing'], offset: v(0, -2.3, 0), build: () => {
      const g = group(mesh(rbox(W, 0.03, D, 0.1), M.spaceGrey(), [0, 0.015, 0]));
      // Side walls make it read as a tray when exploded.
      // Walls reach the keyboard deck so the assembled laptop is a closed shell.
      g.add(mesh(rbox(W, 0.19, 0.03, 0.015), M.spaceGrey(), [0, 0.105, D / 2 - 0.015]), mesh(rbox(W, 0.19, 0.03, 0.015), M.spaceGrey(), [0, 0.105, -D / 2 + 0.015]),
        mesh(rbox(0.03, 0.19, D, 0.015), M.spaceGrey(), [W / 2 - 0.015, 0.105, 0]), mesh(rbox(0.03, 0.19, D, 0.015), M.spaceGrey(), [-W / 2 + 0.015, 0.105, 0]));
      g.add(instanced(new THREE.BoxGeometry(0.03, 0.006, 0.28), M.chip(), Array.from({ length: 16 }, (_, i) => [0.2 + i * 0.07, 0.033, -0.55] as [number, number, number])));
      g.add(instanced(cyl(0.035, 0.035, 0.05, 16), M.aluDark(), [[-1.45, 0.05, -0.95], [1.45, 0.05, -0.95], [-1.45, 0.05, 0.95], [1.45, 0.05, 0.95], [0, 0.05, 0.95], [0, 0.05, -0.95]]));
      g.add(...[[-1.35, -0.01, -0.85], [1.35, -0.01, -0.85], [-1.35, -0.01, 0.85], [1.35, -0.01, 0.85]].map((p) => mesh(cyl(0.09, 0.09, 0.025, 24), M.rubber(), p as [number, number, number])));
      g.add(instanced(cyl(0.022, 0.022, 0.01, 12), M.chrome(), [[-1.0, 0.035, 0.6], [1.0, 0.035, 0.6], [-0.3, 0.035, -0.2], [0.6, 0.035, -0.2], [-1.2, 0.035, -0.7], [1.2, 0.035, -0.7]]));
      g.add(mesh(rbox(2.6, 0.006, 0.12, 0.02), M.rubber(), [0, 0.034, 0.95]));
      return g;
    } },
    battery: { ids: ['battery'], offset: v(0, -1.15, 0), build: () => {
      const g = group(mesh(rbox(2.3, 0.07, 0.72, 0.03), M.battery(), [0, 0.07, 0.55]));
      [-0.77, 0, 0.77].forEach((x) => g.add(mesh(rbox(0.74, 0.012, 0.68, 0.02), std({ color: 0x343c3a, roughness: 0.55 }), [x, 0.107, 0.55])));
      g.add(mesh(new THREE.BoxGeometry(0.2, 0.01, 0.35), std({ color: 0xc28a2c, roughness: 0.4, metalness: 0.4 }), [0.3, 0.09, 0.08]));
      g.add(mesh(rbox(0.16, 0.03, 0.06, 0.01), std({ color: 0xf2f2ee, roughness: 0.5 }), [0.3, 0.1, -0.1]));
      g.add(instanced(new THREE.BoxGeometry(0.012, 0.02, 0.72), std({ color: 0x252b29, roughness: 0.6 }), [[-0.385, 0.108, 0.55], [0.385, 0.108, 0.55]]));
      return g;
    } },
    board: { ids: ['board'], offset: v(0, 1.15, 0), build: () => {
      const g = group(mesh(new THREE.BoxGeometry(2.7, 0.025, 0.95), M.pcbFine(), [0, 0.08, -0.48]));
      // CPU with heat spreader, chipset, VRM chokes, capacitors, connectors
      g.add(mesh(rbox(0.36, 0.04, 0.36, 0.01), M.chip(), [-0.25, 0.105, -0.5]), mesh(rbox(0.26, 0.012, 0.26, 0.01), M.chrome(), [-0.25, 0.13, -0.5]));
      g.add(mesh(rbox(0.22, 0.03, 0.18, 0.01), M.chip(), [0.35, 0.1, -0.35]));
      g.add(instanced(rbox(0.07, 0.06, 0.07, 0.01), std({ color: 0x5d6466, roughness: 0.5, metalness: 0.5 }), Array.from({ length: 6 }, (_, i) => [-0.72 + i * 0.09, 0.12, -0.78] as [number, number, number])));
      g.add(instanced(cyl(0.022, 0.022, 0.06, 12), M.aluDark(), Array.from({ length: 10 }, (_, i) => [-0.75 + (i % 5) * 0.06, 0.12, -0.2 - Math.floor(i / 5) * 0.07] as [number, number, number])));
      g.add(instanced(rbox(0.05, 0.02, 0.04, 0.005), M.chip(), Array.from({ length: 14 }, (_, i) => [0.05 + (i % 7) * 0.08, 0.1, -0.68 + Math.floor(i / 7) * 0.08] as [number, number, number])));
      // Ports on the back edge (USB-C, HDMI) and a SODIMM slot
      g.add(instanced(rbox(0.14, 0.05, 0.08, 0.02), M.chrome(), [[-1.15, 0.12, -0.92], [-0.95, 0.12, -0.92], [1.15, 0.12, -0.92]]));
      g.add(mesh(rbox(0.26, 0.07, 0.09, 0.01), M.chrome(), [0.85, 0.125, -0.92]));
      g.add(mesh(new THREE.BoxGeometry(1.0, 0.04, 0.06), M.chip(), [-0.85, 0.11, 0.0]));
      g.add(mesh(rbox(0.3, 0.035, 0.06, 0.01), M.chip(), [0.55, 0.11, -0.05]));
      g.add(instanced(rbox(0.03, 0.018, 0.03, 0.004), std({ color: 0xc9b08a, roughness: 0.5 }), Array.from({ length: 24 }, (_, i) => [-1.25 + (i % 12) * 0.05, 0.1, -0.2 - Math.floor(i / 12) * 0.05] as [number, number, number])));
      g.add(mesh(rbox(0.18, 0.04, 0.12, 0.01), std({ color: 0xf0efe9, roughness: 0.5 }), [1.25, 0.11, -0.2]));
      // Cooling: fan housing, blades, heat pipe, fin stack
      const fan = group(mesh(cyl(0.34, 0.34, 0.06, 48, true), std({ color: 0x23292a, roughness: 0.5 }), [0, 0, 0]), mesh(cyl(0.34, 0.34, 0.006, 48), std({ color: 0x2a3132, roughness: 0.5, transparent: true, opacity: 0.0 }), [0, 0.03, 0]),
        mesh(cyl(0.09, 0.09, 0.05, 24), std({ color: 0x1a1f20, roughness: 0.4 }), [0, 0, 0]),
        instanced(new THREE.BoxGeometry(0.22, 0.04, 0.035), std({ color: 0x2b3233, roughness: 0.45 }), Array.from({ length: 13 }, () => [0, 0, 0] as [number, number, number]), (i) => (i / 13) * Math.PI * 2));
      fan.children.forEach((c) => { if ((c as THREE.InstancedMesh).isInstancedMesh) { const im = c as THREE.InstancedMesh; const o = new THREE.Object3D(); for (let i = 0; i < 13; i++) { const a = (i / 13) * Math.PI * 2; o.position.set(Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2); o.rotation.set(0.35, -a, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.instanceMatrix.needsUpdate = true; } });
      fan.position.set(0.95, 0.12, -0.5);
      g.add(fan);
      const pipe = new THREE.CatmullRomCurve3([v(-0.25, 0.145, -0.5), v(0.2, 0.15, -0.62), v(0.6, 0.15, -0.82), v(1.3, 0.15, -0.86)]);
      g.add(mesh(new THREE.TubeGeometry(pipe, 48, 0.03, 12), M.copper()));
      g.add(instanced(new THREE.BoxGeometry(0.008, 0.07, 0.14), M.copper(), Array.from({ length: 18 }, (_, i) => [1.15 + i * 0.016, 0.13, -0.86] as [number, number, number])));
      return g;
    } },
    ram: { ids: ['ram'], offset: v(-0.55, 0.05, 0.75), build: () => {
      const stick = (z: number) => {
        const s = group(mesh(new THREE.BoxGeometry(0.95, 0.018, 0.3), M.pcbFine()));
        s.add(instanced(rbox(0.17, 0.022, 0.13, 0.008), M.chip(), [[-0.32, 0.018, -0.04], [-0.11, 0.018, -0.04], [0.1, 0.018, -0.04], [0.31, 0.018, -0.04]]));
        s.add(instanced(new THREE.BoxGeometry(0.018, 0.02, 0.05), M.gold(), Array.from({ length: 22 }, (_, i) => [-0.44 + i * 0.041, 0, 0.13] as [number, number, number])));
        s.position.set(0, 0, z);
        return s;
      };
      const g = group(stick(0), stick(0.38));
      g.position.set(-0.85, 0.13, 0.2);
      return g;
    } },
    storage: { ids: ['storage'], offset: v(0.6, 0.05, 0.85), build: () => {
      const g = group(mesh(new THREE.BoxGeometry(0.88, 0.016, 0.24), M.pcbFine()));
      g.add(mesh(rbox(0.2, 0.02, 0.16, 0.01), M.chip(), [-0.25, 0.016, 0]), mesh(rbox(0.22, 0.02, 0.17, 0.01), M.chip(), [0.02, 0.016, 0]), mesh(rbox(0.22, 0.02, 0.17, 0.01), M.chip(), [0.28, 0.016, 0]));
      g.add(mesh(new THREE.BoxGeometry(0.62, 0.002, 0.2), std({ color: 0xeceeea, roughness: 0.6 }), [0.1, 0.03, 0]));
      g.add(instanced(new THREE.BoxGeometry(0.012, 0.018, 0.04), M.gold(), Array.from({ length: 10 }, (_, i) => [-0.44, 0, -0.09 + i * 0.02] as [number, number, number])));
      g.position.set(0.55, 0.1, 0.05);
      return g;
    } },
    keyboard: { ids: ['keyboard'], offset: v(0, 2.3, 0), build: () => {
      const { pos, wide } = keyRows();
      const g = group(mesh(rbox(W, 0.035, D, 0.09), M.spaceGrey(), [0, 0.215, 0]));
      g.add(mesh(rbox(2.85, 0.006, 1.12, 0.04), std({ color: 0x15191a, roughness: 0.7 }), [0, 0.234, -0.38]));
      g.add(instanced(rbox(0.165, 0.025, 0.165, 0.03, 2), M.key(), pos));
      wide.forEach(({ p, w }) => g.add(mesh(rbox(w, 0.025, 0.165, 0.03, 2), M.key(), p)));
      g.add(mesh(rbox(1.25, 0.012, 0.72, 0.06), M.trackpad(), [0, 0.234, 0.62]));
      g.add(instanced(cyl(0.008, 0.008, 0.01, 8), std({ color: 0x1b1f20, roughness: 0.8 }), Array.from({ length: 60 }, (_, i) => [(i % 2 ? 1 : -1) * (1.47 - (i % 6) * 0.012), 0.235, -0.85 + Math.floor(i / 2) * 0.045] as [number, number, number])));
      return g;
    } },
    screen: { ids: ['screen'], offset: v(0, 3.25, 0.4), build: () => {
      const lid = group(
        mesh(rbox(W, 2.05, 0.05, 0.08), M.spaceGrey(), [0, 1.03, -0.02]),
        mesh(new THREE.PlaneGeometry(W - 0.2, 1.9), M.lidBack(), [0, 1.03, -0.047], [0, Math.PI, 0]),
        mesh(rbox(W - 0.06, 1.99, 0.01, 0.07), M.bezel(), [0, 1.03, 0.006]),
        mesh(new THREE.PlaneGeometry(W - 0.24, 1.78), M.screen(), [0, 1.0, 0.024]),
        mesh(cyl(0.018, 0.018, 0.005, 16), std({ color: 0x223040, roughness: 0.1, metalness: 0.3 }), [0, 1.96, 0.026], [Math.PI / 2, 0, 0]),
        mesh(cyl(0.055, 0.055, 2.2, 24), M.aluDark(), [0, 0.0, -0.01], [0, 0, Math.PI / 2]),
        mesh(rbox(0.5, 0.03, 0.01, 0.01), M.chip(), [0, 0.07, 0.016]),
      );
      lid.position.set(0, 0.23, -D / 2 + 0.03);
      lid.rotation.x = -0.3;
      return lid;
    } },
    charger: { ids: ['charger'], accessory: true, offset: v(1.2, -2.3, 1.75), build: () => {
      const curve = new THREE.CatmullRomCurve3([v(0, 0, 0), v(0.25, -0.02, 0.35), v(-0.05, -0.02, 0.6), v(-0.3, -0.02, 0.35), v(-0.1, 0, 0.05)]);
      const g = group(mesh(rbox(0.5, 0.18, 0.36, 0.07), std({ color: 0xf0f1ee, roughness: 0.4 })), mesh(new THREE.TubeGeometry(curve, 64, 0.022, 10), std({ color: 0xf0f1ee, roughness: 0.4 })));
      g.position.set(0, 0.09, 0);
      return g;
    } },
  };
}

function phone(): Record<string, Slot> {
  return {
    frame: { ids: ['frame'], offset: v(0, 0, -0.9), build: () => group(
      mesh(rbox(1.0, 2.05, 0.1, 0.12, 6), M.alu()),
      mesh(rbox(0.38, 0.4, 0.04, 0.08), M.aluDark(), [-0.22, 0.72, -0.06]),
      ...[[-0.31, 0.82], [-0.13, 0.82], [-0.31, 0.62]].map(([x, y]) => mesh(cyl(0.065, 0.065, 0.04, 32), M.chip(), [x, y, -0.085], [Math.PI / 2, 0, 0])),
    ) },
    screen: { ids: ['screen'], offset: v(0, 0, 0.9), build: () => group(
      mesh(rbox(0.98, 2.03, 0.02, 0.11, 6), M.plastic(0x0b0f0e, 0.1), [0, 0, 0.055]),
      mesh(new THREE.PlaneGeometry(0.9, 1.92), M.screen(), [0, 0, 0.067]),
    ) },
    battery: { ids: ['battery'], offset: v(-0.15, -0.1, 0.35), build: () => group(mesh(rbox(0.78, 1.15, 0.04, 0.04), M.battery(), [0, -0.3, 0.01]), mesh(new THREE.BoxGeometry(0.5, 0.3, 0.002), M.label(0xd8ed83), [0, -0.3, 0.032])) },
    board: { ids: ['board'], offset: v(0.25, 0.25, 0.55), build: () => { const b = board(0.8, 0.55, [[-0.15, 0, 0.22, 0.22], [0.2, 0.1, 0.12, 0.12]]); b.rotation.x = Math.PI / 2; b.position.set(0, 0.6, 0.02); return b; } },
    sim: { ids: ['sim'], offset: v(0.7, 0.2, 0.2), build: () => group(mesh(rbox(0.06, 0.32, 0.04, 0.02), M.chrome(), [0.52, 0.3, 0]), mesh(new THREE.BoxGeometry(0.02, 0.2, 0.15), M.gold(), [0.6, 0.3, 0])) },
  };
}

function tv(): Record<string, Slot> {
  return {
    housing: { ids: ['housing'], offset: v(0, 0, -0.7), build: () => group(mesh(rbox(3.2, 1.85, 0.12, 0.03), M.plastic(0x1b1f1e, 0.4), [0, 0.3, 0]), mesh(rbox(1.6, 1.0, 0.1, 0.05), M.plastic(0x232827, 0.5), [0, 0.3, -0.1])) },
    panel: { ids: ['panel'], offset: v(0, 0, 0.8), build: () => group(mesh(rbox(3.18, 1.83, 0.02, 0.02), M.plastic(0x050707, 0.1), [0, 0.3, 0.07]), mesh(new THREE.PlaneGeometry(3.08, 1.73), M.screen(), [0, 0.3, 0.082])) },
    power: { ids: ['power'], offset: v(0.6, 0.2, -1.3), build: () => { const b = board(1.0, 0.6, [[-0.2, 0, 0.25, 0.2], [0.25, 0.1, 0.15, 0.15]]); b.rotation.x = -Math.PI / 2; b.position.set(0.4, 0.3, -0.2); return b; } },
    stand: { ids: ['stand'], offset: v(0, -0.5, 0), build: () => group(mesh(rbox(0.18, 0.5, 0.1, 0.03), M.aluDark(), [0, -0.85, -0.05]), mesh(rbox(1.2, 0.05, 0.55, 0.025), M.aluDark(), [0, -1.1, 0])) },
    remote: { ids: ['remote'], offset: v(1.1, -0.4, 0.8), build: () => group(mesh(rbox(0.2, 0.05, 0.75, 0.05), M.plastic(0x1b1f1e), [1.2, -1.08, 0.5]),
      instanced(cyl(0.025, 0.025, 0.02, 12), M.plastic(0x4b5552), [[1.2, -1.05, 0.25], [1.2, -1.05, 0.38], [1.2, -1.05, 0.51], [1.15, -1.05, 0.64], [1.25, -1.05, 0.64]])) },
  };
}

function microwave(): Record<string, Slot> {
  return {
    cabinet: { ids: ['cabinet'], offset: v(0, 0, -0.6), build: () => group(mesh(rbox(2.6, 1.5, 1.7, 0.08), M.plastic(0xeceeea, 0.35)),
      instanced(new THREE.BoxGeometry(0.03, 0.4, 0.06), M.chip(), Array.from({ length: 10 }, (_, i) => [1.31, 0.2, -0.6 + i * 0.12] as [number, number, number]))) },
    door: { ids: ['door'], offset: v(-0.2, 0, 1.2), build: () => group(mesh(rbox(1.85, 1.35, 0.08, 0.05), M.plastic(0x232a28, 0.15), [-0.33, 0, 0.86]),
      mesh(new THREE.PlaneGeometry(1.4, 0.95), phys({ color: 0x0a0e0d, transparent: true, opacity: 0.7 }), [-0.33, 0, 0.905]),
      mesh(rbox(0.06, 0.9, 0.08, 0.03), M.chrome(), [0.5, 0, 0.95])) },
    controls: { ids: ['controls'], offset: v(1.0, 0, 1.1), build: () => group(mesh(rbox(0.6, 1.35, 0.06, 0.03), M.plastic(0x1b1f1e, 0.3), [0.95, 0, 0.86]),
      mesh(new THREE.PlaneGeometry(0.4, 0.15), std({ color: 0x000000, emissive: 0x7cf0a0, emissiveIntensity: 0.8 }), [0.95, 0.45, 0.9]),
      instanced(cyl(0.05, 0.05, 0.03, 16), M.plastic(0x48524f), [[0.85, 0.15, 0.9], [1.05, 0.15, 0.9], [0.85, -0.05, 0.9], [1.05, -0.05, 0.9], [0.85, -0.25, 0.9], [1.05, -0.25, 0.9]])) },
    turntable: { ids: ['turntable'], offset: v(-0.3, 1.1, 0.6), build: () => group(mesh(cyl(0.55, 0.55, 0.035, 64), M.glass(0xe8f4ef, 0.5), [-0.33, -0.6, 0.05])) },
    magnetron: { ids: ['magnetron'], offset: v(1.4, 0.5, -0.2), build: () => group(mesh(rbox(0.4, 0.4, 0.4, 0.03), M.steel(), [0.95, 0.35, -0.3]),
      instanced(new THREE.BoxGeometry(0.46, 0.015, 0.46), M.aluDark(), Array.from({ length: 6 }, (_, i) => [0.95, 0.2 + i * 0.06, -0.3] as [number, number, number])),
      mesh(cyl(0.12, 0.12, 0.35, 24), M.copper(), [0.95, -0.15, -0.3])) },
  };
}

function fridge(): Record<string, Slot> {
  return {
    cabinet: { ids: ['cabinet'], offset: v(0, 0, -0.6), build: () => group(mesh(rbox(1.5, 3.0, 1.4, 0.08), M.steel()),
      mesh(new THREE.BoxGeometry(1.48, 0.02, 0.02), M.chip(), [0, 0.6, 0.71]),
      mesh(rbox(0.06, 0.7, 0.08, 0.03), M.chrome(), [0.6, 1.05, 0.76]), mesh(rbox(0.06, 1.1, 0.08, 0.03), M.chrome(), [0.6, -0.2, 0.76])) },
    shelves: { ids: ['shelves'], offset: v(0, 0, 1.6), build: () => group(...[-0.9, -0.3, 0.3].map((y) => mesh(rbox(1.3, 0.03, 1.1, 0.01), M.glass(0xe0f2ec, 0.45), [0, y, 0])),
      mesh(rbox(1.2, 0.35, 1.0, 0.05), phys({ color: 0xf4f6f4, transparent: true, opacity: 0.5 }), [0, -1.25, 0])) },
    compressor: { ids: ['compressor'], offset: v(0, -0.4, -1.3), build: () => group(mesh(rbox(0.5, 0.4, 0.4, 0.15, 5), M.rubber(), [0, -1.3, -0.55]),
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([v(0.2, -1.2, -0.55), v(0.5, -0.8, -0.7), v(0.5, 0.5, -0.72), v(-0.5, 0.6, -0.72), v(-0.5, -0.6, -0.72)]), 64, 0.025, 8), M.copper())) },
    gasket: { ids: ['gasket'], offset: v(1.3, 0, 0.6), build: () => group(mesh(new THREE.TorusGeometry(0.95, 0.03, 6, 4, Math.PI * 2), M.rubber(), [0, -0.2, 0.72], [0, 0, Math.PI / 4])) },
  };
}

// ---------- Fallback families for items without a dedicated model ----------
function generic(c: Component[], kind: 'garment' | 'battery' | 'bag' | 'scraps'): Record<string, Slot> {
  if (kind === 'garment') {
    const tee = () => {
      const s = new THREE.Shape();
      s.moveTo(-0.45, 1.0); s.lineTo(-1.2, 0.6); s.lineTo(-0.95, 0.1); s.lineTo(-0.6, 0.3); s.lineTo(-0.6, -1.1); s.lineTo(0.6, -1.1);
      s.lineTo(0.6, 0.3); s.lineTo(0.95, 0.1); s.lineTo(1.2, 0.6); s.lineTo(0.45, 1.0); s.quadraticCurveTo(0, 0.6, -0.45, 1.0);
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4 });
      g.center();
      return mesh(g, M.fabric(c[0]?.id === 'pair' ? 0x5b6b8c : 0x3b7d5c));
    };
    return { main: { ids: [c[0]?.id ?? 'fabric'], offset: v(0, 0, 0), build: () => group(tee()) } };
  }
  if (kind === 'battery') {
    const cell = (x: number) => group(mesh(cyl(0.22, 0.22, 1.6, 40), M.plastic(0x2b2b2b, 0.3), [x, 0, 0]), mesh(cyl(0.22, 0.22, 0.45, 40), M.gold(), [x, 0.58, 0]),
      mesh(cyl(0.08, 0.08, 0.08, 20), M.chrome(), [x, 0.84, 0]), mesh(cyl(0.2, 0.2, 0.02, 40), M.chrome(), [x, -0.81, 0]));
    return { main: { ids: [c[0]?.id ?? 'cells'], offset: v(0, 0, 0), build: () => group(cell(-0.5), cell(0), cell(0.5)) } };
  }
  if (kind === 'scraps') {
    return { main: { ids: [c[0]?.id ?? 'scraps'], offset: v(0, 0, 0), build: () => group(
      mesh(new THREE.SphereGeometry(0.45, 32, 24), M.plastic(0xd9452b, 0.5), [-0.4, -0.3, 0]),
      mesh(new THREE.SphereGeometry(0.4, 32, 24, 0, Math.PI), M.plastic(0xf2d46b, 0.6), [0.45, -0.35, 0.1], [0, 0, Math.PI / 2]),
      mesh(new THREE.TorusGeometry(0.4, 0.08, 12, 32, Math.PI * 1.3), M.plastic(0xf0a43a, 0.6), [0.1, 0.25, -0.2], [0.6, 0, 0.3]),
      mesh(new THREE.SphereGeometry(0.3, 24, 16), M.plastic(0x7fb850, 0.6), [-0.1, 0.0, 0.5]),
    ) } };
  }
  // bag
  return { main: { ids: [c[0]?.id ?? 'bag'], offset: v(0, 0, 0), build: () => group(
    mesh(lathe([[0, -1.2], [0.85, -1.2], [0.95, -0.9], [0.9, 0.6], [0.7, 0.9], [0, 0.9]], 6), phys({ color: 0xf4f6f6, transparent: true, opacity: 0.85, side: THREE.DoubleSide })),
    mesh(new THREE.TorusGeometry(0.25, 0.05, 8, 24, Math.PI), M.plastic(0xf4f6f6), [-0.4, 0.9, 0]), mesh(new THREE.TorusGeometry(0.25, 0.05, 8, 24, Math.PI), M.plastic(0xf4f6f6), [0.4, 0.9, 0]),
  ) } };
}

const colourFor = (c: Component) => parseInt(MATERIALS[c.material].color.slice(1), 16);

/** Builds the model. Components without a dedicated slot become small rounded blocks around the product. */
export function buildModel(kind: ModelKind | 'garment' | 'battery' | 'bag' | 'scraps', components: Component[]): BuiltModel {
  const defs = kind === 'garment' || kind === 'battery' || kind === 'bag' || kind === 'scraps' ? generic(components, kind) : slots(kind);
  const root = new THREE.Group();
  const parts: PartNode[] = [];
  let photoTarget: BuiltModel['photoTarget'];
  const used = new Set<string>();
  let extra = 0;

  components.forEach((c, i) => {
    const key = Object.keys(defs).find((k) => !used.has(k) && defs[k].ids.includes(c.id))
      ?? (i === 0 && defs.main && !used.has('main') ? 'main' : undefined);
    let node: THREE.Group;
    let offset: THREE.Vector3;
    let accessory = false;
    if (key) {
      used.add(key);
      accessory = !!defs[key].accessory;
      node = defs[key].build();
      offset = defs[key].offset.clone();
      if (defs[key].photo && !photoTarget) {
        const m = node.children.find((x): x is THREE.Mesh => (x as THREE.Mesh).isMesh);
        if (m) photoTarget = { mesh: m, kind: 'cylinder' };
      }
    } else {
      const a = (extra++ / 4) * Math.PI * 2 + 0.7;
      node = group(mesh(rbox(0.4, 0.26, 0.3, 0.06), std({ color: colourFor(c) }), [Math.cos(a) * 1.0, 0.2, Math.sin(a) * 1.0]));
      offset = v(Math.cos(a) * 0.8, 0.4, Math.sin(a) * 0.8);
    }
    node.traverse((o) => { o.userData.partId = c.id; });
    root.add(node);
    parts.push({ id: c.id, node, offset, accessory });
  });

  const box = new THREE.Box3();
  parts.filter((p) => !p.accessory).forEach((p) => box.expandByObject(p.node));
  const s = 3.0 / Math.max(box.getSize(new THREE.Vector3()).length(), 0.001);
  root.scale.setScalar(s);
  root.position.copy(box.getCenter(new THREE.Vector3()).multiplyScalar(-s));
  return { root, parts, photoTarget };
}

/** Model family for a product. Every catalog item and every looked-up product gets one. */
export function modelKindFor(p: { model?: ModelKind; art: string; components: Component[] }): Parameters<typeof buildModel>[0] {
  if (p.model) return p.model;
  const byArt: Record<string, Parameters<typeof buildModel>[0]> = {
    can: 'can', bottle: 'bottle', jar: 'jar', cup: 'cup', box: 'box', tray: 'tray', laptop: 'laptop', tube: 'tube', plank: 'plank',
    screen: 'phone', garment: 'garment', battery: 'battery', film: 'bag', scraps: 'scraps', cap: 'bottle', sleeve: 'bottle', lid: 'jar', part: 'box', board: 'box',
  };
  return byArt[p.art] ?? 'box';
}

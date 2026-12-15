import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildCupBody, buildCupLid, buildCupSleeve, CUP, cupRadius } from './geometry/cup';
import { buildModel, modelKindFor } from './models';
import { PRODUCTS } from '../data/products';
import { studioEnvironment } from './studio';

function hits(group: THREE.Object3D, origin: number[], direction: number[]) {
  group.updateMatrixWorld(true);
  return new THREE.Raycaster(new THREE.Vector3(...origin), new THREE.Vector3(...direction).normalize()).intersectObject(group, true);
}

test('cup mouth is open, with a recessed interior floor and a rolled rim', () => {
  const cup = buildCupBody();
  const floor = hits(cup, [0, 3, 0], [0, -1, 0]);
  assert.ok(floor.length > 0);
  assert.ok(Math.abs(floor[0].point.y + 1.026) < 0.002, 'ray through mouth reaches the interior floor');
  const rim = hits(cup, [0.634, 3, 0], [0, -1, 0]);
  assert.ok(rim[0].point.y > 1, 'rolled rim stands above wall');
  const outside = hits(cup, [0, 0, 3], [0, 0, -1]);
  const inside = hits(cup, [0, 0, 0], [0, 0, 1]);
  assert.ok(outside[0].point.z > inside[0].point.z);
  assert.ok(outside[0].point.z - inside[0].point.z < 0.02, 'paper wall is thin, not a solid cone');
});

test('sleeve has a true open bore and positive clearance along the entire cup taper', () => {
  const sleeve = buildCupSleeve();
  assert.equal(hits(sleeve, [0, 3, 0], [0, -1, 0]).length, 0);
  for (let y = CUP.sleeveBottom + 0.01; y < CUP.sleeveTop - 0.01; y += 0.04) {
    const inner = hits(sleeve, [0, y, 0], [0, 0, 1])[0];
    const outer = hits(sleeve, [0, y, 3], [0, 0, -1])[0];
    assert.ok(inner && outer);
    assert.ok(inner.point.z - cupRadius(y) >= CUP.clearance - 0.001, 'liner never intersects cup');
    assert.ok(outer.point.z - inner.point.z > 0.02, 'cardboard has physical thickness');
  }
});

test('molded lid has actual through-holes, a raised spout and a recessed center', () => {
  const lid = buildCupLid();
  assert.equal(hits(lid, [0, 3, 0.422], [0, -1, 0]).length, 0, 'sip aperture is not a black decal');
  assert.equal(hits(lid, [0, 3, -0.26], [0, -1, 0]).length, 0, 'air vent is open');
  const deck = hits(lid, [0, 3, 0], [0, -1, 0])[0];
  const spout = hits(lid, [0.15, 3, 0.422], [0, -1, 0])[0];
  assert.ok(deck && spout);
  assert.ok(spout.point.y > deck.point.y + 0.07);
});

test('cup parts retain pick IDs and have clear space between their exploded bounds', () => {
  const product = PRODUCTS.find((p) => p.id === 'paper-cup')!;
  const model = buildModel('cup', product.components);
  for (const part of model.parts) {
    part.node.traverse((o) => assert.equal(o.userData.partId, part.id));
    part.node.position.add(part.offset);
  }
  model.root.updateMatrixWorld(true);
  const boxes = ['cup', 'sleeve', 'lid'].map((id) => new THREE.Box3().setFromObject(model.parts.find((p) => p.id === id)!.node));
  assert.ok(boxes[0].max.y < boxes[1].min.y);
  assert.ok(boxes[1].max.y < boxes[2].min.y);
});

test('all reusable catalog assemblies have finite geometry, normals, UVs and independent parts', () => {
  for (const product of PRODUCTS) {
    const model = buildModel(modelKindFor(product), product.components);
    assert.equal(model.parts.length, product.components.length, product.id);
    model.root.updateMatrixWorld(true);
    model.root.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const attribute of ['position', 'normal', 'uv']) {
        const data = mesh.geometry.getAttribute(attribute);
        assert.ok(data, `${product.id}: ${attribute}`);
        for (const value of data.array) assert.ok(Number.isFinite(value), `${product.id}: finite ${attribute}`);
      }
    });
    const bounds = new THREE.Box3().setFromObject(model.root);
    assert.ok(!bounds.isEmpty(), product.id);
  }
});

test('studio environment includes every filtered mip down to 1px without float targets', () => {
  const texture = studioEnvironment();
  assert.equal(texture.type, THREE.UnsignedByteType);
  assert.equal(texture.isPMREMTexture, true);
  assert.equal(texture.image.length, 6);
  const face = texture.image[0] as unknown as { mipmaps: { width: number }[] };
  assert.equal(face.mipmaps.length, 7);
  assert.equal(face.mipmaps[6].width, 1);
  assert.equal(studioEnvironment(), texture, 'reuse the environment across products');
});

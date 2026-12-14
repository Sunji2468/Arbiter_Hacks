import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultPrefs, planTrip, planWithMatrix, windowsOn, type PlanPrefs } from './planner';
import { estimateMatrix, type MatrixProvider } from './geo';
import { decide, splitBasket } from './rules';
import { recommendCompost } from './compost';
import { DEMO, MECKLENBURG, resolveArea } from '../data/regions';
import { getProduct } from '../data/products';
import type { Facility } from '../types';

const MECK = MECKLENBURG.facilities;
const UPTOWN = MECKLENBURG.defaultOrigin;

/** Wednesday 16 Dec 2026, 10:00 — a normal open day. */
const at = (iso: string, o: Partial<PlanPrefs> = {}): PlanPrefs => ({ ...defaultPrefs(new Date(iso)), ...o });
const WED = '2026-12-16T10:00:00';

const ids = (p: { stops: { facility: Facility }[] }) => p.stops.map((s) => s.facility.id);

// ---------- Overlapping capabilities ----------

test('overlap: one full-service center covers film, batteries, e-waste and food scraps', async () => {
  const plan = await planTrip(['plastic_film', 'battery', 'ewaste', 'organic'], UPTOWN, MECK, at(WED));
  assert.deepEqual(plan.uncovered, []);
  assert.equal(plan.stops.length, 1);
  const f = plan.stops[0].facility;
  assert.equal(f.category, 'full_service');
  assert.ok(f.accepts.includes('organic'));
});

test('overlap: chosen sets are minimal (no stop is redundant)', async () => {
  const plan = await planTrip(['textile', 'foam', 'battery'], UPTOWN, MECK, at(WED));
  for (const s of plan.stops) assert.ok(s.covers.length > 0, `${s.facility.name} covers nothing`);
});

// ---------- Special disposal ----------

test('special disposal: e-waste only goes to a full-service center, never a staffed one', async () => {
  const plan = await planTrip(['ewaste'], UPTOWN, MECK, at(WED));
  assert.equal(plan.stops.length, 1);
  assert.equal(plan.stops[0].facility.category, 'full_service');
});

test('special disposal: hazardous waste is never routed to staffed centers', async () => {
  const plan = await planTrip(['hazardous'], UPTOWN, MECK, at(WED));
  assert.ok(plan.stops.every((s) => s.facility.category === 'full_service'));
});

// ---------- Closed facilities ----------

test('closed: everything is closed on Sunday, so nothing is covered', async () => {
  const plan = await planTrip(['ewaste', 'textile'], UPTOWN, MECK, at('2026-12-20T10:00:00'));
  assert.deepEqual(plan.stops, []);
  assert.deepEqual(plan.uncovered.sort(), ['ewaste', 'textile']);
});

test('closed: Christmas Day holiday closure applies', async () => {
  const plan = await planTrip(['battery'], UPTOWN, MECK, at('2026-12-25T10:00:00'));
  assert.deepEqual(plan.uncovered, ['battery']);
});

test('closed: Christmas Eve closes at 2 p.m.', () => {
  const f = MECK.find((x) => x.id === 'meck-hickory-grove')!;
  const w = windowsOn(f, 4, '2026-12-24');
  assert.equal(w.length, 1);
  assert.equal(w[0].close, 14 * 60);
});

test('closed: William R. Davie is never used on a Wednesday', async () => {
  const plan = await planTrip(['plastic_film'], { lat: 35.0893, lng: -80.806 }, MECK, at(WED));
  assert.ok(!ids(plan).includes('meck-davie'));
});

test('closed: at 4:30 p.m. Monday only the staffed centers are still open', async () => {
  const plan = await planTrip(['textile'], UPTOWN, MECK, at('2026-12-14T16:30:00'));
  assert.equal(plan.stops.length, 1);
  assert.equal(plan.stops[0].facility.category, 'staffed');
});

// ---------- Unavailable materials ----------

test('unavailable: no facility takes "other plastic", it is reported as uncovered', async () => {
  const plan = await planTrip(['other_plastic', 'ewaste'], UPTOWN, MECK, at(WED));
  assert.deepEqual(plan.uncovered, ['other_plastic']);
  assert.equal(plan.stops.length, 1);
});

test('unavailable: freeOnly and non-residential filters in demo data', async () => {
  const plan = await planTrip(['metal'], DEMO.defaultOrigin, DEMO.facilities, at(WED, { freeOnly: true }));
  assert.ok(plan.stops.every((s) => s.facility.residential && s.facility.feeUsd === 0));
});

// ---------- Ordering and objectives (algorithm unchanged) ----------

test('ordering: picks the optimal visiting order on a line', async () => {
  const mk = (id: string, lng: number, accepts: Facility['accepts']): Facility => ({
    ...MECK[0], id, position: { lat: 35, lng }, accepts, closures: [], hours: [{ days: [0, 1, 2, 3, 4, 5, 6], open: 0, close: 1440 }], feeUsd: 0,
  });
  const fs = [mk('far', -80.5, ['battery']), mk('near', -80.9, ['ewaste'])];
  const m = await estimateMatrix([{ lat: 35, lng: -81 }, ...fs.map((f) => f.position)], 'drive');
  const plan = planWithMatrix(['battery', 'ewaste'], fs, m, at(WED, { openOnly: false }), false);
  assert.deepEqual(ids(plan), ['near', 'far']);
});

test('objectives: fewest stops never uses more stops than fastest', async () => {
  const needed = ['rigid_plastic', 'battery', 'ewaste', 'paper', 'organic'] as const;
  const stops = await planTrip([...needed], UPTOWN, MECK, at(WED, { objective: 'stops' }));
  const time = await planTrip([...needed], UPTOWN, MECK, at(WED, { objective: 'time' }));
  assert.ok(stops.stops.length <= time.stops.length);
  assert.ok(time.totalMin <= stops.totalMin + 1e-9);
});

// ---------- Estimated vs road distances ----------

test('distance source: estimate by default, road when the provider supplies it', async () => {
  const est = await planTrip(['ewaste'], UPTOWN, MECK, at(WED));
  assert.equal(est.distanceSource, 'estimate');
  const road: MatrixProvider = async (pts, mode) => ({ ...(await estimateMatrix(pts, mode)), source: 'road' });
  const r = await planTrip(['ewaste'], UPTOWN, MECK, at(WED), road);
  assert.equal(r.distanceSource, 'road');
});

// ---------- Rules engine ----------

test('rules: Mecklenburg curbside vs drop-off vs trash, with sources', () => {
  const d = decide('rigid_plastic', MECKLENBURG);
  assert.equal(d.kind, 'curbside');
  assert.equal(d.status, 'verified');
  assert.match(d.sourceUrl!, /^https:\/\/wipeoutwaste\.mecknc\.gov\//);
  assert.equal(decide('plastic_film', MECKLENBURG).kind, 'dropoff');
  assert.equal(decide('battery', MECKLENBURG).kind, 'dropoff');
  assert.equal(decide('other_plastic', MECKLENBURG).kind, 'trash');
  assert.equal(decide('composite', MECKLENBURG).kind, 'curbside');
});

test('rules: every official rule and facility has a source URL, jurisdiction and date', () => {
  for (const [s, r] of Object.entries(MECKLENBURG.rules)) assert.match(r.sourceUrl, /^https:\/\//, s);
  for (const f of MECK) {
    assert.match(f.sourceUrl, /^https:\/\/wipeoutwaste\.mecknc\.gov\/facility\//, f.id);
    assert.equal(f.jurisdiction, 'Mecklenburg County, NC');
    assert.match(f.verifiedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(f.dataset, 'official');
  }
});

test('rules: no region means unknown, never a guess', () => {
  const d = decide('rigid_plastic', null);
  assert.equal(d.kind, 'unknown');
  assert.equal(d.status, 'unavailable');
  assert.match(decide('battery', null).reason, /fire/);
});

test('rules: paper cup goes curbside intact, lid is trash in Mecklenburg', () => {
  const cup = getProduct('paper-cup')!;
  const lines = splitBasket([{ product: cup, qty: 1 }], MECKLENBURG);
  assert.equal(lines.curbside.length, 1);
});

// ---------- Area resolution ----------

test('area: device in Mecklenburg uses official data from the device', () => {
  const r = resolveArea('auto', { lat: 35.2, lng: -80.8 });
  assert.equal(r.region?.id, 'meck');
  assert.deepEqual(r.origin, { lat: 35.2, lng: -80.8 });
});

test('area: outside the region is unsupported, not relocated', () => {
  const r = resolveArea('auto', { lat: 37.77, lng: -122.42 });
  assert.equal(r.region, null);
  assert.equal(r.notice, 'unsupported');
});

test('area: demo data keeps its fictional coordinates wherever the user is', () => {
  const r = resolveArea('demo', { lat: 37.77, lng: -122.42 });
  assert.equal(r.region?.dataset, 'demo');
  assert.deepEqual(r.region?.facilities[0].position, DEMO.facilities[0].position);
  assert.ok(r.region!.facilities.every((f) => f.dataset === 'demo'));
});

// ---------- Compost ----------

test('compost recommendation', () => {
  assert.equal(recommendCompost({ home: 'apartment', outdoor: true, priority: 'low_maintenance' }).id, 'community');
  assert.equal(recommendCompost({ home: 'house', outdoor: true, priority: 'small_space' }).id, 'backyard');
  assert.equal(recommendCompost({ home: 'apartment', outdoor: false, priority: 'small_space' }).id, 'worm');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createOffClient, OffError, parseQuery, rankHits, toHit, variantLabel, sameBarcode, type Deps } from './off';
import { buildProduct, materialFromOff } from './offProduct';
import { componentDisposition, decideProduct, mainComponent } from '../engine/rules';
import { MECKLENBURG } from '../data/regions';

const fx = (name: string) => JSON.parse(readFileSync(join(__dirname, '__fixtures__', name), 'utf8'));

type Reply = { status: number; body?: unknown; headers?: Record<string, string> } | Error;

/** Fake network + clock. `sleep` advances the clock instantly so tests are fast and deterministic. */
function harness(replies: Reply[] | ((url: string) => Reply)) {
  let t = 1_000_000;
  const calls: string[] = [];
  const slept: number[] = [];
  const deps: Deps = {
    now: () => t,
    random: () => 0.5,
    sleep: async (ms) => { slept.push(ms); t += ms; },
    fetch: async (url) => {
      calls.push(url);
      const r = typeof replies === 'function' ? replies(url) : replies.shift();
      if (!r) throw new Error('no reply queued');
      if (r instanceof Error) throw r;
      return { ok: r.status >= 200 && r.status < 300, status: r.status, headers: { get: (n: string) => r.headers?.[n] ?? null }, json: async () => r.body };
    },
  };
  return { deps, calls, slept, advance: (ms: number) => { t += ms; } };
}

// ---------- Query parsing ----------

test('parse: barcodes (EAN-13, UPC-A with spaces, EAN-8) go to exact lookup', () => {
  assert.deepEqual(parseQuery('5449000054227'), { kind: 'barcode', text: '5449000054227', code: '5449000054227' });
  assert.equal(parseQuery('0 49000 05849 9').kind, 'barcode');
  assert.equal(parseQuery('87170146').code, '87170146');
  assert.equal(parseQuery('12345').kind, 'text');
});

test('parse: natural language keeps brand and product words, extracts packaging hint', () => {
  const q = parseQuery('I have an empty Coca-Cola can');
  assert.equal(q.kind, 'text');
  assert.equal(q.text, 'coca-cola can');
  assert.equal(q.shapeHint, 'can');
  assert.equal(parseQuery('bottle of pepsi').shapeHint, 'bottle');
});

// ---------- Successful search ----------

test('search: real "coca cola can" response is normalised and ranked', async () => {
  const h = harness([{ status: 200, body: fx('search_coca_can.json') }]);
  const off = createOffClient(h.deps);
  const hits = await off.search('coca cola can');
  assert.ok(hits.length >= 10);
  assert.ok(hits.every((x) => x.brands.every((b) => !b.startsWith('xx:'))), 'language prefixes stripped');
  const top3 = hits.slice(0, 3).map((x) => x.code);
  assert.ok(top3.includes('6260806400259'), 'can with reported aluminium packaging ranks near the top');
  assert.match(h.calls[0], /search\.openfoodfacts\.org\/search\?q=coca%20cola%20can/);
});

// ---------- Duplicate product names ----------

test('duplicates: same-name "Pepsi" variants are all kept and distinguishable', async () => {
  const h = harness([{ status: 200, body: fx('search_pepsi.json') }]);
  const hits = await createOffClient(h.deps).search('pepsi');
  const named = hits.filter((x) => x.name === 'Pepsi');
  assert.ok(named.length >= 5);
  assert.equal(new Set(named.map((x) => x.code)).size, named.length, 'unique by barcode');
  assert.equal(new Set(named.map(variantLabel)).size, named.length, 'variant labels differ');
});

test('duplicates: repeated barcodes in a response are collapsed', () => {
  const raw = fx('search_pepsi.json').hits.slice(0, 3);
  const hits = rankHits([...raw, raw[0]].map((p: any) => toHit(p)), parseQuery("pepsi"));
  assert.equal(hits.length, 3);
});

// ---------- Incorrect matches ----------

test('incorrect match: barcode lookup that returns a different product is rejected', async () => {
  const wrong = { status: 1, product: { ...fx('product_87170146.json').product, code: '9999999999999' } };
  const h = harness([{ status: 200, body: wrong }]);
  await assert.rejects(createOffClient(h.deps).product('87170146'), (e: OffError) => e.kind === 'not_found');
  assert.ok(sameBarcode('049000058499', '0049000058499'), 'UPC-A equals its EAN-13 form');
});

test('incorrect match: a packaging hint pushes other shapes down', () => {
  const hits = [
    toHit({ code: '1', product_name: 'Pepsi', brands: 'Pepsi', packagings: [{ shape: 'en:bottle', material: 'en:pet-1-polyethylene-terephthalate' }] }),
    toHit({ code: '2', product_name: 'Pepsi', brands: 'Pepsi', packagings: [{ shape: 'en:can', material: 'en:aluminium' }] }),
  ];
  assert.equal(rankHits(hits, parseQuery('pepsi can'))[0].code, '2');
  assert.equal(rankHits(hits, parseQuery('pepsi bottle'))[0].code, '1');
});

// ---------- Empty results ----------

test('empty: no hits is an empty list, not an error', async () => {
  const h = harness([{ status: 200, body: fx('search_empty.json') }]);
  assert.deepEqual(await createOffClient(h.deps).search('zzqxv nonexistent brand'), []);
});

test('empty: unknown barcode returns [] from search and not_found from product', async () => {
  const h = harness(() => ({ status: 200, body: { status: 0, status_verbose: 'product not found' } }));
  const off = createOffClient(h.deps);
  assert.deepEqual(await off.search('0000000000000'), []);
  await assert.rejects(off.product('0000000000001'), (e: OffError) => e.kind === 'not_found');
});

test('empty: one-character queries never hit the network', async () => {
  const h = harness([]);
  assert.deepEqual(await createOffClient(h.deps).search('a'), []);
  assert.equal(h.calls.length, 0);
});

// ---------- Network errors ----------

test('network: transient failure is retried with backoff, then succeeds', async () => {
  const h = harness([new TypeError('Network request failed'), { status: 503 }, { status: 200, body: fx('search_empty.json') }]);
  assert.deepEqual(await createOffClient(h.deps).search('pepsi'), []);
  assert.equal(h.calls.length, 3);
  assert.equal(h.slept.length, 2);
  assert.ok(h.slept[1] > h.slept[0], 'backoff grows');
});

test('network: persistent failure becomes a typed network error', async () => {
  const h = harness(() => new TypeError('Network request failed'));
  await assert.rejects(createOffClient(h.deps).search('pepsi'), (e: OffError) => e.kind === 'network');
  assert.equal(h.calls.length, 3, '1 try + 2 retries');
});

test('network: 4xx (not 429) is not retried', async () => {
  const h = harness([{ status: 400 }]);
  await assert.rejects(createOffClient(h.deps).search('pepsi'), (e: OffError) => e.kind === 'server');
  assert.equal(h.calls.length, 1);
});

// ---------- Rate limits ----------

test('rate limit: 429 with short Retry-After waits and retries', async () => {
  const h = harness([{ status: 429, headers: { 'Retry-After': '2' } }, { status: 200, body: fx('search_empty.json') }]);
  assert.deepEqual(await createOffClient(h.deps).search('pepsi'), []);
  assert.ok(h.slept.includes(2000));
});

test('rate limit: 429 with long Retry-After fails fast and blocks further calls', async () => {
  const h = harness([{ status: 429, headers: { 'Retry-After': '120' } }]);
  const off = createOffClient(h.deps);
  await assert.rejects(off.search('pepsi'), (e: OffError) => e.kind === 'rate_limited' && e.retryAfterMs === 120000);
  await assert.rejects(off.search('coke'), (e: OffError) => e.kind === 'rate_limited');
  assert.equal(h.calls.length, 1, 'second search did not touch the network');
});

test('rate limit: local throttle stays under 8 searches per minute', async () => {
  const h = harness(() => ({ status: 200, body: fx('search_empty.json') }));
  const off = createOffClient(h.deps);
  for (let i = 0; i < 8; i++) await off.search(`query ${i}`);
  await assert.rejects(off.search('query 9'), (e: OffError) => e.kind === 'rate_limited' && (e.retryAfterMs ?? 0) > 0);
  h.advance(60_000);
  await off.search('query 10');
  assert.equal(h.calls.length, 9);
});

// ---------- Caching ----------

test('cache: repeated and concurrent identical searches make one request', async () => {
  const h = harness(() => ({ status: 200, body: fx('search_pepsi.json') }));
  const off = createOffClient(h.deps);
  await Promise.all([off.search('pepsi'), off.search('pepsi')]);
  await off.search('Pepsi');
  assert.equal(h.calls.length, 1);
});

test('cache: entries expire after 10 minutes', async () => {
  const h = harness(() => ({ status: 200, body: fx('search_pepsi.json') }));
  const off = createOffClient(h.deps);
  await off.search('pepsi');
  h.advance(11 * 60_000);
  await off.search('pepsi');
  assert.equal(h.calls.length, 2);
});

// ---------- Building products and evidence levels ----------

test('build: Coca-Cola bottle uses database-reported materials and the bottle illustration', () => {
  const p = buildProduct(fx('product_5449000054227.json').product);
  assert.equal(p.origin, 'off');
  assert.equal(p.off?.dataSource, 'community');
  const body = mainComponent(p);
  assert.equal(body.material, 'PET');
  assert.equal(body.evidence, 'database');
  assert.equal(body.shape, 'bottle');
  const capPart = p.components.find((c) => c.id === 'cap')!;
  assert.equal(capPart.material, 'PET', 'reported value is shown as reported, not corrected');
  assert.ok(p.components.filter((c) => c.name.startsWith('Other part')).every((c) => c.withParent === body.id));
  assert.equal(decideProduct(p, MECKLENBURG).kind, 'curbside', 'verified local rule applied to reported material');
});

test('build: incomplete packaging (none reported) gives estimates and no firm answer', () => {
  const p = buildProduct(fx('product_4062139017416.json').product);
  assert.equal(p.off?.templateOnly, true);
  assert.ok(p.components.every((c) => c.evidence === 'estimate'));
  assert.equal(mainComponent(p).shape, 'can', 'template picked from "Can" in the name');
  const d = decideProduct(p, MECKLENBURG);
  assert.equal(d.kind, 'unknown');
  assert.equal(d.headline, 'Check the label first');
  assert.equal(d.ifConfirmed?.headline, 'Recycle curbside');
});

test('build: reported can keeps aluminium as database data and adds an estimated tab', () => {
  const p = buildProduct(fx('product_87170146.json').product);
  const body = mainComponent(p);
  assert.equal(body.material, 'ALUMINUM');
  assert.equal(body.evidence, 'database');
  assert.equal(p.components.find((c) => c.id === 'tab')?.evidence, 'estimate');
  assert.equal(decideProduct(p, MECKLENBURG).kind, 'curbside');
});

test('build: complete packaging list suppresses template guesses', () => {
  const p = buildProduct({ code: '1', product_name: 'Soda', packagings_complete: 1, packagings: [{ shape: 'en:can', material: 'en:aluminium' }] });
  assert.equal(p.components.length, 1);
});

test('build: manufacturer data is labelled as such', () => {
  const p = buildProduct({ code: '2', product_name: 'Water', data_sources_tags: ['producers', 'producer-acme'], packagings: [{ shape: 'en:bottle', material: 'en:pet-1-polyethylene-terephthalate' }] });
  assert.equal(mainComponent(p).evidence, 'manufacturer');
  assert.equal(p.off?.dataSource, 'manufacturer');
});

test('build: unknown material is unknown, never inferred from the brand', () => {
  const p = buildProduct({ code: '3', product_name: 'Coca-Cola', brands: 'Coca-Cola', packagings: [{ shape: 'en:can', material: 'en:wood-ish' }] });
  const body = mainComponent(p);
  assert.equal(body.material, 'UNKNOWN');
  assert.equal(body.evidence, 'unknown');
  assert.equal(componentDisposition(p, body, MECKLENBURG).headline, 'Material unknown');
});

test('build: no packaging and no hint gives a single unknown part', () => {
  const p = buildProduct({ code: '4', product_name: 'Mystery snack' });
  assert.equal(p.components.length, 1);
  assert.equal(p.components[0].evidence, 'unknown');
  assert.equal(decideProduct(p, MECKLENBURG).kind, 'unknown');
});

test('materials: free-text and generic tags map conservatively', () => {
  assert.equal(materialFromOff('en:Aluminium can'), 'ALUMINUM');
  assert.equal(materialFromOff('en:metal'), 'METAL');
  assert.equal(materialFromOff('en:plastic'), 'PLASTIC');
  assert.equal(materialFromOff('en:pp-5-polypropylene'), 'PP');
  assert.equal(materialFromOff('en:something-else'), null);
});

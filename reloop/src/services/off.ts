/**
 * Open Food Facts client (free, no API key).
 * - Search: search.openfoodfacts.org (full-text; brand, product name, natural language)
 * - Barcode: world.openfoodfacts.org/api/v2/product/{code}
 *
 * OFF asks apps to send a descriptive User-Agent and to stay under 10 search and 100 product
 * requests per minute. This client throttles below those limits, caches responses, de-duplicates
 * in-flight requests and retries transient failures with backoff (honouring Retry-After on 429).
 * Data: ODbL. Photos: CC BY-SA. See https://world.openfoodfacts.org/terms-of-use
 */

export const OFF_USER_AGENT = 'ReLoop/1.0 (hackathon app; https://github.com/Sunji2468/Arbiter_Hacks)';
const SEARCH_URL = 'https://search.openfoodfacts.org/search';
const HIT_FIELDS = 'code,product_name,brands,quantity,packagings,image_front_small_url,image_front_url,categories_tags';
const PRODUCT_FIELDS = 'code,product_name,brands,quantity,packagings,packagings_complete,packaging_tags,image_front_url,image_front_small_url,data_sources_tags,last_modified_t,categories_tags';

/** The three free Open * Facts databases. Same API and licences (ODbL data, CC BY-SA photos). */
export type Db = 'food' | 'beauty' | 'products';
export const DBS: Record<Db, { label: string; short: string; host: string; search: 'searchalicious' | 'cgi' }> = {
  food: { label: 'Open Food Facts', short: 'Food & drink', host: 'world.openfoodfacts.org', search: 'searchalicious' },
  beauty: { label: 'Open Beauty Facts', short: 'Beauty', host: 'world.openbeautyfacts.org', search: 'cgi' },
  products: { label: 'Open Products Facts', short: 'Products', host: 'world.openproductsfacts.org', search: 'cgi' },
};
export const DB_ORDER: Db[] = ['food', 'beauty', 'products'];

export type OffErrorKind = 'network' | 'rate_limited' | 'server' | 'not_found' | 'aborted' | 'timeout';
export class OffError extends Error {
  constructor(public kind: OffErrorKind, message: string, public retryAfterMs?: number) { super(message); }
}

export interface OffPackaging { shape?: string; material?: string; recycling?: string; number_of_units?: number }
export interface OffRawProduct {
  code: string;
  product_name?: string;
  brands?: string | string[];
  quantity?: string;
  packagings?: OffPackaging[];
  packagings_complete?: number;
  packaging_tags?: string[];
  image_front_url?: string;
  image_front_small_url?: string;
  data_sources_tags?: string[];
  last_modified_t?: number;
  categories_tags?: string[];
}

export interface OffHit {
  db: Db;
  code: string;
  categories: string[];
  /** Search words were not found in the name, brand or categories. */
  weak?: boolean;
  name: string;
  brands: string[];
  quantity?: string;
  imageSmall?: string;
  packagingParts: number;
  shapes: string[];
  materials: string[];
}

export interface ParsedQuery { kind: 'barcode' | 'text'; text: string; code?: string; shapeHint?: string }

export interface Deps {
  fetch: (url: string, init: { headers: Record<string, string>; signal?: AbortSignal; timeoutMs?: number }) => Promise<{ ok: boolean; status: number; headers: { get(n: string): string | null }; json(): Promise<any> }>;
  now: () => number;
  sleep: (ms: number, signal?: AbortSignal) => Promise<void>;
  random: () => number;
}

export const defaultDeps: Deps = {
  // Adds a timeout: the Open Products Facts search can hang for a minute when busy.
  fetch: (url, init) => {
    const ctrl = new AbortController();
    const onAbort = () => ctrl.abort();
    init.signal?.addEventListener('abort', onAbort);
    const t = setTimeout(() => ctrl.abort(new OffError('timeout', 'Timed out')), init.timeoutMs ?? 10000);
    return (fetch(url, { headers: init.headers, signal: ctrl.signal }) as any)
      .catch((e: any) => { throw ctrl.signal.reason instanceof OffError ? ctrl.signal.reason : e; })
      .finally(() => { clearTimeout(t); init.signal?.removeEventListener('abort', onAbort); });
  },
  now: () => Date.now(),
  sleep: (ms, signal) => new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => { clearTimeout(t); reject(new OffError('aborted', 'Aborted')); });
  }),
  random: Math.random,
};

// ---------- Query parsing and normalisation (pure) ----------

const STOP = new Set(['a', 'an', 'the', 'of', 'my', 'some', 'i', 'have', 'got', 'this', 'that', 'empty', 'old', 'used', 'please', 'find', 'for', 'with', 'and', 'in', 'to', 'how', 'do', 'recycle', 'dispose', 'throw', 'away']);
const SHAPE_WORDS: Record<string, string> = {
  can: 'can', cans: 'can', tin: 'can', tins: 'can', bottle: 'bottle', bottles: 'bottle', jar: 'jar', jars: 'jar',
  carton: 'carton', cartons: 'carton', box: 'box', boxes: 'box', bag: 'bag', bags: 'bag', cup: 'cup', cups: 'cup',
  pouch: 'pouch', tub: 'tub', tray: 'tray', wrapper: 'wrapper',
};

/** EAN-8, UPC-A (12), EAN-13 and GTIN-14, with spaces or dashes allowed. */
export function parseQuery(raw: string): ParsedQuery {
  const compact = raw.replace(/[\s-]/g, '');
  if (/^\d{8}$|^\d{12,14}$/.test(compact)) return { kind: 'barcode', text: compact, code: compact };
  const words = raw.toLowerCase().replace(/[^\p{L}\p{N}\s'&.-]/gu, ' ').split(/\s+/).filter(Boolean);
  const shapeHint = words.map((w) => SHAPE_WORDS[w]).find(Boolean);
  const kept = words.filter((w) => !STOP.has(w));
  return { kind: 'text', text: (kept.length ? kept : words).join(' ').trim(), shapeHint };
}

/** Compare barcodes ignoring leading zeros (UPC-A 12 digits vs EAN-13). */
export const sameBarcode = (a: string, b: string) => a.replace(/^0+/, '') === b.replace(/^0+/, '');

const stripLang = (t: string) => t.replace(/^[a-z]{2}:/i, '').trim();
export const tagLabel = (t?: string) => (t ? stripLang(t).replace(/-/g, ' ') : '');

export function normaliseBrands(b?: string | string[]): string[] {
  const list = Array.isArray(b) ? b : (b ?? '').split(',');
  const seen = new Set<string>();
  const out: string[] = [];
  for (const x of list.map(stripLang).filter(Boolean)) {
    const k = x.toLowerCase();
    if (!seen.has(k)) { seen.add(k); out.push(x); }
  }
  return out;
}

export function toHit(p: OffRawProduct, db: Db = 'food'): OffHit {
  const packs = p.packagings ?? [];
  return {
    db,
    categories: (p.categories_tags ?? []).map((c) => tagLabel(c).toLowerCase()).slice(0, 8),
    code: p.code,
    name: (p.product_name ?? '').trim() || 'Unnamed product',
    brands: normaliseBrands(p.brands),
    quantity: p.quantity?.trim() || undefined,
    imageSmall: p.image_front_small_url,
    packagingParts: packs.length,
    shapes: packs.map((x) => tagLabel(x.shape).toLowerCase()).filter(Boolean),
    materials: packs.map((x) => tagLabel(x.material).toLowerCase()).filter(Boolean),
  };
}

/**
 * Rank hits for the user's wording. Server order is the tiebreaker.
 * Signals: words matched in name/brand, packaging shape matching the hint, having packaging data and a photo.
 */
export function rankHits(hits: OffHit[], q: ParsedQuery): OffHit[] {
  const words = q.text.split(' ').filter((w) => w.length > 1);
  const matched = (h: OffHit) => {
    const hay = `${h.name} ${h.brands.join(' ')} ${h.categories.join(' ')}`.toLowerCase();
    return words.filter((w) => hay.includes(w.replace(/s$/, ''))).length;
  };
  const score = (h: OffHit) => {
    const hay = `${h.name} ${h.brands.join(' ')}`.toLowerCase();
    const cats = h.categories.join(' ');
    let s = words.reduce((n, w) => n + (hay.includes(w) ? 2 : cats.includes(w.replace(/s$/, '')) ? 1.5 : 0), 0);
    if (words.length && matched(h) === 0) s -= 4;
    if (q.shapeHint) {
      if (h.shapes.some((x) => x.includes(q.shapeHint!)) || h.name.toLowerCase().includes(q.shapeHint)) s += 3;
      else if (h.shapes.length) s -= 2; // packaging reported and it is a different shape
    }
    if (h.packagingParts > 0) s += 1.5;
    if (h.imageSmall) s += 0.5;
    if (h.name === 'Unnamed product') s -= 3;
    return s;
  };
  const seen = new Set<string>();
  return hits
    .filter((h) => !!h.code && !seen.has(h.code) && (seen.add(h.code), true))
    .map((h, i) => ({ h: words.length && matched(h) === 0 ? { ...h, weak: true } : h, i, s: score(h) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.h);
}

/** Line that tells apart products with the same name. */
export function variantLabel(h: OffHit): string {
  const parts = [h.quantity, h.shapes[0] && `${h.shapes[0]}${h.materials[0] ? `, ${h.materials[0]}` : ''}`, `Barcode ${h.code}`];
  return parts.filter(Boolean).join(' · ');
}

// ---------- Client ----------

interface Limits { searchPerMin: number; productPerMin: number; maxWaitMs: number; retries: number; maxRetryAfterMs: number }
const DEFAULT_LIMITS: Limits = { searchPerMin: 8, productPerMin: 60, maxWaitMs: 4000, retries: 2, maxRetryAfterMs: 8000 };
const TIMEOUT_MS = { search: 9000, product: 8000 };

export function createOffClient(deps: Deps = defaultDeps, limits: Partial<Limits> = {}) {
  const L = { ...DEFAULT_LIMITS, ...limits };
  /** One throttle window per database and request type: each host has its own limits. */
  const windows = new Map<string, number[]>();
  const win = (k: string) => windows.get(k) ?? (windows.set(k, []), windows.get(k)!);
  const cache = new Map<string, { at: number; value: unknown }>();
  const inflight = new Map<string, Promise<unknown>>();
  const TTL = { search: 10 * 60_000, product: 60 * 60_000 };
  const blocked = new Map<Db, number>();

  /** Sliding-window throttle. Waits briefly for a slot, otherwise fails fast as rate_limited. */
  async function acquire(db: Db, kind: 'search' | 'product', signal?: AbortSignal) {
    const limit = kind === 'search' ? L.searchPerMin : L.productPerMin;
    const w = win(`${db}:${kind}`);
    for (;;) {
      const now = deps.now();
      const until = blocked.get(db) ?? 0;
      if (until > now) {
        const wait = until - now;
        if (wait > L.maxWaitMs) throw new OffError('rate_limited', 'Open Food Facts asked us to slow down.', wait);
        await deps.sleep(wait, signal);
        continue;
      }
      while (w.length && now - w[0] >= 60_000) w.shift();
      if (w.length < limit) { w.push(now); return; }
      const wait = 60_000 - (now - w[0]);
      if (wait > L.maxWaitMs) throw new OffError('rate_limited', 'Too many searches in a minute.', wait);
      await deps.sleep(wait, signal);
    }
  }

  async function getJson(db: Db, kind: 'search' | 'product', url: string, signal?: AbortSignal): Promise<any> {
    let attempt = 0;
    for (;;) {
      if (signal?.aborted) throw new OffError('aborted', 'Aborted');
      await acquire(db, kind, signal);
      let res;
      try {
        res = await deps.fetch(url, { headers: { 'User-Agent': OFF_USER_AGENT, Accept: 'application/json' }, signal, timeoutMs: TIMEOUT_MS[kind] });
      } catch (e: any) {
        if (signal?.aborted) throw new OffError('aborted', 'Aborted');
        // A slow server is not retried: it would only make the wait longer.
        if (e instanceof OffError && e.kind === 'timeout') throw e;
        if (attempt++ < L.retries) { await deps.sleep(backoff(attempt), signal); continue; }
        throw new OffError('network', 'Could not reach Open Food Facts.');
      }
      if (res.status === 429) {
        const ra = retryAfterMs(res.headers.get('Retry-After'), deps.now()) ?? backoff(attempt + 1) * 2;
        blocked.set(db, deps.now() + ra);
        if (ra > L.maxRetryAfterMs || attempt++ >= L.retries) throw new OffError('rate_limited', 'Open Food Facts asked us to slow down.', ra);
        continue; // acquire() waits out blockedUntil
      }
      if (res.status >= 500) {
        if (attempt++ < L.retries) { await deps.sleep(backoff(attempt), signal); continue; }
        throw new OffError('server', `Open Food Facts error ${res.status}.`);
      }
      if (res.status === 404) throw new OffError('not_found', 'Not found.');
      if (!res.ok) throw new OffError('server', `Unexpected response ${res.status}.`);
      try { return await res.json(); } catch { throw new OffError('server', 'Invalid response.'); }
    }
  }

  const backoff = (n: number) => Math.min(4000, 400 * 2 ** (n - 1)) * (0.75 + deps.random() * 0.5);

  async function cached<T>(key: string, ttl: number, load: () => Promise<T>): Promise<T> {
    const hit = cache.get(key);
    if (hit && deps.now() - hit.at < ttl) { cache.delete(key); cache.set(key, hit); return hit.value as T; }
    const running = inflight.get(key);
    if (running) return running as Promise<T>;
    const p = load()
      .then((value) => {
        cache.set(key, { at: deps.now(), value });
        if (cache.size > 120) cache.delete(cache.keys().next().value!);
        return value;
      })
      .finally(() => inflight.delete(key));
    inflight.set(key, p);
    return p;
  }

  function searchUrl(db: Db, text: string) {
    if (DBS[db].search === 'searchalicious') return `${SEARCH_URL}?q=${encodeURIComponent(text)}&page_size=24&fields=${HIT_FIELDS}`;
    return `https://${DBS[db].host}/cgi/search.pl?search_terms=${encodeURIComponent(text)}&search_simple=1&action=process&json=1&page_size=20&fields=${HIT_FIELDS}`;
  }

  /** Full-text search in one database. Empty results are a normal answer, not an error. */
  async function searchDb(db: Db, raw: string, signal?: AbortSignal): Promise<OffHit[]> {
    const q = parseQuery(raw);
    if (q.kind === 'barcode') {
      try { return [toHit(await product(q.code!, signal, db), db)]; } catch (e) { if (e instanceof OffError && e.kind === 'not_found') return []; throw e; }
    }
    if (q.text.length < 2) return [];
    const json = await cached(`s:${db}:${q.text}`, TTL.search, () => getJson(db, 'search', searchUrl(db, q.text), signal));
    const list: OffRawProduct[] = (json?.hits ?? json?.products ?? []).filter((p: OffRawProduct) => p?.code);
    return rankHits(list.map((p) => toHit(p, db)), q);
  }

  /** Food search (kept for callers that only want Open Food Facts). */
  const search = (raw: string, signal?: AbortSignal) => searchDb('food', raw, signal);

  /**
   * Searches every database in parallel. One slow or failing database does not hide the others:
   * each reports its own status. Barcodes are looked up across databases in turn.
   */
  async function searchAll(raw: string, signal?: AbortSignal): Promise<{ hits: OffHit[]; status: Record<Db, 'ok' | OffErrorKind> }> {
    const q = parseQuery(raw);
    const status = { food: 'ok', beauty: 'ok', products: 'ok' } as Record<Db, 'ok' | OffErrorKind>;
    if (q.kind === 'barcode') {
      try {
        const found = await productAny(q.code!, signal);
        return { hits: [toHit(found.raw, found.db)], status };
      } catch (e) {
        if (e instanceof OffError && e.kind !== 'not_found') { DB_ORDER.forEach((d) => (status[d] = e.kind)); throw e; }
        return { hits: [], status };
      }
    }
    const settled = await Promise.allSettled(DB_ORDER.map((d) => searchDb(d, raw, signal)));
    const hits: OffHit[] = [];
    settled.forEach((r, i) => {
      if (r.status === 'fulfilled') hits.push(...r.value);
      else status[DB_ORDER[i]] = r.reason instanceof OffError ? r.reason.kind : 'network';
    });
    if (signal?.aborted) throw new OffError('aborted', 'Aborted');
    if (DB_ORDER.every((d) => status[d] !== 'ok')) {
      const kinds = DB_ORDER.map((d) => status[d]);
      throw new OffError(kinds.includes('rate_limited') ? 'rate_limited' : kinds.includes('network') ? 'network' : (kinds[0] as OffErrorKind), 'All product databases failed.');
    }
    return { hits: rankHits(hits, q), status };
  }

  /** Exact product by barcode. Rejects a response whose barcode does not match the request. */
  async function product(code: string, signal?: AbortSignal, db: Db = 'food'): Promise<OffRawProduct> {
    const url = `https://${DBS[db].host}/api/v2/product/${encodeURIComponent(code)}.json?fields=${PRODUCT_FIELDS}`;
    const json = await cached(`p:${db}:${code}`, TTL.product, () => getJson(db, 'product', url, signal));
    const p: OffRawProduct | undefined = json?.product;
    if (json?.status !== 1 || !p) throw new OffError('not_found', 'No product with this barcode.');
    if (!p.code || !sameBarcode(p.code, code)) throw new OffError('not_found', 'The database returned a different product.');
    return p;
  }

  /** Barcode lookup across food, beauty and general products, in that order. */
  async function productAny(code: string, signal?: AbortSignal, prefer?: Db): Promise<{ raw: OffRawProduct; db: Db }> {
    const order = prefer ? [prefer, ...DB_ORDER.filter((d) => d !== prefer)] : DB_ORDER;
    let lastError: OffError | null = null;
    for (const db of order) {
      try { return { raw: await product(code, signal, db), db }; } catch (e) {
        if (!(e instanceof OffError)) throw e;
        if (e.kind === 'aborted') throw e;
        if (e.kind !== 'not_found') lastError = e;
      }
    }
    throw lastError ?? new OffError('not_found', 'No product with this barcode.');
  }

  return { search, searchDb, searchAll, product, productAny, _cacheSize: () => cache.size };
}

function retryAfterMs(h: string | null, now: number): number | undefined {
  if (!h) return undefined;
  const secs = Number(h);
  if (Number.isFinite(secs)) return Math.max(0, secs * 1000);
  const at = Date.parse(h);
  return Number.isFinite(at) ? Math.max(0, at - now) : undefined;
}

/** Shared app instance. */
export const off = createOffClient();

export const offProductUrl = (code: string, db: Db = 'food') => `https://${DBS[db].host}/product/${code}`;

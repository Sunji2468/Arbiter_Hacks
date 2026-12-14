import type { Facility, Hours, LatLng, Stream } from '../types';
import { estimateMatrix, haversineKm, type Matrix, type MatrixProvider, type TravelMode } from './geo';

export type Objective = 'time' | 'distance' | 'stops';

export interface PlanPrefs {
  objective: Objective;
  mode: TravelMode;
  freeOnly: boolean;
  openOnly: boolean;
  /** Max straight-line distance from origin, km. */
  maxDistanceKm: number;
  returnHome: boolean;
  endAt?: LatLng;
  /** Day of week (0 = Sunday) and minutes since midnight when the trip starts. */
  day: number;
  /** Local calendar date (YYYY-MM-DD) used for holiday closures. */
  date: string;
  startMin: number;
  maxStops: number;
  dwellMin: number;
  /** Longest acceptable wait for a facility to open, minutes. */
  maxWaitMin: number;
}

export const localDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const defaultPrefs = (now = new Date()): PlanPrefs => ({
  objective: 'time',
  mode: 'drive',
  freeOnly: false,
  openOnly: true,
  maxDistanceKm: 40,
  returnHome: false,
  day: now.getDay(),
  date: localDate(now),
  startMin: now.getHours() * 60 + now.getMinutes(),
  maxStops: 4,
  dwellMin: 5,
  maxWaitMin: 30,
});

export interface PlanStop {
  facility: Facility;
  /** Streams this stop is responsible for. */
  covers: Stream[];
  legKm: number;
  legMin: number;
  arriveMin: number;
}

export interface Plan {
  stops: PlanStop[];
  totalKm: number;
  /** Includes waiting and dwell time. */
  totalMin: number;
  driveMin: number;
  feeUsd: number;
  uncovered: Stream[];
  objective: Objective;
  /** Matrix point sequence: origin, stops..., optional end. For drawing the route. */
  path: LatLng[];
  distanceSource: 'road' | 'estimate';
}

/** Opening windows for a facility on a given weekday and date, after holiday closures. */
export function windowsOn(f: Facility, day: number, date: string): Hours[] {
  const closure = f.closures?.find((c) => c.date === date);
  const normal = f.hours.filter((h) => h.days.includes(day));
  if (!closure) return normal;
  if (closure.open === undefined && closure.close === undefined) return [];
  return normal.map((h) => ({ ...h, open: Math.max(h.open, closure.open ?? h.open), close: Math.min(h.close, closure.close ?? h.close) }))
    .filter((h) => h.close > h.open);
}

export const isOpenAt = (f: Facility, day: number, date: string, min: number) =>
  windowsOn(f, day, date).some((h) => min >= h.open && min < h.close);

/** Earliest minute >= `min` on that day when the facility is open, or null. */
function nextOpen(f: Facility, day: number, date: string, min: number): number | null {
  let best: number | null = null;
  for (const h of windowsOn(f, day, date)) {
    if (h.close <= min) continue;
    const t = Math.max(h.open, min);
    if (best === null || t < best) best = t;
  }
  return best;
}

export function eligibleFacilities(all: Facility[], needed: Stream[], origin: LatLng, p: PlanPrefs): Facility[] {
  return all.filter((f) => {
    if (!f.residential) return false;
    if (p.freeOnly && f.feeUsd > 0) return false;
    if (!f.accepts.some((s) => needed.includes(s))) return false;
    if (haversineKm(origin, f.position) > p.maxDistanceKm) return false;
    if (p.openOnly && !windowsOn(f, p.day, p.date).some((h) => h.close > p.startMin)) return false;
    return true;
  });
}

/** Keep the nearest few facilities per stream so subset enumeration stays small. */
export function pruneCandidates(fs: Facility[], needed: Stream[], origin: LatLng, perStream = 4): Facility[] {
  const keep = new Set<string>();
  for (const s of needed) {
    fs.filter((f) => f.accepts.includes(s))
      .sort((a, b) => haversineKm(origin, a.position) - haversineKm(origin, b.position))
      .slice(0, perStream)
      .forEach((f) => keep.add(f.id));
  }
  return fs.filter((f) => keep.has(f.id));
}

function combinations<T>(items: T[], k: number): T[][] {
  const out: T[][] = [];
  const rec = (start: number, cur: T[]) => {
    if (cur.length === k) { out.push([...cur]); return; }
    for (let i = start; i < items.length; i++) { cur.push(items[i]); rec(i + 1, cur); cur.pop(); }
  };
  rec(0, []);
  return out;
}

function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items];
  return items.flatMap((it, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((r) => [it, ...r]));
}

interface Candidate { order: number[]; km: number; min: number; drive: number; fee: number; arrivals: number[]; legs: { km: number; min: number }[] }

const score = (c: Candidate, o: Objective, stops: number): number[] =>
  o === 'time' ? [c.min, c.km, c.fee, stops]
  : o === 'distance' ? [c.km, c.min, c.fee, stops]
  : [stops, c.min, c.km, c.fee];

const lexLess = (a: number[], b: number[]) => {
  for (let i = 0; i < a.length; i++) {
    if (Math.abs(a[i] - b[i]) > 1e-9) return a[i] < b[i];
  }
  return false;
};

/**
 * Pure planner. Matrix index 0 is the origin, 1..n are `facilities`, and (if present) n+1 is the end point.
 *
 * Step A (weighted set cover): enumerate minimal facility subsets (<= maxStops) whose combined acceptance covers every needed stream.
 * Step B (TSP with time windows): for each subset try every visiting order, reject orders that arrive when closed, keep the best by objective.
 * Exhaustive search is exact and fast for the sizes involved (<= ~12 candidates, <= 4 stops).
 */
export function planWithMatrix(needed: Stream[], facilities: Facility[], m: Matrix, p: PlanPrefs, hasEnd: boolean): Plan {
  const need = [...new Set(needed)];
  const empty: Plan = { stops: [], totalKm: 0, totalMin: 0, driveMin: 0, feeUsd: 0, uncovered: need, objective: p.objective, path: [m.points[0]], distanceSource: m.source };
  if (need.length === 0) return { ...empty, uncovered: [] };

  const coverable = need.filter((s) => facilities.some((f) => f.accepts.includes(s)));
  const uncovered = need.filter((s) => !coverable.includes(s));
  if (coverable.length === 0) return empty;

  const idx = facilities.map((_, i) => i);
  const covers = (set: number[]) => coverable.every((s) => set.some((i) => facilities[i].accepts.includes(s)));
  const isMinimal = (set: number[]) => set.every((_, k) => !covers(set.filter((__, j) => j !== k)));

  type Best = { c: Candidate; set: number[]; sc: number[] };
  let best = null as Best | null;
  const endIdx = hasEnd ? facilities.length + 1 : p.returnHome ? 0 : -1;

  for (let k = 1; k <= Math.min(p.maxStops, idx.length); k++) {
    for (const set of combinations(idx, k)) {
      if (!covers(set) || !isMinimal(set)) continue;
      for (const order of permutations(set)) {
        const c = simulate(order, facilities, m, p, endIdx);
        if (!c) continue;
        const sc = score(c, p.objective, k);
        if (!best || lexLess(sc, best.sc)) best = { c, set: order, sc };
      }
    }
    // Fewer stops can be strictly worse for time but we still search larger sets, except in 'stops' mode.
    if (best && p.objective === 'stops') break;
  }
  if (!best) return { ...empty, uncovered: need };

  // Assign each stream to the earliest stop in the order that accepts it.
  const assigned = new Map<number, Stream[]>();
  for (const s of coverable) {
    const i = best.set.find((x) => facilities[x].accepts.includes(s))!;
    assigned.set(i, [...(assigned.get(i) ?? []), s]);
  }
  const stops: PlanStop[] = best.set.map((i, n) => ({
    facility: facilities[i],
    covers: assigned.get(i) ?? [],
    legKm: best!.c.legs[n].km,
    legMin: best!.c.legs[n].min,
    arriveMin: best!.c.arrivals[n],
  }));
  const path = [m.points[0], ...best.set.map((i) => m.points[i + 1])];
  if (endIdx >= 0) path.push(m.points[endIdx === 0 ? 0 : endIdx]);
  return { stops, totalKm: best.c.km, totalMin: best.c.min, driveMin: best.c.drive, feeUsd: best.c.fee, uncovered, objective: p.objective, path, distanceSource: m.source };
}

function simulate(order: number[], fs: Facility[], m: Matrix, p: PlanPrefs, endIdx: number): Candidate | null {
  let t = p.startMin;
  let km = 0;
  let drive = 0;
  let fee = 0;
  let prev = 0;
  const arrivals: number[] = [];
  const legs: { km: number; min: number }[] = [];
  for (const i of order) {
    const node = i + 1;
    const legMin = m.durMin[prev][node];
    const legKm = m.distKm[prev][node];
    t += legMin;
    drive += legMin;
    km += legKm;
    const f = fs[i];
    if (!isOpenAt(f, p.day, p.date, t)) {
      const open = nextOpen(f, p.day, p.date, t);
      if (open === null || open - t > p.maxWaitMin) return null;
      t = open;
    }
    arrivals.push(t);
    legs.push({ km: legKm, min: legMin });
    t += p.dwellMin;
    fee += f.feeUsd;
    prev = node;
  }
  if (endIdx >= 0) {
    t += m.durMin[prev][endIdx];
    drive += m.durMin[prev][endIdx];
    km += m.distKm[prev][endIdx];
  }
  return { order, km, min: t - p.startMin, drive, fee, arrivals, legs };
}

/** Full pipeline: filter, prune, fetch road matrix once, solve. */
export async function planTrip(
  needed: Stream[],
  origin: LatLng,
  all: Facility[],
  prefs: PlanPrefs,
  provider: MatrixProvider = estimateMatrix,
): Promise<Plan> {
  const need = [...new Set(needed)];
  const cands = pruneCandidates(eligibleFacilities(all, need, origin, prefs), need, origin);
  const points = [origin, ...cands.map((f) => f.position)];
  if (prefs.endAt) points.push(prefs.endAt);
  const matrix = await provider(points, prefs.mode);
  return planWithMatrix(need, cands, matrix, prefs, !!prefs.endAt);
}

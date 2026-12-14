import type { Facility, LatLng, Stream } from '../types';
import { estimateMatrix, type MatrixProvider, type TravelMode } from './geo';

export interface JourneyOption {
  facility: Facility;
  detourMin: number;
  detourKm: number;
  covers: Stream[];
}

/**
 * Rank facilities by the extra travel needed to visit them between origin and destination.
 * Matrix layout: 0 = origin, 1 = destination, 2.. = facilities.
 */
export async function alongMyJourney(
  origin: LatLng,
  dest: LatLng,
  facilities: Facility[],
  needed: Stream[],
  mode: TravelMode = 'drive',
  provider: MatrixProvider = estimateMatrix,
  maxDetourMin = 15,
): Promise<JourneyOption[]> {
  const cands = facilities.filter((f) => f.residential && f.accepts.some((s) => needed.includes(s)));
  if (cands.length === 0) return [];
  const m = await provider([origin, dest, ...cands.map((f) => f.position)], mode);
  return cands
    .map((f, i) => {
      const n = i + 2;
      return {
        facility: f,
        detourMin: m.durMin[0][n] + m.durMin[n][1] - m.durMin[0][1],
        detourKm: m.distKm[0][n] + m.distKm[n][1] - m.distKm[0][1],
        covers: f.accepts.filter((s) => needed.includes(s)),
      };
    })
    .filter((o) => o.detourMin <= maxDetourMin)
    .sort((a, b) => b.covers.length - a.covers.length || a.detourMin - b.detourMin);
}

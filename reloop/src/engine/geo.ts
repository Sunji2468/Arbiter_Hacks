import type { LatLng } from '../types';

export type TravelMode = 'drive' | 'walk' | 'bike';

export interface Matrix {
  /** points[0] is always the origin. */
  points: LatLng[];
  distKm: number[][];
  durMin: number[][];
  /** 'road' = every pair came from a routing API; 'estimate' = straight-line x road factor. */
  source: 'road' | 'estimate';
}

export type MatrixProvider = (points: LatLng[], mode: TravelMode) => Promise<Matrix>;

const R = 6371;
const rad = (d: number) => (d * Math.PI) / 180;

export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

const SPEED_KMH: Record<TravelMode, number> = { drive: 35, walk: 5, bike: 15 };
/** Straight-line distance understates road distance. */
const ROAD_FACTOR = 1.3;

/** Offline fallback used when no routing API key is configured. Values are estimates. */
export const estimateMatrix: MatrixProvider = async (points, mode) => {
  const n = points.length;
  const distKm = Array.from({ length: n }, () => Array<number>(n).fill(0));
  const durMin = Array.from({ length: n }, () => Array<number>(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const d = haversineKm(points[i], points[j]) * ROAD_FACTOR;
      distKm[i][j] = d;
      durMin[i][j] = (d / SPEED_KMH[mode]) * 60;
    }
  }
  return { points, distKm, durMin, source: 'estimate' };
};

export const kmToMi = (km: number) => km * 0.621371;

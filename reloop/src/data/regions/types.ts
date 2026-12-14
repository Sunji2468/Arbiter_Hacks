import type { Closure, Dataset, Facility, LatLng, Stream } from '../../types';

export type DispositionKind = 'curbside' | 'dropoff' | 'trash';

/** One verified (or demo) rule: what to do with a stream in this jurisdiction. */
export interface Rule {
  kind: DispositionKind;
  headline: string;
  note: string;
  sourceUrl: string;
}

export interface Region {
  id: 'meck' | 'demo';
  name: string;
  /** Who sets the rules, e.g. "Mecklenburg County, NC". */
  jurisdiction: string;
  dataset: Dataset;
  bbox: { minLat: number; maxLat: number; minLng: number; maxLng: number };
  /** Used when the device is outside the region but the user chose to browse it. */
  defaultOrigin: LatLng;
  defaultOriginLabel: string;
  curbsideProgram: string;
  rules: Record<Stream, Rule>;
  facilities: Facility[];
  closures: Closure[];
  verifiedAt: string;
  sources: { label: string; url: string }[];
}

export const inRegion = (r: Region, p: LatLng) =>
  p.lat >= r.bbox.minLat && p.lat <= r.bbox.maxLat && p.lng >= r.bbox.minLng && p.lng <= r.bbox.maxLng;

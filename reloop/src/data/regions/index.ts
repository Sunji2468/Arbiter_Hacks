import type { LatLng } from '../../types';
import { DEMO } from './demo';
import { MECKLENBURG } from './mecklenburg';
import { inRegion, type Region } from './types';

export * from './types';
export { DEMO, MECKLENBURG };

/** Regions with verified official data. Add more here as they are verified. */
export const SUPPORTED: Region[] = [MECKLENBURG];

/** 'auto' follows the device; 'meck' browses Charlotte from its default origin; 'demo' uses fictional data. */
export type AreaChoice = 'auto' | 'meck' | 'demo';

export interface ResolvedArea {
  region: Region | null;
  origin: LatLng | null;
  originLabel: string;
  /** Why region is null, or why we are not using the device location. */
  notice?: 'unsupported' | 'no_location' | 'browsing' | 'demo';
}

export function resolveArea(choice: AreaChoice, device: LatLng | null): ResolvedArea {
  if (choice === 'demo') return { region: DEMO, origin: DEMO.defaultOrigin, originLabel: DEMO.defaultOriginLabel, notice: 'demo' };
  const local = device ? SUPPORTED.find((r) => inRegion(r, device)) : undefined;
  if (local && device) return { region: local, origin: device, originLabel: 'Your location' };
  if (choice === 'meck') return { region: MECKLENBURG, origin: MECKLENBURG.defaultOrigin, originLabel: MECKLENBURG.defaultOriginLabel, notice: 'browsing' };
  return { region: null, origin: null, originLabel: '', notice: device ? 'unsupported' : 'no_location' };
}

import type { Facility, Hours, Stream } from '../../types';
import type { Region, Rule } from './types';

/**
 * Demonstration mode. Every place and rule here is FICTIONAL and exists only to show the planner.
 * The data never moves to the user's real location.
 */
const DEMO_SRC = 'reloop://demo';
const mins = (h: number) => h * 60;
const WEEKDAYS = [1, 2, 3, 4, 5];
const MON_SAT = [1, 2, 3, 4, 5, 6];
const ALL = [0, 1, 2, 3, 4, 5, 6];
const h = (days: number[], o: number, c: number): Hours[] => [{ days, open: mins(o), close: mins(c) }];

const r = (kind: Rule['kind'], headline: string, note: string): Rule => ({ kind, headline, note, sourceUrl: DEMO_SRC });

const rules: Record<Stream, Rule> = {
  rigid_plastic: r('curbside', 'Recycle curbside', 'Demo rule: bottles, jugs and tubs go in the home cart.'),
  other_plastic: r('dropoff', 'Drop off (plastic)', 'Demo rule: take mixed plastics to a hub.'),
  foam: r('dropoff', 'Drop off clean foam', 'Demo rule: clean foam goes to a hub.'),
  plastic_film: r('dropoff', 'Drop off at film collection', 'Demo rule: bags and wraps go to film collection.'),
  paper: r('curbside', 'Recycle curbside', 'Demo rule: flatten boxes, keep paper dry.'),
  glass: r('curbside', 'Recycle curbside', 'Demo rule: bottles and jars.'),
  metal: r('curbside', 'Recycle curbside', 'Demo rule: empty cans.'),
  composite: r('dropoff', 'Drop off intact', 'Demo rule: take intact cups to a hub that accepts them.'),
  organic: r('dropoff', 'Compost drop-off', 'Demo rule: plant-based scraps only.'),
  ewaste: r('dropoff', 'Drop off at e-waste facility', 'Demo rule: erase data first.'),
  battery: r('dropoff', 'Drop off at battery collection', 'Demo rule: tape lithium terminals.'),
  textile: r('dropoff', 'Donate or textile bin', 'Demo rule: clean and bagged.'),
  hazardous: r('dropoff', 'Household hazardous waste', 'Demo rule: keep in original containers.'),
  appliance: r('dropoff', 'Drop off appliances', 'Demo rule: appliances go to the scrap yard.'),
  scrap_metal: r('dropoff', 'Drop off scrap metal', 'Demo rule: scrap metal goes to the scrap yard.'),
  construction: r('dropoff', 'Construction debris drop-off', 'Demo rule: small loads only.'),
  wood: r('dropoff', 'Clean wood drop-off', 'Demo rule: untreated wood only.'),
};

const base = { jurisdiction: 'Demo City (fictional)', source: 'ReLoop demo data', sourceUrl: DEMO_SRC, verifiedAt: 'n/a', dataset: 'demo' as const };

export const DEMO_FACILITIES: Facility[] = [
  { ...base, id: 'd1', name: 'Rivermere Recycling Center', category: 'municipal', position: { lat: 35.233, lng: -80.852 },
    address: '120 River Rd (fictional)', accepts: ['rigid_plastic', 'paper', 'glass', 'metal', 'battery', 'ewaste', 'appliance', 'scrap_metal', 'construction', 'wood'],
    prep: ['Clean and dry'], restrictions: ['No loose plastic bags'], hours: h(MON_SAT, 8, 17), residential: true, feeUsd: 0 },
  { ...base, id: 'd2', name: 'College Hill Materials Hub', category: 'film', position: { lat: 35.251, lng: -80.81 },
    address: '48 College Ave (fictional)', accepts: ['plastic_film', 'paper', 'ewaste'],
    prep: ['Film must be clean, dry and bundled'], restrictions: [], hours: h(ALL, 7, 20), residential: true, feeUsd: 0 },
  { ...base, id: 'd3', name: 'Northfield Materials Hub', category: 'film', position: { lat: 35.258, lng: -80.848 },
    address: '9 Northfield Pkwy (fictional)', accepts: ['plastic_film', 'other_plastic', 'composite', 'foam'],
    prep: ['Intact paper cups accepted'], restrictions: [], hours: h(WEEKDAYS, 9, 16), residential: true, feeUsd: 0 },
  { ...base, id: 'd4', name: 'College Hill E-Cycle', category: 'ewaste', position: { lat: 35.247, lng: -80.816 },
    address: '210 Maple Ave (fictional)', accepts: ['ewaste', 'battery'],
    prep: ['Erase personal data'], restrictions: [], hours: h(MON_SAT, 9, 18), residential: true, feeUsd: 0 },
  { ...base, id: 'd5', name: 'Rivermere Compost Site', category: 'compost', position: { lat: 35.219, lng: -80.828 },
    address: '77 Lake Rd (fictional)', accepts: ['organic'],
    prep: ['Plant-based scraps only'], restrictions: [], hours: h(ALL, 7, 19), residential: true, feeUsd: 0 },
  { ...base, id: 'd6', name: 'Westbrook Drop-off', category: 'film', position: { lat: 35.215, lng: -80.87 },
    address: '5 Westbrook Ln (fictional)', accepts: ['plastic_film', 'glass', 'textile'],
    prep: [], restrictions: [], hours: h(ALL, 6, 22), residential: true, feeUsd: 0 },
  { ...base, id: 'd7', name: 'Elm Street Hazard Depot', category: 'hazardous', position: { lat: 35.223, lng: -80.835 },
    address: '31 Elm St (fictional)', accepts: ['battery', 'hazardous'],
    prep: ['Keep products in original containers'], restrictions: [], hours: h([6], 9, 15), residential: true, feeUsd: 0 },
  { ...base, id: 'd8', name: 'Westbrook Scrap Yard', category: 'metal', position: { lat: 35.205, lng: -80.86 },
    address: '900 Industrial Way (fictional)', accepts: ['metal', 'ewaste', 'appliance', 'scrap_metal'],
    prep: [], restrictions: ['Commercial accounts only'], hours: h(WEEKDAYS, 7, 15), residential: false, feeUsd: 5 },
];

export const DEMO: Region = {
  id: 'demo',
  name: 'Demo City',
  jurisdiction: 'Demo City (fictional)',
  dataset: 'demo',
  bbox: { minLat: 0, maxLat: 0, minLng: 0, maxLng: 0 },
  defaultOrigin: { lat: 35.2271, lng: -80.8431 },
  defaultOriginLabel: 'Demo starting point',
  curbsideProgram: 'Demo curbside program',
  rules,
  facilities: DEMO_FACILITIES,
  closures: [],
  verifiedAt: 'n/a',
  sources: [],
};

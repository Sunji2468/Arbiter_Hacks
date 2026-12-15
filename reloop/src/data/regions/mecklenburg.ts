import type { Closure, Facility, Hours, Stream } from '../../types';
import type { Region, Rule } from './types';

/**
 * Mecklenburg County, NC (includes the City of Charlotte).
 * Curbside rules are county-wide: every municipality uses the same accepted list.
 * All facts below were read from official county pages on VERIFIED_AT.
 * Coordinates were geocoded from the official street addresses with OpenStreetMap Nominatim.
 */
export const VERIFIED_AT = '2026-12-14';
const JURISDICTION = 'Mecklenburg County, NC';

const SRC = {
  curbside: 'https://wipeoutwaste.mecknc.gov/site-menu/curbside-pickup',
  centers: 'https://wipeoutwaste.mecknc.gov/where-can-i-recycle',
  enhanced: 'https://wipeoutwaste.mecknc.gov/service/enhanced-recycling',
  film: 'https://wipeoutwaste.mecknc.gov/residential-recycling-and-waste-reduction/plastics',
  ewaste: 'https://wipeoutwaste.mecknc.gov/services/electronic-waste-disposal',
  hhw: 'https://wipeoutwaste.mecknc.gov/services/household-hazardous-waste-disposal',
  lithium: 'https://wipeoutwaste.mecknc.gov/service/lithium-ion-battery-disposal',
  cups: 'https://news.mecknc.gov/residential-recycling-gets-boost-upgraded-state-art-recycling-facility',
  /** 2024-25 fee sheet: the most recent published list of C&D details. Fees may have changed. */
  fees: 'https://meckwowambassador.com/wp-content/uploads/2024/07/ResFees.pdf',
  feesPage: 'https://wipeoutwaste.mecknc.gov/Fees-Permits-Ordinances',
};

const rules: Record<Stream, Rule> = {
  rigid_plastic: {
    kind: 'curbside', headline: 'Recycle curbside', sourceUrl: SRC.curbside,
    note: 'Plastic bottles and jugs (lids on is OK), clean plastic cups, yogurt cups, tubs and takeout containers. Clean, loose and dry. Never bag recyclables.',
  },
  other_plastic: {
    kind: 'trash', headline: 'Trash', sourceUrl: SRC.curbside,
    note: 'Not on the county curbside list, so it is not recyclable curbside. Examples: cup lids, straws, plastic utensils.',
  },
  foam: {
    kind: 'dropoff', headline: 'Drop off clean foam', sourceUrl: SRC.enhanced,
    note: 'Clean white rigid foam at full-service and staffed centers. Clean foam cups and clamshells only at full-service centers. Foam plates and dirty foam go in the trash.',
  },
  plastic_film: {
    kind: 'dropoff', headline: 'Drop off at film collection', sourceUrl: SRC.film,
    note: 'Bags and wraps go in the film bins at full-service centers and the William R. Davie staffed center. Never curbside. If it stretches it is accepted; if it is crinkly, it is not.',
  },
  paper: {
    kind: 'curbside', headline: 'Recycle curbside', sourceUrl: SRC.curbside,
    note: 'Paper, junk mail, magazines, cardboard and small boxes. Clean pizza boxes are OK. Break boxes down so they fit loosely in the cart.',
  },
  glass: {
    kind: 'curbside', headline: 'Recycle curbside', sourceUrl: SRC.curbside,
    note: 'Glass bottles and jars. Lids on is OK.',
  },
  metal: {
    kind: 'curbside', headline: 'Recycle curbside', sourceUrl: SRC.curbside,
    note: 'Metal cans (aluminum and steel). Empty them first.',
  },
  composite: {
    kind: 'curbside', headline: 'Recycle curbside, intact', sourceUrl: SRC.cups,
    note: 'Paper cups (coffee and fast-food) and milk or juice cartons are accepted curbside. Empty them and leave the lining alone.',
  },
  organic: {
    kind: 'dropoff', headline: 'Food-scrap drop-off', sourceUrl: SRC.enhanced,
    note: 'Free for residents. If it is edible it is acceptable, including meat. No packaging, napkins, paper towels, compostable plates or plastic bags.',
  },
  ewaste: {
    kind: 'dropoff', headline: 'Drop off at a full-service center', sourceUrl: SRC.ewaste,
    note: 'Free at the four full-service centers. NC law bans TVs and computers from landfills, so curbside crews will not take them. Limit 2 TVs or monitors.',
  },
  battery: {
    kind: 'dropoff', headline: 'Drop off batteries', sourceUrl: SRC.lithium,
    note: 'Never in trash or recycling carts, they cause fires. Hand rechargeable and lithium-ion batteries to staff in the hazardous waste area of a full-service center. Free for residents.',
  },
  textile: {
    kind: 'dropoff', headline: 'Drop off textiles', sourceUrl: SRC.enhanced,
    note: 'Clothes, shoes (tied together), sheets, towels and pillows go in the blue bins at full-service and staffed centers.',
  },
  hazardous: {
    kind: 'dropoff', headline: 'Household hazardous waste', sourceUrl: SRC.hhw,
    note: 'Free at full-service centers for residents, including latex and oil-based paint up to 100 lbs. Tell on-site staff when you arrive.',
  },
  appliance: {
    kind: 'dropoff', headline: 'Drop off at a full-service center', sourceUrl: SRC.centers,
    note: 'Stoves, refrigerators, washers, dryers and AC units (white goods) go to the four full-service centers only. Staffed centers do not take them.',
  },
  scrap_metal: {
    kind: 'dropoff', headline: 'Scrap metal at a full-service center', sourceUrl: SRC.centers,
    note: 'Scrap metal is accepted only at the four full-service centers, never curbside.',
  },
  construction: {
    kind: 'dropoff', headline: 'Construction debris drop-off', sourceUrl: SRC.fees,
    note: 'Residential construction and demolition debris (drywall, brick, concrete, shingles, carpet) is accepted at full-service centers for a fee. Large loads go to Foxhole Landfill. Fee details are from the 2024-25 fee sheet, so check current fees.',
  },
  wood: {
    kind: 'dropoff', headline: 'Clean wood recycling', sourceUrl: SRC.enhanced,
    note: 'Pallets, untreated lumber, plywood and wooden furniture go in the wood bins at full-service centers (not North Mecklenburg during construction). First item free for residents. Treated lumber goes to the landfill.',
  },
};

const m = (h: number) => h * 60;
const MON_SAT = [1, 2, 3, 4, 5, 6];
const FULL_HOURS: Hours[] = [{ days: MON_SAT, open: m(7), close: m(16) }];

/** 2026 holiday schedule for full-service and staffed centers (source: SRC.centers). */
export const CLOSURES_2026: Closure[] = [
  { date: '2026-01-01', name: "New Year's Day" },
  { date: '2026-01-19', name: 'Martin Luther King Jr. Day' },
  { date: '2026-04-04', name: 'Good Friday (observed)' },
  { date: '2026-05-25', name: 'Memorial Day' },
  { date: '2026-06-19', name: 'Juneteenth' },
  { date: '2026-07-04', name: 'Independence Day' },
  { date: '2026-09-07', name: 'Labor Day' },
  { date: '2026-11-11', name: 'Veterans Day' },
  { date: '2026-11-26', name: 'Thanksgiving' },
  { date: '2026-12-24', name: 'Christmas Eve', close: m(14) },
  { date: '2026-12-25', name: 'Christmas' },
  { date: '2026-12-26', name: 'Day after Christmas' },
];

const CURBSIDE_SET: Stream[] = ['rigid_plastic', 'paper', 'glass', 'metal', 'composite'];
const FULL_SERVICE: Stream[] = [...CURBSIDE_SET, 'foam', 'plastic_film', 'ewaste', 'battery', 'textile', 'hazardous', 'appliance', 'scrap_metal', 'construction'];
const STAFFED: Stream[] = [...CURBSIDE_SET, 'foam', 'battery', 'textile'];

const base = {
  residential: true,
  feeUsd: 0,
  jurisdiction: JURISDICTION,
  source: 'Mecklenburg County Solid Waste',
  verifiedAt: VERIFIED_AT,
  dataset: 'official' as const,
  closures: CLOSURES_2026,
};
const fullPrep = ['Sort items into the marked containers', 'Tell staff if you bring hazardous waste or batteries'];
const fullRestrictions = ['Mecklenburg County residents only', 'Not for commercial loads'];

export const MECK_FACILITIES: Facility[] = [
  {
    ...base, id: 'meck-compost-central', name: 'Compost Central Disposal and Recycling Center', category: 'full_service',
    address: '140 Valleydale Rd, Charlotte, NC 28214', position: { lat: 35.2845315, lng: -80.9173534 },
    accepts: [...FULL_SERVICE, 'organic', 'wood'], hours: FULL_HOURS, prep: fullPrep, restrictions: fullRestrictions,
    sourceUrl: 'https://wipeoutwaste.mecknc.gov/facility/compost-central-and-recycling-center',
  },
  {
    ...base, id: 'meck-hickory-grove', name: 'Hickory Grove Disposal and Recycling Center', category: 'full_service',
    address: '8007 Pence Rd, Charlotte, NC 28215', position: { lat: 35.219843, lng: -80.6962033 },
    accepts: [...FULL_SERVICE, 'organic', 'wood'], hours: FULL_HOURS, prep: fullPrep, restrictions: fullRestrictions,
    sourceUrl: 'https://wipeoutwaste.mecknc.gov/facility/hickory-grove-disposal-and-recycling-center',
  },
  {
    ...base, id: 'meck-foxhole', name: 'Foxhole Disposal and Recycling Center', category: 'full_service',
    address: '17131 Lancaster Hwy, Charlotte, NC 28277', position: { lat: 35.0156095, lng: -80.8496474 },
    accepts: [...FULL_SERVICE, 'organic', 'wood'], hours: FULL_HOURS, prep: fullPrep, restrictions: fullRestrictions,
    sourceUrl: 'https://wipeoutwaste.mecknc.gov/facility/foxhole-disposal-and-recycling-center',
  },
  {
    ...base, id: 'meck-north', name: 'North Mecklenburg Disposal and Recycling Center', category: 'full_service',
    address: '12300 N Statesville Rd, Huntersville, NC 28078', position: { lat: 35.3874192, lng: -80.8452813 },
    accepts: FULL_SERVICE, hours: FULL_HOURS, prep: fullPrep,
    restrictions: [...fullRestrictions, 'Food scraps not listed for this center', 'No wood recycling during construction'],
    sourceUrl: 'https://wipeoutwaste.mecknc.gov/facility/north-mecklenburg-disposal-and-recycling-center',
  },
  {
    ...base, id: 'meck-monroe-road', name: 'Monroe Road Staffed Recycling Center', category: 'staffed',
    address: '5715 Monroe Rd, Charlotte, NC 28212', position: { lat: 35.18707, lng: -80.76677 },
    accepts: [...STAFFED, 'organic'], hours: [{ days: MON_SAT, open: m(9), close: m(17) }],
    prep: ['Staff will show you which container to use', 'Rechargeable batteries only'],
    restrictions: ['No trash, e-waste, plastic film or hazardous waste', 'Mecklenburg County residents only'],
    sourceUrl: 'https://wipeoutwaste.mecknc.gov/facility/monroe-road-staffed-recycling-center',
  },
  {
    ...base, id: 'meck-davie', name: 'William R. Davie Staffed Recycling Center', category: 'staffed',
    address: '4635 Pineville-Matthews Rd, Charlotte, NC 28226', position: { lat: 35.089268, lng: -80.8060366 },
    accepts: [...STAFFED, 'plastic_film', 'organic'], hours: [{ days: [1, 2, 4, 5, 6], open: m(9), close: m(17) }],
    prep: ['Staff will show you which container to use', 'Rechargeable batteries only'],
    restrictions: ['Closed Wednesdays and Sundays', 'No trash, e-waste or hazardous waste', 'Mecklenburg County residents only'],
    sourceUrl: 'https://wipeoutwaste.mecknc.gov/facility/william-r-davie-staffed-recycling-center',
  },
];

export const MECKLENBURG: Region = {
  id: 'meck',
  name: 'Charlotte & Mecklenburg County, NC',
  jurisdiction: JURISDICTION,
  dataset: 'official',
  bbox: { minLat: 35.0, maxLat: 35.52, minLng: -81.06, maxLng: -80.55 },
  defaultOrigin: { lat: 35.2271, lng: -80.8431 },
  defaultOriginLabel: 'Uptown Charlotte',
  curbsideProgram: 'County-wide curbside recycling (collected by your city or town)',
  rules,
  facilities: MECK_FACILITIES,
  closures: CLOSURES_2026,
  verifiedAt: VERIFIED_AT,
  sources: [
    { label: 'Recycle Right Curbside', url: SRC.curbside },
    { label: 'Recycling and Disposal Centers', url: SRC.centers },
    { label: 'Enhanced Recycling', url: SRC.enhanced },
    { label: 'Paper cups and containers now accepted', url: SRC.cups },
  ],
};

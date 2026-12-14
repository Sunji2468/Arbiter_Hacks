export type Home = 'apartment' | 'house' | 'other';
export type Priority = 'low_maintenance' | 'small_space' | 'avoid_odors';

export interface CompostAnswers { home: Home; outdoor: boolean; priority: Priority }

export interface CompostPlan {
  id: 'community' | 'worm' | 'backyard' | 'service';
  title: string;
  badge: string;
  why: string;
  steps: { title: string; body: string }[];
  goesIn: string[];
  staysOut: string[];
  needsLocation: boolean;
}

const GOES_IN = ['Fruit and vegetable scraps', 'Coffee grounds and filters', 'Tea bags (plastic-free)', 'Eggshells', 'Shredded paper and cardboard', 'Yard trimmings and leaves'];
const STAYS_OUT = ['Meat, fish and bones', 'Cheese and dairy', 'Fats, oils and grease', 'Pet waste and cat litter', 'Diseased or pest-infested plants', 'Glossy paper and produce stickers', 'Compostable plates and bags'];

const PLANS: Record<CompostPlan['id'], CompostPlan> = {
  community: {
    id: 'community', title: 'Community drop-off', badge: 'Available near you',
    why: 'No equipment, no smell at home, no upkeep beyond emptying a small bin.', needsLocation: true,
    steps: [
      { title: 'Collect scraps', body: 'Keep a small, lidded container in your kitchen for food scraps like fruit and veggie peels.' },
      { title: 'Keep them covered', body: 'Use a lid to keep odors down and pests out between drop-offs. Freezing scraps also works.' },
      { title: 'Find an accepting site', body: 'Bring your scraps to a nearby community compost drop-off. Check what the site accepts first.' },
    ],
    goesIn: GOES_IN, staysOut: STAYS_OUT,
  },
  worm: {
    id: 'worm', title: 'Indoor worm bin', badge: 'Best for small spaces',
    why: 'A worm bin fits under a sink and turns scraps into castings. It needs weekly attention.', needsLocation: false,
    steps: [
      { title: 'Set up a bin', body: 'Use a ventilated bin with moist shredded paper bedding and red wiggler worms.' },
      { title: 'Feed in small amounts', body: 'Bury scraps in a new spot each time. Add more only when the last batch is mostly eaten.' },
      { title: 'Keep it damp, not wet', body: 'Bedding should feel like a wrung-out sponge. Add dry paper if it gets soggy.' },
    ],
    goesIn: ['Fruit and vegetable scraps', 'Coffee grounds', 'Eggshells', 'Shredded paper'],
    staysOut: ['Meat, dairy, oils', 'Citrus and onion in large amounts', 'Pet waste'],
  },
  backyard: {
    id: 'backyard', title: 'Enclosed backyard bin', badge: 'Best for gardens',
    why: 'An enclosed bin handles larger volumes, keeps animals out, and gives you soil for the garden.', needsLocation: false,
    steps: [
      { title: 'Pick a spot', body: 'Choose a level, drained spot with some shade, on bare soil.' },
      { title: 'Balance greens and browns', body: 'Mix food scraps (greens) with leaves or shredded paper (browns). Aim for roughly 1 part greens to 2-3 parts browns by volume.' },
      { title: 'Moisture and air', body: 'Keep it as damp as a wrung-out sponge and turn it every couple of weeks to add air.' },
      { title: 'Know when it is ready', body: 'Finished compost is dark, crumbly and smells earthy. This usually takes months.' },
    ],
    goesIn: GOES_IN, staysOut: STAYS_OUT,
  },
  service: {
    id: 'service', title: 'Compost collection service', badge: 'Lowest effort',
    why: 'A local service collects your scraps so you only fill a bin.', needsLocation: true,
    steps: [
      { title: 'Check availability', body: 'Look for a municipal or private food-scrap pickup that serves your address.' },
      { title: 'Use the provided bin', body: 'Line it if the service allows, and keep the lid closed.' },
      { title: 'Follow the accepted list', body: 'Programs differ on meat, dairy and compostable plastics. Check yours.' },
    ],
    goesIn: ['Whatever your service lists as accepted'], staysOut: ['Anything your service excludes'],
  },
};

/** Transparent, rule-based recommendation. */
export function recommendCompost(a: CompostAnswers): CompostPlan {
  if (a.priority === 'low_maintenance') return a.home === 'apartment' || !a.outdoor ? PLANS.community : PLANS.service;
  if (a.priority === 'avoid_odors') return a.outdoor && a.home !== 'apartment' ? PLANS.backyard : PLANS.community;
  // small space
  if (a.outdoor && a.home === 'house') return PLANS.backyard;
  return a.home === 'apartment' || !a.outdoor ? PLANS.worm : PLANS.backyard;
}

export const ALL_PLANS = (): CompostPlan[] => (['community', 'service', 'worm', 'backyard'] as const).map((id) => PLANS[id]);

/** Default maintenance schedule for each method, in days. */
export const REMINDER_TEMPLATES: Record<CompostPlan['id'], { id: string; title: string; everyDays: number }[]> = {
  community: [
    { id: 'empty', title: 'Take food scraps to the drop-off', everyDays: 7 },
    { id: 'rinse', title: 'Rinse the kitchen caddy', everyDays: 14 },
  ],
  service: [
    { id: 'setout', title: 'Set out the food-scrap bin', everyDays: 7 },
  ],
  worm: [
    { id: 'feed', title: 'Feed the worms a small amount', everyDays: 4 },
    { id: 'moisture', title: 'Check bedding is damp, not wet', everyDays: 7 },
    { id: 'harvest', title: 'Check for finished castings', everyDays: 90 },
  ],
  backyard: [
    { id: 'turn', title: 'Turn the pile to add air', everyDays: 14 },
    { id: 'moisture', title: 'Squeeze test: damp like a wrung-out sponge', everyDays: 7 },
    { id: 'browns', title: 'Top up browns (leaves, shredded cardboard)', everyDays: 10 },
  ],
};

/**
 * Greens and browns from logged entries over a window. Amounts are 1-3 "scoops".
 * Guidance follows the common 2-3 parts browns to 1 part greens by volume.
 */
export function balance(entries: { at: number; kind: 'green' | 'brown'; amount: number }[], now = Date.now(), days = 14) {
  const since = now - days * 86400000;
  let green = 0, brown = 0;
  for (const e of entries) if (e.at >= since) (e.kind === 'green' ? (green += e.amount) : (brown += e.amount));
  const ratio = green === 0 ? null : brown / green;
  const advice =
    green === 0 && brown === 0 ? 'Log what you add to see your balance.'
    : green === 0 ? 'Only browns so far. Add food scraps (greens) to get it working.'
    : ratio! < 1.5 ? 'Heavy on greens. Add browns like dry leaves or shredded cardboard to prevent odors.'
    : ratio! > 4 ? 'Heavy on browns. It will be slow; add more greens and a little water.'
    : 'Good balance of greens and browns.';
  return { green, brown, ratio, advice, tone: (ratio !== null && ratio >= 1.5 && ratio <= 4 ? 'good' : 'warn') as 'good' | 'warn' };
}

export interface Trouble { problem: string; cause: string; fix: string }

/** Odor and pest troubleshooting, paraphrased from EPA home-composting guidance. */
export const TROUBLESHOOTING: Trouble[] = [
  { problem: 'Smells rotten or like ammonia', cause: 'Too many greens or too wet, so it has gone anaerobic.', fix: 'Mix in browns and turn the pile to let air in.' },
  { problem: 'Sour smell in the kitchen caddy', cause: 'Scraps sitting too long in a closed bin.', fix: 'Empty more often, line with a sheet of newspaper, or keep scraps in the freezer.' },
  { problem: 'Fruit flies', cause: 'Exposed fruit scraps.', fix: 'Bury new scraps under 2-3 inches of browns and keep the lid on.' },
  { problem: 'Rodents or raccoons', cause: 'Meat, dairy, oily or cooked food, or an open bin.', fix: 'Keep those foods out of a home pile, use an enclosed bin, and bury food scraps.' },
  { problem: 'Pile is dry and nothing happens', cause: 'Not enough moisture or greens.', fix: 'Add water and greens until it feels like a wrung-out sponge.' },
  { problem: 'Worm bin is soggy', cause: 'Overfeeding or too little bedding.', fix: 'Stop feeding for a week and add dry shredded paper.' },
];

export const GREENS = ['Fruit and vegetable scraps', 'Coffee grounds and paper filters', 'Paper tea bags (no staples)', 'Grass clippings', 'Crushed eggshells'];
export const BROWNS = ['Dry leaves', 'Plant stalks and twigs', 'Shredded non-glossy paper and brown bags', 'Shredded cardboard (no wax, tape or glue)', 'Untreated wood chips'];

export const COMPOST_LINKS = [
  { label: 'EPA: Composting at home', url: 'https://www.epa.gov/recycle/composting-home' },
  { label: 'Mecklenburg County: food-scrap drop-off', url: 'https://wipeoutwaste.mecknc.gov/service/enhanced-recycling' },
  { label: 'EPA: Community composting', url: 'https://www.epa.gov/sustainable-management-food/types-composting-and-understanding-process' },
];

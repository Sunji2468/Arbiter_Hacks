import type { Component, Product } from '../types';
import { CATALOG } from './catalog';

type C = Omit<Component, 'assembled' | 'exploded' | 'size'> & {
  a: [number, number]; e: [number, number]; s: [number, number];
};
const mk = ({ a, e, s, ...rest }: C): Component => ({
  ...rest,
  assembled: { x: a[0], y: a[1] },
  exploded: { x: e[0], y: e[1] },
  size: { w: s[0], h: s[1] },
});

const CATALOG_SOURCE = 'ReLoop catalog: typical packaging for this item type';

const PACKAGING: Product[] = [
  {
    id: 'pet-bottle',
    name: 'Plastic drink bottle',
    barcode: '850027734196',
    basketStream: 'rigid_plastic',
    art: 'bottle',
    source: 'How2Recycle® label + ReLoop catalog',
    sourceUrl: 'https://how2recycle.info',
    components: [
      mk({
        id: 'body', name: 'Body', material: 'PET', resin: 1, shape: 'bottle',
        evidence: 'confirmed', evidenceNote: 'Resin code 1 is molded into the base and listed in the catalog.',
        separation: 'not_required',
        prep: ['Empty any remaining liquid.', 'A quick rinse is enough. It does not need to be spotless.'],
        alternatives: ['Refillable bottle', 'Tap water with a reusable bottle'],
        a: [105, 90], e: [50, 95], s: [90, 190],
      }),
      mk({
        id: 'cap', name: 'Cap', material: 'PP', resin: 5, shape: 'cap', withParent: 'body',
        evidence: 'estimate', evidenceNote: 'Caps are commonly PP or HDPE. Check the cap for a resin code.',
        separation: 'check_local',
        prep: ['Keep the cap on if your program accepts it, otherwise follow local guidance.'],
        a: [125, 70], e: [70, 30], s: [50, 30],
      }),
      mk({
        id: 'sleeve', name: 'Sleeve', material: 'FILM', shape: 'sleeve', withParent: 'body',
        evidence: 'estimate', evidenceNote: 'Labels may be plastic film or paper. Estimate from appearance.',
        separation: 'check_local',
        prep: ['Leave the label on unless your local program asks you to remove it.'],
        a: [102, 160], e: [150, 100], s: [96, 60],
      }),
    ],
  },
  {
    id: 'aluminum-can',
    name: 'Aluminum can',
    barcode: '012000161155',
    basketStream: 'metal',
    art: 'can',
    source: CATALOG_SOURCE,
    components: [
      mk({
        id: 'body', name: 'Can body', material: 'ALUMINUM', shape: 'can',
        evidence: 'confirmed', evidenceNote: 'Beverage cans are aluminum. Magnets do not stick to aluminum.',
        separation: 'not_required',
        prep: ['Empty it.', 'Do not crush if your program sorts by shape.'],
        alternatives: ['Refill station or reusable cup'],
        a: [105, 80], e: [105, 90], s: [90, 150],
      }),
      mk({
        id: 'lid', name: 'Lid', material: 'ALUMINUM', shape: 'lid', withParent: 'body',
        evidence: 'confirmed', evidenceNote: 'Can ends are aluminum, often a stronger alloy than the body.',
        separation: 'not_required', prep: ['Leave the lid on the can.'],
        a: [105, 74], e: [105, 50], s: [90, 20],
      }),
      mk({
        id: 'tab', name: 'Pull tab', material: 'ALUMINUM', shape: 'lid', withParent: 'body',
        evidence: 'confirmed', evidenceNote: 'Stay-on tab is part of the can.',
        separation: 'not_required', prep: ['Leave the tab attached.'],
        a: [125, 70], e: [125, 15], s: [50, 22],
      }),
    ],
  },
  {
    id: 'paper-cup',
    name: 'Paper cup',
    basketStream: 'composite',
    art: 'cup',
    source: CATALOG_SOURCE,
    components: [
      mk({
        id: 'cup', name: 'Cup body', material: 'COMPOSITE', shape: 'cup',
        evidence: 'estimate', evidenceNote: 'Paper cups usually have a thin plastic lining. Estimated from photo.',
        separation: 'do_not_separate',
        prep: ['Empty it.', 'Do not peel the lining. Recycle the cup intact where paper cups are accepted.'],
        alternatives: ['Bring a reusable cup', 'Ask for a ceramic mug to stay'],
        a: [105, 100], e: [105, 110], s: [90, 130],
      }),
      mk({
        id: 'lid', name: 'Lid', material: 'PS', resin: 6, shape: 'lid', stream: 'other_plastic',
        evidence: 'estimate', evidenceNote: 'Lids are often PS or PP. Check the code on the lid.',
        separation: 'check_local',
        prep: ['Remove the lid and check its resin code.'],
        a: [100, 80], e: [100, 20], s: [100, 24],
      }),
      mk({
        id: 'sleeve', name: 'Cardboard sleeve', material: 'PAPER', shape: 'sleeve',
        evidence: 'estimate', evidenceNote: 'Sleeves are normally uncoated paperboard.',
        separation: 'not_required',
        prep: ['Slide the sleeve off. Clean, dry paperboard can go with paper.'],
        a: [100, 130], e: [200, 140], s: [90, 50],
      }),
    ],
  },
  {
    id: 'cardboard-box',
    name: 'Cardboard box',
    basketStream: 'paper',
    art: 'box',
    source: CATALOG_SOURCE,
    components: [
      mk({
        id: 'box', name: 'Box', material: 'PAPER', shape: 'box',
        evidence: 'confirmed', evidenceNote: 'Corrugated cardboard.',
        separation: 'not_required',
        prep: ['Flatten it.', 'Keep it clean and dry. Greasy or wet cardboard may be rejected.'],
        alternatives: ['Reuse for storage or shipping'],
        a: [80, 100], e: [60, 110], s: [140, 130],
      }),
      mk({
        id: 'tape', name: 'Packing tape', material: 'FILM', shape: 'film', withParent: 'box',
        evidence: 'estimate', evidenceNote: 'Tape is plastic film with adhesive.',
        separation: 'check_local',
        prep: ['Remove loose tape when it peels easily. Small amounts are usually tolerated.'],
        a: [110, 90], e: [210, 40], s: [90, 24],
      }),
    ],
  },
  {
    id: 'aa-batteries',
    name: 'Household batteries',
    basketStream: 'battery',
    art: 'battery',
    source: CATALOG_SOURCE,
    components: [
      mk({
        id: 'cells', name: 'Battery cells', material: 'BATTERY', shape: 'battery',
        evidence: 'estimate', evidenceNote: 'Chemistry (alkaline, lithium, rechargeable) must be read from the label.',
        separation: 'not_required',
        prep: ['Never put batteries in trash or recycling carts. They can start fires.', 'Tape the terminals of lithium and 9V batteries.', 'Hand them to staff at the drop-off.'],
        a: [100, 120], e: [100, 120], s: [100, 100],
      }),
    ],
  },
  {
    id: 'shopping-bag',
    name: 'Plastic shopping bag',
    basketStream: 'plastic_film',
    art: 'film',
    source: CATALOG_SOURCE,
    components: [
      mk({
        id: 'bag', name: 'Bag', material: 'LDPE', resin: 4, shape: 'film',
        evidence: 'estimate', evidenceNote: 'Shopping bags are usually LDPE 4. Check for a "Store Drop-off" label.',
        separation: 'not_required',
        prep: ['Empty, clean and dry.', 'Bundle bags together inside one bag.'],
        alternatives: ['Reusable tote'],
        a: [90, 100], e: [90, 100], s: [120, 140],
      }),
    ],
  },
  {
    id: 'glass-jar',
    name: 'Glass jar',
    basketStream: 'glass',
    art: 'jar',
    source: CATALOG_SOURCE,
    components: [
      mk({
        id: 'jar', name: 'Jar', material: 'GLASS', shape: 'jar',
        evidence: 'confirmed', evidenceNote: 'Glass food jar.',
        separation: 'not_required',
        prep: ['Rinse out food residue.', 'Labels can stay on.'],
        alternatives: ['Reuse for storage'],
        a: [100, 100], e: [100, 110], s: [100, 130],
      }),
      mk({
        id: 'lid', name: 'Metal lid', material: 'STEEL', shape: 'lid', withParent: 'jar',
        evidence: 'estimate', evidenceNote: 'Lids are usually steel. A magnet will stick to steel.',
        separation: 'check_local',
        prep: ['Some programs want lids off glass jars. Check your local rule.'],
        a: [105, 80], e: [105, 20], s: [90, 24],
      }),
    ],
  },
  {
    id: 'takeout-container',
    name: 'Clear takeout container',
    basketStream: 'rigid_plastic',
    art: 'tray',
    source: CATALOG_SOURCE,
    components: [
      mk({
        id: 'clamshell', name: 'Clamshell', material: 'PET', resin: 1, shape: 'tray',
        evidence: 'estimate', evidenceNote: 'Clear hinged produce and bakery containers are usually PET 1. Check the code on the base.',
        separation: 'not_required',
        prep: ['Scrape out food and give it a quick rinse.', 'Keep it loose in the cart, not bagged.'],
        alternatives: ['Bring your own container for leftovers'],
        a: [60, 90], e: [60, 110], s: [170, 110],
      }),
      mk({
        id: 'sticker', name: 'Price sticker', material: 'PAPER', shape: 'sleeve', withParent: 'clamshell',
        evidence: 'estimate', evidenceNote: 'Small paper labels are removed during processing.',
        separation: 'not_required', prep: ['Leave small stickers on.'],
        a: [120, 120], e: [215, 40], s: [60, 34],
      }),
    ],
  },
  {
    id: 'food-scraps',
    name: 'Food scraps',
    basketStream: 'organic',
    art: 'scraps',
    source: CATALOG_SOURCE,
    components: [
      mk({
        id: 'scraps', name: 'Fruit and vegetable scraps', material: 'ORGANIC', shape: 'scraps',
        evidence: 'confirmed', evidenceNote: 'Plant-based kitchen scraps.',
        separation: 'not_required',
        prep: ['Keep meat, dairy and oils out unless the site accepts them.'],
        a: [90, 100], e: [90, 100], s: [120, 110],
      }),
    ],
  },
];

/** Packaging items keep the category 'packaging' unless set. */
export const PRODUCTS: Product[] = [
  ...PACKAGING.map((p) => ({ ...p, origin: 'catalog' as const, category: p.category ?? (p.id === 'food-scraps' ? 'food' as const : p.id === 'aa-batteries' ? 'household' as const : 'packaging' as const) })),
  ...CATALOG,
];

/** Old ids that moved, so saved baskets and libraries keep working. */
const ALIASES: Record<string, string> = { 'old-laptop': 'laptop' };

export const getProduct = (id: string) => PRODUCTS.find((p) => p.id === (ALIASES[id] ?? id));
export const findByBarcode = (code: string) => PRODUCTS.find((p) => p.barcode === code);
/** Local catalog search over names, keywords, part names and materials. Best matches first. */
export const searchProducts = (q: string) => {
  const words = q.trim().toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  if (!words.length) return PRODUCTS;
  const scored = PRODUCTS.map((p) => {
    const name = p.name.toLowerCase();
    const kw = (p.keywords ?? []).join(' ').toLowerCase();
    const parts = p.components.map((c) => `${c.name} ${c.material}`).join(' ').toLowerCase();
    let s = 0;
    for (const w of words) {
      if (name.includes(w)) s += 3;
      else if (kw.includes(w)) s += 2;
      else if (parts.includes(w)) s += 1;
    }
    return { p, s };
  }).filter((x) => x.s > 0);
  return scored.sort((a, b) => b.s - a.s).map((x) => x.p);
};

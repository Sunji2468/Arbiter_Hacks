import type { Component, ConditionKind, ModelKind, Product, ProductCategory, Recovery, ShapeKind, Stream } from '../types';

/**
 * Common non-food items: electronics, appliances, cosmetics, household, textiles, construction.
 * Materials are typical for the item type (evidence "estimate" unless true for every item of the type).
 * Disposal comes from the verified rules engine, not from this file.
 */

type PartSpec = Omit<Component, 'assembled' | 'exploded' | 'size' | 'separation' | 'evidence' | 'evidenceNote' | 'prep'> & {
  evidence?: Component['evidence'];
  evidenceNote?: string;
  separation?: Component['separation'];
  prep?: string[];
  /** Relative size in the 2D diagram, 1 = normal. */
  scale?: number;
};

const TYPICAL = 'Typical for this type of product. Models differ, so check the label or manual.';

const keep = (note: string): Recovery => ({ action: 'keep_in_device', safety: 'safe', note });
const doNot = (note: string): Recovery => ({ action: 'professional_only', safety: 'do_not', note });

/** Lays parts out for the 2D fallback diagram: assembled in the middle, exploded in a column. */
function layout(parts: PartSpec[]): Component[] {
  const n = parts.length;
  const step = Math.min(56, 270 / n);
  return parts.map((p, i) => {
    const w = Math.round(150 * (p.scale ?? 1));
    const h = Math.round(Math.min(46, step - 6) * (p.scale ?? 1));
    const { scale: _s, ...rest } = p;
    return {
      evidence: 'estimate',
      evidenceNote: TYPICAL,
      separation: p.withParent ? 'do_not_separate' : 'not_required',
      prep: [],
      ...rest,
      assembled: { x: 75, y: 110 + (i % 3) * 6 },
      exploded: { x: 40 + (i % 2) * 40, y: 8 + i * step },
      size: { w, h },
    } as Component;
  });
}

function item(p: {
  id: string; name: string; category: ProductCategory; condition?: ConditionKind; model?: ModelKind; art: ShapeKind;
  stream: Stream; keywords: string[]; parts: PartSpec[];
}): Product {
  return {
    id: p.id, name: p.name, category: p.category, condition: p.condition, model: p.model, art: p.art,
    basketStream: p.stream, keywords: p.keywords, components: layout(p.parts), origin: 'catalog',
    source: 'ReLoop catalog: typical parts for this item type',
  };
}

export const CATALOG: Product[] = [
  // ---------- Electronics ----------
  item({
    id: 'laptop', name: 'Laptop', category: 'electronics', condition: 'device', model: 'laptop', art: 'laptop', stream: 'ewaste',
    keywords: ['notebook', 'macbook', 'chromebook', 'computer', 'pc', 'thinkpad', 'dell', 'hp', 'lenovo'],
    parts: [
      { id: 'casing', name: 'Casing and frame', material: 'EWASTE', shape: 'laptop', evidence: 'confirmed', evidenceNote: 'Laptops are electronic waste.',
        materialDetail: 'Aluminum or magnesium alloy, or ABS/polycarbonate plastic',
        prep: ['Back up and erase your data first.', 'Hand in the laptop whole. You do not need to take it apart.'],
        alternatives: ['Sell, trade in or donate a working laptop', 'Manufacturer take-back programs'],
        recovery: keep('Leave the laptop assembled. E-waste recyclers separate the parts safely.') },
      { id: 'screen', name: 'Display panel', material: 'EWASTE', shape: 'screen', withParent: 'casing',
        materialDetail: 'LCD or OLED panel: glass, liquid crystal or organic layers, LED backlight, plastic films. Laptops from before about 2010 may have mercury-containing CCFL backlights.',
        recovery: doNot('Do not remove or break the screen. Broken panels have sharp glass and older ones can contain mercury.') },
      { id: 'battery', name: 'Battery', material: 'BATTERY', shape: 'battery', withParent: 'casing',
        materialDetail: 'Lithium-ion cells (lithium, cobalt, nickel, graphite) in a plastic pack',
        recovery: { action: 'keep_in_device', safety: 'caution', note: 'Only remove it if it slides or latches out without tools (some older models). If it is screwed or glued in, leave it. Never puncture, bend or crush it. A swollen battery is a fire risk: stop using the laptop and hand it in soon.' } },
      { id: 'storage', name: 'Storage drive (SSD or HDD)', material: 'EWASTE', shape: 'board', withParent: 'casing', scale: 0.7,
        materialDetail: 'SSD: circuit board with flash memory chips. HDD: aluminum case, glass or aluminum platters, rare-earth magnets.',
        recovery: { action: 'protect_data', safety: 'safe', note: 'Your files live here. Back up, then use the built-in reset or erase option in your operating system before handing the laptop in. Removing the drive is optional and only worth it if there is an access panel.' } },
      { id: 'ram', name: 'Memory (RAM)', material: 'EWASTE', shape: 'board', withParent: 'casing', scale: 0.6,
        materialDetail: 'Fiberglass-epoxy circuit board with memory chips and gold-plated contacts',
        recovery: { action: 'remove_for_reuse', safety: 'caution', note: 'If the RAM sits behind an access panel and clips out, working modules can be reused or donated. Power off and unplug first. In many newer laptops RAM is soldered to the motherboard: leave it.' } },
      { id: 'board', name: 'Motherboard', material: 'EWASTE', shape: 'board', withParent: 'casing',
        materialDetail: 'Printed circuit board: copper, gold, silver, palladium, tin solder on fiberglass',
        recovery: doNot('Leave it in. E-waste recyclers recover its metals.') },
      { id: 'keyboard', name: 'Keyboard and trackpad', material: 'EWASTE', shape: 'part', withParent: 'casing', scale: 0.9,
        materialDetail: 'ABS plastic keycaps, silicone membrane, steel or aluminum backing plate, glass or plastic trackpad',
        recovery: keep('No need to remove it.') },
      { id: 'charger', name: 'Charger and cable', material: 'EWASTE', shape: 'part', withParent: 'casing', scale: 0.6,
        materialDetail: 'Copper wire, PVC or TPE cable jacket, plastic housing, small circuit board',
        recovery: { action: 'remove_for_reuse', safety: 'safe', note: 'A working charger can stay with a donated laptop or be reused. Cords and cables never go in the curbside cart.' } },
    ],
  }),
  item({
    id: 'smartphone', name: 'Smartphone', category: 'electronics', condition: 'device', model: 'phone', art: 'screen', stream: 'ewaste',
    keywords: ['phone', 'iphone', 'android', 'samsung', 'cell phone', 'mobile'],
    parts: [
      { id: 'frame', name: 'Frame and back', material: 'EWASTE', shape: 'screen', evidence: 'confirmed', evidenceNote: 'Phones are electronic waste.',
        materialDetail: 'Aluminum or stainless steel frame, glass or plastic back',
        prep: ['Back up, sign out of your accounts and factory reset.', 'Hand it in whole.'],
        alternatives: ['Trade in, sell or donate a working phone'],
        recovery: keep('Leave the phone assembled.') },
      { id: 'screen', name: 'Screen', material: 'EWASTE', shape: 'screen', withParent: 'frame',
        materialDetail: 'Toughened glass over an OLED or LCD panel', recovery: doNot('Do not remove it. Cracked glass is sharp.') },
      { id: 'battery', name: 'Battery', material: 'BATTERY', shape: 'battery', withParent: 'frame', scale: 0.8,
        materialDetail: 'Lithium-ion pouch cell', recovery: doNot('Phone batteries are glued in. Never pry them out: a punctured cell can catch fire.') },
      { id: 'board', name: 'Logic board', material: 'EWASTE', shape: 'board', withParent: 'frame', scale: 0.7,
        materialDetail: 'Circuit board with processor and memory: copper, gold, tin, rare elements', recovery: doNot('Leave it in. Erase your data with a factory reset instead.') },
      { id: 'sim', name: 'SIM and memory card', material: 'EWASTE', shape: 'part', withParent: 'frame', scale: 0.4,
        materialDetail: 'Small plastic card with a chip',
        recovery: { action: 'protect_data', safety: 'safe', note: 'Take out your SIM card and any memory card using the SIM tray tool. Keep them or cut them up.' } },
    ],
  }),
  item({
    id: 'tv', name: 'TV or monitor', category: 'electronics', condition: 'device', model: 'tv', art: 'screen', stream: 'ewaste',
    keywords: ['television', 'monitor', 'screen', 'flat screen', 'display'],
    parts: [
      { id: 'housing', name: 'Housing', material: 'EWASTE', shape: 'screen', evidence: 'confirmed', evidenceNote: 'TVs and monitors are electronic waste. NC bans them from landfills.',
        materialDetail: 'ABS or polycarbonate plastic, steel back frame',
        prep: ['Carry it upright and keep the screen intact.', 'Mecklenburg limits residents to 2 TVs or monitors per visit.'],
        alternatives: ['Donate or sell a working TV'], recovery: keep('Hand it in whole.') },
      { id: 'panel', name: 'Screen panel', material: 'EWASTE', shape: 'screen', withParent: 'housing',
        materialDetail: 'LCD, LED or OLED panel with glass layers. Old tube (CRT) TVs contain leaded glass.',
        recovery: doNot('Never break the screen, especially on old tube TVs.') },
      { id: 'power', name: 'Power and main boards', material: 'EWASTE', shape: 'board', withParent: 'housing', scale: 0.7,
        materialDetail: 'Circuit boards with capacitors, copper and solder', recovery: doNot('Do not open the TV. Power boards can hold a charge after unplugging.') },
      { id: 'stand', name: 'Stand', material: 'METAL', shape: 'part', withParent: 'housing', scale: 0.6,
        materialDetail: 'Steel, aluminum or plastic', recovery: keep('Can stay attached.') },
      { id: 'remote', name: 'Remote control', material: 'EWASTE', shape: 'part', withParent: 'housing', scale: 0.4,
        materialDetail: 'Plastic case, circuit board, AA or AAA batteries',
        recovery: { action: 'remove_for_reuse', safety: 'safe', note: 'Take the batteries out of the remote. Batteries go to the battery drop-off, never in a cart.' } },
    ],
  }),

  // ---------- Appliances ----------
  item({
    id: 'microwave', name: 'Microwave oven', category: 'appliance', condition: 'device', model: 'microwave', art: 'box', stream: 'appliance',
    keywords: ['microwave', 'oven', 'small appliance'],
    parts: [
      { id: 'cabinet', name: 'Cabinet', material: 'STEEL', shape: 'box', evidence: 'confirmed', evidenceNote: 'Microwave cabinets are painted steel.',
        materialDetail: 'Painted steel cabinet with plastic front trim', prep: ['Unplug it and remove the glass turntable for transport.'],
        alternatives: ['Donate a working microwave'], recovery: keep('Hand it in whole.') },
      { id: 'magnetron', name: 'Magnetron and capacitor', material: 'METAL', shape: 'part', withParent: 'cabinet', scale: 0.6,
        materialDetail: 'Copper, steel, magnets, ceramic; high-voltage capacitor',
        recovery: doNot('Never open the cabinet. The high-voltage capacitor can hold a dangerous charge even when unplugged.') },
      { id: 'turntable', name: 'Glass turntable', material: 'GLASS', shape: 'lid', stream: 'appliance', withParent: 'cabinet', scale: 0.8,
        materialDetail: 'Heat-resistant glass', recovery: { action: 'remove_for_reuse', safety: 'safe', note: 'Heat-resistant glass is not the same as bottle glass, so keep it out of the curbside cart. It can go with the microwave.' } },
      { id: 'door', name: 'Door', material: 'METAL', shape: 'screen', withParent: 'cabinet', scale: 0.8,
        materialDetail: 'Steel mesh between glass or plastic panes', recovery: keep('Leave attached.') },
      { id: 'controls', name: 'Control board', material: 'EWASTE', shape: 'board', withParent: 'cabinet', scale: 0.5,
        materialDetail: 'Circuit board', recovery: doNot('Leave it in.') },
    ],
  }),
  item({
    id: 'fridge', name: 'Refrigerator or freezer', category: 'appliance', condition: 'device', model: 'fridge', art: 'box', stream: 'appliance',
    keywords: ['fridge', 'refrigerator', 'freezer', 'white goods'],
    parts: [
      { id: 'cabinet', name: 'Cabinet', material: 'STEEL', shape: 'box', evidence: 'confirmed', evidenceNote: 'Refrigerator cabinets are steel.',
        materialDetail: 'Steel shell, plastic liner, foam insulation',
        prep: ['Empty and clean it.', 'Tape the doors shut or remove them so a child cannot get trapped.'],
        alternatives: ['Donate or sell a working fridge'], recovery: keep('Hand it in whole.') },
      { id: 'compressor', name: 'Compressor and refrigerant', material: 'METAL', shape: 'part', withParent: 'cabinet', scale: 0.6,
        materialDetail: 'Steel and copper; refrigerant gas and oil in sealed lines',
        recovery: doNot('Never cut or puncture the lines. Refrigerant must be recovered by certified technicians.') },
      { id: 'shelves', name: 'Shelves and drawers', material: 'PLASTIC', shape: 'tray', withParent: 'cabinet', scale: 0.8,
        materialDetail: 'Tempered glass and plastic', recovery: keep('Can stay inside.') },
      { id: 'gasket', name: 'Door seals', material: 'PLASTIC', shape: 'part', withParent: 'cabinet', scale: 0.5,
        materialDetail: 'Flexible PVC with magnetic strip', recovery: keep('Leave attached.') },
    ],
  }),

  // ---------- Cosmetics ----------
  item({
    id: 'mascara', name: 'Mascara', category: 'cosmetics', condition: 'container', model: 'tube', art: 'tube', stream: 'other_plastic',
    keywords: ['makeup', 'cosmetic', 'lash', 'eyeliner'],
    parts: [
      { id: 'tube', name: 'Tube', material: 'PP', shape: 'tube', materialDetail: 'Usually PP or PETG plastic, sometimes with a metal or coated sleeve',
        prep: ['Too small and greasy for curbside sorting machines.'], alternatives: ['Brand or store take-back programs for empty makeup'] },
      { id: 'wand', name: 'Wand and brush', material: 'OTHER_PLASTIC', shape: 'part', withParent: 'tube', scale: 0.6, materialDetail: 'PP rod with nylon bristles' },
    ],
  }),
  item({
    id: 'lipstick', name: 'Lipstick', category: 'cosmetics', condition: 'container', model: 'tube', art: 'tube', stream: 'other_plastic',
    keywords: ['makeup', 'lip', 'balm', 'cosmetic'],
    parts: [
      { id: 'case', name: 'Case', material: 'OTHER_PLASTIC', shape: 'tube', materialDetail: 'Mixed plastic, often with an aluminum or zinc sleeve and a small steel spring',
        alternatives: ['Brand or store take-back programs'] },
      { id: 'cap', name: 'Cap', material: 'OTHER_PLASTIC', shape: 'cap', withParent: 'case', scale: 0.6, materialDetail: 'Plastic or metal' },
    ],
  }),
  item({
    id: 'pump-bottle', name: 'Lotion or shampoo pump bottle', category: 'cosmetics', condition: 'container', model: 'bottle', art: 'bottle', stream: 'rigid_plastic',
    keywords: ['shampoo', 'conditioner', 'lotion', 'soap', 'body wash', 'pump', 'hand soap'],
    parts: [
      { id: 'body', name: 'Bottle', material: 'HDPE', resin: 2, shape: 'bottle', materialDetail: 'Usually HDPE 2 or PET 1. Check the number on the base.',
        prep: ['Use it up and rinse it out.'] },
      { id: 'pump', name: 'Pump', material: 'OTHER_PLASTIC', shape: 'cap', scale: 0.6, separation: 'check_local',
        materialDetail: 'Mixed plastics with a small steel spring', prep: ['Unscrew the pump. It has a metal spring, so it goes in the trash.'] },
    ],
  }),
  item({
    id: 'nail-polish', name: 'Nail polish or remover', category: 'cosmetics', condition: 'container', model: 'jar', art: 'jar', stream: 'hazardous',
    keywords: ['nail', 'polish', 'acetone', 'remover', 'varnish'],
    parts: [
      { id: 'bottle', name: 'Glass bottle', material: 'GLASS', shape: 'jar', stream: 'hazardous', materialDetail: 'Glass with flammable solvent residue',
        prep: ['Nail polish and remover are flammable. Take leftovers to household hazardous waste.'] },
      { id: 'cap', name: 'Cap and brush', material: 'OTHER_PLASTIC', shape: 'cap', withParent: 'bottle', scale: 0.5, materialDetail: 'Plastic cap with nylon brush' },
    ],
  }),

  // ---------- Household ----------
  item({
    id: 'detergent-jug', name: 'Laundry detergent jug', category: 'household', condition: 'container', model: 'bottle', art: 'bottle', stream: 'rigid_plastic',
    keywords: ['detergent', 'laundry', 'bleach', 'cleaner', 'jug', 'fabric softener'],
    parts: [
      { id: 'body', name: 'Jug', material: 'HDPE', resin: 2, shape: 'bottle', evidence: 'estimate', materialDetail: 'Usually HDPE 2', prep: ['Empty it and give it a quick rinse.'] },
      { id: 'cap', name: 'Cap', material: 'PP', resin: 5, shape: 'cap', withParent: 'body', scale: 0.5, materialDetail: 'PP 5', prep: ['Leave the cap on.'] },
    ],
  }),

  // ---------- Textiles ----------
  item({
    id: 'clothing', name: 'Clothing', category: 'textile', condition: 'textile', art: 'garment', stream: 'textile',
    keywords: ['clothes', 't-shirt', 'shirt', 'jeans', 'jacket', 'dress', 'sweater', 'towel', 'sheets', 'bedding'],
    parts: [
      { id: 'fabric', name: 'Fabric', material: 'UNKNOWN', shape: 'garment', stream: 'textile', evidence: 'confirmed', evidenceNote: 'Textiles are accepted by fabric type, so any fibre content works.',
        materialDetail: 'Cotton, polyester, wool or blends (see the care label)', prep: ['Bag clean, dry items.'], alternatives: ['Donate wearable items', 'Repair or alter'] },
    ],
  }),
  item({
    id: 'shoes', name: 'Shoes', category: 'textile', condition: 'textile', art: 'garment', stream: 'textile',
    keywords: ['shoes', 'sneakers', 'boots', 'trainers', 'sandals'],
    parts: [
      { id: 'pair', name: 'Pair of shoes', material: 'UNKNOWN', shape: 'garment', stream: 'textile', evidence: 'confirmed', evidenceNote: 'Shoes are accepted in textile bins.',
        materialDetail: 'Leather, fabric, rubber, foam and glue', prep: ['Tie the pair together.'], alternatives: ['Donate wearable shoes', 'Resole or repair'] },
    ],
  }),

  // ---------- Construction ----------
  item({
    id: 'lumber', name: 'Lumber or wood scraps', category: 'construction', condition: 'material', model: 'plank', art: 'plank', stream: 'wood',
    keywords: ['wood', 'lumber', '2x4', 'plywood', 'pallet', 'board', 'timber', 'furniture'],
    parts: [
      { id: 'wood', name: 'Wood', material: 'UNKNOWN', shape: 'plank', stream: 'wood', materialDetail: 'Untreated lumber, plywood, OSB or particle board. Pressure-treated wood is greenish and stamped.',
        prep: ['Keep treated and untreated wood separate: treated wood is not recycled.', 'Nails can stay in.'], alternatives: ['Building-materials reuse stores take usable pieces'] },
    ],
  }),
  item({
    id: 'drywall', name: 'Drywall', category: 'construction', condition: 'material', model: 'plank', art: 'plank', stream: 'construction',
    keywords: ['drywall', 'sheetrock', 'gypsum', 'plasterboard', 'wallboard'],
    parts: [
      { id: 'board', name: 'Gypsum board', material: 'UNKNOWN', shape: 'plank', stream: 'construction', materialDetail: 'Gypsum core with paper facing',
        prep: ['Clean, unpainted drywall can be recycled. Painted pieces go as construction debris.', 'Keep it dry.'] },
    ],
  }),
  item({
    id: 'brick-concrete', name: 'Bricks, concrete or tile', category: 'construction', condition: 'material', model: 'box', art: 'box', stream: 'construction',
    keywords: ['brick', 'concrete', 'tile', 'block', 'cinder block', 'rubble', 'stone', 'ceramic'],
    parts: [
      { id: 'rubble', name: 'Masonry', material: 'UNKNOWN', shape: 'box', stream: 'construction', materialDetail: 'Fired clay, cement, sand and gravel, or ceramic',
        prep: ['Small loads only at full-service centers. Large loads go to Foxhole Landfill.'], alternatives: ['Offer intact bricks and pavers for reuse'] },
    ],
  }),
  item({
    id: 'carpet', name: 'Carpet and padding', category: 'construction', condition: 'material', art: 'garment', stream: 'construction',
    keywords: ['carpet', 'rug', 'padding', 'underlay', 'flooring'],
    parts: [
      { id: 'carpet', name: 'Carpet', material: 'UNKNOWN', shape: 'garment', stream: 'construction', materialDetail: 'Nylon or polyester fibres on a polypropylene backing; foam padding',
        prep: ['Roll and tie it.'] },
    ],
  }),
  item({
    id: 'paint-can', name: 'Paint can', category: 'construction', condition: 'container', model: 'paint_can', art: 'can', stream: 'hazardous',
    keywords: ['paint', 'latex', 'oil paint', 'stain', 'primer', 'varnish'],
    parts: [
      { id: 'can', name: 'Can', material: 'STEEL', shape: 'can', stream: 'hazardous', materialDetail: 'Steel can, sometimes plastic',
        prep: ['Keep the lid on and the label readable.', 'Mecklenburg takes latex and oil-based paint from residents, up to 100 lbs.'],
        alternatives: ['Give usable paint away or use it up'] },
      { id: 'lid', name: 'Lid', material: 'STEEL', shape: 'lid', withParent: 'can', scale: 0.5, materialDetail: 'Steel' },
    ],
  }),
];

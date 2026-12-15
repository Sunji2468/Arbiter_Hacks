import type { Component, Evidence, MaterialId, Product, ShapeKind, Stream } from '../types';
import { MATERIALS } from '../data/materials';
import { getProduct } from '../data/products';
import { normaliseBrands, offProductUrl, tagLabel, type Db, type OffPackaging, type OffRawProduct } from './off';

type Role = 'container' | 'closure' | 'label' | 'part';

/** Maps an Open Food Facts material tag or free text to a ReLoop material. Never guesses beyond the words given. */
export function materialFromOff(tag?: string): MaterialId | null {
  if (!tag) return null;
  const t = tag.toLowerCase().replace(/^[a-z]{2}:/, '');
  const has = (re: RegExp) => re.test(t);
  if (has(/(^|[^a-z])pet([^a-z]|$)|terephthalate/)) return 'PET';
  if (has(/hdpe|high-density/)) return 'HDPE';
  if (has(/ldpe|low-density/)) return 'LDPE';
  if (has(/(^|[^a-z])pvc([^a-z]|$)|vinyl/)) return 'PVC';
  if (has(/(^|[^a-z])pp([^a-z]|$)|polypropylene/)) return 'PP';
  if (has(/(^|[^a-z])ps([^a-z]|$)|polystyrene/)) return 'PS';
  if (has(/tetra|multilayer|composite|laminated/)) return 'COMPOSITE';
  if (has(/glass/)) return 'GLASS';
  if (has(/alumin/)) return 'ALUMINUM';
  if (has(/steel|tinplate/)) return 'STEEL';
  if (has(/metal/)) return 'METAL';
  if (has(/paper|cardboard|carton|paperboard/)) return 'PAPER';
  if (has(/film/)) return 'FILM';
  if (has(/plastic/)) return 'PLASTIC';
  return null;
}

const SHAPES: { re: RegExp; role: Role; kind: ShapeKind }[] = [
  { re: /bottle-cap|(^|[^a-z])cap([^a-z]|$)|stopper|cork/, role: 'closure', kind: 'cap' },
  { re: /lid|seal/, role: 'closure', kind: 'lid' },
  { re: /label|sleeve/, role: 'label', kind: 'sleeve' },
  { re: /(^|[^a-z])(drink-)?can([^a-z]|$)|tin/, role: 'container', kind: 'can' },
  { re: /bottle/, role: 'container', kind: 'bottle' },
  { re: /jar/, role: 'container', kind: 'jar' },
  { re: /cup/, role: 'container', kind: 'cup' },
  { re: /tray|tub|pot|clamshell/, role: 'container', kind: 'tray' },
  { re: /box|carton|brick|case/, role: 'container', kind: 'box' },
  { re: /bag|pouch|wrapper|film|sachet/, role: 'container', kind: 'film' },
];

/** Shape from the shape tag, else from wording in the material text (e.g. "Aluminium can"). */
export function shapeFromOff(p: OffPackaging): { role: Role; kind: ShapeKind; label: string } {
  const text = `${tagLabel(p.shape)} ${tagLabel(p.material)}`.toLowerCase();
  const m = SHAPES.find((s) => s.re.test(text));
  const label = tagLabel(p.shape);
  return m ? { role: m.role, kind: m.kind, label } : { role: 'part', kind: 'part', label };
}

const PLASTICS: MaterialId[] = ['PET', 'HDPE', 'LDPE', 'PP', 'PS', 'PVC', 'OTHER_PLASTIC', 'PLASTIC', 'FILM'];

/** Collection stream from material and shape only. Brand never enters into it. */
export function streamFor(material: MaterialId, kind: ShapeKind): Stream | undefined {
  if (material === 'UNKNOWN') return undefined;
  if (material === 'METAL' || material === 'ALUMINUM' || material === 'STEEL') return 'metal';
  if (material === 'GLASS') return 'glass';
  if (material === 'COMPOSITE') return 'composite';
  if (material === 'PAPER') return kind === 'cup' ? 'composite' : 'paper';
  if (PLASTICS.includes(material)) {
    if (material === 'FILM' || kind === 'film') return 'plastic_film';
    if (material === 'PS' || material === 'PVC' || material === 'OTHER_PLASTIC') return 'other_plastic';
    return 'rigid_plastic';
  }
  return MATERIALS[material].stream;
}

const TEMPLATE_FOR: Partial<Record<ShapeKind, string>> = {
  can: 'aluminum-can', bottle: 'pet-bottle', jar: 'glass-jar', box: 'cardboard-box', cup: 'paper-cup', tray: 'takeout-container', film: 'shopping-bag',
};
const NAME_HINTS: [RegExp, ShapeKind][] = [
  [/\bcans?\b|\btin\b/i, 'can'], [/\bbottles?\b/i, 'bottle'], [/\bjar\b/i, 'jar'], [/\bcups?\b/i, 'cup'], [/\bbox\b/i, 'box'],
];
/** Roles of template parts, by component id. */
const TEMPLATE_ROLE: Record<string, Role> = { body: 'container', jar: 'container', cup: 'container', box: 'container', clamshell: 'container', bag: 'container', cap: 'closure', lid: 'closure', tab: 'closure', sleeve: 'label', sticker: 'label', tape: 'label' };

/**
 * Whole-product templates chosen from the database's category tags or the product name.
 * Devices use the catalog teardown; cosmetics use the typical container for that product type.
 */
const PRODUCT_TEMPLATES: [RegExp, string][] = [
  [/laptop|notebook|macbook|chromebook|ultrabook/, 'laptop'],
  [/smartphone|mobile-phone|mobile phone|iphone|cell-phone/, 'smartphone'],
  [/television|\btvs?\b|monitor|computer-monitor/, 'tv'],
  [/microwave/, 'microwave'],
  [/refrigerator|fridge|freezer/, 'fridge'],
  [/mascara/, 'mascara'],
  [/lipstick|lip-balm|lip balm|lip-gloss/, 'lipstick'],
  [/nail-polish|nail polish|nail-varnish|polish-remover/, 'nail-polish'],
  [/shampoo|conditioner|shower-gel|body-wash|liquid-soap|hand-soap|lotion|body-milk/, 'pump-bottle'],
  [/laundry|detergent/, 'detergent-jug'],
  [/clothing|t-shirt|shirts|trousers|jeans|dresses/, 'clothing'],
  [/shoes|sneakers|boots|footwear/, 'shoes'],
  [/paints?\b|wall-paint/, 'paint-can'],
];
const DEVICE_TEMPLATES = new Set(['laptop', 'smartphone', 'tv', 'microwave', 'fridge', 'clothing', 'shoes']);

export function productTemplate(name: string, categories: string[] = []): string | undefined {
  const hay = `${categories.join(' ')} ${name}`.toLowerCase();
  return PRODUCT_TEMPLATES.find(([re]) => re.test(hay))?.[1];
}

const EXTRA_SLOTS = [{ x: 200, y: 22 }, { x: 200, y: 230 }, { x: 16, y: 22 }, { x: 16, y: 236 }, { x: 110, y: 250 }];

interface Part { role: Role; kind: ShapeKind; label: string; material: MaterialId; raw: string; evidence: Evidence }

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Turns an Open Food Facts record into a ReLoop product with an exploded-view layout.
 * Reported parts reuse the generic catalog illustration for their packaging type.
 * Parts of that template that were not reported are included as estimates, unless contributors
 * marked the packaging list complete.
 */
export function buildProduct(p: OffRawProduct, now = new Date(), db: Db = 'food'): Product {
  const whole = productTemplate(p.product_name ?? '', p.categories_tags);
  if (whole && DEVICE_TEMPLATES.has(whole)) return buildFromWholeTemplate(p, whole, now, db);
  const producer = (p.data_sources_tags ?? []).some((t) => t.startsWith('producer'));
  const reportedEvidence: Evidence = producer ? 'manufacturer' : 'database';
  const brands = normaliseBrands(p.brands);
  const name = (p.product_name ?? '').trim() || 'Unnamed product';
  const complete = p.packagings_complete === 1;

  const parts: Part[] = (p.packagings ?? []).map((x) => {
    const s = shapeFromOff(x);
    const m = materialFromOff(x.material);
    return { ...s, material: m ?? 'UNKNOWN', raw: tagLabel(x.material), evidence: m ? reportedEvidence : 'unknown' };
  });

  const body = parts.find((x) => x.role === 'container');
  const hintKind = body?.kind ?? NAME_HINTS.find(([re]) => re.test(`${name} ${p.quantity ?? ''}`))?.[1];
  const template = (whole && !body ? getProduct(whole) : undefined) ?? (hintKind && TEMPLATE_FOR[hintKind] ? getProduct(TEMPLATE_FOR[hintKind]!) : undefined);

  const note = (pt: Part) =>
    pt.evidence === 'unknown'
      ? `Listed as "${pt.raw || 'no material'}" in Open Food Facts, which does not identify a material.`
      : pt.evidence === 'manufacturer'
        ? `Supplied by the brand through the Open Food Facts producer platform (${pt.raw}).`
        : `Reported by Open Food Facts contributors as "${pt.raw}". Not checked by the brand.`;

  const fromPart = (pt: Part, base: Partial<Component> & Pick<Component, 'id' | 'name' | 'assembled' | 'exploded' | 'size'>): Component => ({
    shape: pt.kind === 'part' && base.shape ? base.shape : pt.kind,
    separation: 'check_local',
    prep: ['Follow your local rule for this material.'],
    ...base,
    material: pt.material,
    resin: MATERIALS[pt.material].resin,
    stream: streamFor(pt.material, base.shape ?? pt.kind),
    evidence: pt.evidence,
    evidenceNote: note(pt),
  });

  const components: Component[] = [];
  const used = new Set<Part>();

  if (template) {
    for (const tc of template.components) {
      const role = TEMPLATE_ROLE[tc.id] ?? 'part';
      const match = parts.find((pt) => !used.has(pt) && pt.role === role);
      if (match) {
        used.add(match);
        components.push(fromPart(match, { ...tc, shape: tc.shape }));
      } else if (!complete || parts.length === 0) {
        components.push({
          ...tc,
          evidence: 'estimate',
          evidenceNote: 'Typical for this type of packaging. Not reported for this product, so check the label.',
        });
      }
    }
  }

  const bodyId = components.find((c) => !c.withParent)?.id;
  let slot = 0;
  for (const pt of parts) {
    if (used.has(pt)) continue;
    if (!bodyId && components.length === 0) {
      components.push(fromPart(pt, {
        id: 'c0', name: pt.label ? cap(pt.label) : 'Packaging',
        assembled: { x: 80, y: 70 }, exploded: { x: 70, y: 80 }, size: { w: 130, h: 150 },
      }));
      continue;
    }
    const at = EXTRA_SLOTS[slot++ % EXTRA_SLOTS.length];
    components.push(fromPart(pt, {
      id: `c${components.length}`,
      name: pt.label ? cap(pt.label) : `Other part${pt.raw ? ` (${MATERIALS[pt.material].label})` : ''}`,
      withParent: pt.role !== 'container' ? (bodyId ?? components[0]?.id) : undefined,
      assembled: { x: 110, y: 120 }, exploded: at, size: { w: 60, h: 40 },
    }));
  }

  if (components.length === 0) {
    components.push({
      id: 'pkg', name: 'Packaging', material: 'UNKNOWN', shape: 'part', evidence: 'unknown',
      evidenceNote: 'Open Food Facts has no packaging information for this product.',
      separation: 'check_local', prep: ['Check the packaging for a material name or recycling symbol.'],
      assembled: { x: 90, y: 90 }, exploded: { x: 90, y: 90 }, size: { w: 120, h: 120 },
    });
  }

  const main = components.find((c) => !c.withParent) ?? components[0];
  const basketStream = (main.material === 'UNKNOWN' ? undefined : main.stream ?? MATERIALS[main.material].stream) ?? 'other_plastic';

  return {
    id: `off-${p.code}`,
    name,
    barcode: p.code,
    origin: 'off',
    basketStream,
    art: main.shape,
    components,
    category: template?.category ?? (db === 'beauty' ? 'cosmetics' : db === 'food' ? 'packaging' : 'household'),
    condition: template?.condition ?? (db === 'beauty' ? 'container' : undefined),
    model: template?.model ?? MODEL_FOR[main.shape],
    source: SOURCE_LABEL[db],
    sourceUrl: offProductUrl(p.code, db),
    off: {
      database: db,
      barcode: p.code,
      brand: brands.join(', ') || undefined,
      quantity: p.quantity?.trim() || undefined,
      imageUrl: p.image_front_url ?? p.image_front_small_url,
      productUrl: offProductUrl(p.code, db),
      dataSource: producer ? 'manufacturer' : 'community',
      packagingComplete: complete,
      templateOnly: parts.length === 0,
      fetchedAt: now.toISOString().slice(0, 10),
    },
  };
}

const SOURCE_LABEL: Record<Db, string> = { food: 'Open Food Facts', beauty: 'Open Beauty Facts', products: 'Open Products Facts' };
const MODEL_FOR: Partial<Record<ShapeKind, Product['model']>> = { can: 'can', bottle: 'bottle', jar: 'jar', cup: 'cup', box: 'box', tray: 'tray' };

/**
 * Devices and textiles: the database tells us what the product is (its category), so the main part is
 * database-reported. Internal parts come from the catalog teardown and stay estimates.
 */
function buildFromWholeTemplate(p: OffRawProduct, templateId: string, now: Date, db: Db): Product {
  const t = getProduct(templateId)!;
  const producer = (p.data_sources_tags ?? []).some((x) => x.startsWith('producer'));
  const category = tagLabel((p.categories_tags ?? []).slice(-1)[0]) || t.name.toLowerCase();
  const components = t.components.map((c, i) =>
    i === 0
      ? { ...c, evidence: producer ? 'manufacturer' as const : 'database' as const, evidenceNote: `${SOURCE_LABEL[db]} lists this product as "${category}". ${c.materialDetail ? `Typical build: ${c.materialDetail}.` : ''}`.trim() }
      : { ...c, evidence: 'estimate' as const, evidenceNote: `Typical for a ${t.name.toLowerCase()}. Not reported for this model.` });
  return {
    id: `off-${p.code}`,
    name: (p.product_name ?? '').trim() || t.name,
    barcode: p.code,
    origin: 'off',
    basketStream: t.basketStream,
    art: t.art,
    components,
    category: t.category,
    condition: t.condition,
    model: t.model,
    source: SOURCE_LABEL[db],
    sourceUrl: offProductUrl(p.code, db),
    off: {
      database: db,
      barcode: p.code,
      brand: normaliseBrands(p.brands).join(', ') || undefined,
      quantity: p.quantity?.trim() || undefined,
      imageUrl: p.image_front_url ?? p.image_front_small_url,
      productUrl: offProductUrl(p.code, db),
      dataSource: producer ? 'manufacturer' : 'community',
      packagingComplete: false,
      templateOnly: false,
      fetchedAt: now.toISOString().slice(0, 10),
    },
  };
}

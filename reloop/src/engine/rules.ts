import type { Component, Product, Stream } from '../types';
import type { Region, DispositionKind } from '../data/regions/types';
import { MATERIALS, STREAM_LABELS, componentStream } from '../data/materials';

export type { DispositionKind };

export interface Disposition {
  kind: DispositionKind | 'unknown';
  stream: Stream;
  headline: string;
  reason: string;
  status: 'verified' | 'demo' | 'unavailable';
  jurisdiction?: string;
  sourceUrl?: string;
  verifiedAt?: string;
  /** Set when the answer is conditional on the user confirming the material on the label. */
  ifConfirmed?: { material: string; headline: string };
}

/**
 * Deterministic rules engine. AI may identify a product, but it never decides acceptance.
 * Without a supported region the answer is "unknown" plus general safety guidance; it never guesses.
 */
export function decide(stream: Stream, region: Region | null): Disposition {
  if (!region) {
    return {
      kind: 'unknown', stream, status: 'unavailable',
      headline: 'Check your local program',
      reason: GENERAL[stream] ?? `We do not have verified rules for your area. Check how your local program handles ${STREAM_LABELS[stream].toLowerCase()}.`,
    };
  }
  const r = region.rules[stream];
  return {
    kind: r.kind, stream, headline: r.headline, reason: r.note,
    status: region.dataset === 'official' ? 'verified' : 'demo',
    jurisdiction: region.jurisdiction,
    sourceUrl: region.dataset === 'official' ? r.sourceUrl : undefined,
    verifiedAt: region.dataset === 'official' ? region.verifiedAt : undefined,
  };
}

/** Safety-critical guidance that holds almost everywhere. */
const GENERAL: Partial<Record<Stream, string>> = {
  battery: 'Do not put batteries in trash or recycling carts; they can start fires. Find a battery or hazardous-waste drop-off.',
  ewaste: 'Electronics usually need a dedicated e-waste drop-off. Many states ban them from landfills.',
  hazardous: 'Take household hazardous waste to a designated collection site.',
  plastic_film: 'Most curbside programs do not accept bags and film. Look for a store or facility drop-off.',
};

/** The part that determines where the product as a whole goes. */
export const mainComponent = (p: Product): Component => p.components.find((c) => !c.withParent) ?? p.components[0];

/**
 * Disposition for one component. Brand identity is never used. For looked-up products, a material
 * that is only estimated or unknown never produces a firm answer: the user must confirm the label first.
 */
export function componentDisposition(p: Product, c: Component, region: Region | null): Disposition {
  const stream = componentStream(c);
  if (!stream) {
    return {
      kind: 'unknown', stream: 'other_plastic', status: region ? (region.dataset === 'official' ? 'verified' : 'demo') : 'unavailable',
      headline: 'Material unknown',
      reason: 'No material is reported for this part. Look for a material name or recycling symbol on the packaging, or choose the matching common item instead.',
    };
  }
  const d = decide(stream, region);
  if (p.origin === 'off' && c.evidence === 'estimate' && d.kind !== 'unknown') {
    const material = MATERIALS[c.material].name.toLowerCase();
    return {
      ...d,
      kind: 'unknown',
      headline: 'Check the label first',
      reason: `This product's packaging is not reported, so we can't confirm the material. If the label says ${material}: ${d.headline.toLowerCase()}. ${d.reason}`,
      ifConfirmed: { material, headline: d.headline },
    };
  }
  return d;
}

export const decideProduct = (p: Product, region: Region | null) => componentDisposition(p, mainComponent(p), region);

export interface BasketSplit<T> { curbside: T[]; dropoff: T[]; trash: T[]; unknown: T[] }

export function splitBasket<T extends { product: Product }>(lines: T[], region: Region | null): BasketSplit<T & { disposition: Disposition }> {
  const out: BasketSplit<T & { disposition: Disposition }> = { curbside: [], dropoff: [], trash: [], unknown: [] };
  for (const l of lines) {
    const disposition = decideProduct(l.product, region);
    out[disposition.kind].push({ ...l, disposition });
  }
  return out;
}

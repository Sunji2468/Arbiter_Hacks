import type { Product, Stream } from '../types';
import type { Region } from '../data/regions/types';
import { MATERIALS } from '../data/materials';
import { componentDisposition, decideProduct, type Disposition } from './rules';

export interface GuideStep {
  icon: 'water-outline' | 'ellipse-outline' | 'location-outline' | 'shield-checkmark-outline' | 'hand-left-outline' | 'flame-outline';
  title: string;
  body: string;
}

const HOLDS_LIQUID: Stream[] = ['rigid_plastic', 'metal', 'glass', 'composite', 'other_plastic'];

export function guideSteps(product: Product, region: Region | null): GuideStep[] {
  const steps: GuideStep[] = [];
  const main = product.components.find((c) => !c.withParent) ?? product.components[0];
  const liquid = HOLDS_LIQUID.includes(product.basketStream);
  steps.push({
    icon: product.basketStream === 'battery' ? 'flame-outline' : liquid ? 'water-outline' : 'hand-left-outline',
    title: product.basketStream === 'battery' ? 'Keep it out of carts' : liquid ? 'Empty it' : 'Prepare it',
    body: main.prep[0] ?? 'Remove any contents.',
  });
  for (const c of product.components) {
    if (c.separation === 'not_required') continue;
    steps.push({
      icon: c.separation === 'do_not_separate' ? 'shield-checkmark-outline' : 'ellipse-outline',
      title: c.separation === 'do_not_separate' ? `Leave the ${c.name.toLowerCase()} in place` : `Check the ${c.name.toLowerCase()}`,
      body: c.prep[0],
    });
  }
  const d = decideProduct(product, region);
  steps.push({
    icon: 'location-outline',
    title: region ? `Follow ${region.jurisdiction} rules` : 'Check local rules',
    body: d.reason,
  });
  return steps.map((s, i) => ({ ...s, title: `${i + 1}. ${s.title}` }));
}

export interface ComponentRoute { id: string; name: string; label: string; disposition?: Disposition; travelsWith?: string }

/** Which collection route handles each component. */
export function componentRoutes(product: Product, region: Region | null): ComponentRoute[] {
  return product.components.map((c) => {
    const label = MATERIALS[c.material].label;
    if (c.withParent) {
      const parent = product.components.find((p) => p.id === c.withParent);
      return { id: c.id, name: c.name, label, travelsWith: parent?.name };
    }
    return { id: c.id, name: c.name, label, disposition: componentDisposition(product, c, region) };
  });
}

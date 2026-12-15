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
  if (product.components.some((c) => c.recovery)) {
    const data = product.components.filter((c) => c.recovery?.action === 'protect_data');
    const reuse = product.components.filter((c) => c.recovery?.action === 'remove_for_reuse');
    const never = product.components.filter((c) => c.recovery?.safety === 'do_not');
    if (data.length) steps.push({ icon: 'shield-checkmark-outline', title: 'Protect your data', body: data.map((c) => c.recovery!.note).join(' ') });
    if (reuse.length) steps.push({ icon: 'hand-left-outline', title: `Optional: keep the ${reuse.map((c) => c.name.toLowerCase()).join(' and ')}`, body: reuse.map((c) => c.recovery!.note).join(' ') });
    if (never.length) steps.push({ icon: 'flame-outline', title: `Do not remove the ${never.map((c) => c.name.toLowerCase()).join(', ')}`, body: never[0].recovery!.note });
  }
  for (const c of product.components) {
    if (c.separation === 'not_required' || c.recovery || !c.prep[0]) continue;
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

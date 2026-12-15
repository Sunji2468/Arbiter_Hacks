import type { ConditionKind, Product } from '../types';
import type { Region } from '../data/regions/types';
import { decide } from './rules';

export type Condition = 'works' | 'broken' | 'empty' | 'has_product' | 'wearable' | 'worn' | 'reusable' | 'damaged';

export const CONDITION_QUESTION: Record<ConditionKind, { question: string; options: { id: Condition; label: string; icon: string }[] }> = {
  device: { question: 'Does it still work?', options: [{ id: 'works', label: 'It works', icon: 'checkmark-circle-outline' }, { id: 'broken', label: "It's broken", icon: 'construct-outline' }] },
  container: { question: 'Is it empty?', options: [{ id: 'empty', label: 'Empty', icon: 'water-outline' }, { id: 'has_product', label: 'Still has product', icon: 'flask-outline' }] },
  textile: { question: 'Can someone still wear or use it?', options: [{ id: 'wearable', label: 'Still good', icon: 'shirt-outline' }, { id: 'worn', label: 'Worn out or torn', icon: 'cut-outline' }] },
  material: { question: 'Are there usable pieces?', options: [{ id: 'reusable', label: 'Usable pieces', icon: 'hammer-outline' }, { id: 'damaged', label: 'Scraps or damaged', icon: 'trash-bin-outline' }] },
};

export interface FirstStep {
  title: string;
  body: string;
  /** True when recycling or disposal is the right next step. False when reuse, repair or emptying comes first. */
  disposeNow: boolean;
  sourceUrl?: string;
}

/**
 * Reuse, repair and emptying come before recycling. Local acceptance still comes from the rules engine.
 * General advice is labelled as such: we do not name local charities or repair shops we have not verified.
 */
export function firstStep(p: Product, c: Condition, region: Region | null): FirstStep {
  switch (c) {
    case 'works':
      return {
        title: 'Reuse it first',
        body: p.category === 'electronics'
          ? 'Sell it, trade it in, give it to someone or donate it. Erase your data and take out SIM and memory cards first.'
          : 'Sell it, give it to someone or donate it. Working appliances are often wanted.',
        disposeNow: false,
      };
    case 'broken':
      return {
        title: 'Check if it can be repaired',
        body: p.category === 'electronics'
          ? "Batteries, screens, chargers and keyboards are often replaceable. Try the manufacturer's repair service or a local repair shop. If repair is not worth it, recycle it as below."
          : 'A repair shop or the manufacturer may fix it for less than a new one. If not, recycle it as below.',
        disposeNow: false,
      };
    case 'has_product': {
      const hazardous = p.basketStream === 'hazardous';
      const d = hazardous ? decide('hazardous', region) : null;
      return {
        title: hazardous ? 'Leftovers are hazardous waste' : 'Use it up or pass it on',
        body: hazardous
          ? `Do not pour it out or put it in the trash. ${d?.reason ?? 'Take it to a household hazardous waste drop-off.'}`
          : 'Finish it, or give unopened products to someone who will use them. Do not rinse leftovers down the drain. Recycle the container once it is empty.',
        disposeNow: hazardous,
        sourceUrl: d?.sourceUrl,
      };
    }
    case 'wearable':
      return {
        title: 'Donate it',
        body: 'Give it to a thrift store, a clothing drive or someone you know. Mecklenburg County textile bins also pass on wearable clothing.',
        disposeNow: false,
        sourceUrl: region?.dataset === 'official' ? region.rules.textile.sourceUrl : undefined,
      };
    case 'reusable':
      return {
        title: 'Offer usable pieces for reuse',
        body: 'Building-material reuse stores, neighbours and online marketplaces often take usable lumber, bricks, tile and unopened materials.',
        disposeNow: false,
      };
    default:
      return { title: 'Recycle or dispose of it', body: 'Follow the steps below.', disposeNow: true };
  }
}

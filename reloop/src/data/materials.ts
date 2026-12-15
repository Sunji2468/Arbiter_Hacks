import type { MaterialId, Stream } from '../types';

export interface MaterialInfo {
  id: MaterialId;
  name: string;
  /** Short label, e.g. "PET 1". */
  label: string;
  resin?: number;
  stream: Stream;
  color: string;
  examples: string;
}

export const MATERIALS: Record<MaterialId, MaterialInfo> = {
  PET: { id: 'PET', name: 'Polyethylene terephthalate', label: 'PET 1', resin: 1, stream: 'rigid_plastic', color: '#CFE7EE', examples: 'Beverage bottles' },
  HDPE: { id: 'HDPE', name: 'High-density polyethylene', label: 'HDPE 2', resin: 2, stream: 'rigid_plastic', color: '#E9E4D2', examples: 'Detergent and milk containers' },
  PVC: { id: 'PVC', name: 'Polyvinyl chloride', label: 'PVC 3', resin: 3, stream: 'other_plastic', color: '#D8D2E8', examples: 'Pipes, certain packaging' },
  LDPE: { id: 'LDPE', name: 'Low-density polyethylene', label: 'LDPE 4', resin: 4, stream: 'plastic_film', color: '#E6EEF2', examples: 'Bags and flexible films' },
  PP: { id: 'PP', name: 'Polypropylene', label: 'PP 5', resin: 5, stream: 'rigid_plastic', color: '#F2E3C6', examples: 'Caps and food containers' },
  PS: { id: 'PS', name: 'Polystyrene', label: 'PS 6', resin: 6, stream: 'other_plastic', color: '#EADBD6', examples: 'Foam and some disposable cups' },
  OTHER_PLASTIC: { id: 'OTHER_PLASTIC', name: 'Other plastic', label: 'Plastic 7', resin: 7, stream: 'other_plastic', color: '#DDD6CF', examples: 'Mixed and other plastics' },
  PAPER: { id: 'PAPER', name: 'Paper and cardboard', label: 'Paper', stream: 'paper', color: '#D9BE94', examples: 'Boxes and packaging' },
  GLASS: { id: 'GLASS', name: 'Glass', label: 'Glass', stream: 'glass', color: '#BFE0D4', examples: 'Bottles and jars' },
  ALUMINUM: { id: 'ALUMINUM', name: 'Aluminum', label: 'Aluminum', stream: 'metal', color: '#C9CFD2', examples: 'Cans and foil' },
  STEEL: { id: 'STEEL', name: 'Steel', label: 'Steel', stream: 'metal', color: '#AEB7BB', examples: 'Cans and lids' },
  COMPOSITE: { id: 'COMPOSITE', name: 'Composite (multilayer)', label: 'Composite', stream: 'composite', color: '#CBB79A', examples: 'Coated cups, multilayer packaging' },
  ORGANIC: { id: 'ORGANIC', name: 'Organic waste', label: 'Organic', stream: 'organic', color: '#B7D68A', examples: 'Food scraps, yard waste' },
  EWASTE: { id: 'EWASTE', name: 'Electronic waste', label: 'E-waste', stream: 'ewaste', color: '#9DB0A6', examples: 'Laptops, phones, cables' },
  BATTERY: { id: 'BATTERY', name: 'Batteries', label: 'Battery', stream: 'battery', color: '#E7C97B', examples: 'Alkaline, lithium, rechargeable' },
  PLASTIC: { id: 'PLASTIC', name: 'Plastic (type not reported)', label: 'Plastic', stream: 'rigid_plastic', color: '#DDE7EA', examples: 'Plastic of unreported resin' },
  METAL: { id: 'METAL', name: 'Metal (type not reported)', label: 'Metal', stream: 'metal', color: '#C3CACD', examples: 'Aluminum or steel' },
  UNKNOWN: { id: 'UNKNOWN', name: 'Unknown material', label: 'Unknown', stream: 'other_plastic', color: '#E6E2DA', examples: 'Not reported' },
  FILM: { id: 'FILM', name: 'Plastic film', label: 'Film', stream: 'plastic_film', color: '#E2EDF0', examples: 'Wraps, labels, shopping bags' },
};

export const STREAM_LABELS: Record<Stream, string> = {
  rigid_plastic: 'Rigid plastic',
  other_plastic: 'Other plastic',
  foam: 'Foam (polystyrene)',
  plastic_film: 'Plastic film',
  paper: 'Paper & cardboard',
  glass: 'Glass',
  metal: 'Metal',
  composite: 'Composite packaging',
  organic: 'Food scraps',
  ewaste: 'E-waste',
  battery: 'Batteries',
  textile: 'Textiles',
  hazardous: 'Household hazardous',
  appliance: 'Appliances',
  scrap_metal: 'Scrap metal',
  construction: 'Construction debris',
  wood: 'Clean wood',
};

export const RESIN_NOTE =
  'A resin code identifies a material category. It does not mean your local recycling service accepts the item.';

/** Stream a component is disposed in: explicit override, else the material default. */
export const componentStream = (c: { material: MaterialId; stream?: Stream }): Stream | null =>
  c.material === 'UNKNOWN' ? null : c.stream ?? MATERIALS[c.material].stream;

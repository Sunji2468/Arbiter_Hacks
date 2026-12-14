/**
 * How we know a component's material:
 * - manufacturer: supplied by the brand through the Open Food Facts producer platform
 * - database: reported by Open Food Facts contributors (not checked by the brand)
 * - confirmed: true for every product of this generic type (ReLoop catalog)
 * - estimate: typical for this packaging type, not reported for this product
 * - unknown: no usable material information
 */
export type Evidence = 'manufacturer' | 'database' | 'confirmed' | 'estimate' | 'unknown';

export type MaterialId =
  | 'PET' | 'HDPE' | 'PVC' | 'LDPE' | 'PP' | 'PS' | 'OTHER_PLASTIC'
  | 'PAPER' | 'GLASS' | 'ALUMINUM' | 'STEEL' | 'COMPOSITE'
  | 'ORGANIC' | 'EWASTE' | 'BATTERY' | 'FILM'
  /** Generic categories when the database does not report the exact type. */
  | 'PLASTIC' | 'METAL' | 'UNKNOWN';

/** Collection streams. Facilities and curbside programs accept streams, not products. */
export type Stream =
  | 'rigid_plastic' | 'other_plastic' | 'foam' | 'plastic_film' | 'paper' | 'glass' | 'metal'
  | 'composite' | 'organic' | 'ewaste' | 'battery' | 'textile' | 'hazardous';

export type ShapeKind =
  | 'cap' | 'bottle' | 'sleeve' | 'can' | 'lid' | 'cup' | 'box' | 'laptop' | 'battery' | 'film' | 'jar' | 'scraps' | 'tray' | 'part';

export interface Component {
  id: string;
  name: string;
  material: MaterialId;
  /** Overrides the material's default stream (e.g. a PS coffee-cup lid is not a rigid container). */
  stream?: Stream;
  resin?: number;
  evidence: Evidence;
  /** Short statement of why we believe this. */
  evidenceNote: string;
  separation: 'not_required' | 'check_local' | 'do_not_separate';
  /** Travels with this component id when disposed. */
  withParent?: string;
  prep: string[];
  alternatives?: string[];
  shape: ShapeKind;
  /** Position in the 300x300 exploded-view canvas. */
  assembled: { x: number; y: number };
  exploded: { x: number; y: number };
  size: { w: number; h: number };
}

/** Details for products looked up in Open Food Facts. */
export interface OffMeta {
  barcode: string;
  brand?: string;
  quantity?: string;
  imageUrl?: string;
  productUrl: string;
  /** Who supplied the packaging data. */
  dataSource: 'manufacturer' | 'community';
  /** Contributors marked the packaging list complete. */
  packagingComplete: boolean;
  /** No packaging data at all: every part is an estimate from a generic template. */
  templateOnly: boolean;
  fetchedAt: string;
}

export interface Product {
  id: string;
  name: string;
  barcode?: string;
  origin?: 'catalog' | 'off';
  off?: OffMeta;
  basketStream: Stream;
  components: Component[];
  source: string;
  sourceUrl?: string;
  art: ShapeKind;
}

export interface LatLng { lat: number; lng: number }

export interface Hours {
  /** 0 = Sunday */
  days: number[];
  /** minutes since midnight */
  open: number;
  close: number;
}

/** A date-specific exception to normal hours (holiday). No open/close means closed all day. */
export interface Closure { date: string; name: string; open?: number; close?: number }

export type FacilityCategory =
  | 'full_service' | 'staffed' | 'self_service'
  | 'municipal' | 'film' | 'glass' | 'metal' | 'ewaste' | 'battery' | 'textile' | 'food_waste' | 'compost' | 'hazardous';

export type Dataset = 'official' | 'demo';

export interface Facility {
  id: string;
  name: string;
  category: FacilityCategory;
  position: LatLng;
  address: string;
  accepts: Stream[];
  prep: string[];
  restrictions: string[];
  hours: Hours[];
  closures?: Closure[];
  residential: boolean;
  feeUsd: number;
  jurisdiction: string;
  source: string;
  sourceUrl: string;
  verifiedAt: string;
  dataset: Dataset;
}

export interface BasketLine { productId: string; qty: number }

import { config, hasBackend } from '../config';
import type { Product } from '../types';
import { findByBarcode, getProduct } from '../data/products';
import { off, OffError } from './off';
import { buildProduct } from './offProduct';

export type IdentifyResult =
  | { status: 'found'; product: Product }
  | { status: 'uncertain'; candidates: Product[]; message: string }
  | { status: 'not_found'; message: string };

/** Barcode -> exact product. Local catalog first, then Open Food Facts. */
export async function identifyBarcode(code: string): Promise<IdentifyResult> {
  const local = findByBarcode(code);
  if (local) return { status: 'found', product: local };
  try {
    const found = await off.productAny(code);
    return { status: 'found', product: buildProduct(found.raw, new Date(), found.db) };
  } catch (e) {
    const kind = e instanceof OffError ? e.kind : 'network';
    const message =
      kind === 'not_found' ? `No product found for barcode ${code}. Search by name or choose the item manually.`
      : kind === 'rate_limited' ? 'Too many lookups in a short time. Wait a moment, or choose the item manually.'
      : 'Could not reach the product database. Check your connection, or choose the item manually.';
    return { status: 'not_found', message };
  }
}

/**
 * Photo -> product. With a backend, POST the image to `${API_BASE_URL}/identify` (multimodal model; paid, optional).
 * Expected response: { productId?: string; candidates?: string[]; confidence: number }.
 * Without a backend the user confirms manually. AI output is always treated as an estimate.
 */
export async function identifyPhoto(uri: string, fallbackCandidates: Product[]): Promise<IdentifyResult> {
  if (!hasBackend()) {
    return { status: 'uncertain', candidates: fallbackCandidates, message: 'Photo recognition is not connected yet. Pick what you are holding.' };
  }
  try {
    const form = new FormData();
    form.append('image', { uri, name: 'photo.jpg', type: 'image/jpeg' } as unknown as Blob);
    const res = await fetch(`${config.apiBaseUrl}/identify`, { method: 'POST', body: form });
    if (!res.ok) throw new Error(String(res.status));
    const json: { productId?: string; candidates?: string[]; confidence?: number } = await res.json();
    const top = json.productId ? getProduct(json.productId) : undefined;
    if (top && (json.confidence ?? 0) >= 0.85) {
      return { status: 'found', product: { ...top, components: top.components.map((c) => ({ ...c, evidence: 'estimate' as const })) } };
    }
    const cands = (json.candidates ?? []).map(getProduct).filter((p): p is Product => !!p);
    return { status: 'uncertain', candidates: cands.length ? cands : fallbackCandidates, message: 'Not sure. Please confirm what this is.' };
  } catch {
    return { status: 'uncertain', candidates: fallbackCandidates, message: 'Photo recognition failed. Pick what you are holding.' };
  }
}

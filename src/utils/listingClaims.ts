import type { ProductItem } from '../types';

// PV earned per Br of a listing's price. Must match PRODUCT_PV_MULTIPLIER in server/commerceEngine.ts,
// which decides the PV a purchase actually adds.
export const LISTING_PV_MULTIPLIER = 0.85;

/** The PV a purchase of one unit at this price earns (same rounding as the server). */
export function listingPV(priceETB: number): number {
  return Number.isFinite(priceETB) && priceETB > 0 ? Math.round(priceETB * LISTING_PV_MULTIPLIER) : 0;
}

/**
 * A seller listing read from Firestore carries numbers the seller wrote themselves. Show only what
 * the price supports: PV comes from the price (as at checkout), and a sale badge only from a
 * crossed-out price that is higher than the current one. A seller can't advertise "+10,000,000 PV"
 * or "-90%" with nothing behind it.
 */
export function withPriceBackedClaims<T extends ProductItem>(product: T): T {
  const next: T = { ...product, pvPoints: listingPV(product.price) };
  const original = product.originalPrice;
  if (typeof original === 'number' && Number.isFinite(original) && original > product.price && product.price > 0) {
    const percent = Math.round(((original - product.price) / original) * 100);
    if (percent > 0) {
      next.discountPercent = percent;
      return next;
    }
  }
  delete next.originalPrice;
  delete next.discountPercent;
  return next;
}

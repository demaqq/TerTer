import type { ProductItem } from '../types';

// PV earned per Br of a listing's price. Must match PRODUCT_PV_MULTIPLIER in server/commerceEngine.ts,
// which decides the PV a purchase actually adds.
export const LISTING_PV_MULTIPLIER = 0.85;

/** Highest price or crossed-out price a listing may carry (same limit as firestore.rules). */
const MAX_LISTING_PRICE_ETB = 10_000_000;

/** The PV a purchase of one unit at this price earns (same rounding as the server). */
export function listingPV(priceETB: number): number {
  return Number.isFinite(priceETB) && priceETB > 0 ? Math.round(priceETB * LISTING_PV_MULTIPLIER) : 0;
}

/**
 * The PV and sale fields a listing at this price may carry: PV from the price (as at checkout), and a
 * crossed-out price and sale percentage only when the crossed-out price is higher. Firestore rules
 * check the same thing when a listing is written (see isValidProduct in firestore.rules).
 */
export function priceBackedListingFields(
  priceETB: number,
  originalPriceETB?: number,
): { pvPoints: number; originalPrice?: number; discountPercent?: number } {
  const pvPoints = listingPV(priceETB);
  if (
    typeof originalPriceETB === 'number' &&
    Number.isFinite(originalPriceETB) &&
    originalPriceETB > priceETB &&
    originalPriceETB <= MAX_LISTING_PRICE_ETB &&
    priceETB > 0
  ) {
    const discountPercent = Math.round(((originalPriceETB - priceETB) / originalPriceETB) * 100);
    if (discountPercent > 0) return { pvPoints, originalPrice: originalPriceETB, discountPercent };
  }
  return { pvPoints };
}

/**
 * A seller listing read from Firestore carries numbers the seller wrote themselves. Show only what
 * the price supports, so a seller can't advertise "+10,000,000 PV" or "-90%" with nothing behind it.
 */
export function withPriceBackedClaims<T extends ProductItem>(product: T): T {
  const next: T = { ...product };
  delete next.originalPrice;
  delete next.discountPercent;
  return { ...next, ...priceBackedListingFields(product.price, product.originalPrice) };
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { processServerCheckout } from '../server/commerceEngine.ts';
import { listingPV, withPriceBackedClaims } from '../src/utils/listingClaims.ts';
import type { ProductItem } from '../src/types/index.ts';

const sellerListing = {
  id: 'prod_1767000000000_a1b2c3d4', name: 'Jebena', productType: 'handmade', category: 'Handmade & Crafts',
  price: 850, pvPoints: 10_000_000, commissionRate: 0.24766, description: '', sellerId: 'u1', sellerName: 'Seller',
  imageUrl: '/assets/x.webp', inStock: 3, rating: 0, reviewCount: 0, salesCount: 0, isP2P: true,
  deliveryOption: 'Addis Moto Express', discountPercent: 90,
} as unknown as ProductItem;

test('a seller listing shows the PV its price earns, not the PV the seller wrote', () => {
  const shown = withPriceBackedClaims(sellerListing);
  assert.equal(shown.pvPoints, listingPV(850));
  // Same number the server adds to the buyer's volume at checkout.
  const result = processServerCheckout({ cart: [{ product: { ...shown, price: 850 }, quantity: 2 }] });
  assert.equal(result.totalPV, shown.pvPoints * 2);
});

test('a sale badge needs a crossed-out price above the current price', () => {
  const noOriginal = withPriceBackedClaims(sellerListing);
  assert.equal(noOriginal.discountPercent, undefined);
  assert.equal(noOriginal.originalPrice, undefined);

  const lowerOriginal = withPriceBackedClaims({ ...sellerListing, originalPrice: 500 });
  assert.equal(lowerOriginal.discountPercent, undefined);
  assert.equal(lowerOriginal.originalPrice, undefined);

  const real = withPriceBackedClaims({ ...sellerListing, originalPrice: 1000, discountPercent: 90 });
  assert.equal(real.originalPrice, 1000);
  assert.equal(real.discountPercent, 15);
});

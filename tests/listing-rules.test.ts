import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { previewProductPricing } from '../server/commerceEngine.ts';
import { LISTING_PV_MULTIPLIER, priceBackedListingFields } from '../src/utils/listingClaims.ts';

// No Firestore emulator here, so this mirrors the PV and sale checks in isValidProduct (firestore.rules)
// and checks that what the app writes passes them, and that self-written claims don't.
function rulesAllow(doc: { price: number; pvPoints: number; originalPrice?: number; discountPercent?: number }): boolean {
  const pvOk = doc.pvPoints >= Math.floor(doc.price * 0.85) && doc.pvPoints <= Math.ceil(doc.price * 0.85);
  const originalOk = doc.originalPrice === undefined || (doc.originalPrice > doc.price && doc.originalPrice <= 10_000_000);
  const discountOk =
    doc.discountPercent === undefined ||
    (doc.originalPrice !== undefined &&
      doc.discountPercent >= Math.floor(((doc.originalPrice - doc.price) * 100) / doc.originalPrice) &&
      doc.discountPercent <= Math.ceil(((doc.originalPrice - doc.price) * 100) / doc.originalPrice));
  return pvOk && originalOk && discountOk;
}

test('the rules use the same PV rate as the app and the server', () => {
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  assert.match(rules, /math\.floor\(data\.price \* 0\.85\)/);
  assert.match(rules, /math\.ceil\(data\.price \* 0\.85\)/);
  assert.equal(LISTING_PV_MULTIPLIER, 0.85);
  for (const price of [1, 10, 99.99, 850, 2400, 58_500]) {
    assert.equal(previewProductPricing(price).pvPoints, priceBackedListingFields(price).pvPoints);
  }
});

test('what the app writes for a listing passes the rules', () => {
  for (const price of [1, 1.5, 10, 33.33, 99.99, 850, 2400.45, 58_500, 10_000_000]) {
    assert.ok(rulesAllow({ price, ...priceBackedListingFields(price) }), `price ${price}`);
    assert.ok(rulesAllow({ price, ...priceBackedListingFields(price, price * 1.37) }), `sale at ${price}`);
    assert.ok(rulesAllow({ price, ...priceBackedListingFields(price, price / 2) }), `lower original at ${price}`);
  }
});

test('self-written PV and sale claims are refused', () => {
  assert.equal(rulesAllow({ price: 850, pvPoints: 10_000_000 }), false);
  assert.equal(rulesAllow({ price: 850, pvPoints: 0 }), false);
  assert.equal(rulesAllow({ price: 850, pvPoints: 723, discountPercent: 90 }), false);
  assert.equal(rulesAllow({ price: 850, pvPoints: 723, originalPrice: 1000, discountPercent: 90 }), false);
  assert.equal(rulesAllow({ price: 850, pvPoints: 723, originalPrice: 500 }), false);
  assert.equal(rulesAllow({ price: 850, pvPoints: 723, originalPrice: 1000, discountPercent: 15 }), true);
});

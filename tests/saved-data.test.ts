import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isStoredOrder, mergeSavedProfile } from '../src/utils/savedProfile.ts';
import type { AffiliateUser } from '../src/types/index.ts';

const defaults = {
  id: 'demo', name: 'Demo', rank: 'Gold', personalVolumePV: 100, canSell: true,
  wallet: { availableCash: 50, autoPayoutThreshold: 5000, defaultPayoutMethod: 'telebirr' },
} as unknown as AffiliateUser;

test('a damaged saved profile keeps its good fields and falls back for the rest', () => {
  const user = mergeSavedProfile(defaults, {
    name: { first: 'x' }, personalVolumePV: null, rank: 'Emperor', canSell: false,
    wallet: { availableCash: null, autoPayoutThreshold: 15000, tinNumber: '12' },
  });
  assert.equal(user.name, 'Demo');
  assert.equal(user.personalVolumePV, 100);
  assert.equal(user.rank, 'Gold');
  assert.equal(user.canSell, false);
  assert.deepEqual({ ...user.wallet }, { availableCash: 50, autoPayoutThreshold: 15000, defaultPayoutMethod: 'telebirr', tinNumber: '12' });
  assert.equal(mergeSavedProfile(defaults, null), defaults);
});

test('damaged saved orders are recognised', () => {
  const order = {
    id: 'a', txHash: 'b', timestamp: 'c', customerName: 'd', customerPhone: 'e', deliveryCity: 'f', deliveryAddress: 'g',
    deliveryMethod: 'express_moto', status: 'confirmed', estimatedDelivery: 'h',
    subtotalETB: 1, deliveryFeeETB: 1, discountETB: 0, totalETB: 2, loyaltyPointsEarned: 0,
    items: [{ productId: 'p', name: 'n', quantity: 1, priceETB: 1 }],
  };
  assert.ok(isStoredOrder(order));
  for (const bad of [null, {}, { ...order, totalETB: null }, { ...order, items: [null] }, { ...order, items: undefined }]) {
    assert.equal(isStoredOrder(bad), false);
  }
});

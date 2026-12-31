// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  calculateCommissionSplit,
  calculateDeliveryQuote,
  isPhysicalProductType,
  isValidEthiopianPhone,
  previewPartialRefundAndClawback,
  validatePromoVoucher,
} from '../server/commerceEngine.ts';
import { calculateVoucherDiscountETB } from '../server/voucherMath.ts';
import { CATALOG_PRICES } from '../server/catalogPrices.ts';
import { createApiRoutes, type ApiResponse } from '../server/apiRoutes.ts';
import type { ResolvedPrice } from '../server/priceResolver.ts';

// --- Helpers ---------------------------------------------------------------

function makeApi() {
  const screened = new Map<string, ResolvedPrice>();
  const routes = createApiRoutes({
    async resolveProductPrice(id) {
      const c = CATALOG_PRICES[id];
      if (c) return { id, name: c.name, productType: c.productType, priceETB: c.priceETB };
      return screened.get(id) ?? null;
    },
    registerListingPrice: entry => { screened.set(entry.id, entry); },
    environment: 'test',
    uptimeSeconds: () => 0,
  });
  return async (path: string, body: unknown, authUser: { uid: string } | null = null) => {
    const route = routes.find(r => r.path === path);
    assert.ok(route, `route ${path} exists`);
    let status = 200;
    let payload: any = null;
    const res: ApiResponse = {
      status(code) { status = code; return res; },
      json(value) { payload = JSON.parse(JSON.stringify(value)); return payload; },
    };
    await route.handler({ body, authUser }, res);
    return { status, body: payload };
  };
}

const line = (id: string, quantity = 1, price = 1) => ({ product: { id, price, pvPoints: 0 }, quantity });

// --- Vouchers & delivery -----------------------------------------------------

test('TER10 is 10% off, capped at 500 Br, with a 1,000 Br minimum', () => {
  assert.equal(validatePromoVoucher('ter10', 3000).valid && validatePromoVoucher('ter10', 3000).discountETB, 300);
  const capped = validatePromoVoucher('TER10', 8000);
  assert.ok(capped.valid);
  assert.equal(capped.discountETB, 500);
  const tooSmall = validatePromoVoucher('TER10', 999);
  assert.equal(tooSmall.valid, false);
  assert.equal(validatePromoVoucher('NOPE', 5000).valid, false);
});

test('delivery is free from 2,000 Br and for digital-only carts', () => {
  assert.equal(calculateDeliveryQuote({ zoneId: 'Bole', subtotalETB: 1999 }).isFreeDelivery, false);
  assert.equal(calculateDeliveryQuote({ zoneId: 'Bole', subtotalETB: 2000 }).deliveryFeeETB, 0);
  assert.equal(calculateDeliveryQuote({ subtotalETB: 10, hasPhysicalItems: false }).deliveryFeeETB, 0);
});

test('Ethiopian phone validation', () => {
  for (const ok of ['0911234567', '+251911234567', '+251 91 123 4567', '0711234567']) assert.ok(isValidEthiopianPhone(ok), ok);
  for (const bad of ['12345', '0811234567', '+1 555 123 4567']) assert.equal(isValidEthiopianPhone(bad), false, bad);
});

// --- Commission math -----------------------------------------------------------

test('commission split always adds back up to the sale total', () => {
  for (const cents of [1, 99, 240000, 5_850_000, 123_456_789]) {
    for (const rank of ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond'] as const) {
      const s = calculateCommissionSplit(cents, rank);
      const sum = s.platformFeeCents + s.tierCommissionCents.reduce((a, b) => a + b, 0) + s.sellerProceedsCents;
      assert.equal(sum, cents, `${rank} ${cents}`);
      assert.ok(s.sellerProceedsCents >= 0);
    }
  }
  assert.throws(() => calculateCommissionSplit(0));
});

test('lower ranks unlock fewer commission tiers', () => {
  const bronze = calculateCommissionSplit(1_000_000, 'Bronze').tierCommissionCents.filter(Boolean).length;
  const diamond = calculateCommissionSplit(1_000_000, 'Diamond').tierCommissionCents.filter(Boolean).length;
  assert.equal(bronze, 1);
  assert.equal(diamond, 7);
});

// --- Checkout (through the real route handlers) ---------------------------------

test('checkout charges the server price, not the price the browser sends', async () => {
  const api = makeApi();
  const r = await api('/api/marketplace/checkout', { cart: [line('prod_smartphone_a55', 1, 1)] });
  assert.equal(r.status, 200);
  assert.equal(r.body.subtotalETB, 58500);
  assert.equal(r.body.order.items[0].priceETB, 58500);
});

test('checkout totals: 2×2,400 + 3,200 with TER10 → 7,500 Br, free delivery, 8% loyalty', async () => {
  const api = makeApi();
  const r = await api('/api/marketplace/checkout', {
    cart: [line('prod_coffee_yirgacheffe', 2), line('prod_berbere_honey', 1)],
    voucherCode: 'TER10',
    deliverySubcity: 'Bole',
  });
  assert.equal(r.status, 200);
  assert.equal(r.body.subtotalETB, 8000);
  assert.equal(r.body.discountETB, 500);
  assert.equal(r.body.deliveryFeeETB, 0);
  assert.equal(r.body.totalETB, 7500);
  assert.equal(r.body.loyaltyPointsEarned, Math.round(7500 * 0.08));
  const { subtotalSantim, discountSantim, deliveryFeeSantim, totalSantim } = r.body.santimBreakdown;
  assert.equal(subtotalSantim - discountSantim + deliveryFeeSantim, totalSantim);
});

test('checkout rejects unknown products and bad input', async () => {
  const api = makeApi();
  assert.equal((await api('/api/marketplace/checkout', { cart: [line('prod_does_not_exist')] })).status, 400);
  assert.equal((await api('/api/marketplace/checkout', { cart: [] })).status, 400);
  assert.equal((await api('/api/marketplace/checkout', { cart: [line('prod_music_01', -1, 2800)] })).status, 400);
  assert.equal((await api('/api/marketplace/checkout', { cart: [line('prod_music_01', 1.5, 2800)] })).status, 400);
  assert.equal((await api('/api/marketplace/checkout', { cart: [line('prod_music_01', 1, 2800)], buyerPhone: '123' })).status, 400);
});

test('a buyer cannot refer their own purchase', async () => {
  const api = makeApi();
  const own = await api('/api/marketplace/checkout', { cart: [line('prod_music_01', 1, 2800)], refCode: 'TER-ALEX77', recommenderHandle: 'ter-alex77' });
  assert.equal(own.body.recommenderHandle, null);
  const other = await api('/api/marketplace/checkout', { cart: [line('prod_music_01', 1, 2800)], refCode: 'TER-ALEX77', recommenderHandle: 'abebe' });
  assert.equal(other.body.recommenderHandle, 'abebe');
});

test('repeating a checkout with the same idempotency key returns the same order', async () => {
  const api = makeApi();
  const body = { cart: [line('prod_music_01', 1, 2800)], idempotencyKey: 'test-key-1' };
  const [a, b] = await Promise.all([api('/api/marketplace/checkout', body), api('/api/marketplace/checkout', body)]);
  assert.equal(a.body.orderId, b.body.orderId);
  assert.ok(a.body.idempotentReplay || b.body.idempotentReplay);
});

test('reusing an idempotency key for a different order is refused, and a new key works', async () => {
  const api = makeApi();
  const first = { cart: [line('prod_music_01', 1, 2800)], idempotencyKey: 'test-key-conflict' };
  assert.equal((await api('/api/marketplace/checkout', first)).status, 200);
  const edited = { ...first, cart: [line('prod_music_01', 2, 2800)] };
  assert.equal((await api('/api/marketplace/checkout', edited)).status, 409);
  assert.equal((await api('/api/marketplace/checkout', { ...edited, idempotencyKey: 'test-key-conflict-2' })).status, 200);
});

test('a screened listing is charged at its screened price', async () => {
  const api = makeApi();
  const v = await api('/api/marketplace/listings/validate', { name: 'Mesob basket', priceETB: 750, productType: 'handmade', category: 'Handmade & Crafts', inStock: 3, safetyCertified: true });
  assert.equal(v.status, 200);
  const r = await api('/api/marketplace/checkout', { cart: [line(v.body.listingId, 2, 1)] });
  assert.equal(r.body.subtotalETB, 1500);
  const banned = await api('/api/marketplace/listings/validate', { name: 'cheap ammunition', priceETB: 750, safetyCertified: true });
  assert.equal(banned.status, 400);
});

test('payouts require sign-in and stay within limits', async () => {
  const api = makeApi();
  const ok = { amount: 500, gateway: 'telebirr', destination: '0911234567' };
  assert.equal((await api('/api/payouts/process', ok)).status, 401);
  assert.equal((await api('/api/payouts/process', ok, { uid: 'u1' })).status, 200);
  assert.equal((await api('/api/payouts/process', { ...ok, amount: 0.5 }, { uid: 'u1' })).status, 400);
  assert.equal((await api('/api/payouts/process', { ...ok, gateway: 'paypal' }, { uid: 'u1' })).status, 400);
});

// --- Refunds -------------------------------------------------------------------

test('refunding every unit returns the full amount paid', () => {
  const order: any = {
    id: 'ORD-T', items: [{ productId: 'p', name: 'x', productType: 'physical', quantity: 2, priceETB: 1000 }],
    subtotalETB: 2000, discountETB: 100, deliveryFeeETB: 0, totalETB: 1900,
    santimBreakdown: { subtotalSantim: 200000, discountSantim: 10000, deliveryFeeSantim: 0, totalSantim: 190000 },
  };
  const full = previewPartialRefundAndClawback({ order, unitsToRefund: 2 });
  const half = previewPartialRefundAndClawback({ order, unitsToRefund: 1 });
  // Every unit refunded → the customer gets back exactly what they paid.
  assert.equal(full.totalCustomerRefundSantim, 190000);
  assert.equal(full.isFinalUnitRefund, true);
  // One of two units → a positive partial refund, and the two halves never exceed the total.
  assert.ok(half.totalCustomerRefundSantim > 0 && half.totalCustomerRefundSantim < 190000);
  assert.ok(half.totalCustomerRefundSantim * 2 <= 190000 + 1);
});

test('a partial refund uses the returned item, its share of the discount, and the rank that was paid', () => {
  const order: any = {
    id: 'ORD-M', commissionRank: 'Bronze',
    items: [
      { productId: 'phone', name: 'Phone', productType: 'electronics', quantity: 1, priceETB: 8000 },
      { productId: 'music', name: 'Music', productType: 'music', quantity: 2, priceETB: 1000 },
    ],
    subtotalETB: 10000, discountETB: 500, deliveryFeeETB: 0, totalETB: 9500, loyaltyPointsEarned: 760,
  };
  const phone = previewPartialRefundAndClawback({ order, unitsToRefund: 1, productId: 'phone' });
  assert.equal(phone.totalCustomerRefundETB, 7600); // 8,000 less 80% of the 500 discount
  assert.equal(phone.loyaltyPointsReversed, 608);
  assert.equal(phone.commissionClawbackETB, 760); // Bronze was paid tier 1 (10%) only
  const music = previewPartialRefundAndClawback({ order, unitsToRefund: 2, productId: 'music' });
  assert.equal(phone.totalCustomerRefundETB + music.totalCustomerRefundETB, 9500);
  assert.throws(() => previewPartialRefundAndClawback({ order, unitsToRefund: 1 }), /which item/);
  for (const units of [0, -1, 1.5, 4, NaN]) {
    assert.throws(() => previewPartialRefundAndClawback({ order, unitsToRefund: units, productId: 'music' }), /how many units/);
  }
  assert.throws(() => previewPartialRefundAndClawback({ order, unitsToRefund: 2, productId: 'phone' }), /how many units/);
});

test('checkout refuses a voucher it cannot honour instead of charging full price', async () => {
  const api = makeApi();
  const bad = await api('/api/marketplace/checkout', { cart: [line('prod_music_01')], voucherCode: 'NOPE' });
  assert.equal(bad.status, 400);
  assert.match(bad.body.error, /voucher is no longer valid/);
});

test('voucher terms give the cart the same discount as the server at any subtotal', () => {
  for (const code of ['TER10', 'ADDIS50']) {
    const applied = validatePromoVoucher(code, 7200);
    assert.ok(applied.valid);
    for (const subtotal of [1000, 2400, 4999.99, 7200, 58500]) {
      const now = validatePromoVoucher(code, subtotal);
      assert.ok(now.valid);
      assert.equal(calculateVoucherDiscountETB(applied.terms, subtotal), now.discountETB, `${code} at ${subtotal}`);
    }
  }
});

test('oversized image links are dropped from receipts', async () => {
  const api = makeApi();
  const base = line('prod_music_01');
  const item = { ...base, product: { ...base.product, imageUrl: `https://example.com/${'a'.repeat(400_000)}` } };
  const res = await api('/api/marketplace/checkout', { cart: [item] });
  assert.equal(res.status, 200);
  assert.ok(JSON.stringify(res.body).length < 10_000);
});

test('a price over the limit is told about the limit, not the minimum', async () => {
  const api = makeApi();
  const res = await api('/api/marketplace/listings/validate', {
    name: 'Basket', description: 'Woven basket', priceETB: 100_000_001, productType: 'handmade', safetyCertified: true,
  });
  assert.equal(res.status, 400);
  assert.match(res.body.error, /10,000,000/);
});

test('a listing that promises free delivery ships free, but not the rest of a mixed cart', async () => {
  const api = makeApi();
  const list = async (priceETB: number, freeDelivery: boolean) => (await api('/api/marketplace/listings/validate', {
    name: 'Basket', description: 'Woven basket', priceETB, productType: 'handmade', safetyCertified: true, freeDelivery,
  })).body.listingId as string;
  const free = await list(800, true);
  const paid = await list(500, false);
  const buy = async (ids: string[]) => (await api('/api/marketplace/checkout', { cart: ids.map(id => line(id)), deliverySubcity: 'hawassa' })).body;
  const alone = await buy([free]);
  assert.equal(alone.deliveryFeeETB, 0);
  assert.equal(alone.order.deliveryCity, 'Hawassa');
  assert.equal((await buy([free, paid])).deliveryFeeETB, 350);
  assert.equal((await buy([paid])).deliveryFeeETB, 350);
});

// --- Data consistency ------------------------------------------------------------

test('server price list matches the catalog in src/data/mockData.ts', () => {
  const src = readFileSync(new URL('../src/data/mockData.ts', import.meta.url), 'utf8');
  const block = src.slice(src.indexOf('export const INITIAL_PRODUCTS'), src.indexOf('\n];', src.indexOf('export const INITIAL_PRODUCTS')));
  const found = new Map<string, number>();
  for (const m of block.matchAll(/\n {4}id: '([^']+)'[\s\S]*?\n {4}price: ([\d.]+)/g)) found.set(m[1], Number(m[2]));
  assert.ok(found.size >= 10, `parsed ${found.size} catalog products`);
  for (const [id, price] of found) {
    assert.ok(CATALOG_PRICES[id], `${id} missing from server/catalogPrices.ts`);
    assert.equal(CATALOG_PRICES[id].priceETB, price, `${id} price differs`);
    const entry = src.slice(src.indexOf(`id: '${id}'`)).split(/\n  \},?\n/)[0];
    if (isPhysicalProductType(CATALOG_PRICES[id].productType)) {
      assert.equal(Boolean(CATALOG_PRICES[id].freeDelivery), /freeDelivery: true/.test(entry), `${id} free delivery differs`);
    }
  }
  assert.equal(Object.keys(CATALOG_PRICES).length, found.size, 'server list has products the catalog does not');
});

test('sample orders and reviews reference real catalog products', () => {
  const src = readFileSync(new URL('../src/data/mockData.ts', import.meta.url), 'utf8');
  const tail = src.slice(src.indexOf('export const INITIAL_CUSTOMER_ORDERS'));
  for (const m of tail.matchAll(/productId: '([^']+)'/g)) assert.ok(CATALOG_PRICES[m[1]], `unknown productId ${m[1]}`);
});

test('listing validation refuses negative, fractional or too-large stock instead of saving 0', async () => {
  const api = makeApi();
  const base = { name: 'Jebena coffee pot', description: 'Clay pot', priceETB: 850, productType: 'handmade', category: 'Handmade & Crafts', safetyCertified: true };
  for (const inStock of [-1, 1.5, 1_000_001, 'many', null]) {
    const res = await api('/api/marketplace/listings/validate', { ...base, inStock });
    assert.equal(res.status, 400, `inStock ${String(inStock)}`);
  }
  assert.equal((await api('/api/marketplace/listings/validate', { ...base, inStock: 3 })).status, 200);
  assert.equal((await api('/api/marketplace/listings/validate', base)).status, 200);
});

test('a simulated payout is paid, signed and shown in whole santim', async () => {
  const api = makeApi();
  const res = await api('/api/payouts/process', { amount: 100.004, gateway: 'telebirr', destination: '+251911234567' }, { uid: 'u1' });
  assert.equal(res.status, 200);
  assert.equal(res.body.amount, 100);
});

import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { registerListingPrice, resolveProductPrice } from '../server/priceResolver.ts';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

// Stands in for the public Firestore document read; no network is used.
const firestore = (reply: number | Error) => {
  globalThis.fetch = (async () => {
    if (reply instanceof Error) throw reply;
    if (reply < 1000) return new Response('{}', { status: reply });
    return Response.json({ fields: { price: { integerValue: String(reply) }, name: { stringValue: 'Basket' }, productType: { stringValue: 'handmade' } } });
  }) as typeof fetch;
};
const screened = (id: string, priceETB: number) => registerListingPrice({ id, name: 'Basket', productType: 'handmade', priceETB });

test('the published price wins over the price screened earlier', async () => {
  screened('prod_1_aaaaaaaa', 1100);
  firestore(5000);
  assert.equal((await resolveProductPrice('prod_1_aaaaaaaa'))?.priceETB, 5000);
});

test('a listing that was never published keeps its screened price', async () => {
  screened('prod_1_bbbbbbbb', 750);
  firestore(404);
  assert.equal((await resolveProductPrice('prod_1_bbbbbbbb'))?.priceETB, 750);
  screened('prod_1_cccccccc', 750);
  firestore(new Error('offline'));
  assert.equal((await resolveProductPrice('prod_1_cccccccc'))?.priceETB, 750);
});

test('a published listing that the seller deletes can no longer be bought', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_800_000_000_000 });
  screened('prod_1_dddddddd', 1100);
  firestore(5000);
  await resolveProductPrice('prod_1_dddddddd');
  t.mock.timers.tick(6 * 60 * 1000); // past the 5-minute price cache
  firestore(404);
  assert.equal(await resolveProductPrice('prod_1_dddddddd'), null);
});

test('an unknown listing with Firestore unreachable is an error, not a guess', async () => {
  firestore(new Error('offline'));
  await assert.rejects(resolveProductPrice('prod_1_eeeeeeee'));
});

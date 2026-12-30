import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearPersonalStorage } from '../src/utils/signOutCleanup.ts';

test('signing out removes the personal data saved on this device and keeps settings', () => {
  const data = new Map<string, string>([
    ['nexus_user_profile', '{}'], ['nexus_customer_wishlist', '[]'], ['nexus_customer_reviews', '[]'],
    ['nexus_customer_orders', '[]'], ['nexus_cart', '[]'], ['nexus_circle_profile', '{}'],
    ['nexus_snapshots_u1', '[]'], ['nexus_language', 'am'], ['nexus_theme', 'dark'],
  ]);
  const storage = {
    get length() { return data.size; },
    key: (i: number) => Array.from(data.keys())[i] ?? null,
    removeItem: (k: string) => { data.delete(k); },
  };
  clearPersonalStorage(storage);
  assert.deepEqual(Array.from(data.keys()).sort(), ['nexus_language', 'nexus_theme']);
});

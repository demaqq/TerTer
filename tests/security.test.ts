// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { CATALOG_PRICES } from '../server/catalogPrices.ts';
import { createApiRoutes, MAX_SELLER_LISTINGS_PER_CHECKOUT, type ApiDeps, type ApiResponse } from '../server/apiRoutes.ts';
import type { ResolvedPrice } from '../server/priceResolver.ts';
import { createRateLimiter } from '../server/rateLimit.ts';
import { buildContentSecurityPolicy, inlineScriptHashes, parseFrameAncestors } from '../server/securityHeaders.ts';
import { loadTrustedProfile, parseTrustedProfile } from '../server/trustedProfile.ts';

type Auth = { uid: string; idToken?: string } | null;

function makeApi(overrides: Partial<ApiDeps> = {}) {
  const calls: string[] = [];
  const routes = createApiRoutes({
    async resolveProductPrice(id) {
      calls.push(id);
      const c = CATALOG_PRICES[id];
      if (c) return { id, name: c.name, productType: c.productType, priceETB: c.priceETB };
      if (/^prod_\d+_[0-9a-f]{8}$/.test(id)) return { id, name: 'Seller item', productType: 'handmade', priceETB: 1000 } as ResolvedPrice;
      return null;
    },
    registerListingPrice: () => {},
    environment: 'test',
    uptimeSeconds: () => 0,
    ...overrides,
  });
  const call = async (path: string, body: unknown, authUser: Auth = null) => {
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
  return { call, calls };
}

const line = (id: string, quantity = 1) => ({ product: { id, price: 1, pvPoints: 0 }, quantity });
const sellerId = (n: number) => `prod_1767139200000_${n.toString(16).padStart(8, '0')}`;

test('two taps with one idempotency key arriving together place one order', async () => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const { call } = makeApi({
    async resolveProductPrice(id) {
      await gate; // a slow Firestore read: both requests are waiting here at once
      return { id, name: 'Seller item', productType: 'handmade', priceETB: 2000 };
    },
  });
  const body = { cart: [line(sellerId(1))], idempotencyKey: 'tap-race-1', voucherCode: 'TER10' };
  const first = call('/api/marketplace/checkout', body);
  const second = call('/api/marketplace/checkout', body);
  await new Promise(r => setTimeout(r, 10));
  release();
  const [a, b] = await Promise.all([first, second]);
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  assert.equal(a.body.orderId, b.body.orderId);
  assert.equal(b.body.idempotentReplay, true);
});

test('a cart can name at most 30 different seller listings, and each id is looked up once', async () => {
  const { call, calls } = makeApi();
  const tooMany = Array.from({ length: MAX_SELLER_LISTINGS_PER_CHECKOUT + 1 }, (_, i) => line(sellerId(i)));
  const refused = await call('/api/marketplace/checkout', { cart: tooMany });
  assert.equal(refused.status, 400);
  assert.equal(calls.length, 0, 'refused before any Firestore read');

  const repeated = Array.from({ length: 50 }, () => line(sellerId(7)));
  const ok = await call('/api/marketplace/checkout', { cart: [...repeated, line('prod_coffee_yirgacheffe', 2)] });
  assert.equal(ok.status, 200);
  assert.deepEqual(calls.sort(), ['prod_coffee_yirgacheffe', sellerId(7)].sort());
  assert.equal(ok.body.subtotalETB, 50 * 1000 + 2 * 2400);
});

test('trusted-profile switch: a signed-in buyer cannot pick their rank or hide their own referral code', async () => {
  const lookups: string[] = [];
  const { call } = makeApi({
    async loadTrustedProfile(uid) {
      lookups.push(uid);
      return { rank: 'Bronze', refCode: 'TER-ABC123' };
    },
  });
  const auth = { uid: 'buyer-1', idToken: 'token' };
  const res = await call('/api/marketplace/checkout', {
    cart: [line('prod_coffee_yirgacheffe')],
    affiliateRank: 'Diamond',
    recommenderHandle: 'ter-abc123', // their own code, with refCode left out
  }, auth);
  assert.equal(res.status, 200);
  assert.deepEqual(lookups, ['buyer-1']);
  assert.equal(res.body.order.commissionRank, 'Bronze');
  assert.equal(res.body.recommenderHandle, null);
  assert.equal(res.body.commissionTiers.filter((t: { amount: number }) => t.amount > 0).length, 1);
});

test('trusted-profile switch: guests get the server default rank and an unreachable profile is a 503', async () => {
  const guest = makeApi({ async loadTrustedProfile() { throw new Error('should not be called'); } });
  const res = await guest.call('/api/marketplace/checkout', { cart: [line('prod_coffee_yirgacheffe')], affiliateRank: 'Bronze' });
  assert.equal(res.status, 200);
  assert.equal(res.body.order.commissionRank, 'Diamond');

  const down = makeApi({ async loadTrustedProfile() { throw new Error('offline'); } });
  const failed = await down.call('/api/marketplace/checkout', { cart: [line('prod_coffee_yirgacheffe')] }, { uid: 'u', idToken: 't' });
  assert.equal(failed.status, 503);
});

test('without the switch, checkout behaves as before (browser rank is used)', async () => {
  const { call } = makeApi();
  const res = await call('/api/marketplace/checkout', { cart: [line('prod_coffee_yirgacheffe')], affiliateRank: 'Gold' });
  assert.equal(res.body.order.commissionRank, 'Gold');
});

test('trusted profile parsing and lookup', async () => {
  assert.deepEqual(
    parseTrustedProfile({ fields: { rank: { stringValue: 'Silver' }, refCode: { stringValue: 'TER-XYZ' } } }),
    { rank: 'Silver', refCode: 'TER-XYZ' }
  );
  assert.equal(parseTrustedProfile({ fields: { rank: { stringValue: 'Emperor' }, refCode: { stringValue: 'x' } } }), null);
  assert.equal(parseTrustedProfile(null), null);

  let seen = null as { url: string; auth: string | null } | null;
  const fakeFetch = (async (url: string, init?: RequestInit) => {
    seen = { url, auth: new Headers(init?.headers).get('Authorization') };
    return new Response(JSON.stringify({ fields: { rank: { stringValue: 'Gold' }, refCode: { stringValue: 'TER-1' } } }), { status: 200 });
  }) as typeof fetch;
  assert.deepEqual(await loadTrustedProfile('uid/../x', 'tok', fakeFetch), { rank: 'Gold', refCode: 'TER-1' });
  assert.ok(seen);
  assert.match(seen!.url, /\/documents\/users\/uid%2F..%2Fx$/, 'uid is encoded, no path tricks');
  assert.equal(seen!.auth, 'Bearer tok');

  const missing = (async () => new Response('{}', { status: 404 })) as unknown as typeof fetch;
  assert.equal(await loadTrustedProfile('u', 't', missing), null);
  const denied = (async () => new Response('{}', { status: 403 })) as unknown as typeof fetch;
  await assert.rejects(loadTrustedProfile('u', 't', denied));
});

test('the tighter rate limit answers 429 after 30 requests a minute from one address', () => {
  let time = 1_000;
  const limiter = createRateLimiter(60_000, 30, () => time);
  const results: number[] = [];
  const req = { ip: '203.0.113.9' } as any;
  for (let i = 0; i < 32; i++) {
    let status = 200;
    const res = { setHeader() {}, status(code: number) { status = code; return res; }, json() { return res; } } as any;
    limiter(req, res, () => {});
    results.push(status);
  }
  assert.equal(results.filter(s => s === 200).length, 30);
  assert.equal(results.at(-1), 429);
  time += 60_001;
  let status = 200;
  limiter(req, { setHeader() {}, status(c: number) { status = c; return this; }, json() {} } as any, () => {});
  assert.equal(status, 200, 'a new minute starts a new window');
});

test('production CSP: no inline scripts except the page own, framing only by this site', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const hashes = inlineScriptHashes(html + '<script type="application/ld+json">{"a":1}</script>');
  assert.equal(hashes.length, 1, 'the theme script only; JSON-LD and module scripts with src are skipped');
  const body = html.match(/<script>([\s\S]*?)<\/script>/)![1];
  assert.equal(hashes[0], `sha256-${createHash('sha256').update(body).digest('base64')}`);

  const prod = buildContentSecurityPolicy({ isDev: false, inlineScriptHashes: hashes });
  assert.doesNotMatch(prod, /unsafe-inline'[^;]*apis\.google/, 'script-src has no unsafe-inline');
  assert.doesNotMatch(prod, /unsafe-eval/);
  assert.match(prod, /frame-ancestors 'self'(;|$)/);
  assert.match(prod, /form-action 'self'/);
  assert.match(prod, /object-src 'none'/);

  const dev = buildContentSecurityPolicy({ isDev: true });
  assert.match(dev, /frame-ancestors 'self' https:\/\/aistudio\.google\.com/);
  assert.match(dev, /script-src 'self' 'unsafe-inline' 'unsafe-eval'/);

  const embedded = buildContentSecurityPolicy({ isDev: false, frameAncestors: parseFrameAncestors('https://aistudio.google.com, javascript:alert(1) *') });
  assert.match(embedded, /frame-ancestors 'self' https:\/\/aistudio\.google\.com(;|$)/);
});

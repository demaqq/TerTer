// Runs the real /api route handlers inside the browser for the static artifact
// build, where there is no Express server. Same code as production (server/apiRoutes.ts).
import { createApiRoutes, type ApiResponse } from '../../server/apiRoutes.ts';
import { CATALOG_PRICES } from '../../server/catalogPrices.ts';
import type { ResolvedPrice } from '../../server/priceResolver.ts';
import { readStoredArray } from '../utils/guards';

const startedAt = Date.now();
// Kept on the device, so a listing made in the preview can still be bought after a refresh.
const SCREENED_KEY = 'nexus_preview_screened';
const screenedListings = new Map<string, ResolvedPrice>(
  readStoredArray<ResolvedPrice>(SCREENED_KEY, [], item => {
    const e = item as Partial<ResolvedPrice> | null;
    return Boolean(e) && typeof e === 'object' && typeof e!.id === 'string' && typeof e!.name === 'string' &&
      typeof e!.priceETB === 'number' && e!.priceETB > 0;
  }).map(entry => [entry.id, entry])
);

const routes = createApiRoutes({
  async resolveProductPrice(productId) {
    const catalog = CATALOG_PRICES[productId];
    if (catalog) {
      return { id: productId, name: catalog.name, productType: catalog.productType, priceETB: catalog.priceETB, freeDelivery: catalog.freeDelivery };
    }
    return screenedListings.get(productId) ?? null;
  },
  registerListingPrice(entry) {
    screenedListings.set(entry.id, entry);
    try {
      localStorage.setItem(SCREENED_KEY, JSON.stringify([...screenedListings.values()].slice(-20)));
    } catch {
      // Storage may be blocked; the listing then lasts until a refresh.
    }
  },
  environment: 'artifact-preview',
  uptimeSeconds: () => (Date.now() - startedAt) / 1000,
});

// The preview has no sign-in, so requests act as one local demo member.
const PREVIEW_USER = { uid: 'demo-preview-user', email: null };

export async function handleLocalApi(url: string, init: RequestInit = {}): Promise<{ status: number; body: unknown }> {
  const method = (init.method || 'GET').toLowerCase();
  const path = url.split('?')[0];
  const route = routes.find(r => r.method === method && r.path === path);
  if (!route) return { status: 404, body: { error: 'API route not found.' } };

  let body: unknown = {};
  if (typeof init.body === 'string' && init.body) {
    try {
      body = JSON.parse(init.body);
    } catch {
      return { status: 400, body: { error: 'Invalid JSON request body.' } };
    }
  }

  let status = 200;
  let payload: unknown = null;
  const res: ApiResponse = {
    status(code) {
      status = code;
      return res;
    },
    json(value) {
      // Round-trip through JSON so callers get plain data, exactly like a network response.
      payload = JSON.parse(JSON.stringify(value));
      return payload;
    },
  };

  try {
    await route.handler({ body, authUser: PREVIEW_USER }, res);
  } catch (err) {
    return { status: 500, body: { error: err instanceof Error ? err.message : 'Request failed.' } };
  }
  return { status, body: payload };
}

// Runs the real /api route handlers inside the browser for the static artifact
// build, where there is no Express server. Same code as production (server/apiRoutes.ts).
import { createApiRoutes, type ApiResponse } from '../../server/apiRoutes.ts';
import { CATALOG_PRICES } from '../../server/catalogPrices.ts';
import type { ResolvedPrice } from '../../server/priceResolver.ts';

const startedAt = Date.now();
const screenedListings = new Map<string, ResolvedPrice>();

const routes = createApiRoutes({
  async resolveProductPrice(productId) {
    const catalog = CATALOG_PRICES[productId];
    if (catalog) {
      return { id: productId, name: catalog.name, productType: catalog.productType, priceETB: catalog.priceETB };
    }
    return screenedListings.get(productId) ?? null;
  },
  registerListingPrice(entry) {
    screenedListings.set(entry.id, entry);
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

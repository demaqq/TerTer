import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ProductType } from '../src/types/index.ts';
import { CATALOG_PRICES } from './catalogPrices.ts';
import { listingHasFreeDelivery } from './freeDelivery.ts';
import { isSellerListingId } from './listingId.ts';

/**
 * Resolves the authoritative price of a product for checkout, so a modified
 * browser can't buy an item for less than its listed price.
 *
 * Lookup order:
 *   1. Built-in catalog (server/catalogPrices.ts)
 *   2. The public Firestore `products` document (read through the REST API)
 *   3. For listings never published there, the price this server screened via
 *      /api/marketplace/listings/validate
 */

export interface ResolvedPrice {
  id: string;
  name: string;
  productType: ProductType;
  priceETB: number;
  /** The seller promised free delivery on this listing. */
  freeDelivery?: boolean;
}

const REGISTERED_LISTING_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const FIRESTORE_CACHE_TTL_MS = 5 * 60 * 1000;
const FIRESTORE_TIMEOUT_MS = 4000;
const MAX_ENTRIES = 5000;

/** Listings that have been seen in Firestore; from then on Firestore alone decides. */
const publishedListings = new Set<string>();
const registeredListings = new Map<string, { entry: ResolvedPrice; expiresAt: number }>();
const firestoreCache = new Map<string, { entry: ResolvedPrice | null; expiresAt: number }>();

function prune<T extends { expiresAt: number }>(map: Map<string, T>) {
  if (map.size <= MAX_ENTRIES) return;
  const now = Date.now();
  for (const [key, value] of map) {
    if (value.expiresAt <= now) map.delete(key);
  }
  // Still too big: drop the oldest insertions.
  while (map.size > MAX_ENTRIES) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}

/** Remember the screened price of a newly validated listing. */
export function registerListingPrice(entry: ResolvedPrice): void {
  registeredListings.set(entry.id, { entry, expiresAt: Date.now() + REGISTERED_LISTING_TTL_MS });
  prune(registeredListings);
}

type FirestoreTarget = { projectId: string; databaseId: string; apiKey?: string } | null;

let firestoreTarget: FirestoreTarget | undefined;

function getFirestoreTarget(): FirestoreTarget {
  if (firestoreTarget !== undefined) return firestoreTarget;
  try {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const raw = readFileSync(path.join(here, '..', 'firebase-applet-config.json'), 'utf8');
    const config = JSON.parse(raw) as { projectId?: string; firestoreDatabaseId?: string; apiKey?: string };
    firestoreTarget = config.projectId
      ? { projectId: config.projectId, databaseId: config.firestoreDatabaseId || '(default)', apiKey: config.apiKey }
      : null;
  } catch {
    firestoreTarget = null;
  }
  return firestoreTarget;
}

function readFirestoreValue(field: unknown): unknown {
  if (!field || typeof field !== 'object') return undefined;
  const f = field as Record<string, unknown>;
  if ('stringValue' in f) return f.stringValue;
  if ('doubleValue' in f) return Number(f.doubleValue);
  if ('integerValue' in f) return Number(f.integerValue);
  if ('booleanValue' in f) return f.booleanValue === true;
  return undefined;
}

async function fetchFirestorePrice(productId: string): Promise<ResolvedPrice | null> {
  const cached = firestoreCache.get(productId);
  if (cached && cached.expiresAt > Date.now()) return cached.entry;

  const target = getFirestoreTarget();
  if (!target) return null;

  const url =
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(target.projectId)}` +
    `/databases/${encodeURIComponent(target.databaseId)}/documents/products/${encodeURIComponent(productId)}` +
    (target.apiKey ? `?key=${encodeURIComponent(target.apiKey)}` : '');

  let entry: ResolvedPrice | null = null;
  const response = await fetch(url, { signal: AbortSignal.timeout(FIRESTORE_TIMEOUT_MS) });
  if (response.ok) {
    const doc = (await response.json()) as { fields?: Record<string, unknown> };
    const fields = doc.fields || {};
    const price = readFirestoreValue(fields.price);
    const name = readFirestoreValue(fields.name);
    const productType = readFirestoreValue(fields.productType);
    if (typeof price === 'number' && Number.isFinite(price) && price > 0) {
      entry = {
        id: productId,
        name: typeof name === 'string' ? name : 'Marketplace Item',
        productType: (typeof productType === 'string' ? productType : 'physical') as ProductType,
        priceETB: price,
        freeDelivery: listingHasFreeDelivery({
          freeDelivery: readFirestoreValue(fields.freeDelivery) === true,
          deliveryOption: String(readFirestoreValue(fields.deliveryOption) ?? ''),
        }),
      };
    }
  } else if (response.status !== 404) {
    // Transient failure: don't cache it; the caller reports it to the buyer.
    throw new Error(`Firestore lookup failed (${response.status})`);
  }

  firestoreCache.set(productId, { entry, expiresAt: Date.now() + FIRESTORE_CACHE_TTL_MS });
  prune(firestoreCache);
  return entry;
}

/**
 * Returns the server-side price for a product id, or null when the product is unknown.
 * Throws when the product store could not be reached.
 */
export async function resolveProductPrice(productId: string): Promise<ResolvedPrice | null> {
  const catalog = CATALOG_PRICES[productId];
  if (catalog) {
    return { id: productId, name: catalog.name, productType: catalog.productType, priceETB: catalog.priceETB, freeDelivery: catalog.freeDelivery };
  }

  // Seller listings always carry the server-issued id (prod_<millis>_<8 hex>), and the Firestore
  // rules only accept new listings with that id. Anything else can't be a real listing, so don't
  // spend a Firestore read (up to 100 per checkout request) looking it up.
  if (!isSellerListingId(productId)) return null;
  const registered = registeredListings.get(productId);
  const screened = registered && registered.expiresAt > Date.now() ? registered.entry : null;

  // Firestore comes first: the seller may have changed the price or removed the listing since it
  // was screened. The screened price covers listings that were never published (signed-out sellers).
  let published: ResolvedPrice | null;
  try {
    published = await fetchFirestorePrice(productId);
  } catch (err) {
    if (screened && !publishedListings.has(productId)) return screened;
    throw err;
  }
  if (published) {
    if (publishedListings.size >= MAX_ENTRIES) publishedListings.clear();
    publishedListings.add(productId);
    return published;
  }
  return publishedListings.has(productId) ? null : screened;
}

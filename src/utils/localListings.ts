import type { ProductItem } from '../types';
import { readStoredArray, sanitizeSafeMediaUrl } from './guards';

// Listings that could not be published online (e.g. added while signed out), kept on this device.
const KEY = 'nexus_local_listings';
// The server remembers an unpublished listing's price for 7 days; after that it can't be bought.
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_LISTINGS = 20;

export function isStoredProduct(item: unknown): item is ProductItem {
  const p = item as Partial<ProductItem> | null;
  return Boolean(p) && typeof p === 'object' &&
    typeof p!.id === 'string' && typeof p!.name === 'string' && typeof p!.productType === 'string' &&
    typeof p!.category === 'string' && typeof p!.description === 'string' && typeof p!.sellerName === 'string' &&
    [p!.price, p!.pvPoints, p!.commissionRate, p!.rating, p!.reviewCount].every(n => typeof n === 'number' && Number.isFinite(n)) &&
    p!.price! > 0;
}

export function readLocalListings(fallbackImage: (p: ProductItem) => string): ProductItem[] {
  return readStoredArray<ProductItem>(KEY, [], isStoredProduct)
    .filter(p => Date.now() - Date.parse(p.addedAt || '') < MAX_AGE_MS)
    .map(p => {
      const imageUrl = sanitizeSafeMediaUrl(p.imageUrl, fallbackImage(p));
      return {
        ...p,
        imageUrl,
        images: Array.isArray(p.images) ? p.images.map(u => sanitizeSafeMediaUrl(u, imageUrl)) : undefined,
      };
    });
}

export function saveLocalListing(product: ProductItem): boolean {
  const others = readStoredArray<ProductItem>(KEY, [], isStoredProduct).filter(p => p.id !== product.id);
  const withoutPhotos = { ...product, imageUrl: '', images: undefined };
  // Uploaded photos can exceed the browser's storage quota; keep the listing without them then.
  for (const candidate of [product, withoutPhotos]) {
    try {
      localStorage.setItem(KEY, JSON.stringify([candidate, ...others].slice(0, MAX_LISTINGS)));
      return true;
    } catch {
      // Try the smaller version.
    }
  }
  return false;
}

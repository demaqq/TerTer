// Things saved on this device for whoever is signed in. They are removed when that person signs out
// (here or in another tab), so the next person on a shared phone doesn't see them.
export const PERSONAL_STORAGE_KEYS = [
  'nexus_auth_session',
  'nexus_user_profile',
  'nexus_customer_orders',
  'nexus_cart',
  'nexus_customer_reviews',
  'nexus_customer_wishlist',
  // Shopping-circle interests, home city and trusted sellers.
  'nexus_circle_profile',
] as const;

const PERSONAL_KEY_PREFIXES = ['nexus_snapshots_'] as const;

type StorageLike = Pick<Storage, 'removeItem' | 'key' | 'length'>;

export function clearPersonalStorage(storage: StorageLike): void {
  try {
    for (const key of PERSONAL_STORAGE_KEYS) storage.removeItem(key);
    const prefixed: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key && PERSONAL_KEY_PREFIXES.some(prefix => key.startsWith(prefix))) prefixed.push(key);
    }
    prefixed.forEach(key => storage.removeItem(key));
  } catch {
    // Storage blocked: nothing was saved there either.
  }
}

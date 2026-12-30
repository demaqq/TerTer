import type { AffiliateUser, CustomerOrder } from '../types';

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

const RANKS = new Set(['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond']);
const OPTIONAL_TEXT = ['faydaPhotoUrl'];
const OPTIONAL_WALLET_TEXT = ['tinNumber'];

/** Takes a saved value only when it has the same type as the default it replaces. */
function mergeSameTypes<T extends object>(defaults: T, saved: Record<string, unknown>, optionalText: string[]): T {
  const merged = { ...defaults } as Record<string, unknown>;
  for (const [key, fallback] of Object.entries(defaults)) {
    const value = saved[key];
    if (isRecord(fallback) || typeof value !== typeof fallback) continue;
    if (typeof value === 'number' && !isFiniteNumber(value)) continue;
    merged[key] = value;
  }
  for (const key of optionalText) {
    if (typeof saved[key] === 'string') merged[key] = saved[key];
  }
  return merged as T;
}

/** Reads a profile saved in the browser; missing or damaged fields fall back to `defaults`. */
export function mergeSavedProfile(defaults: AffiliateUser, saved: unknown): AffiliateUser {
  if (!isRecord(saved)) return defaults;
  const user = mergeSameTypes(defaults, saved, OPTIONAL_TEXT);
  user.wallet = mergeSameTypes(defaults.wallet, isRecord(saved.wallet) ? saved.wallet : {}, OPTIONAL_WALLET_TEXT);
  if (!RANKS.has(user.rank)) user.rank = defaults.rank;
  if (isRecord(saved.kycData) && Object.values(saved.kycData).every(v => typeof v !== 'object' || v === null)) {
    user.kycData = saved.kycData as unknown as AffiliateUser['kycData'];
  }
  return user;
}

export function isStoredOrder(value: unknown): value is CustomerOrder {
  if (!isRecord(value)) return false;
  return ['id', 'txHash', 'timestamp', 'customerName', 'customerPhone', 'deliveryCity', 'deliveryAddress', 'deliveryMethod', 'status', 'estimatedDelivery']
      .every(key => typeof value[key] === 'string') &&
    ['subtotalETB', 'deliveryFeeETB', 'discountETB', 'totalETB', 'loyaltyPointsEarned'].every(key => isFiniteNumber(value[key])) &&
    Array.isArray(value.items) &&
    value.items.every(item => isRecord(item) && typeof item.name === 'string' && typeof item.productId === 'string' &&
      isFiniteNumber(item.quantity) && isFiniteNumber(item.priceETB));
}

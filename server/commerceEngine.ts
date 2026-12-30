import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { calculateVoucherDiscountETB, type VoucherTerms } from './voucherMath.ts';
import type {
  CircleProfile,
  CircleRecommendation,
  CommissionSplit,
  CustomerOrder,
  CustomerOrderItem,
  KYCData,
  ProductCategory,
  ProductItem,
  ProductType,
  RankDefinition,
  RankTier,
  RefundBreakdownSantim,
} from '../src/types/index.ts';

// ---------------------------------------------------------------------------
// Server-only secrets & sensitive business parameters (never shipped to client)
// ---------------------------------------------------------------------------

const EPHEMERAL_FALLBACK_SALT = randomBytes(32).toString('hex');

function getAuditSigningSalt(): string {
  const configured = process.env.AUDIT_SIGNING_SALT?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_FALLBACK_SALT;
}

const PLATFORM_FEE_RATE = 0.07;

const COMMISSION_TIER_RATES = [
  0.1,
  0.075,
  0.0375,
  0.01875,
  0.00938,
  0.00469,
  0.00234,
] as const;

const AFFILIATE_POOL_RATE = COMMISSION_TIER_RATES.reduce((sum, rate) => sum + rate, 0);
const SELLER_PROCEEDS_RATE = 1 - PLATFORM_FEE_RATE - AFFILIATE_POOL_RATE;

const VALID_RANKS: RankTier[] = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond'];

const RANK_UNLOCKED_TIER_COUNT: Record<RankTier, number> = {
  Bronze: 1,
  Silver: 2,
  Gold: 3,
  Platinum: 5,
  Diamond: COMMISSION_TIER_RATES.length,
};

const getRankTierRates = (rank: RankTier): number[] =>
  COMMISSION_TIER_RATES.map((rate, index) =>
    index < RANK_UNLOCKED_TIER_COUNT[rank] ? rate : 0
  );

const SERVER_RANKS_CONFIG: RankDefinition[] = [
  {
    name: 'Bronze',
    pvThreshold: 0,
    gvThreshold: 0,
    directCommissionRate: 0.1,
    tierOverrides: getRankTierRates('Bronze'),
    badgeColor: 'from-amber-700 to-amber-900 border-amber-600 text-amber-200',
    iconName: 'Shield',
    description: 'Starter rank with access to the direct-sale commission tier.',
  },
  {
    name: 'Silver',
    pvThreshold: 15000,
    gvThreshold: 50000,
    directCommissionRate: 0.1,
    tierOverrides: getRankTierRates('Silver'),
    badgeColor: 'from-slate-400 to-slate-600 border-slate-300 text-slate-100',
    iconName: 'Award',
    description: 'Unlocks eligible commissions through Level 2.',
  },
  {
    name: 'Gold',
    pvThreshold: 40000,
    gvThreshold: 150000,
    directCommissionRate: 0.1,
    tierOverrides: getRankTierRates('Gold'),
    badgeColor: 'from-amber-400 to-yellow-600 border-amber-300 text-amber-950',
    iconName: 'Crown',
    description: 'Unlocks eligible commissions through Level 3.',
  },
  {
    name: 'Platinum',
    pvThreshold: 100000,
    gvThreshold: 450000,
    directCommissionRate: 0.1,
    tierOverrides: getRankTierRates('Platinum'),
    badgeColor: 'from-purple-400 to-cyan-600 border-cyan-300 text-slate-950',
    iconName: 'Zap',
    description: 'Unlocks eligible commissions through Level 5.',
  },
  {
    name: 'Diamond',
    pvThreshold: 250000,
    gvThreshold: 1500000,
    directCommissionRate: 0.1,
    tierOverrides: getRankTierRates('Diamond'),
    badgeColor: 'from-indigo-400 via-purple-400 to-pink-500 border-indigo-300 text-white shadow-indigo-500/30',
    iconName: 'Gem',
    description: 'Unlocks eligible commissions through Level 7.',
  },
];

// Secret promo voucher catalog with expiry dates and usage caps
const SERVER_PROMO_VOUCHERS: Record<
  string,
  {
    discountETB?: number;
    discountPercent?: number;
    maxDiscountETB?: number;
    minOrderETB: number;
    label: string;
    maxUses: number;
    usedCount: number;
    expiresAt: string;
  }
> = {
  ADDIS50: { discountETB: 50, minOrderETB: 500, label: 'Addis Ababa 50 Br Welcome Discount', maxUses: 1000, usedCount: 142, expiresAt: '2027-12-31T23:59:59Z' },
  TELEBIRR100: { discountETB: 100, minOrderETB: 1500, label: 'Telebirr 100 Br Special Cashback Voucher', maxUses: 500, usedCount: 88, expiresAt: '2027-12-31T23:59:59Z' },
  TERFREE: { discountETB: 150, minOrderETB: 2000, label: 'Free Express Courier Voucher (150 Br off)', maxUses: 300, usedCount: 45, expiresAt: '2027-12-31T23:59:59Z' },
  TER10: { discountPercent: 10, maxDiscountETB: 500, minOrderETB: 1000, label: 'Ter-Ter 10% Community Discount (up to 500 Br)', maxUses: 1500, usedCount: 64, expiresAt: '2027-12-31T23:59:59Z' },
};

const idempotencyStore = new Map<string, { fingerprint: string; response: any; expiresAt: number }>();

export function checkIdempotencyKey(key: string | undefined, fingerprint: string) {
  if (!key) return null;
  const entry = idempotencyStore.get(key.trim());
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    idempotencyStore.delete(key.trim());
    return null;
  }
  return entry.fingerprint === fingerprint
    ? { kind: 'replay' as const, response: entry.response }
    : { kind: 'conflict' as const };
}

export function storeIdempotencyKey(key: string, fingerprint: string, response: any) {
  if (!key) return;
  const cleaned = key.trim();
  if (!cleaned) return;
  idempotencyStore.set(cleaned, {
    fingerprint,
    response,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
  });
  if (idempotencyStore.size > 2000) {
    const now = Date.now();
    for (const [k, v] of idempotencyStore) {
      if (v.expiresAt <= now) idempotencyStore.delete(k);
    }
    while (idempotencyStore.size > 2000) {
      const oldestKey = idempotencyStore.keys().next().value;
      if (oldestKey === undefined) break;
      idempotencyStore.delete(oldestKey);
    }
  }
}

export function evaluateRankPromotion(currentRank: RankTier, accumulatedPV: number, accumulatedGV: number): { upgraded: boolean; newRank: RankTier } {
  const currentIndex = VALID_RANKS.indexOf(currentRank);
  const safeIndex = currentIndex >= 0 ? currentIndex : 0;
  let targetRank = currentRank;

  for (let i = SERVER_RANKS_CONFIG.length - 1; i >= safeIndex; i--) {
    const def = SERVER_RANKS_CONFIG[i];
    if (accumulatedPV >= def.pvThreshold && accumulatedGV >= def.gvThreshold) {
      targetRank = def.name;
      break;
    }
  }

  return {
    upgraded: targetRank !== currentRank,
    newRank: targetRank,
  };
}

const FREE_DELIVERY_THRESHOLD_ETB = 2000;
const STANDARD_COURIER_FEE_ETB = 150;
const LOYALTY_POINTS_RATE = 0.08;
const PRODUCT_PV_MULTIPLIER = 0.85;

export interface DeliveryZoneConfig {
  id: string;
  name: string;
  eta: string;
  feeETB: number;
  expressAvailable?: boolean;
}

const ADDIS_SUBCITIES: DeliveryZoneConfig[] = [
  { id: 'bole', name: 'Bole (ቦሌ)', eta: '2 - 3 Hours', feeETB: 150, expressAvailable: true },
  { id: 'kazanchis', name: 'Kazanchis / Kirkos (ካዛንቺስ)', eta: '2 - 3 Hours', feeETB: 150, expressAvailable: true },
  { id: 'piassa', name: 'Piassa / Arada (ፒያሳ)', eta: '3 - 4 Hours', feeETB: 150, expressAvailable: true },
  { id: 'cmc', name: 'CMC & Ayat (ሲኤምሲ / አያት)', eta: '3 - 4 Hours', feeETB: 180, expressAvailable: true },
  { id: 'sarbet', name: 'Sarbet & Bisrate Gabriel (ሳርቤት)', eta: '2 - 3 Hours', feeETB: 150, expressAvailable: true },
  { id: 'gerji', name: 'Gerji & Imperial (ገርጂ)', eta: '2 - 3 Hours', feeETB: 150, expressAvailable: true },
  { id: 'megenagna', name: 'Megenagna / Yeka (መገናኛ)', eta: '2 - 3 Hours', feeETB: 150, expressAvailable: true },
  { id: 'mexico', name: 'Mexico & Lideta (ሜክሲኮ)', eta: '2 - 3 Hours', feeETB: 150, expressAvailable: true },
  { id: 'lebu', name: 'Lebu & Jemo (ለቡ / ጀምኦ)', eta: '3 - 4 Hours', feeETB: 180, expressAvailable: true },
  { id: 'summit', name: 'Summit & Safari (ሰሚት)', eta: '3 - 5 Hours', feeETB: 180, expressAvailable: true },
];

const REGIONAL_CITIES: DeliveryZoneConfig[] = [
  { id: 'hawassa', name: 'Hawassa (ሐዋሳ)', eta: '24 - 48 Hours (Selam Bus / Post)', feeETB: 350 },
  { id: 'adama', name: 'Adama / Nazret (አዳማ)', eta: '24 Hours (Express Shuttle)', feeETB: 280 },
  { id: 'bahirdar', name: 'Bahir Dar (ባሕር ዳር)', eta: '48 Hours (Air Express / Bus)', feeETB: 380 },
  { id: 'diredawa', name: 'Dire Dawa (ድሬ ዳዋ)', eta: '24 - 48 Hours (Train / Post)', feeETB: 350 },
  { id: 'gondar', name: 'Gondar (ጎንደር)', eta: '48 Hours', feeETB: 400 },
  { id: 'jimma', name: 'Jimma (ጅማ)', eta: '48 Hours', feeETB: 380 },
];

const PROHIBITED_LISTING_PATTERNS: RegExp[] = [
  /\b(firearm|handgun|rifle|ammunition|explosive|grenade|dynamite|c4)\b/i,
  /\b(cocaine|heroin|fentanyl|methamphetamine|lsd|ecstasy|illicit\s+drug)\b/i,
  /\b(cyanide|sarin|ricin|hazardous\s+toxin)\b/i,
  /\b(counterfeit\s+currency|stolen\s+card|credit\s+card\s+dump)\b/i,
];

const PHYSICAL_PRODUCT_EXCLUDE = new Set<ProductType>([
  'digital',
  'lecture',
  'video',
  'music',
  'ticket',
  'service',
]);

// ---------------------------------------------------------------------------
// Core Server Business Engines (Native Ethiopian Birr / ETB)
// ---------------------------------------------------------------------------

export function isValidRank(value: unknown): value is RankTier {
  return typeof value === 'string' && (VALID_RANKS as string[]).includes(value);
}

export function isPhysicalProductType(type: ProductType): boolean {
  return !PHYSICAL_PRODUCT_EXCLUDE.has(type);
}

export function calculateCommissionSplit(
  totalCents: number,
  rank: RankTier = 'Diamond'
): CommissionSplit {
  if (!Number.isSafeInteger(totalCents) || totalCents <= 0) {
    throw new Error('A positive safe-integer cent total is required.');
  }

  const rates = getRankTierRates(rank);
  const platformFeeCents = Math.round(totalCents * PLATFORM_FEE_RATE);
  const tierCommissionCents = rates.map(rate => Math.round(totalCents * rate));
  const directCommissionCents = tierCommissionCents[0] ?? 0;
  const distributedCents = tierCommissionCents.reduce((sum, amount) => sum + amount, 0);
  const sellerProceedsCents = totalCents - platformFeeCents - distributedCents;

  return {
    totalCents,
    platformFeeCents,
    directCommissionCents,
    tierCommissionCents,
    sellerProceedsCents,
  };
}

export function getPublicCommerceConfig() {
  return {
    freeDeliveryThresholdETB: FREE_DELIVERY_THRESHOLD_ETB,
    standardDeliveryFeeETB: STANDARD_COURIER_FEE_ETB,
    loyaltyRate: LOYALTY_POINTS_RATE,
    rateSummary: {
      platformFeePercent: Number((PLATFORM_FEE_RATE * 100).toFixed(2)),
      affiliatePoolPercent: Number((AFFILIATE_POOL_RATE * 100).toFixed(2)),
      sellerProceedsPercent: Number((SELLER_PROCEEDS_RATE * 100).toFixed(2)),
      directTierPercent: Number((COMMISSION_TIER_RATES[0] * 100).toFixed(2)),
      tier2Percent: Number((COMMISSION_TIER_RATES[1] * 100).toFixed(2)),
    },
    ranks: SERVER_RANKS_CONFIG,
    addisSubcities: ADDIS_SUBCITIES,
    regionalCities: REGIONAL_CITIES,
  };
}

export function etbToSantim(etb: number): number {
  if (!Number.isFinite(etb)) return 0;
  return Math.max(0, Math.round(etb * 100));
}

export function santimToEtb(santim: number): number {
  if (!Number.isFinite(santim)) return 0;
  return Number((Math.round(santim) / 100).toFixed(2));
}

export function allocateDiscountSantim(lineSantimTotals: number[], totalDiscountSantim: number): number[] {
  const sum = lineSantimTotals.reduce((acc, v) => acc + Math.max(0, Math.round(v)), 0);
  if (sum <= 0 || totalDiscountSantim <= 0) {
    return lineSantimTotals.map(() => 0);
  }
  const capped = Math.min(sum, Math.round(totalDiscountSantim));
  const allocations = lineSantimTotals.map(v => Math.floor((Math.max(0, Math.round(v)) * capped) / sum));
  let remainder = capped - allocations.reduce((acc, v) => acc + v, 0);
  let idx = 0;
  while (remainder > 0 && allocations.length > 0) {
    if (allocations[idx] < lineSantimTotals[idx]) {
      allocations[idx] += 1;
      remainder -= 1;
    }
    idx = (idx + 1) % allocations.length;
    if (idx === 0 && remainder > 0 && allocations.every((a, i) => a >= lineSantimTotals[i])) break;
  }
  return allocations;
}

export function isValidEthiopianPhone(rawPhone?: string): boolean {
  if (!rawPhone || !rawPhone.trim()) return true;
  const compact = rawPhone.replace(/[\s()-]/g, '');
  return /^(\+?251|0)?[79]\d{8}$/.test(compact);
}

export function sanitizeHandle(rawHandle?: string): string | undefined {
  if (!rawHandle) return undefined;
  const cleaned = rawHandle.trim().replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 40);
  return cleaned || undefined;
}

export function sanitizeMediaUrl(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 500_000) return undefined;
  if (/unsplash\.com|picsum\.photos/i.test(trimmed)) return undefined;
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('./assets/')) {
    return trimmed.length <= 2_000 ? trimmed : undefined;
  }
  if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  // Web addresses are short; a huge one would only bloat receipts, saved orders and the replay cache.
  if (trimmed.length > 2_000) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function validatePromoVoucher(
  rawCode: string,
  subtotalETB: number,
  options?: { consume?: boolean }
) {
  const code = rawCode.trim().toUpperCase();
  if (!code || code.length > 32) {
    return { valid: false as const, reason: 'invalid_code' as const };
  }

  const found = SERVER_PROMO_VOUCHERS[code];
  if (!found) {
    return { valid: false as const, reason: 'invalid_code' as const };
  }

  if (new Date() > new Date(found.expiresAt) || found.usedCount >= found.maxUses) {
    return { valid: false as const, reason: 'expired_or_exhausted' as const };
  }

  if (!Number.isFinite(subtotalETB) || subtotalETB < found.minOrderETB) {
    return {
      valid: false as const,
      reason: 'min_order_not_met' as const,
      minOrderETB: found.minOrderETB,
    };
  }

  if (options?.consume) {
    found.usedCount += 1;
  }

  const terms: VoucherTerms = {
    discountETB: found.discountETB,
    discountPercent: found.discountPercent,
    maxDiscountETB: found.maxDiscountETB,
  };

  return {
    valid: true as const,
    code,
    discountETB: calculateVoucherDiscountETB(terms, subtotalETB),
    terms,
    minOrderETB: found.minOrderETB,
    label: found.label,
  };
}

export function calculateDeliveryQuote(params: {
  /** Every physical item in the order comes from a listing that promises free delivery. */
  sellerPaysDelivery?: boolean;
  zoneId?: string;
  subtotalETB: number;
  hasPhysicalItems?: boolean;
}) {
  const subtotalETB = Math.max(0, Number.isFinite(params.subtotalETB) ? params.subtotalETB : 0);
  const hasPhysical = params.hasPhysicalItems !== false;

  const zone =
    ADDIS_SUBCITIES.find(z => z.id === params.zoneId || z.name === params.zoneId) ||
    REGIONAL_CITIES.find(z => z.id === params.zoneId || z.name === params.zoneId) ||
    ADDIS_SUBCITIES[0];

  if (!hasPhysical) {
    return {
      zoneId: zone.id,
      zoneName: zone.name,
      eta: 'Instant Digital Access',
      baseFeeETB: 0,
      deliveryFeeETB: 0,
      isFreeDelivery: true,
      freeThresholdETB: FREE_DELIVERY_THRESHOLD_ETB,
    };
  }

  const isFreeDelivery = params.sellerPaysDelivery === true || subtotalETB >= FREE_DELIVERY_THRESHOLD_ETB;
  return {
    zoneId: zone.id,
    zoneName: zone.name,
    eta: zone.eta,
    baseFeeETB: zone.feeETB,
    deliveryFeeETB: isFreeDelivery ? 0 : zone.feeETB,
    isFreeDelivery,
    freeThresholdETB: FREE_DELIVERY_THRESHOLD_ETB,
  };
}

export function calculateEthiopianTaxBreakdown(amountETB: number, whtRatePercent = 0) {
  const grossETB = Math.max(0, Number.isFinite(amountETB) ? amountETB : 0);
  const platformFeePercent = PLATFORM_FEE_RATE * 100;
  const platformFeeETB = grossETB * PLATFORM_FEE_RATE;
  const tier1CommissionPercent = COMMISSION_TIER_RATES[0] * 100;
  const tier1CommissionETB = grossETB * COMMISSION_TIER_RATES[0];
  const uplinePoolRate = COMMISSION_TIER_RATES.slice(1).reduce((sum, rate) => sum + rate, 0);
  const uplinePoolPercent = uplinePoolRate * 100;
  const uplinePoolETB = grossETB * uplinePoolRate;
  const totalAffiliatePoolPercent = AFFILIATE_POOL_RATE * 100;
  const totalAffiliatePoolETB = grossETB * AFFILIATE_POOL_RATE;
  const sellerBasePercent = SELLER_PROCEEDS_RATE * 100;
  const sellerGrossETB = grossETB * SELLER_PROCEEDS_RATE;
  const safeWithholdingRate = Number.isFinite(whtRatePercent)
    ? Math.max(0, Math.min(100, whtRatePercent))
    : 0;
  const whtTaxETB = sellerGrossETB * (safeWithholdingRate / 100);
  const netPayableToSellerETB = sellerGrossETB - whtTaxETB;

  return {
    grossETB,
    platformFeePercent,
    platformFeeETB,
    tier1CommissionPercent,
    tier1CommissionETB,
    uplinePoolPercent,
    uplinePoolETB,
    totalAffiliatePoolPercent,
    totalAffiliatePoolETB,
    sellerBasePercent,
    sellerGrossETB,
    sellerNetETB: netPayableToSellerETB,
    netPayableToSellerETB,
    whtRatePercent: safeWithholdingRate,
    whtTaxETB,
  };
}

export function calculateTaxScenario(params: {
  inputAmount: number;
  taxRateMode: 20 | 2;
}) {
  const grossETB = Number.isFinite(params.inputAmount) && params.inputAmount >= 0 ? params.inputAmount : 0;
  const whtTaxRate = params.taxRateMode === 2 ? 2 : 20;
  const whtTaxETB = grossETB * (whtTaxRate / 100);
  const netLiquidPayoutETB = grossETB - whtTaxETB;
  const differenceBetweenExamplesETB = grossETB * 0.2 - grossETB * 0.02;

  return {
    grossETB,
    whtTaxRate,
    whtTaxETB,
    netLiquidPayoutETB,
    differenceBetweenExamplesETB,
  };
}

export function previewCommissionArchitecture(params: {
  saleAmountETB: number;
  taxWithholdingRate?: number;
  rank?: RankTier;
}) {
  const saleAmountETB = Math.max(1, Number.isFinite(params.saleAmountETB) ? params.saleAmountETB : 3000);
  const taxWithholdingRate = Number.isFinite(params.taxWithholdingRate)
    ? Math.max(0, Math.min(100, params.taxWithholdingRate as number))
    : 0;
  const rank = isValidRank(params.rank) ? params.rank : 'Diamond';
  const activeRates = getRankTierRates(rank);

  const uplineTiers = activeRates.map((rate, index) => {
    const grossAmount = saleAmountETB * rate;
    const taxWithheld = grossAmount * (taxWithholdingRate / 100);
    const netPayout = grossAmount - taxWithheld;
    return {
      tierNum: index + 1,
      ratePercent: (rate * 100).toFixed(3),
      rateDec: rate,
      grossAmount,
      taxWithheld,
      netPayout,
    };
  });

  const totalUplinePoolETB = activeRates.reduce((sum, r) => sum + saleAmountETB * r, 0);
  const platformFeeETB = saleAmountETB * PLATFORM_FEE_RATE;
  const sellerBaseProceedsETB = saleAmountETB - platformFeeETB - totalUplinePoolETB;

  return {
    saleAmountETB,
    taxWithholdingRate,
    platformFeePercent: PLATFORM_FEE_RATE * 100,
    affiliatePoolPercent: AFFILIATE_POOL_RATE * 100,
    sellerProceedsPercent: SELLER_PROCEEDS_RATE * 100,
    totalUplinePoolETB,
    platformFeeETB,
    sellerBaseProceedsETB,
    uplineTiers,
  };
}

export function calculateUnilevelScenario(params: {
  directRecruits: number;
  duplicationFactor: number;
  monthlyVolumePerMemberETB: number;
  customRatesPercent?: number[];
  presetKey?: 'halving' | 'stepDown' | 'balanced';
}) {
  const PRESET_MAP: Record<'halving' | 'stepDown' | 'balanced', number[]> = {
    halving: COMMISSION_TIER_RATES.map(r => r * 100),
    stepDown: [10, 6, 3, 2, 1.5, 1, 1.266],
    balanced: [10, 4, 3.5, 2.5, 2, 1.5, 1.266],
  };

  let activePercentRates: number[];
  if (params.presetKey && PRESET_MAP[params.presetKey]) {
    activePercentRates = [...PRESET_MAP[params.presetKey]];
  } else if (Array.isArray(params.customRatesPercent) && params.customRatesPercent.length === 7) {
    // Enforce max affiliate pool cap server-side
    const capPercent = AFFILIATE_POOL_RATE * 100;
    let remaining = capPercent;
    activePercentRates = params.customRatesPercent.map(raw => {
      const cleaned = Number.isFinite(raw) ? Math.max(0, raw) : 0;
      const clamped = Math.min(remaining, cleaned);
      remaining = Math.max(0, remaining - clamped);
      return Number(clamped.toFixed(4));
    });
  } else {
    activePercentRates = [...PRESET_MAP.halving];
  }

  const direct = Math.max(1, Math.min(50, Math.round(params.directRecruits || 4)));
  const dup = Math.max(1, Math.min(10, Number(params.duplicationFactor) || 3));
  const monthlyVol = Math.max(100, Math.min(10_000_000, Number(params.monthlyVolumePerMemberETB) || 5000));

  let totalMembers = 0;
  let totalMonthlyCommissions = 0;
  let totalMonthlyVolume = 0;

  const levels = activePercentRates.map((pct, idx) => {
    const level = idx + 1;
    const membersCount = level === 1 ? direct : Math.round(direct * Math.pow(dup, level - 1));
    totalMembers += membersCount;
    const levelVolume = membersCount * monthlyVol;
    const commissionAmount = levelVolume * (pct / 100);
    totalMonthlyVolume += levelVolume;
    totalMonthlyCommissions += commissionAmount;
    return {
      level,
      ratePercent: pct,
      membersCount,
      levelVolume,
      commissionAmount,
    };
  });

  const totalUplinePoolPercent = activePercentRates.reduce((a, b) => a + b, 0);
  const platformFeePercent = PLATFORM_FEE_RATE * 100;
  const sellerNetMarginPercent = Math.max(0, 100 - (platformFeePercent + totalUplinePoolPercent));

  return {
    levelRates: activePercentRates,
    totalUplinePoolPercent,
    platformFeePercent,
    sellerNetMarginPercent,
    affiliatePoolCapPercent: AFFILIATE_POOL_RATE * 100,
    levels,
    totalMembers,
    totalMonthlyCommissions,
    totalAnnualCommissions: totalMonthlyCommissions * 12,
    totalMonthlyVolume,
  };
}

export function calculateNetworkRevenueProjection(params: {
  directRecruits: number;
  duplicationFactor: number;
  monthlyVolumePerMemberETB: number;
  personalRetailSalesETB: number;
  illustrativeWithholdingRate: number;
}) {
  const direct = Math.max(1, Math.min(50, Math.round(params.directRecruits || 5)));
  const dup = Math.max(1, Math.min(10, Number(params.duplicationFactor) || 3));
  const volPerMemberETB = Math.max(0, Math.min(10_000_000, Number(params.monthlyVolumePerMemberETB) || 0));
  const personalVolETB = Math.max(0, Math.min(10_000_000, Number(params.personalRetailSalesETB) || 0));
  const whtRate = Math.max(0, Math.min(100, Number(params.illustrativeWithholdingRate) || 0));

  const personalRetailProceedsETB = personalVolETB * SELLER_PROCEEDS_RATE;
  let totalTeamMembers = 0;
  let totalMonthlyOverrideETB = 0;
  let totalTeamVolumeETB = personalVolETB;

  const tierBreakdown = COMMISSION_TIER_RATES.map((rate, idx) => {
    const tier = idx + 1;
    const memberCount = tier === 1 ? direct : Math.round(direct * Math.pow(dup, tier - 1));
    totalTeamMembers += memberCount;
    const tierVolumeETB = memberCount * volPerMemberETB;
    totalTeamVolumeETB += tierVolumeETB;
    const commissionETB = tierVolumeETB * rate;
    totalMonthlyOverrideETB += commissionETB;

    return {
      tier,
      ratePercent: (rate * 100).toFixed(3),
      memberCount,
      tierVolumeETB,
      commissionETB,
    };
  });

  const grossMonthlyIncomeETB = personalRetailProceedsETB + totalMonthlyOverrideETB;
  const grossAnnualIncomeETB = grossMonthlyIncomeETB * 12;
  const monthlyTaxWithheldETB = grossMonthlyIncomeETB * (whtRate / 100);
  const netTakeHomeMonthlyETB = grossMonthlyIncomeETB - monthlyTaxWithheldETB;
  const netTakeHomeAnnualETB = netTakeHomeMonthlyETB * 12;

  const projectedRankDefinition =
    SERVER_RANKS_CONFIG.slice()
      .reverse()
      .find(rank => personalVolETB >= rank.pvThreshold && totalTeamVolumeETB >= rank.gvThreshold) ||
    SERVER_RANKS_CONFIG[0];

  return {
    platformFeePercent: (PLATFORM_FEE_RATE * 100).toFixed(2),
    sellerProceedsPercent: (SELLER_PROCEEDS_RATE * 100).toFixed(3),
    tierBreakdown,
    totalTeamMembers,
    totalTeamVolumeETB,
    totalMonthlyOverrideETB,
    personalRetailProceedsETB,
    grossMonthlyIncomeETB,
    grossAnnualIncomeETB,
    monthlyTaxWithheldETB,
    netTakeHomeMonthlyETB,
    netTakeHomeAnnualETB,
    projectedRank: projectedRankDefinition.name,
  };
}

export function previewProductPricing(priceETB: number) {
  const safePrice = Math.max(1, Math.min(100_000_000, Number.isFinite(priceETB) ? priceETB : 1));
  const priceSantim = Math.max(100, Math.round(safePrice * 100));
  const split = calculateCommissionSplit(priceSantim, 'Diamond');
  return {
    priceETB: Number(safePrice.toFixed(2)),
    pvPoints: Math.round(safePrice * PRODUCT_PV_MULTIPLIER),
    loyaltyRewardETB: Math.round(safePrice * LOYALTY_POINTS_RATE),
    platformFeeETB: santimToEtb(split.platformFeeCents),
    affiliatePoolETB: santimToEtb(split.tierCommissionCents.reduce((s, c) => s + c, 0)),
    sellerNetETB: santimToEtb(split.sellerProceedsCents),
    tier1ETB: santimToEtb(split.tierCommissionCents[0] ?? 0),
    tier2ETB: santimToEtb(split.tierCommissionCents[1] ?? 0),
    rates: {
      platformFeePercent: Number((PLATFORM_FEE_RATE * 100).toFixed(2)),
      affiliatePoolPercent: Number((AFFILIATE_POOL_RATE * 100).toFixed(2)),
      sellerNetPercent: Number((SELLER_PROCEEDS_RATE * 100).toFixed(2)),
      tier1Percent: Number((COMMISSION_TIER_RATES[0] * 100).toFixed(2)),
      tier2Percent: Number((COMMISSION_TIER_RATES[1] * 100).toFixed(2)),
    },
  };
}

export function validateAndScreenListing(input: {
  name: string;
  description?: string;
  priceETB: number;
  productType: ProductType;
  category: ProductCategory;
  inStock: number;
  safetyCertified: boolean;
}) {
  const cleanName = input.name.trim().slice(0, 200);
  const cleanDescription = (input.description || '').trim().slice(0, 5000);

  if (!cleanName) {
    return { valid: false as const, error: 'A listing title is required.' };
  }
  if (!input.safetyCertified) {
    return { valid: false as const, error: 'Safety certification confirmation is required.' };
  }
  // Same ceiling as the Firestore rules for products, so a screened listing can always be saved.
  if (!Number.isFinite(input.priceETB) || input.priceETB < 1 || input.priceETB > 10_000_000) {
    return { valid: false as const, error: 'Price must be between 1 Br and 10,000,000 Br.' };
  }
  if (!Number.isFinite(input.inStock) || input.inStock < 0 || input.inStock > 1_000_000) {
    return { valid: false as const, error: 'Inventory quantity is out of range.' };
  }

  const combinedText = `${cleanName}\n${cleanDescription}`;
  for (const pattern of PROHIBITED_LISTING_PATTERNS) {
    if (pattern.test(combinedText)) {
      return {
        valid: false as const,
        error: 'Listing rejected by safety screening: prohibited or hazardous items are not permitted.',
      };
    }
  }

  const pricing = previewProductPricing(input.priceETB);
  return {
    valid: true as const,
    listingId: `prod_${Date.now()}_${randomBytes(4).toString('hex')}`,
    pvPoints: pricing.pvPoints,
    commissionRate: Number(AFFILIATE_POOL_RATE.toFixed(5)),
    isHarmfulScreened: true,
    verificationStatus: 'pending_review' as const,
    pricing,
  };
}

// ---------------------------------------------------------------------------
// Server-Side Cryptographic Signing & PII Masking
// ---------------------------------------------------------------------------

export function generateServerTxHash(): string {
  return `0x${randomBytes(32).toString('hex')}`;
}

export function generateServerOrderId(): string {
  return `ORD-ET-${randomUUID().slice(0, 8).toUpperCase()}`;
}

export function signAuditDigest(payload: Record<string, unknown>): string {
  const hmac = createHmac('sha256', getAuditSigningSalt())
    .update(JSON.stringify(payload))
    .digest('hex');
  return `HMAC-SHA256:${hmac}`;
}

export function signSnapshotChecksum(payload: Record<string, unknown>): {
  snapshotHash: string;
  signedAt: string;
} {
  const signedAt = new Date().toISOString();
  const snapshotHash = createHmac('sha256', getAuditSigningSalt())
    .update(JSON.stringify(payload))
    .digest('hex');
  return { snapshotHash, signedAt };
}

function maskIdentifier(raw?: string): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.trim();
  if (!cleaned) return undefined;
  if (cleaned.length <= 4) return '****';
  return `${'*'.repeat(Math.max(4, cleaned.length - 4))}${cleaned.slice(-4)}`;
}

export function sanitizeAndSignKycSubmission(input: {
  fullName: string;
  idType: KYCData['idType'];
  idNumber?: string;
  country: string;
  residentialAddress: string;
  taxIdOrTin?: string;
  dateOfBirth?: string;
  hasDocumentUpload?: boolean;
  hasSelfieUpload?: boolean;
  actorUid?: string | null;
}) {
  const fullName = input.fullName.trim().slice(0, 120);
  const country = input.country.trim().slice(0, 80);
  const residentialAddress = input.residentialAddress.trim().slice(0, 200);
  const allowedIdTypes: KYCData['idType'][] = ['passport', 'national_id', 'fayda_id', 'kebele_id', 'drivers_license'];
  const idType = allowedIdTypes.includes(input.idType) ? input.idType : 'fayda_id';

  if (!fullName || !country) {
    throw new Error('Legal name and country are required.');
  }

  const submittedAt = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const maskedIdNumber = maskIdentifier(input.idNumber);
  const maskedTin = maskIdentifier(input.taxIdOrTin);

  // One-way salted digest of sensitive identifiers so PII itself never persists client-side
  const complianceDigest = createHash('sha256')
    .update(`${getAuditSigningSalt()}|${input.actorUid || 'guest'}|${idType}|${input.idNumber || ''}|${input.taxIdOrTin || ''}`)
    .digest('hex')
    .slice(0, 24);

  const sanitizedKycData: KYCData = {
    fullName,
    idType,
    idNumber: maskedIdNumber,
    country,
    residentialAddress,
    taxIdOrTin: maskedTin,
    faydaFinNumber: maskedIdNumber,
    dateOfBirth: input.dateOfBirth ? input.dateOfBirth.slice(0, 20) : undefined,
    complianceTier: 'Demo details submitted; identity not verified',
    submittedAt,
  };

  return {
    success: true as const,
    simulated: true as const,
    kycStatus: 'pending_submission' as const,
    complianceDigest: `KYC-${complianceDigest}`,
    hasDocumentsAttached: Boolean(input.hasDocumentUpload && input.hasSelfieUpload),
    kycData: sanitizedKycData,
  };
}

export function generateSimulatedLedgerEntry(simType: 'direct' | 'override') {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const timestamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

  const isOverride = simType === 'override';
  const baseSaleETB = 15000;
  const rate = isOverride ? COMMISSION_TIER_RATES[1] : COMMISSION_TIER_RATES[0];
  const amount = Number((baseSaleETB * rate).toFixed(2));
  const id = `tx_sim_${Date.now()}_${randomBytes(3).toString('hex')}`;
  const txHash = generateServerTxHash();

  return {
    id,
    timestamp,
    type: isOverride ? ('tier_override' as const) : ('direct_sale' as const),
    tierLevel: isOverride ? (2 as const) : (1 as const),
    downlineName: isOverride ? 'Marcus Sterling' : undefined,
    buyerName: isOverride ? 'Bethlehem Haile' : 'Amanuel Tefera (Addis Ababa)',
    productName: isOverride ? 'AeroVolt Solar Kit (Tier 2 Referral)' : 'Demo Mastermind Lecture Seat',
    amount,
    status: 'completed' as const,
    txHash,
  };
}

// ---------------------------------------------------------------------------
// Authoritative Checkout Execution (prices, fees, promo, commissions, hashes)
// ---------------------------------------------------------------------------

export function processServerCheckout(params: {
  cart: Array<{
    product: {
      id?: string;
      name?: string;
      productType?: ProductType;
      price: number;
      pvPoints: number;
      imageUrl?: string;
      freeDelivery?: boolean;
    };
    quantity: number;
  }>;
  buyerName?: string;
  buyerPhone?: string;
  deliverySubcity?: string;
  deliveryAddress?: string;
  paymentGateway?: CustomerOrder['paymentGateway'];
  voucherCode?: string;
  affiliateRank?: RankTier;
  recommenderHandle?: string;
}) {
  const rank = params.affiliateRank && isValidRank(params.affiliateRank)
    ? params.affiliateRank
    : 'Diamond';

  if (params.buyerPhone && !isValidEthiopianPhone(params.buyerPhone)) {
    throw new Error('Phone number must be a valid Ethiopian mobile number (e.g. +251 91 123 4567 or 0911234567).');
  }

  const lineSantimTotals = params.cart.map(item =>
    // Round the unit price first, so every line equals its displayed unit price × quantity.
    etbToSantim(item.product.price) * item.quantity
  );
  const subtotalSantim = lineSantimTotals.reduce((sum, s) => sum + s, 0);
  const subtotalETB = santimToEtb(subtotalSantim);
  const totalPV = params.cart.reduce(
    (sum, item) => sum + Math.round(item.product.price * PRODUCT_PV_MULTIPLIER) * item.quantity,
    0
  );

  if (!Number.isSafeInteger(subtotalSantim) || subtotalSantim <= 0 || !Number.isFinite(totalPV) || totalPV < 0) {
    throw new Error('Cart total is invalid.');
  }

  const hasPhysicalItems = params.cart.some(i =>
    isPhysicalProductType((i.product.productType || 'physical') as ProductType)
  );

  const deliveryQuote = calculateDeliveryQuote({
    zoneId: params.deliverySubcity,
    subtotalETB,
    hasPhysicalItems,
    sellerPaysDelivery: params.cart
      .filter(i => isPhysicalProductType((i.product.productType || 'physical') as ProductType))
      .every(i => i.product.freeDelivery === true),
  });
  const deliveryFeeSantim = etbToSantim(deliveryQuote.deliveryFeeETB);

  const voucherResult = params.voucherCode
    ? validatePromoVoucher(params.voucherCode, subtotalETB, { consume: true })
    : null;
  if (voucherResult && !voucherResult.valid) {
    // Never charge a different total than the buyer agreed to.
    throw new Error(
      voucherResult.reason === 'min_order_not_met'
        ? 'Your order is below the minimum for this voucher. Remove the voucher and try again.'
        : 'This voucher is no longer valid. Remove the voucher and try again.'
    );
  }
  const rawDiscountETB = voucherResult?.valid ? voucherResult.discountETB : 0;
  const discountSantim = Math.min(subtotalSantim, etbToSantim(rawDiscountETB));
  const discountETB = santimToEtb(discountSantim);

  const totalSantim = Math.max(0, subtotalSantim + deliveryFeeSantim - discountSantim);
  const totalETB = santimToEtb(totalSantim);
  const netMerchandiseSantim = Math.max(0, subtotalSantim - discountSantim);

  // Rewards & loyalty exclude delivery fee
  const loyaltyPointsEarned = Math.round(santimToEtb(netMerchandiseSantim) * LOYALTY_POINTS_RATE);

  const merchandiseETBSantim = Math.max(1, netMerchandiseSantim);
  const splitETB = calculateCommissionSplit(merchandiseETBSantim, rank);
  const tierCommissionsETB = splitETB.tierCommissionCents.slice(1);
  const platformFeeETB = santimToEtb(splitETB.platformFeeCents);
  const tier1CommissionETB = santimToEtb(splitETB.directCommissionCents);
  const uplineOverridesETB = santimToEtb(tierCommissionsETB.reduce((s, c) => s + c, 0));
  const sellerNetETB = santimToEtb(splitETB.sellerProceedsCents);

  const orderId = generateServerOrderId();
  const txHash = generateServerTxHash();
  const timestampIso = new Date().toISOString();

  const allowedGateways: CustomerOrder['paymentGateway'][] = [
    'telebirr',
    'cbe_birr',
    'cbe_bank',
    'boa_bank',
    'awash_bank',
    'card',
  ];
  const gateway: CustomerOrder['paymentGateway'] =
    params.paymentGateway && allowedGateways.includes(params.paymentGateway)
      ? params.paymentGateway
      : 'telebirr';

  const cleanBuyerName = (params.buyerName || 'Yonas T.').trim().slice(0, 120) || 'Yonas T.';
  const cleanBuyerPhone = (params.buyerPhone || '+251 91 123 4567').trim().slice(0, 40) || '+251 91 123 4567';
  const cleanAddress = (params.deliveryAddress || 'Bole, Addis Ababa').trim().slice(0, 200) || 'Bole, Addis Ababa';
  const recommenderHandle = sanitizeHandle(params.recommenderHandle);
  const isRegionalHub = REGIONAL_CITIES.some(z => z.id === deliveryQuote.zoneId);
  const resolvedCity = isRegionalHub ? deliveryQuote.zoneName.split('(')[0].trim() : 'Addis Ababa';

  const santimBreakdown = {
    subtotalSantim,
    discountSantim,
    deliveryFeeSantim,
    totalSantim,
  };

  const orderItems: CustomerOrderItem[] = params.cart.map(i => {
    // Inline photos (data: URLs, up to ~500 kB each) are not echoed back: the receipt is
    // kept in the idempotency cache and in the buyer's localStorage, and large inline
    // images there let anyone fill server memory or the buyer's storage quota.
    const imageUrl = sanitizeMediaUrl(i.product.imageUrl);
    return {
      productId: (i.product.id || 'item').slice(0, 128),
      name: (i.product.name || 'Marketplace Item').slice(0, 200),
      productType: (i.product.productType || 'physical') as ProductType,
      quantity: i.quantity,
      priceETB: Number(i.product.price.toFixed(2)),
      imageUrl: imageUrl && !imageUrl.startsWith('data:') ? imageUrl : undefined,
    };
  });

  const order: CustomerOrder = {
    id: orderId,
    txHash,
    timestamp: 'Today, ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    customerName: cleanBuyerName,
    customerPhone: cleanBuyerPhone,
    deliveryCity: resolvedCity,
    deliverySubcity: deliveryQuote.zoneName,
    deliveryAddress: cleanAddress,
    deliveryMethod: hasPhysicalItems ? 'express_moto' : 'instant_digital',
    paymentGateway: gateway,
    status: 'confirmed',
    items: orderItems,
    subtotalETB,
    deliveryFeeETB: deliveryQuote.deliveryFeeETB,
    discountETB,
    totalETB,
    loyaltyPointsEarned,
    estimatedDelivery: hasPhysicalItems
      ? `Arriving in ${deliveryQuote.eta} via ${isRegionalHub ? 'Regional Partner Courier' : 'Addis Express Moto'} (${deliveryQuote.zoneName})`
      : 'Instant Access granted via Telegram & SMS',
    courierName: hasPhysicalItems ? (isRegionalHub ? 'Regional Courier Dispatch' : 'Addis Moto Express Rider #18') : 'Ter-Ter Instant Delivery Vault',
    courierPhone: hasPhysicalItems ? '+251 91 445 8899' : undefined,
    courierVehicle: hasPhysicalItems ? 'Moto TVS 160 (Plate: 3-B1102)' : undefined,
    ...(recommenderHandle ? { recommenderHandle } : {}),
    commissionRank: rank,
    santimBreakdown,
  };

  const auditDigest = signAuditDigest({
    orderId,
    subtotalETB,
    deliveryFeeETB: deliveryQuote.deliveryFeeETB,
    discountETB,
    totalETB,
    txHash,
    timestampIso,
    recommenderHandle: recommenderHandle || null,
  });

  return {
    success: true as const,
    simulated: true as const,
    orderId,
    txHash,
    auditDigest,
    totalAmount: totalETB,
    totalPV,
    subtotalETB,
    deliveryFeeETB: deliveryQuote.deliveryFeeETB,
    discountETB,
    totalETB,
    loyaltyPointsEarned,
    appliedVoucher: voucherResult?.valid ? voucherResult.code : null,
    recommenderHandle: recommenderHandle || null,
    santimBreakdown,
    commissionsDistributed: {
      platformFee: platformFeeETB,
      directAffiliate: tier1CommissionETB,
      tier2Sponsor: santimToEtb(tierCommissionsETB[0] ?? 0),
      tier3Sponsor: santimToEtb(tierCommissionsETB[1] ?? 0),
      tier4Sponsor: santimToEtb(tierCommissionsETB[2] ?? 0),
      tier5Sponsor: santimToEtb(tierCommissionsETB[3] ?? 0),
      tier6Sponsor: santimToEtb(tierCommissionsETB[4] ?? 0),
      tier7Sponsor: santimToEtb(tierCommissionsETB[5] ?? 0),
      sellerNetProceeds: sellerNetETB,
    },
    etbSplit: {
      platformFeeETB,
      tier1CommissionETB,
      uplineOverridesETB,
      sellerNetETB,
      effectiveDirectPct: (tier1CommissionETB / Math.max(0.01, subtotalETB)) * 100,
      effectiveUplinePct: (uplineOverridesETB / Math.max(0.01, subtotalETB)) * 100,
      effectiveSellerPct: (sellerNetETB / Math.max(0.01, subtotalETB)) * 100,
    },
    commissionTiers: splitETB.tierCommissionCents.map((cents, index) => ({
      level: index + 1,
      amount: santimToEtb(cents),
    })),
    order,
    message: 'Checkout simulation completed; no payment was collected and no commissions were transferred.',
  };
}

// ---------------------------------------------------------------------------
// Partial Refund, Coupon Clawback & Commission Reversal Preview (Santim Integer Math)
// ---------------------------------------------------------------------------

export function previewPartialRefundAndClawback(params: {
  order: CustomerOrder;
  unitsToRefund: number;
  /** Which order line the units come from. Only needed for part of a multi-item order. */
  productId?: string;
  reason?: string;
}): RefundBreakdownSantim {
  const { order } = params;
  const safeItems = Array.isArray(order.items) ? order.items : [];
  const totalUnits = Math.max(
    1,
    safeItems.reduce(
      (sum, item) =>
        sum +
        Math.max(
          1,
          Math.round(typeof item?.quantity === 'number' && Number.isFinite(item.quantity) ? item.quantity : 1)
        ),
      0
    )
  );
  const refundUnits = params.unitsToRefund;
  if (!Number.isSafeInteger(refundUnits) || refundUnits < 1 || refundUnits > totalUnits) {
    throw new Error('Choose how many units to refund, up to the number ordered.');
  }
  const isFinalUnitRefund = refundUnits === totalUnits;
  // A partial refund is priced from the item being returned, not an average across the order.
  const refundLine = isFinalUnitRefund
    ? undefined
    : params.productId
      ? safeItems.find(item => item.productId === params.productId)
      : safeItems.length === 1 ? safeItems[0] : undefined;
  if (!isFinalUnitRefund && !refundLine) {
    throw new Error('Choose which item to refund.');
  }
  if (refundLine && refundUnits > refundLine.quantity) {
    throw new Error('Choose how many units to refund, up to the number ordered.');
  }

  const computedItemsSubtotal = safeItems.reduce((sum, item) => {
    const qty = typeof item?.quantity === 'number' && Number.isFinite(item.quantity) ? Math.max(1, item.quantity) : 1;
    const price = typeof item?.priceETB === 'number' && Number.isFinite(item.priceETB) ? Math.max(0, item.priceETB) : 0;
    return sum + qty * price;
  }, 0);

  const safeSubtotalETB =
    typeof order.subtotalETB === 'number' && Number.isFinite(order.subtotalETB) && order.subtotalETB >= 0
      ? order.subtotalETB
      : computedItemsSubtotal;
  const safeDiscountETB =
    typeof order.discountETB === 'number' && Number.isFinite(order.discountETB) && order.discountETB >= 0
      ? order.discountETB
      : 0;
  const safeDeliveryFeeETB =
    typeof order.deliveryFeeETB === 'number' && Number.isFinite(order.deliveryFeeETB) && order.deliveryFeeETB >= 0
      ? order.deliveryFeeETB
      : 0;
  const safeLoyaltyPoints =
    typeof order.loyaltyPointsEarned === 'number' && Number.isFinite(order.loyaltyPointsEarned) && order.loyaltyPointsEarned >= 0
      ? order.loyaltyPointsEarned
      : 0;

  const rawBreakdownSubtotal = order.santimBreakdown?.subtotalSantim;
  const rawBreakdownDiscount = order.santimBreakdown?.discountSantim;
  const rawBreakdownDelivery = order.santimBreakdown?.deliveryFeeSantim;

  const subtotalSantim =
    typeof rawBreakdownSubtotal === 'number' && Number.isFinite(rawBreakdownSubtotal) && rawBreakdownSubtotal >= 0
      ? Math.round(rawBreakdownSubtotal)
      : etbToSantim(safeSubtotalETB);
  const discountSantim =
    typeof rawBreakdownDiscount === 'number' && Number.isFinite(rawBreakdownDiscount) && rawBreakdownDiscount >= 0
      ? Math.round(rawBreakdownDiscount)
      : etbToSantim(safeDiscountETB);
  const deliveryFeeSantim =
    typeof rawBreakdownDelivery === 'number' && Number.isFinite(rawBreakdownDelivery) && rawBreakdownDelivery >= 0
      ? Math.round(rawBreakdownDelivery)
      : etbToSantim(safeDeliveryFeeETB);

  const unitRefundSantim = isFinalUnitRefund
    ? subtotalSantim
    : Math.min(subtotalSantim, etbToSantim(refundLine?.priceETB ?? 0) * refundUnits);
  // Discount and loyalty are shared out by value, matching how they were earned.
  const refundShare = subtotalSantim > 0 ? unitRefundSantim / subtotalSantim : 0;
  const discountClawbackSantim = isFinalUnitRefund
    ? discountSantim
    : Math.round(discountSantim * refundShare);
  // Courier fee is only refunded when the full/final unit count is returned
  const deliveryFeeRefundSantim = isFinalUnitRefund ? deliveryFeeSantim : 0;

  const totalCustomerRefundSantim = Math.max(
    0,
    unitRefundSantim - discountClawbackSantim + deliveryFeeRefundSantim
  );
  const netMerchandiseRefundSantim = Math.max(0, unitRefundSantim - discountClawbackSantim);

  const loyaltyPointsReversed = isFinalUnitRefund
    ? Math.round(safeLoyaltyPoints)
    : Math.round(safeLoyaltyPoints * refundShare);

  // Reverse exactly what was paid: the rank recorded at checkout decides which tiers earned.
  const commissionRank = isValidRank(order.commissionRank) ? order.commissionRank : 'Diamond';
  const split = calculateCommissionSplit(Math.max(1, netMerchandiseRefundSantim), commissionRank);
  const paidTierCount = RANK_UNLOCKED_TIER_COUNT[commissionRank];
  const commissionClawbackTiers = getRankTierRates(commissionRank).map((rate, idx) => ({
    level: idx + 1,
    ratePercent: Number((rate * 100).toFixed(3)),
    clawbackETB: santimToEtb(split.tierCommissionCents[idx] ?? 0),
  }));
  const commissionClawbackETB = santimToEtb(
    split.tierCommissionCents.reduce((sum, c) => sum + c, 0)
  );
  const sellerDebitETB = santimToEtb(split.sellerProceedsCents);
  const platformFeeReversedETB = santimToEtb(split.platformFeeCents);
  const totalCustomerRefundETB = santimToEtb(totalCustomerRefundSantim);

  const reasonNote = params.reason ? ` (${params.reason})` : '';
  return {
    orderId: typeof order.id === 'string' && order.id ? order.id : 'ORD-PREVIEW',
    unitsRefunded: refundUnits,
    totalUnitsBeforeRefund: totalUnits,
    isFinalUnitRefund,
    unitRefundSantim,
    discountClawbackSantim,
    deliveryFeeRefundSantim,
    totalCustomerRefundSantim,
    totalCustomerRefundETB,
    loyaltyPointsReversed,
    commissionClawbackETB,
    commissionClawbackTiers,
    sellerDebitETB,
    platformFeeReversedETB,
    explanationEn: isFinalUnitRefund
      ? `Full refund${reasonNote}: returns ${totalCustomerRefundETB.toLocaleString()} Br (including courier fee), reverses ${loyaltyPointsReversed} loyalty pts & ${commissionClawbackETB.toLocaleString()} Br across ${paidTierCount} commission tier${paidTierCount === 1 ? '' : 's'}.`
      : `Partial refund (${refundUnits}/${totalUnits} units)${reasonNote}: refunds ${totalCustomerRefundETB.toLocaleString()} Br net of proportional voucher discount; delivery fee retained for delivered units; proportionally claws back ${commissionClawbackETB.toLocaleString()} Br in commissions.`,
    explanationAm: isFinalUnitRefund
      ? `ሙሉ ተመላሽ${reasonNote}፦ ${totalCustomerRefundETB.toLocaleString()} ብር (የመላኪያ ክፍያን ጨምሮ) ይመለሳል፤ ${loyaltyPointsReversed} የታማኝነት ነጥቦችና ${commissionClawbackETB.toLocaleString()} ብር ኮሚሽን ይሰረዛሉ።`
      : `ከፊል ተመላሽ (${refundUnits}/${totalUnits} ዕቃዎች)${reasonNote}፦ ተመጣጣኝ የቅናሽ ኩፖን ተቀንሶ ${totalCustomerRefundETB.toLocaleString()} ብር ይመለሳል፤ የመላኪያ ክፍያ አይመለስም፤ ${commissionClawbackETB.toLocaleString()} ብር ኮሚሽን በተመጣጣኝ ይመለሳል።`,
  };
}

// ---------------------------------------------------------------------------
// Customer-First Circle Organic Recommendation Scorer (zero sponsor-bias)
// ---------------------------------------------------------------------------

export function scoreCircleRecommendations(params: {
  products: ProductItem[];
  profile: CircleProfile;
  limit?: number;
}): CircleRecommendation[] {
  const { products, profile } = params;
  const limit = Math.max(1, Math.min(12, Number.isFinite(params.limit) ? (params.limit as number) : 4));
  if (!profile.optedIn || !Array.isArray(products) || products.length === 0) {
    return [];
  }

  const interests = new Set(profile.interests.map(i => i.toLowerCase().trim()).filter(Boolean));
  const trustedSellers = new Set(profile.trustedSellers.map(s => s.toLowerCase().trim()).filter(Boolean));
  const preferredCity = (profile.preferredCity || '').toLowerCase().trim();

  const validProducts = products.filter(
    (p): p is ProductItem => Boolean(p) && typeof p === 'object' && typeof p.id === 'string' && p.id.length > 0
  );

  const scored = validProducts.map((product) => {
    let score = 0;
    const matchedSignals: string[] = [];

    const safeCategory = typeof product.category === 'string' ? product.category : '';
    const safeName = typeof product.name === 'string' ? product.name : '';
    const safeDescription = typeof product.description === 'string' ? product.description : '';
    const safeSeller = typeof product.sellerName === 'string' ? product.sellerName : '';
    const safeOrigin = typeof product.origin === 'string' ? product.origin : '';
    const safeRating =
      typeof product.rating === 'number' && Number.isFinite(product.rating)
        ? Math.min(5, Math.max(0, product.rating))
        : 4.5;
    const safeReviewCount =
      typeof product.reviewCount === 'number' && Number.isFinite(product.reviewCount)
        ? Math.max(0, Math.round(product.reviewCount))
        : 0;

    const catLower = safeCategory.toLowerCase();
    const textBlob = `${safeName} ${safeDescription} ${safeCategory}`.toLowerCase();
    for (const interest of interests) {
      if (catLower.includes(interest) || textBlob.includes(interest)) {
        score += 12;
        matchedSignals.push(`interest:${interest}`);
        break;
      }
    }

    const sellerLower = safeSeller.toLowerCase();
    if (sellerLower && trustedSellers.has(sellerLower)) {
      score += 8;
      matchedSignals.push(`trusted_seller:${safeSeller}`);
    }

    const originLower = safeOrigin.toLowerCase();
    if (preferredCity && (originLower.includes(preferredCity) || (preferredCity === 'addis ababa' && product.ethiopianMade))) {
      score += 4;
      matchedSignals.push(`origin:${preferredCity}`);
    }

    if (product.safetyCertified) {
      score += 2;
      matchedSignals.push('safety_certified');
    }

    // Bayesian smoothed rating boost (never uses commissionRate or sponsor tier)
    const smoothedRating = ((safeRating * safeReviewCount) + 4.3 * 5) / (safeReviewCount + 5);
    score += Number((smoothedRating * 1.5).toFixed(2));

    const matchedText = matchedSignals.slice(0, 2).join(', ');
    const reasonEn = safeReviewCount === 0
      ? matchedText ? `Matched to your Circle preferences (${matchedText}). No reviews yet.` : 'New listing with no reviews yet; not a paid placement.'
      : matchedSignals.length > 0
        ? `Matched to your Circle preferences (${matchedText}) and rated ${safeRating.toFixed(1)}★ by buyers.`
        : `High customer satisfaction (${safeRating.toFixed(1)}★ across ${safeReviewCount} reviews) with zero paid ad boost.`;
    const reasonAm = safeReviewCount === 0
      ? matchedText ? 'በእርስዎ የCircle ምርጫ መሰረት ተመርጧል። እስካሁን አስተያየት የለም።' : 'አዲስ ምርት፤ እስካሁን አስተያየት የለም። የተከፈለበት ማስታወቂያ አይደለም።'
      : matchedSignals.length > 0
        ? `በእርስዎ የCircle ምርጫ እና በተረጋገጠ ${safeRating.toFixed(1)}★ የደንበኛ ደረጃ ተመርጧል።`
        : `በከፍተኛ የደንበኛ እርካታ (${safeRating.toFixed(1)}★) እና ያለ ማስታወቂያ ተጽዕኖ ተመርጧል።`;

    return {
      productId: product.id,
      score: Number(score.toFixed(2)),
      reasonEn,
      reasonAm,
      matchedSignals,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}



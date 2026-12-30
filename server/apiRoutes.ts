// Shared /api route handlers.
// Express mounts these in server.ts; the static artifact build runs the same
// handlers in the browser (src/demo/localApi.ts), so both behave identically.
import { createHash, randomUUID } from 'node:crypto';
import {
  calculateDeliveryQuote,
  calculateEthiopianTaxBreakdown,
  calculateNetworkRevenueProjection,
  calculateTaxScenario,
  calculateUnilevelScenario,
  checkIdempotencyKey,
  generateServerTxHash,
  generateSimulatedLedgerEntry,
  getPublicCommerceConfig,
  isValidRank,
  previewCommissionArchitecture,
  previewPartialRefundAndClawback,
  previewProductPricing,
  processServerCheckout,
  sanitizeAndSignKycSubmission,
  scoreCircleRecommendations,
  signAuditDigest,
  signSnapshotChecksum,
  storeIdempotencyKey,
  validateAndScreenListing,
  validatePromoVoucher,
} from './commerceEngine.ts';
import type { ResolvedPrice } from './priceResolver.ts';
import type {
  CircleProfile,
  CustomerOrder,
  KYCData,
  ProductCategory,
  ProductItem,
  ProductType,
  RankTier,
} from '../src/types/index.ts';

export interface ApiAuthUser {
  uid: string;
  email?: string | null;
}

export interface ApiRequest {
  body: unknown;
  authUser?: ApiAuthUser | null;
}

export interface ApiResponse {
  status(code: number): ApiResponse;
  json(body: unknown): unknown;
}

export interface ApiDeps {
  resolveProductPrice(productId: string): Promise<ResolvedPrice | null>;
  registerListingPrice(entry: ResolvedPrice): void;
  environment: string;
  uptimeSeconds(): number;
}

export type ApiHandler = (req: ApiRequest, res: ApiResponse) => unknown;

export interface ApiRoute {
  method: 'get' | 'post';
  path: string;
  handler: ApiHandler;
}

export function createApiRoutes(deps: ApiDeps): ApiRoute[] {
  const routes: ApiRoute[] = [];
  const app = {
    get: (path: string, handler: ApiHandler) => { routes.push({ method: 'get', path, handler }); },
    post: (path: string, handler: ApiHandler) => { routes.push({ method: 'post', path, handler }); },
  };

  function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  function safeString(value: unknown, maxLength: number): string {
    return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
  }

  function safeNumber(value: unknown, min: number, max: number): number | null {
    return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
      ? value
      : null;
  }

  function parseRank(value: unknown): RankTier | null {
    return isValidRank(value) ? value : null;
  }

  // ---------------------------------------------------------------------------
  // Public Display Metadata & Server Business Config (vouchers/secrets omitted)
  // ---------------------------------------------------------------------------

  app.get('/api/commerce/config', (_req, res) => {
    return res.json(getPublicCommerceConfig());
  });

  // ---------------------------------------------------------------------------
  // Server-Side Promo Voucher & Delivery Quote Engines
  // ---------------------------------------------------------------------------

  app.post('/api/vouchers/validate', (req, res) => {
    const body = isRecord(req.body) ? req.body : {};
    const code = safeString(body.code, 32);
    const subtotalETB = safeNumber(body.subtotalETB, 0, 1_000_000_000) ?? 0;

    if (!code) {
      return res.status(400).json({ error: 'Voucher code is required.' });
    }

    return res.json(validatePromoVoucher(code, subtotalETB));
  });

  app.post('/api/delivery/quote', (req, res) => {
    const body = isRecord(req.body) ? req.body : {};
    const zoneId = safeString(body.zoneId, 120);
    const subtotalETB = safeNumber(body.subtotalETB, 0, 1_000_000_000) ?? 0;
    const hasPhysicalItems = body.hasPhysicalItems !== false;

    return res.json(calculateDeliveryQuote({
      zoneId,
      subtotalETB,
      hasPhysicalItems,
      sellerPaysDelivery: body.sellerPaysDelivery === true,
    }));
  });

  // ---------------------------------------------------------------------------
  // Server-Side Tax & Commission Calculation Engines
  // ---------------------------------------------------------------------------

  app.post('/api/tax/calculate', (req, res) => {
    const body = isRecord(req.body) ? req.body : {};
    const amountETB = safeNumber(body.amountETB, 0, 1_000_000_000);
    const whtRatePercent = safeNumber(body.whtRatePercent, 0, 100) ?? 0;

    if (amountETB === null) {
      return res.status(400).json({ error: 'amountETB must be a finite non-negative number.' });
    }

    return res.json(calculateEthiopianTaxBreakdown(amountETB, whtRatePercent));
  });

  app.post('/api/tax/scenario', (req, res) => {
    const body = isRecord(req.body) ? req.body : {};
    const inputAmount = safeNumber(body.inputAmount, 0, 1_000_000_000);
    const taxRateMode = body.taxRateMode === 2 ? 2 : 20;

    if (inputAmount === null) {
      return res.status(400).json({ error: 'inputAmount must be a non-negative number.' });
    }

    return res.json(calculateTaxScenario({ inputAmount, taxRateMode }));
  });

  app.post('/api/commissions/preview', (req, res) => {
    const body = isRecord(req.body) ? req.body : {};
    const saleAmountETB = safeNumber(body.saleAmountETB, 1, 1_000_000_000) ?? 3000;
    const taxWithholdingRate = safeNumber(body.taxWithholdingRate, 0, 100) ?? 0;
    const rank = parseRank(body.rank) ?? 'Diamond';

    return res.json(previewCommissionArchitecture({ saleAmountETB, taxWithholdingRate, rank }));
  });

  app.post('/api/commissions/product-preview', (req, res) => {
    const body = isRecord(req.body) ? req.body : {};
    const priceETB = safeNumber(body.priceETB, 1, 100_000_000);
    if (priceETB === null) {
      return res.status(400).json({ error: 'priceETB must be a positive number.' });
    }
    return res.json(previewProductPricing(priceETB));
  });

  app.post('/api/commissions/scenario', (req, res) => {
    const body = isRecord(req.body) ? req.body : {};
    const directRecruits = safeNumber(body.directRecruits, 1, 50) ?? 4;
    const duplicationFactor = safeNumber(body.duplicationFactor, 1, 10) ?? 3;
    const monthlyVolumePerMemberETB = safeNumber(body.monthlyVolumePerMemberETB, 100, 10_000_000) ?? 5000;
    const presetKey =
      body.presetKey === 'halving' || body.presetKey === 'stepDown' || body.presetKey === 'balanced'
        ? body.presetKey
        : undefined;
    const customRatesPercent = Array.isArray(body.customRatesPercent)
      ? body.customRatesPercent.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
      : undefined;

    return res.json(calculateUnilevelScenario({
      directRecruits,
      duplicationFactor,
      monthlyVolumePerMemberETB,
      customRatesPercent,
      presetKey,
    }));
  });

  app.post('/api/commissions/network-projection', (req, res) => {
    const body = isRecord(req.body) ? req.body : {};
    const directRecruits = safeNumber(body.directRecruits, 1, 50) ?? 5;
    const duplicationFactor = safeNumber(body.duplicationFactor, 1, 10) ?? 3;
    const monthlyVolumePerMemberETB = safeNumber(body.monthlyVolumePerMemberETB, 0, 10_000_000) ?? 20_000;
    const personalRetailSalesETB = safeNumber(body.personalRetailSalesETB, 0, 10_000_000) ?? 35_000;
    const illustrativeWithholdingRate = safeNumber(body.illustrativeWithholdingRate, 0, 100) ?? 0;

    return res.json(calculateNetworkRevenueProjection({
      directRecruits,
      duplicationFactor,
      monthlyVolumePerMemberETB,
      personalRetailSalesETB,
      illustrativeWithholdingRate,
    }));
  });

  // ---------------------------------------------------------------------------
  // Server-Side Product Safety Screening & PV Computation
  // ---------------------------------------------------------------------------

  app.post('/api/marketplace/listings/validate', (req, res) => {
    const body = isRecord(req.body) ? req.body : {};
    const name = safeString(body.name, 200);
    const description = safeString(body.description, 5000);
    const priceETB = safeNumber(body.priceETB, 1, Number.MAX_SAFE_INTEGER); // the screening step states the upper limit
    const inStock = body.inStock === undefined ? 0 : safeNumber(body.inStock, 0, 1_000_000);
    const productType = (safeString(body.productType, 40) || 'physical') as ProductType;
    const category = (safeString(body.category, 80) || 'General Goods') as ProductCategory;
    const safetyCertified = body.safetyCertified === true;

    if (priceETB === null) {
      return res.status(400).json({ valid: false, error: 'A valid price in Br (at least 1 Br) is required.' });
    }
    if (inStock === null || !Number.isInteger(inStock)) {
      return res.status(400).json({ valid: false, error: 'Stock must be a whole number from 0 to 1,000,000.' });
    }

    const result = validateAndScreenListing({
      name,
      description,
      priceETB,
      productType,
      category,
      inStock,
      safetyCertified,
    });

    if (!result.valid) {
      return res.status(400).json(result);
    }
    deps.registerListingPrice({
      id: result.listingId,
      name,
      productType,
      priceETB,
      freeDelivery: body.freeDelivery === true,
    });
    return res.json(result);
  });

  // ---------------------------------------------------------------------------
  // Server-Side KYC Sanitization & Receipt Signing (no raw PII stored or returned)
  // ---------------------------------------------------------------------------

  app.post('/api/kyc/submit', (req, res) => {
    if (!req.authUser) {
      return res.status(401).json({ error: 'Authentication required. Please sign in with Google to submit compliance details.' });
    }

    const body = isRecord(req.body) ? req.body : {};
    const fullName = safeString(body.fullName, 120);
    const country = safeString(body.country, 80) || 'Ethiopia';
    const residentialAddress = safeString(body.residentialAddress, 200);
    const idType = (safeString(body.idType, 32) || 'fayda_id') as KYCData['idType'];
    const idNumber = safeString(body.idNumber, 64);
    const taxIdOrTin = safeString(body.taxIdOrTin, 64);
    const dateOfBirth = safeString(body.dateOfBirth, 20);
    const hasDocumentUpload = body.hasDocumentUpload === true;
    const hasSelfieUpload = body.hasSelfieUpload === true;

    if (!fullName) {
      return res.status(400).json({ error: 'Full legal name is required.' });
    }

    try {
      const result = sanitizeAndSignKycSubmission({
        fullName,
        idType,
        idNumber,
        country,
        residentialAddress,
        taxIdOrTin,
        dateOfBirth,
        hasDocumentUpload,
        hasSelfieUpload,
        actorUid: req.authUser.uid,
      });
      return res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to process KYC submission.';
      return res.status(400).json({ error: message });
    }
  });

  // ---------------------------------------------------------------------------
  // Server-Side Cryptographic Signing for Snapshots & Ledger Entries
  // ---------------------------------------------------------------------------

  app.post('/api/snapshots/sign', (req, res) => {
    if (!req.authUser) {
      return res.status(401).json({ error: 'Authentication required. Please sign in with Google.' });
    }

    const body = isRecord(req.body) ? req.body : {};
    const userId = safeString(body.userId, 128);
    const dateKey = safeString(body.dateKey, 20);

    if (!userId || !dateKey) {
      return res.status(400).json({ error: 'userId and dateKey are required.' });
    }

    if (req.authUser.uid !== userId) {
      return res.status(403).json({ error: 'Authenticated user does not match snapshot owner.' });
    }

    const metrics = isRecord(body.state) ? body.state : {};
    const signed = signSnapshotChecksum({
      userId,
      dateKey,
      availableCash: safeNumber(metrics.availableCash, 0, 1_000_000_000) ?? 0,
      escrowCash: safeNumber(metrics.escrowCash, 0, 1_000_000_000) ?? 0,
      lifetimeEarned: safeNumber(metrics.lifetimeEarned, 0, 1_000_000_000) ?? 0,
      personalPV: safeNumber(metrics.personalPV, 0, 1_000_000_000) ?? 0,
      groupGV: safeNumber(metrics.groupGV, 0, 1_000_000_000) ?? 0,
      directReferrals: safeNumber(metrics.directReferrals, 0, 10_000_000) ?? 0,
      totalDownlines: safeNumber(metrics.totalDownlines, 0, 10_000_000) ?? 0,
      taxWithheldYTD: safeNumber(metrics.taxWithheldYTD, 0, 1_000_000_000) ?? 0,
      taxRatePercent: safeNumber(metrics.taxRatePercent, 0, 100) ?? 0,
    });

    return res.json(signed);
  });

  app.post('/api/ledger/simulate', (req, res) => {
    const body = isRecord(req.body) ? req.body : {};
    const simType = body.simType === 'override' ? 'override' : 'direct';
    return res.json({
      success: true,
      simulated: true,
      transaction: generateSimulatedLedgerEntry(simType),
    });
  });

  // API Endpoint: Authoritative Checkout, Delivery Quote, Promo Validation & Commission Split
  app.post('/api/marketplace/checkout', async (req, res) => {
    const body = isRecord(req.body) ? req.body : {};
    const { cart } = body;

    if (!Array.isArray(cart) || cart.length === 0 || cart.length > 100) {
      return res.status(400).json({ error: 'Cart must contain between 1 and 100 items.' });
    }

    const isValidCartItem = (item: unknown): item is {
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
    } => {
      if (!isRecord(item) || !isRecord(item.product)) return false;
      const { product, quantity } = item;
      return Number.isFinite(product.price) &&
        (product.price as number) > 0 &&
        (product.price as number) <= 100_000_000 &&
        (product.pvPoints === undefined || (Number.isFinite(product.pvPoints) && (product.pvPoints as number) >= 0)) &&
        Number.isSafeInteger(quantity) &&
        (quantity as number) > 0 &&
        (quantity as number) <= 1000 &&
        (product.imageUrl === undefined || (typeof product.imageUrl === 'string' && product.imageUrl.length <= 500_000));
    };

    if (!cart.every(isValidCartItem)) {
      return res.status(400).json({ error: 'Cart contains an invalid product or quantity.' });
    }

    const affiliateRank = body.affiliateRank === undefined
      ? 'Diamond'
      : parseRank(body.affiliateRank);

    if (!affiliateRank) {
      return res.status(400).json({ error: 'affiliateRank is invalid.' });
    }

    // Replace browser-supplied prices with the server's own price list.
    const pricedCart: typeof cart = [];
    try {
      for (const item of cart) {
        const productId = typeof item.product.id === 'string' ? item.product.id.trim() : '';
        const resolved = productId ? await deps.resolveProductPrice(productId) : null;
        if (!resolved) {
          return res.status(400).json({
            error: 'One of the items in your cart is no longer available. Please remove it and try again.',
          });
        }
        pricedCart.push({
          quantity: item.quantity,
          product: {
            id: resolved.id,
            name: resolved.name,
            productType: resolved.productType,
            price: resolved.priceETB,
            pvPoints: item.product.pvPoints,
            imageUrl: item.product.imageUrl,
            freeDelivery: resolved.freeDelivery,
          },
        });
      }
    } catch {
      return res.status(503).json({ error: 'Could not confirm item prices right now. Please try again shortly.' });
    }

    const idempotencyKey = safeString(body.idempotencyKey, 128);
    const buyerName = safeString(body.buyerName, 120);
    const buyerPhone = safeString(body.buyerPhone, 40);
    const deliverySubcity = safeString(body.deliverySubcity, 120);
    const deliveryAddress = safeString(body.deliveryAddress, 200);
    const paymentGateway = safeString(body.paymentGateway, 32) as CustomerOrder['paymentGateway'];
    const voucherCode = safeString(body.voucherCode, 32);
    const buyerRefCode = safeString(body.refCode, 40).toLowerCase();
    const rawRecommender = safeString(body.recommenderHandle, 40);
    // A buyer cannot refer their own purchase.
    const recommenderHandle =
      rawRecommender && buyerRefCode && rawRecommender.toLowerCase() === buyerRefCode ? '' : rawRecommender;

    let scopedIdempotencyKey = '';
    let payloadHash = '';
    if (idempotencyKey) {
      payloadHash = createHash('sha256')
        .update(JSON.stringify({
          cart: pricedCart.map(c => ({
            id: c.product.id,
            quantity: c.quantity,
            price: c.product.price,
            imageUrl: c.product.imageUrl,
          })),
          buyerName,
          buyerPhone,
          deliverySubcity,
          deliveryAddress,
          paymentGateway,
          voucherCode,
          affiliateRank,
          buyerRefCode,
          recommenderHandle,
        }))
        .digest('hex');
      scopedIdempotencyKey = `${req.authUser?.uid || 'guest'}:${idempotencyKey}`;
      const cached = checkIdempotencyKey(scopedIdempotencyKey, payloadHash);
      if (cached?.kind === 'replay') {
        return res.json({ ...cached.response, idempotentReplay: true });
      }
      if (cached?.kind === 'conflict') {
        return res.status(409).json({ error: 'This idempotency key was already used for a different checkout request.' });
      }
    }

    try {
      const result = processServerCheckout({
        cart: pricedCart,
        buyerName,
        buyerPhone,
        deliverySubcity,
        deliveryAddress,
        paymentGateway,
        voucherCode,
        affiliateRank,
        recommenderHandle,
      });
      if (scopedIdempotencyKey) {
        storeIdempotencyKey(scopedIdempotencyKey, payloadHash, result);
      }
      return res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Cart total is invalid.';
      return res.status(400).json({ error: message });
    }
  });

  // API Endpoint: Partial Refund, Voucher Clawback & 7-Tier Commission Reversal Simulator
  app.post('/api/orders/refund-preview', (req, res) => {
    const body = isRecord(req.body) ? req.body : {};
    if (!isRecord(body.order)) {
      return res.status(400).json({ error: 'A valid order object is required.' });
    }
    const rawOrder = body.order;
    if (!Array.isArray(rawOrder.items) || rawOrder.items.length === 0 || rawOrder.items.length > 100) {
      return res.status(400).json({ error: 'Order must contain between 1 and 100 items.' });
    }

    const validItems = rawOrder.items.every(
      item =>
        isRecord(item) &&
        Number.isSafeInteger(item.quantity) &&
        (item.quantity as number) > 0 &&
        (item.quantity as number) <= 1000 &&
        typeof item.priceETB === 'number' &&
        Number.isFinite(item.priceETB) &&
        item.priceETB >= 0 &&
        item.priceETB <= 100_000_000
    );
    if (!validItems) {
      return res.status(400).json({ error: 'Order items contain invalid quantities or prices.' });
    }

    const order = rawOrder as unknown as CustomerOrder;
    const unitsToRefund = typeof body.unitsToRefund === 'number' ? body.unitsToRefund : NaN;
    const productId = safeString(body.productId, 128) || undefined;
    const reason = safeString(body.reason, 120);
    try {
      return res.json(previewPartialRefundAndClawback({ order, unitsToRefund, productId, reason }));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid refund preview payload.';
      return res.status(400).json({ error: message });
    }
  });

  // API Endpoint: Customer-First Circle Organic Recommendation Scorer (no sponsor/paid bias)
  app.post('/api/circle/recommendations', (req, res) => {
    const body = isRecord(req.body) ? req.body : {};
    const products = Array.isArray(body.products)
      ? body.products
          .filter((p): p is ProductItem => isRecord(p) && typeof p.id === 'string' && p.id.length > 0)
          .slice(0, 100)
      : [];
    const rawProfile = isRecord(body.profile) ? body.profile : {};
    const profile: CircleProfile = {
      optedIn: rawProfile.optedIn === true,
      interests: Array.isArray(rawProfile.interests)
        ? rawProfile.interests.filter((v): v is string => typeof v === 'string').slice(0, 20)
        : [],
      preferredCity: safeString(rawProfile.preferredCity, 80),
      trustedSellers: Array.isArray(rawProfile.trustedSellers)
        ? rawProfile.trustedSellers.filter((v): v is string => typeof v === 'string').slice(0, 20)
        : [],
      sharedRecommendationsEnabled: rawProfile.sharedRecommendationsEnabled === true,
    };
    const limit = safeNumber(body.limit, 1, 12) ?? 4;
    return res.json({
      success: true,
      recommendations: scoreCircleRecommendations({ products, profile, limit }),
    });
  });

  // API Endpoint: Automated Payout Transfer Simulator
  app.post('/api/payouts/process', (req, res) => {
    if (!req.authUser) {
      return res.status(401).json({ error: 'Authentication required. Please sign in with Google to simulate payouts.' });
    }

    const body = isRecord(req.body) ? req.body : {};
    const { amount, gateway, destination } = body;
    const supportedGateways = [
      'telebirr', 'ebirr', 'cbe_birr', 'cbe_bank', 'boa_bank', 'awash_bank', 'chapa'
    ];

    if (typeof amount !== 'number' || !Number.isFinite(amount)) {
      return res.status(400).json({ error: 'Invalid payout amount.' });
    }

    const amountSantim = Math.round(amount * 100);
    // Demo ceiling prevents Infinity/unsafe integers and accidental huge requests (1 Br to 50,000,000 Br).
    if (!Number.isSafeInteger(amountSantim) || amountSantim < 100 || amountSantim > 5_000_000_000) {
      return res.status(400).json({ error: 'Payout amount must be between 1 Br and 50,000,000 Br.' });
    }

    if (typeof gateway !== 'string' || !supportedGateways.includes(gateway)) {
      return res.status(400).json({ error: 'Unsupported payout gateway.' });
    }

    const cleanDestination = typeof destination === 'string' ? destination.trim() : '';
    if (!cleanDestination || cleanDestination.length > 256) {
      return res.status(400).json({ error: 'A valid payout destination is required.' });
    }

    // Whole santim only: 100.004 Br is paid, signed and shown as 100 Br.
    const payoutAmount = amountSantim / 100;
    const payoutId = `po_${randomUUID()}`;
    const timestamp = new Date().toISOString();
    const txHash = generateServerTxHash();
    const auditDigest = signAuditDigest({
      payoutId,
      uid: req.authUser.uid,
      amount: payoutAmount,
      gateway,
      destination: cleanDestination,
      timestamp,
    });

    return res.json({
      success: true,
      simulated: true,
      payoutId,
      amount: payoutAmount,
      gateway,
      destination: cleanDestination,
      status: 'simulated',
      txHash,
      auditDigest,
      timestamp,
      message: 'Payout simulation completed; no funds were transferred.'
    });
  });

  app.get('/api/health', (_req, res) => {
    return res.json({
      status: 'ok',
      env: deps.environment,
      mode: 'simulation',
      uptimeSeconds: Math.floor(deps.uptimeSeconds()),
    });
  });

  return routes;
}

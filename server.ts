import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createHash, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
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
} from './server/commerceEngine.ts';
import { registerListingPrice, resolveProductPrice } from './server/priceResolver.ts';
import {
  attachOptionalFirebaseAuth,
  type AuthenticatedRequest,
} from './server/firebaseAuth.ts';
import type {
  CircleProfile,
  CustomerOrder,
  KYCData,
  ProductCategory,
  ProductItem,
  ProductType,
  RankTier,
} from './src/types/index.ts';

// Support both the README's .env.local convention and the standard .env file.
dotenv.config({ path: '.env.local' });
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = createServer(app);
const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }
  next(err);
});

// Baseline response hardening. A full CSP belongs at the reverse proxy / hosting layer.
// Vite/Express often serve text/* without an explicit charset; combined with
// nosniff the browser falls back to ISO-8859-1 and mojibakes UTF-8 (e.g. Amharic).
// Inject charset=utf-8 into every text/* Content-Type so UTF-8 is preserved.
const isDevEnv = process.env.NODE_ENV !== 'production';
const appCspHeader = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDevEnv ? " 'unsafe-eval'" : ''} https://apis.google.com https://accounts.google.com https://www.gstatic.com https://www.google.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  `connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://apis.google.com https://accounts.google.com wss://*.firebaseio.com${isDevEnv ? ' ws: wss:' : ''}`,
  "frame-src 'self' https://accounts.google.com https://*.firebaseapp.com https://*.google.com",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.googleusercontent.com https://*.usercontent.goog",
].join('; ');

app.use((req, res, next) => {
  const originalSetHeader = res.setHeader.bind(res);
  res.setHeader = (name: string, value: any) => {
    if (typeof name === 'string' && name.toLowerCase() === 'content-type' && typeof value === 'string') {
      if (!/charset=/i.test(value) && /^text\//i.test(value.trim())) {
        value = value.trim() + '; charset=utf-8';
      }
    }
    return originalSetHeader(name, value);
  };
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  if (req.path.startsWith('/api')) {
    res.setHeader('Cache-Control', 'no-store');
  } else {
    res.setHeader('Content-Security-Policy', appCspHeader);
  }
  next();
});

type RateBucket = { count: number; resetAt: number };

function createRateLimiter(windowMs: number, maxRequests: number) {
  const buckets = new Map<string, RateBucket>();

  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    let bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;

    if (bucket.count > maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
    }

    // Prevent unbounded growth in long-running processes.
    if (buckets.size > 10_000) {
      for (const [bucketKey, value] of buckets) {
        if (value.resetAt <= now) buckets.delete(bucketKey);
      }
    }

    next();
  };
}

const apiRateLimiter = createRateLimiter(60_000, 120);
app.use('/api', apiRateLimiter);
app.use('/api', attachOptionalFirebaseAuth);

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

  return res.json(calculateDeliveryQuote({ zoneId, subtotalETB, hasPhysicalItems }));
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
  const priceETB = safeNumber(body.priceETB, 1, 100_000_000);
  const inStock = safeNumber(body.inStock, 0, 1_000_000) ?? 0;
  const productType = (safeString(body.productType, 40) || 'physical') as ProductType;
  const category = (safeString(body.category, 80) || 'General Goods') as ProductCategory;
  const safetyCertified = body.safetyCertified === true;

  if (priceETB === null) {
    return res.status(400).json({ valid: false, error: 'A valid price in Br (at least 1 Br) is required.' });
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
  registerListingPrice({ id: result.listingId, name, productType, priceETB });
  return res.json(result);
});

// ---------------------------------------------------------------------------
// Server-Side KYC Sanitization & Receipt Signing (no raw PII stored or returned)
// ---------------------------------------------------------------------------

app.post('/api/kyc/submit', (req: AuthenticatedRequest, res) => {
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

app.post('/api/snapshots/sign', (req: AuthenticatedRequest, res) => {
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
app.post('/api/marketplace/checkout', async (req: AuthenticatedRequest, res) => {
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
      const resolved = productId ? await resolveProductPrice(productId) : null;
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
  if (idempotencyKey) {
    const payloadHash = createHash('sha256')
      .update(
        JSON.stringify({
          cart: pricedCart.map(c => ({ id: c.product.id, q: c.quantity, p: c.product.price })),
          buyerPhone,
          deliverySubcity,
          paymentGateway,
          voucherCode,
          recommenderHandle,
        })
      )
      .digest('hex')
      .slice(0, 16);
    scopedIdempotencyKey = `${req.authUser?.uid || 'guest'}:${idempotencyKey}:${payloadHash}`;
    const cached = checkIdempotencyKey(scopedIdempotencyKey);
    if (cached) {
      return res.json({ ...cached, idempotentReplay: true });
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
      storeIdempotencyKey(scopedIdempotencyKey, result);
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
  const unitsToRefund = safeNumber(body.unitsToRefund, 1, 1000) ?? 1;
  const reason = safeString(body.reason, 120);
  try {
    return res.json(previewPartialRefundAndClawback({ order, unitsToRefund, reason }));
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
app.post('/api/payouts/process', (req: AuthenticatedRequest, res) => {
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

  const payoutId = `po_${randomUUID()}`;
  const timestamp = new Date().toISOString();
  const txHash = generateServerTxHash();
  const auditDigest = signAuditDigest({
    payoutId,
    uid: req.authUser.uid,
    amount,
    gateway,
    destination: cleanDestination,
    timestamp,
  });

  return res.json({
    success: true,
    simulated: true,
    payoutId,
    amount,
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
  res.json({
    status: 'ok',
    env: process.env.NODE_ENV || 'development',
    mode: 'simulation',
    uptimeSeconds: Math.floor(process.uptime()),
  });
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

// Vite / Static files setup
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: { server },
        ws: { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use('/assets', express.static(path.join(distDir, 'assets'), {
      maxAge: '1y',
      immutable: true,
    }));
    app.use(express.static(distDir, {
      index: false,
      maxAge: '1h',
    }));
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;

  const HOST = process.env.HOST || '0.0.0.0';
  server.listen(PORT, HOST, () => {
    console.log(`🚀 Ter-Ter Platform Server running on http://${HOST}:${PORT}`);
  });
}

function shutdown() {
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

void startServer();

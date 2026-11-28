# Ter-Ter Hardened Server Authority & Responsive Client UX

A security-first hybrid upgrade that moves product catalog truth, inventory, ETB rates, promo voucher rules, rank progression, and duplicate-checkout protection onto authenticated server pipelines backed by Cloud Firestore, while elevating client responsiveness with optimistic cart undo flows, instant search/currency previews, inline validation, skeleton loading states, and offline recovery.

## User Review & Critical Decisions

> [!IMPORTANT]
> **Confirmed Priorities from Discovery**: You selected a **security-first hybrid architecture** prioritizing strict server enforcement paired with fast, resilient client UX. All four server hardening pillars, all four business rule enforcements, and all four client UX upgrades are included below.

- **Server Authority & Persistence**:
  - Checkout will resolve item prices, PV values, and stock counts directly from Firestore/authoritative catalog records instead of trusting client-submitted prices.
  - Dynamic ETB exchange rates and promo vouchers (with expiration timestamps, redemption caps, and per-code limits) will persist in Cloud Firestore rather than volatile server memory.
  - KYC submissions and simulated payouts will strictly require a verified Firebase sign-in (`401 Unauthorized` for anonymous requests).
  - Every checkout request will carry a client-generated `Idempotency-Key` enforced server-side to guarantee at-most-once execution.
- **Business Rules & Anti-Abuse**:
  - Automatic affiliate rank promotion evaluates cumulative PV/GV after eligible orders complete.
  - Order progression and cancellation follow a strict server-validated state machine with inventory deduction and cancellation stock restoration.
  - Sliding-window rate limiting and voucher enumeration throttling guard sensitive endpoints.
- **Client UX Upgrades**:
  - Instant search (`/` shortcut), multi-facet filtering, and cached USD/ETB preview toggling.
  - Inline field validation (`+251` phone format, Fayda/TIN length, destination checks) paired with real-time fee and delivery previews.
  - Optimistic cart mutations with reversible undo toast banners, geometry-matched skeleton loaders, offline detection, and 1-click retry recovery.

---

## 1. Overview & Core Concept

- **What It Does**: Establishes Cloud Firestore (`ai-studio-nexusmlmp2paffil-d8125e80-bb4a-46ed-a848-bb62f79465e0`) as the durable, tamper-resistant ledger for product prices, stock levels, active exchange rates, promo voucher metadata, idempotent checkouts, order lifecycle transitions, and member ranks—while preserving sub-200ms client interactions for browsing, filtering, cart management, and form validation.
- **Target Audience / Persona**:
  - **Shoppers**: Browse, search, preview Birr/USD pricing offline-resiliently, apply vouchers with clear eligibility feedback, check out safely without double-submissions, and track live order stages.
  - **Affiliates & Sellers**: Require verified Google Sign-In before submitting KYC or payout requests, receive automatic rank tier upgrades when orders clear, and monitor ledger/downline performance with clear loading and recovery states.
- **Key Value**: Eliminates client price/stock spoofing, replay/double-submit checkout bugs, voucher brute-forcing, and unauthenticated KYC/payout access while making everyday shopping and partner workflows faster and self-healing.

---

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Discovery & Currency Preview Flow**: Landing directly on the storefront with clean 3-column desktop / 2-column tablet / single-column mobile grids, keyboard-focusable search (`/`), segmented category & Ethiopian-origin filters, and instant Birr/USD switching using the server-synced ETB rate cache. Cards lead with imagery (`4:3`) and display quiet unboxed metadata (`Category · Origin · In Stock`) with tabular prices.
  2. **Optimistic Cart & Idempotent Checkout Flow**: Clicking "Add to Cart" increments cart counts immediately (`≤ 150ms`) and displays a single concise Undo toast (`"Added to cart · Undo"`). Expanding the cart drawer or compact checkout sheet validates phone numbers (`+251`), delivery sub-city, and voucher codes inline; submits with a stable UUID `Idempotency-Key` locked until completion or cart modification; renders verified server totals and the order confirmation tracker.
  3. **Auth-Gated KYC & Payout Flow**: Attempting KYC submission or a payout request while signed out renders an inline verification gate with a 1-click Google Sign-In trigger (`signInWithPopup`) rather than failing silently; once authenticated with a verified email, inputs show format guidance inline before dispatching to the server.
  4. **Offline & Error Recovery Flow**: When network connectivity drops or Firestore reports offline mode, a compact slim top status strip notifies the user without blocking read access to cached catalog data, and failed API mutations surface inline retry actions cleanly.
- **Visual Identity & Theme**:
  - *Aesthetic Direction*: Editorial Ethiopian commerce meets disciplined fintech ledger—calm high-contrast surfaces, zero-pill metadata cleanliness, single-elevation cards with hairline borders, and strict `60-30-10` color discipline preserving the existing warm cream light palette and charcoal dark palette (`@custom-variant dark`).
  - *Typography & Hierarchy*: Clean sans-serif display and body pairings with `text-wrap: balance` on headlines, compact uppercase metadata without capsule borders, and strict `tabular-nums` alignment on all ETB/USD amounts, commission rates, stock counts, and timestamps.
  - *Component Restraint*: No stacked promotional/flash-sale banners, no thick left accent stripes, no pulsing status dots on static headings, and ≤ 15% mobile viewport height used by sticky headers/bottom bars.
- **Interactive Feedback & Motion**:
  - `100–200ms` compositor-only transitions (`transform`, `opacity`) honoring `prefers-reduced-motion`.
  - Geometry-matched `.skeleton` shimmers during initial catalog/config hydration and split recalculation.
  - Explicit text + icon pairing for every semantic state (`Verified`, `Low Stock`, `Expired Voucher`, `Offline`, `Retry`).

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Server Catalog Price/Stock Resolution vs. Client Cart Trust**
  - *Chosen Approach*: Checkout accepts only `{ productId, quantity }`, voucher code, delivery zone, and `Idempotency-Key`; the server looks up authoritative price, PV multiplier, and available `inStock` from Firestore (falling back to the verified base catalog when a demo item hasn't been overridden in Firestore yet).
  - *Why*: Prevents DevTools request tampering (`price: 0.01`) and enforces real stock boundaries.
  - *Alternatives Considered*: Keeping price validation client-side or trusting payload prices with min-bounds only (rejected as vulnerable to manipulation).

- **Decision 2: Verified-Bearer Enforcement for KYC & Payouts vs. Open Guest Mode**
  - *Chosen Approach*: Require valid RS256-verified Firebase ID tokens with `emailVerified === true` on KYC submission, payout simulation, order status mutations, and rate/voucher administrative updates, while keeping browsing, search, tax calculators, and demo shopping accessible to guests (optional checkout with strict guest rate-limiting).
  - *Why*: Protects identity documents/digests and financial payout ledgers under verifiable Firebase UIDs (`firestore.rules` owner checks) without locking unauthenticated visitors out of the storefront.
  - *Alternatives Considered*: Making the entire storefront login-walled (hurts discovery) or allowing unauthenticated KYC/payout calls (unacceptable security gap).

- **Decision 3: Firestore Security Rules + Server REST/Auth Token Bridging**
  - *Chosen Approach*: Extend `firebase-blueprint.json` and harden `firestore.rules` (Eight Pillars workflow + ESLint security rules check + `DeployRules`) covering `products`, `orders`, `vouchers`, `platform_config`, and `idempotency_keys`, where privileged/system fields (`rank`, `kycStatus`, `usedCount`, `inStock` deductions) are strictly guarded against arbitrary client tampering.
  - *Why*: Enforces defense-in-depth so even direct Firestore SDK writes outside the app UI cannot forge ranks, inject negative prices, or bypass promo caps.

- **Decision 4: Idempotency Store & Anti-Abuse Throttling**
  - *Chosen Approach*: Require an `Idempotency-Key` header on checkout and payout mutations (cached in Firestore + fast in-memory LRU with payload fingerprint check) and apply progressive cooldowns to invalid voucher attempts (`POST /api/vouchers/validate`) and burst checkouts.
  - *Why*: Prevents accidental double-orders on flaky mobile networks and stops automated scripts from guessing secret promo codes.

---

## 4. Technical Architecture & Data Strategy

### System Architecture & Request Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                       React Client (Presentation + UX)                  │
│  ┌─────────────────┐   ┌────────────────────┐   ┌────────────────────┐  │
│  │ Storefront &    │   │ Optimistic Cart,   │   │ Auth-Gated KYC,    │  │
│  │ Instant Filters │   │ Undo Toast & UUID  │   │ Payout & Rank View │  │
│  │ + Currency View │   │ Idempotency Key    │   │ + Inline Errors    │  │
│  └────────┬────────┘   └─────────┬──────────┘   └─────────┬──────────┘  │
│           │                      │                        │             │
│           └──────────────────────┼────────────────────────┘             │
│                                  ▼                                      │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │ Unified API Client (Bearer Firebase ID Token + Retry + Offline)   │  │
│  └───────────────────────────────┬───────────────────────────────────┘  │
└──────────────────────────────────┼──────────────────────────────────────┘
                                   │ HTTPS + Authorization + Idempotency-Key
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                     Express Server (Authoritative Engine)               │
│  ┌─────────────────┐   ┌────────────────────┐   ┌────────────────────┐  │
│  │ RS256 Token     │   │ Rate Limiter &     │   │ Idempotency Guard  │  │
│  │ Verification    │──▶│ Voucher Throttler  │──▶│ & Payload Hashing  │  │
│  └────────┬────────┘   └─────────┬──────────┘   └─────────┬──────────┘  │
│           └──────────────────────┼────────────────────────┘             │
│                                  ▼                                      │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │ Commerce Authority: Catalog Lookup · Stock Check · Promo Expiry   │  │
│  │ & Cap Check · ETB Quote · 7-Tier Split · Rank Upgrade Evaluator   │  │
│  └───────────────────────────────┬───────────────────────────────────┘  │
└──────────────────────────────────┼──────────────────────────────────────┘
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                Cloud Firestore & Firebase Auth (Hardened Rules)         │
│   /platform_config · /vouchers · /products · /orders · /users/{uid}     │
│   /idempotency_keys · /users/{uid}/transactions · payouts · snapshots   │
└─────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State (Firestore + Client Cache)

- **`/products/{productId}`**: Authoritative `price`, `pvPoints`, `commissionRate`, `inStock`, `productType`, `safetyCertified`, `sellerId`. Checkout rejects zero-stock or unknown IDs (`409` / `404`).
- **`/platform_config/etb_rate`**: Persistent current `rate`, `previousRate`, `updatedAt`, and `updatedByUid` so exchange rates survive server restarts.
- **`/vouchers/{code}`**: Server-managed promo documents storing `discountETB`, `minOrderETB`, `expiresAt`, `maxUses`, `usedCount`, and `active` flag (never exposed on public config endpoints).
- **`/orders/{orderId}`**: Persistent customer & affiliate orders storing immutable server totals (`subtotalETB`, `deliveryFeeETB`, `discountETB`, `totalETB`), line items, verified `etbSplit`, `auditDigest`, `buyerUid`, and server-enforced `status` progression (`confirmed` → `processing` → `dispatched` → `out_for_delivery` → `delivered`, or `cancelled`).
- **`/idempotency_keys/{keyHash}`**: Stores request fingerprint (`payloadHash`), cached HTTP status/body, `actorId`, and `expiresAt` to replay identical retries safely and block payload mismatches (`409`).
- **`/users/{userId}` & subcollections**: Stores `rank`, `personalVolumePV`, `groupVolumeGV`, `kycStatus`, masked KYC digest, and append-only `transactions`, `payouts`, and `snapshots`.

### Interactive Component & State Mapping

- **Search, Filter & Currency Toolbar**: Updates local view filters synchronously (`O(n)` memoized filter) and toggles USD/ETB rendering immediately using the synced rate; falls back gracefully while showing an offline badge if `/api/commerce/config` is unreachable.
- **Cart & Idempotent Checkout Drawer**:
  - Optimistic add/remove updates cart array + triggers single reversible Undo toast (`5s` window).
  - Each distinct cart mutation mints a fresh `checkoutIdempotencyKey`; clicking Pay locks the submit button (`isCheckingOut = true`), keeps the same key across user-triggered retries on network drops, and displays itemized server delivery + promo savings inline.
  - Inline field validators flag invalid Ethiopian phone prefixes (`+251`), missing delivery sub-cities, or incomplete addresses before submission.
- **Auth-Gated Modals (KYC & Payout)**: Check verified auth state before opening submit actions; unauthenticated visitors see a concise sign-in callout with direct Google popup trigger; authenticated users receive instant format feedback and server digest confirmation.
- **Order Tracking & Rank Progression Views**: Subscribe to persisted order states (`confirmed` → `delivered` / `cancelled`) with strict allowed next-step actions, and render live rank upgrade milestones unlocked automatically when checkout responses return a rank promotion event.
- **Global Health, Skeletons & Error Recovery**: Tracks browser `online`/`offline` events plus Firestore connection probe; renders matching shimmer skeletons while catalog or commission previews resolve and provides targeted "Retry" actions per view.

### Key Sequences

1. **Hardened Checkout Sequence**: Client sends `{ items: [{ productId, quantity }], zoneId, voucherCode, paymentGateway }` + `Idempotency-Key` + `Authorization: Bearer` → Server checks rate limit → Checks idempotency store → Loads product prices/stock from Firestore → Validates voucher expiry & usage cap (`usedCount < maxUses`) → Atomically decrements stock + increments `usedCount` + records order + computes commissions & evaluates automatic rank promotion → Signs `auditDigest` → Caches response under `Idempotency-Key` → Returns authoritative order receipt & optional `rankUpgrade` banner.
2. **Firebase Rules & Verification Workflow**: Update `firebase-blueprint.json` schemas → Author hardened rules in `DRAFT_firestore.rules` (Eight Pillars + `affectedKeys().hasOnly()` + terminal state locking + verified auth gates) → Validate via `@firebase/eslint-plugin-security-rules` and payload tests → Deploy final `firestore.rules` via `DeployRules`.

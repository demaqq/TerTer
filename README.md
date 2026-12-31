# Ter-Ter (ተር ተር) — P2P Marketplace & Multi-Tier Affiliate Platform

Ter-Ter is a dual-mode (Shopper & Partner) P2P marketplace and multi-tier affiliate platform designed with an Ethiopian-first commerce flow—supporting dual English / Amharic (`EN` / `አማ`) localization, Ethiopian Birr (ETB) pricing, Addis Ababa & regional delivery quoting, Ethiopian withholding tax scenarios, and an authoritative Express server backend paired with Cloud Firestore and Firebase Authentication.

---

## Key Features

### Shopper Experience
- **Marketplace & Instant Discovery**: Browse physical goods, digital products, live lectures, services, and event tickets with category/type filters and keyboard-accessible search (`/`). Each view has its own URL hash (e.g. `#wallet`), so refresh, deep links and the browser back button work.
- **Optimistic Cart & Idempotent Checkout**: Fast cart mutations with reversible undo toast notifications, inline Ethiopian phone (`+251`) and delivery zone validation, promo voucher validation, and `Idempotency-Key` protection against duplicate submissions.
- **Delivery Hub & Order Tracking**: Sub-city and regional delivery fee calculation (Addis Ababa zones & regional cities), live order status tracking, wishlists, and customer reviews.
- **Offline Awareness & Recovery**: Connectivity status detection, geometry-matched skeleton loaders, and retry recovery on transient errors.

### Partner & Affiliate Operations
- **Server-Verified 7-Level Commission Engine**: Transparent 7-tier commission waterfall (`24.77%` total affiliate pool, `7%` platform fee, `68.23%` seller proceeds) and rank progression across **Bronze, Silver, Gold, Platinum, and Diamond**.
- **Wallet, Payouts & Tax Compliance**: Ethiopian WHT (2% / 20%) scenario calculators, tax filing views, compliance audit digests, and simulated payout processing across local and global gateways (`telebirr`, `ebirr`, `cbe_birr`, `cbe_bank`, `boa_bank`, `awash_bank`, `chapa`, `crypto_usdc`, `stripe_ach`, `paypal`, `bank_wire`).
- **Lead CRM & Network Tree**: Track referrals, lead pipeline stages, interactive D3/Recharts analytics, and downline network visualization.
- **KYC Verification & Daily Snapshots**: PII-masked KYC submission with server-signed compliance digests and immutable snapshot checksums.

---

## Architecture Overview

```text
React 19 + Vite SPA (src/)
  ├── Presentation, optimistic cart UX, inline validation, EN/AM i18n
  ├── Dual-theme Tailwind CSS v4 (.dark mode supported)
  └── Firebase Client SDK (Google Sign-In + Firestore user/product sync)
          │
          │ HTTPS + Authorization: Bearer <Firebase ID Token> + Idempotency-Key
          ▼
Express Server (server.ts, server/)
  ├── server/firebaseAuth.ts   — RS256 Firebase ID token verification via Google public certs
  ├── server/commerceEngine.ts — Authoritative pricing, commissions, ranks, vouchers, tax, delivery, HMAC audit digests
  └── Rate Limiting            — Fixed-window per-IP rate limiter on /api/*
          │
          ▼
Cloud Firestore & Security Rules (firestore.rules, firebase-blueprint.json)
  └── Strict owner-only PII isolation, immutable ledger/payout/snapshot logs, validated product writes
```

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, d3-scale, Recharts
- **Backend**: Node.js (`>=22.18`), Express 4, `tsx`
- **Database & Auth**: Firebase Authentication & Cloud Firestore (configured via `firebase-applet-config.json`)

---

## Getting Started

### Prerequisites
- **Node.js 22.18+** (or Node.js 22 LTS)
- **npm** (or `bun`)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` (or `.env`) and fill in your values:

```bash
cp .env.example .env.local
```

| Variable | Required | Description |
| --- | --- | --- |
| `AUDIT_SIGNING_SALT` | Recommended in production | Server-only HMAC salt (`>= 16` chars) for signing audit digests and state snapshots. |
| `APP_URL` | Optional | Public origin URL where the app is hosted. |
| `PORT` | Optional (default `3000`) | HTTP port for the Express + Vite server. |
| `TRUST_PROXY_HOPS` | Optional (default `1`) | Proxies in front of the server. Set `0` when it is reachable directly, or clients can fake their address and skip the rate limits. |
| `CHECKOUT_TRUSTED_PROFILE` | Optional (default off) | `on`: checkout reads a signed-in buyer's rank and referral code from their own Firestore profile instead of trusting the browser. See "Security switches". |
| `FRAME_ANCESTORS` | Optional | Extra https origins allowed to show the production site in a frame, e.g. `https://aistudio.google.com`. By default only the site itself may. |
| `CSP_ALLOW_INLINE_SCRIPTS` | Optional | `1` puts `'unsafe-inline'` back into the production script policy. Only as a stopgap if a page script is blocked. |

### 3. Run in Development
Starts the Express API server with Vite middleware mounted on port `3000`:
```bash
npm run dev
```

### 4. Type-Check, Test, Build & Run in Production
```bash
npm run typecheck
npm test
npm run build
npm start
```
`npm test` runs the checks in `tests/` (pricing, vouchers, delivery, commission math, checkout, refunds, payouts, and that `server/catalogPrices.ts` matches the catalog). CI runs the same steps on every pull request.
`npm start` executes `NODE_ENV=production node server.ts` (Node 22.18+ runs TypeScript directly), serving the built `dist/` bundle alongside all `/api/*` endpoints.

---

## Server API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Server health, environment mode, and uptime |
| `GET` | `/api/commerce/config` | Public platform config (commission tiers, ranks, delivery zones; omits voucher secrets) |
| `POST` | `/api/vouchers/validate` | Server-side promo voucher validation with min-order, expiry, and usage caps |
| `POST` | `/api/delivery/quote` | Calculate Addis Ababa / regional delivery fees and ETAs |
| `POST` | `/api/tax/calculate` & `/api/tax/scenario` | Ethiopian WHT & net-payout tax calculations |
| `POST` | `/api/commissions/preview` | Preview 7-level commission splits by rank |
| `POST` | `/api/commissions/product-preview` | Preview seller/affiliate/platform split for a product price |
| `POST` | `/api/commissions/scenario` & `/api/commissions/network-projection` | Multi-tier growth and network revenue projections |
| `POST` | `/api/marketplace/listings/validate` | Screen new listings for prohibited items and compute PV |
| `POST` | `/api/marketplace/checkout` | Authoritative checkout calculation, promo deduction, and commission breakdown |
| `POST` | `/api/kyc/submit` | Sanitize KYC inputs (masks PII) and return signed compliance digest |
| `POST` | `/api/payouts/process` | Simulated payout ledger receipt with server `txHash` and `auditDigest` |
| `POST` | `/api/snapshots/sign` | Sign daily account state snapshot checksums |
| `POST` | `/api/ledger/simulate` | Generate a simulated commission ledger entry |
| `POST` | `/api/orders/refund-preview` | Preview a partial refund, voucher clawback and commission reversal |
| `POST` | `/api/circle/recommendations` | Opt-in, non-sponsored product recommendations |

---

## Firebase & Firestore Rules

Firebase client configuration lives in `firebase-applet-config.json`, schema documentation in `firebase-blueprint.json`, and security rules in `firestore.rules`.

Key security protections in `firestore.rules`:
- Default-deny catch-all rule (`allow read, write: if false;`).
- Owner-only access to `/users/{userId}` and private subcollections (`transactions`, `payouts`, `leads`, `snapshots`).
- Balances, volumes, rank, KYC status and selling/withdrawal rights can't be changed from the browser.
- A new profile's referral code is `TER-` plus the first 6 characters of its own uid.
- `transactions` (earnings history) can't be written from the browser at all; `payouts` and `snapshots` are append-only and must have the server's formats (payouts only as `simulated`).
- Listings: server-style ids, no self-granted ratings, sales or badges, PV and sale % follow the price, the prohibited-items screening runs on every create and edit, and seller names can't pose as official/admin/verified.
- `storage.rules` closes Cloud Storage (the app doesn't use it).

Deploy updated rules with (test them in the emulator first, `firebase emulators:start --only firestore,storage`):
```bash
firebase deploy --only firestore:rules,storage
```

### Security switches (off by default)
- **`CHECKOUT_TRUSTED_PROFILE=on`**: the browser sends its own rank and referral code with each checkout, so a modified
  browser can pick the highest rank or leave its code out and recommend itself. With the switch on, the server
  ignores both: for a signed-in buyer it reads `rank` and `refCode` from `users/{uid}` through the Firestore REST API
  with the buyer's own ID token (no service account needed; the rules already let only the owner read it and
  never let the browser change those two fields), and a guest gets the server default rank. If that read fails the
  checkout answers 503 instead of trusting the browser. To turn it on: set the variable on the server (Cloud Run:
  *Edit & deploy new revision > Variables*) and redeploy. Note that every member's stored rank is `Bronze` until
  something trusted promotes it, so signed-in purchases then pay one upline level.
- Guest referrals, real balances, payouts and refunds still need a server-side order and ledger store (Cloud
  Functions or a service account) before any real money moves.

---

## Project Structure

```text
├── server.ts                  # Express server, security headers, rate limiters, API routes, Vite/static serving
├── server/
│   ├── commerceEngine.ts      # Server-side pricing, commissions, ranks, vouchers, tax, delivery, KYC masking & HMAC signing
│   └── firebaseAuth.ts        # RS256 Firebase ID token verification
├── src/
│   ├── App.tsx                # Main dual-mode application shell, cart/checkout state, offline banner
│   ├── firebase.ts            # Firebase app, Auth, and named Firestore initialization
│   ├── components/            # Marketplace, Network Tree, Wallet, Compliance, Charts & Modals
│   ├── hooks/                 # useCommerceConfig, useEscapeKey
│   ├── utils/                 # apiClient, translations (EN/AM), guards, snapshots, clipboard, compliance helpers
│   ├── data/                  # Commission plan & initial catalog data
│   └── types/                 # Shared TypeScript interfaces
├── firestore.rules            # Hardened Firestore security rules
├── firebase-blueprint.json    # Firestore data schema blueprint
└── .env.example               # Environment variable template
```

---

## Demo & Simulation Notice

Checkout, escrow, commissions, and payouts in this application operate in **simulation mode** for demonstration and planning purposes. They do not charge real payment cards, connect to live banking APIs, or transfer real funds.

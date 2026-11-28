# Ter-Ter (ተር ተር) — P2P Marketplace & Multi-Tier Affiliate Platform

Ter-Ter is a dual-mode (Shopper & Partner) P2P marketplace and multi-tier affiliate platform designed with an Ethiopian-first commerce flow—supporting dual English / Amharic (`EN` / `አማ`) localization, dynamic USD/ETB (Birr) currency switching, Addis Ababa & regional delivery quoting, Ethiopian withholding tax scenarios, and an authoritative Express server backend paired with Cloud Firestore and Firebase Authentication.

---

## Key Features

### Shopper Experience
- **Marketplace & Instant Discovery**: Browse physical goods, digital products, live lectures, services, and event tickets with category/type filters, keyboard-accessible search (`/`), and instant USD/ETB preview toggling.
- **Optimistic Cart & Idempotent Checkout**: Fast cart mutations with reversible undo toast notifications, inline Ethiopian phone (`+251`) and delivery zone validation, promo voucher validation, and `Idempotency-Key` protection against duplicate submissions.
- **Delivery Hub & Order Tracking**: Sub-city and regional delivery fee calculation (Addis Ababa zones & regional cities), live order status tracking, wishlists, and customer reviews.
- **Offline Awareness & Recovery**: Connectivity status detection, geometry-matched skeleton loaders, and retry recovery on transient errors.

### Partner & Affiliate Operations
- **Server-Verified 7-Level Commission Engine**: Transparent 7-tier commission waterfall (`24.77%` total affiliate pool, `7%` platform fee, `68.23%` seller proceeds) and rank progression across **Bronze, Silver, Gold, Platinum, and Diamond**.
- **Wallet, Payouts & Tax Compliance**: Ethiopian WHT (2% / 20%) scenario calculators, tax filing views, compliance audit digests, and simulated payout processing across local and global gateways (`telebirr`, `ebirr`, `cbe_birr`, `cbe_bank`, `boa_bank`, `awash_bank`, `chapa`, `crypto_usdc`, `stripe_ach`, `paypal`, `bank_wire`).
- **Lead CRM & Network Tree**: Track referrals, lead pipeline stages, interactive D3/Recharts analytics, and downline network visualization.
- **KYC Verification & Daily Snapshots**: PII-masked KYC submission with server-signed compliance digests and immutable snapshot checksums.
- **AI Strategy Advisor & Copywriter**: Server-side `@google/genai` integration (`GEMINI_API_KEY` stays strictly on the server) with rate limiting, timeouts, and retries.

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
  ├── Rate Limiting            — Sliding-window IP rate limiters (/api/* & /api/ai/*)
  └── Gemini API Proxy         — /api/ai/advisor & /api/ai/copywriter
          │
          ▼
Cloud Firestore & Security Rules (firestore.rules, firebase-blueprint.json)
  └── Strict owner-only PII isolation, immutable ledger/payout/snapshot logs, validated product writes
```

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, Motion, D3, Recharts
- **Backend**: Node.js (`>=22.18`), Express 4, `tsx`, `@google/genai`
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
| `GEMINI_API_KEY` | Optional (required for AI features) | Server-side Google Gemini API key. Never expose with `VITE_`. |
| `AUDIT_SIGNING_SALT` | Recommended in production | Server-only HMAC salt (`>= 16` chars) for signing audit digests and state snapshots. |
| `APP_URL` | Optional | Public origin URL where the app is hosted. |
| `PORT` | Optional (default `3000`) | HTTP port for the Express + Vite server. |

### 3. Run in Development
Starts the Express API server with Vite middleware mounted on port `3000`:
```bash
npm run dev
```

### 4. Type-Check, Build & Run in Production
```bash
npm run lint
npm run build
npm start
```
`npm start` executes `node server.ts`, serving the built `dist/` bundle alongside all `/api/*` endpoints.

---

## Server API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Server health, environment mode, AI config flag, and uptime |
| `GET` | `/api/commerce/config` | Public platform config (commission tiers, ranks, delivery zones; omits voucher secrets) |
| `GET` / `POST` | `/api/rates/etb` | Read or update authoritative server ETB/USD exchange rate |
| `POST` | `/api/rates/etb/simulate` | Simulate a live ETB exchange rate fluctuation |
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
| `POST` | `/api/ai/advisor` | AI growth & retail strategy analysis (rate-limited) |
| `POST` | `/api/ai/copywriter` | AI product marketing & social pitch generator (rate-limited) |

---

## Firebase & Firestore Rules

Firebase client configuration lives in `firebase-applet-config.json`, schema documentation in `firebase-blueprint.json`, and security rules in `firestore.rules`.

Key security protections in `firestore.rules`:
- Default-deny catch-all rule (`allow read, write: if false;`).
- Owner-only access to `/users/{userId}` and private subcollections (`transactions`, `payouts`, `leads`, `snapshots`).
- Immutable append-only enforcement for `transactions`, `payouts`, and `snapshots`.
- Verified-email requirement (`email_verified == true`) on mutations and seller-ownership checks on `/products/{productId}`.

Deploy updated Firestore rules with:
```bash
firebase deploy --only firestore:rules
```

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
│   ├── components/            # Marketplace, Network Tree, Wallet, Compliance, AI Copilot, Charts & Modals
│   ├── hooks/                 # useCommerceConfig, useEtbRate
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

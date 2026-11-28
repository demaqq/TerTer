# Security Summary

**Reviewed Files**: 59
**Issues Resolved**: 11

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Voucher Quota Drain | `server/commerceEngine.ts` | 350 | Previewing a promo code via `/api/vouchers/validate` incremented `usedCount` just like checkout, allowing callers to exhaust promo code quotas without placing orders. | High | Fixed | Added `options?: { consume?: boolean }` (default `false`) to `validatePromoVoucher`; only `processServerCheckout` passes `{ consume: true }`. |
| Client-Trusted Checkout PV & Unbounded Inputs | `server.ts`, `server/commerceEngine.ts`, `src/App.tsx` | 726, 869, 892 | Checkout allowed unbounded item prices/quantities, trusted client-supplied `pvPoints`, hardcoded `deliveryCity: 'Addis Ababa'`, and forwarded unsanitized item `imageUrl` values. | Medium | Fixed | Capped price (`<= 100,000,000`) and quantity (`1..1000`) in `server.ts`, recomputed PV server-side via `PRODUCT_PV_MULTIPLIER`, resolved regional hub cities, sanitized item URLs, and switched `App.tsx` to credit `result.totalPV`. |
| SVG & Untrusted Media URL Sinks | `src/utils/guards.ts`, `src/utils/image.ts`, `src/components/KYCVerificationModal.tsx`, `src/App.tsx`, `src/components/MarketplaceView.tsx` | 29, 15, 74, 159, 1387 | Image filters only checked `unsplash`/`picsum` or `image/*`, allowing SVG uploads (which can carry embedded script) and unsafe `javascript:`/`data:text/html` URLs in product or KYC image previews. | High | Fixed | Added `sanitizeSafeMediaUrl` and `sanitizeMediaUrl` allowlisting `/assets/`, HTTP(S), `blob:`, and raster `data:image/(png|jpeg|jpg|webp|gif);base64,...`; restricted uploads in `validateImageFile` and `KYCVerificationModal` to safe raster MIME types compressed through Canvas. |
| CSV Formula Injection | `src/components/WalletPayoutsView.tsx` | 100 | Exported commission ledger CSV wrapped values in quotes without neutralizing leading `=`, `+`, `-`, `@`, `\t`, or `\r` characters, which spreadsheet apps can evaluate as formulas. | Medium | Fixed | Updated `csvCell` to prefix dangerous leading characters (including leading whitespace followed by `=`, `+`, `-`, `@`) with a single quote (`'`). |
| Unhandled Malformed Input Crashes | `server.ts`, `server/commerceEngine.ts` | 800, 1031, 1110 | `/api/orders/refund-preview` and `/api/circle/recommendations` cast request arrays directly, causing `TypeError`, `RangeError`, or `NaN` totals on malformed items or missing numeric fields. | Medium | Fixed | Validated item arrays, quantities, and finite ETB bounds in `server.ts` (`400` on bad payloads) and added defensive numeric/string coercions inside `previewPartialRefundAndClawback` and `scoreCircleRecommendations`. |
| Firebase Certificate Fetch Timeout | `server/firebaseAuth.ts` | 33, 48 | Fetching Google verification certificates had no abort timeout, and corrupt JWT base64url segments threw raw `SyntaxError` exceptions. | Low | Fixed | Added `AbortSignal.timeout(8000)` to certificate retrieval and wrapped `decodeBase64UrlJson` to return a controlled malformed-token error. |
| Idempotent Checkout Replay Double-Crediting | `src/App.tsx`, `src/components/MarketplaceView.tsx` | 886, 758 | Retrying a checkout with an existing idempotency key returned `{ idempotentReplay: true }`, yet the client still added duplicate wallet cash, PV/GV, ledger entries, orders, and notifications. | Medium | Fixed | Skipped wallet/PV increments and duplicate transaction creation when `result.idempotentReplay` is `true`, and deduplicated `customerOrders` by `order.id`. |
| Payout Float Precision & Firestore Rule Mismatch | `src/App.tsx` | 981 | Subtracting float payout amounts could leave `-1e-13` in `availableCash`, triggering Firestore's non-negative balance rule rejection, and used raw float equality against the server response. | Low | Fixed | Validated payout amounts in integer santim cents and clamped resulting balances with `Math.max(0, Number(...toFixed(2)))`. |
| Vulnerable Development & Build Dependencies | `package.json` | 17 | `bun audit` flagged 11 advisories across `vite@8.3.x`, `launch-editor`, `express@4.21.2`, and transitive `firebase` packages. | High | Fixed / Mitigated | Upgraded `vite` (`8.4.0`), `@vitejs/plugin-react` (`6.3.0`), `@tailwindcss/vite` (`4.3.5`), `tailwindcss`, and `express` (`4.22.3`), cutting advisories from 11 to 5 (0 Vite advisories remain; residual items are transitive `firebase`/`express` subpackages that require upstream major updates). |
| Corrupted Local Snapshot Storage Crash | `src/utils/snapshotService.ts` | 100, 132 | Guest snapshot reads assumed `JSON.parse` always returned an array, crashing `.some()` / `.unshift()` if storage held non-array JSON. | Low | Fixed | Validated `Array.isArray(rawParsed)` before array operations on both read and write fallback paths. |
| Frontend Logic, Timer & Contrast Bugs | `src/components/FloatingPushBanner.tsx`, `src/components/KYCVerificationModal.tsx`, `src/components/AdvancedAddOfferingModal.tsx`, `src/components/ProductDetailModal.tsx`, `src/components/ReferralPerformanceChart.tsx`, `src/components/EarningsProjectionModal.tsx`, `src/components/AuthModal.tsx` | Multiple | Re-renders reset the 5-second toast timer; zero inventory defaulted to `50`; `Date.parse` NaN broke date sorting; empty `stats.totalLeads` produced `NaN%`; Step 2 KYC hid upload errors; light-mode table text had low contrast; millisecond IDs could collide. | Low | Fixed | Stabilized the banner timer with `useRef`, preserved zero inventory counts and safe `NaN`-guarded date sorting, guarded division by `Math.max(1, stats.totalLeads)`, displayed KYC Step 2 upload errors, fixed light-mode text contrast, mapped auth errors to readable copy, and introduced `createUniqueId`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server.ts`, `.env.example` | `GEMINI_API_KEY` and `AUDIT_SIGNING_SALT` are loaded solely on the Express server via `process.env` and never bundled into client code. |
| Server-Side Price & Split Integrity | `server/commerceEngine.ts` | Subtotals, delivery fees, discounts, loyalty rewards, PV points, and 7-tier splits are calculated in integer santim cents on the server. |
| Firestore Access & Schema Control | `firestore.rules` | Enforces `request.auth != null`, `email_verified == true`, strict owner `uid` matching, key allowlists (`hasOnly`), numeric bounds, and immutable `sellerId` ownership on listings. |
| Payout Endpoint Authentication | `server.ts` | `/api/payouts/process` requires a verified Firebase ID token checked cryptographically against Google public RS256 certificates (`server/firebaseAuth.ts`). |
| AI Prompt Injection & Leakage Filter | `server/commerceEngine.ts`, `server/teritKnowledgeBase.ts` | Strips markdown artifacts, template debug tags, and upstream model naming before returning Terit AI responses, while keeping per-IP rate limits active. |

## PoC Verification

### Promo Voucher Quota Exhaustion on Cart Preview

#### Summary
| Field | Value |
|---|---|
| Issue Type | Logic Bypass / Unauthenticated Resource Exhaustion |
| Impact | High |
| Affected File | `server/commerceEngine.ts:349-374` |
| Test Scenario | Repeated `POST /api/vouchers/validate` requests with `{ "code": "TER10", "subtotalETB": 2000 }` prior to checkout. |

#### How It Was Fixed
Separated read-only voucher eligibility checking from checkout quota consumption by adding an opt-in `{ consume?: boolean }` flag to `validatePromoVoucher`, enabled only inside `processServerCheckout`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Caller sends `POST /api/vouchers/validate` with `code: "TER10"` and `subtotalETB: 2000`. | Request reaches `server.ts` and invokes `validatePromoVoucher(code, subtotalETB)` with default `options = undefined`. |
| 2 | Inside `server/commerceEngine.ts`, expiry, usage cap (`usedCount >= maxUses`), and `minOrderETB` checks run without mutating `found.usedCount`. | Promo `usedCount` remains unchanged; caller receives `{ valid: true, discountETB: 200 }`. |
| 3 | Actual order submission invokes `validatePromoVoucher(params.voucherCode, subtotalETB, { consume: true })` inside `processServerCheckout`. | Quota is decremented **only once per completed checkout** (verified by repeated calls returning consistent validity without draining `usedCount`). |

#### Conclusion
**Fix Verified** - Repeatedly previewing promo codes in the cart no longer drains global promo redemption limits.

---

### Untrusted Image Upload & Media URL Sanitization

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsafe File Upload / Untrusted URL Scheme |
| Impact | High |
| Affected File | `src/utils/image.ts:5-22`, `src/utils/guards.ts:32-60`, `server/commerceEngine.ts:327-347` |
| Test Scenario | Uploading a crafted `.svg` payload via KYC/listing uploaders or submitting `imageUrl: "javascript:alert(1)"` or `"data:image/svg+xml;base64,..."` to checkout or product normalization. |

#### How It Was Fixed
Replaced wildcard `image/*` checks with an explicit raster image MIME allowlist and Canvas re-encoding in `compressImageFile`, paired with strict URL scheme allowlists (`sanitizeSafeMediaUrl` on client, `sanitizeMediaUrl` on server).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | A user selects an `image/svg+xml` file in `KYCVerificationModal` or `AdvancedAddOfferingModal`. | `compressImageFile` calls `validateImageFile(file)` at `src/utils/image.ts:14`, which rejects non-raster MIME types and surfaces the error message in UI state. |
| 2 | A modified client submits `imageUrl: "javascript:alert(1)"` in `POST /api/marketplace/checkout`. | `processServerCheckout` passes `i.product.imageUrl` through `sanitizeMediaUrl` at `server/commerceEngine.ts:941`, stripping unsafe schemes to `undefined`. |
| 3 | Any hydrated order/product URL passes through `sanitizeSafeMediaUrl` in `src/App.tsx` and `src/components/MarketplaceView.tsx`. | Non-HTTP(S) / non-raster URLs fall back cleanly to local `/assets/` product imagery. |

#### Conclusion
**Fix Verified** - Neither SVG script payloads nor unsafe URI schemes can reach rendered image tags or stored catalog/order items.

---

### Spreadsheet Formula Injection in Commission CSV Export

#### Summary
| Field | Value |
|---|---|
| Issue Type | Formula Injection in CSV Export |
| Impact | Medium |
| Affected File | `src/components/WalletPayoutsView.tsx:100-104` |
| Test Scenario | Exporting a ledger CSV row containing `productName: "=CMD|' /C calc'!A0"` or leading whitespace followed by `+`, `-`, or `@`. |

#### How It Was Fixed
Updated `csvCell` to detect dangerous formula prefixes (including optional leading whitespace before `=`, `+`, `-`, `@`, or leading `\t` / `\r`) and prefix them with a literal apostrophe (`'`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | User clicks CSV export in `WalletPayoutsView.tsx`. | Each cell passes through `csvCell(value)` at line 100. |
| 2 | `/^[\s\t\r]*[=+\-@]/.test(str)` matches `=CMD|...`. | Cell value becomes `"'=CMD|..."` before quote escaping. |
| 3 | Output row is written to clipboard CSV. | Excel and Google Sheets treat the field strictly as plain text instead of an active formula. |

#### Conclusion
**Fix Verified** - User-controlled transaction metadata exported to CSV cannot trigger formula evaluation in spreadsheet software.

---

### Malformed Payload Crash Resistance on Refund & Circle Endpoints

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unhandled Exception / `NaN` Arithmetic Integrity |
| Impact | Medium |
| Affected File | `server.ts:799-856`, `server/commerceEngine.ts:1034-1215` |
| Test Scenario | Sending `POST /api/orders/refund-preview` with missing `subtotalETB` / non-numeric item quantities, or `POST /api/circle/recommendations` with sparse item objects (`{ "id": "x1" }`). |

#### How It Was Fixed
Added strict schema bounds checks in `server.ts` (returning HTTP `400` on invalid item arrays) and defensive type/finite numeric defaults inside `previewPartialRefundAndClawback` and `scoreCircleRecommendations`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Malformed item quantity or negative/missing `priceETB` reaches `POST /api/orders/refund-preview`. | `validItems` guard at `server.ts:809-821` rejects the request cleanly with HTTP `400`. |
| 2 | Valid items omitting optional top-level totals reach `previewPartialRefundAndClawback`. | Server computes finite subtotal fallback from verified items (`computedItemsSubtotal`), preventing `RangeError` or `NaN`. |
| 3 | Sparse catalog entries `{ id: 'x1' }` reach `scoreCircleRecommendations`. | Defensive defaults for missing strings and ratings produce finite deterministic scores instead of throwing `TypeError`. |

#### Conclusion
**Fix Verified** - Malformed refund preview and Circle recommendation requests return clean `400` validation errors or safe finite computations without crashing the Node.js process.

# Ascent Shop: remaining work

What the published shop (`src/`, `server/`, `server.ts`) still needs. Based on a read of the code on 22 December 2026, not on testing every screen.

This replaces `Ascent_Shop_Implementation_Execution_Plan.md`, which is still in the Git history. The separate rebuild in `apps/` and `packages/` has its own list: [updated-roadmap-14-phases.md](operations/updated-roadmap-14-phases.md).

Tick an item only when its "Done when" is true and has been checked in the running shop.

## 1. Fix first: can lose orders or money

- [ ] **Order storage.** Switched on: `/api/health` on the published shop reported `storage: "database-live"` on 23 December 2026. Keep open until a real order is confirmed still present after a restart and republish.
  - Done when: orders are still there after the live shop is restarted and republished.
- [x] **Stock.** Orders now deduct `stockQty`, reject carts exceeding available stock (including combined lines for the same product), re-check stock before saving after artwork uploads, and restore `stockQty` once on cancellation (re-deducting if an admin reopens a cancelled order).
  - Done when: ordering lowers the stock, cancelling restores it, and nobody can order more than is left.
- [x] **Delivery fees.** `deliveryCharges()` (used by the cart drawer, checkout, studio, and server `quoteOrder()`) now charges the admin `globalShippingUsd` ("Shipping ($)") setting when configured, keeping the free-shipping threshold and express surcharge.
  - Done when: a fee changed in admin is the fee charged at checkout.
- [x] **AI spending.** Checked on the published shop on 23 December 2026: all six AI features share the limits in `server/aiLimits.ts`.
  - Done when: both have a limit per visitor and a daily limit for the whole shop.

## 2. Needed to run the business well

- [ ] **Arabic and Sorani Kurdish.** Checked on screen in a trial copy of the shop on 24 December 2026. Still open: a native speaker has to check the wording. Expanded `src/lib/i18n.ts` and added `src/lib/catalogLocalization.ts` with full Arabic (`ar`) and Sorani Kurdish (`ckb`) RTL translations covering navigation, home/discovery/search/categories, all 65 studio garments, all built-in kids products (with safe fallback for custom/imported listings), all 16 categories, 9 order statuses, 18 Iraqi governorates, product details, cart & 6-step checkout, account/orders/returns, help center/FAQs, and the 3D Studio.
  - Done when: a customer can browse, design and order in each language, and a native speaker has checked the wording.
- [ ] **Order updates.** Customers only see updates inside the shop.
  - Done when: a customer gets an email or SMS when an order is placed, shipped or delivered.
- [x] **Returns and cancellations.** Checked in a trial copy of the shop on 24 December 2026: `POST /api/orders/:id/return` now enforces status eligibility (packed/shipped/out-for-delivery/delivered orders cannot be cancelled; returns require `delivered`) and records a `pending` request without auto-cancelling or restoring stock. Added `PATCH /api/admin/orders/:id/return-decision` and Admin Orders controls so the owner can approve, decline, or refund with a note and validated refund amount, restoring stock once on approved cancellations or refunds.
  - Done when: the owner decides each request, and shipped orders can't be cancelled by the customer.
- [x] **Production steps.** Checked in a trial copy of the shop on 24 December 2026: Added `artworkReview` (pending/approved/rejected with note) and `qualityCheck` (pending/passed/failed with note) to orders and production jobs (`PATCH /api/admin/orders/:id/production` and `PATCH /api/admin/production/jobs/:id/review`), synced between Orders and Print Production tabs in Admin, and enforced pre-packing checks in `PATCH /api/admin/orders/:id` so orders require a passed quality check (and approved custom artwork when applicable) before marking Packed.
  - Done when: staff can approve or reject artwork with a note, and record a quality check before packing.
- [x] **Design and name prices.** Checked in a trial copy of the shop on 24 December 2026: Added `customizationPricing` (`designTierPrices` S/M/L/XL and `nameTierPrices` S/M/L, defaulting to $2/$4/$6/$10 and $2/$4/$8) to `PlatformSettings`, persisted via `PATCH /api/admin/settings` and editable in Admin Store Settings. Live prices flow through the 3D Studio, Jersey Kit Customizer, Quick Look, and server checkout/quoting (`quoteOrder`, `/api/pricing/calculate`, `/api/orders/validate-checkout`), while past orders keep their locked saved totals.
  - Done when: the owner can change them in admin, and past orders keep their old prices.
- [x] **Large orders.** Checked in a trial copy of the shop on 24 December 2026: Raised the per-item quantity limit from 50 to `MAX_ITEM_QUANTITY = 500` across server quoting (`quoteOrder`, `validateAndRecomputeCartOrder`, `/api/orders/validate-checkout`, `/api/orders`), stock caps (up to 100,000), Product Detail, Cart Drawer, and 3D Studio Cart (with direct numeric input + quick bulk buttons). Added server-authoritative `bulkPricingTiers` (default 25+ = 10% off, 100+ = 15% off, 250–500 = 22% off, editable in Admin Store Settings) applied consistently across plain and custom orders while still blocking overselling against stock.
  - Done when: orders of 100 to 500 work, with the right bulk price.

## 3. Later

- [x] **Delivery zones.** Checked in a trial copy of the shop on 24 December 2026: Added the 18 Iraqi governorates (`src/lib/deliveryZones.ts`, English/Arabic/Kurdish names) with NO invented fees or delivery times — the single `globalShippingUsd` remains the default until the owner sets per-governorate fees or delivery times in Admin Store Settings (`PATCH /api/admin/settings`). Checkout (`CartCheckoutFlow`, `StudioView`) shows an Iraqi governorate selector for `IQ` orders and `deliveryCharges()` / `quoteOrder()` enforce the configured zone fee and delivery time on the server.
- [x] **Cash collected by couriers.** Checked in a trial copy of the shop on 24 December 2026: Added courier COD cash tracking (`src/lib/codLedger.ts`, `codCollection` on order metadata with safe legacy defaults, `GET /api/admin/cod-ledger`, `PATCH /api/admin/orders/:id/cod-collection`) and an Admin Orders COD Cash Ledger showing per-courier totals (expected, collected, settled, still owed) plus per-order courier cash recording with server-validated bounds.
- [ ] **Courier connection.** Automatic tracking, if the chosen courier offers it. Tracking numbers are typed by hand until then.
- [ ] **Online payment.** ZainCash, FastPay or Qi Card, once a merchant account is approved. Mark an order paid only after the provider confirms it to the server, never from the customer's browser.
- [x] **Product import.** Checked in a trial copy of the shop on 24 December 2026: Added CSV and JSON bulk product import (`src/lib/productImport.ts`, `POST /api/admin/products/import` with dry-run preview, validation bounds, safe image URL checks, and sample CSV template) plus an Admin Products Import File panel so the owner can upload a file to add new products or update existing products by ID/SKU (including re-importing edited catalog CSV exports).

## 4. Check before launch

- [ ] AR on a real iPhone and a real Android phone.
- [ ] The studio on a low-cost Android phone and in iPhone Safari.
- [ ] A printed garment compared with its on-screen preview.
- [ ] Restoring the shop's data from a backup.
- [ ] A few real orders, from checkout to delivery.

## Rules to keep

- The server works out the final price. Never trust a total sent by the browser.
- An order keeps its own prices, exchange rate and design, even if they change later.
- Normal shopping and checkout must keep working when AI, AR or an outside service is down.

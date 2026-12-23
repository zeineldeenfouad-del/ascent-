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

- [ ] **Arabic and Sorani Kurdish.** Only some labels on the main shop pages are translated. Product names, the studio, account pages and messages are not.
  - Done when: a customer can browse, design and order in each language, and a native speaker has checked the wording.
- [ ] **Order updates.** Customers only see updates inside the shop.
  - Done when: a customer gets an email or SMS when an order is placed, shipped or delivered.
- [ ] **Returns and cancellations.** Customers can send a request, but there is no approve, decline or refund step. A cancellation request marks the order cancelled immediately, at any stage.
  - Done when: the owner decides each request, and shipped orders can't be cancelled by the customer.
- [ ] **Production steps.** There is no artwork approval or rejection, and no quality check.
  - Done when: staff can approve or reject artwork with a note, and record a quality check before packing.
- [ ] **Design and name prices.** They are fixed in `src/lib/pricing.ts`: designs $2/$4/$6, names $2/$4/$8.
  - Done when: the owner can change them in admin, and past orders keep their old prices.
- [ ] **Large orders.** Limited to 50 per item.
  - Done when: orders of 100 to 500 work, with the right bulk price.

## 3. Later

- [ ] **Delivery zones.** Fees and delivery times by Iraqi governorate.
- [ ] **Cash collected by couriers.** Record what each courier collected and what is still owed.
- [ ] **Courier connection.** Automatic tracking, if the chosen courier offers it. Tracking numbers are typed by hand until then.
- [ ] **Online payment.** ZainCash, FastPay or Qi Card, once a merchant account is approved. Mark an order paid only after the provider confirms it to the server, never from the customer's browser.
- [ ] **Product import.** Add or update many products from a file.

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

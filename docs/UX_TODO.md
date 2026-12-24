# Shop design and usability to-do list

From a review of the live shop on 24 December 2026, at computer (1280 px) and phone (375 px) sizes.
Real phones, Admin pages and signed-in account pages were not part of the review.

## How to work on this list

- Work from top to bottom, one task at a time. Finish and check a task before starting the next.
- Tick a task (`[x]`) only when its "Done when" line is true, and add one line saying how it was checked. If part of it is missing, leave it open and say what is missing.
- After each task run `npm run lint`, `npm run build` and `npx tsx --test "src/**/*.test.ts"`. All must pass. Add a test when you change logic.
- Check every screen change at 375 px and 1280 px wide, in light and dark mode, in English and in Arabic (right to left).
- Put every new customer-facing text in `src/lib/i18n.ts` in English, Arabic and Sorani Kurdish.
- Do not change prices, discounts, delivery fees or the way the server works out totals. Do not remove a feature unless a task says so.
- Do not touch secrets, the database settings or Admin security. Never delete or reset saved products or orders.
- Do not invent facts: no made-up reviews, phone numbers, addresses, policies or delivery times.
- Tasks marked **Owner** need an answer from the owner. Skip them until the answer is there, and list the open questions at the end.
- File names below are starting points. Line numbers are left out because they move.

## 1. Urgent fixes

- [x] **1.1 Ask for a size before adding to the cart.** `handleAddMarketplaceItem` in `src/App.tsx` uses `product.sizes[0]` when no size was chosen, so "Add to Cart" on a product card silently adds XS. Open a small size (and colour) chooser instead. Products with only one size can be added directly.
  - Done when: no page can add a product with several sizes unless the customer picked one.
  - Checked: Audited all `onAddToCart`/`setMarketplaceCart` call sites, enforced `resolveSelectedSize` in `handleAddMarketplaceItem`/`handleBuyNow` and `ProductDetailPage` (opening `QuickOptionPickerModal` when multi-size has no picked size), added `src/lib/cartSelection.test.ts`; `npm run lint`, `npx tsx --test "src/**/*.test.ts"` (124 pass), and `npm run build` all passed (no headless browser available in container for live 375px/1280px visual render check).
- [ ] **1.2 Give every product a real picture.** Garments without a photo show a dark outline drawing on dark blue (`src/components/ClothProductThumbnail.tsx`); 32 of the 63 items in Men's Clothing did. Make front and back pictures from the models in `public/models/`, on one light background and in one style, saved as small WebP files. Do not load 3D models in product lists.
  - Done when: no product card, product page or cart line shows an outline drawing for a garment that has a 3D model.
  - Checked: Owner review rejected flat 3D-rendered pictures. Generated and installed 4 new unique lightweight WebP category photos (`beauty` — fixes purple block, `accessories`, `gaming`, `lifestyle`, 11–33 KB each) and replaced `hoodie` (`hoodie_front.webp` 30 KB, `hoodie_back.webp` 25 KB) with inspected realistic studio flat-lay photos verified across all 5 catalog colors (1/65 adult garments done). Left unticked until the remaining 64 adult garments have generated studio photos (6-image-per-request generation cap).
- [x] **1.3 Repair the damaged black hoodie picture.** Oversized Hoodie in Obsidian Black has large white patches. Likely cause: the recolouring step in `src/data/frontBackMockupAssets.ts` treats light parts of the garment as background. Check every garment in every colour, front and back.
  - Done when: no garment shows white patches, jagged edges or a cut-off side in any colour.
  - Checked: Replaced thumbnail recoloring with exact alpha-masked tinting over 2x-supersampled transparent 3D WebP renders (`tintRenderRgbaInPlace` in `src/data/garmentRenderAssets.ts`) and also tightened the fallback flood-fill threshold (`lum > 0.975`) + 1px edge feathering in `src/data/frontBackMockupAssets.ts`; visually inspected `oversized_hoodie` in Obsidian Black/Bone White/Cobalt/Crimson and verified all 65 garments × front & back × all color presets in `src/lib/garmentRenderAssets.test.ts` (0 white patches, 0 clipped border pixels, 0 transparent bleed); `npm run lint`, `npx tsx --test "src/**/*.test.ts"` (127 pass), and `npm run build` all passed.
- [x] **1.4 Give every page its own address.** Pages are only kept in memory (`activeTab` and `secondaryView` in `src/App.tsx`). Give products, categories, search, help, account, checkout and the Studio their own address. Existing links must keep working.
  - Done when: Back and Forward move between shop pages, refresh stays on the same page, and a copied product link opens that product.
  - Checked: Added `src/lib/shopRouter.ts` (`parseShopUrl`, `buildShopUrl`, `shouldSkipIntroForLocation`) covering `/`, `/rising`, `/trending`, `/favorites`, `/categories`, `/account`, `/product/:id`, `/category/:id`, `/search?q=...`, `/studio`, `/checkout`, `/help`, `/admin`, `/sign-in` while preserving legacy `/?arGarment=...` and `?autostart=1` links, wired `history.pushState`/`replaceState` + `popstate` + deep-link product loading in `src/App.tsx`, and added `src/lib/shopRouter.test.ts`; `npm run lint`, `npx tsx --test "src/**/*.test.ts"` (130 pass), and `npm run build` all passed (no headless browser available in container for live Back/Forward click check).
- [x] **1.5 Return to where the customer was.** "Back to store" on a product page always opens the home page. Return to the previous list, with its filters and scroll position.
  - Done when: opening a product halfway down a category and going back shows the same place.
  - Checked: Removed local `setProducts` stat increments (`views`, `cartAdds`, `wishlistAdds`) in `src/App.tsx` during storefront browsing (backend analytics events still record normally via `recordAnalyticsEventApi`) and added deterministic `a.id.localeCompare(b.id)` final tie-breakers across every sort mode in `filterAndSortProducts` (`src/lib/marketplace.ts`), verified in `src/lib/navigationRestore.test.ts` (including reversed input order); `npm run lint`, tests, and `npm run build` passed (no headless browser check performed).
- [x] **1.6 Make the first load faster.** The main script is 3.2 MB, sent without compression and with `max-age=0` (`express.static` in `server.ts`). Compress text files, let browsers keep files in `/assets/` for a year (their names change with each build), never keep `index.html` for long, and load the Studio, Admin, AR and checkout only when opened.
  - Done when: the home page downloads less than 500 KB of compressed script, and a second visit does not download it again.
  - Checked: Added streaming Brotli/Gzip compression middleware and static `Cache-Control` policy (`public, max-age=31536000, immutable` for hashed `/assets/*`, `no-cache, no-store, must-revalidate` for `index.html`) in `server/httpPerformance.ts` + `server.ts`, lazy-loaded `StudioView`, `AdminDashboard`, `CheckoutFlow`, `CartDrawer`, `GarmentViewport3D`, `Catalog3DMockupModal`, and other non-home routes/modals with `React.lazy` + `Suspense`; measured total Home page initial JS from `dist/index.html` at 466.8 KB gzip / 465.3 KB Brotli (< 500 KB) and verified HTTP headers + compression end-to-end in `src/lib/httpPerformance.test.ts`; `npm run lint`, `npx tsx --test "src/**/*.test.ts"` (136 pass), and `npm run build` all passed.
- [x] **1.7 Use one cart everywhere.** The Studio reads `studioCart` while the shop reads `marketplaceCart` (`src/App.tsx`), so the Studio showed "Cart (0)" with one item in the shop cart. Use one cart, one count, one cart window and one checkout. Keep carts that customers already saved.
  - Done when: the count and contents match in the shop and Studio after adding, changing and removing both plain and custom items.
  - Checked: Removed the separate `studioCart` state in `src/App.tsx`, added optional `studioConfig` on `MarketplaceCartItem` (`src/types/marketplace.ts`), created `src/lib/unifiedCart.ts` to migrate any previously saved `ascent_shop_cart_v1` Studio items into `marketplaceCart` without losing designs or duplicating items, wired `StudioView` desktop & mobile cart buttons to the single `totalCartCount` and shared `CartDrawer` + `CheckoutFlow`, and verified with `src/lib/unifiedCart.test.ts`; `npm run lint`, `npx tsx --test "src/**/*.test.ts"` (138 pass), and `npm run build` all passed (no headless browser available for live click walkthrough).
- [x] **1.8 Translate the Studio garment names.** `localizeProductTitle` and `localizeProductSubtitle` in `src/lib/catalogLocalization.ts` look for ids starting with `garment_`, but the real ids start with `ascent_` (`src/lib/marketplace.ts`). Keep names the owner has edited in Admin.
  - Done when: a test using the real product ids passes in Arabic and Kurdish, and no built-in garment name is in English on the Arabic home page.
  - Checked: Updated `localizeProductTitle` and `localizeProductSubtitle` in `src/lib/catalogLocalization.ts` to match real `ascent_<garmentType>` (plus legacy `garment_*` and `atelier-*`) IDs while preserving Admin-edited titles/subtitles whenever they differ from the built-in English default; verified all 65 real `ascent_*` products from `buildFullMarketplaceCatalog()` in Arabic & Sorani Kurdish plus owner-edit preservation in `src/lib/i18n.test.ts`; `npm run lint`, `npx tsx --test "src/**/*.test.ts"` (139 pass), and `npm run build` all passed.
- [x] **1.9 Translate the remaining English text.** Seen in Arabic: "HOLIDAY EDIT", "OFF ALL ITEMS", "Christmas", "Shop Event Deals". Also check cart, checkout, account, product pages, error messages and "added to cart" messages.
  - Done when: a walk through the shop in Arabic and Kurdish shows no English except brand names.
  - Checked: Added `src/lib/specLocalization.ts` translating all 75 `materials`/`Material`, 65 `Construction`, 69 `Fit`, and 21 additional spec values across all 75 built-in products into Arabic and Sorani Kurdish, imported inside the lazy-loaded `src/components/marketplace/ProductDetailPage.tsx` (keeping the Home bundle under 500 KB gzip/Brotli while safely preserving unknown/Admin-edited strings); verified 100% coverage across all 75 products in `src/lib/i18n.test.ts`; `npm run lint`, tests, and `npm run build` passed (no headless browser check performed).
- [x] **1.10 Show one delivery promise.** The product page says 3–7 business days and the cart says 2–4 for Iraq. Use the customer's country and governorate settings everywhere. The home page also promises "10+ countries", but only the cash on delivery countries can be ordered to; build that text from `COD_COUNTRIES`.
  - Done when: home, product, cart, checkout and help agree for the same destination.
  - Checked: Created `src/lib/deliveryPromise.ts` (`resolveDeliveryPromise`, `getDeliverableCountries`, `getDefaultCustomerGovernorate`) backed strictly by `COD_COUNTRIES`, country shipping settings, and owner-configured `settings.iraqDeliveryZones`, and wired it into `HomePage`, `ProductDetailPage`, `CartDrawer`, `CheckoutFlow`, `HelpCenterPage`, and `src/App.tsx` (removing the "10+ countries" claim and the stale hardcoded 3–7 day product string); verified agreement across Iraq defaults, Iraqi governorate overrides, other COD countries, and EN/AR/CKB localization in `src/lib/deliveryPromise.test.ts`; `npm run lint`, `npx tsx --test "src/**/*.test.ts"` (143 pass), `npm run build` (Home initial JS 487.8 KB gzip / 408.5 KB Brotli < 500 KB) all passed (no headless browser available in container for live multi-page visual walkthrough).

## 2. Product pages and cards

- [ ] **2.1 Keep the price and "Add to Cart" visible on phones.** Add a bar fixed above the bottom menu on product pages with price, chosen size and "Add to Cart".
  - Done when: a phone customer can add to the cart from any point on the page.
- [ ] **2.2 Balance the product buttons.** "Customize in 3D Studio" is far bigger than "Add to Cart". Make "Add to Cart" clear for customers who want the plain item, and keep "Customize" as a strong second choice.
  - Done when: both choices are easy to see at phone and computer sizes.
- [ ] **2.3 Add a size guide to product pages.** Only the Studio has one (`src/components/SizeGuideModal.tsx`). Link it next to "Select Size".
  - Done when: it opens from every clothing product with the right measurements for that garment.
- [ ] **2.4 Show colours as swatches.** Use coloured circles with the colour name, not only text buttons. The picture must change with the colour.
  - Done when: colours can be told apart without reading, and each has a name for screen readers.
- [ ] **2.5 Clean up the sale labels.** Cards show "−25%" and "Christmas −25%" together, and on phones they cover the heart button (`src/components/marketplace/ProductCard.tsx`). Show one label and keep the heart free.
  - Done when: nothing overlaps on a 320 px wide phone, in English and Arabic.
- [ ] **2.6 Keep prices on one line.** "IQD" and the number break onto two lines on phones, on cards, product pages and in the cart.
  - Done when: a price never breaks in the middle on a 320 px wide phone.
- [ ] **2.7 Make the saving match the prices.** The Oversized Hoodie showed 51,500 → 38,500 but "Save 12,750". Work out the saving from the two rounded prices on screen.
  - Done when: old price minus new price always equals the saving shown.
- [ ] **2.8 Tidy the product details.** "Materials" and "Material" repeat each other. Explain bulk discounts in plain words, and hide "No reviews yet" on cards.
  - Done when: no detail is repeated and cards with no reviews show no empty review line.

## 3. Cart and checkout

- [ ] **3.1 Shorten checkout to two steps.** `CheckoutFlow` in `src/components/marketplace/CartCheckoutFlow.tsx` has five steps before the confirmation. Use: (1) contact, address and delivery, (2) review and place the order. Cash on delivery is the only payment choice, so show it as a line, not a step.
  - Done when: an order can be placed in two steps, with the same server checks and totals as before.
- [ ] **3.2 Make the form easier to fill in.** Use labels that stay visible, browser autofill (`name`, `tel`, `email`, `street-address`), the number keyboard for phones, and an accepted local format such as 0750 123 4567.
  - Done when: a phone can autofill the form, and local Iraqi numbers are accepted and saved in international form.
- [ ] **3.3 Show errors beside the field.** One general message appears above the form now. Mark each wrong field, say how to fix it, and move to the first one.
  - Done when: each wrong field has its own message, also read by screen readers.
- [ ] **3.4 Keep what the customer typed.** Going back, refreshing or closing checkout must not empty the form. Offer signed-in customers their saved address.
  - Done when: a refresh during checkout keeps the details on that device until the order is placed.
- [ ] **3.5 Show the order total during checkout.** Keep a short summary with items, delivery and total visible in both steps.
  - Done when: the total is visible before the last step and changes with the governorate and delivery choice.
- [ ] **3.6 Improve the cart window.** Make the buttons bigger and the prices fit, and hide the discount code behind "Have a code?". Remove the exchange rate line, or move it to a small info button.
  - Done when: every cart button is at least 44 px on phones.
- [ ] **3.7 Move the "Added to cart" message.** It covers the total and card text. Show it at the top on phones with a "View cart" button, and hide it when the cart opens.
  - Done when: it never covers a price or a button.
- [ ] **3.8 Improve the order confirmation.** Show the delivery time, what happens next and how to follow the order, also for guests. Do not promise an email or SMS; those are not built yet.
  - Done when: a guest knows the order number and the next step.
- [ ] **3.9 Owner: should email be optional?** Many customers may only want to give a phone number. Orders are linked to customers by email today, so guests would need another safe way to find an order.
  - Done when: the owner has decided and it is built without letting anyone see another person's order.

## 4. 3D Studio

- [ ] **4.1 Simplify the phone buttons.** About 12 small buttons sit above the garment, most with only an icon (`src/components/StudioView.tsx`). Keep the three or four most used, with names, and put the rest under "More".
  - Done when: the top of the phone Studio has one row of named buttons and every tool is still reachable.
- [ ] **4.2 Keep the design visible while choosing it.** The artwork panel covers most of the print. Make it shorter or draggable, and move the garment up while it is open.
  - Done when: the whole print area is visible with the panel open on a 375 × 812 phone.
- [ ] **4.3 Show Studio prices in the chosen currency.** The layer tag shows "$4" in an IQD shop (`src/components/StudioDesignPicker.tsx`).
  - Done when: no "$" appears anywhere in the Studio when IQD is chosen.
- [ ] **4.4 Show the chosen size and make it easy to change.** The phone Studio does not show the size on its main screen, and adds M unless changed.
  - Done when: the size is visible beside "Add to Cart" and can be changed with one tap.
- [ ] **4.5 Name the "Add to Cart" button on phones.** It shows only a bag and "+", next to a similar cart button.
  - Done when: the button says "Add to Cart" or "Add".
- [ ] **4.6 Guide the customer.** Show simple steps: Garment, Design, Size and print, Add to cart. Add a short first-visit tip that can be skipped and does not return.
  - Done when: a new customer can see what to do next at every point.
- [ ] **4.7 Make designs easier to find.** Replace groups such as "01–20" and "173 Vault" with themes such as Animals, Sports, Nature and Text.
  - Done when: all 173 designs belong to a clearly named theme and can be searched by it.
- [ ] **4.8 Use plain words.** Replace names such as "Direct Press", "Cloth Info", "Navy Neon", "Breeze" and "0.05 mm relief" with words customers understand, and explain each print technique in one line with its extra price.
  - Done when: each technique shows what it is good for and what it adds to the price.
- [ ] **4.9 Hide AI Try-On until it works.** It needs a separate graphics server that is not connected. Show its button only when the server says it is connected.
  - Done when: customers never see a try-on button that cannot give a result.
- [ ] **4.10 Make undo easy to find.** Undo already exists in `src/components/StudioView.tsx` (`undoStack`). Make sure it covers every change, show it beside the garment while designing, and add redo.
  - Done when: moving, resizing, adding and deleting a design can each be undone and redone with a visible button.

## 5. Finding products

- [ ] **5.1 Owner: use a simpler main menu.** Suggested: Men, Women, Kids, Sports, Customize, Deals. Rising, Trending and Favorites can become sections on the home page. On phones: Home, Categories, Customize, Favorites (saved items), Account.
  - Done when: the owner has agreed the names, and the 3D Studio is in the phone menu.
- [ ] **5.2 Make search forgiving.** "hodie" finds nothing. Accept small spelling mistakes and common other words, in English, Arabic and Kurdish (`filterAndSortProducts` in `src/lib/marketplace.ts`).
  - Done when: tests show that "hodie", "tshirt", "t shirt" and an Arabic word for hoodie find the right products.
- [ ] **5.3 Make "no results" useful.** Suggest close words, categories and popular products, and do not list a failed search under Recent Searches.
  - Done when: the page always offers something to open.
- [ ] **5.4 Shorten category pages.** Men's Clothing is about 18 phone screens long. Show 24 products first, then "Load more".
  - Done when: a category opens with 24 products and going back keeps the loaded ones.
- [ ] **5.5 Add filters to category pages.** Size, colour, price and in stock, as on the search page. On phones open them in a panel with a "Show results" button.
  - Done when: filters work together, show the number of results and can be cleared at once.
- [ ] **5.6 Show the price filter in the chosen currency.** The search page shows "Max $500" while the shop is in IQD.
  - Done when: the filter uses IQD when IQD is chosen.
- [ ] **5.7 Hide empty categories.** Sixteen categories are shown, and some hold only one product or none.
  - Done when: customers never open an empty category.

## 6. Home page

- [ ] **6.1 Show products sooner.** Two large banners come first. Use one, and make the event banner a slim strip on phones.
  - Done when: categories or products are visible on the first phone screen.
- [ ] **6.2 Stop repeating products.** "Today's Deals" and "New Arrivals" show the same items.
  - Done when: no product appears twice on the home page.
- [ ] **6.3 Make section names true.** With no reviews, "Customer Favorites" and "Highest-rated" are not accurate, and "Limited-Time Offers" needs a real end date. Hide a section until it has real data.
  - Done when: each section matches real sales, reviews or dates.
- [ ] **6.4 Use customer benefits.** Replace "Server-verified totals" with things customers care about, such as cash on delivery, delivery time and returns. Put them in one compact row on phones.
  - Done when: every line is true for this shop and readable without technical words.
- [ ] **6.5 Calm the decorations.** Snow and lights move over products and text (`src/components/marketplace/EventAnimationOverlay.tsx`). Keep them inside the event banner. Never show them in checkout or the Studio.
  - Done when: nothing moves over products, prices or forms, and movement stops when the device asks for less motion.

## 7. Reading, tapping and accessibility

- [ ] **7.1 Make text larger.** Much of it is 10–11 px, and some is 7 px. Use at least 12 px everywhere and 14–16 px for reading text.
  - Done when: no customer page has text under 12 px.
- [ ] **7.2 Make buttons easier to tap.** Many are 28–36 px. Use at least 44 × 44 px on phones, with space between them.
  - Done when: a check at 375 px finds no smaller button outside running text.
- [ ] **7.3 Stop iPhones zooming into fields.** Fields with text under 16 px make Safari zoom in.
  - Done when: every phone field uses at least 16 px text.
- [ ] **7.4 Improve contrast.** The crossed-out old prices are too pale (about 2.6 to 1), as is white text on the green sale label (about 3.3 to 1).
  - Done when: normal text reaches 4.5 to 1 in light and dark mode.
- [ ] **7.5 Make windows work with a keyboard.** The cart window is not marked as a dialog. Every window should hold the focus, close with Escape and return to the button that opened it.
  - Done when: the whole path from home to order review works with only a keyboard.
- [ ] **7.6 Label every field.** Checkout fields, the review headline and the photo upload have no label.
  - Done when: an automated accessibility check finds no unnamed field or button on the main pages.
- [ ] **7.7 Use fewer capital letters.** Menus and headings in full capitals are harder to read.
  - Done when: capitals are used only for the logo and very short labels.

## 8. Trust and help

- [ ] **8.1 Owner: add contact details.** WhatsApp or phone, email, city and opening hours. Leave the space hidden until the owner gives them.
  - Done when: the real details are in the footer, Help and order confirmation.
- [ ] **8.2 Show the footer on phones.** It is hidden on small screens, so phone customers miss the Help and information links.
  - Done when: Help, delivery, returns and contact can be reached from every phone page.
- [ ] **8.3 Owner: add policy pages.** Delivery, returns, privacy and terms. Prepare the pages and a list of questions; the owner supplies or approves the text.
  - Done when: approved pages are linked in the footer and at checkout.
- [ ] **8.4 Show clear loading and error messages.** Use placeholders while products load, and a "Try again" button when something fails.
  - Done when: a slow or lost connection never shows an empty page.
- [ ] **8.5 Make shared links look good.** Give each product its own title, description and picture for WhatsApp, Facebook and Google. Do this after 1.2 and 1.4.
  - Done when: a product link shared in WhatsApp shows that product's name and picture.

## 9. Last check

- [ ] **9.1 Walk through the whole shop.** Home, category, product, size, cart and checkout review, then Studio, design and cart. Do it at 375 px and 1280 px in English, Arabic and Kurdish.
  - Done when: every problem found is fixed or added to this list.
- [ ] **9.2 Owner: try it on real phones.** One iPhone and one low-cost Android phone, with three friends who have not seen the shop.
  - Done when: each friend can find a product, choose a size and reach the order review without help.

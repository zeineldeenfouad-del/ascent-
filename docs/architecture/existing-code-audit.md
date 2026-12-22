# Phase 0 — Existing Code Audit & Migration Matrix

**Tasks covered:** `P0-01`, `P0-02`, `P0-03`, `P0-04`, `P0-05`, `P0-10`  
**Baseline commit:** `dc92e08` (`main` untouched; work branched to `develop`)  
**Scope:** Static audit of the existing Ascent Shop repository prior to Phase 1 architecture Proof of Concept.

---

## 1. Current Application Behavior (`P0-10`)

Ascent Shop currently operates as a single-page React 19 + Vite 8 application (`src/App.tsx`) served alongside an Express backend (`server.ts`):

1. **Onboarding (`src/components/OnboardingFlow.tsx`, 884 lines):**
   - Two-step onboarding flow: Step 1 presents a 4×4 app-style product folder grid across 34 catalog items (`lighters`, `clothes`, `winter`, `glass`, `tech_bags`), 128 phone case models (`src/data/phoneCatalog.ts`), quick-launch shortcuts, a 01–173 artwork vault modal (`src/components/Catalog40Modal.tsx`), and an optional "Real Garment" photo upload entry point. Step 2 selects Black or White edition finish and enters the 3D studio.
2. **3D Studio (`src/components/StudioView.tsx`, 4,242 lines + `src/components/GarmentViewport3D.tsx`, 3,398 lines):**
   - Interactive Three.js (`@react-three/fiber` / `@react-three/drei`) 3D viewer supporting 34 garment/object types, 16 lighter finishes, fabric dye presets, printable zones (`front`, `back`, `left_sleeve`, `right_sleeve`), multi-layer placement with UV-projected drag/scale/rotate handles, 3 lighting moods, spring-based cloth sway/wind physics, and a 360° Quick Look modal (`src/components/QuickLookModal.tsx`, 871 lines).
   - Design sources: 173 built-in catalog designs (`src/data/designs.ts`), custom typography name prints (`renderCustomNameTypographyDataUrl`), and user gallery image uploads with canvas-based edge/white/dark background removal (`removeImageBackgroundOnCanvas`).
   - Camera Body Scan & Live AR Mirror: Captures webcam/uploaded frames to `POST /api/ai/scan-body` (Gemini) to configure sculpted 3D human body proportions and sketched face textures, or runs live MediaPipe pose tracking + foreground occlusion (`ArPoseTrackerService` + `ArOcclusionRenderer`).
   - Real Garment Studio (`src/components/RealGarmentStudioPanel.tsx`, 1,006 lines): Inspects uploaded garment photos (`POST /api/ai/real-garment/inspect`), composites studio backdrops or model try-on (`POST /api/ai/real-garment/fit-model`), and gates outputs through a ≥90% vision preservation audit (`POST /api/ai/real-garment/audit`).
3. **Cart, Checkout & Accounts (`src/App.tsx`, `src/components/AccountModal.tsx`, `src/lib/firebase.ts`):**
   - Cart is stored in browser `localStorage` (`ascent_shop_cart_v1`) with one-way summary writes to Firestore `users/{uid}/cart`.
   - Checkout validates totals via `POST /api/orders/validate-checkout` (`src/lib/pricing.ts`), validates phone numbers via `libphonenumber-js`, supports Credit Card (client-side Luhn check only; no payment processor) or Cash via WhatsApp (`wa.me/9647508292450`), and writes orders directly from the client to Firestore (`users/{uid}/orders` and `all_orders`) plus `localStorage`.
   - Accounts use Firebase Auth (Email/Password + Google) with a `localStorage` fallback (`ascent_shop_local_users_v1`) and an owner portal tab gated in UI by `APP_OWNER_EMAIL` (`hussamzeineldeen@gmail.com`).

---

## 2. Reuse / Refactor / Replace / Drop Matrix (`P0-02`)

| Module / File(s) | Lines | Target Package / Destination | Decision | Rationale & Required Changes |
|---|---:|---|---|---|
| `src/lib/pricing.ts` | 429 | `packages/pricing` | **Refactor** | Clean shared pricing rules (`calculateGarmentCustomizationPrice`, `validateAndRecomputeCartOrder`). Convert from JS floats to **integer minor units** (USD cents / IQD dinars), add USD/IQD exchange-rate snapshot support, and make base/tier rates DB-configurable via Commerce Admin. |
| `src/types/studio.ts` | 950 | `packages/pricing`, `packages/design-studio`, `packages/garment-engine` | **Refactor & Split** | Split catalog constants (`GARMENT_CATALOG`, `LIGHTER_VARIANTS`), customization layer schemas, body scan types, and order/user types into domain-specific packages. Move product catalog ownership to Medusa. |
| `src/three/garmentBuilder.ts` | 3,876 | `packages/garment-engine` | **Refactor** | Core differentiator. Split by product family (tops, bottoms, outerwear, headwear, accessories, lighters, drinkware, phone cases), standardize GLB/GLTF loading alongside procedural lofts, and formalize UV print-zone contracts. |
| `src/three/fabricTextures.ts` | 1,624 | `packages/garment-engine` & `packages/design-studio` | **Refactor** | Separate procedural PBR normal maps (`createCottonNormalTexture`, `createDenimTwillNormalTexture`, etc.) and `SculptedHeadTextureController` from `SidePrintCanvas` design compositing; add deterministic high-DPI production print export. |
| `src/three/clothShader.ts` | 185 | `packages/garment-engine` | **Reuse** | Vertex-shader cloth sway, wind gusts, and micro-fuzz shader (`attachClothSwayShader`, `attachSkinSubsurfaceShader`). Zero React/Firebase coupling. |
| `src/three/humanBodyBuilder.ts` | 1,197 | `packages/garment-engine` | **Refactor** | Articulated mannequin + pose kinematics (`applyPose`, `getShoulderAnchorForGarment`). Keep decoupled from UI state. |
| `src/three/realGarmentBuilder.ts` | 352 | `packages/garment-engine` | **Refactor** | Keep as optional showcase mode for uploaded garment photos. |
| `src/hooks/useClothPhysics.ts` | 465 | `packages/garment-engine` | **Reuse** | Spring-damper inertia controller; remove React hook coupling where headless engine needs pure TS step functions. |
| `src/lib/arPoseTracker.ts` | 592 | `packages/ar-engine` | **Refactor** | Solid MediaPipe `PoseLandmarker` + `computeCoverCrop` + arm/torso tracking. Add explicit unsupported-device detection, lifecycle cleanup, and mobile thermal/FPS throttling. |
| `src/lib/arOcclusionRenderer.ts` | 273 | `packages/ar-engine` | **Reuse** | Foreground head/arm occlusion compositing aligned to `object-cover` crop. |
| `src/components/GarmentViewport3D.tsx` | 3,398 | `packages/garment-engine` + `packages/design-studio` | **Refactor & Split** | Too large; separate Three.js Canvas/scene controller, UV hit-testing/overlay handle DOM projection, and AR camera video loop. Ensure RTL-safe overlay positioning. |
| `src/components/StudioView.tsx` | 4,242 | `apps/storefront` + `packages/design-studio` | **Split & Rebuild UI** | Extract editor logic into `packages/design-studio`. Rebuild storefront header, cart drawer, checkout form, and mobile sheets in Next.js + `shadcn/ui` + `next-intl` with CSS logical properties (`start`/`end`) for EN/AR/CKB. |
| `src/components/StudioDesignPicker.tsx` | 632 | `packages/design-studio` | **Refactor** | Migrate artwork picker, layer stack controls, and upload/name panel to `shadcn/ui` + localized strings. |
| `src/data/designs.ts`, `ascentLookbookExtractor.ts`, `atelierDesigns100.ts`, `photoDropDesigns.ts`, `luxuryCrestsDesigns.ts`, `photoClothAssets.ts` | ~1,500+ | `packages/design-studio` + Object Storage | **Refactor** | Remove in-memory mutation (`GRAPHIC_DESIGNS.unshift(...)`) for user uploads/AI prints; store user assets in S3-compatible storage and catalog templates in DB/CDN. |
| `src/data/phoneCatalog.ts`, `src/components/PhoneModelPicker.tsx` | 362 | Commerce Catalog + `packages/ui` | **Refactor** | Move 128 phone models to Medusa product variants/metadata so admins can manage models without code deploys. |
| `src/lib/checkoutPayment.ts` | 498 | Split: `packages/design-studio` + `packages/integrations` | **Split & Replace** | **Keep/Relocate:** `removeImageBackgroundOnCanvas`, `processGalleryImageFile`, `renderCustomNameTypographyDataUrl`. **Replace:** client-only `validateCreditCard` and direct WhatsApp checkout formatting (move to server-driven COD/PSP adapters). |
| `src/components/RealGarmentStudioPanel.tsx`, `src/lib/realGarmentComposer.ts` | 1,565 | `packages/design-studio` | **Refactor (Secondary)** | Migrate after Phase 7 core studio; keep canvas compositing pure. |
| `src/components/OnboardingFlow.tsx`, `Catalog40Modal.tsx`, `QuickLookModal.tsx`, `ClothProductThumbnail.tsx`, `GarmentSilhouetteIcon.tsx` | ~2,300 | `apps/storefront` / `packages/ui` | **Replace / Adapt** | Replace onboarding flow with localized Next.js storefront routes (`/en`, `/ar`, `/ckb`); adapt `QuickLookModal` and `GarmentSilhouetteIcon` into shared UI components. |
| `src/lib/firebase.ts`, `firestore.rules`, `firebase-blueprint.json`, `firebase-applet-config.json` | ~1,510 | — | **Replace** | Replace Firebase Auth, Firestore cart/orders/profiles, and `localStorage` auth fallback with Medusa v2 + PostgreSQL (`P1-07`, Phase 3). Retain `validatePhoneNumber` (`libphonenumber-js`) as a standalone validator. |
| `server.ts`, `src/lib/aiClient.ts` | 1,411 | `apps/commerce` + `packages/integrations` | **Replace** | Replace monolithic Express/Vite server with Medusa v2 backend. Re-implement `/api/ai/*` inside `packages/integrations` with Gemini adapter, auth middleware, rate limits, and budget caps. |
| `src/components/AccountModal.tsx` | 863 | `apps/storefront` | **Replace** | Replace modal with Next.js customer account/order pages backed by Medusa Customer APIs (also resolves the current owner-orders `useEffect` infinite loop). |

---

## 3. Existing Firebase Dependencies Inventory (`P0-03`)

Every Firebase coupling in the current repository lives in four files (plus `package.json` dependency `"firebase": "^13.4.0"`):

1. **`firebase-applet-config.json`:** Hardcoded Firebase project/app/API key config (`tidal-ember-hxq1s`, database `ai-studio-ascentshop-194cb984-1433-4114-932d-d3eaa9dc024b`).
2. **`firestore.rules` (280 lines) & `firebase-blueprint.json` (175 lines):**
   - Collections defined: `users/{userId}`, `users/{userId}/inbox/{messageId}`, `users/{userId}/cart/{itemId}`, `users/{userId}/orders/{orderId}`, `all_orders/{orderId}`, `email_directory/{emailHash}`, `owner_messages/{messageId}`.
   - Hardcoded owner email in rules: `hussamzeineldeen@gmail.com`.
3. **`src/lib/firebase.ts` (1,043 lines):**
   - Firebase Auth: `registerWithEmailPassword`, `loginWithEmailPassword`, `loginWithGoogle`, `logoutUser`, plus `onAuthStateChanged` listener in `src/App.tsx`.
   - Firestore CRUD: `saveUserProfile`, `fetchUserProfile`, `recordInboxEmail`, `fetchInboxEmails`, `syncCartItemToFirestore`, `updateCartItemQtyInFirestore`, `deleteCartItemFromFirestore`, `createOrderInFirestore`, `fetchOrdersFromFirestore`, `recordOrderInOwnerDirectory`, `fetchAllOrdersForOwner`, `updateOrderStatusInOwnerDirectory`, `registerEmailInDirectory`, `checkEmailExistsInDirectory`, `sendOwnerMessage`, `fetchOwnerMessagesForOwner`.
   - Local fallback coupling: `registerLocalCredential`, `verifyLocalCredential`, `readLocalOwnerMessages`, `readLocalAllOrders`.
4. **Consumer components:**
   - `src/App.tsx`: Imports 18 auth/Firestore functions from `src/lib/firebase.ts` and hydrates user state via `onAuthStateChanged`.
   - `src/components/AccountModal.tsx` & `src/components/StudioView.tsx`: Import `validatePhoneNumber` from `src/lib/firebase.ts` (note: `validatePhoneNumber` uses `libphonenumber-js/max`, not Firebase, and should be extracted into a pure utility package).

**Migration rule:** Phase 1 & Phase 3 must **not** run Firebase Auth alongside Medusa Customer Auth. During incremental migration, keep `main` untouched while building the Medusa + PostgreSQL stack on `develop`.

---

## 4. 3D, AR, and Design-Studio Functionality Inventory (`P0-04`)

### 4.1 3D Garment & Object Engine
- **Supported products (34 total in `GARMENT_CATALOG`):**
  - *Clothes (13):* `tshirt`, `polo`, `longsleeve`, `shirt`, `jeans`, `cargo_pants`, `pant`, `joggers`, `sweatpants`, `shorts`, `dress`, `skirt`, `cap`
  - *Winter (11):* `hoodie`, `zip_hoodie`, `sweatshirt`, `sweater`, `jacket`, `varsity_jacket`, `puffer_jacket`, `fleece`, `overcoat`, `beanie`, `scarf`
  - *Lighters (1 base × 16 color/finish variants):* `lighter`
  - *Glass & Cups (6):* `mug`, `coffee_cup`, `glass_tumbler`, `iced_glass`, `thermo_cup`, `wine_glass`
  - *Phone & Bags (3):* `phone` (128 device geometries via `PHONE_CASE_MODELS`), `purse`, `tote`
- **Materials & shaders:** 15 `PrintSurfaceMode` presets (`cotton`, `poplin`, `pique`, `fleece`, `denim`, `twill_cargo`, `knit_rib`, `poly_drape`, `ripstop`, `wool`, `leather`, `metal`, `ceramic`, `glass`, `polycarbonate`), procedural 256/512px normal maps, GPU vertex cloth sway + micro-fuzz rim shader (`clothShader.ts`), and spring-damper inertia (`useClothPhysics.ts`).
- **3D Human Body:** Parametric proportions (`BodyScanProportions`), 4 poses (`stand`, `runway`, `editorial`, `stance`), skin/hair subsurface shader, and equirectangular sketched face texture (`SculptedHeadTextureController`).

### 4.2 Live AR Virtual Try-On
- **Tracking (`arPoseTracker.ts`):** MediaPipe `PoseLandmarker` (`pose_landmarker_lite/float16/1`) with WASM served from `/mediapipe-wasm` (copied during Vite build) or jsDelivr CDN fallback; `computeCoverCrop` handles portrait/landscape crop & mirror alignment.
- **Fitting & Occlusion (`GarmentViewport3D.tsx`, `arOcclusionRenderer.ts`):** Torso scale/yaw/pitch/roll fitting, arm-to-sleeve quaternion solving (`solveSleeveQuaternion`), and foreground head/arm occlusion using MediaPipe segmentation `MPMask` + joint depth.

### 4.3 Design Studio
- **Printable zones:** `front`, `back`, `left_sleeve`, `right_sleeve` (per garment capability in `GARMENT_CATALOG`).
- **Layer transforms:** Normalized `x`/`y` (`-1..1` mapped to printable canvas), `scale`, `rotation`, `sizeTier` (`small`, `medium`, `large`, `xlarge`), layer stacking (`replace` vs `add`), mirror-to-opposite-side, and interactive 3D UV raycast dragging + projected 2D corner/rotation handles.
- **Artwork catalog:** 173 numbered designs (`01–50` lookbook/drop spritesheet + procedural, `51–150` procedural Atelier 100, `151–153` Photo Drop, `154–173` Luxury Crests).

---

## 5. Abandoned, Duplicated, and Unused Components (`P0-05`)

1. **Unused AI client & backend routes (defined, never invoked in UI):**
   - `analyzeFaceFor3DHead` (`POST /api/ai/analyze-face`)
   - `generateAiPrint` (`POST /api/ai/generate-print`) + `registerAiSvgDesign` in `src/data/designs.ts`
   - `askAiStylist` (`POST /api/ai/stylist`)
   - *(Note: `StudioView.tsx` only invokes `scanBodyFor3D` and `inspectRealGarment`; `RealGarmentStudioPanel.tsx` invokes `inspectRealGarment`, `fitRealGarmentToModel`, and `auditRealGarmentPreservation`.)*
2. **Unused Firebase / directory / catalog helpers:**
   - `checkEmailExistsInDirectory`, `sendOwnerMessage`, `fetchOwnerMessagesForOwner` in `src/lib/firebase.ts` (plus `owner_messages` collection in `firestore.rules`).
   - `exportAscent40PngDataUrl` in `src/data/designs.ts`.
3. **Unused or extensionless asset files:**
   - `PHOTO_SLEEVE_REF_URL` and `PHOTO_CHEST_REF_URL` in `src/data/photoClothAssets.ts` (point to extensionless files `public/assets/aistudio/Image_November_23__2026_-_6_17PM_84fc92f8` and `..._6_18PM_3eb602e9`, never imported in `src/`).
   - `public/assets/aistudio/ASCENT_Streetwear_Design_Lookbook_6dadf1b3.webp` (code uses `ASCENT_Streetwear_Design_Lookbook__1__6dadf1b3.webp`).
4. **Duplicated / competing persistence & logic:**
   - **Cart persistence:** `localStorage` (`ascent_shop_cart_v1`) vs. write-only Firestore `users/{uid}/cart` (missing `layers` and never read back).
   - **Order ledger:** `users/{uid}/orders` + `all_orders` + `localStorage` (`ascent_shop_all_orders_v1`, `ascent_shop_local_orders_v1`).
   - **Design state:** Static catalog vs. in-memory mutation (`GRAPHIC_DESIGNS.unshift`) that breaks persisted cart layers across page reloads.

---

## 6. Technical Debt & Defects Found in Current Baseline

1. **Infinite refresh loop in `AccountModal` (`src/components/AccountModal.tsx#L101-L117`, `src/App.tsx#L710-L713`):** Unmemoized `handleRefreshOwnerOrders` in `useEffect` dependencies triggers continuous `all_orders` reads when the owner opens the Owner tab.
2. **Client-writable orders without server signature verification (`server.ts#L15-L204`, `src/App.tsx#L852-L931`, `firestore.rules#L214-L245`):** Checkout prices are validated on Express, but orders are written directly from the client SDK to Firestore where totals and `serverVerified` cannot be verified.
3. **Raw card details collected without a PSP (`src/lib/checkoutPayment.ts#L69-L122`, `src/components/StudioView.tsx#L3817-L3897`):** Client-only Luhn check marks orders paid without charging/tokenizing.
4. **Unauthenticated, un-rate-limited `/api/ai/*` routes (`server.ts#L207-L1118`):** 14 MB JSON body limit exposed without auth or usage caps.
5. **Broken `package.json` `start` & `clean` scripts (`package.json#L8-L11`):** `node server.ts` fails on extensionless `.ts` imports; `rm -rf` fails on Windows.
6. **Non-RTL CSS & hardcoded copy:** Physical directional classes (`left-*`, `right-*`, `pl-*`, `border-l`) and English-only strings throughout `src/components/`.

# Ascent Shop — Updated 14-Phase Development Roadmap & Remaining Tasks

**Updated:** 2026-12-11  
**Branch:** `develop`  
**Scope:** the separate rebuild in `apps/` and `packages/`. For the published shop, see [REMAINING_WORK.md](../REMAINING_WORK.md)

---

## Executive Summary of Current State

| Phase | Title | Status | Completeness |
| :--- | :--- | :--- | :---: |
| **Phase 0** | Project Governance & Repository Preparation | Done | 100% |
| **Phase 1** | Technical Architecture & Proof of Concept | Done | 100% |
| **Phase 2** | Infrastructure & Development Environment | In Progress (Local Done, Cloud Pending) | 80% |
| **Phase 3** | Commerce Engine & Database | In Progress | 85% |
| **Phase 4** | Multilingual Storefront & UI/UX | Mostly Done | 95% |
| **Phase 5** | Product Catalog & Administration | Mostly Done | 85% |
| **Phase 6** | Pricing, Cart & Checkout | Mostly Done | 95% |
| **Phase 7** | Ascent Clothing Design Studio | In Progress | 80% |
| **Phase 8** | Realistic 3D Garment Engine | Mostly Done | 95% |
| **Phase 9** | Live AR Virtual Try-On | Not Migrated Yet (Legacy Only) | 15% |
| **Phase 10** | Payments, Delivery & AI Integrations | Interfaces Defined, Providers Pending | 25% |
| **Phase 11** | Production & Fulfillment Operations | Partial (Admin Statuses Built) | 35% |
| **Phase 12** | Security, Performance & Quality Assurance | Partial (Unit/Build Checks Passing) | 40% |
| **Phase 13** | Production Launch & Continuous Improvement | Not Started | 0% |

---

## Detailed Phase Breakdown & Remaining Tasks

### Phase 0 — Project Governance & Repository Preparation (100%)
- **Completed:** Code audit, reuse/replace matrix, technical risk register, branching rules (`main` / `develop`), GitHub labels, local development docs.
- **Remaining:** None.

### Phase 1 — Technical Architecture & Proof of Concept (100%)
- **Completed:** ADR-001 (Medusa v2 + Next.js + PostgreSQL + Redis), ADR-002 (`next-intl` for `en`, `ar`, `ckb`), PoC validation & runbook.
- **Remaining:** None.

### Phase 2 — Infrastructure & Development Environment (80%)
- **Completed:** Monorepo (`apps/storefront`, `apps/commerce`, `packages/garment-engine`, `packages/pricing`, `packages/integrations`), PostgreSQL schema (`infrastructure/database/001_ascent_phase1_schema.sql`), schema & publishable-key scripts, local Redis + Medusa `:9000` + Next.js `:3001`.
- **Remaining:**
  - [ ] Provision managed production PostgreSQL (Supabase/Neon) and Redis (Upstash).
  - [ ] Configure S3-compatible object storage bucket for customer uploads and order snapshots.
  - [ ] Deploy `@ascent/storefront` to Vercel and `@ascent/commerce` to persistent Node.js hosting.
  - [ ] Configure GitHub Actions CI/CD for automated typecheck, tests, and deploy previews.

### Phase 3 — Commerce Engine & Database (85%)
- **Completed:** Medusa v2 backend in `apps/commerce`, custom Ascent endpoints (`/store/ascent/*`, `/admin/ascent/*`), OTP email auth endpoints (`/api/ascent/auth/*`), owner guard.
- **Remaining:**
  - [ ] Persist `Full Name` from `Create Account` in `EmailVerificationGate` into a customer profile record in PostgreSQL/Medusa.
  - [ ] Sync all 21 garments in `GARMENT_MODEL_REGISTRY` into Medusa product/variant records with inventory tracking.
  - [ ] Configure real SMTP/Resend credentials in production environment variables for Gmail/email OTP delivery.

### Phase 4 — Multilingual Storefront & UI/UX (95%)
- **Completed:** `en` (LTR), `ar` (RTL), `ckb` (RTL) routes & message catalogs, `AscentIntroSplash` white-neon intro, `EmailVerificationGate` (`Create Account` / `Log In` + 6-digit OTP), `/products`, `/products/[garment]`, `/customize/[garment]`, `/cart`, `/checkout`, `/order-confirmation/[orderId]`.
- **Remaining:**
  - [ ] Run visual RTL QA pass across `/ar/*` and `/ckb/*` (including Sorani Kurdish glyph review by native speaker).
  - [ ] Add account profile / order history page for logged-in customers.

### Phase 5 — Product Catalog & Administration (85%)
- **Completed:** 21 products across 6 categories (`Summer`, `Winter`, `Football`, `Basketball`, `Caps & Hats`, `Lighter, Glass & More`), interactive category filters (`StorefrontProductGridClient`), `/admin` dashboard with live USD/IQD exchange-rate config and order status updates.
- **Remaining:**
  - [ ] Replace the 4 temporary studio SVG product cards (`basketball_jersey.svg`, `snapback_cap.svg`, `lighter.svg`, `glass.svg`) with studio `.jpg` photography.
  - [ ] Add product/pricing management UI in `/admin` for editing garment base prices and layer rates without code changes.

### Phase 6 — Pricing, Cart & Checkout (95%)
- **Completed:** Integer minor-unit pricing (`@ascent/pricing`), USD/IQD conversion, server-side quote API (`/api/ascent/pricing/quote`), persistent cart (`CartProvider`), Iraq-first Cash on Delivery (`/checkout`, `/order-confirmation/[orderId]`).
- **Remaining:**
  - [ ] Execute full end-to-end `/cart` → `/checkout` → `/order-confirmation` automated Playwright test against live commerce DB.
  - [ ] Add promo/discount code support and bulk tier pricing rules in admin.

### Phase 7 — Ascent Clothing Design Studio (80%)
- **Completed:** Multi-layer stack (`+ Add Layer`, layer selection pills, delete layer), per-layer demo catalog or custom image upload, 4 print zones (`front`, `back`, `left_sleeve`, `right_sleeve`), X/Y/Rotation/Scale + 3D drag, custom text, and football-only Country/Club Team + Player Name/Number.
- **Remaining:**
  - [ ] Add "Save Design" & "My Saved Designs" library backed by `/store/ascent/designs` so customers can save and reopen drafts.
  - [ ] Wire AI-generated artwork import directly inside `TshirtPocStudio`.
  - [ ] Export high-resolution print-ready PNG/SVG production files per layer upon order placement.

### Phase 8 — Realistic 3D Garment Engine (95%)
- **Completed:** 21 sculpted 3D meshes (`garment-mesh.ts`), PBR normal maps including `metal` & `glass` (`pbr-textures.ts`), fabric stiffness & wind cloth sway (`cloth-shader.ts`), `FOOTBALL_TEAM_KITS` (11 national/club kits), and `GarmentStage3D`.
- **Remaining:**
  - [ ] Visually QA all 21 3D garment silhouettes on mobile Safari & Android Chrome (low/medium render tiers).

### Phase 9 — Live AR Virtual Try-On (15% — Legacy Only)
- **Completed:** Legacy prototype exists in root `src/lib/arPoseTracker.ts` and `src/lib/arOcclusionRenderer.ts`.
- **Remaining:**
  - [ ] Create `packages/ar-engine` wrapping MediaPipe Pose/Segmentation + Three.js occlusion.
  - [ ] Add "Try On in AR" mode inside `/customize/[garment]` with camera permission prompt and graceful fallback on unsupported browsers.

### Phase 10 — Payments, Delivery & AI Integrations (25%)
- **Completed:** Adapter interfaces defined in `packages/integrations` (`payment.ts`, `courier.ts`, `storage-and-ai.ts`, `supabase-storage.ts`).
- **Remaining:**
  - [ ] Integrate Iraqi PSP(s) (ZainCash / FastPay / Qi Card) with webhook signature verification and idempotency keys.
  - [ ] Implement local Iraqi courier API adapter + governorate delivery fee matrix & COD reconciliation.
  - [ ] Connect Gemini AI design generator + stylist + content moderation behind usage/budget caps.

### Phase 11 — Production & Fulfillment Operations (35%)
- **Completed:** Basic order status transitions (`pending`, `confirmed`, `in_production`, `dispatched`, `delivered`, etc.) in `/admin`.
- **Remaining:**
  - [ ] Build dedicated Production Queue view displaying exact print files, garment specs, artwork approval/rejection, and packing checklist.
  - [ ] Add customer email/SMS notifications on order status changes and public order tracking lookup.

### Phase 12 — Security, Performance & Quality Assurance (40%)
- **Completed:** `garment-engine`, `pricing`, and `commerce-health-route` unit tests passing; `tsc --noEmit` & `next build` clean; server-side price validation enforced.
- **Remaining:**
  - [ ] Security audit: API rate limiting, CSRF/session hardening, upload malware/SVG sanitization check, unauthorized order access tests.
  - [ ] Load/performance testing, Lighthouse mobile audit, database backup & restore drill.
  - [ ] Full Playwright E2E regression suite (EN/AR/CKB, 3D customizer, cart, COD checkout, admin).

### Phase 13 — Production Launch & Continuous Improvement (0%)
- **Remaining:**
  - [ ] Configure production domain, DNS, SSL, and production secrets.
  - [ ] Enable monitoring/error tracking (Sentry/logs) and analytics.
  - [ ] Load final catalog & live delivery zones, run internal test orders + limited pilot, then open public launch.

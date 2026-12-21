# Customization End-to-End Integration Report

**Date:** 2026-12-20

## 1. Verified Data & Order Lifecycle Flow
1. **Catalog & Manifests:** `GET /api/customization/manifests` serves all **65** published garment manifests with millimeter print zones, size specs (XS–XXL), and supported printing techniques.
2. **Design & Technique Selection:** `StudioView.tsx` manages garment, dye color, size, placed artwork layers, opacity, rotation, mirroring, and `printTechnique`, synced bidirectionally with `PrintProofModal.tsx`.
3. **Server-Authoritative Pricing:** `POST /api/customization/price` computes area-based surcharges, extra-zone fees, bulk quantity discounts, and digitization flags. `validateAndRecomputeCartOrder()` enforces pricing integrity at checkout.
4. **Checkout Snapshot & Auto-Queued Production:** `POST /api/orders` freezes an immutable `customizationSnapshot` (layers, manifest ID/version, technique, fabric tone) and calls `enqueueOrderProductionJobs()`. Original artwork `dataUrl`/`svgText` is saved off-JSON in `.data/production-sources/` (`artworkRef`) so `store.json` stays lean while real production proofs render the exact placed design.
5. **Admin Retry & Diagnostics:** `POST /api/admin/production/jobs/:id/retry`, `POST /api/admin/customization/manifests/:id/upload-asset`, `POST /api/admin/customization/icc-profile`, and `POST /api/admin/customization/ping-vton-worker` are all wired behind `requireAdmin` + audit logs.
6. **Firestore Rules Parity:** `firestore.rules` was expanded to accept all **65** valid garment IDs (previously only 25) and optional `printTechnique`, `printSurchargeUsd`, `manifestId`, `manifestVersion`, and `productionJobIds` fields on cart/order docs.

## 2. Automated Test Coverage
- **Unit & Integration Suites (`npx tsx --test src/lib/*.test.ts`):** **48 / 48 PASS** (including `customizationLifecycle.test.ts` and `auditRemediation.test.ts`).
- **Live HTTP Smoke Matrix (`http://127.0.0.1:3000`):** Verified health, 65 manifests, `/mediapipe-wasm`, guest try-on isolation & deletion tokens, spoofed image rejection, token-gated artifact download, real 4-ch CMYK 300 DPI TIFF output, and unauth admin `401` rejections.
- **Browser E2E (`tests/e2e/customization.spec.ts`):** **NOT VERIFIED** — requires external CI runner with `@playwright/test` and Chromium installed.
- **Cloud Firestore Rules Deploy:** **BLOCKED** — caller IAM lacks rules deployment permissions; deploy updated `/firestore.rules` from project owner console or authorized CI.

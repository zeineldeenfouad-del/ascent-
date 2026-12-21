# 3D Customization Independent Implementation Audit

**Date:** 2026-12-20  
**Target System:** ASCENT SHOP — 3D Clothing Customization, Photorealistic Rendering, WebAR & AI Virtual Try-On  
**Audit Scope:** Independent repository inspection, live HTTP execution, security & privacy PoC testing, production file binary inspection, dependency/license verification, and targeted P0–P2 remediation.

---

## 1. Executive Summary

This audit independently inspected the running ASCENT SHOP codebase (Vite + React + Three.js/R3F frontend, Express + Sharp + pdf-lib backend, Firebase Auth/Firestore integration, and isolated FastAPI GPU worker blueprint). Prior completion notes were **not** trusted as proof.

During inspection, **11 substantive gaps** were discovered and **9 remediated in-place**:
1. **Critical CMYK TIFF bug (`server/productionEngine.ts`)** — Sharp 0.35.6 reset output to 3-channel `sRGB` when `.withMetadata({ density })` was chained after `.toColourspace('cmyk').withIccProfile(...)`. Reordered and asserted `space === 'cmyk' && channels === 4` at runtime.
2. **Multi-layer SVG loss & WinAnsi crash (`server/productionEngine.ts`)** — Fixed `svgParts[0]` dropping layers 2+, raised raster platen cap `2400px -> 4500px`, implemented layer `opacity` alpha compositing, and added `toPdfSafeText()` so Arabic/Kurdish names never crash `pdf-lib` Helvetica export.
3. **Guest try-on photo privacy & unvalidated uploads (`server/customizationRoutes.ts`)** — Replaced shared `'guest_session'` bucket with isolated per-job `ownerUid` + SHA-256 `deleteTokenHash`, added Sharp magic-byte/dimension/EXIF-strip re-encoding for person and garment reference uploads, and guarded unauthenticated `GET /api/tryon/jobs` to return `[]`.
4. **Unauthenticated production downloads (`server/customizationRoutes.ts`)** — Bound guest exports to one-time `accessToken` (SHA-256 hashed on job record) required on `/api/production/artifacts/:id/download`.
5. **ICC header-only validation (`server/iccProfiles.ts`)** — Added `verifyIccProfileWithSharp()` checking ICC `acsp` signature, `CMYK` color space header (bytes 16–19), and live libvips/Little CMS embedding.
6. **Single-pass & duplicate SVG sanitizer (`server/svgSanitizer.ts`, `server.ts`)** — Upgraded to 3-pass normalization stripping orphan closing tags, `<scr<script>ipt>` reassembly, `<feImage>`, `animateMotion`, `animateTransform`, external refs, `expression()`, `behavior:`, `@import`; replaced weaker duplicate in `server.ts`.
7. **Order production artwork loss (`server/productionQueue.ts`, `server.ts`, `src/components/PrintProofModal.tsx`)** — Added `.data/production-sources/` sidecar persistence so orders & proofs carry actual high-res artwork, SVG markup, opacity, and mirroring without bloating `store.json`.
8. **AR & Try-On customization fidelity (`src/components/StandardArModal.tsx`, `LiveBodyArBeta.tsx`, `VirtualTryOnModal.tsx`, `GarmentViewport3D.tsx`, `App.tsx`)** — Added lazy `GLTFExporter` / `USDZExporter` customized garment export for `<model-viewer>`, wired `?arGarment=&arColor=` QR handoff deep-linking, composited front artwork onto MediaPipe tracked torso overlay with `poseLandmarker.close()` disposal, and served `/mediapipe-wasm` in dev mode.
9. **VTON worker contract drift, Firestore rules & dead dependency** — Aligned `worker.py` (`/v1/tryon` + `/jobs`, `"license": "Apache-2.0"`, `hmac.compare_digest`) & `docker-compose.yml`, updated `firestore.rules` to all 65 garments + customization fields, documented `VTON_*` keys in `.env.example`, and removed unused `@react-spring/three`.

---

## 2. Independent Architecture & Drift Findings (Not Destructively Deleted)

### Active Production Runtime
- Frontend: React 19 + Vite 8 + TypeScript + Tailwind CSS v4 + Three.js (`@react-three/fiber`, `@react-three/drei`, lazy `@google/model-viewer`, lazy `@mediapipe/tasks-vision`).
- Backend: Express (`server.ts`, `server/customizationRoutes.ts`, `server/marketplaceRoutes.ts`) using `tsx` in dev (`bun` lockfile active).
- Data/Persistence: Local JSON store (`.data/store.json`) + private binary dirs (`.data/production-artifacts`, `.data/production-sources`, `.data/private-tryon`, `.data/icc-profiles`, `.data/product-models`) + Firebase Auth/Firestore rules.

### Legacy Shadow Monorepo Drift (Documented, Preserved)
Detached directories from an earlier monorepo architecture remain in the repository root and are **not wired** to the active Vite/Express app:
- `apps/commerce/` (Medusa backend)
- `apps/storefront/` (Next.js storefront)
- `packages/garment-engine/`, `packages/integrations/`, `packages/pricing/`
- `infrastructure/database/`
- `pnpm-lock.yaml`, `pnpm-workspace.yaml` (`pnpm` binary is not installed; `bun.lock` is active)

These were intentionally left untouched to avoid destructive deletion without explicit owner sign-off. See remediation backlog `REM-ARCH-01`.

---

## 3. Verified Pass / Fail Snapshot (2026-12-20)

| Check | Command / Evidence | Result |
| --- | --- | --- |
| Unit & Regression Tests | `npx tsx --test src/lib/*.test.ts` | **48 / 48 PASS** (incl. 3 new audit regression tests) |
| TypeScript Static Analysis | `tsc --noEmit` (`lint_applet`) | **PASS** (0 errors; `tests/` excluded) |
| Vite Production Build | `compile_applet` | **PASS** (main JS `6.1 MB`; lazy chunks split) |
| 3D Asset Validator | `npm run validate:3d` | **PASS (exit 0)** — `assetsFound: 0` (`pending_external_glb_usdz`) |
| Python VTON Syntax Check | `python3 -m py_compile infrastructure/vton-worker/*.py` | **PASS** (`fastapi` absent in Node web container; contract tests blocked locally) |
| Live Dev HTTP & Security Smoke | Node fetch script against `http://127.0.0.1:3000` | **PASS** (health `200`, manifests `65`, `/mediapipe-wasm` `200`, try-on isolation & spoof reject `400`, token-gated download `401`->`200`, CMYK 4-ch `300 DPI` TIFF) |
| Firestore Rules Deployment | `DeployRules` RPC | **BLOCKED** (prior IAM permission restriction on caller) |
| Playwright Chromium E2E | Missing `playwright` / `chromium` binaries | **NOT VERIFIED** |
| Live GPU VTON Inference | No `VTON_WORKER_URL` host configured | **BLOCKED (Infrastructure)** |
| Licensed External GLB/USDZ | 0 files in `public/` & `.data/product-models/` | **BLOCKED (Assets)** |
| Physical iOS/Android AR QA | No physical mobile devices in audit env | **BLOCKED (Hardware)** |

---

## 4. Overall Readiness Classification

**`IMPLEMENTED BUT NOT FULLY VERIFIED`** (Web/server customization, printing engine, security gates, and live customized WebAR export are operational and verified; external production GLB/USDZ scans, live GPU VTON host, Firestore rule deploy, Playwright CI run, and physical mobile AR QA remain open release blockers.)

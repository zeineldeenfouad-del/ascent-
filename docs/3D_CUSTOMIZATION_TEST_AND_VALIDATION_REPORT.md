# 3D Customization Test and Validation Report

**Date:** 2026-12-20  
**Environment:** Node.js (`tsx --test`), TypeScript (`tsc --noEmit`), Vite production build (`npm run build`).

> All automated checks and live API smoke tests completed during Phase 6 verification on 2026-12-20.

## Test Matrix Planned & Executed

| Suite | Coverage | Status |
|---|---|---|
| Existing ASCENT SHOP baseline (`src/lib/*.test.ts`) | 34 tests: catalog (65 garments), kids (10 items), events (22), discounts, coupons, admin passcode/TOTP, GLB validation, path traversal | **Pass (34/34)** |
| New Customization & Print Engine (`src/lib/customizationEngine.test.ts`) | 5 tests: manifest schema/version validation across all 65 garments, `mm <-> UV` determinism & DPI math, 9 print techniques & fabric compatibility, SVG allowlist sanitizer (XXE/XSS/script/external URL blocking), real 300 DPI PNG / CMYK ICC TIFF / sanitized SVG / PDF production sheet generation | **Pass (5/5)** |
| Complementary Lifecycle Suite (`src/lib/customizationLifecycle.test.ts`) | 4 tests: USDZ filename allowlist & ZIP header check, cart design/technique/opacity signature separation, server-side print technique surcharge + coupon stacking, order snapshot auto-queue & 4-format artifact generation | **Pass (4/4)** |
| Shop CMYK ICC Profile Suite (`src/lib/iccProfile.test.ts`) | 2 tests: ICC `acsp` signature header & byte-length bounds check, path-traversal filename defense & active profile save/read/clear lifecycle | **Pass (2/2 — 45/45 total in 8.01s)** |
| 3D Asset Validator CLI (`npm run validate:3d`) | Scans `public/` & `.data/product-models/` for `.glb`/`.gltf`/`.usdz` magic bytes, GLB v2 header, and size budgets (2–6 MB target, 9 MB cap) | **Exit 0** (`assetsFound: 0`, `status: "pending_external_glb_usdz"`) |
| TypeScript & Vite Build | `tsc --noEmit` (`lint_applet`) + `compile_applet` (`tests/` excluded from app `tsconfig.json`) | **Pass (0 TS errors, production build succeeded)** |
| Live Server Smoke Tests | `GET /api/health` (`200`), `GET /api/customization/manifests` (`200`), `GET /api/customization/print-techniques` (`200`), `GET /api/tryon/status` (`200`), `GET /api/admin/customization/health` unauth (`401`), `POST /api/admin/customization/manifests/:id/upload-asset` unauth (`401`), `POST /api/admin/customization/icc-profile` unauth (`401`), `DELETE /api/admin/customization/icc-profile` unauth (`401`), `POST /api/admin/customization/ping-vton-worker` unauth (`401`), `POST /api/orders/validate-checkout` with tampered price + `embroidery` (`200`, server recomputed `$33.75`), `POST /api/orders` with tampered total (`201`, `serverVerified: true`, `total: $39`, `jobsQueued: 1`) | **Pass (all verified)** |
| Headless Browser E2E (`npm run test:e2e`) | Typed Playwright spec delivered at `tests/e2e/customization.spec.ts` | **Unavailable in container** (`playwright` and `chromium` not installed — ready for CI/local run) |
| Physical Device AR / FPS Pass | Mid-range Android Scene Viewer & iOS Quick Look hardware test | **Pending physical devices** |

## External Production Gates Remaining
- Licensed photoreal GLB/USDZ garment assets (upload pipeline and `npm run validate:3d` CLI validator ready; Admin → 3D & Print Studio displays live asset counts).
- External GPU host configured via `VTON_WORKER_URL` for live AI Virtual Try-On inference (deploy pack with `requirements.txt`, `docker-compose.yml`, and `test_worker.py` ready under `infrastructure/vton-worker/`; Admin health check uses SSRF-safe env-only `ping-vton-worker`).
- Physical iOS/Android mobile QA for WebAR handoff, MediaPipe body-tracking beta FPS, and automated Playwright browser E2E run in a CI environment with Chromium.
- Optional shop-calibrated `.icc`/`.icm` CMYK profile upload inside Admin → 3D & Print Studio (built-in `sharp`/`libvips` CMYK ICC profile remains active until uploaded).

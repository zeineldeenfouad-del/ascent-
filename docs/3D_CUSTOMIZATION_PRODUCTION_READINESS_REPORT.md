# 3D Customization Production Readiness Report

**Status:** Software Architecture & Engine Complete (External Production Inputs Pending)  
**Policy:** No fabricated percentages or placeholder completions. Each gate below reflects verified workspace facts.

## 1. Ready Now (Verified In-App)

- Versioned Garment Asset Manifest contract & validation API (`src/lib/garmentManifest.ts`).
- Deterministic physical `mm` <-> UV <-> DPI coordinate mapping (`src/lib/printCoordinates.ts`).
- 9 printing technique profiles with PBR shader adjustments & material compatibility (`src/lib/printTechniques.ts`).
- Server-side pricing authority covering base garment, print method, zone count, artwork physical area (`mm²`), and bulk discounts (`src/lib/pricing.ts`).
- Server-side production export engine generating real 300 DPI transparent PNG, PDF production sheets, sanitized vector SVG, and CMYK ICC TIFF (`server/productionEngine.ts`).
- Strict upload safety (decompression-bomb pixel caps, MIME/magic-byte verification, SVG allowlist sanitization, path-traversal protection).
- Lazy-loaded Level A Standard WebAR (`@google/model-viewer` + customized GLB/USDZ + desktop QR handoff).
- Gated Level B MediaPipe live torso preview beta with explicit non-sizing notice and confidence gating.
- Live AI virtual try-on consent, async queue, compare, and one-click photo deletion UI.
- Isolated, commercially compliant GPU worker blueprint (`infrastructure/vton-worker/`).
- Shop CMYK `.icc`/`.icm` profile upload & revert pipeline (`server/iccProfiles.ts`) with `acsp` signature/size validation and Admin controls.
- 3D asset validator CLI (`npm run validate:3d`) checking `.glb`/`.gltf`/`.usdz` magic bytes, GLB v2 headers, and size budgets.
- Complete deployable GPU worker pack (`infrastructure/vton-worker/{requirements.txt,docker-compose.yml,test_worker.py}`) plus SSRF-safe Admin `Ping GPU Worker` health probe.
- Typed Playwright E2E spec (`tests/e2e/customization.spec.ts`, runnable via `npm run test:e2e` in CI/local environments with Chromium).
- Admin Customization & Production Console with External Release Gates counters (`licensedGlbCount`, `usdzCount`, `vtonWorkerConfigured`).

## 2. External Inputs Required Before Full Commercial Launch

| Gate | Requirement | Current State |
|---|---|---|
| Licensed Production GLBs/USDZs | Commercially licensed, UV-unwrapped, AO-baked GLB/USDZ garments (2–6 MB target, 9 MB cap) | Upload pipeline + `npm run validate:3d` CLI ready; awaiting external 3D artist/asset pack |
| Custom Press ICC Profile | Calibrated `.icc`/`.icm` profile matching shop CMYK ink & RIP software | Upload/revert UI & server pipeline ready; built-in `sharp` CMYK ICC fallback active until uploaded |
| Embroidery Digitization | Commercial DST/PES stitch digitization service/operator | Documented workflow flag; visual simulation only in browser |
| Isolated GPU Worker Host | Dedicated GPU server (12–24 GB VRAM) running `infrastructure/vton-worker/` with `VTON_WORKER_URL` set | Deploy pack (`docker-compose.yml`, `requirements.txt`, `test_worker.py`) delivered; live app honestly queues as `awaiting_worker` until hosted |
| Physical Mobile Device QA & E2E CI | Real mid-range Android (Scene Viewer / WebXR), iOS (Quick Look), and Chromium Playwright CI run | E2E spec delivered; pending physical hardware & CI browser run |
| Firestore Rules Deploy | Review and deploy updated `/firestore.rules` via Firebase Console/CLI | Local rules kept synchronized; external deploy requires project owner IAM permission |

## 3. Deployment & Rollback Notes

- Back up `.data/ascent-store.json` and Firestore collections before production rollout.
- New customization routes are additive and backward compatible with all existing 65 garments, seasonal events, accounts, and orders.
- Roll back any manifest version non-destructively via Admin -> Manifest Status -> `deprecated`.

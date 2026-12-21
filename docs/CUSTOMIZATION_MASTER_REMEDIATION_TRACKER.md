# Customization Master Remediation Tracker

**Date:** 2026-12-20

| ID | Severity | Finding | Remediation Applied | Status |
| --- | --- | --- | --- | --- |
| **REM-01** | **P0** | Sharp 0.35.6 CMYK TIFF downgraded to 3-channel `sRGB` when `.withMetadata({ density })` ran after ICC conversion | Moved `.withMetadata({ density })` before `.toColourspace('cmyk').withIccProfile(...)` and added runtime `cmyk`/`4ch` assertion in `server/productionEngine.ts` | **FIXED & VERIFIED** |
| **REM-02** | **P0** | Shared `'guest_session'` let guests list/delete each other's try-on photos; uploads lacked magic-byte check or EXIF strip | Unique per-job `ownerUid`, SHA-256 `deleteTokenHash` + `X-Tryon-Delete-Token`, `GET /api/tryon/jobs` returns `[]` unauth, Sharp magic-byte check + EXIF strip | **FIXED & VERIFIED** |
| **REM-03** | **P0** | Guest production artifact downloads open to anyone knowing/guessing artifact ID | Bound guest exports to one-time `accessToken` (SHA-256 hashed); download enforces owner, admin, or valid token (`401` otherwise) | **FIXED & VERIFIED** |
| **REM-04** | **P1** | `PrintProofModal` & `enqueueOrderProductionJobs` dropped artwork `dataUrl`/`svgText`/`mirrored`/`opacity` | Added `.data/production-sources/` sidecar persistence (`artworkRef`), synced `printTechnique`, resolved built-in/AI/custom artwork via `getDesignPreviewUrl()` | **FIXED & VERIFIED** |
| **REM-05** | **P1** | Single-pass SVG sanitizer vulnerable to `<scr<script>ipt>`, `<feImage>`, `animateMotion`, CSS exploits; duplicate weaker sanitizer in `server.ts` | Upgraded `server/svgSanitizer.ts` to 3-pass normalization + orphan closing tag stripping; centralized usage in `server.ts` | **FIXED & VERIFIED** |
| **REM-06** | **P1** | ICC upload checked header bytes only (accepted corrupt fake `acsp` buffer) | Added `verifyIccProfileWithSharp()` checking `CMYK` header + real libvips/Little CMS embedding | **FIXED & VERIFIED** |
| **REM-07** | **P1** | `productionEngine` dropped layers 2+ in SVG export, capped raster at `2400px`, ignored opacity, crashed PDF on Arabic/Kurdish text | Combined all zone SVG layers, raised cap to `4500px`, composited alpha opacity, added `toPdfSafeText()` | **FIXED & VERIFIED** |
| **REM-08** | **P1** | `StandardArModal` rendered uncustomized base GLB; QR query params never read | Added lazy `GLTFExporter`/`USDZExporter` live customized garment export in `GarmentViewport3D.tsx`; read `?arGarment=&arColor=` in `App.tsx` | **FIXED & VERIFIED (BUILD)** |
| **REM-09** | **P1** | `LiveBodyArBeta` lacked placed artwork overlay, leaked `PoseLandmarker`, and `/mediapipe-wasm` 404'd in dev mode | Composited front artwork onto tracked torso, called `poseLandmarker.close()`, mounted `/mediapipe-wasm` static middleware in `server.ts` | **FIXED & VERIFIED (DEV HTTP)** |
| **REM-10** | **P1** | `infrastructure/vton-worker/` route/env mismatch (`worker.py` vs `test_worker.py` vs `docker-compose.yml`) | Added `/v1/tryon` alias, `"license": "Apache-2.0"`, `hmac.compare_digest`, aligned `VTON_WORKER_AUTH_TOKEN`/`VTON_CALLBACK_SECRET` | **FIXED (PY SYNTAX OK)** |
| **REM-11** | **P2** | `firestore.rules` missing 40 of 65 garment IDs & optional customization fields | Expanded `isValidGarmentId` to all 65 IDs + added optional print/manifest fields | **CODE FIXED / DEPLOY IAM-BLOCKED** |
| **REM-12** | **P2** | Dead dependency `@react-spring/three`, missing `VTON_*` in `.env.example`, stale smoke TIFFs in `.data/production-artifacts/` | Removed `@react-spring/three`, documented `VTON_*` in `.env.example`, deleted stale pre-fix `prod_mxw1*` files | **FIXED & VERIFIED** |
| **REM-ARCH-01** | **P2** | Detached shadow monorepo dirs (`apps/`, `packages/`, `infrastructure/database/`, `pnpm-lock.yaml`) | Documented; preserved pending owner sign-off before deletion | **OPEN (Owner Decision)** |
| **REM-PERF-01** | **P2** | `dist/assets/index-*.js` is `6.1 MB` single chunk | Documented in benchmark report; recommend `React.lazy()` route splitting | **OPEN (Optimization)** |
| **REM-SEC-01** | **P2** | 10 transitive advisories in `bun audit` (`cross-spawn`, `websocket-driver`, `@grpc/grpc-js`) | Documented in license & security registers | **OPEN (Upstream Upgrade)** |
| **REM-EXT-01** | **P1** | 0 licensed external `.glb`/`.usdz` garment scans | Upload & validator pipeline ready; awaiting asset authoring/licensing | **BLOCKED (External Assets)** |
| **REM-EXT-02** | **P1** | No GPU host deployed for `VTON_WORKER_URL` | Worker blueprint & privacy UI ready; awaiting GPU deployment | **BLOCKED (External Infra)** |
| **REM-EXT-03** | **P2** | Physical iOS/Android AR QA & Playwright Chromium E2E | Not runnable in headless Linux container | **BLOCKED (External Hardware/CI)** |

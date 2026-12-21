# AR and Virtual Try-On Operational Verification

**Date:** 2026-12-20

## 1. Level A — Standard WebAR (`@google/model-viewer`)
- **Component:** `src/components/StandardArModal.tsx` (lazy-loads `model-viewer-6rHuwxJw.js`, `584 KB`).
- **Customization Fidelity Fix:** Previously rendered an uncustomized base `glbUrl` (or static thumbnail). Now invokes lazy `GLTFExporter` (`79 KB` chunk) and `USDZExporter` (`46 KB` chunk) on `GarmentViewport3D.tsx`'s live `builtRef.current.group` so AR launches with the **customer's actual placed artwork and fabric tone**, falling back to the manifest's licensed `glbUrl`/`usdzUrl` if provided. Object URLs are cleanly revoked on unmount/close.
- **QR Handoff Deep-Link Fix:** `POST /api/ar/qr` generates a scannable QR code pointing to `?arGarment=...&arColor=...`. `src/App.tsx` now reads those query parameters on mount and opens Studio directly to the matching garment & color.
- **Verification Status:** Build & lazy chunks verified. **Physical iOS Quick Look & Android Scene Viewer QA: BLOCKED (no physical mobile devices in audit environment).**

## 2. Level B — Gated MediaPipe Live Body-Tracking AR Beta
- **Component:** `src/components/LiveBodyArBeta.tsx` (lazy-loads `vision_bundle-Hdbimv7Z.js`, `194 KB`).
- **Fixes Applied:**
  - Mounted `/mediapipe-wasm` statically in `server.ts` so dev mode returns `200 application/javascript` instead of SPA `index.html`.
  - Composited customer's placed front artwork layers (`GRAPHIC_DESIGNS` + `getDesignPreviewUrl`) onto the shoulder/hip tracked torso overlay.
  - Stored `PoseLandmarker` in a ref and called `poseRef.current.close()` inside `stopCamera()` and unmount cleanup to eliminate WASM/GPU memory leaks.
- **Verification Status:** `/mediapipe-wasm/vision_wasm_internal.js` live HTTP `200` verified. **Live webcam frame-rate & pose-accuracy QA: BLOCKED (headless container has no camera device).**

## 3. AI Virtual Try-On (Isolated GPU Worker Blueprint)
- **Contract Alignment Fixes (`infrastructure/vton-worker/`):**
  - Added `"license": "Apache-2.0"` to `/health` response.
  - Exposed `/v1/tryon` route alias alongside `/jobs`.
  - Used `hmac.compare_digest` for constant-time auth verification and aligned `docker-compose.yml` env vars (`VTON_WORKER_AUTH_TOKEN`, `VTON_CALLBACK_SECRET`).
  - Explicitly excludes restricted `fashn-human-parser` (SegFormer/NVIDIA license).
- **Frontend & Privacy Fixes (`src/components/VirtualTryOnModal.tsx`, `server/customizationRoutes.ts`):**
  - Sends Firebase Bearer header when signed in; manages per-job guest `deleteToken` via `X-Tryon-Delete-Token` header.
  - Captures and sends a customized 3D garment reference snapshot (`garmentReferenceDataUrl`).
  - Server decodes, dimension-caps (`<= 4096px`), validates magic bytes, and strips EXIF metadata via Sharp before saving privately.
- **Verification Status:** Python `py_compile` passed; live HTTP privacy & spoof checks passed (`401`/`401`/`200`, spoof `400`). **Live GPU inference: BLOCKED (no GPU host or `VTON_WORKER_URL` configured; `fastapi` not installed in Node web container).**

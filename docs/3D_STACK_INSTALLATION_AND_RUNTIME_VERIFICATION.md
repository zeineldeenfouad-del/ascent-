# 3D Stack Installation and Runtime Verification

**Date:** 2026-12-20  
**Runtime Environment:** Linux container · Node.js `v22.24.0` · Bun `v1.4.5` (`bun.lock` active) · Python 3

---

## 1. Classification Summary

| Technology / Tool | Installed / Version | Classification | Evidence of Actual Runtime Usage |
| --- | --- | --- | --- |
| **Three.js** | `three` (in `package.json`, types `^0.187.0`) | **Selected and operational** | Core renderer, PBR materials, `GLTFExporter` & `USDZExporter` in `GarmentViewport3D.tsx` |
| **React Three Fiber** | `@react-three/fiber ^9.8.2` | **Selected and operational** | Imported & mounted in `GarmentViewport3D.tsx` |
| **Drei** | `@react-three/drei ^10.7.9` | **Selected and operational** | Imported in `GarmentViewport3D.tsx` (note: pulls vulnerable transitive `cross-spawn@7.0.6`) |
| **@react-spring/three** | Removed (was `^10.1.2`) | **Removed (Dead dependency)** | Had 0 references across `src/`, `server/`, `scripts/`, `tests/` |
| **@google/model-viewer** | `^4.4.0` | **Selected and operational** | Lazy-loaded chunk (`584 KB`) in `StandardArModal.tsx` |
| **@mediapipe/tasks-vision** | `^1.2.3` | **Selected and operational (model fetch external)** | Lazy chunk (`194 KB`) in `LiveBodyArBeta.tsx`; WASM runtime (29 MB) served at `/mediapipe-wasm` (HTTP `200` dev + copied on build) |
| **Draco / Basis Universal** | Bundled in `dist/assets/` | **Selected and operational** | `draco_decoder` (`703 KB` JS + `280/188 KB` WASM), `basis_transcoder` (`57 KB` JS + `515 KB` WASM) |
| **Sharp (libvips + Little CMS)** | `sharp 0.35.6` | **Selected and operational** | Generates 300 DPI PNG, true 4-ch CMYK ICC TIFF, EXIF-strips try-on uploads, verifies ICC uploads |
| **pdf-lib** | Installed | **Selected and operational** | Produces print-ready PDF production sheets in `server/productionEngine.ts` |
| **qrcode** | Installed (`@types/qrcode ^1.5.6`) | **Selected and operational** | Powers `POST /api/ar/qr` scannable desktop->mobile WebAR handoff |
| **ImageMagick (`convert`/`identify`)** | System binary present | **Installed (auxiliary CLI)** | Available for external proofing checks; `magick` alias absent |
| **ffmpeg** | System binary present | **Installed (auxiliary CLI)** | Not required for core still-print/WebGL runtime |
| **Blender / Material Maker / GarmentCode / Seamly2D** | **Not installed** | **Not applicable to web runtime** | Dedicated offline asset-authoring toolchain; upload outputs via Admin GLB/USDZ pipeline |
| **Inkscape** | **Not installed** | **Not selected for web runtime** | Replaced by Sharp librsvg + custom multi-pass SVG sanitizer |
| **gltf-validator** | **Not installed** | **Selected (CI external)** | Runtime upload checks use `validate3dModelBuffer()` (`src/lib/productAssets.ts`) |
| **Playwright / Chromium** | **Not installed** | **Blocked in container** | `tests/e2e/customization.spec.ts` present and excluded from `tsc`; requires CI Chromium runner |
| **FASHN VTON v1.5 / PyTorch / FastAPI** | Blueprint in `infrastructure/vton-worker/` | **Blocked by infrastructure** | Python syntax checked (`py_compile` pass); `fastapi`/`torch`/GPU host not present in Node web container |
| **pnpm** | **Not installed** | **Legacy drift** | `pnpm-lock.yaml` remains from detached shadow monorepo; active manager is `bun` |
| **React Three Postprocessing / Fabric.js / Konva.js / Zustand** | **Not installed** | **Not selected (documented)** | Native R3F/Canvas 2D custom layer engine + React state satisfy requirements without duplicate state libraries |
| **ONNX Runtime Web / TensorFlow.js / OpenCV** | **Not installed** | **Not selected (documented)** | Covered by `@mediapipe/tasks-vision` WASM for gated Live Body AR beta |

---

## 2. Clean Build & Reproducibility Evidence
- `tsc --noEmit` (`lint_applet`): exit `0`, 0 errors.
- `vite build` (`compile_applet`): succeeded; `GLTFExporter` (`79 KB`), `USDZExporter` (`46 KB`), `model-viewer` (`584 KB`), and `vision_bundle` (`194 KB`) cleanly code-split.
- `npx tsx --test src/lib/*.test.ts`: `48/48` tests passing.
- `npm run validate:3d`: exit `0` (`assetsFound: 0`).
- `.env.example` updated with `VTON_WORKER_URL`, `VTON_WORKER_AUTH_TOKEN`, and `VTON_CALLBACK_SECRET` placeholders.

# Customization Performance Benchmark Report

**Date:** 2026-12-20  
**Environment:** Linux container · Node `v22.24.0` · Bun `v1.4.5` · CPU-only (no GPU acceleration)

## 1. Production Bundle Sizes (Measured from `dist/assets/`)
| Asset Chunk | Size | Loading Strategy | Assessment |
| --- | --- | --- | --- |
| `index-DnODGRgB.js` | **6.1 MB** | Eager (initial load) | **HIGH — Optimization Recommended** (split Three.js/Studio/Admin/Design datasets into dynamic `import()` routes) |
| `index-BKjHJTGD.css` | **165 KB** | Eager | Acceptable |
| `model-viewer-6rHuwxJw.js` | **584 KB** | Lazy (on AR modal open) | Good |
| `vision_bundle-Hdbimv7Z.js` | **194 KB** | Lazy (on Live AR Beta start) | Good |
| `GLTFExporter-CkTghQ4T.js` | **79 KB** | Lazy (on AR export) | Good |
| `USDZExporter-CJCUaDH8.js` | **46 KB** | Lazy (on AR export) | Good |
| `draco_decoder` (JS + WASM) | `703 KB` + `280 KB`/`188 KB` | On-demand decoder | Good |
| `basis_transcoder` (JS + WASM) | `57 KB` + `515 KB` | On-demand transcoder | Good |
| `@mediapipe/tasks-vision/wasm` | `29 MB` total on disk | Served on-demand from `/mediapipe-wasm` | Good (not bundled in JS) |

## 2. Server-Side Production File Generation Benchmarks
| Workload | Dimensions | Formats Emitted | Measured Time | Output Notes |
| --- | --- | --- | --- | --- |
| Live HTTP `POST /api/production/generate` (1 SVG layer, DTG tee) | `3307 × 4252 px` (`280 × 360 mm` @ 300 DPI) | PNG + CMYK TIFF + SVG + PDF | **8,302 ms** | CMYK TIFF: `1,029,210 B` (`961,644 B` ICC profile) |
| Unit test `auditRemediation.test.ts` (2 SVG + 1 raster + Arabic/Kurdish PDF) | `3307 × 4252 px` @ 300 DPI | PNG + CMYK TIFF + SVG + PDF | **10,540 ms** | Includes Little CMS CMYK conversion |
| Unit test `productionEngine.test.ts` (multi-layer stress) | Up to `4500 px` cap | PNG + CMYK TIFF + SVG + PDF | **10,503 ms** | Ran cleanly in Node process |

## 3. Optimization Recommendations (P2/P3)
1. **Route-level code splitting:** Split `StudioView`, `AdminPanel`, and static artwork tables (`src/data/atelierDesigns100.ts`, etc.) with `React.lazy()` to bring initial `index.js` under `1 MB`.
2. **Async job queue worker:** `8–11 s` CPU time per 300 DPI CMYK bundle is healthy for background `enqueueOrderProductionJobs()`, but under heavy concurrent checkout load it should move to a dedicated BullMQ/worker process or Cloud Run Job so Express event loop stays responsive.
3. **Browser frame-rate & mobile thermal QA:** Measure 60 FPS target on mid-tier Android/iOS devices once external GLB/USDZ scans are uploaded.

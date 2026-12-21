# 3D Customization Technology Compatibility Matrix

Evaluation of all 29 candidate open-source technologies against ASCENT SHOP's live React 19 + Vite 8 + Express 4 + Firebase + Three.js 0.187 stack.

| # | Technology | Proposed Purpose | Compatibility | License | Decision | Rationale |
|---|---|---|---|---|---|---|
| 1 | Blender | Central garment modeling pipeline | Offline tool | GPLv3 (outputs unrestricted) | **Adopt (Offline Pipeline)** | Industry standard for authoring real-world GLB/USDZ garment assets with UVs and LODs. |
| 2 | GarmentCode | Parametric pattern generation | Offline Python | MIT | **Adopt (Optional Offline)** | Useful for generating sewing patterns exported to Blender. Not bundled in web runtime. |
| 3 | Seamly2D | Manufacturing pattern prep | Offline Desktop | GPLv3 | **Defer (Manufacturing)** | Only needed when sending graded flat patterns to cut-and-sew mills. |
| 4 | Material Maker | Procedural fabric PBR textures | Offline Desktop | MIT | **Adopt (Offline Authoring)** | Produces seamless CC0-like PBR normal/roughness/AO maps exported to PNG/WebP. |
| 5 | Three.js | Real-time PBR 3D rendering | **Already installed (`0.187.0`)** | MIT | **Adopted & Extended** | Core engine for live garment viewport, GLB/USDZ export, and material overrides. |
| 6 | React Three Fiber | React 3D integration | **Already installed (`9.8.2`)** | MIT | **Adopted & Extended** | Clean React 19 lifecycle integration without competing renderers. |
| 7 | Drei | 3D rendering utilities | **Already installed (`10.7.9`)** | MIT | **Adopted** | Used for `Environment`, `Lightformer`, `OrbitControls`. |
| 8 | React Three Postprocessing | Advanced post effects | Optional | MIT | **Reject / Defer** | Excessive bloom/grading distorts printed garment color accuracy and hurts mobile FPS. |
| 9 | Fabric.js | Interactive 2D artwork editor | Competes with existing UV canvas | MIT | **Reject (Avoid Duplication)** | Existing `SidePrintCanvas` + projected handles already sync directly to 3D with zero mesh rebuild. |
| 10 | Konva.js | Alternative 2D editor | Competes with existing UV canvas | MIT | **Reject (Avoid Duplication)** | Same rationale as Fabric.js; avoids shipping two canvas runtimes. |
| 11 | Zustand | Customization state | Already bundled transitively by R3F | MIT | **Defer (Reuse React State)** | Existing React state + immutable history keeps single state architecture without churn. |
| 12 | glTF Transform | Automated 3D optimization | Node CLI / offline | MIT | **Adopt (Asset Pipeline)** | Used offline in build/ingest pipeline to optimize meshes and textures. |
| 13 | Meshoptimizer | Geometry compression | Transitive with `@types/three` | MIT | **Adopt (Asset Pipeline)** | Shrinks production GLB downloads toward 2–6 MB target. |
| 14 | Draco | Geometry compression | Transitive with `three-stdlib` | Apache 2.0 | **Adopt (Asset Pipeline)** | Standard compact geometry decoder when licensed GLBs arrive. |
| 15 | Basis Universal / KTX2 | GPU texture compression | Optional GLB asset pipeline | Apache 2.0 | **Adopt (Asset Pipeline)** | Recommended for uploaded production GLB texture sets. |
| 16 | glTF Validator | 3D asset validation | Server/CLI validation | Apache 2.0 | **Adopt (Asset Gate)** | Pair with existing magic-byte GLB/glTF validator on admin upload. |
| 17 | Google Model Viewer | Standard WebAR | **Installed (`@google/model-viewer`)** | Apache 2.0 | **Adopted (Lazy-Loaded)** | Powers Android Scene Viewer, WebXR, and iOS Quick Look USDZ with zero main-bundle impact. |
| 18 | WebXR | Browser-native AR | Supported via Model Viewer + detection | W3C / Built-in | **Adopted (Progressive)** | Enabled automatically on compatible Android browsers with graceful fallback. |
| 19 | MediaPipe | Body tracking & segmentation | **Already installed (`@mediapipe/tasks-vision 1.2.3`)** | Apache 2.0 | **Adopted (Gated Beta)** | WASM assets already bundled via `vite.config.ts`; powers Level B torso preview beta. |
| 20 | ONNX Runtime Web | Browser AI inference | Heavy WASM payload | MIT | **Defer** | MediaPipe already covers lightweight pose landmarks; avoid extra MBs until needed. |
| 21 | OpenCV | CV / image processing | Heavy WASM/native | Apache 2.0 | **Reject (Web Runtime)** | Sharp covers server imaging and Canvas covers browser preprocessing with far lower overhead. |
| 22 | FASHN VTON v1.5 | Self-hosted AI virtual try-on | Isolated Python GPU worker | Apache 2.0 (core only!) | **Adopt in Blueprint Only** | Core weights are Apache 2.0; **exclude** restricted `fashn-human-parser` dependency. |
| 23 | PyTorch | Server-side AI inference | Isolated GPU container only | BSD-3-Clause | **Adopt in Blueprint Only** | Never installed inside the Node.js web server container. |
| 24 | Sharp | High-res raster + CMYK TIFF | **Installed (`sharp`)** | Apache 2.0 | **Adopted (Server Engine)** | Generates 300 DPI transparent PNG, ICC CMYK TIFF, and image decompression-bomb guards. |
| 25 | Little CMS | Color management | Bundled via `libvips` in `sharp` | MIT | **Adopted via Sharp** | Powers ICC color profile conversion inside Sharp without extra native bindings. |
| 26 | PDF-lib | Production PDF sheets | **Installed (`pdf-lib`)** | MIT | **Adopted (Server Engine)** | Generates deterministic print-ready PDF proofs & placement sheets server-side. |
| 27 | Inkscape | Vector artwork processing | Heavy native binary | GPLv2+ | **Defer (Optional Worker)** | Allowlist SVG sanitizer + Sharp covers vector export cleanly in Node environments. |
| 28 | HarfBuzz | Arabic / Kurdish text shaping | Native browser canvas shaping | MIT | **Browser-Native + Verify** | Chromium/Safari native HarfBuzz shapes AR/CKB RTL text correctly in Canvas 2D textures. |
| 29 | rembg | Background removal | Python ONNX / model-license variance | MIT code (check weights!) | **Defer / Replace** | Existing client canvas edge/color removal handles uploads locally without restricted weights. |

## Final Recommended Stack

- **Web Client:** React 19, Vite 8, Tailwind v4, Three.js 0.187, R3F 9.8, Drei 10.7, lazy `@google/model-viewer`, existing `@mediapipe/tasks-vision` 1.2.3.
- **Server Engine:** Express 4 (`tsx server.ts`), `sharp` (Apache 2.0 / libvips + Little CMS), `pdf-lib` (MIT), `qrcode` (MIT), zero-dependency strict SVG allowlist sanitizer, existing `server/adminSecurity.ts` & `server/marketplaceStore.ts` + Firestore rules.
- **External Worker Blueprint:** Isolated FastAPI + PyTorch container targeting Apache 2.0 `fashn-vton-1.5` core weights only, with commercially permissive parser guidance.

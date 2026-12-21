# Open-Source License Register (SBOM)

Maintained for commercial deployment compliance. Verify upstream licenses before upgrading any package or adding external model weights/assets.

## 1. Runtime Web & Server Dependencies

| Package | Version | SPDX License | Commercial Use | Role / Notes |
|---|---|---|---|---|
| `react` / `react-dom` | `19.0.1` | MIT | Allowed | UI runtime |
| `three` | `0.187.0` | MIT | Allowed | 3D WebGL PBR engine & GLB/USDZ exporters |
| `@react-three/fiber` | `9.8.2` | MIT | Allowed | React renderer for Three.js |
| `@react-three/drei` | `10.7.9` | MIT | Allowed | Camera/lighting helpers |
| `@react-spring/three` | `10.1.2` | MIT | Allowed | Spring transitions |
| `@google/model-viewer` | installed | Apache-2.0 | Allowed | Lazy-loaded Level A WebAR / Scene Viewer / Quick Look |
| `@mediapipe/tasks-vision` | `1.2.3` | Apache-2.0 | Allowed | Local WASM pose landmark tracking (Level B beta) |
| `sharp` (+ bundled `libvips` / Little CMS) | installed | Apache-2.0 (`libvips` LGPL-2.1+, dynamic/linked per Sharp prebuilt) | Allowed | Server 300 DPI PNG & CMYK ICC TIFF generation |
| `pdf-lib` | installed | MIT | Allowed | Server print-ready PDF production sheet generator |
| `qrcode` | installed | MIT | Allowed | Desktop-to-mobile AR QR code handoff |
| `express` | `4.21.2` | MIT | Allowed | Backend REST API |
| `firebase` | `13.4.0` | Apache-2.0 | Allowed | Auth & Firestore client SDK |
| `lucide-react` | `0.546.0` | ISC | Allowed | Icons |
| `motion` | `12.23.24` | MIT | Allowed | UI animations |
| `libphonenumber-js` | `1.13.17` | MIT | Allowed | Checkout phone validation |
| `tailwindcss` | `4.3.3` | MIT | Allowed | Design tokens & RTL styling |
| `dotenv` | `17.2.3` | BSD-2-Clause | Allowed | Environment configuration |

## 2. Offline / Blueprint AI Model Weight Audit

| Model / Asset | License | Commercial Status | Action |
|---|---|---|---|
| **FASHN VTON v1.5 (Core model weights)** | Apache-2.0 | **Allowed** | Approved strictly **without** restricted parsing weights in `infrastructure/vton-worker/`. |
| `fashn-human-parser` (SegFormer-B4 fine-tune) | NVIDIA Source Code License (non-commercial) | **BLOCKED** | Explicitly excluded. Use maskless core mode or commercially permissive Apache-2.0/MIT parser. |
| CatVTON / IDM-VTON / FitDiT | Non-commercial / research weights | **BLOCKED** | Never deploy without explicit commercial licensing. |
| `rembg` (default U2Net/ISNet weights) | Varying upstream model terms | **Not deployed** | Kept out of production; existing client canvas background remover is zero-dependency. |

## 3. Garment & Studio Media Assets

- Generated blank studio front/back photos (`public/studio-photos/*.jpg`): Created specifically for ASCENT SHOP; zero third-party logos or copyrighted artwork.
- Procedural PBR normal/weave maps (`src/three/fabricTextures.ts`): Original repository code (no external texture license burden).
- External GLB/USDZ packs uploaded via Admin: Administrator must supply valid license metadata (`spdx`, `attribution`, `commercialAllowed: true`) before publishing.

## 4. Notices Requirement

Preserve Apache-2.0 NOTICE and MIT copyright statements in distribution bundles when shipping commercial builds.

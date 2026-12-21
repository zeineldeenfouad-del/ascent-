# Open-Source License and Dependency Register

**Updated:** 2026-12-20 (Post-Implementation Audit)

## 1. Active Runtime Dependencies & License Classification

| Package / Asset | Version / Source | License | Commercial Use | Audit Notes |
| --- | --- | --- | --- | --- |
| `react` / `react-dom` | In `package.json` | MIT | Allowed | Active UI runtime |
| `three` | Types `^0.187.0` | MIT | Allowed | Core 3D renderer + `GLTFExporter`/`USDZExporter` |
| `@react-three/fiber` | `^9.8.2` | MIT | Allowed | Mounted in `GarmentViewport3D.tsx` |
| `@react-three/drei` | `^10.7.9` | MIT | Allowed | Monitor transitive `cross-spawn@7.0.6` advisory |
| ~~`@react-spring/three`~~ | ~~`^10.1.2`~~ | MIT | Allowed | **REMOVED** during audit (0 code references) |
| `@google/model-viewer` | `^4.4.0` | Apache-2.0 | Allowed | Lazy-loaded Standard WebAR viewer |
| `@mediapipe/tasks-vision` | `^1.2.3` | Apache-2.0 | Allowed | Lazy-loaded Live Body AR beta; WASM served at `/mediapipe-wasm` |
| `sharp` (libvips + Little CMS) | `0.35.6` | Apache-2.0 / LGPL-2.1+ (libvips) / MIT (lcms) | Allowed (dynamic) | Server-side 300 DPI PNG, CMYK ICC TIFF, EXIF stripping |
| `pdf-lib` | In `package.json` | MIT | Allowed | Print-ready PDF sheet export |
| `qrcode` | Types `^1.5.6` | MIT | Allowed | Desktop->mobile WebAR QR handoff |
| `express` | `^4.21.2` | MIT | Allowed | Backend API server |
| `firebase` | `^13.4.0` | Apache-2.0 | Allowed | Monitor transitive `@grpc/grpc-js` & `websocket-driver` advisories |
| `@google/genai` | `^2.4.0` | Apache-2.0 | Allowed | AI SVG motif & stylist endpoints |
| `tailwindcss` | `^4.3.3` | MIT | Allowed | Styling system |
| `libphonenumber-js` | `^1.13.17` | MIT | Allowed | Checkout phone validation |
| **FASHN VTON v1.5 Core** (Blueprint) | `infrastructure/vton-worker/` | **Apache-2.0** | Allowed | GPU host pending; **restricted `fashn-human-parser` (SegFormer/NVIDIA) strictly excluded** |

## 2. Vulnerability Summary (`bun audit` — 2026-12-20)
- **Total:** `10` transitive advisories (`1 critical`, `8 high`, `1 low`)
  - `cross-spawn@7.0.6` (`@react-three/drei > cross-env > cross-spawn`): 1 critical, 2 high (Windows batch command/arg injection)
  - `websocket-driver@0.8.0` (`firebase > @firebase/database-compat > @firebase/database > faye-websocket`): 5 high
  - `@grpc/grpc-js@1.9.16` (`firebase > @firebase/firestore-compat > @firebase/firestore`): 1 high, 1 low
- **Action:** Schedule upstream dependency refresh for `firebase` and `@react-three/drei`, and confirm zero copyleft/restricted model weights enter `infrastructure/vton-worker/`.

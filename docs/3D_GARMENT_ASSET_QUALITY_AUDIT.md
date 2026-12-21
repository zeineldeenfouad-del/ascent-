# 3D Garment Asset Quality Audit

**Date:** 2026-12-20

## 1. Current Asset Inventory
| Asset Source | Count | Physical Format | Status |
| --- | --- | --- | --- |
| Manifest-defined studio garments | **65** | TypeScript + `.data/store.json` (`mm` units, XS–XXL measurements, print zones) | **VERIFIED** |
| Procedural Three.js garment geometry | **65** | Runtime-built meshes with PBR fabric sheen/normal/roughness & live decal/artwork projection | **VERIFIED** |
| Licensed studio `.glb` / `.gltf` scans | **0** | Checked `public/` and `.data/product-models/` via `npm run validate:3d` | **PENDING EXTERNAL ASSETS** |
| Native iOS `.usdz` scans | **0** | Checked `public/` and `.data/product-models/` | **PENDING EXTERNAL ASSETS** |
| Runtime-exported customized `.glb` / `.usdz` | **Dynamic (on-demand)** | `GLTFExporter` + `USDZExporter` invoked inside `GarmentViewport3D.tsx` when WebAR modal opens | **IMPLEMENTED / MOBILE QA PENDING** |

## 2. Asset Pipeline & Validation Gates
- **Upload Endpoint:** `POST /api/admin/customization/manifests/:id/upload-asset` (admin-authenticated, rate-limited).
- **Header & Format Guard:** `validate3dModelBuffer()` verifies GLB v2 magic/version, glTF JSON integrity, and USDZ ZIP archive magic bytes while rejecting traversal filenames.
- **Directory Hygiene:** `npm run validate:3d` scans both `public/` and `.data/product-models/` and returns exit code `0` with explicit status `"pending_external_glb_usdz"`.
- **Recommendation:** Author or license 10–15 hero garment scans (t-shirt, oversized tee, hoodie, zip hoodie, sweatshirt, polo, jersey, cap, tote/backpack) in Blender/Clo3D/GarmentCode using millimeter scale, clean non-overlapping UVs per print zone, and upload via Admin -> 3D & Print Studio. Once uploaded, optimize externally with `gltf-transform` (Draco + KTX2) and validate with `gltf-validator`.

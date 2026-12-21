# Garment Asset Standard

This specification defines the reusable machine-readable manifest contract implemented in `src/lib/garmentManifest.ts` for all customizable apparel categories.

## 1. Initial Supported Categories (11 Core + Full 65-Item Catalog)

Regular-fit T-shirt (`tshirt`), Oversized T-shirt (`oversized_tshirt`), Slim-fit T-shirt (`slim_tshirt` / fitted alias), Hoodie (`hoodie`), Sweatshirt (`sweatshirt`), Polo shirt (`polo`), Sports jersey (`soccer_jersey`, `basketball_jersey`, `football_jersey`), Jacket (`jacket`, `leather_jacket`, `bomber_jacket`, `puffer_jacket`, `varsity_jacket`), Cap (`cap`), Trousers (`pant`, `jeans`, `cargo_pants`, `joggers`, `sweatpants`), Tote bag (`tote`).

## 2. Manifest Schema Fields

| Field | Type | Description |
|---|---|---|
| `id` | `string` | Unique manifest identifier (e.g., `garment_hoodie_v1`) |
| `garmentType` | `GarmentType` | Links to existing ASCENT SHOP catalog product |
| `version` | `string` | Semantic version (`1.0.0`) — increments on geometry/UV edits |
| `status` | `'draft' \| 'published' \| 'deprecated'` | Publication state controlling customer visibility |
| `assetSource` | `'procedural' \| 'studio_photo' \| 'licensed_glb'` | Honest origin classification (no fake photoreal claims) |
| `units` | `'mm'` | Real-world physical dimension unit |
| `glbUrl` / `usdzUrl` | `string?` | Optional custom GLB/glTF and iOS Quick Look USDZ paths |
| `lodLevels` | `Array<{ level, url, maxTriangles }>` | Optional multi-LOD assets for mobile performance |
| `rigged` / `animations` | `boolean` / `string[]` | Optional skeletal rig and animation clip names |
| `dimensionsMm` | `{ width, height, depth }` | Real-world base size M bounding measurements |
| `sizeMeasurementsMm` | `Record<GarmentSize, { chest, length, sleeve }>` | Size-specific measurements for scaling print zones |
| `materialSlots` | `Array<{ slot, fabric, maps }>` | Named slots (`body`, `trim`, `collar`, `cuffs`) + PBR maps |
| `supportedPrintTechniques` | `PrintTechniqueId[]` | Allowed print processes for this garment material |
| `printZones` | `GarmentPrintZoneSpec[]` | Physical `mm` width/height, bleed, safe margin, min DPI, UV rect |
| `license` | `{ spdx, attribution, commercialAllowed }` | License record tied to `OPEN_SOURCE_LICENSE_REGISTER.md` |

## 3. Target Production Asset Budgets

- **Target GLB size:** 2–6 MB (Draco + Meshoptimizer + KTX2/WebP textures).
- **Geometry:** Clean watertight shell, proper outward normals, non-overlapping UV islands per printable zone.
- **Materials:** Separate albedo/normal/roughness/AO maps; neutral white base albedo when dynamic color tinting is enabled.
- **Versioning rule:** Historical orders freeze the exact `manifestId` + `version` so editing or publishing a new garment model never alters prior order records.

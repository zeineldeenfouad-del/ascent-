# 3D Customization Administration Guide

## 1. Accessing the Customization Console

Sign in to the ASCENT SHOP Owner Admin Panel and open **3D Studio & Print Production** (protected by existing owner authentication and TOTP/passcode checks in `server/adminSecurity.ts`).

## 2. Publishing a New Garment Without Code Changes

1. Open **Garment Manifests** -> **Add / Update Manifest**.
2. Enter a unique Manifest ID (e.g., `garment_tee_heavy_v2`), link it to an existing `garmentType`, and set the semantic version (`2.0.0`).
3. Choose the honest `assetSource`: `licensed_glb` (after uploading a validated `.glb`), `studio_photo`, or `procedural`.
4. Provide license fields (`SPDX`, attribution, commercial confirmation) before flipping status to `published`.
5. Configure **Print Zones in Millimeters (`mm`)**: physical width/height, bleed margin, safe margin, minimum DPI, and UV bounds.
6. Select allowed **Printing Techniques** (`dtg`, `dtf`, `sublimation`, `screen_print`, `htv`, `embroidery`, `puff`, `metallic_foil`, `reflective`).

## 3. Generating & Downloading Production Files

1. Open **Production Jobs & Bundles**.
2. Select a customized order or trigger a manual proof generation for any design snapshot.
3. Download individual checksummed artifacts:
   - `zone_300dpi.png` — Transparent 300 DPI raster print file
   - `production_sheet.pdf` — Placement sheet with `mm` dimensions & DPI audit
   - `artwork_sanitized.svg` — Sanitized vector artwork (when SVG source exists)
   - `zone_cmyk.tif` — CMYK TIFF with embedded ICC color profile
4. If a job fails, review the error note and click **Retry Job** once the source asset issue is fixed.

## 4. Monitoring AR & AI Virtual Try-On Health

- **Standard WebAR (Level A):** Enabled automatically in customer browsers via lazy-loaded `@google/model-viewer`. The garment is exported to GLB in the browser (`src/three/arExport.ts`); `model-viewer` converts it to USDZ on iPhone. The QR code opens the same garment and colour, without the customer's artwork, on the address the shop is being viewed from, so share it from the published shop.
- **MediaPipe Live AR Beta (Level B):** Works client-side using `/mediapipe-wasm`; no server GPU needed.
- **AI Virtual Try-On Worker:** Configure `VTON_WORKER_URL` and `VTON_WEBHOOK_SECRET` in server environment variables to activate live inference against your isolated GPU container (`infrastructure/vton-worker/`). While unset, the UI honestly reports the worker as awaiting GPU deployment.

## 5. Rollback Procedure

- Historical orders freeze their exact `manifestId` + `version` and design snapshot. To revert a bad garment update, set the newer manifest version to `deprecated` and republish the prior version (`1.0.0`).

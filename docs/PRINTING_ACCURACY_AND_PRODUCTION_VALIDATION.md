# Printing Accuracy and Production Validation

**Date:** 2026-12-20

## 1. Critical Defects Found & Remediated
1. **CMYK TIFF silently downgraded to sRGB (FIXED — P0):** Sharp `0.35.6` resets output color space back to 3-channel `srgb` when `.withMetadata({ density })` is called *after* `.toColourspace('cmyk').withIccProfile(...)`. Reordered `.withMetadata({ density })` *before* CMYK conversion and added a runtime assertion verifying `space === 'cmyk' && channels === 4`.
2. **Raster platen cap limited DPI below 300 (FIXED — P1):** Raised canvas cap from `2400px` -> `4500px`, yielding full 300 DPI (`3307×4252 px` on a standard `280×360 mm` t-shirt chest zone).
3. **Dropped layers in vector SVG export (FIXED — P1):** Replaced `svgParts[0]` with a single composite `<svg>` carrying physical mm transform groups for **all** placed vector/text layers.
4. **Ignored layer opacity & missing mirroring in print engine (FIXED — P1):** Applied alpha-channel opacity compositing and horizontal mirror transforms inside both raster and vector pipelines.
5. **Arabic/Kurdish crash in `pdf-lib` (FIXED — P1):** Added `toPdfSafeText()` so WinAnsi Helvetica metadata never throws on RTL/Unicode titles (full glyphs render inside PNG, TIFF, and SVG deliverables).
6. **Dropped artwork during order auto-queueing & print proof modal (FIXED — P1):** Added `.data/production-sources/` sidecar persistence referenced by `artworkRef`, and wired `PrintProofModal.tsx` to resolve actual high-res artwork via `getDesignPreviewUrl(designMeta, edition, 1024)`.
7. **Corrupt ICC profile bypass (FIXED — P1):** Added `verifyIccProfileWithSharp()` requiring `acsp` signature, `CMYK` color space header (bytes 16–19), and successful libvips/Little CMS TIFF embedding before activating an uploaded ICC profile.

## 2. Live Runtime Binary Verification Evidence (2026-12-20)
Generated live via `POST /api/production/generate` (`8,302 ms` total for all 4 formats):
- **CMYK TIFF (`tiff_cmyk_icc`):**
  - `space`: **`cmyk`**
  - `channels`: **`4`**
  - `density`: **`300` DPI** (note: libtiff rational metric conversion may report `299` on some builds due to `11.811 px/mm` rounding)
  - `dimensions`: **`3307 × 4252 px`**
  - `iccBytes`: **`961,644` bytes** (embedded CMYK ICC profile)
  - `byteLength`: **`1,029,210` bytes**
- **Transparent PNG (`png_300dpi`):** verified RGBA (`hasAlpha: true`) and ~300 DPI.
- **Sanitized SVG (`svg_sanitized`):** verified multi-layer preservation (`<circle>` + `<rect>` both retained) with active/external threats stripped.
- **Production Sheet PDF (`pdf_sheet`):** verified valid `%PDF-` header and non-crash generation with mixed Kurdish/Arabic/English metadata.

## 3. Known Production Limitations
- `pdf-lib` `StandardFonts.Helvetica` renders WinAnsi characters only; embedding a licensed Noto Sans Arabic/Kurdish TTF font is recommended if RTL metadata must render directly as text inside the PDF job ticket header.
- End-to-end physical press color proof calibration (Pantone/Delta-E measurement against shop RIP) requires uploading the target print shop's `.icc`/`.icm` profile in Admin and printing a calibration swatch chart.

# Printing Production Specification

## 1. Deterministic Coordinate System (`src/lib/printCoordinates.ts`)

Every placed layer maps deterministically across all stages using the same specification:

1. **Original Artwork Pixels** (`naturalWidth × naturalHeight`)
2. **Normalized Studio Coordinates** (`x, y ∈ [-1, 1]`, `scale`, `rotationDeg`)
3. **Physical Millimeters (`mm`)** (`centerXmm`, `centerYmm`, `widthMm`, `heightMm` relative to the zone's real-world print platen)
4. **Garment UV Rect** (`u0, v0, u1, v1`)
5. **3D Garment PBR Canvas Texture & AR Export**
6. **Server-Side Print-Ready Files**

**Size Scaling:** Print zone physical capacity scales cleanly by garment size (`XS`–`XXL`) within machine platen limits (e.g., standard chest platen `280 × 360 mm` on medium tee; reduced proportionally on kids/XS).

## 2. Bleed, Safe Margins & DPI Gates

- **Default Bleed Margin:** `3 mm` (outer expansion tolerance for cut/trim edges)
- **Default Safe Margin:** `10 mm` (keep critical text/logos inside safe bounds)
- **Minimum Recommended Print DPI:** `300 DPI` (excellent), `150–299 DPI` (warning shown in studio), `< 150 DPI` (low-resolution warning flagged before checkout and in production PDF)
- Formula: `effectiveDpiX = sourceWidthPx / (widthMm / 25.4)`, `effectiveDpiY = sourceHeightPx / (heightMm / 25.4)`

## 3. Supported Printing Technique Profiles (`src/lib/printTechniques.ts`)

| Technique | Visual PBR Character | Relief / Thickness | Commercial Note |
|---|---|---|---|
| `dtg` | Matte ink absorbed into cotton fibers | Flat (`0.05 mm`) | Best on 100% cotton / fleece |
| `dtf` | Crisp semi-matte film transfer | Thin (`0.15 mm`) | Works on cotton, blends, polyester, nylon |
| `sublimation` | Fully dyed, zero feel | Zero (`0.0 mm`) | Light polyester garments only |
| `screen_print` | Vibrant opaque plastisol/water-base | Subtle (`0.2 mm`) | Ideal for solid graphics & bulk runs |
| `htv` | Smooth cut vinyl edge | Thin (`0.22 mm`) | Crisp names, jersey numbers & vector marks |
| `embroidery` | Raised directional satin thread sheen | High (`1.6 mm`) | **Requires separate DST/PES stitch digitization before sewing** |
| `puff` | Soft domed matte 3D ink | High (`2.0 mm`) | Requires puff additive screen setup |
| `metallic_foil` | Mirror-like low-roughness specular | Thin (`0.12 mm`) | Avoid harsh high-heat stretch washing |
| `reflective` | High-sheen retroreflective micro-bead | Thin (`0.18 mm`) | Safety / streetwear accent visibility |

## 4. Server-Side Output Bundle (`server/productionEngine.ts`)

Each approved customization generates reproducible, checksummed artifacts per print zone:

1. **Transparent PNG (`300 DPI`)** — rendered directly via `sharp` at exact pixel dimensions (`Math.round((widthMm / 25.4) * 300)`), never captured from WebGL screenshots.
2. **Production Sheet PDF** — generated via `pdf-lib` with order ID, SKU, garment version, print zone physical dimensions (`mm`), bleed/safe bounds, placement diagram, effective DPI audit, and technique instructions.
3. **Sanitized Vector SVG** — original SVG sanitized through strict allowlist XML rules (stripping `<script>`, `<foreignObject>`, DTD/ENTITY, `on*` handlers, and external URLs).
4. **CMYK ICC TIFF** — generated via `sharp`/`libvips` using `.toColourspace('cmyk')` + `.withIccProfile('cmyk')` (or uploaded custom shop `.icc` profile) and embedded metadata for commercial RIP software.

*Color accuracy note:* Screen previews use sRGB; commercial CMYK presses should supply their calibrated `.icc` profile to match final dye lots.

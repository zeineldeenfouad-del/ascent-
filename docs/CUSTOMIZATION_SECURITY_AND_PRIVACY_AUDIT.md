# Customization Security and Privacy Audit

**Date:** 2026-12-20

## 1. Security Summary & Hardened Safeguards
- **Guest Try-On Photo Isolation & EXIF Stripping:** Eliminated shared `'guest_session'` access. Unauthenticated `GET /api/tryon/jobs` returns `[]`; guest uploads receive a unique `ownerUid` (`guest_<jobId>`) and a one-time `deleteToken` (stored as SHA-256 `deleteTokenHash`, verified via timing-safe comparison on `X-Tryon-Delete-Token`). All person and garment reference photos are decoded via Sharp (`limitInputPixels: 40_000_000`), verified against real PNG/JPEG/WebP magic bytes, capped at `4096px`, and re-encoded to strip EXIF metadata before private disk storage.
- **Token-Gated Production Artifact Downloads:** Guest calls to `POST /api/production/generate` return a one-time `accessToken` (stored as SHA-256 `accessTokenHash`). `GET /api/production/artifacts/:id/download` now rejects unauthenticated requests without valid owner auth, admin auth, or matching token (`401`). All downloads include `X-Content-Type-Options: nosniff` and `X-Artifact-Sha256`.
- **Multi-Pass SVG Sanitization (Centralized):** Upgraded `server/svgSanitizer.ts` to a 3-pass normalization loop blocking null bytes, XXE/DTD/ENTITY, nested reassembled tags (`<scr<script>ipt>`), orphan closing tags, `<feImage>`, `<animateMotion>`, `<animateTransform>`, `<handler>`, `<listener>`, `<select>`, event handlers (`on*=`), `javascript:`/`vbscript:`/`file:`/`ftp:`/HTML `data:` schemes, external `href`/`xlink:href`/`src`/`url(...)`, `@import`, `expression()`, and `behavior:`. Removed weaker duplicate sanitizer from `server.ts`.
- **ICC Color Profile Verification:** `POST /api/admin/customization/icc-profile` now validates `acsp` header, `CMYK` color space signature (bytes 16–19), and live libvips/Little CMS TIFF embedding before activating a profile.
- **SSRF & Traversal Defenses:** `POST /api/admin/customization/ping-vton-worker` pings only env-configured `VTON_WORKER_URL` (never accepts user URLs). All disk paths pass `path.basename` sanitization and `resolved.startsWith(safeBase + path.sep)` checks.
- **Constant-Time VTON Worker Auth:** `infrastructure/vton-worker/worker.py` uses `hmac.compare_digest` for Bearer token verification.
- **Dependency Hygiene:** Removed unused `@react-spring/three`.

## 2. PoC Verification Results (Live Server `http://127.0.0.1:3000`)

| PoC Test | Input / Attack | Expected | Observed | Verdict |
| --- | --- | --- | --- | --- |
| Guest Try-On Listing Leak | Unauth `GET /api/tryon/jobs` after another guest uploads a photo | `0` jobs returned | `0` jobs returned | **PASS** |
| Guest Try-On Unauthorized Delete | `DELETE /api/tryon/jobs/:id/photo` (no token / bad token) | `401` | `401` / `401` | **PASS** |
| Guest Try-On Authorized Delete | `DELETE` with valid `X-Tryon-Delete-Token` | `200` | `200` | **PASS** |
| Spoofed Image Upload | `<script>alert(1)</script>` labeled `data:image/png;base64,...` | `400` | `400` | **PASS** |
| Production Artifact Download Gate | `GET /api/production/artifacts/:id/download` without token | `401` | `401` | **PASS** |
| Production Artifact Valid Token | `GET ...?token=<accessToken>` | `200` (valid CMYK TIFF) | `200` (`1,029,210` B) | **PASS** |
| Unauth Admin ICC Upload | `POST /api/admin/customization/icc-profile` | `401` | `401` | **PASS** |
| Unauth Admin VTON Ping | `POST /api/admin/customization/ping-vton-worker` | `401` | `401` | **PASS** |
| Fake ICC Header Rejection | 256-byte zeroed buffer with `acsp` at offset 36 | Rejected | `ok: false` | **PASS** |
| Nested SVG XSS/SSRF Payload | `<scr<script>ipt>`, `<feImage>`, `animateMotion`, `file://`, `@import` | All stripped, `<circle>` preserved | All stripped (`removedCount >= 5`) | **PASS** |

## 3. Open Security & Dependency Findings (`bun audit`)
`bun audit` reported **10 advisories (1 critical, 8 high, 1 low)** — all in transitive dependencies:
- **`cross-spawn@7.0.6`** (`@react-three/drei > cross-env > cross-spawn`): 1 critical, 2 high (Windows batch command/arg injection — low runtime risk on Linux container, still requires upstream override/upgrade).
- **`websocket-driver@0.8.0`** (`firebase > @firebase/database-compat > @firebase/database > faye-websocket`): 5 high (memory exhaustion/crash on server-side malformed WS frames — client SDK usage only, upgrade Firebase when patched).
- **`@grpc/grpc-js@1.9.16`** (`firebase > @firebase/firestore-compat > @firebase/firestore`): 1 high, 1 low (upgrade Firebase SDK when patched).
- **Recommended Action:** Schedule `firebase` & `@react-three/drei` dependency bump + `bun audit` regression check; add automated 24-hour TTL purge cron job for expired `.data/private-tryon/` and `.data/production-artifacts/` files.

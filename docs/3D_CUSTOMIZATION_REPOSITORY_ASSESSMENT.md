# 3D Customization Repository Assessment

**Date:** 2026-12-20  
**Application:** ASCENT SHOP (`WEAR YOUR STYLE.`)  
**Scope:** Live audit of the active ASCENT SHOP repository before extending Phases 0–6 of the Open-Source 3D Clothing Customization, AR, and AI Virtual Try-On subsystem.

## 1. Live Stack Inventory

| Layer | Actual Repository Technology | Version / Status |
|---|---|---|
| Frontend | React + Vite + TypeScript + Tailwind CSS v4 | React `19.0.1`, Vite `8.3.0`, TypeScript `7.0.2`, Tailwind `4.3.3` |
| Backend | Express server running via `tsx server.ts` | Express `4.21.2`, modular routes under `server/` |
| Persistence | Firebase Auth + Firestore (`ai-studio-ascentshop-194cb984-1433-4314-932d-d3eaa9dc024b`) + server JSON store (`.data/ascent-store.json`) | Firebase JS SDK `13.4.0` |
| 3D Rendering | Three.js + React Three Fiber + Drei + React Spring Three | Three `0.187.0`, R3F `9.8.2`, Drei `10.7.9` |
| Computer Vision | `@mediapipe/tasks-vision` (WASM bundle copied in `vite.config.ts`) | `1.2.3` |
| Print & AR Additions (Approved) | `sharp`, `pdf-lib`, `qrcode`, `@google/model-viewer`, custom allowlist SVG sanitizer | Installed for Phases 3–4 |
| Localization | EN (LTR), AR (RTL), CKB Sorani (RTL) | `src/lib/i18n.ts` |
| Currencies | USD, IQD with live/manual FX snapshots | `server/fxService.ts` |
| Testing | Node built-in test runner via `npx tsx --test src/lib/*.test.ts` | 34 passing baseline tests |

## 2. Existing Functionality Reused

- **Catalog & Garments:** 65 garments across apparel categories with unique blank ghost-mannequin Front+Back studio photos (`public/studio-photos/`, `src/data/frontBackMockupAssets.ts`).
- **3D Studio & PBR Shaders:** `src/three/garmentBuilder.ts`, `src/three/extendedGarmentBuilders.ts`, `src/three/fabricTextures.ts`, `src/three/clothShader.ts`, and `src/components/GarmentViewport3D.tsx` (GLB/glTF loader, honest WebGL-unavailable studio photo fallback, calibrated matte textiles & leather grain).
- **Pricing & Discounts:** `src/lib/pricing.ts`, `src/lib/events.ts`, `server/marketplaceRoutes.ts` (server-side checkout validation, 22 animated seasonal events with automatic non-destructive discounts).
- **Admin Security:** `server/adminSecurity.ts` (owner passcode hashing with `scrypt`, timing-safe verification, TOTP 2FA, recovery codes, device tracking, audit logging).
- **Media Validation:** Magic-byte validation for GLB/glTF and path-traversal guards in `server/productAssets.ts`.

## 3. Reconciled Legacy Notes

An earlier audit (`docs/architecture/existing-code-audit.md`) referenced `src/lib/arPoseTracker.ts`, `src/lib/arOcclusionRenderer.ts`, and a legacy Medusa/Next.js migration branch. Verification confirmed **no `src/lib/ar*.ts` files existed** and the active production storefront is the React 19 + Vite + Express + Firebase application. All new modules extend this active repository directly with zero competing frameworks.

## 4. Identified Technical Gaps Addressed by This Program

1. No formal versioned Garment Asset Manifest contract binding GLB/USDZ geometry, physical millimeter dimensions, LODs, material slots, and allowed print methods.
2. Print coordinates were normalized (`-1..1`) without deterministic physical millimeter (`mm`) mapping, bleed/safe margins, or effective DPI checks.
3. No structured printing technique registry differentiating DTG, DTF, sublimation, screen print, HTV, embroidery, puff, metallic foil, and reflective print profiles.
4. No server-side production file generator for 300 DPI transparent PNG, print-ready PDF sheets, sanitized SVG, and CMYK ICC TIFF.
5. No Level A Standard WebAR export/handoff (`@google/model-viewer` + GLB/USDZ + QR code) or gated Level B MediaPipe live torso beta.
6. No AI virtual try-on consent/job workflow or commercially compliant isolated GPU worker blueprint.
7. Admin dashboard lacked dedicated manifest/print-zone/production-bundle/job-retry management panels.

## 5. Integration Risks & Mitigations

- **GPU / Hosting Limit:** Cloud web containers cannot run PyTorch diffusion try-on models. *Mitigation:* Isolate AI try-on behind an external GPU worker blueprint and report explicit pending status until configured.
- **Unlicensed External Assets:** Placeholder or procedural meshes must not be marketed as scanned/photorealistic production GLBs. *Mitigation:* Track `assetSource: 'procedural' | 'studio_photo' | 'licensed_glb'` honestly inside every manifest and UI view.
- **Non-Commercial AI Weights:** `fashn-human-parser` inherits SegFormer/NVIDIA restrictions. *Mitigation:* Exclude it strictly from the worker blueprint and document commercially permissive replacements.

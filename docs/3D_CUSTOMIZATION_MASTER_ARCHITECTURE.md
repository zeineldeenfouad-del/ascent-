# 3D Customization Master Architecture

## 1. Architectural Principles

1. **Single Source of Truth:** Existing ASCENT SHOP products, variants, customers, authentication, pricing, discounts, carts, and orders remain authoritative.
2. **Deterministic Specification:** A single versioned JSON customization spec (with coordinates stored in both normalized units and physical millimeters `mm`) drives 2D preview, 3D PBR rendering, Level A AR export, and server-side manufacturing files.
3. **Never Screenshot for Production:** Manufacturing files are generated server-side from original uploaded high-resolution artwork or clean vector SVGs — never from a 3D viewport capture.
4. **Honest Capability Gating:** Procedural meshes, studio-photo fallbacks, unsupported WebAR devices, and unconfigured external GPU workers are always labeled transparently.

## 2. Subsystem Boundaries

```text
Storefront & PDP (React)
  ├── Product Cards / PDP (Front, Back, Live 3D, Zoom Texture)
  ├── Customization Studio
  │     ├── Deterministic Coordinate Engine (src/lib/printCoordinates.ts)
  │     ├── Printing Technique Profiles (src/lib/printTechniques.ts)
  │     ├── Garment Asset Manifest Registry (src/lib/garmentManifest.ts)
  │     ├── 3D Viewport (Three.js / R3F / GLTFLoader / Honest WebGL Fallback)
  │     ├── Standard WebAR Modal (GLB/USDZ + @google/model-viewer + QR)
  │     ├── Gated MediaPipe Live AR Beta (@mediapipe/tasks-vision)
  │     └── AI Virtual Try-On UI (Consent -> Async Job -> Compare -> Delete)
  └── Admin Customization & Production Console
        ├── Garment Manifests & GLB/USDZ Registry
        ├── Print Zone (mm) & Technique Pricing Controls
        ├── Production File Bundle Downloads & Failed-Job Retry
        └── AR / AI Service Health Monitor

Express Backend (server/)
  ├── server/productionEngine.ts (Sharp 300 DPI PNG, CMYK ICC TIFF, PDF-lib, SVG Sanitizer)
  ├── server/customizationRoutes.ts (Manifest CRUD, Pricing, AR Export, Production Jobs, Try-On Queue)
  └── server/marketplaceStore.ts (Persisted manifests, production artifacts, try-on jobs, audit logs)

External Blueprint (infrastructure/vton-worker/)
  └── Isolated FastAPI + PyTorch GPU Worker Spec (Apache 2.0 core, no restricted parser)
```

## 3. Data Persistence & Security Model

- All customization manifests, production artifact metadata, and try-on job metadata are stored cleanly inside the existing persistence layer with Firestore security rules synchronized.
- Raw customer artwork and private try-on photographs are segregated behind authenticated ownership-checked endpoints (`GET /api/tryon/jobs/:id/photo` and `GET /api/production/artifacts/:id/download`) with no public static exposure.
- Every admin write validates owner credentials via `server/adminSecurity.ts` and appends an entry to `auditLogs`.

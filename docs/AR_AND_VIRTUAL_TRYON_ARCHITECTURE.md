# AR and Virtual Try-On Architecture

## 1. Level A — Standard 3D Product AR

- **Engine:** Lazy-loaded `@google/model-viewer` (Apache 2.0) paired with Three.js `GLTFExporter` / `USDZExporter` runtime generation.
- **Customized Assets:** Exports the customer's exact selected garment color, fabric appearance, and composited artwork layers — never a blank/generic garment.
- **Platform Matrix:**
  - **Android (Chrome):** WebXR & Scene Viewer via customized `.glb` (`ar-modes="webxr scene-viewer quick-look"`).
  - **iOS (Safari):** Quick Look via customized `.usdz` at real-world meter scale.
  - **Desktop:** Scannable QR code (`qrcode`, MIT) opening the customized AR session URL on mobile, plus honest browser fallback message.
- **Bundle Hygiene:** `@google/model-viewer` is loaded only when a user opens the AR modal, keeping storefront initial payload unaffected.

## 2. Level B — Gated Live Body-Tracking AR Beta

- **Runtime:** Already-installed `@mediapipe/tasks-vision` (`1.2.3`) with local WASM assets (`/mediapipe-wasm`).
- **Pipeline (`src/components/LiveBodyArBeta.tsx`):**
  1. Explicit camera permission request & cleanup on unmount.
  2. Real-time MediaPipe Pose Landmarker tracking shoulders (`11`, `12`) and hips (`23`, `24`).
  3. Exponential moving-average temporal stabilization to eliminate jitter.
  4. Dynamic torso alignment, scale, yaw/tilt estimation, and customized garment canvas overlay (`front` artwork + color).
  5. Confidence gating (`visibility >= 0.55`): hides overlay when landmarks drop out rather than drifting awkwardly.
  6. Adaptive FPS throttling and explicit **Beta Preview — Not a Sizing Tool** disclaimer.
- **Limitations:** MediaPipe provides 2D/3D pose primitives, not true cloth collision or precision garment tailoring fit.

## 3. AI Virtual Try-On Subsystem (Blueprint + Live Queue UI)

- **Why Isolated:** Diffusion virtual try-on models require 12–24 GB VRAM GPUs and PyTorch, which cannot run inside the Node.js web server container.
- **Customer Workflow (Live in App):**
  1. Explicit consent gate clarifying AI images are illustrative visualizations (never manufacturing proofs).
  2. Photo upload/capture with size/MIME check.
  3. Async job submission (`POST /api/tryon/jobs`) with rate limiting and status tracking (`queued` -> `processing` -> `completed` / `failed`).
  4. Side-by-side comparison against the deterministic 3D preview.
  5. Save/discard result, one-click private photo deletion (`DELETE /api/tryon/jobs/:id/photo`), and uninterrupted return to checkout.
- **Isolated GPU Worker Blueprint (`infrastructure/vton-worker/`):**
  - FastAPI + PyTorch container targeting **FASHN VTON v1.5 core weights (Apache 2.0)**.
  - **Strict License Remediation:** Excludes `fashn-human-parser` (SegFormer / NVIDIA Source Code License restriction) and replaces preprocessing with a commercially permissive Apache 2.0 / MIT pose/masking option or pure maskless core path.
  - Signed HMAC webhook callback back to ASCENT SHOP Express backend and automated 24-hour photo retention purge.
- **Honest Offline Behavior:** When `VTON_WORKER_URL` is not configured in the web server environment, jobs clearly record `status: 'awaiting_worker'` and explain that an external GPU worker is required — zero fake AI-generated try-on photos are ever fabricated.

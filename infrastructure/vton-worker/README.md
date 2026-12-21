# ASCENT SHOP — Isolated AI Virtual Try-On GPU Worker Blueprint

This directory specifies the standalone Python/PyTorch microservice for photorealistic virtual try-on. **Never run PyTorch diffusion inference inside the ASCENT SHOP Node.js web server.**

## Commercial License Compliance

- **Core model:** `fashn-vton-1.5` (Apache-2.0 — commercial use allowed).
- **Explicitly excluded dependency:** `fashn-human-parser` (inherits SegFormer / NVIDIA Source Code License, which restricts commercial deployment).
- **Approved workflow:** Run `fashn-vton-1.5` in its maskless pixel-space mode, or pair only with commercially permissive Apache-2.0 / MIT pose/segmentation models (e.g., MediaPipe Tasks Vision). Do **not** install CatVTON, IDM-VTON, or FitDiT weights without separate commercial agreements.

## Hardware & Hosting Requirements

- GPU: 1× NVIDIA L4 / A10G / RTX 4090 (16–24 GB VRAM recommended).
- RAM: 32 GB system memory.
- Disk: 50 GB SSD for cached Apache-2.0 weights and temporary job storage (wiped after 24h max).
- Typical latency: 8–20 seconds per try-on render on L4/A10G.

## Environment Variables

- `VTON_WORKER_AUTH_TOKEN`: Shared Bearer token matching ASCENT SHOP's `VTON_WORKER_TOKEN`.
- `VTON_CALLBACK_URL`: `https://<your-domain>/api/tryon/worker-callback`
- `VTON_CALLBACK_SECRET`: HMAC-SHA256 signing secret matching ASCENT SHOP's `VTON_WEBHOOK_SECRET`.
- `VTON_MODEL_ID`: `fashn-ai/fashn-vton-1.5` (verified Apache-2.0).
- `RETENTION_HOURS`: `24` (automatic private customer photo deletion).

## Deployment

```bash
docker build -t ascent-vton-worker ./infrastructure/vton-worker
docker run --gpus all -p 8080:8080 \
  -e VTON_WORKER_AUTH_TOKEN="$VTON_WORKER_AUTH_TOKEN" \
  -e VTON_CALLBACK_SECRET="$VTON_CALLBACK_SECRET" \
  ascent-vton-worker
```

Then configure `VTON_WORKER_URL=https://<your-gpu-host>` and `VTON_WEBHOOK_SECRET` on the ASCENT SHOP web server.

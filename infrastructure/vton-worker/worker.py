"""Isolated FastAPI GPU worker contract for ASCENT SHOP AI Virtual Try-On.

NOTE: Runs separately from the Node.js web app on a dedicated GPU host.
Uses Apache-2.0 FASHN VTON v1.5 core weights ONLY.
NEVER installs or invokes the restricted `fashn-human-parser` (SegFormer/NVIDIA license).
"""
import hashlib
import hmac
import json
import os
import time
from typing import Optional

from fastapi import BackgroundTasks, FastAPI, Header, HTTPException
from pydantic import BaseModel

app = FastAPI(title="ASCENT SHOP VTON Worker Blueprint", version="1.0.0")

AUTH_TOKEN = os.environ.get("VTON_WORKER_AUTH_TOKEN") or os.environ.get("VTON_HMAC_SECRET", "")
CALLBACK_SECRET = os.environ.get("VTON_CALLBACK_SECRET") or os.environ.get("VTON_HMAC_SECRET", "")
MODEL_ID = os.environ.get("VTON_MODEL_ID", "fashn-ai/fashn-vton-1.5")


class TryOnRequest(BaseModel):
    job_id: str
    person_image_signed_url: str
    garment_image_signed_url: str
    garment_category: str = "tops"
    callback_url: str
    consent_timestamp: int
    retention_expires_at: int


def sign_payload(body: bytes) -> str:
    return hmac.new(
        CALLBACK_SECRET.encode("utf-8"), body, hashlib.sha256
    ).hexdigest()


def verify_auth(authorization: Optional[str]) -> None:
    if not AUTH_TOKEN:
        raise HTTPException(status_code=503, detail="Worker token not configured")
    expected = f"Bearer {AUTH_TOKEN}"
    if not authorization or not hmac.compare_digest(authorization, expected):
        raise HTTPException(status_code=401, detail="Unauthorized worker request")


def run_vton_job(req: TryOnRequest) -> None:
    """Pipeline outline (implement with Apache-2.0 weights on GPU host):
    1. Fetch short-lived signed person photo & deterministic garment composite.
    2. Validate MIME type, resolution cap (<= 4096px), and strip EXIF metadata.
    3. Run maskless Apache-2.0 try-on pipeline (no fashn-human-parser).
    4. Upload result privately, emit signed HMAC callback to `req.callback_url`.
    5. Delete local temporary person photo immediately after inference.
    """
    _ = (req, MODEL_ID, time.time(), json.dumps({"status": "pending_gpu_runtime"}))


@app.get("/health")
def health():
    return {
        "ok": True,
        "model": MODEL_ID,
        "license": "Apache-2.0",
        "restrictedParserExcluded": True,
        "gpuInferenceReady": False,
    }


def _handle_tryon(
    req: TryOnRequest,
    background: BackgroundTasks,
    authorization: Optional[str],
):
    verify_auth(authorization)
    if req.consent_timestamp <= 0:
        raise HTTPException(status_code=400, detail="Explicit customer consent required")
    background.add_task(run_vton_job, req)
    return {"accepted": True, "jobId": req.job_id, "status": "queued"}


@app.post("/jobs")
def enqueue_job(
    req: TryOnRequest,
    background: BackgroundTasks,
    authorization: Optional[str] = Header(default=None),
):
    return _handle_tryon(req, background, authorization)


@app.post("/v1/tryon")
def enqueue_job_v1(
    req: TryOnRequest,
    background: BackgroundTasks,
    authorization: Optional[str] = Header(default=None),
):
    return _handle_tryon(req, background, authorization)

FROM pytorch/pytorch:2.4.1-cuda12.1-cudnn9-runtime

WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    VTON_MODEL_ID=fashn-ai/fashn-vton-1.5

# Install commercially permissive API & image deps only.
# DO NOT install fashn-human-parser (SegFormer / NVIDIA non-commercial restriction).
RUN pip install --no-cache-dir fastapi uvicorn pydantic pillow httpx

COPY worker.py /app/worker.py

EXPOSE 8080
CMD ["uvicorn", "worker:app", "--host", "0.0.0.0", "--port", "8080"]

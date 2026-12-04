import json
import logging
import os
import uuid
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.Services.sticker_shape import find_sticker_corners, has_sticker_shape

app = FastAPI(title="XAR Scanner Server", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv(
        "XAR_WEB_ORIGINS", "http://localhost:8081,http://127.0.0.1:8081"
    ).split(","),
    allow_methods=["POST"],
)

logger = logging.getLogger(__name__)
DATA_DIR = Path(__file__).resolve().parent.parent / "data"
UPLOAD_DIR = DATA_DIR / "uploads"
NORMALIZED_DIR = DATA_DIR / "normalized"
MAX_FILE_SIZE = 10 * 1024 * 1024
ALLOWED_TYPES = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}


@app.get("/")
def root():
    return {"system": "XAR Scanner Server", "status": "online", "version": "0.1.0"}


@app.get("/health")
def health():
    return {"status": "healthy", "service": "xar-scanner-server"}


def read_image(file: UploadFile) -> tuple[bytes, str]:
    try:
        extension = ALLOWED_TYPES.get(file.content_type)
        if extension is None:
            raise HTTPException(415, "Upload a JPEG, PNG, or WebP image.")
        content = file.file.read(MAX_FILE_SIZE + 1)
        if not content:
            raise HTTPException(400, "The uploaded image is empty.")
        if len(content) > MAX_FILE_SIZE:
            raise HTTPException(413, "Image size must be 10 MB or less.")
        return content, extension
    finally:
        file.file.close()


@app.post("/api/sticker/shape")
def check_shape(file: UploadFile = File(...)):
    content, _ = read_image(file)
    return {"detected": has_sticker_shape(content)}


@app.post("/api/sticker/detect")
def detect_sticker(file: UploadFile = File(...), metadata: str | None = Form(None)):
    content, extension = read_image(file)
    corners = find_sticker_corners(content)
    if corners is None:
        raise HTTPException(422, "Center the sticker and keep all four XAR corner markers visible.")

    capture_metadata = {}
    if metadata is not None:
        try:
            capture_metadata = json.loads(metadata)
        except ValueError as exc:
            raise HTTPException(400, "Invalid capture metadata.") from exc
        if not isinstance(capture_metadata, dict):
            raise HTTPException(400, "Capture metadata must be a JSON object.")

    try:
        from app.Services.xar_engine import detect_xar_sticker
    except (ImportError, RuntimeError) as exc:
        logger.exception("XAR Python engine unavailable")
        raise HTTPException(503, "XAR Python engine unavailable. Check XAR_ENGINE_PATH.") from exc

    capture_id = uuid.uuid4().hex
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    NORMALIZED_DIR.mkdir(parents=True, exist_ok=True)
    original_path = UPLOAD_DIR / f"{capture_id}{extension}"
    normalized_path = NORMALIZED_DIR / f"{capture_id}_normalized.jpg"
    lighting_path = NORMALIZED_DIR / f"{capture_id}_lighting_normalized.png"
    metadata_path = UPLOAD_DIR / f"{capture_id}.json"
    try:
        original_path.write_bytes(content)
        result = detect_xar_sticker(str(original_path), str(normalized_path), corners=corners)
        if not isinstance(result, dict) or "corners" not in result:
            raise ValueError("The detector could not identify a sticker.")
        if not normalized_path.is_file():
            raise RuntimeError("The XAR engine did not save a normalized image.")
        if capture_metadata:
            metadata_path.write_text(json.dumps(capture_metadata), encoding="utf-8")
    except Exception as exc:
        for path in (original_path, normalized_path, lighting_path, metadata_path):
            path.unlink(missing_ok=True)
        logger.exception("XAR sticker processing failed")
        if isinstance(exc, ValueError):
            raise HTTPException(422, "XAR could not process this sticker. Recenter and try again.") from exc
        raise HTTPException(500, "The scanner could not save or process the capture.") from exc

    corners = result["corners"]
    return {
        "capture_id": capture_id,
        "detected": True,
        "corners": corners.tolist() if hasattr(corners, "tolist") else corners,
        "original_dimensions": {
            "width": result.get("original_width"),
            "height": result.get("original_height"),
        },
        "normalized_dimensions": {
            "width": result.get("normalized_width"),
            "height": result.get("normalized_height"),
        },
        "Results here": result.get("results"),
        "normalized_image_available": True,
    }


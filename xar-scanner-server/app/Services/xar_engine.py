import os
import sys
from pathlib import Path

import cv2
import numpy as np

from app.Services.sticker_shape import find_sticker_corners

engine_path = os.environ.get("XAR_ENGINE_PATH")
if not engine_path:
    raise RuntimeError("XAR_ENGINE_PATH environment variable is not set.")
if engine_path not in sys.path:
    sys.path.insert(0, engine_path)

from preprocessing.normalizeLightining import normalize_lighting


OUTPUT_SIZE = 800


def detect_xar_sticker(image_path: str, output_path: str, corners=None):
    if corners is None:
        corners = find_sticker_corners(Path(image_path).read_bytes())
    if corners is None:
        raise ValueError("XAR sticker corners could not be located.")

    image = cv2.imread(image_path)
    if image is None:
        raise ValueError("The original sticker image could not be decoded.")

    last_pixel = OUTPUT_SIZE - 1
    target = np.float32([[0, 0], [last_pixel, 0], [last_pixel, last_pixel], [0, last_pixel]])
    transform = cv2.getPerspectiveTransform(corners, target)
    warped = cv2.warpPerspective(
        image, transform, (OUTPUT_SIZE, OUTPUT_SIZE), borderMode=cv2.BORDER_REPLICATE
    )
    if not cv2.imwrite(output_path, warped):
        raise RuntimeError("Could not save the warped sticker image.")

    destination = Path(output_path)
    lighting_path = destination.with_name(
        destination.stem.removesuffix("_normalized") + "_lighting_normalized.png"
    )
    normalize_lighting(image_path=output_path, output_path=str(lighting_path))
    if not lighting_path.is_file():
        raise RuntimeError("Could not save the lighting-normalized sticker image.")

    return {
        "corners": corners,
        "original_width": image.shape[1],
        "original_height": image.shape[0],
        "normalized_width": OUTPUT_SIZE,
        "normalized_height": OUTPUT_SIZE,
    }

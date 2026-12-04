import os
import sys
from pathlib import Path


# =========================================================
# PROJECT ROOT
# =========================================================

# test_engine_.py is inside:
# xar-scanner-server/tests/
#
# parents[1] = xar-scanner-server

PROJECT_ROOT = Path(__file__).resolve().parents[1]

if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))


# =========================================================
# XAR SIGNATURE SYSTEM PATH
# =========================================================

XAR_ENGINE_PATH = Path(
    r"C:\Users\Amreen\OneDrive\Desktop\New folder (2)\XARENA PROJECT\XARQRCODE_PYTHON\xarsignaturesystem"
)

os.environ["XAR_ENGINE_PATH"] = str(XAR_ENGINE_PATH)

if str(XAR_ENGINE_PATH) not in sys.path:
    sys.path.insert(0, str(XAR_ENGINE_PATH))


# =========================================================
# IMPORT XAR SCANNER BRIDGE
# =========================================================

from app.Services.xar_engine import detect_xar_sticker


# =========================================================
# TEST XAR STICKER DETECTION
# =========================================================

def test_xar_sticker_detection():

    input_image = Path(
        r"C:\Users\Amreen\OneDrive\Desktop\New folder (2)\XARENA PROJECT\xar-scanner-app\xar-scanner-server\app\Services\Genuine_xar_test5_indoor.jpeg"
    )

    output_image = Path(
        r"C:\Users\Amreen\OneDrive\Desktop\New folder (2)\XARENA PROJECT\xar-scanner-app\xar-scanner-server\app\Services\Genuine_xar_test_Normalized.jpg"
    )

    # Make sure the input image actually exists
    if not input_image.exists():
        raise FileNotFoundError(
            f"Input XAR image not found:\n{input_image}"
        )

    print("\n========================================")
    print("XAR STICKER DETECTOR TEST")
    print("========================================")

    print(f"\nInput image:")
    print(input_image)

    print(f"\nOutput image:")
    print(output_image)

    # -----------------------------------------------------
    # CALL XAR ENGINE
    # -----------------------------------------------------

    result = detect_xar_sticker(
        image_path=str(input_image),
        output_path=str(output_image),
    )

    # -----------------------------------------------------
    # SHOW RESULT
    # -----------------------------------------------------

    print("\nXAR Detector Result:")
    print(result)

    # -----------------------------------------------------
    # BASIC VALIDATION
    # -----------------------------------------------------

    assert result is not None, "Detector returned None"

    assert "corners" in result, (
        "Detector result does not contain 'corners'"
    )

    print("\n✅ XAR sticker detector bridge is working!")

    if output_image.exists():
        print("\n✅ Normalized sticker image was created:")
        print(output_image)
    else:
        print("\n⚠️ Detector returned a result, but output image was not found.")


# =========================================================
# RUN TEST
# =========================================================

if __name__ == "__main__":
    test_xar_sticker_detection()
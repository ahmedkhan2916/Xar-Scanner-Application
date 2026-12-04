import cv2
import numpy as np

# Detection runs on a downscaled copy for speed; results are mapped back
# to the original image's pixel coordinates.
MAX_SIDE = 1000

# The QR sits in the middle of the sticker. Allowed distance between the
# QR centre and the sticker centre, as a fraction of the sticker side.
MAX_QR_CENTER_OFFSET = 0.10


def order_points(points):
    """Arrange four corners: top-left, top-right, bottom-right, bottom-left."""
    points = np.array(points, dtype="float32")
    ordered = np.zeros((4, 2), dtype="float32")

    sums = points.sum(axis=1)
    differences = np.diff(points, axis=1).flatten()

    ordered[0] = points[np.argmin(sums)]         # Top-left
    ordered[2] = points[np.argmax(sums)]         # Bottom-right
    ordered[1] = points[np.argmin(differences)]  # Top-right
    ordered[3] = points[np.argmax(differences)]  # Bottom-left
    return ordered


def find_sticker_corners(image):
    """
    Find the four outer corners of the sticker.
    Returns an ordered (4, 2) float32 array in original-image pixels,
    or None if no valid quadrilateral is found.
    """
    height, width = image.shape[:2]
    scale = min(1.0, MAX_SIDE / max(height, width))

    if scale < 1.0:
        small = cv2.resize(
            image, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA
        )
    else:
        small = image

    small_h, small_w = small.shape[:2]
    image_area = small_w * small_h

    gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    edges = cv2.Canny(blurred, 40, 130)

    # The dense XAR grid merges into one solid blob after closing,
    # so the outer contour follows the sticker boundary.
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (7, 7))
    closed = cv2.morphologyEx(edges, cv2.MORPH_CLOSE, kernel, iterations=2)

    contours, _ = cv2.findContours(
        closed, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
    )

    best_area = 0.0
    best_quad = None

    for contour in contours:
        # Convex hull removes ragged edges that would otherwise
        # produce more than four vertices.
        hull = cv2.convexHull(contour)
        perimeter = cv2.arcLength(hull, True)

        if perimeter <= 0:
            continue

        # Try progressively looser simplification until we get 4 corners.
        approx = None
        for epsilon in (0.02, 0.03, 0.04):
            candidate = cv2.approxPolyDP(hull, epsilon * perimeter, True)
            if len(candidate) == 4:
                approx = candidate
                break

        if approx is None:
            continue

        area = cv2.contourArea(approx)

        if not 0.15 <= area / image_area <= 0.95:
            continue

        quad = order_points(approx.reshape(4, 2))

        # The sticker is roughly square: all four sides should be similar.
        sides = [
            np.linalg.norm(quad[i] - quad[(i + 1) % 4]) for i in range(4)
        ]
        if min(sides) / max(sides) < 0.70:
            continue

        if area > best_area:
            best_area = area
            best_quad = quad

    if best_quad is None:
        return None

    return best_quad / scale


def find_center_qr(image, corners):
    """
    Look for the QR only in the central region of the sticker.
    Returns (points, data) in original-image pixels, or (None, "").
    """
    center = corners.mean(axis=0)

    # Shrink the sticker quad toward its centre; the QR is ~30% of the side.
    region = center + (corners - center) * 0.6

    x, y, w, h = cv2.boundingRect(region.astype(np.int32))
    x, y = max(x, 0), max(y, 0)
    crop = image[y:y + h, x:x + w]

    if crop.size == 0:
        return None, ""

    gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
    detector = cv2.QRCodeDetector()

    data, points, _ = detector.detectAndDecode(gray)

    if points is None:
        return None, ""

    points = points.reshape(-1, 2) + np.array([x, y], dtype="float32")
    return points, data


def detect_sticker(image_path):
    """
    Detect (1) the four outer corners of the XAR sticker and
    (2) the QR code in the middle of it. Detection only: no warping,
    no normalisation, nothing is written to disk.
    """
    result = {
        "sticker_contour_detected": False,
        "corners": None,
        "qr_detected": False,
        "qr_data": None,
        "qr_points": None,
        "qr_centered": False,
        "capture_ready": False,
        "stage": "contour_detection",
        "message": "Looking for the outer sticker boundary.",
    }

    image = cv2.imread(image_path)

    if image is None:
        result["message"] = "Unable to read image."
        return result

    # STAGE 1: four outer corners
    corners = find_sticker_corners(image)

    if corners is None:
        result["message"] = (
            "Outer sticker contour not found. "
            "Move the camera back and include the sticker edges."
        )
        return result

    result["sticker_contour_detected"] = True
    result["corners"] = corners.tolist()
    result["stage"] = "qr_detection"
    result["message"] = "Sticker boundary found. Checking QR."

    # STAGE 2: QR in the middle of the sticker
    try:
        points, data = find_center_qr(image, corners)
    except Exception as error:
        result["message"] = f"QR processing error: {error}"
        return result

    if points is None:
        result["message"] = "Sticker contour detected. QR not found."
        return result

    result["qr_detected"] = True
    result["qr_points"] = points.tolist()

    # The QR must sit near the sticker centre.
    sticker_center = corners.mean(axis=0)
    qr_center = points.mean(axis=0)
    side = np.mean([
        np.linalg.norm(corners[i] - corners[(i + 1) % 4]) for i in range(4)
    ])
    offset = np.linalg.norm(qr_center - sticker_center) / side
    result["qr_centered"] = bool(offset <= MAX_QR_CENTER_OFFSET)

    if not data:
        result["message"] = (
            "QR located but decoding failed. Hold the camera steady."
        )
        return result

    result["qr_data"] = data

    if not result["qr_centered"]:
        result["message"] = "QR found but not in the middle of the sticker."
        return result

    result["capture_ready"] = True
    result["stage"] = "complete"
    result["message"] = "Sticker contour and QR detected."
    return result
from itertools import combinations

import cv2
import numpy as np


GRID = np.array([(x, y) for y in range(3) for x in range(3)], dtype=np.float32)
GRID_CORNERS = GRID[[0, 2, 8, 6]]
STICKER_CELLS = 20
STICKER_BOUNDS = GRID_CORNERS * (STICKER_CELLS / 2)
CLUSTER_ORIGINS = GRID_CORNERS * ((STICKER_CELLS - 3) / 2) + 0.5


def _cyclic_order(points):
    offsets = points - points.mean(axis=0)
    return points[np.argsort(np.arctan2(offsets[:, 1], offsets[:, 0]))]


def _square_markers(mask):
    contours, hierarchy = cv2.findContours(mask, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)
    if hierarchy is None:
        return []

    markers = []
    tree = hierarchy[0]
    for index, contour in enumerate(contours):
        hole = tree[index][2]
        if hole < 0 or tree[hole][2] < 0 or tree[hole][0] >= 0:
            continue

        _, _, width, height = cv2.boundingRect(contour)
        if min(width, height) < 7 or min(width, height) < 0.55 * max(width, height):
            continue
        area = cv2.contourArea(contour)
        if area < 0.4 * width * height:
            continue
        outer = cv2.approxPolyDP(contour, 0.05 * cv2.arcLength(contour, True), True)
        if len(outer) != 4 or not cv2.isContourConvex(outer):
            continue

        core = tree[hole][2]
        if not 0.18 <= cv2.contourArea(contours[hole]) / area <= 0.75:
            continue
        if not 0.015 <= cv2.contourArea(contours[core]) / area <= 0.35:
            continue
        center = outer.reshape(4, 2).mean(axis=0)
        core_x, core_y, core_w, core_h = cv2.boundingRect(contours[core])
        if np.linalg.norm(center - (core_x + core_w / 2, core_y + core_h / 2)) <= 0.22 * np.sqrt(area):
            markers.append((center, np.sqrt(area)))
    return markers


def _corner_clusters(mask):
    markers = _square_markers(mask)
    if len(markers) < 36:
        return []

    centers = np.array([center for center, _ in markers], dtype=np.float32)
    sizes = np.array([size for _, size in markers])
    clusters = []
    for center, size in markers:
        distances = np.linalg.norm(centers - center, axis=1)
        neighbors = np.flatnonzero(
            (distances <= 3.1 * size) & (sizes >= 0.6 * size) & (sizes <= 1.65 * size)
        )
        if len(neighbors) < 9:
            continue

        points = centers[neighbors[np.argsort(distances[neighbors])[:9]]]
        hull = cv2.convexHull(points)
        outline = cv2.approxPolyDP(hull, 0.075 * cv2.arcLength(hull, True), True)
        if len(outline) != 4:
            continue

        ordered = _cyclic_order(outline.reshape(4, 2))
        if cv2.contourArea(ordered) < 3 * size * size:
            continue
        transform = cv2.getPerspectiveTransform(ordered, GRID_CORNERS)
        projected = cv2.perspectiveTransform(points[None], transform)[0]
        errors = np.linalg.norm(projected[:, None] - GRID, axis=2)
        if errors.min(axis=1).max() > 0.34 or len(set(errors.argmin(axis=1))) != 9:
            continue

        span = np.linalg.norm(ordered - np.roll(ordered, 1, axis=0), axis=1).mean()
        if all(np.linalg.norm(center - existing) > 0.5 * span for existing, _, _ in clusters):
            clusters.append((center, span, points))
    return clusters


def _sticker_bounds(mask):
    height, width = mask.shape
    clusters = _corner_clusters(mask)
    for group in combinations(clusters, 4):
        centers = np.array([center for center, _, _ in group], dtype=np.float32)
        corners = _cyclic_order(centers)
        if not cv2.isContourConvex(corners):
            continue
        if cv2.contourArea(corners) < 0.02 * width * height:
            continue
        if cv2.pointPolygonTest(corners, (width / 2, height / 2), False) < 0:
            continue

        sides = np.linalg.norm(corners - np.roll(corners, 1, axis=0), axis=1)
        if sides.min() < 0.3 * sides.max():
            continue
        spans = np.array([span for _, span, _ in group])
        if not np.all((spans >= 0.045 * sides.mean()) & (spans <= 0.3 * sides.mean())):
            continue

        corners = np.roll(corners, -np.argmin(corners.sum(axis=1)), axis=0)
        # Estimate correspondence using the cluster centers, then fit all 36 markers.
        coarse = cv2.getPerspectiveTransform(corners, CLUSTER_ORIGINS + 1)
        points = np.concatenate([points for _, _, points in group])
        projected = cv2.perspectiveTransform(points[None], coarse)[0]
        target_grid = (CLUSTER_ORIGINS[:, None] + GRID).reshape(-1, 2)
        errors = np.linalg.norm(projected[:, None] - target_grid, axis=2)
        matches = errors.argmin(axis=1)
        if len(set(matches)) != len(target_grid):
            continue

        transform, _ = cv2.findHomography(points, target_grid[matches])
        if transform is None:
            continue
        fitted = cv2.perspectiveTransform(points[None], transform)[0]
        if np.linalg.norm(fitted - target_grid[matches], axis=1).max() > 0.35:
            continue

        bounds = cv2.perspectiveTransform(STICKER_BOUNDS[None], np.linalg.inv(transform))[0]
        # Allow a fraction of a cell for alignment differences at the image edge.
        margin = sides.mean() * 0.35 / (STICKER_CELLS - 3)
        if np.any(bounds < -margin) or np.any(bounds > np.array([width - 1, height - 1]) + margin):
            continue
        return np.clip(bounds, [0, 0], [width - 1, height - 1])
    return None


def find_sticker_corners(content: bytes):
    """Return the sticker's grid boundaries in original image coordinates."""
    image = cv2.imdecode(np.frombuffer(content, np.uint8), cv2.IMREAD_GRAYSCALE)
    if image is None:
        return None

    height, width = image.shape
    scale = min(1.0, 1200 / max(image.shape))
    if scale < 1:
        image = cv2.resize(image, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)

    # Use local contrast to preserve the nested squares in uneven lighting.
    mask = cv2.adaptiveThreshold(
        image, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, 31, 9
    )
    bounds = _sticker_bounds(mask)
    if bounds is None:
        return None
    return (bounds * [width / image.shape[1], height / image.shape[0]]).astype(np.float32)


def has_sticker_shape(content: bytes) -> bool:
    return find_sticker_corners(content) is not None

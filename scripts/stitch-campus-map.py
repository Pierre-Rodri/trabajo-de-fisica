#!/usr/bin/env python3
"""Une 6 capturas OSM del campus UMSS en un solo plano PNG.

Uso (desde la raíz del repo):
  python3 -m venv .venv-stitch && .venv-stitch/bin/pip install opencv-python-headless numpy
  .venv-stitch/bin/python scripts/stitch-campus-map.py

Entrada: assets/campus/sources/map-{3,4,5,6,7,8}.png
Salida:  assets/campus/plano.png
"""

from __future__ import annotations

import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "assets" / "campus" / "sources"
OUT = ROOT / "assets" / "campus" / "plano.png"

# 3×2: NW, N, NE / SW, S, SE
TILE_KEYS = ["map-3", "map-5", "map-7", "map-4", "map-6", "map-8"]

# Plomo suave (#EEF1F5) para zonas sin tile
VOID_BGR = (245, 241, 238)


def load_tiles() -> list[np.ndarray]:
    tiles: list[np.ndarray] = []
    for key in TILE_KEYS:
        matches = sorted(SRC.glob(f"{key}*.png"))
        if not matches:
            raise FileNotFoundError(f"Falta {key} en {SRC}")
        img = cv2.imread(str(matches[0]))
        if img is None:
            raise RuntimeError(f"No se pudo leer {matches[0]}")
        tiles.append(img)
    return tiles


def sift_shift(
    fixed: np.ndarray,
    moving: np.ndarray,
    roi_f: tuple[int, int, int, int] | None,
    roi_m: tuple[int, int, int, int] | None,
) -> tuple[float, float] | None:
    sift = cv2.SIFT_create(nfeatures=12000)
    index = cv2.FlannBasedMatcher(dict(algorithm=1, trees=5), dict(checks=50))
    g1 = cv2.cvtColor(fixed, cv2.COLOR_BGR2GRAY)
    g2 = cv2.cvtColor(moving, cv2.COLOR_BGR2GRAY)
    off1 = off2 = (0, 0)
    if roi_f:
        x, y, w, h = roi_f
        g1 = g1[y : y + h, x : x + w]
        off1 = (x, y)
    if roi_m:
        x, y, w, h = roi_m
        g2 = g2[y : y + h, x : x + w]
        off2 = (x, y)
    k1, d1 = sift.detectAndCompute(g1, None)
    k2, d2 = sift.detectAndCompute(g2, None)
    if d1 is None or d2 is None or len(d1) < 20:
        return None
    pairs = index.knnMatch(d1, d2, k=2)
    good = [a for a, b in pairs if a.distance < 0.72 * b.distance]
    if len(good) < 25:
        return None
    src = np.float32([k1[m.queryIdx].pt for m in good])
    dst = np.float32([k2[m.trainIdx].pt for m in good])
    src[:, 0] += off1[0]
    src[:, 1] += off1[1]
    dst[:, 0] += off2[0]
    dst[:, 1] += off2[1]
    dx = src[:, 0] - dst[:, 0]
    dy = src[:, 1] - dst[:, 1]
    mx, my = np.median(dx), np.median(dy)
    keep = (np.abs(dx - mx) < 10) & (np.abs(dy - my) < 10)
    if keep.sum() < 18:
        return None
    return float(np.median(dx[keep])), float(np.median(dy[keep]))


def ecc_shift(
    fixed: np.ndarray,
    moving: np.ndarray,
    roi_f: tuple[int, int, int, int],
    roi_m: tuple[int, int, int, int],
    min_cc: float = 0.45,
) -> tuple[float, float] | None:
    x1, y1, w1, h1 = roi_f
    x2, y2, w2, h2 = roi_m
    w = min(w1, w2)
    h = min(h1, h2)
    if w < 64 or h < 64:
        return None
    f = cv2.cvtColor(fixed[y1 : y1 + h, x1 : x1 + w], cv2.COLOR_BGR2GRAY).astype(np.float32)
    m = cv2.cvtColor(moving[y2 : y2 + h, x2 : x2 + w], cv2.COLOR_BGR2GRAY).astype(np.float32)
    warp = np.eye(2, 3, dtype=np.float32)
    try:
        cc, warp = cv2.findTransformECC(
            f,
            m,
            warp,
            cv2.MOTION_TRANSLATION,
            (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 800, 1e-7),
        )
    except cv2.error:
        return None
    if cc < min_cc:
        return None
    return float(warp[0, 2]), float(warp[1, 2])


def refine_pair_vertical(
    fixed: np.ndarray,
    moving: np.ndarray,
    pos_fixed: tuple[float, float],
    pos_moving: tuple[float, float],
) -> tuple[float, float]:
    """Refina map-6 respecto a map-5 en la banda de solape vertical."""
    h = fixed.shape[0]
    fx, fy = pos_fixed
    overlap_h = int(min(h, fy + h - pos_moving[1]))
    if overlap_h < 80:
        return pos_moving

    roi_f = (0, h - overlap_h, fixed.shape[1], overlap_h)
    roi_m = (0, 0, moving.shape[1], overlap_h)
    r = sift_shift(fixed, moving, roi_f, roi_m)
    out = (fx + r[0], fy + r[1]) if r else pos_moving

    band_w = min(760, fixed.shape[1] - 40)
    bx = (fixed.shape[1] - band_w) // 2
    band_h = min(overlap_h, 280)
    e = ecc_shift(fixed, moving, (bx, h - band_h, band_w, band_h), (bx, 0, band_w, band_h), min_cc=0.55)
    if e:
        out = (out[0] + e[0], out[1] + e[1])

    full_h = min(overlap_h, 300)
    e = ecc_shift(
        fixed,
        moving,
        (0, h - full_h, fixed.shape[1], full_h),
        (0, 0, moving.shape[1], full_h),
        min_cc=0.88,
    )
    if e:
        out = (fx, out[1] + e[1]) if abs(e[0]) < 4 else (out[0] + e[0], out[1] + e[1])

    # Columna FCyT: map-5 y map-6 comparten el mismo eje X
    out = (fx, out[1])
    out = (out[0], optimize_vertical_y(fixed, moving, fy, out[1]))
    return out


def optimize_vertical_y(
    fixed: np.ndarray,
    moving: np.ndarray,
    fy: float,
    my: float,
) -> float:
    """Ajuste fino de Y minimizando diferencia en la banda central (FCyT)."""
    h, w = fixed.shape[:2]
    overlap_h = int(min(h, fy + h - my))
    if overlap_h < 100:
        return my

    bx = w // 2 - 380
    bw = 760
    f_gray = cv2.cvtColor(fixed[h - overlap_h : h, bx : bx + bw], cv2.COLOR_BGR2GRAY).astype(np.float32)
    m_gray = cv2.cvtColor(moving[0:overlap_h, bx : bx + bw], cv2.COLOR_BGR2GRAY).astype(np.float32)

    try:
        (_, dy), resp = cv2.phaseCorrelate(f_gray, m_gray)
        if resp > 0.12 and abs(dy) < 12:
            my -= dy
    except cv2.error:
        pass

    best_my = my
    best_score = float("inf")
    for dy in np.arange(-10, 10.25, 0.25):
        shift = int(round(dy))
        if shift > 0:
            a, b = f_gray[shift:], m_gray[: overlap_h - shift]
        elif shift < 0:
            a, b = f_gray[: overlap_h + shift], m_gray[-shift:]
        else:
            a, b = f_gray, m_gray
        if a.size < 100:
            continue
        score = float(np.mean(np.abs(a - b)))
        if score < best_score:
            best_score = score
            best_my = my + dy

    return best_my


def tile_weight_mask(h: int, w: int, sharpness: float = 6.0) -> np.ndarray:
    """Peso por distancia al borde; exponente alto = costura más nítida."""
    mask = np.ones((h, w), np.uint8)
    dist = cv2.distanceTransform(mask, cv2.DIST_L2, 5)
    return np.power(dist, sharpness)


def compose(imgs: list[np.ndarray], pos: list[tuple[float, float]]) -> np.ndarray:
    h, w = imgs[0].shape[:2]
    min_x = min(p[0] for p in pos)
    min_y = min(p[1] for p in pos)
    max_x = max(p[0] + w for p in pos)
    max_y = max(p[1] + h for p in pos)
    cw, ch = int(np.ceil(max_x - min_x)), int(np.ceil(max_y - min_y))

    acc = np.zeros((ch, cw, 3), np.float64)
    wt = np.zeros((ch, cw), np.float64)

    sharp_by_idx = {1: 8.0, 4: 8.0}

    for idx, (img, (px, py)) in enumerate(zip(imgs, pos)):
        x = int(round(px - min_x))
        y = int(round(py - min_y))
        ih, iw = img.shape[:2]
        weight = tile_weight_mask(ih, iw, sharpness=sharp_by_idx.get(idx, 5.0))
        acc[y : y + ih, x : x + iw] += img.astype(np.float64) * weight[..., None]
        wt[y : y + ih, x : x + iw] += weight

    void = np.array(VOID_BGR, dtype=np.float64)
    result = np.where(wt[..., None] > 0, acc / wt[..., None], void).astype(np.uint8)
    # Costura FCyT: map-5 arriba, map-6 abajo (columna central)
    result = _patch_vertical_seam(result, imgs[1], imgs[4], pos[1], pos[4], min_x, min_y, blend=12)
    # Borde oeste de FCyT: map-3 | map-5
    result = _patch_horizontal_seam(result, imgs[0], imgs[1], pos[0], pos[1], min_x, min_y, blend=12)
    return result


def _patch_horizontal_seam(
    canvas: np.ndarray,
    left: np.ndarray,
    right: np.ndarray,
    pos_left: tuple[float, float],
    pos_right: tuple[float, float],
    min_x: float,
    min_y: float,
    blend: int = 12,
) -> np.ndarray:
    """Costura vertical de error mínimo entre map-3 y map-5."""
    h, w = left.shape[:2]
    lx = int(round(pos_left[0] - min_x))
    ly = int(round(pos_left[1] - min_y))
    rx = int(round(pos_right[0] - min_x))
    ry = int(round(pos_right[1] - min_y))

    overlap_w = int(min(w, (lx + w) - rx))
    if overlap_w < 60:
        return canvas

    y0 = max(ly, ry)
    y1 = min(ly + h, ry + h)
    if y1 - y0 < 200:
        return canvas

    left_gray = cv2.cvtColor(left[y0 - ly : y1 - ly, w - overlap_w : w], cv2.COLOR_BGR2GRAY).astype(np.float32)
    right_gray = cv2.cvtColor(right[y0 - ry : y1 - ry, 0:overlap_w], cv2.COLOR_BGR2GRAY).astype(np.float32)
    diff = np.abs(left_gray - right_gray)
    seam_local = int(np.argmin(np.mean(diff, axis=0)))
    seam_x = rx + seam_local

    out = canvas.copy()
    x_start = rx
    x_end = rx + overlap_w
    for col in range(x_start, x_end):
        t = np.clip((col - (seam_x - blend // 2)) / max(blend, 1), 0.0, 1.0)
        src_x_l = w - overlap_w + (col - x_start)
        src_x_r = col - x_start
        col_l = left[y0 - ly : y1 - ly, src_x_l : src_x_l + 1]
        col_r = right[y0 - ry : y1 - ry, src_x_r : src_x_r + 1]
        line = ((1 - t) * col_l + t * col_r).astype(np.uint8)
        out[y0:y1, col : col + 1] = line

    return out


def _patch_vertical_seam(
    canvas: np.ndarray,
    top: np.ndarray,
    bottom: np.ndarray,
    pos_top: tuple[float, float],
    pos_bot: tuple[float, float],
    min_x: float,
    min_y: float,
    blend: int = 14,
) -> np.ndarray:
    """Reemplaza la zona de solape map-5/map-6 con costura horizontal de error mínimo."""
    h = top.shape[0]
    tx = int(round(pos_top[0] - min_x))
    ty = int(round(pos_top[1] - min_y))
    bx = int(round(pos_bot[0] - min_x))
    by = int(round(pos_bot[1] - min_y))
    iw = top.shape[1]

    overlap_h = int(min(h, (ty + h) - by))
    if overlap_h < 80:
        return canvas

    x0 = max(tx, bx) + 120
    x1 = min(tx + iw, bx + iw) - 120
    if x1 - x0 < 200:
        return canvas

    top_gray = cv2.cvtColor(top[h - overlap_h : h, x0 - tx : x1 - tx], cv2.COLOR_BGR2GRAY).astype(np.float32)
    bot_gray = cv2.cvtColor(bottom[0:overlap_h, x0 - bx : x1 - bx], cv2.COLOR_BGR2GRAY).astype(np.float32)
    diff = np.abs(top_gray - bot_gray)
    seam_local = int(np.argmin(np.mean(diff, axis=1)))
    seam_y = by + seam_local

    out = canvas.copy()
    y_start = by
    y_end = by + overlap_h
    for row in range(y_start, y_end):
        t = np.clip((row - (seam_y - blend // 2)) / max(blend, 1), 0.0, 1.0)
        src_y_top = h - overlap_h + (row - y_start)
        src_y_bot = row - y_start
        if 0 <= src_y_top < h and 0 <= src_y_bot < h:
            line = (1 - t) * top[src_y_top, x0 - tx : x1 - tx] + t * bottom[src_y_bot, x0 - bx : x1 - bx]
            out[row, x0:x1] = line.astype(np.uint8)

    return out


def fill_void_pixels(image: np.ndarray, threshold: int = 18) -> np.ndarray:
    """Convierte zonas vacías y bloques blancos del mosaico a plomo suave."""
    out = image.copy()
    gray = cv2.cvtColor(out, cv2.COLOR_BGR2GRAY)
    out[gray < threshold] = VOID_BGR

    kernel = np.ones((3, 3), np.uint8)

    def void_mask() -> np.ndarray:
        return np.all(out == VOID_BGR, axis=2)

    def near_white_mask() -> np.ndarray:
        return (out[:, :, 0] >= 250) & (out[:, :, 1] >= 250) & (out[:, :, 2] >= 250)

    # Bloques blancos conectados al borde del canvas
    nw = near_white_mask()
    if nw.any():
        n, labels = cv2.connectedComponents(nw.astype(np.uint8), connectivity=4)
        border_labels: set[int] = set()
        h, w = labels.shape
        for x in range(w):
            if labels[0, x]:
                border_labels.add(int(labels[0, x]))
            if labels[h - 1, x]:
                border_labels.add(int(labels[h - 1, x]))
        for y in range(h):
            if labels[y, 0]:
                border_labels.add(int(labels[y, 0]))
            if labels[y, w - 1]:
                border_labels.add(int(labels[y, w - 1]))
        for label in border_labels:
            if label == 0:
                continue
            out[labels == label] = VOID_BGR

    # Manchas blancas entre tiles: rellenar componentes enteras que toquen el plomo
    for _ in range(12):
        vm = void_mask()
        nw = near_white_mask()
        if not nw.any():
            break
        touch_void = cv2.dilate(vm.astype(np.uint8), kernel) > 0
        n, labels = cv2.connectedComponents(nw.astype(np.uint8), connectivity=4)
        filled = False
        for label in range(1, n):
            comp = labels == label
            if (comp & touch_void).any():
                out[comp] = VOID_BGR
                filled = True
        if not filled:
            break

    return out


def trim(result: np.ndarray) -> np.ndarray:
    gray = cv2.cvtColor(result, cv2.COLOR_BGR2GRAY)
    ys, xs = np.where(gray > 18)
    if len(xs) == 0:
        return result
    cropped = result[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
    # Quitar franja inferior de watermark OSM si existe
    if cropped.shape[0] > 80:
        bottom = cropped[-40:, :]
        if float(np.mean(bottom)) > 240:
            cropped = cropped[:-28, :]
    return cropped


def compute_positions(imgs: list[np.ndarray]) -> list[tuple[float, float]]:
    h, w = imgs[0].shape[:2]
    pos: list[tuple[float, float]] = [(0.0, 0.0)] * 6

    # Horizontal: NW → N → NE
    r = sift_shift(imgs[0], imgs[1], (w - 500, 60, 500, h - 60), (0, 60, 500, h - 60))
    if not r:
        raise RuntimeError("No se pudo alinear map-3 → map-5")
    pos[1] = r

    r = sift_shift(imgs[1], imgs[2], (w - 500, 60, 500, h - 60), (0, 60, 500, h - 60))
    if not r:
        raise RuntimeError("No se pudo alinear map-5 → map-7")
    pos[2] = (pos[1][0] + r[0], pos[1][1] + r[1])

    # Vertical: NW → SW
    r = sift_shift(imgs[0], imgs[3], (0, h - 500, w, 500), (0, 0, w, 500))
    if not r:
        raise RuntimeError("No se pudo alinear map-3 → map-4")
    pos[3] = r

    # Vertical: N → S (FCyT — la unión más crítica)
    r = sift_shift(imgs[1], imgs[4], (0, h - 320, w, 320), (0, 0, w, 320))
    if not r:
        raise RuntimeError("No se pudo alinear map-5 → map-6")
    pos[4] = (pos[1][0] + r[0], pos[1][1] + r[1])

    r = sift_shift(imgs[2], imgs[5], (0, h - 500, w, 500), (0, 0, w, 500))
    if not r:
        raise RuntimeError("No se pudo alinear map-7 → map-8")
    pos[5] = (pos[2][0] + r[0], pos[2][1] + r[1])

    # ECC fino map-5 ↔ map-6 (Facultad de Tecnología)
    pos[4] = refine_pair_vertical(imgs[1], imgs[4], pos[1], pos[4])

    # ECC horizontal 3↔5 y 5↔7 solo si correlación alta
    ow = int(w - pos[1][0])
    if ow > 100:
        e = ecc_shift(imgs[0], imgs[1], (w - ow, 0, ow, h), (0, 0, ow, h), min_cc=0.35)
        if e and abs(e[1]) < 6:
            pos[1] = (pos[1][0] + e[0], pos[1][1] + e[1])
            pos[2] = (pos[2][0] + e[0], pos[2][1] + e[1])
            pos[4] = (pos[4][0] + e[0], pos[4][1] + e[1])

    ox = int(pos[2][0] - pos[1][0])
    ow2 = int(w - ox)
    if ow2 > 100:
        e = ecc_shift(imgs[1], imgs[2], (w - ow2, 0, ow2, h), (0, 0, ow2, h), min_cc=0.35)
        if e and abs(e[1]) < 6:
            pos[2] = (pos[2][0] + e[0], pos[2][1] + e[1])
            pos[5] = (pos[5][0] + e[0], pos[5][1] + e[1])

    # Normalizar origen
    min_x = min(p[0] for p in pos)
    min_y = min(p[1] for p in pos)
    return [(p[0] - min_x, p[1] - min_y) for p in pos]


def main() -> int:
    imgs = load_tiles()
    pos = compute_positions(imgs)
    print("Posiciones:", [tuple(round(float(v), 1) for v in p) for p in pos])

    result = compose(imgs, pos)
    result = fill_void_pixels(result)
    result = cv2.rotate(result, cv2.ROTATE_90_CLOCKWISE)
    result = trim(result)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(OUT), result, [cv2.IMWRITE_PNG_COMPRESSION, 3])
    print(f"OK → {OUT} ({result.shape[1]}×{result.shape[0]} px)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

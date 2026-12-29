"""Cached micro-pixel sakura canopies with animated wind-swaying weeping strands."""

import math
import random
import numpy as np
from PIL import Image, ImageDraw

from .config import MASTER_HEIGHT, MASTER_WIDTH, SEED
from .lighting import LightingState
from .palette import (
    BARK_DARK,
    BARK_MID,
    BARK_RIM,
    LEAF_DARK,
    LEAF_DEEP,
    LEAF_MID,
    RGB,
    SAKURA_BRIGHT,
    SAKURA_DEEP,
    SAKURA_LIGHT,
    SAKURA_MID,
)


def _draw_tapered_branch(
    draw: ImageDraw.ImageDraw,
    x0: int,
    y0: int,
    x1: int,
    y1: int,
    r0: int,
    r1: int,
    warm_rim: bool = False,
) -> None:
    dx, dy = x1 - x0, y1 - y0
    steps = max(abs(dx), abs(dy), 1)
    for i in range(steps + 1):
        t = i / steps
        x, y = int(x0 + dx * t), int(y0 + dy * t)
        r = max(1, int(r0 + (r1 - r0) * t))
        draw.ellipse([x - r, y - r, x + r, y + r], fill=(*BARK_DARK, 255))
        if r >= 3:
            draw.point((x - r + 1, y), fill=(*BARK_MID, 255))
            if warm_rim and (i % 3 != 0):
                rc = (196, 86, 68, 255) if i % 2 == 0 else (*BARK_RIM, 255)
                draw.point((x + r - 1, y), fill=rc)


def _paint_blossom_cluster(
    arr: np.ndarray,
    rng: random.Random,
    strands_out: list[tuple[int, int, int, float]],
    cx: int,
    cy: int,
    rx: int,
    ry: int,
    count: int,
    hanging_strands: int = 0,
) -> None:
    h, w, _ = arr.shape
    for _ in range(int(count * 2.4)):
        ox = int(rng.gauss(0, rx * 0.42))
        oy = int(rng.gauss(0, ry * 0.42))
        px, py = cx + ox, cy + oy
        if not (0 <= px < w - 1 and 0 <= py < h - 1):
            continue
        norm_y = oy / max(1, ry)
        if norm_y < -0.35:
            col = SAKURA_BRIGHT if rng.random() < 0.65 else (255, 224, 232)
        elif norm_y < 0.15:
            col = SAKURA_LIGHT if rng.random() < 0.68 else SAKURA_BRIGHT
        elif norm_y < 0.58:
            col = SAKURA_MID if rng.random() < 0.7 else SAKURA_LIGHT
        else:
            col = SAKURA_DEEP if rng.random() < 0.75 else (86, 38, 78)

        rgba = (*col, 255)
        arr[py, px] = rgba
        if rng.random() < 0.78:
            arr[py, px + 1] = rgba
        if rng.random() < 0.62:
            arr[py + 1, px] = rgba
        if rng.random() < 0.35:
            arr[py + 1, px + 1] = rgba

    for _ in range(max(2, count // 70)):
        tx = cx + rng.randint(-rx // 2, rx // 2)
        ty = cy + rng.randint(-ry // 3, ry // 3)
        for s in range(rng.randint(5, 11)):
            px, py = tx + s, ty - s // 3
            if 0 <= px < w and 0 <= py < h:
                arr[py, px] = (*BARK_DARK, 255)

    for _ in range(hanging_strands):
        sx = cx + rng.randint(-int(rx * 0.75), int(rx * 0.75))
        sy = cy + rng.randint(0, max(2, ry // 2))
        length = rng.randint(10, 34)
        strands_out.append((sx, sy, length, rng.uniform(0.0, math.tau)))


class TreeCache:
    """Pre-built sakura canopies & weeping strand descriptors for fast per-frame wind sway."""

    def __init__(self) -> None:
        # Midground sakura tree behind bridge
        mid = Image.new("RGBA", (MASTER_WIDTH, MASTER_HEIGHT), (0, 0, 0, 0))
        mdraw = ImageDraw.Draw(mid)
        _draw_tapered_branch(mdraw, 488, 198, 472, 166, 4, 3)
        _draw_tapered_branch(mdraw, 472, 166, 434, 152, 3, 2)
        _draw_tapered_branch(mdraw, 472, 166, 514, 156, 3, 2)
        marr = np.array(mid, dtype=np.uint8)
        self.mid_strands: list[tuple[int, int, int, float]] = []
        mrng = random.Random(SEED + 21)
        for cx, cy, rx, ry, cnt in [(438, 148, 34, 13, 240), (478, 142, 38, 14, 270), (518, 150, 30, 12, 210)]:
            _paint_blossom_cluster(marr, mrng, self.mid_strands, cx, cy, rx, ry, cnt, hanging_strands=3)
        self.mid_rgb = marr[..., :3].astype(np.float32)
        self.mid_mask = marr[..., 3] > 0

        # Foreground left sakura tree + right pine & sakura
        fg = Image.new("RGBA", (MASTER_WIDTH, MASTER_HEIGHT), (0, 0, 0, 0))
        fdraw = ImageDraw.Draw(fg)
        _draw_tapered_branch(fdraw, 114, 360, 122, 224, 13, 10, warm_rim=True)
        _draw_tapered_branch(fdraw, 122, 224, 146, 128, 10, 7, warm_rim=True)
        _draw_tapered_branch(fdraw, 146, 128, 268, 52, 7, 4, warm_rim=True)
        _draw_tapered_branch(fdraw, 226, 78, 366, 48, 5, 2)
        _draw_tapered_branch(fdraw, 140, 146, 286, 118, 5, 2, warm_rim=True)
        _draw_tapered_branch(fdraw, 126, 168, 72, 104, 6, 3)
        _draw_tapered_branch(fdraw, 816, 210, 726, 146, 8, 3)

        for bx, by, brx, bry in [(690, 198, 32, 12), (736, 206, 36, 13), (782, 212, 30, 12)]:
            fdraw.ellipse([bx - brx, by - bry, bx + brx, by + bry], fill=(*LEAF_DEEP, 255))
            fdraw.ellipse([bx - brx + 4, by - bry + 2, bx + brx - 4, by + bry - 4], fill=(*LEAF_DARK, 255))
            fdraw.ellipse([bx - brx // 2, by - bry + 2, bx + brx // 2, by], fill=(*LEAF_MID, 255))

        farr = np.array(fg, dtype=np.uint8)
        self.fg_strands: list[tuple[int, int, int, float]] = []
        frng = random.Random(SEED + 22)
        left_clusters = [
            (98, 66, 62, 28, 820, 9),
            (178, 42, 68, 26, 900, 10),
            (270, 52, 62, 24, 780, 11),
            (354, 58, 48, 20, 560, 8),
            (124, 116, 52, 22, 620, 7),
            (214, 114, 54, 22, 640, 8),
            (292, 118, 38, 17, 410, 6),
            (68, 122, 42, 20, 440, 6),
        ]
        for cx, cy, rx, ry, cnt, strands in left_clusters:
            _paint_blossom_cluster(farr, frng, self.fg_strands, cx, cy, rx, ry, cnt, hanging_strands=strands)
        for cx, cy, rx, ry, cnt, strands in [(728, 148, 46, 18, 520, 7), (788, 162, 44, 18, 480, 6)]:
            _paint_blossom_cluster(farr, frng, self.fg_strands, cx, cy, rx, ry, cnt, hanging_strands=strands)

        self.fg_rgb = farr[..., :3].astype(np.float32)
        self.fg_mask = farr[..., 3] > 0


def _tint_color(col: RGB, tint: tuple[float, float, float]) -> RGB:
    return (
        int(max(0, min(255, col[0] * tint[0]))),
        int(max(0, min(255, col[1] * tint[1]))),
        int(max(0, min(255, col[2] * tint[2]))),
    )


def _draw_swaying_strands(
    draw: ImageDraw.ImageDraw,
    strands: list[tuple[int, int, int, float]],
    wind_sway: float,
    t: float,
    tint: tuple[float, float, float],
) -> None:
    c_deep = _tint_color(SAKURA_DEEP, tint)
    c_mid = _tint_color(SAKURA_MID, tint)
    c_lgt = _tint_color(SAKURA_LIGHT, tint)
    for sx, sy, length, phase in strands:
        local = wind_sway * 0.75 + 0.25 * math.sin(t * 1.9 + phase)
        for dy in range(length):
            bend = int(round(local * ((dy / max(1, length)) ** 1.4) * 3.5))
            px, py = sx + bend, sy + dy
            if 0 <= px < MASTER_WIDTH - 1 and 0 <= py < MASTER_HEIGHT:
                if (dy + int(phase * 3)) % 5 != 0:
                    col = c_deep if dy > length * 0.65 else (c_mid if dy % 2 == 0 else c_lgt)
                    draw.point((px, py), fill=col)
                    if dy % 3 == 0:
                        draw.point((px + 1, py), fill=c_deep)


def draw_midground_sakura(img: Image.Image, cache: TreeCache, lighting: LightingState, t: float, wind_sway: float) -> None:
    arr = np.array(img, dtype=np.uint8)
    arr[cache.mid_mask] = np.clip(cache.mid_rgb[cache.mid_mask] * np.array(lighting.sakura_tint, dtype=np.float32), 0, 255).astype(np.uint8)
    img.paste(Image.fromarray(arr))
    _draw_swaying_strands(ImageDraw.Draw(img), cache.mid_strands, wind_sway, t, lighting.sakura_tint)


def draw_foreground_sakura_trees(img: Image.Image, cache: TreeCache, lighting: LightingState, t: float, wind_sway: float) -> None:
    arr = np.array(img, dtype=np.uint8)
    arr[cache.fg_mask] = np.clip(cache.fg_rgb[cache.fg_mask] * np.array(lighting.sakura_tint, dtype=np.float32), 0, 255).astype(np.uint8)
    img.paste(Image.fromarray(arr))
    _draw_swaying_strands(ImageDraw.Draw(img), cache.fg_strands, wind_sway, t, lighting.sakura_tint)

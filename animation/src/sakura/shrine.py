"""Pagoda, distant torii, arched bridge, stairs, dynamic glowing lanterns, koi & flower banks."""

import math
import random
import numpy as np
from PIL import Image, ImageDraw

from .config import HORIZON_Y, MASTER_HEIGHT, MASTER_WIDTH, SEED
from .lighting import LightingState
from .palette import (
    FLOWER_BLUE,
    FLOWER_PINK,
    FLOWER_RED,
    LANTERN_FRAME,
    LANTERN_GOLD,
    LANTERN_ORANGE,
    LANTERN_RED,
    LANTERN_WHITE,
    LEAF_DARK,
    LEAF_DEEP,
    LEAF_LIGHT,
    LEAF_MID,
    MIST_HAZE,
    NAVY_DARK,
    NAVY_DEEP,
    NAVY_LIGHT,
    NAVY_MID,
    NAVY_RIM,
    STONE_BRIGHT,
    STONE_DARK,
    STONE_LIGHT,
    STONE_MID,
    lerp_rgb,
)

# Hanging lanterns: (post_x, post_bot_y, arm_x, post_top_y, scale)
HANGING_POSTS = [
    (132, 352, 168, 152, 1.32),
    (114, 356, 152, 212, 1.38),
    (194, 302, 222, 188, 0.85),
    (514, 248, 502, 184, 0.72),
    (514, 248, 534, 188, 0.72),
]

STONE_LANTERNS = [
    (216, 304, 1.08),
    (524, 274, 0.88),
    (706, 326, 1.20),
]


def _draw_distant_torii(draw: ImageDraw.ImageDraw) -> None:
    tx, ty = 398, 174
    draw.polygon([(tx - 34, ty - 3), (tx + 34, ty - 3), (tx + 30, ty + 2), (tx - 30, ty + 2)], fill=(*MIST_HAZE, 255))
    draw.rectangle([tx - 24, ty + 8, tx + 24, ty + 11], fill=(*MIST_HAZE, 255))
    draw.rectangle([tx - 19, ty + 2, tx - 15, ty + 32], fill=(*MIST_HAZE, 255))
    draw.rectangle([tx + 15, ty + 2, tx + 19, ty + 32], fill=(*MIST_HAZE, 255))


def _draw_curved_pagoda_roof(draw: ImageDraw.ImageDraw, cx: int, base_y: int, half_w: int, height: int) -> None:
    top_hw = max(14, int(half_w * 0.42))
    top_y = base_y - height
    pts_left, pts_right = [], []
    steps = 12
    for i in range(steps + 1):
        t = i / steps
        lx = int(cx - top_hw - (half_w - top_hw) * t)
        rx = int(cx + top_hw + (half_w - top_hw) * t)
        upturn = int(5 * max(0.0, t - 0.72) / 0.28)
        y = int(top_y + height * (t ** 0.72) - upturn)
        pts_left.append((lx, y))
        pts_right.append((rx, y))

    poly = pts_left[::-1] + [(cx - top_hw, top_y), (cx + top_hw, top_y)] + pts_right + [
        (cx + half_w - 6, base_y + 3),
        (cx - half_w + 6, base_y + 3),
    ]
    draw.polygon(poly, fill=(*NAVY_DEEP, 255))
    draw.line(pts_left[::-1], fill=(*NAVY_RIM, 255))
    draw.line(pts_right, fill=(*NAVY_MID, 255))
    draw.line([cx - half_w + 8, base_y + 3, cx + half_w - 8, base_y + 3], fill=(*NAVY_DARK, 255))


def _draw_pagoda_shrine(draw: ImageDraw.ImageDraw) -> None:
    cx, cur_y = 684, 204
    tiers = [(82, 26, 56, 22), (68, 22, 42, 18), (54, 20, 30, 16)]
    for r_hw, r_h, h_hw, h_h in tiers:
        hall_top = cur_y - h_h
        draw.rectangle([cx - h_hw, hall_top, cx + h_hw, cur_y], fill=(*NAVY_DARK, 255))
        for px in range(cx - h_hw + 4, cx + h_hw, 8):
            draw.rectangle([px, hall_top + 2, px + 2, cur_y - 2], fill=(*NAVY_MID, 255))
        draw.rectangle([cx - h_hw - 4, cur_y - 4, cx + h_hw + 4, cur_y - 2], fill=(*NAVY_DEEP, 255))
        draw.line([cx - h_hw - 4, cur_y - 5, cx + h_hw + 4, cur_y - 5], fill=(*NAVY_LIGHT, 255))
        _draw_curved_pagoda_roof(draw, cx, hall_top + 2, r_hw, r_h)
        cur_y = hall_top + 2 - r_h + 2

    spire_top = max(14, cur_y - 72)
    draw.rectangle([cx - 2, spire_top, cx + 2, cur_y], fill=(*NAVY_DEEP, 255))
    draw.line([cx - 1, spire_top, cx - 1, cur_y], fill=(*NAVY_MID, 255))
    for ry in range(spire_top + 10, cur_y - 8, 6):
        draw.line([cx - 6, ry, cx + 6, ry], fill=(*NAVY_DARK, 255))
        draw.point((cx - 6, ry), fill=(*NAVY_RIM, 255))
        draw.point((cx + 6, ry), fill=(*NAVY_RIM, 255))
    draw.ellipse([cx - 3, spire_top - 2, cx + 3, spire_top + 4], fill=(*NAVY_DARK, 255))
    draw.point((cx, spire_top - 1), fill=(*NAVY_RIM, 255))


def _draw_arched_bridge_base(draw: ImageDraw.ImageDraw) -> list[tuple[int, int]]:
    """Draw the arched garden footbridge and return coordinates of its parapet lamp posts."""
    bx0, bx1 = 342, 496
    cx, half_w, base_y = (bx0 + bx1) / 2.0, (bx1 - bx0) / 2.0, HORIZON_Y
    deck_top, deck_bot, rail_top = [], [], []
    for x in range(bx0, bx1 + 1, 2):
        nx = (x - cx) / half_w
        y_d = base_y - int(18 * (1.0 - nx * nx))
        deck_top.append((x, y_d))
        deck_bot.append((x, min(HORIZON_Y, y_d + 6)))
        rail_top.append((x, y_d - 8))
    draw.polygon(deck_top + deck_bot[::-1], fill=(*NAVY_DEEP, 255))
    draw.line(deck_top, fill=(*NAVY_MID, 255))
    draw.line(rail_top, fill=(*NAVY_DARK, 255))
    lamp_coords = []
    for idx in range(0, len(deck_top), 4):
        px, py = deck_top[idx]
        rx, ry = rail_top[idx]
        draw.line([px, py, rx, ry], fill=(*NAVY_DEEP, 255))
        if idx in (4, 16, 28, 36):
            lamp_coords.append((rx, ry))
    return lamp_coords


def _draw_flower_bush(draw: ImageDraw.ImageDraw, rng: random.Random, bx: int, by: int, bw: int) -> None:
    for _ in range(36):
        ox = int(rng.gauss(0, bw * 0.48))
        oy = int(rng.gauss(0, 9))
        r = rng.randint(4, 10)
        col = rng.choice([LEAF_DEEP, LEAF_DARK, LEAF_MID])
        draw.ellipse([bx + ox - r, by + oy - r // 2, bx + ox + r, by + oy + r // 2], fill=(*col, 255))
    for _ in range(34):
        fx = bx + rng.randint(-bw + 4, bw - 4)
        fy = by + rng.randint(-12, 9)
        col = rng.choice([FLOWER_RED, FLOWER_PINK, FLOWER_BLUE, LEAF_LIGHT])
        draw.point((fx, fy), fill=(*col, 255))
        if rng.random() < 0.5:
            draw.point((fx + 1, fy), fill=(*col, 255))


class ShrineCache:
    """Pre-rendered static architecture and foreground banks for fast compositing."""

    def __init__(self) -> None:
        rng = random.Random(SEED + 44)
        bg = Image.new("RGBA", (MASTER_WIDTH, MASTER_HEIGHT), (0, 0, 0, 0))
        bdraw = ImageDraw.Draw(bg)
        _draw_distant_torii(bdraw)
        _draw_pagoda_shrine(bdraw)
        self.bridge_lamps = _draw_arched_bridge_base(bdraw)
        barr = np.array(bg, dtype=np.uint8)
        self.bg_rgb = barr[..., :3].astype(np.float32)
        self.bg_mask = barr[..., 3] > 0

        # Weathered stone staircase
        stairs = Image.new("RGBA", (MASTER_WIDTH, MASTER_HEIGHT), (0, 0, 0, 0))
        sdraw = ImageDraw.Draw(stairs)
        sdraw.polygon([(594, 202), (664, 202), (624, 314), (504, 314)], fill=(*NAVY_DEEP, 255))
        for i in range(19):
            tt = i / 18.0
            y = int(202 + tt * 102)
            cx = int(628 - tt * 66)
            hw = int(30 + tt * 28)
            col = STONE_MID if i % 2 == 0 else STONE_LIGHT
            sdraw.rectangle([cx - hw, y, cx + hw, y + 4], fill=(*col, 255))
            sdraw.line([cx - hw, y, cx + hw, y], fill=(*STONE_BRIGHT, 255))
            sdraw.line([cx - hw, y + 4, cx + hw, y + 4], fill=(*NAVY_DEEP, 255))
            for sx in range(cx - hw + 8, cx + hw - 6, rng.randint(12, 18)):
                sdraw.line([sx, y, sx, y + 4], fill=(*STONE_DARK, 255))
        starr = np.array(stairs, dtype=np.uint8)
        self.stairs_rgb = starr[..., :3].astype(np.float32)
        self.stairs_mask = starr[..., 3] > 0

        # Left stone dock & foreground flower banks
        fg = Image.new("RGBA", (MASTER_WIDTH, MASTER_HEIGHT), (0, 0, 0, 0))
        fdraw = ImageDraw.Draw(fg)
        fdraw.polygon([(192, 294), (294, 300), (280, 358), (168, 358)], fill=(*STONE_DARK, 255))
        fdraw.line([192, 294, 294, 300], fill=(*STONE_BRIGHT, 255))
        fdraw.rectangle([206, 308, 282, 314], fill=(*STONE_MID, 255))
        brng = random.Random(SEED + 33)
        for bx, by, bw in [(140, 342, 48), (226, 346, 36), (628, 344, 54), (736, 336, 48)]:
            _draw_flower_bush(fdraw, brng, bx, by, bw)
        fgarr = np.array(fg, dtype=np.uint8)
        self.fg_rgb = fgarr[..., :3].astype(np.float32)
        self.fg_mask = fgarr[..., 3] > 0


def _tint_blit(img: Image.Image, rgb: np.ndarray, mask: np.ndarray, tint: tuple[float, float, float]) -> None:
    arr = np.array(img, dtype=np.uint8)
    arr[mask] = np.clip(rgb[mask] * np.array(tint, dtype=np.float32), 0, 255).astype(np.uint8)
    img.paste(Image.fromarray(arr))


def draw_background_structures(img: Image.Image, cache: ShrineCache, lighting: LightingState) -> None:
    """Composite distant torii, pagoda, and arched bridge tinted by current lighting."""
    _tint_blit(img, cache.bg_rgb, cache.bg_mask, lighting.arch_tint)
    if lighting.lantern_glow > 0.1:
        draw = ImageDraw.Draw(img)
        c_outer = lerp_rgb((118, 66, 62), LANTERN_ORANGE, lighting.lantern_glow)
        c_core = lerp_rgb((186, 132, 92), LANTERN_GOLD, lighting.lantern_glow)
        for rx, ry in cache.bridge_lamps:
            draw.rectangle([rx - 1, ry - 3, rx + 1, ry], fill=c_outer)
            draw.point((rx, ry - 2), fill=c_core)


def draw_stone_staircase_cached(img: Image.Image, cache: ShrineCache, lighting: LightingState) -> None:
    night_dim = 1.0 - 0.34 * max(0.0, (lighting.progress - 0.35) / 0.65)
    st_tint = (lighting.arch_tint[0] * night_dim, lighting.arch_tint[1] * night_dim, lighting.arch_tint[2] * (night_dim + 0.06))
    _tint_blit(img, cache.stairs_rgb, cache.stairs_mask, st_tint)


def _add_soft_lantern_glow(arr: np.ndarray, lx: int, ly: int, rx: int, ry: int, strength: float) -> None:
    if strength <= 0.04:
        return
    h, w, _ = arr.shape
    y0, y1 = max(0, ly - ry), min(h, ly + ry + 1)
    x0, x1 = max(0, lx - rx), min(w, lx + rx + 1)
    yy, xx = np.ogrid[y0:y1, x0:x1]
    dist2 = ((xx - lx) / max(1.0, rx)) ** 2 + ((yy - ly) / max(1.0, ry)) ** 2
    falloff = np.clip(1.0 - dist2, 0.0, 1.0) ** 2.2
    glow = np.zeros((y1 - y0, x1 - x0, 3), dtype=np.float32)
    glow[..., 0] = 112.0 * strength * falloff
    glow[..., 1] = 42.0 * strength * falloff
    glow[..., 2] = 12.0 * strength * falloff
    arr[y0:y1, x0:x1] = np.clip(arr[y0:y1, x0:x1].astype(np.float32) + glow, 0, 255).astype(np.uint8)


def _draw_hanging_lantern(draw: ImageDraw.ImageDraw, lx: int, ly: int, scale: float, glow: float) -> None:
    w = max(5, int(11 * scale))
    h = max(8, int(16 * scale))
    g = max(0.0, min(1.0, glow))
    c_red = lerp_rgb((96, 54, 58), LANTERN_RED, g)
    c_org = lerp_rgb((138, 86, 72), LANTERN_ORANGE, g)
    c_gld = lerp_rgb((176, 134, 108), LANTERN_GOLD, g)
    c_wht = lerp_rgb((206, 178, 152), LANTERN_WHITE, g)
    draw.rectangle([lx - w, ly - h // 2, lx + w, ly + h // 2], fill=c_red, outline=LANTERN_FRAME)
    draw.rectangle([lx - w + 2, ly - h // 2 + 2, lx + w - 2, ly + h // 2 - 2], fill=c_org)
    draw.rectangle([lx - w // 2 - 1, ly - h // 3, lx + w // 2 + 1, ly + h // 3], fill=c_gld)
    draw.rectangle([lx - max(2, w // 3), ly - max(2, h // 4), lx + max(2, w // 3), ly + max(2, h // 4)], fill=c_wht)
    for ry in range(ly - h // 2 + 4, ly + h // 2 - 2, 4):
        draw.line([lx - w, ry, lx + w, ry], fill=LANTERN_FRAME)
    draw.line([lx, ly - h // 2, lx, ly + h // 2], fill=LANTERN_FRAME)
    draw.rectangle([lx - w // 2 - 2, ly - h // 2 - 2, lx + w // 2 + 2, ly - h // 2], fill=LANTERN_FRAME)
    draw.rectangle([lx - w // 2 - 2, ly + h // 2, lx + w // 2 + 2, ly + h // 2 + 2], fill=LANTERN_FRAME)


def _draw_stone_lantern(draw: ImageDraw.ImageDraw, lx: int, ly: int, scale: float, glow: float) -> None:
    w = max(4, int(9 * scale))
    h = max(14, int(28 * scale))
    g = max(0.0, min(1.0, glow))
    draw.rectangle([lx - w // 2 - 2, ly - 3, lx + w // 2 + 2, ly], fill=NAVY_DEEP)
    draw.rectangle([lx - 2, ly - h + 8, lx + 2, ly - 3], fill=NAVY_DARK)
    fb_y0, fb_y1 = ly - h, ly - h + 11
    draw.rectangle([lx - w // 2, fb_y0, lx + w // 2, fb_y1], fill=LANTERN_FRAME)
    draw.rectangle([lx - w // 2 + 2, fb_y0 + 2, lx + w // 2 - 2, fb_y1 - 2], fill=lerp_rgb((112, 74, 72), LANTERN_ORANGE, g))
    draw.rectangle([lx - 2, fb_y0 + 3, lx + 2, fb_y1 - 3], fill=lerp_rgb((186, 156, 134), LANTERN_WHITE, g))
    draw.polygon([(lx - w // 2 - 4, fb_y0 + 1), (lx, fb_y0 - 5), (lx + w // 2 + 4, fb_y0 + 1)], fill=NAVY_MID)


def draw_koi_and_ripples(draw: ImageDraw.ImageDraw, t: float, lighting: LightingState, loop_period: float | None = None) -> None:
    """Draw animated swimming vermilion-orange koi with expanding concentric pond ripples."""
    omega = (math.tau / loop_period) if loop_period else 0.72
    kx = int(420 + math.sin(t * omega) * 24.0)
    ky = int(332 + math.sin(t * omega * 2.0) * 3.0)
    facing_right = math.cos(t * omega) > 0.0

    # Expanding subtle concentric ripple arcs
    ripple_col = lerp_rgb((110, 122, 162), STONE_BRIGHT, 0.55 if lighting.lantern_glow < 0.8 else 0.35)
    for idx in range(3):
        prog = (t * 0.45 + idx / 3.0) % 1.0
        r = int(10 + prog * 28)
        if r < 34:
            draw.arc([kx - r, ky - r // 3, kx + r, ky + r // 3], start=195, end=345, fill=ripple_col)

    # Koi body & gently waving tail
    tail_wag = int(round(math.sin(t * 7.5) * 2.0))
    body_col = lerp_rgb(LANTERN_RED, (148, 38, 42), max(0.0, lighting.progress - 0.55))
    draw.ellipse([kx - 8, ky - 4, kx + 7, ky + 4], fill=body_col)
    if facing_right:
        draw.polygon([(kx - 7, ky), (kx - 14, ky - 4 + tail_wag), (kx - 14, ky + 4 + tail_wag)], fill=LANTERN_ORANGE)
        draw.point((kx + 3, ky - 1), fill=LANTERN_WHITE)
    else:
        draw.polygon([(kx + 6, ky), (kx + 13, ky - 4 + tail_wag), (kx + 13, ky + 4 + tail_wag)], fill=LANTERN_ORANGE)
        draw.point((kx - 4, ky - 1), fill=LANTERN_GOLD)
        draw.point((kx - 1, ky), fill=LANTERN_WHITE)


def draw_lanterns_and_foreground(
    img: Image.Image,
    cache: ShrineCache,
    lighting: LightingState,
    t: float,
    wind_sway: float,
) -> None:
    """Composite dock, flower banks, animated lantern glow & water reflections."""
    _tint_blit(img, cache.fg_rgb, cache.fg_mask, lighting.foliage_tint)
    draw = ImageDraw.Draw(img)

    # Shimmering broken vertical lantern reflections in pond (grow stronger & richer at dusk/night)
    glow_strength = lighting.lantern_glow
    if glow_strength > 0.15:
        for rx, ry0, ry1, rw in [(320, 294, 348, 5), (484, 270, 336, 7), (522, 278, 340, 6)]:
            for wy in range(ry0, ry1, 2):
                wave = math.sin(wy * 0.42 - t * 3.8 + rx * 0.1)
                if wave < -0.58:
                    continue
                ox = int(round(wave * 2.0))
                seg_w = max(1, rw - (wy - ry0) // 16)
                col = LANTERN_GOLD if (wy % 6 == 0 and glow_strength > 0.60) else (LANTERN_RED if wy % 4 == 0 else LANTERN_ORANGE)
                col = lerp_rgb(lighting.water_tint, col, min(1.0, glow_strength))
                draw.line([rx - seg_w + ox, wy, rx + seg_w + ox, wy], fill=col)

    # Gentle lantern swing + soft radial warm bloom (no hard circles)
    swing_px = int(round(wind_sway * 1.4))
    arr = np.array(img, dtype=np.uint8)
    flicker = 0.94 + 0.06 * math.sin(t * 5.3)
    eff_glow = glow_strength * flicker
    for _, _, arm_x, py_top, sc in HANGING_POSTS:
        _add_soft_lantern_glow(arr, arm_x + swing_px, py_top + 20, int(22 * sc), int(22 * sc), eff_glow)
    _add_soft_lantern_glow(arr, 716 + swing_px, 186, 28, 28, eff_glow)
    for lx, ly, sc in STONE_LANTERNS:
        _add_soft_lantern_glow(arr, lx, ly - int(22 * sc), int(16 * sc), int(16 * sc), eff_glow * 0.72)
    img.paste(Image.fromarray(arr))

    draw = ImageDraw.Draw(img)
    for px, py_bot, arm_x, py_top, sc in HANGING_POSTS:
        draw.rectangle([px - 2, py_top, px + 2, py_bot], fill=NAVY_DEEP)
        lo, hi = sorted((px, arm_x))
        draw.rectangle([lo, py_top, hi, py_top + 3], fill=NAVY_DEEP)
        draw.line([arm_x, py_top + 3, arm_x + swing_px, py_top + 12], fill=NAVY_MID)
        _draw_hanging_lantern(draw, arm_x + swing_px, py_top + 20, sc, eff_glow)

    draw.line([716, 152, 716 + swing_px, 174], fill=NAVY_DEEP)
    _draw_hanging_lantern(draw, 716 + swing_px, 186, 1.28, eff_glow)

    for lx, ly, sc in STONE_LANTERNS:
        _draw_stone_lantern(draw, lx, ly, sc, eff_glow)

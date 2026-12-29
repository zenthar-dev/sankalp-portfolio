"""Authentic handcrafted 16-bit pixel-art Sakura Shrine renderer (Phase 1 natural sanctuary).

Draws deliberate pixel-cluster artwork (hand-pixelled ASCII character sprites, organic scalloped
foliage stamps, grooved cedar bark, coursed stone masonry, tiled Irimoya shrine roof, layered
mountains with Mt. Fuji peak, calm quantized-reflection pond) using strictly the controlled
56-color palette in palette_v2.py — zero city skyline, zero modern bridge, zero giant black shapes,
zero blur, and zero flat MS-Paint ovals.
"""

import math
import random
import numpy as np
from PIL import Image, ImageDraw

from .palette_v2 import (
    BARK_DARK,
    BARK_LIGHT,
    BARK_MID,
    CLOUD_LIT,
    CLOUD_MID,
    CLOUD_SHD,
    GOLD_CORE,
    GOLD_DARK,
    GOLD_MID,
    GRASS_DARK,
    GRASS_HIGH,
    GRASS_LIGHT,
    GRASS_MID,
    HAIR_DARK,
    MASTER_PALETTE,
    MTN_FAR,
    MTN_FAR_LIT,
    MTN_MID,
    MTN_MID_RIM,
    MTN_NEAR,
    MTN_NEAR_RIM,
    OUTFIT_CREAM,
    OUTFIT_NAVY,
    OUTFIT_PLUM,
    OUTFIT_TEAL,
    PLASTER_LIT,
    PLASTER_SHD,
    RGB,
    ROOF_DARK,
    ROOF_LIGHT,
    ROOF_MID,
    ROOF_RIM,
    SAKURA_HIGH,
    SAKURA_LIGHT,
    SAKURA_MID,
    SAKURA_SHD,
    SKIN,
    SKY_RAMP,
    SPRITE_OUTLINE,
    STONE_DARK,
    STONE_HIGH,
    STONE_LIGHT,
    STONE_MID,
    VERMILION_DARK,
    VERMILION_LIGHT,
    VERMILION_MID,
    WATER_DEEP,
    WATER_LIGHT,
    WATER_MID,
    WATER_RIPPLE,
    WOOD_DARK,
    WOOD_LIGHT,
    WOOD_MID,
)

_BAYER_4X4 = np.array(
    [
        [0, 8, 2, 10],
        [12, 4, 14, 6],
        [3, 11, 1, 9],
        [15, 7, 13, 5],
    ],
    dtype=np.float32,
) / 16.0

_PALETTE_ARR = np.array(MASTER_PALETTE, dtype=np.float32)

# Hand-pixelled 16-bit RPG character sprites ('.' transparent)
_SPRITE_STAND = [
    "....OOOOOO..",
    "...OHHHHHHO.",
    "..OHHHHHHHHO",
    "..OHSSSSSSHO",
    "..OSSOSSOSOO",
    "..OSSSSSSSSO",
    "...OOSSSSOO.",
    "..OOBBBBBBOO",
    ".OBBBBBBBBBO",
    ".OBOBBBBBOBO",
    ".OSOBBBBBOSO",
    ".OOOBBBBBBOO",
    "...OBBBOBO..",
    "...OOBBOOBO.",
    "...OBO..OBO.",
    "...OOO..OOO.",
]

_SPRITE_WALK = [
    "....OOOOOO..",
    "...OHHHHHHO.",
    "..OHHHHHHHHO",
    "..OHSSSSSSHO",
    "..OSSOSSOSOO",
    "..OSSSSSSSSO",
    "...OOSSSSOO.",
    "..OOBBBBBBOO",
    ".OBBBBBBBBBO",
    ".OSOBBBBBOBO",
    ".OOOBBBBBOSO",
    "..OBBBBBBBOO",
    "..OBBOOBBO..",
    ".OBO...OBO..",
    ".OOO...OOO..",
    "............",
]

_SPRITE_PHOTO = [
    ".....OOOOOO.",
    "....OHHHHHHO",
    "...OHHHHHHHO",
    "...OHSSSSSHO",
    ".OOORSSSSSSO",
    "OGCOROSSSSSO",
    ".OOOBBBBBBOO",
    "..OBBBBBBBBO",
    "..OBBBBBBBBO",
    "..OOBBBBBBOO",
    "...OBBBBBBO.",
    "...OBBBOBO..",
    "...OBO..OBO.",
    "...OOO..OOO.",
    "............",
    "............",
]

_SPRITE_SIT = [
    "............",
    "............",
    "...OOOOOO...",
    "..OHHHHHHO..",
    ".OHHHHHHHHO.",
    ".OHSSSSSSHO.",
    ".OSSOSSOSOO.",
    ".OSSSSSSSSO.",
    "..OOSSSSOO..",
    ".OOBBBBBBOO.",
    "OBBBBBBBBBBO",
    "OBBBBBBBBBBO",
    ".OOBBBBBBBO.",
    ".OOOBBBOOOO.",
    "............",
    "............",
]


def _sx(x_norm: float, w: int) -> int:
    return int(round(x_norm * w))


def _sy(y_norm: float, h: int) -> int:
    return int(round(y_norm * h))


def _off(u: float, unit: float) -> int:
    """Signed integer offset (never clamps negative values to 1)."""
    return int(round(u * unit))


def _sz(u: float, unit: float) -> int:
    """Positive integer size (at least 1 px)."""
    return max(1, int(round(u * unit)))


def _blit_sprite(
    draw: ImageDraw.ImageDraw,
    pattern: list[str],
    cx: int,
    y_feet: int,
    unit: float,
    outfit: RGB,
    flip_x: bool = False,
) -> None:
    """Render a crisp hand-pixelled RPG sprite aligned to integer pixel blocks."""
    cmap = {
        "O": SPRITE_OUTLINE,
        "H": HAIR_DARK,
        "S": SKIN,
        "B": outfit,
        "R": ROOF_DARK,
        "G": STONE_LIGHT,
        "C": GOLD_CORE,
    }
    scale = max(1, int(round(unit * 0.92)))
    rows = len(pattern)
    cols = len(pattern[0])
    # Find lowest opaque row so feet always touch y_feet exactly
    bot_row = max(r for r, line in enumerate(pattern) if any(ch != "." for ch in line))
    x0 = cx - (cols * scale) // 2
    y0 = y_feet - (bot_row + 1) * scale
    for r, line in enumerate(pattern):
        for c, ch in enumerate(line):
            if ch == ".":
                continue
            dc = (cols - 1 - c) if flip_x else c
            px = x0 + dc * scale
            py = y0 + r * scale
            draw.rectangle([px, py, px + scale - 1, py + scale - 1], fill=cmap[ch])


def _draw_sky_and_sun(canvas: np.ndarray, w: int, h: int, unit: float) -> None:
    hor_y = _sy(0.56, h)
    n_bands = len(SKY_RAMP)
    band_h = hor_y / n_bands
    seam_h = max(4.0, band_h * 0.34)
    bayer = np.tile(_BAYER_4X4, (hor_y // 4 + 1, w // 4 + 1))[:hor_y, :w]

    for y in range(hor_y):
        pos = y / band_h
        idx = min(n_bands - 1, int(pos))
        rem = y - idx * band_h
        if idx < n_bands - 1 and rem > band_h - seam_h:
            qfrac = np.floor(((rem - (band_h - seam_h)) / seam_h) * 4.0) / 4.0
            c0 = np.array(SKY_RAMP[idx], dtype=np.uint8)
            c1 = np.array(SKY_RAMP[idx + 1], dtype=np.uint8)
            canvas[y] = np.where((qfrac > bayer[y])[:, None], c1, c0)
        else:
            canvas[y] = SKY_RAMP[idx]

    # Soft setting sun behind distant mountain saddle
    cx, cy = _sx(0.39, w), _sy(0.42, h)
    r_core = _sz(17, unit)
    r_halo = _sz(27, unit)
    y0, y1 = max(0, cy - r_halo), min(hor_y, cy + r_halo + 1)
    x0, x1 = max(0, cx - r_halo), min(w, cx + r_halo + 1)
    yy, xx = np.ogrid[y0:y1, x0:x1]
    dist = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
    bsub = np.tile(_BAYER_4X4, ((y1 - y0) // 4 + 1, (x1 - x0) // 4 + 1))[: y1 - y0, : x1 - x0]
    region = canvas[y0:y1, x0:x1]
    region[(dist <= r_halo) & (dist > r_core) & (bsub < 0.42)] = SKY_RAMP[5]
    region[dist <= r_core] = GOLD_CORE


def _draw_pixel_cloud(draw: ImageDraw.ImageDraw, cx: int, cy: int, width_u: float, unit: float, seed: int) -> None:
    """Organic stepped 16-bit pixel-art cloud built from layered horizontal pixel clusters."""
    rng = random.Random(seed)
    step = max(2, int(round(unit * 2.0)))
    hw = _sz(width_u * 0.5, unit)
    n_rows = 8
    row_spans: list[tuple[int, int, int]] = []
    for r in range(n_rows):
        t = r / (n_rows - 1)
        # Billowy rounded crown, flat base
        arch = math.sin(min(1.0, (t + 0.12) * 1.15) * math.pi)
        lobe_mod = 1.0 + 0.18 * math.sin(t * 7.2 + seed)
        span = int(hw * max(0.32, arch * lobe_mod))
        if r == n_rows - 1:
            span = int(hw * 0.92)
        y = cy - (n_rows - 1 - r) * step
        l_jit = rng.randint(-step, step)
        r_jit = rng.randint(-step, step)
        row_spans.append((y, cx - span + l_jit, cx + span + r_jit))

    # Draw shadow top, mid body, warm golden sunset underside
    for r, (y, x0, x1) in enumerate(row_spans):
        if r <= 1:
            col = CLOUD_SHD
        elif r <= 4:
            col = CLOUD_MID
        else:
            col = CLOUD_LIT
        draw.rectangle([x0, y, x1, y + step - 1], fill=col)
        # Subtle shadow tuck on left/upper crest edge
        if 2 <= r <= 5:
            draw.rectangle([x0, y, x0 + step * 2, y + step - 1], fill=CLOUD_SHD)
        if r == 5:
            draw.rectangle([x0 + step * 2, y, x1 - step, y + step - 1], fill=CLOUD_MID)


def _draw_mountains(draw: ImageDraw.ImageDraw, w: int, h: int, unit: float) -> None:
    hor_y = _sy(0.58, h)

    # Layer 1: Far misty range with iconic Mt. Fuji silhouette (x=0.28)
    far_pts = [
        (0, hor_y), (0, _sy(0.45, h)), (_sx(0.08, w), _sy(0.41, h)), (_sx(0.16, w), _sy(0.43, h)),
        (_sx(0.235, w), _sy(0.35, h)), (_sx(0.273, w), _sy(0.265, h)), (_sx(0.305, w), _sy(0.265, h)),
        (_sx(0.352, w), _sy(0.36, h)), (_sx(0.47, w), _sy(0.425, h)), (_sx(0.58, w), _sy(0.37, h)),
        (_sx(0.71, w), _sy(0.415, h)), (_sx(0.84, w), _sy(0.355, h)), (_sx(0.95, w), _sy(0.40, h)),
        (w, _sy(0.42, h)), (w, hor_y),
    ]
    draw.polygon(far_pts, fill=MTN_FAR)
    snow_pts = [
        (_sx(0.273, w), _sy(0.265, h)), (_sx(0.305, w), _sy(0.265, h)),
        (_sx(0.328, w), _sy(0.312, h)), (_sx(0.312, w), _sy(0.304, h)),
        (_sx(0.298, w), _sy(0.315, h)), (_sx(0.283, w), _sy(0.302, h)),
        (_sx(0.265, w), _sy(0.316, h)), (_sx(0.255, w), _sy(0.308, h)),
    ]
    draw.polygon(snow_pts, fill=MTN_FAR_LIT)
    draw.line([(_sx(0.305, w), _sy(0.265, h)), (_sx(0.352, w), _sy(0.36, h))], fill=MTN_FAR_LIT, width=_sz(1.2, unit))

    # Layer 2: Mid forested ridge
    mid_pts = [
        (0, hor_y), (0, _sy(0.475, h)), (_sx(0.11, w), _sy(0.435, h)), (_sx(0.22, w), _sy(0.47, h)),
        (_sx(0.35, w), _sy(0.455, h)), (_sx(0.48, w), _sy(0.49, h)), (_sx(0.61, w), _sy(0.445, h)),
        (_sx(0.76, w), _sy(0.465, h)), (_sx(0.89, w), _sy(0.415, h)), (w, _sy(0.45, h)), (w, hor_y),
    ]
    draw.polygon(mid_pts, fill=MTN_MID)
    for i in range(1, len(mid_pts) - 2):
        draw.line([mid_pts[i], mid_pts[i + 1]], fill=MTN_MID_RIM, width=_sz(1.0, unit))

    # Layer 3: Near wooded hills with pine silhouette notches
    near_pts = [
        (0, _sy(0.64, h)), (0, _sy(0.50, h)), (_sx(0.09, w), _sy(0.485, h)), (_sx(0.20, w), _sy(0.525, h)),
        (_sx(0.34, w), _sy(0.54, h)), (_sx(0.47, w), _sy(0.53, h)), (_sx(0.64, w), _sy(0.505, h)),
        (_sx(0.82, w), _sy(0.475, h)), (_sx(0.94, w), _sy(0.495, h)), (w, _sy(0.515, h)), (w, _sy(0.64, h)),
    ]
    draw.polygon(near_pts, fill=MTN_NEAR)
    rng = random.Random(108)
    for px_f in np.linspace(0.015, 0.985, 62):
        x = _sx(float(px_f), w)
        for idx in range(1, len(near_pts) - 2):
            x0, y0 = near_pts[idx]
            x1, y1 = near_pts[idx + 1]
            if x0 <= x <= x1:
                cy = int(y0 + (y1 - y0) * ((x - x0) / max(1, x1 - x0)))
                tw = _sz(rng.uniform(2.8, 4.8), unit)
                th = _sz(rng.uniform(5.0, 9.0), unit)
                draw.polygon([(x - tw, cy + 2), (x, cy - th), (x + tw, cy + 2)], fill=MTN_NEAR)
                draw.line([(x, cy - th), (x + tw // 2, cy - th // 3)], fill=MTN_NEAR_RIM, width=_sz(1, unit))
                break


def _draw_ground_and_pond(canvas: np.ndarray, w: int, h: int, unit: float) -> tuple[np.ndarray, int]:
    img = Image.fromarray(canvas)
    draw = ImageDraw.Draw(img)
    rng = random.Random(202)
    step = max(2, int(round(unit * 2.0)))

    # Layered natural grassy meadow (no giant flat ovals!)
    draw.rectangle([0, _sy(0.54, h), w, h], fill=GRASS_MID)
    # Soft organic darker grass contour toward foreground bottom
    for x in range(0, w, step):
        wave = int(math.sin(x * 0.012) * _sz(5, unit) + math.cos(x * 0.029) * _sz(3, unit))
        draw.rectangle([x, _sy(0.76, h) + wave, x + step - 1, h], fill=GRASS_DARK)
    # Sunlit meadow highlight strips tucked near the horizon & sanctuary terrace
    for x in range(0, w, step):
        wave = int(math.sin(x * 0.015 + 1.1) * _sz(4, unit))
        draw.rectangle([x, _sy(0.555, h), x + step - 1, _sy(0.615, h) + wave], fill=GRASS_LIGHT)

    # Pixel-textured grass dither flecks for rich organic meadow feel
    for _ in range(180):
        gx = rng.randint(0, w - step)
        gy = rng.randint(_sy(0.56, h), h - step)
        col = GRASS_HIGH if gy < _sy(0.65, h) else (GRASS_LIGHT if rng.random() < 0.45 else GRASS_MID)
        draw.rectangle([gx, gy, gx + step * 2, gy + step // 2], fill=col)

    # Raised sanctuary stone curb beneath shrine & torii (clean low masonry border)
    curb_y = _sy(0.625, h)
    curb_h = _sz(7, unit)
    draw.rectangle([_sx(0.41, w), curb_y, _sx(0.92, w), curb_y + curb_h], fill=STONE_DARK)
    block_w = _sz(12, unit)
    for bx in range(_sx(0.41, w), _sx(0.92, w), block_w):
        draw.rectangle([bx + 1, curb_y + 1, bx + block_w - 2, curb_y + curb_h - 2], fill=STONE_MID)
        draw.line([bx + 1, curb_y + 1, bx + block_w - 2, curb_y + 1], fill=STONE_LIGHT, width=_sz(1, unit))

    # Calm natural curving pond on left/center-bottom
    pond_poly = [
        (0, _sy(0.695, h)), (_sx(0.11, w), _sy(0.67, h)), (_sx(0.28, w), _sy(0.655, h)),
        (_sx(0.43, w), _sy(0.672, h)), (_sx(0.55, w), _sy(0.708, h)), (_sx(0.60, w), _sy(0.768, h)),
        (_sx(0.57, w), _sy(0.842, h)), (_sx(0.47, w), _sy(0.910, h)), (_sx(0.30, w), _sy(0.945, h)),
        (_sx(0.10, w), _sy(0.938, h)), (0, _sy(0.895, h)),
    ]
    # Soft natural mossy bank border (dark stone + deep moss, NO bright neon green line)
    bank_outer = [(px, py - _sz(3, unit)) for px, py in pond_poly[:6]] + [(px + _sz(3, unit), py + _sz(2, unit)) for px, py in pond_poly[6:]]
    draw.polygon(bank_outer, fill=GRASS_DARK)
    draw.polygon(pond_poly, fill=STONE_DARK)

    pond_mask_img = Image.new("L", (w, h), 0)
    ImageDraw.Draw(pond_mask_img).polygon(pond_poly, fill=255)
    pond_mask = np.array(pond_mask_img) > 0

    arr = np.array(img, dtype=np.uint8)
    arr[pond_mask] = WATER_MID
    canvas[:] = arr
    return pond_mask, _sy(0.66, h)


def _apply_quantized_reflection(canvas: np.ndarray, pond_mask: np.ndarray, water_top: int, w: int, h: int, unit: float) -> None:
    ys, _ = np.where(pond_mask)
    if len(ys) == 0:
        return
    arr_copy = canvas.copy()
    for y in range(water_top, h):
        row_mask = pond_mask[y]
        if not np.any(row_mask):
            continue
        dy = y - water_top
        src_y = max(0, water_top - 2 - int(dy * 1.15))
        shift = int(round(math.sin(dy / max(2.0, 2.8 * unit)) * max(1.0, 1.5 * unit)))
        ref_row = np.roll(arr_copy[src_y], shift, axis=0)
        blend = ref_row[row_mask].astype(np.float32) * 0.68 + np.array(WATER_DEEP, dtype=np.float32) * 0.32
        if (dy // max(1, int(round(unit)))) % 4 == 0:
            blend *= 0.85
        dists = np.sum((blend[:, None, :] - _PALETTE_ARR[None, :, :]) ** 2, axis=2)
        canvas[y, row_mask] = _PALETTE_ARR[np.argmin(dists, axis=1)].astype(np.uint8)

    img = Image.fromarray(canvas)
    draw = ImageDraw.Draw(img)
    rng = random.Random(42)
    step = max(1, _sz(1, unit))
    for _ in range(36):
        ry = rng.randint(water_top + _sz(6, unit), _sy(0.92, h))
        rx = rng.randint(_sx(0.03, w), _sx(0.54, w))
        rw = _sz(rng.randint(8, 22), unit)
        if 0 <= ry < h and rx + rw < w and pond_mask[ry, rx] and pond_mask[ry, rx + rw]:
            draw.rectangle([rx, ry, rx + rw, ry + step - 1], fill=WATER_RIPPLE if rng.random() < 0.32 else WATER_LIGHT)

    # Lily pads & floating petals
    for lx, ly, lrx in [(0.09, 0.77, 8), (0.12, 0.79, 6), (0.50, 0.76, 7), (0.53, 0.78, 6), (0.21, 0.89, 7)]:
        ix, iy, r = _sx(lx, w), _sy(ly, h), _sz(lrx, unit)
        ry = max(2, r // 2)
        draw.ellipse([ix - r, iy - ry, ix + r, iy + ry], fill=GRASS_MID, outline=GRASS_DARK)
        draw.line([ix, iy, ix + r, iy - 1], fill=WATER_DEEP, width=step)
        if lx in (0.09, 0.50):
            draw.rectangle([ix - 1, iy - 2, ix + _sz(2, unit), iy], fill=SAKURA_HIGH)
    for _ in range(20):
        px = rng.randint(_sx(0.04, w), _sx(0.54, w))
        py = rng.randint(water_top + _sz(5, unit), _sy(0.92, h))
        if pond_mask[py, px]:
            draw.rectangle([px, py, px + _sz(2, unit), py + step - 1], fill=rng.choice([SAKURA_LIGHT, SAKURA_HIGH]))
    canvas[:] = np.array(img, dtype=np.uint8)


def _draw_stone_pathway(draw: ImageDraw.ImageDraw, w: int, h: int, unit: float) -> None:
    path_pts = [
        (0.45, 0.96), (0.53, 0.91), (0.60, 0.86), (0.66, 0.80),
        (0.69, 0.74), (0.68, 0.69), (0.66, 0.645),
    ]
    for i in range(len(path_pts) - 1):
        p0 = (_sx(path_pts[i][0], w), _sy(path_pts[i][1], h))
        p1 = (_sx(path_pts[i + 1][0], w), _sy(path_pts[i + 1][1], h))
        draw.line([p0, p1], fill=WOOD_DARK, width=_sz(18, unit))
        draw.line([p0, p1], fill=STONE_DARK, width=_sz(13, unit))

    rng = random.Random(77)
    for idx in range(len(path_pts) - 1):
        x0, y0 = path_pts[idx]
        x1, y1 = path_pts[idx + 1]
        for s in (0.1, 0.48, 0.85):
            sx = _sx(x0 + (x1 - x0) * s + rng.uniform(-0.006, 0.006), w)
            sy = _sy(y0 + (y1 - y0) * s, h)
            rx, ry = _sz(rng.uniform(7.5, 10.5), unit), _sz(rng.uniform(2.8, 4.2), unit)
            draw.rectangle([sx - rx, sy - ry, sx + rx, sy + ry], fill=STONE_DARK)
            draw.rectangle([sx - rx + 1, sy - ry + 1, sx + rx - 1, sy + ry - 1], fill=STONE_MID)
            draw.line([sx - rx + 2, sy - ry + 1, sx + rx - 2, sy - ry + 1], fill=STONE_LIGHT, width=_sz(1, unit))

    # Branch of stepping stones leading from torii across to shrine steps
    for xf, yf in [(0.455, 0.625), (0.505, 0.628), (0.555, 0.630), (0.605, 0.632), (0.655, 0.632)]:
        sx, sy = _sx(xf, w), _sy(yf, h)
        rx, ry = _sz(8, unit), _sz(2.8, unit)
        draw.rectangle([sx - rx, sy - ry, sx + rx, sy + ry], fill=STONE_MID, outline=STONE_DARK)
        draw.line([sx - rx + 1, sy - ry + 1, sx + rx - 1, sy - ry + 1], fill=STONE_HIGH, width=_sz(1, unit))


def _draw_torii_gate(draw: ImageDraw.ImageDraw, cx: int, y_base: int, unit: float) -> None:
    span = _sz(25, unit)
    h_gate = _sz(46, unit)
    pil_w = _sz(4.2, unit)

    for side in (-1, 1):
        px = cx + side * int(span * 0.65)
        draw.rectangle([px - pil_w, y_base - _sz(5, unit), px + pil_w, y_base], fill=STONE_DARK)
        draw.line([px - pil_w, y_base - _sz(5, unit), px + pil_w, y_base - _sz(5, unit)], fill=STONE_LIGHT, width=_sz(1, unit))
        draw.rectangle([px - pil_w // 2, y_base - h_gate, px + pil_w // 2, y_base - _sz(5, unit)], fill=VERMILION_MID)
        draw.line([px + pil_w // 2, y_base - h_gate, px + pil_w // 2, y_base - _sz(5, unit)], fill=VERMILION_LIGHT, width=_sz(1, unit))
        draw.line([px - pil_w // 2, y_base - h_gate, px - pil_w // 2, y_base - _sz(5, unit)], fill=VERMILION_DARK, width=_sz(1, unit))

    nuki_y = y_base - int(h_gate * 0.78)
    draw.rectangle([cx - span, nuki_y, cx + span, nuki_y + _sz(4, unit)], fill=VERMILION_MID)
    draw.line([cx - span, nuki_y + _sz(4, unit), cx + span, nuki_y + _sz(4, unit)], fill=VERMILION_DARK, width=_sz(1, unit))
    draw.rectangle([cx - _sz(3, unit), y_base - h_gate + _sz(2, unit), cx + _sz(3, unit), nuki_y + 1], fill=WOOD_DARK, outline=GOLD_DARK)

    top_y = y_base - h_gate
    cap_pts = [
        (cx - span - _sz(8, unit), top_y - _sz(5, unit)), (cx - span, top_y - _sz(2, unit)),
        (cx + span, top_y - _sz(2, unit)), (cx + span + _sz(8, unit), top_y - _sz(5, unit)),
        (cx + span + _sz(6, unit), top_y + _sz(1, unit)), (cx - span - _sz(6, unit), top_y + _sz(1, unit)),
    ]
    draw.polygon(cap_pts, fill=ROOF_DARK)
    draw.rectangle([cx - span - _sz(4, unit), top_y, cx + span + _sz(4, unit), top_y + _sz(4, unit)], fill=VERMILION_MID)
    draw.line([cx - span - _sz(4, unit), top_y, cx + span + _sz(4, unit), top_y], fill=VERMILION_LIGHT, width=_sz(1, unit))


def _draw_shrine_building(draw: ImageDraw.ImageDraw, cx: int, y_ground: int, unit: float) -> None:
    hw = _sz(66, unit)
    found_h = _sz(11, unit)
    wall_h = _sz(38, unit)
    roof_h = _sz(42, unit)

    # Stone foundation masonry
    draw.rectangle([cx - hw - _sz(6, unit), y_ground - found_h, cx + hw + _sz(6, unit), y_ground], fill=STONE_DARK)
    bw = _sz(14, unit)
    for bx in range(cx - hw - _sz(5, unit), cx + hw + _sz(4, unit), bw):
        draw.rectangle([bx + 1, y_ground - found_h + 1, min(cx + hw + _sz(5, unit), bx + bw - 2), y_ground - 2], fill=STONE_MID)
        draw.line([bx + 1, y_ground - found_h + 1, min(cx + hw + _sz(5, unit), bx + bw - 2), y_ground - found_h + 1], fill=STONE_LIGHT, width=_sz(1, unit))

    # Veranda deck
    deck_y = y_ground - found_h
    draw.rectangle([cx - hw - _sz(10, unit), deck_y - _sz(4, unit), cx + hw + _sz(10, unit), deck_y], fill=WOOD_MID)
    draw.line([cx - hw - _sz(10, unit), deck_y - _sz(4, unit), cx + hw + _sz(10, unit), deck_y - _sz(4, unit)], fill=WOOD_LIGHT, width=_sz(1, unit))

    # Plaster walls & tie beams
    wall_top = deck_y - _sz(4, unit) - wall_h
    draw.rectangle([cx - hw + _sz(2, unit), wall_top, cx + hw - _sz(2, unit), deck_y - _sz(4, unit)], fill=PLASTER_SHD)
    draw.rectangle([cx - hw + _sz(10, unit), wall_top + _sz(4, unit), cx + hw - _sz(10, unit), deck_y - _sz(6, unit)], fill=PLASTER_LIT)
    for by in (wall_top + _sz(2, unit), wall_top + _sz(16, unit), deck_y - _sz(8, unit)):
        draw.rectangle([cx - hw, by, cx + hw, by + _sz(3, unit)], fill=WOOD_DARK)

    # Warm glowing shoji lattice entrance doors
    door_hw = _sz(20, unit)
    door_top, door_bot = wall_top + _sz(12, unit), deck_y - _sz(5, unit)
    draw.rectangle([cx - door_hw, door_top, cx + door_hw, door_bot], fill=GOLD_DARK)
    draw.rectangle([cx - door_hw + _sz(3, unit), door_top + _sz(3, unit), cx + door_hw - _sz(3, unit), door_bot - _sz(3, unit)], fill=GOLD_MID)
    for lx in range(cx - door_hw, cx + door_hw + 1, _sz(6, unit)):
        draw.line([lx, door_top, lx, door_bot], fill=WOOD_DARK, width=_sz(1.4, unit))
    for ly in range(door_top, door_bot + 1, _sz(6, unit)):
        draw.line([cx - door_hw, ly, cx + door_hw, ly], fill=WOOD_DARK, width=_sz(1.4, unit))

    # Vermilion front pillars
    for frac in (-0.92, -0.62, -0.34, 0.34, 0.62, 0.92):
        px = cx + int(hw * frac)
        pw = _sz(3.5, unit)
        draw.rectangle([px - pw, wall_top, px + pw, deck_y - _sz(4, unit)], fill=VERMILION_MID)
        draw.line([px - pw, wall_top, px - pw, deck_y - _sz(4, unit)], fill=VERMILION_DARK, width=_sz(1, unit))
        draw.line([px + pw, wall_top, px + pw, deck_y - _sz(4, unit)], fill=VERMILION_LIGHT, width=_sz(1, unit))

    # Shimenawa rope, white shide zigzags & brass suzu bell
    rope_y = wall_top + _sz(9, unit)
    draw.arc([cx - door_hw - _sz(6, unit), rope_y - _sz(4, unit), cx + door_hw + _sz(6, unit), rope_y + _sz(6, unit)], 0, 180, fill=GOLD_DARK, width=_sz(2.5, unit))
    for sx_off in (-12, 0, 12):
        sx = cx + _off(sx_off, unit)
        draw.polygon([(sx - _sz(1.5, unit), rope_y + _sz(4, unit)), (sx + _sz(1.5, unit), rope_y + _sz(4, unit)), (sx - _sz(0.5, unit), rope_y + _sz(10, unit))], fill=PLASTER_LIT)
    draw.ellipse([cx - _sz(3.5, unit), rope_y + _sz(1, unit), cx + _sz(3.5, unit), rope_y + _sz(8, unit)], fill=GOLD_MID, outline=GOLD_DARK)

    # Small 4-step wooden entrance stair & simple handrails
    st_hw = _sz(20, unit)
    for i in range(4):
        sy = deck_y - _sz(3, unit) + i * _sz(4, unit)
        sw = st_hw + i * _sz(1.5, unit)
        draw.rectangle([cx - sw, sy, cx + sw, sy + _sz(3.5, unit)], fill=WOOD_MID if i % 2 == 0 else WOOD_LIGHT)
        draw.line([cx - sw, sy + _sz(3.5, unit), cx + sw, sy + _sz(3.5, unit)], fill=WOOD_DARK, width=_sz(1, unit))
    for side in (-1, 1):
        draw.line(
            [(cx + side * (st_hw + _sz(2, unit)), deck_y - _sz(10, unit)), (cx + side * (st_hw + _sz(7, unit)), y_ground - _sz(2, unit))],
            fill=VERMILION_DARK, width=_sz(2.5, unit),
        )

    # Exposed timber eaves shadow & rafters
    eave_y = wall_top + _sz(2, unit)
    eave_hw = hw + _sz(22, unit)
    draw.rectangle([cx - eave_hw + _sz(6, unit), eave_y - _sz(6, unit), cx + eave_hw - _sz(6, unit), eave_y + _sz(1, unit)], fill=WOOD_DARK)
    for rx in range(cx - eave_hw + _sz(10, unit), cx + eave_hw - _sz(8, unit), _sz(7, unit)):
        draw.line([rx, eave_y - _sz(5, unit), rx, eave_y + _sz(1, unit)], fill=WOOD_MID, width=_sz(1, unit))

    # Curved Irimoya tiled roof
    top_hw = _sz(44, unit)
    top_y = eave_y - roof_h
    pts_l, pts_r = [], []
    for i in range(13):
        t = i / 12.0
        lx = int(cx - top_hw - (eave_hw - top_hw) * t)
        rx = int(cx + top_hw + (eave_hw - top_hw) * t)
        upturn = int(_sz(6, unit) * max(0.0, t - 0.72) / 0.28)
        y = int(top_y + roof_h * (t ** 0.78) - upturn)
        pts_l.append((lx, y))
        pts_r.append((rx, y))
    roof_poly = pts_l[::-1] + [(cx - top_hw, top_y), (cx + top_hw, top_y)] + pts_r + [(cx + eave_hw - _sz(4, unit), eave_y - _sz(2, unit)), (cx - eave_hw + _sz(4, unit), eave_y - _sz(2, unit))]
    draw.polygon(roof_poly, fill=ROOF_DARK)
    for row in range(1, 7):
        t = row / 7.0
        ry = int(top_y + roof_h * (t ** 0.80))
        rhw = int(top_hw + (eave_hw - top_hw) * t) - _sz(2, unit)
        draw.line([cx - rhw, ry, cx + rhw, ry], fill=ROOF_MID if row % 2 else ROOF_LIGHT, width=_sz(1.5, unit))
        for tx in range(cx - rhw + _sz(6, unit), cx + rhw - _sz(4, unit), _sz(9, unit)):
            draw.line([tx, ry - _sz(3, unit), tx, ry + _sz(2, unit)], fill=ROOF_DARK, width=_sz(1, unit))
    draw.line(pts_l[::-1], fill=ROOF_RIM, width=_sz(1.8, unit))
    draw.line(pts_r, fill=ROOF_LIGHT, width=_sz(1.8, unit))

    # Centered ridge beam + all 5 golden katsuogi finials (FIXED signed offset!)
    draw.rectangle([cx - top_hw - _sz(2, unit), top_y - _sz(4, unit), cx + top_hw + _sz(2, unit), top_y + _sz(1, unit)], fill=ROOF_LIGHT, outline=ROOF_DARK)
    draw.line([cx - top_hw - _sz(2, unit), top_y - _sz(4, unit), cx + top_hw + _sz(2, unit), top_y - _sz(4, unit)], fill=GOLD_MID, width=_sz(1.5, unit))
    for kx in (-28, -14, 0, 14, 28):
        ix = cx + _off(kx, unit)
        draw.rectangle([ix - _sz(3, unit), top_y - _sz(7.5, unit), ix + _sz(3, unit), top_y - _sz(3, unit)], fill=GOLD_MID, outline=WOOD_DARK)
        draw.line([ix - _sz(2, unit), top_y - _sz(6.5, unit), ix + _sz(2, unit), top_y - _sz(6.5, unit)], fill=GOLD_CORE, width=_sz(1, unit))
    for side in (-1, 1):
        gx = cx + side * top_hw
        draw.line([(gx - side * _sz(4, unit), top_y), (gx + side * _sz(5, unit), top_y - _sz(12, unit))], fill=GOLD_MID, width=_sz(2.5, unit))
        draw.point((gx + side * _sz(5, unit), top_y - _sz(12, unit)), fill=GOLD_CORE)


def _draw_bark_limb(draw: ImageDraw.ImageDraw, x0: int, y0: int, r0: float, x1: int, y1: int, r1: float, unit: float) -> None:
    """Clean tapered polygon trunk/limb with vertical pixel-art bark shading (no banding rings!)."""
    dx, dy = x1 - x0, y1 - y0
    length = max(1.0, math.hypot(dx, dy))
    nx, ny = -dy / length, dx / length
    a0, a1 = r0 * unit, r1 * unit
    poly = [
        (x0 + nx * a0, y0 + ny * a0),
        (x1 + nx * a1, y1 + ny * a1),
        (x1 - nx * a1, y1 - ny * a1),
        (x0 - nx * a0, y0 - ny * a0),
    ]
    draw.polygon(poly, fill=BARK_DARK)
    # Midtone center strip
    poly_mid = [
        (x0 + nx * a0 * 0.55, y0 + ny * a0 * 0.55),
        (x1 + nx * a1 * 0.55, y1 + ny * a1 * 0.55),
        (x1 - nx * a1 * 0.35, y1 - ny * a1 * 0.35),
        (x0 - nx * a0 * 0.35, y0 - ny * a0 * 0.35),
    ]
    draw.polygon(poly_mid, fill=BARK_MID)
    # Crisp sunset rim edge on sunlit side
    draw.line([(x0 + nx * a0 * 0.72, y0 + ny * a0 * 0.72), (x1 + nx * a1 * 0.72, y1 + ny * a1 * 0.72)], fill=BARK_LIGHT, width=_sz(1.0, unit))


def _draw_scalloped_blossom_cluster(
    draw: ImageDraw.ImageDraw,
    cx: int,
    cy: int,
    clusters: list[tuple[float, float, float, float]],
    unit: float,
    seed: int,
) -> None:
    """Organic scalloped 16-bit pixel-art sakura foliage built from stepped leafy clusters."""
    rng = random.Random(seed)
    step = max(2, int(round(unit * 2.0)))

    # Collect pixel-grid cells occupied by our cluster union
    pts: dict[tuple[int, int], float] = {}
    for ox, oy, rx, ry in clusters:
        lx0, lx1 = int(round((ox - rx) * unit)) // step, int(round((ox + rx) * unit)) // step
        ly0, ly1 = int(round((oy - ry) * unit)) // step, int(round((oy + ry) * unit)) // step
        for gy in range(ly0, ly1 + 1):
            for gx in range(lx0, lx1 + 1):
                dx = (gx * step - ox * unit) / max(1.0, rx * unit)
                dy = (gy * step - oy * unit) / max(1.0, ry * unit)
                d2 = dx * dx + dy * dy
                # Subtle serrated leafy notch along silhouette rim (deterministic hash)
                jit = 0.14 * math.sin(gx * 1.9 + gy * 1.3 + seed) + 0.08 * math.cos(gx * 3.1 - gy * 2.3)
                if d2 <= 0.92 + jit:
                    # Normalized vertical crown shading inside cluster
                    shade = -dy + 0.18 * math.sin(gx * 0.7 + gy * 0.5)
                    prev = pts.get((gx, gy), -9.0)
                    if shade > prev:
                        pts[(gx, gy)] = shade

    # Draw 4-tone deliberate pixel clusters + bottom shadow border
    for (gx, gy), shade in pts.items():
        px, py = cx + gx * step, cy + gy * step
        has_below = (gx, gy + 1) in pts
        has_above = (gx, gy - 1) in pts
        if not has_below or shade < -0.35:
            col = SAKURA_SHD
        elif not has_above or shade > 0.52:
            col = SAKURA_HIGH
        elif shade > 0.05:
            col = SAKURA_LIGHT
        else:
            col = SAKURA_MID
        draw.rectangle([px, py, px + step - 1, py + step - 1], fill=col)

    # Tiny delicate dangling petal accents along lower scalloped edge
    for (gx, gy), _ in pts.items():
        if (gx, gy + 1) not in pts and rng.random() < 0.08:
            px, py = cx + gx * step, cy + (gy + 1) * step
            drop = rng.randint(1, 3)
            for d in range(drop):
                draw.rectangle([px, py + d * step, px + step - 1, py + (d + 1) * step - 1], fill=SAKURA_MID if d == 0 else SAKURA_SHD)


def _draw_sakura_tree(draw: ImageDraw.ImageDraw, cx: int, y_base: int, scale: float, unit: float, flip: bool = False, seed: int = 10) -> None:
    u = unit * scale
    sgn = -1 if flip else 1

    # Flared roots & curved grooved trunk
    _draw_bark_limb(draw, cx - sgn * _sz(5, u), y_base, 8.2, cx - sgn * _sz(1, u), y_base - _sz(26, u), 5.8, u)
    _draw_bark_limb(draw, cx - sgn * _sz(1, u), y_base - _sz(26, u), 5.8, cx + sgn * _sz(6, u), y_base - _sz(54, u), 4.4, u)
    _draw_bark_limb(draw, cx + sgn * _sz(6, u), y_base - _sz(54, u), 4.4, cx + sgn * _sz(20, u), y_base - _sz(76, u), 3.0, u)
    # Branching limbs
    _draw_bark_limb(draw, cx + sgn * _sz(4, u), y_base - _sz(50, u), 3.4, cx - sgn * _sz(22, u), y_base - _sz(68, u), 2.1, u)
    _draw_bark_limb(draw, cx + sgn * _sz(14, u), y_base - _sz(66, u), 2.9, cx + sgn * _sz(44, u), y_base - _sz(78, u), 1.6, u)

    clusters = [
        (-28 * sgn, -72, 22, 13), (-10 * sgn, -86, 26, 15), (16 * sgn, -92, 28, 15),
        (42 * sgn, -80, 23, 13), (6 * sgn, -72, 20, 11), (28 * sgn, -69, 19, 10),
        (-38 * sgn, -63, 15, 9),
    ]
    _draw_scalloped_blossom_cluster(draw, cx, y_base, clusters, u, seed)


def _draw_stone_lantern(canvas: np.ndarray, cx: int, y_base: int, unit: float) -> None:
    """Stone toro lantern with subtle quantized amber glow (placed strictly behind visitors!)."""
    ly = y_base - _sz(15, unit)
    r1, r2 = _sz(12, unit), _sz(7, unit)
    h, w, _ = canvas.shape
    y0, y1 = max(0, ly - r1), min(h, ly + r1 + 1)
    x0, x1 = max(0, cx - r1), min(w, cx + r1 + 1)
    yy, xx = np.ogrid[y0:y1, x0:x1]
    dist = np.sqrt((xx - cx) ** 2 + (yy - ly) ** 2)
    bsub = np.tile(_BAYER_4X4, ((y1 - y0) // 4 + 1, (x1 - x0) // 4 + 1))[: y1 - y0, : x1 - x0]
    region = canvas[y0:y1, x0:x1]
    region[(dist <= r1) & (dist > r2) & (bsub < 0.22)] = GOLD_DARK
    region[(dist <= r2) & (bsub < 0.42)] = GOLD_MID

    img_tmp = Image.fromarray(canvas)
    d = ImageDraw.Draw(img_tmp)
    d.rectangle([cx - _sz(5, unit), y_base - _sz(3, unit), cx + _sz(5, unit), y_base], fill=STONE_DARK)
    d.rectangle([cx - _sz(2.4, unit), y_base - _sz(12, unit), cx + _sz(2.4, unit), y_base - _sz(3, unit)], fill=STONE_MID)
    d.rectangle([cx - _sz(4.5, unit), y_base - _sz(13, unit), cx + _sz(4.5, unit), y_base - _sz(11, unit)], fill=STONE_LIGHT)
    d.rectangle([cx - _sz(3.8, unit), y_base - _sz(19, unit), cx + _sz(3.8, unit), y_base - _sz(13, unit)], fill=GOLD_DARK)
    d.rectangle([cx - _sz(2.4, unit), y_base - _sz(18, unit), cx + _sz(2.4, unit), y_base - _sz(14, unit)], fill=GOLD_MID)
    d.rectangle([cx - _sz(1.4, unit), y_base - _sz(17, unit), cx + _sz(1.4, unit), y_base - _sz(15, unit)], fill=GOLD_CORE)
    d.polygon(
        [(cx - _sz(7.5, unit), y_base - _sz(18.5, unit)), (cx - _sz(3, unit), y_base - _sz(23, unit)),
         (cx + _sz(3, unit), y_base - _sz(23, unit)), (cx + _sz(7.5, unit), y_base - _sz(18.5, unit))],
        fill=STONE_MID, outline=STONE_DARK,
    )
    d.point((cx, y_base - _sz(24, unit)), fill=STONE_HIGH)
    canvas[:] = np.array(img_tmp, dtype=np.uint8)


def _draw_foreground_details(draw: ImageDraw.ImageDraw, w: int, h: int, unit: float) -> None:
    step = max(2, int(round(unit * 1.5)))
    # Natural rock clusters
    for rx, ry, r_sz in [(0.05, 0.94, 13), (0.09, 0.96, 8), (0.83, 0.91, 12), (0.91, 0.95, 14), (0.74, 0.87, 7)]:
        ix, iy, r = _sx(rx, w), _sy(ry, h), _sz(r_sz, unit)
        ry_r = max(2, int(r * 0.55))
        draw.ellipse([ix - r, iy - ry_r, ix + r, iy + ry_r], fill=STONE_DARK)
        draw.ellipse([ix - r + 1, iy - ry_r + 1, ix + r - 2, iy + ry_r - 2], fill=STONE_MID)
        draw.line([ix - r // 2, iy - ry_r + 2, ix + r // 3, iy - ry_r + 2], fill=STONE_LIGHT, width=_sz(1, unit))

    # Grass tufts framing bottom corners subtly
    rng = random.Random(314)
    for _ in range(48):
        gx = rng.choice([rng.randint(0, _sx(0.20, w)), rng.randint(_sx(0.68, w), w - 1)])
        gy = rng.randint(_sy(0.84, h), h - 1)
        bh = _sz(rng.uniform(5, 13), unit)
        tilt = _off(rng.uniform(-4, 4), unit)
        draw.line([(gx, gy), (gx + tilt, gy - bh)], fill=rng.choice([GRASS_MID, GRASS_LIGHT, GRASS_HIGH]), width=max(1, _sz(1.0, unit)))

    # Fallen sakura petals scattered on path and grassy banks
    for _ in range(60):
        px = rng.randint(_sx(0.03, w), _sx(0.97, w))
        py = rng.randint(_sy(0.63, h), h - step)
        if px < _sx(0.55, w) and _sy(0.69, h) < py < _sy(0.91, h):
            continue
        draw.rectangle([px, py, px + step, py + max(0, step - 1)], fill=rng.choice([SAKURA_LIGHT, SAKURA_HIGH, SAKURA_MID]))


def render_sakura_sanctuary(width: int, height: int) -> Image.Image:
    """Render the authentic 16-bit Sakura Shrine natively on a (width x height) pixel grid."""
    unit = width / 480.0
    canvas = np.zeros((height, width, 3), dtype=np.uint8)

    _draw_sky_and_sun(canvas, width, height, unit)
    img = Image.fromarray(canvas, mode="RGB")
    draw = ImageDraw.Draw(img)

    # Organic stepped 16-bit pixel-art clouds
    _draw_pixel_cloud(draw, _sx(0.18, width), _sy(0.21, height), 76, unit, seed=11)
    _draw_pixel_cloud(draw, _sx(0.58, width), _sy(0.17, height), 92, unit, seed=22)
    _draw_pixel_cloud(draw, _sx(0.84, width), _sy(0.25, height), 60, unit, seed=33)

    _draw_mountains(draw, width, height, unit)

    canvas[:] = np.array(img, dtype=np.uint8)
    pond_mask, water_top = _draw_ground_and_pond(canvas, width, height, unit)

    # Reflected midground structures & sakura trees
    img = Image.fromarray(canvas, mode="RGB")
    draw = ImageDraw.Draw(img)
    _draw_sakura_tree(draw, _sx(0.32, width), _sy(0.60, height), 0.72, unit, flip=False, seed=41)
    _draw_sakura_tree(draw, _sx(0.95, width), _sy(0.61, height), 0.76, unit, flip=True, seed=42)
    _draw_shrine_building(draw, _sx(0.69, width), _sy(0.625, height), unit)
    _draw_torii_gate(draw, _sx(0.46, width), _sy(0.628, height), unit)
    canvas[:] = np.array(img, dtype=np.uint8)

    _apply_quantized_reflection(canvas, pond_mask, water_top, width, height, unit)

    # Stepping-stone path & hero framing sakura trees
    img = Image.fromarray(canvas, mode="RGB")
    draw = ImageDraw.Draw(img)
    _draw_stone_pathway(draw, width, height, unit)
    _draw_sakura_tree(draw, _sx(0.10, width), _sy(0.68, height), 1.16, unit, flip=False, seed=51)
    _draw_sakura_tree(draw, _sx(0.90, width), _sy(0.70, height), 1.04, unit, flip=True, seed=52)
    canvas[:] = np.array(img, dtype=np.uint8)

    # Traditional stone lanterns drawn strictly BEHIND visitors so glows never cover sprites
    for lx, ly, lsc in [(0.19, 0.675, 0.92), (0.39, 0.642, 0.88), (0.565, 0.645, 0.90), (0.785, 0.665, 1.02), (0.64, 0.855, 1.10)]:
        _draw_stone_lantern(canvas, _sx(lx, width), _sy(ly, height), unit * lsc)

    img = Image.fromarray(canvas, mode="RGB")
    draw = ImageDraw.Draw(img)
    # 6 hand-pixelled 16-bit RPG visitors doing varied peaceful activities
    _blit_sprite(draw, _SPRITE_PHOTO, _sx(0.24, width), _sy(0.662, height), unit, OUTFIT_TEAL)
    # Small stone seat beneath seated pond viewer
    sx_sit, sy_sit = _sx(0.34, width), _sy(0.666, height)
    draw.rectangle([sx_sit - _sz(7, unit), sy_sit - _sz(3, unit), sx_sit + _sz(7, unit), sy_sit + _sz(1, unit)], fill=STONE_MID, outline=STONE_DARK)
    _blit_sprite(draw, _SPRITE_SIT, sx_sit, sy_sit, unit, OUTFIT_PLUM)
    _blit_sprite(draw, _SPRITE_WALK, _sx(0.495, width), _sy(0.638, height), unit, OUTFIT_NAVY)
    _blit_sprite(draw, _SPRITE_WALK, _sx(0.525, width), _sy(0.640, height), unit, OUTFIT_CREAM, flip_x=True)
    _blit_sprite(draw, _SPRITE_STAND, _sx(0.625, width), _sy(0.642, height), unit, OUTFIT_PLUM)
    _blit_sprite(draw, _SPRITE_STAND, _sx(0.742, width), _sy(0.648, height), unit, OUTFIT_NAVY, flip_x=True)

    _draw_foreground_details(draw, width, height, unit)
    return img

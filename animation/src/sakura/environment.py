"""Dynamic sky, twinkling stars, sun/moon, drifting clouds, hazy city skyline, and pond ripples."""

import math
import random
import numpy as np
from PIL import Image, ImageDraw

from .config import HORIZON_Y, MASTER_HEIGHT, MASTER_WIDTH, SEED
from .lighting import LightingState, build_stars
from .palette import (
    BAYER_4X4,
    CITY_FAR,
    CITY_MID,
    CITY_NEAR,
    CITY_WINDOW,
    LEAF_DARK,
    LEAF_DEEP,
    LEAF_MID,
    NAVY_DEEP,
    dithered_vertical_gradient,
)


def _build_cloud_layer(specs: list[tuple[int, int, int, int]], seed: int) -> np.ndarray:
    """Build an integer-coded cloud mask (H, W): 0=none, 1=shadow, 2=mid, 3=light."""
    rng = random.Random(seed)
    mask = np.zeros((HORIZON_Y, MASTER_WIDTH), dtype=np.uint8)
    for cx, cy, rx, ry in specs:
        for _ in range(18):
            lx = cx + int(rng.gauss(0, rx * 0.42))
            ly = cy + int(rng.gauss(0, ry * 0.32))
            lrx = rng.randint(max(10, rx // 4), max(16, rx // 2))
            lry = rng.randint(3, max(5, ry // 2 + 2))
            y0, y1 = max(2, ly - lry), min(HORIZON_Y - 26, ly + lry)
            for y in range(y0, y1 + 1):
                dy = (y - ly) / max(1, lry)
                span = int(lrx * math.sqrt(max(0.0, 1.0 - dy * dy)))
                row_x0 = lx - span + rng.randint(-2, 2)
                row_x1 = lx + span + rng.randint(-2, 2)
                if row_x1 <= row_x0:
                    continue
                code = 3 if dy > 0.34 else (2 if dy > -0.15 else 1)
                for x in range(row_x0, row_x1 + 1):
                    edge = min(x - row_x0, row_x1 - x)
                    if edge == 0 and (x + y) % 2 == 0:
                        continue
                    mask[y, x % MASTER_WIDTH] = code
    return mask


class EnvironmentCache:
    """Pre-built static masks for fast per-frame sky, clouds, city, treeline & water rendering."""

    def __init__(self) -> None:
        rng = random.Random(SEED)
        self.stars = build_stars()

        # Two parallax cloud layers
        self.clouds_far = _build_cloud_layer(
            [(180, 44, 88, 10), (420, 40, 96, 11), (610, 48, 86, 10), (760, 56, 80, 10)],
            SEED + 11,
        )
        self.clouds_near = _build_cloud_layer(
            [(290, 74, 84, 10), (480, 82, 128, 12), (610, 98, 112, 11), (745, 76, 94, 11)],
            SEED + 12,
        )

        # City skyline RGB + opacity mask + window coordinates
        city_img = Image.new("RGBA", (MASTER_WIDTH, HORIZON_Y), (0, 0, 0, 0))
        cdraw = ImageDraw.Draw(city_img)
        self.city_windows: list[tuple[int, int, tuple[int, int, int], float]] = []

        layers = [
            (CITY_FAR, 16, 48, 128, 72, 22),
            (CITY_MID, 14, 72, 110, 52, 20),
            (CITY_NEAR, 12, 92, 90, 36, 18),
        ]
        for col, min_w, min_top, max_top_span, _, step_x in layers:
            x = 128
            while x < 720:
                bw = rng.randint(min_w, min_w + 14)
                top_y = rng.randint(min_top, min_top + max_top_span)
                if x + bw > 725:
                    break
                cdraw.rectangle([x, top_y, x + bw, HORIZON_Y], fill=(*col, 255))
                if rng.random() < 0.45 and bw >= 14:
                    sw = bw // 2
                    sx = x + (bw - sw) // 2
                    cdraw.rectangle([sx, top_y - 5, sx + sw, top_y], fill=(*col, 255))
                    if rng.random() < 0.5:
                        ax = sx + sw // 2
                        cdraw.line([ax, top_y - 12, ax, top_y - 5], fill=(*col, 255))
                rim_col = (min(255, col[0] + 10), min(255, col[1] + 10), min(255, col[2] + 10), 255)
                cdraw.line([x, top_y, x, HORIZON_Y], fill=rim_col)
                for wy in range(top_y + 6, HORIZON_Y - 26, 6):
                    for wx in range(x + 3, x + bw - 3, 4):
                        if rng.random() < 0.16:
                            wcol = CITY_WINDOW if rng.random() < 0.72 else (218, 224, 250)
                            self.city_windows.append((wx, wy, wcol, rng.uniform(0.0, math.tau)))
                x += bw + rng.randint(1, max(2, step_x - bw // 2))

        carr = np.array(city_img, dtype=np.uint8)
        self.city_rgb = carr[..., :3].astype(np.float32)
        self.city_mask = carr[..., 3] > 0

        # Precompute Bayer mist pattern for lower skyline
        self.mist_top = 146
        bayer_tiled = np.tile(BAYER_4X4, (HORIZON_Y // 4 + 1, MASTER_WIDTH // 4 + 1))[:HORIZON_Y, :MASTER_WIDTH]
        t_rows = np.clip((np.arange(HORIZON_Y) - self.mist_top) / max(1, HORIZON_Y - self.mist_top), 0.0, 1.0)
        self.mist_mask = (0.52 * (t_rows[:, None] ** 1.35)) > bayer_tiled
        self.mist_mask[:, :110] = False
        self.mist_mask[:, 740:] = False

        # Park treeline mask (RGBA)
        tree_img = Image.new("RGBA", (MASTER_WIDTH, HORIZON_Y), (0, 0, 0, 0))
        tdraw = ImageDraw.Draw(tree_img)
        for x in range(0, MASTER_WIDTH, 10):
            if 342 <= x <= 488:
                continue
            cy = rng.randint(182, 198)
            rx = rng.randint(12, 24)
            ry = rng.randint(9, 16)
            tdraw.ellipse([x - rx, cy - ry, x + rx, cy + ry], fill=(*LEAF_DEEP, 255))
            tdraw.ellipse([x - rx + 3, cy - ry + 2, x + rx - 4, cy + ry - 3], fill=(*LEAF_DARK, 255))
            if rng.random() < 0.6:
                tdraw.ellipse([x - rx // 2, cy - ry + 1, x + rx // 2, cy], fill=(*LEAF_MID, 255))
        tarr = np.array(tree_img, dtype=np.uint8)
        self.treeline_rgb = tarr[..., :3].astype(np.float32)
        self.treeline_mask = tarr[..., 3] > 0

        # Precompute gentle water streak seeds
        srng = random.Random(SEED + 99)
        self.streaks = [
            (
                srng.randint(HORIZON_Y + 8, MASTER_HEIGHT - 6),
                srng.uniform(235.0, 600.0),
                srng.randint(5, 22),
                srng.uniform(2.0, 6.5),
                srng.uniform(0.0, math.tau),
            )
            for _ in range(95)
        ]


def _draw_celestial_disc(
    arr: np.ndarray,
    cx: int,
    cy: int,
    radius: int,
    halo_radius: int,
    core_col: tuple[int, int, int],
    halo_col: tuple[int, int, int],
    alpha: float,
) -> None:
    """Draw a banded retro pixel-art sun/moon disc with soft concentric halo (Reference A style)."""
    if alpha <= 0.02:
        return
    y0, y1 = max(0, cy - halo_radius), min(HORIZON_Y, cy + halo_radius + 1)
    x0, x1 = max(0, cx - halo_radius), min(MASTER_WIDTH, cx + halo_radius + 1)
    if y1 <= y0 or x1 <= x0:
        return
    yy, xx = np.ogrid[y0:y1, x0:x1]
    dist = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
    falloff = np.clip(1.0 - dist / max(1.0, halo_radius), 0.0, 1.0) ** 1.9
    bayer = np.tile(BAYER_4X4, ((y1 - y0) // 4 + 1, (x1 - x0) // 4 + 1))[: y1 - y0, : x1 - x0]
    halo_mask = (falloff * alpha * 0.65) > bayer
    region = arr[y0:y1, x0:x1].astype(np.float32)
    halo_arr = np.array(halo_col, dtype=np.float32)
    region[halo_mask] = region[halo_mask] * 0.45 + halo_arr * 0.55

    core_mask = dist <= radius
    core_arr = np.array(core_col, dtype=np.float32)
    region[core_mask] = region[core_mask] * (1.0 - alpha) + core_arr * alpha
    arr[y0:y1, x0:x1] = np.clip(region, 0, 255).astype(np.uint8)


def _composite_cloud_layer(arr: np.ndarray, mask: np.ndarray, shift_px: int, lighting: LightingState) -> None:
    shifted = np.roll(mask, shift_px, axis=1)
    arr[shifted == 1] = lighting.cloud_shadow
    arr[shifted == 2] = lighting.cloud_mid
    arr[shifted == 3] = lighting.cloud_light


def render_sky_and_backdrop(
    cache: EnvironmentCache,
    lighting: LightingState,
    t: float,
    loop_period: float | None = None,
) -> Image.Image:
    """Render the complete upper sky, sun/moon, stars, drifting clouds, city & treeline."""
    canvas = np.zeros((MASTER_HEIGHT, MASTER_WIDTH, 3), dtype=np.uint8)
    sky = dithered_vertical_gradient(MASTER_WIDTH, HORIZON_Y, lighting.sky_stops)

    # Twinkling stars (visible during Blue Hour -> Night)
    if lighting.star_alpha > 0.02:
        for sx, sy, phase, speed, size in cache.stars:
            twinkle = 0.55 + 0.45 * math.sin(t * speed + phase)
            a = lighting.star_alpha * twinkle
            if a < 0.12:
                continue
            scol = (
                min(255, int(sky[sy, sx, 0] + (255 - sky[sy, sx, 0]) * a)),
                min(255, int(sky[sy, sx, 1] + (248 - sky[sy, sx, 1]) * a)),
                min(255, int(sky[sy, sx, 2] + (238 - sky[sy, sx, 2]) * a)),
            )
            sky[sy, sx] = scol
            if size == 2 and sx + 1 < MASTER_WIDTH and sy + 1 < HORIZON_Y:
                dim = (scol[0] * 3 // 4, scol[1] * 3 // 4, scol[2] * 3 // 4)
                sky[sy, sx + 1] = dim
                sky[sy + 1, sx] = dim

    # Setting sun (Golden Sunset -> Pink Twilight) and rising moon (Blue Hour -> Night)
    _draw_celestial_disc(
        sky, lighting.sun_pos[0], lighting.sun_pos[1], 14, 46, (255, 240, 184), (252, 168, 96), lighting.sun_alpha
    )
    _draw_celestial_disc(
        sky, lighting.moon_pos[0], lighting.moon_pos[1], 11, 38, (238, 242, 255), (144, 162, 224), lighting.moon_alpha
    )

    # Drifting clouds (periodic integer shift when loop_period is set)
    if loop_period:
        far_shift = int(round((t / loop_period) * 60.0))
        near_shift = int(round((t / loop_period) * 120.0))
    else:
        far_shift = int(t * 2.2)
        near_shift = int(t * 4.4)
    _composite_cloud_layer(sky, cache.clouds_far, far_shift, lighting)
    _composite_cloud_layer(sky, cache.clouds_near, near_shift, lighting)

    # Tinted city skyline
    ctint = np.array(lighting.city_tint, dtype=np.float32)
    tinted_city = np.clip(cache.city_rgb * ctint, 0, 255).astype(np.uint8)
    sky[cache.city_mask] = tinted_city[cache.city_mask]

    # City windows (subtle twinkle, brighter at night)
    if lighting.window_glow > 0.05:
        for wx, wy, wcol, phase in cache.city_windows:
            flicker = 0.78 + 0.22 * math.sin(t * 1.4 + phase)
            a = min(1.0, lighting.window_glow * flicker)
            base = sky[wy, wx].astype(np.float32)
            wc = np.array(wcol, dtype=np.float32)
            sky[wy, wx] = np.clip(base * (1.0 - a) + wc * a, 0, 255).astype(np.uint8)

    # Dithered mist haze over lower city skyline
    mist_arr = np.array(lighting.mist_color, dtype=np.float32)
    mm = cache.mist_mask
    sky[mm] = np.clip(sky[mm].astype(np.float32) * 0.45 + mist_arr * 0.55, 0, 255).astype(np.uint8)

    # Park treeline
    ftint = np.array(lighting.foliage_tint, dtype=np.float32)
    tinted_tree = np.clip(cache.treeline_rgb * ftint, 0, 255).astype(np.uint8)
    sky[cache.treeline_mask] = tinted_tree[cache.treeline_mask]

    canvas[:HORIZON_Y] = sky
    canvas[HORIZON_Y:] = NAVY_DEEP
    return Image.fromarray(canvas, mode="RGB")


def apply_animated_water_reflection(
    img: Image.Image,
    cache: EnvironmentCache,
    lighting: LightingState,
    t: float,
    loop_period: float | None = None,
) -> Image.Image:
    """Reflect the upper scene into the central pond with animated wave ripples & lighting tint."""
    arr = np.array(img, dtype=np.uint8)
    water_h = MASTER_HEIGHT - HORIZON_Y
    pond_x0, pond_x1 = 190, 670
    tint = np.array(lighting.water_tint, dtype=np.float32)
    phase = (math.tau * t / loop_period) if loop_period else (t * 2.1)

    for dy in range(water_h):
        wy = HORIZON_Y + dy
        src_y = max(0, HORIZON_Y - 1 - int(dy * 1.12))
        amp = 1.0 + (dy / water_h) * 3.1
        shift = int(round(math.sin(dy * 0.34 - phase) * amp + math.sin(dy * 0.14 + phase * 0.5) * 1.2))
        row = np.roll(arr[src_y], shift, axis=0)
        reflected = (row[pond_x0:pond_x1].astype(np.float32) * 0.72 + tint * 0.28).astype(np.uint8)
        if dy % 5 == 0:
            reflected = (reflected.astype(np.float32) * 0.87).astype(np.uint8)
        arr[wy, pond_x0:pond_x1] = reflected

    # Animated horizontal water highlight streaks
    for ry, rx0, rw, speed, ph in cache.streaks:
        rx = int(225 + (rx0 - 225.0 + t * speed * 1.2) % 385.0)
        shimmer = 0.5 + 0.5 * math.sin(phase * 1.5 + ph)
        if shimmer < 0.25:
            continue
        x_end = min(pond_x1, rx + rw)
        seg = arr[ry, rx:x_end].astype(np.int16) + int(10 + shimmer * 16)
        arr[ry, rx:x_end] = np.clip(seg, 0, 255).astype(np.uint8)

    out = Image.fromarray(arr, mode="RGB")
    draw = ImageDraw.Draw(out)
    # Dark shoreline banks framing the pond (tinted lightly by foliage/lighting)
    bank_col = (
        int(max(6, min(255, NAVY_DEEP[0] * lighting.arch_tint[0]))),
        int(max(8, min(255, NAVY_DEEP[1] * lighting.arch_tint[1]))),
        int(max(18, min(255, NAVY_DEEP[2] * lighting.arch_tint[2]))),
    )
    draw.polygon([(0, HORIZON_Y - 4), (242, HORIZON_Y + 4), (218, MASTER_HEIGHT), (0, MASTER_HEIGHT)], fill=bank_col)
    draw.polygon([(635, HORIZON_Y + 2), (MASTER_WIDTH, HORIZON_Y - 6), (MASTER_WIDTH, MASTER_HEIGHT), (668, MASTER_HEIGHT)], fill=bank_col)
    return out


def render_environment() -> Image.Image:
    """Compatibility helper rendering Stage 2 (Pink Twilight) static backdrop."""
    from .lighting import evaluate_lighting

    return render_sky_and_backdrop(EnvironmentCache(), evaluate_lighting(0.25), 0.0)


def apply_water_reflection(img: Image.Image) -> Image.Image:
    """Compatibility helper applying static water reflection."""
    from .lighting import evaluate_lighting

    return apply_animated_water_reflection(img, EnvironmentCache(), evaluate_lighting(0.25), 0.0)

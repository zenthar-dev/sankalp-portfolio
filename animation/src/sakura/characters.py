"""Animated pixel-art foreground kimono visitor and subtle background visitors."""

import math
from PIL import ImageDraw

from .lighting import LightingState
from .palette import LANTERN_RED, NAVY_DEEP, NAVY_MID, RGB, SAKURA_BRIGHT, SAKURA_LIGHT


def _tint(col: RGB, tint: tuple[float, float, float]) -> RGB:
    return (
        int(max(0, min(255, col[0] * tint[0]))),
        int(max(0, min(255, col[1] * tint[1]))),
        int(max(0, min(255, col[2] * tint[2]))),
    )


def _draw_foreground_kimono_visitor(
    draw: ImageDraw.ImageDraw,
    x: int,
    y_feet: int,
    t: float,
    wind_sway: float,
    lighting: LightingState,
) -> None:
    """Kimono visitor gently breathing with subtle sleeve/hair sway in evening breeze."""
    breath = int(round(math.sin(t * 1.45) * 0.6))
    sway = int(round(wind_sway * 0.8))
    tint = lighting.arch_tint

    # Feet / zori sandals
    draw.rectangle([x - 4, y_feet - 2, x - 1, y_feet], fill=NAVY_DEEP)
    draw.rectangle([x + 1, y_feet - 2, x + 4, y_feet], fill=NAVY_DEEP)

    # Long purple/indigo kimono robe (~48 px total height)
    robe_col = _tint((62, 54, 114), tint)
    fold_col = _tint((42, 36, 86), tint)
    draw.polygon(
        [(x - 8, y_feet - 2), (x + 8, y_feet - 2), (x + 6 + sway, y_feet - 24), (x - 6 + sway, y_feet - 24)],
        fill=robe_col,
    )
    draw.line([x, y_feet - 23, x, y_feet - 3], fill=fold_col)
    for fx, fy in [(x - 4, y_feet - 8), (x + 3, y_feet - 12), (x - 3, y_feet - 16), (x + 4, y_feet - 6)]:
        draw.point((fx, fy), fill=_tint(SAKURA_LIGHT, lighting.sakura_tint))

    # Sleeves & torso with gentle breathing bob
    draw.rectangle([x - 10 + sway, y_feet - 34 + breath, x + 10 + sway, y_feet - 22], fill=_tint((72, 64, 128), tint))
    draw.rectangle([x - 6, y_feet - 36 + breath, x + 6, y_feet - 24], fill=_tint((82, 74, 142), tint))

    # Lavender/white obi sash bow on back
    draw.rectangle([x - 5, y_feet - 29 + breath, x + 5, y_feet - 23], fill=_tint((158, 152, 208), tint))
    draw.rectangle([x - 3, y_feet - 28 + breath, x + 3, y_feet - 25], fill=_tint((214, 210, 240), tint))

    # Neckline & dark hair bun with red/gold kanzashi hairpin
    draw.rectangle([x - 2, y_feet - 39 + breath, x + 2, y_feet - 36 + breath], fill=_tint((224, 198, 192), tint))
    draw.rectangle([x - 4, y_feet - 46 + breath, x + 4, y_feet - 37 + breath], fill=(18, 16, 36))
    draw.rectangle([x - 3, y_feet - 49 + breath, x + 3, y_feet - 45 + breath], fill=(18, 16, 36))
    draw.rectangle([x - 2, y_feet - 49 + breath, x + 2, y_feet - 47 + breath], fill=LANTERN_RED)
    draw.point((x + 3, y_feet - 46 + breath), fill=_tint(SAKURA_BRIGHT, lighting.sakura_tint))


def _draw_small_visitor(
    draw: ImageDraw.ImageDraw,
    x: int,
    y_feet: int,
    coat_col: RGB,
    phase: float,
    t: float,
    tint: tuple[float, float, float],
) -> None:
    bob = int(round(math.sin(t * 1.8 + phase) * 0.5))
    draw.line([x - 1, y_feet - 3, x - 1, y_feet], fill=NAVY_DEEP)
    draw.line([x + 1, y_feet - 3, x + 1, y_feet], fill=NAVY_DEEP)
    draw.rectangle([x - 2, y_feet - 8 + bob, x + 2, y_feet - 3], fill=_tint(coat_col, tint))
    draw.rectangle([x - 1, y_feet - 10 + bob, x + 1, y_feet - 8 + bob], fill=_tint((224, 196, 186), tint))
    draw.line([x - 1, y_feet - 11 + bob, x + 1, y_feet - 11 + bob], fill=NAVY_DEEP)


def draw_visitors(
    draw: ImageDraw.ImageDraw,
    t: float,
    wind_sway: float,
    lighting: LightingState,
) -> None:
    """Draw foreground kimono visitor and subtle animated background visitors."""
    _draw_foreground_kimono_visitor(draw, 250, 314, t, wind_sway, lighting)
    # Two small visitors conversing on the arched garden bridge
    _draw_small_visitor(draw, 408, 189, (118, 48, 58), 0.2, t, lighting.arch_tint)
    _draw_small_visitor(draw, 424, 189, (186, 180, 172), 2.1, t, lighting.arch_tint)
    # Visitor pausing/stepping along the stone staircase
    step_phase = math.sin(t * 0.35)
    sx = int(584 - step_phase * 8)
    sy = int(258 + step_phase * 10)
    _draw_small_visitor(draw, sx, sy, NAVY_MID, 1.4, t, lighting.arch_tint)

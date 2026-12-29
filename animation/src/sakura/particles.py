"""Multi-depth sakura petal particle system + floating pond petals."""

from dataclasses import dataclass
import math
import random
from PIL import ImageDraw

from .config import (
    HORIZON_Y,
    MASTER_HEIGHT,
    MASTER_WIDTH,
    PETALS_FAR,
    PETALS_MID,
    PETALS_NEAR,
    PETALS_WATER,
    SEED,
)
from .palette import LANTERN_GOLD, LANTERN_ORANGE, RGB, SAKURA_BRIGHT, SAKURA_LIGHT, SAKURA_MID

# Lantern positions used to warm-tint petals drifting through lantern light
_LANTERN_LIGHTS = [
    (168, 172, 46),
    (152, 232, 48),
    (222, 208, 34),
    (502, 204, 30),
    (534, 208, 30),
    (716, 186, 46),
]


@dataclass(frozen=True)
class Petal:
    x0: float
    y0: float
    speed_x: float
    speed_y: float
    sway_amp: float
    sway_freq: float
    phase: float
    size: int
    depth: int        # 0=far, 1=mid, 2=near
    color: RGB


@dataclass(frozen=True)
class WaterPetal:
    x0: float
    y: int
    drift_x: float
    phase: float
    size: int
    color: RGB


class SakuraParticleSystem:
    """Deterministic, seeded multi-layer sakura petal & floating water petal system."""

    def __init__(self, seed: int = SEED + 707) -> None:
        rng = random.Random(seed)
        self.air_petals: list[Petal] = []
        self.water_petals: list[WaterPetal] = []

        # Depth configs: (count, speed_x_range, speed_y_range, size_choices, palette)
        layers = [
            (0, PETALS_FAR, (10, 18), (6, 12), [1], [(226, 154, 184), SAKURA_MID, (206, 134, 168)]),
            (1, PETALS_MID, (18, 30), (11, 20), [1, 2], [SAKURA_LIGHT, SAKURA_BRIGHT, (242, 166, 186)]),
            (2, PETALS_NEAR, (30, 46), (17, 29), [2, 3], [SAKURA_BRIGHT, (255, 224, 234), SAKURA_LIGHT]),
        ]
        for depth, count, sx_r, sy_r, sizes, colors in layers:
            for _ in range(count):
                self.air_petals.append(
                    Petal(
                        x0=rng.uniform(0.0, MASTER_WIDTH),
                        y0=rng.uniform(0.0, MASTER_HEIGHT),
                        speed_x=rng.uniform(*sx_r),
                        speed_y=rng.uniform(*sy_r),
                        sway_amp=rng.uniform(5.0, 14.0),
                        sway_freq=rng.uniform(0.8, 2.2),
                        phase=rng.uniform(0.0, math.tau),
                        size=rng.choice(sizes),
                        depth=depth,
                        color=rng.choice(colors),
                    )
                )

        for _ in range(PETALS_WATER):
            self.water_petals.append(
                WaterPetal(
                    x0=rng.uniform(225.0, 625.0),
                    y=rng.randint(HORIZON_Y + 14, MASTER_HEIGHT - 8),
                    drift_x=rng.uniform(1.8, 5.2),
                    phase=rng.uniform(0.0, math.tau),
                    size=rng.choice([1, 2]),
                    color=rng.choice([SAKURA_LIGHT, SAKURA_BRIGHT, (226, 168, 192)]),
                )
            )

    def _tint_for_lantern(self, x: float, y: float, base: RGB, lantern_glow: float, sakura_tint: tuple[float, float, float]) -> RGB:
        if lantern_glow > 0.15:
            for lx, ly, rad in _LANTERN_LIGHTS:
                dx, dy = x - lx, y - ly
                if dx * dx + dy * dy < rad * rad:
                    return LANTERN_GOLD if lantern_glow > 0.55 else LANTERN_ORANGE
        return (
            int(max(0, min(255, base[0] * sakura_tint[0]))),
            int(max(0, min(255, base[1] * sakura_tint[1]))),
            int(max(0, min(255, base[2] * sakura_tint[2]))),
        )

    def draw_water_petals(
        self,
        draw: ImageDraw.ImageDraw,
        t: float,
        sakura_tint: tuple[float, float, float],
    ) -> None:
        """Draw sakura petals gently floating and bobbing along the pond surface."""
        pond_span = 395.0
        for wp in self.water_petals:
            x = 228.0 + (wp.x0 - 228.0 + t * wp.drift_x) % pond_span
            y = wp.y + int(round(math.sin(t * 1.4 + wp.phase) * 1.0))
            col = (
                int(max(0, min(255, wp.color[0] * sakura_tint[0] * 0.92))),
                int(max(0, min(255, wp.color[1] * sakura_tint[1] * 0.92))),
                int(max(0, min(255, wp.color[2] * sakura_tint[2] * 0.95))),
            )
            ix, iy = int(x), int(y)
            draw.rectangle([ix, iy, ix + wp.size - 1, iy], fill=col)

    def draw_air_layer(
        self,
        draw: ImageDraw.ImageDraw,
        t: float,
        wind_vx: float,
        depths: tuple[int, ...],
        lantern_glow: float,
        sakura_tint: tuple[float, float, float],
    ) -> None:
        """Draw airborne falling petals for the requested depth layers with tumble wobble."""
        wind_factor = wind_vx / 20.0
        for p in self.air_petals:
            if p.depth not in depths:
                continue
            sway_x = math.sin(t * p.sway_freq + p.phase) * p.sway_amp
            bob_y = math.cos(t * (p.sway_freq * 0.85) + p.phase) * 2.5
            x = (p.x0 + t * p.speed_x * wind_factor + sway_x) % (MASTER_WIDTH + 20) - 10
            y = (p.y0 + t * p.speed_y + bob_y) % (MASTER_HEIGHT + 12) - 6
            col = self._tint_for_lantern(x, y, p.color, lantern_glow, sakura_tint)
            ix, iy = int(x), int(y)
            # Gentle tumbling aspect flip mimicking rotating pixel petals
            flip = math.sin(t * 3.2 + p.phase) > 0.0
            if p.size == 1:
                draw.point((ix, iy), fill=col)
            elif p.size == 2:
                if flip:
                    draw.rectangle([ix, iy, ix + 1, iy], fill=col)
                else:
                    draw.rectangle([ix, iy, ix, iy + 1], fill=col)
            else:
                if flip:
                    draw.rectangle([ix, iy, ix + 2, iy + 1], fill=col)
                else:
                    draw.rectangle([ix, iy, ix + 1, iy + 2], fill=col)

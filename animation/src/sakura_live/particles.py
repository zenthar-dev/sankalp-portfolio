"""Live sakura petal particle system with crisp rotating pixel sprites, clusters & pond ripples."""

from dataclasses import dataclass
import math
import random
import numpy as np

from .assets import SceneAssets
from .config import INTERNAL_H, INTERNAL_W, MAX_PETALS_AIR, MAX_PETALS_WATER, MAX_RIPPLES, SEED
from .lighting import LightingState
from .wind import WindState

_LANTERN_TINTS = [
    (0.088, 0.48, 48.0),
    (0.160, 0.52, 34.0),
    (0.718, 0.56, 34.0),
    (0.952, 0.56, 46.0),
]

# Crisp pixel-art petal shapes (dx, dy) across 4 gentle rotation frames
_SHAPES_MID = [
    [(0, 0), (1, 0), (0, 1)],
    [(0, 0), (1, 0), (1, 1)],
    [(0, 1), (1, 0), (1, 1)],
    [(0, 0), (0, 1), (1, 1)],
]
_SHAPES_NEAR = [
    [(0, 0), (1, 0), (2, 0), (1, 1), (2, 1)],
    [(0, 0), (1, 0), (0, 1), (1, 1), (2, 1)],
    [(1, 0), (1, 1), (0, 1), (0, 2), (1, 2)],
    [(0, 0), (1, 0), (0, 1), (1, 1), (0, 2)],
]


@dataclass
class _AirPetal:
    x0: float
    y0: float
    x: float
    y: float
    nx: int
    ny: int
    vx_mul: float
    sway_amp: float
    k_sway: int
    k_bob: int
    k_rot: int
    phase: float
    depth: int
    color: tuple[float, float, float]


@dataclass
class _WaterPetal:
    x0: float
    y: float
    x_min: float
    x_max: float
    x: float
    k_drift: int
    k_bob: int
    phase: float
    size: int
    color: tuple[float, float, float]


@dataclass(frozen=True)
class _RippleSeed:
    x: float
    y: float
    k_freq: int
    phase: float


class PetalSystem:
    """Stateless periodic sakura petal system: every position is f(seed, t) closing over 45.0 s."""

    def __init__(self, assets: SceneAssets) -> None:
        self.assets = assets
        self.rng = random.Random(SEED + 303)
        self.air: list[_AirPetal] = []
        self.water: list[_WaterPetal] = []
        self.ripples: list[tuple[float, float, float]] = []
        self._ripple_seeds: list[_RippleSeed] = []

        self._palette = [
            (255, 214, 226),
            (248, 168, 198),
            (236, 134, 178),
            (255, 232, 240),
        ]
        for _ in range(MAX_PETALS_AIR):
            self.air.append(self._make_air_seed())

        # Precompute contiguous water spans per row for seamless edge-to-edge drift
        wys, wxs = np.where(self.assets.water_mask)
        row_spans: list[tuple[int, int, int]] = []
        if len(wys) > 0:
            for ry in range(self.assets.water_y_min + 6, self.assets.water_y_max - 2):
                xs = np.where(self.assets.water_mask[ry])[0]
                if len(xs) >= 24:
                    row_spans.append((ry, int(xs[0]), int(xs[-1])))
        for _ in range(MAX_PETALS_WATER // 2):
            self.water.append(self._make_water_seed(row_spans))
        for _ in range(10):
            if len(wys) > 0:
                idx = self.rng.randrange(len(wys))
                rx, ry = float(wxs[idx]), float(wys[idx])
            else:
                rx, ry = INTERNAL_W * 0.5, INTERNAL_H * 0.82
            self._ripple_seeds.append(_RippleSeed(
                x=rx,
                y=ry,
                k_freq=self.rng.randint(5, 9),
                phase=self.rng.random(),
            ))

        self.evaluate_at_time(0.0)

    def _make_air_seed(self) -> _AirPetal:
        x0 = self.rng.uniform(0.0, float(INTERNAL_W))
        y0 = self.rng.uniform(0.0, float(INTERNAL_H))
        depth = self.rng.choices([0, 1, 2], weights=[0.26, 0.46, 0.28])[0]
        if depth == 0:
            nx, ny, vx_m = 1, 1, self.rng.uniform(0.45, 0.72)
        elif depth == 1:
            nx, ny, vx_m = 1, 2, self.rng.uniform(0.75, 1.08)
        else:
            nx, ny, vx_m = 2, 3, self.rng.uniform(1.00, 1.35)

        return _AirPetal(
            x0=x0,
            y0=y0,
            x=x0,
            y=y0,
            nx=nx,
            ny=ny,
            vx_mul=vx_m,
            sway_amp=self.rng.uniform(8.0, 18.0),
            k_sway=self.rng.randint(3, 6),
            k_bob=self.rng.randint(2, 4),
            k_rot=self.rng.randint(6, 12),
            phase=self.rng.uniform(0.0, math.tau),
            depth=depth,
            color=self.rng.choice(self._palette),
        )

    def _make_water_seed(self, row_spans: list[tuple[int, int, int]]) -> _WaterPetal:
        if row_spans:
            ry, xmin, xmax = self.rng.choice(row_spans)
            y = float(ry)
            x_min, x_max = float(xmin + 2), float(xmax - 4)
        else:
            y = INTERNAL_H * 0.82
            x_min, x_max = INTERNAL_W * 0.25, INTERNAL_W * 0.75
        span = max(1.0, x_max - x_min)
        x0 = self.rng.uniform(0.0, span)
        return _WaterPetal(
            x0=x0,
            y=y,
            x_min=x_min,
            x_max=x_max,
            x=x_min + x0,
            k_drift=self.rng.choice([1, 2]),
            k_bob=self.rng.randint(4, 7),
            phase=self.rng.uniform(0.0, math.tau),
            size=self.rng.choice([2, 3]),
            color=self.rng.choice(self._palette),
        )

    def evaluate_at_time(self, t: float, period_s: float = 45.0, density: float = 1.0) -> None:
        """Pure stateless evaluation of every petal and ripple at global time t."""
        u = (t % period_s) / period_s
        w_p = math.tau * u
        wind_dx = (
            14.0 * math.sin(w_p * 2.0)
            + 7.0 * math.sin(w_p * 5.0 + 1.4)
        )
        for p in self.air:
            sway_x = p.sway_amp * math.sin(w_p * p.k_sway + p.phase)
            bob_y = 2.8 * math.cos(w_p * p.k_bob + p.phase)
            p.x = (p.x0 + p.nx * INTERNAL_W * u + wind_dx * p.vx_mul + sway_x) % INTERNAL_W
            p.y = (p.y0 + p.ny * INTERNAL_H * u + bob_y) % INTERNAL_H

        for wp in self.water:
            span = max(1.0, wp.x_max - wp.x_min)
            wp.x = wp.x_min + ((wp.x0 + u * wp.k_drift * span) % span)

        self.ripples = [
            (rs.x, rs.y, (rs.k_freq * u + rs.phase) % 1.0)
            for rs in self._ripple_seeds
        ]

    def update(self, dt: float, wind: WindState, density: float, sim_time: float) -> None:
        self.evaluate_at_time(sim_time, density=density)

    def _color_u8(self, x: float, y: float, base: tuple[float, float, float], lighting: LightingState) -> tuple[int, int, int]:
        if lighting.lantern_intensity > 0.25:
            for lxn, lyn, rad in _LANTERN_TINTS:
                dx = x - lxn * INTERNAL_W
                dy = y - lyn * INTERNAL_H
                if dx * dx + dy * dy < rad * rad:
                    return (255, 210, 118)
        t = lighting.foliage_tint
        return (
            int(max(0, min(255, base[0] * t[0]))),
            int(max(0, min(255, base[1] * t[1]))),
            int(max(0, min(255, base[2] * t[2]))),
        )

    def render_water_petals_u8(self, frame_u8: np.ndarray, lighting: LightingState) -> None:
        for wp in self.water:
            ix, iy = int(round(wp.x)), int(round(wp.y))
            if 0 <= ix < INTERNAL_W - wp.size and 0 <= iy < INTERNAL_H:
                r, g, b = self._color_u8(wp.x, wp.y, wp.color, lighting)
                frame_u8[iy, ix:ix + wp.size] = (int(r * 0.92), int(g * 0.92), int(b * 0.94))

    def render_air_petals_u8(self, frame_u8: np.ndarray, lighting: LightingState, sim_time: float, period_s: float = 45.0) -> None:
        u = (sim_time % period_s) / period_s
        for p in self.air:
            ix, iy = int(round(p.x)), int(round(p.y))
            if not (0 <= ix < INTERNAL_W - 4 and 0 <= iy < INTERNAL_H - 4):
                continue
            col = self._color_u8(p.x, p.y, p.color, lighting)
            if p.depth == 0:
                frame_u8[iy, ix] = col
                frame_u8[iy, ix + 1] = col
            elif p.depth == 1:
                rot = int((u * p.k_rot * 4.0 + p.phase) % 4)
                for dx, dy in _SHAPES_MID[rot]:
                    frame_u8[iy + dy, ix + dx] = col
            else:
                rot = int((u * p.k_rot * 4.0 + p.phase) % 4)
                for dx, dy in _SHAPES_NEAR[rot]:
                    frame_u8[iy + dy, ix + dx] = col

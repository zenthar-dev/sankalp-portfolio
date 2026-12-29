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
    x: float
    y: float
    vy: float
    vx_mul: float
    sway_amp: float
    sway_freq: float
    rot_speed: float
    phase: float
    depth: int
    color: tuple[float, float, float]


@dataclass
class _WaterPetal:
    x: float
    y: float
    vx_mul: float
    phase: float
    age: float
    max_age: float
    size: int
    color: tuple[float, float, float]


class PetalSystem:
    """Deterministic seeded sakura petal system with wind gusts, clusters & water landings."""

    def __init__(self, assets: SceneAssets) -> None:
        self.assets = assets
        self.rng = random.Random(SEED + 303)
        self.air: list[_AirPetal] = []
        self.water: list[_WaterPetal] = []
        self.ripples: list[tuple[float, float, float]] = []
        self._cluster_cooldown = 2.0

        self._palette = [
            (255, 214, 226),
            (248, 168, 198),
            (236, 134, 178),
            (255, 232, 240),
        ]
        for _ in range(MAX_PETALS_AIR):
            self.air.append(self._spawn_air(initial=True))
        for _ in range(MAX_PETALS_WATER // 2):
            self.water.append(self._spawn_water())

    def _spawn_air(self, initial: bool = False, anchor: tuple[float, float] | None = None) -> _AirPetal:
        if anchor is not None:
            x = anchor[0] + self.rng.uniform(-14, 14)
            y = anchor[1] + self.rng.uniform(-8, 8)
        elif initial:
            x = self.rng.uniform(0, INTERNAL_W)
            y = self.rng.uniform(0, INTERNAL_H)
        elif self.rng.random() < 0.78 and len(self.assets.petal_origins) > 0:
            idx = self.rng.randrange(len(self.assets.petal_origins))
            ox, oy = self.assets.petal_origins[idx]
            x = float(ox) + self.rng.uniform(-4, 4)
            y = float(oy) + self.rng.uniform(-2, 4)
        else:
            x = self.rng.uniform(-20, INTERNAL_W * 0.85)
            y = self.rng.uniform(-12, INTERNAL_H * 0.14)

        depth = self.rng.choices([0, 1, 2], weights=[0.26, 0.46, 0.28])[0]
        if depth == 0:
            vy, vx_m = self.rng.uniform(11, 18), self.rng.uniform(0.55, 0.88)
        elif depth == 1:
            vy, vx_m = self.rng.uniform(18, 30), self.rng.uniform(0.90, 1.32)
        else:
            vy, vx_m = self.rng.uniform(28, 44), self.rng.uniform(1.22, 1.75)

        return _AirPetal(
            x=x, y=y, vy=vy, vx_mul=vx_m,
            sway_amp=self.rng.uniform(10.0, 24.0),
            sway_freq=self.rng.uniform(1.2, 2.5),
            rot_speed=self.rng.uniform(2.6, 5.2),
            phase=self.rng.uniform(0.0, math.tau),
            depth=depth,
            color=self.rng.choice(self._palette),
        )

    def _spawn_water(self, x: float | None = None, y: float | None = None) -> _WaterPetal:
        if x is None or y is None:
            wys, wxs = np.where(self.assets.water_mask)
            if len(wys) > 0:
                idx = self.rng.randrange(len(wys))
                x, y = float(wxs[idx]), float(wys[idx])
            else:
                x, y = INTERNAL_W * 0.5, INTERNAL_H * 0.82
        return _WaterPetal(
            x=x, y=y, vx_mul=self.rng.uniform(0.30, 0.72),
            phase=self.rng.uniform(0.0, math.tau),
            age=0.0, max_age=self.rng.uniform(7.0, 15.0),
            size=self.rng.choice([2, 3]),
            color=self.rng.choice(self._palette),
        )

    def update(self, dt: float, wind: WindState, density: float, sim_time: float) -> None:
        if dt <= 0.0:
            return
        active_air = int(round(MAX_PETALS_AIR * max(0.0, min(2.0, density))))
        while len(self.air) < active_air:
            self.air.append(self._spawn_air())
        if len(self.air) > active_air:
            del self.air[active_air:]

        # Occasional small gust cluster of 3-4 petals drifting together from canopy
        self._cluster_cooldown -= dt
        if wind.gust > 0.70 and self._cluster_cooldown <= 0.0 and len(self.air) >= 4 and len(self.assets.petal_origins) > 0:
            idx = self.rng.randrange(len(self.assets.petal_origins))
            anchor = (float(self.assets.petal_origins[idx][0]), float(self.assets.petal_origins[idx][1]))
            for k in range(3):
                self.air[self.rng.randrange(len(self.air))] = self._spawn_air(anchor=anchor)
            self._cluster_cooldown = self.rng.uniform(2.2, 4.5)

        for i, p in enumerate(self.air):
            sway = math.sin(sim_time * p.sway_freq + p.phase) * p.sway_amp
            bob = math.cos(sim_time * (p.sway_freq * 0.8) + p.phase) * 3.5
            p.x += (wind.vx * p.vx_mul + sway) * dt
            p.y += (p.vy + bob) * dt

            ix, iy = int(p.x), int(p.y)
            if (
                0 <= ix < INTERNAL_W
                and 0 <= iy < INTERNAL_H
                and self.assets.water_mask[iy, ix]
                and p.y > self.assets.water_y_min + 6
                and self.rng.random() < dt * 0.75
            ):
                if len(self.ripples) < MAX_RIPPLES:
                    self.ripples.append((p.x, p.y, 0.0))
                if len(self.water) < MAX_PETALS_WATER:
                    self.water.append(self._spawn_water(p.x, p.y))
                self.air[i] = self._spawn_air()
                continue

            if p.x > INTERNAL_W + 20 or p.x < -30 or p.y > INTERNAL_H + 14:
                self.air[i] = self._spawn_air()

        new_water: list[_WaterPetal] = []
        for wp in self.water:
            wp.age += dt
            wp.x += max(2.8, wind.vx * 0.18 * wp.vx_mul) * dt
            wp.y += math.sin(sim_time * 1.6 + wp.phase) * 0.9 * dt
            ix, iy = int(wp.x), int(wp.y)
            if wp.age < wp.max_age and 0 <= ix < INTERNAL_W and 0 <= iy < INTERNAL_H and self.assets.water_mask[iy, ix]:
                new_water.append(wp)
        self.water = new_water

        self.ripples = [(rx, ry, age + dt * 0.72) for (rx, ry, age) in self.ripples if age + dt * 0.72 < 1.0]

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

    def render_air_petals_u8(self, frame_u8: np.ndarray, lighting: LightingState, sim_time: float) -> None:
        for p in self.air:
            ix, iy = int(round(p.x)), int(round(p.y))
            if not (0 <= ix < INTERNAL_W - 4 and 0 <= iy < INTERNAL_H - 4):
                continue
            col = self._color_u8(p.x, p.y, p.color, lighting)
            if p.depth == 0:
                frame_u8[iy, ix] = col
                frame_u8[iy, ix + 1] = col
            elif p.depth == 1:
                rot = int((sim_time * p.rot_speed + p.phase) % 4)
                for dx, dy in _SHAPES_MID[rot]:
                    frame_u8[iy + dy, ix + dx] = col
            else:
                rot = int((sim_time * p.rot_speed + p.phase) % 4)
                for dx, dy in _SHAPES_NEAR[rot]:
                    frame_u8[iy + dy, ix + dx] = col

"""Central 5-stage sunset-to-night lighting controller."""

from dataclasses import dataclass
import math
import random

from .config import MASTER_WIDTH, SEED, STAR_COUNT
from .palette import RGB, lerp_rgb


@dataclass(frozen=True)
class LightingState:
    """Per-frame color and atmosphere state interpolated across 5 time-of-day stages."""

    stage_name: str
    progress: float
    sky_stops: list[RGB]
    cloud_shadow: RGB
    cloud_mid: RGB
    cloud_light: RGB
    city_tint: tuple[float, float, float]
    mist_color: RGB
    arch_tint: tuple[float, float, float]
    sakura_tint: tuple[float, float, float]
    foliage_tint: tuple[float, float, float]
    water_tint: RGB
    lantern_glow: float       # 0.0 (off) -> 1.0 (full night glow)
    window_glow: float        # 0.0 -> 1.0 city window brightness
    star_alpha: float         # 0.0 -> 1.0
    moon_alpha: float         # 0.0 -> 1.0
    moon_pos: tuple[int, int]
    sun_alpha: float          # 0.0 -> 1.0
    sun_pos: tuple[int, int]


@dataclass(frozen=True)
class _StageKeyframe:
    name: str
    at: float
    sky_stops: list[RGB]
    cloud_shadow: RGB
    cloud_mid: RGB
    cloud_light: RGB
    city_tint: tuple[float, float, float]
    mist_color: RGB
    arch_tint: tuple[float, float, float]
    sakura_tint: tuple[float, float, float]
    foliage_tint: tuple[float, float, float]
    water_tint: RGB
    lantern_glow: float
    window_glow: float
    star_alpha: float
    moon_alpha: float
    sun_alpha: float


# Keyframes spanning Golden Sunset -> Pink Twilight (Reference B) -> Blue Hour -> Early Night -> Night
KEYFRAMES: list[_StageKeyframe] = [
    _StageKeyframe(
        name="Golden Sunset",
        at=0.00,
        sky_stops=[
            (92, 68, 96),
            (156, 98, 96),
            (218, 138, 98),
            (244, 178, 114),
            (254, 214, 146),
        ],
        cloud_shadow=(136, 86, 88),
        cloud_mid=(212, 136, 108),
        cloud_light=(255, 218, 162),
        city_tint=(1.08, 0.94, 0.86),
        mist_color=(232, 186, 152),
        arch_tint=(1.12, 0.96, 0.88),
        sakura_tint=(1.08, 0.98, 0.88),
        foliage_tint=(1.08, 0.98, 0.82),
        water_tint=(186, 154, 132),
        lantern_glow=0.38,
        window_glow=0.22,
        star_alpha=0.0,
        moon_alpha=0.0,
        sun_alpha=0.92,
    ),
    _StageKeyframe(
        name="Pink Twilight",
        at=0.25,
        sky_stops=[
            (74, 72, 120),
            (112, 102, 152),
            (164, 138, 174),
            (226, 174, 172),
            (248, 206, 182),
        ],
        cloud_shadow=(118, 106, 154),
        cloud_mid=(176, 146, 176),
        cloud_light=(244, 198, 184),
        city_tint=(1.00, 1.00, 1.00),
        mist_color=(214, 206, 224),
        arch_tint=(1.00, 1.00, 1.00),
        sakura_tint=(1.00, 1.00, 1.00),
        foliage_tint=(1.00, 1.00, 1.00),
        water_tint=(132, 138, 178),
        lantern_glow=0.72,
        window_glow=0.58,
        star_alpha=0.08,
        moon_alpha=0.0,
        sun_alpha=0.38,
    ),
    _StageKeyframe(
        name="Blue Hour",
        at=0.50,
        sky_stops=[
            (26, 36, 78),
            (46, 56, 108),
            (76, 76, 134),
            (116, 94, 146),
            (156, 114, 144),
        ],
        cloud_shadow=(44, 48, 92),
        cloud_mid=(76, 74, 124),
        cloud_light=(146, 114, 148),
        city_tint=(0.66, 0.72, 0.92),
        mist_color=(98, 104, 148),
        arch_tint=(0.82, 0.86, 1.02),
        sakura_tint=(0.76, 0.74, 0.94),
        foliage_tint=(0.74, 0.80, 0.94),
        water_tint=(68, 82, 128),
        lantern_glow=0.92,
        window_glow=0.88,
        star_alpha=0.45,
        moon_alpha=0.25,
        sun_alpha=0.0,
    ),
    _StageKeyframe(
        name="Early Night",
        at=0.75,
        sky_stops=[
            (12, 18, 46),
            (20, 30, 68),
            (32, 42, 86),
            (48, 52, 98),
            (66, 60, 108),
        ],
        cloud_shadow=(20, 26, 58),
        cloud_mid=(36, 44, 84),
        cloud_light=(78, 82, 126),
        city_tint=(0.40, 0.46, 0.68),
        mist_color=(50, 58, 96),
        arch_tint=(0.68, 0.72, 0.92),
        sakura_tint=(0.58, 0.56, 0.78),
        foliage_tint=(0.54, 0.60, 0.78),
        water_tint=(38, 48, 88),
        lantern_glow=1.00,
        window_glow=1.00,
        star_alpha=0.82,
        moon_alpha=0.78,
        sun_alpha=0.0,
    ),
    _StageKeyframe(
        name="Night",
        at=1.00,
        sky_stops=[
            (7, 11, 30),
            (12, 19, 46),
            (18, 28, 62),
            (26, 36, 74),
            (36, 42, 82),
        ],
        cloud_shadow=(14, 18, 42),
        cloud_mid=(24, 32, 62),
        cloud_light=(56, 64, 104),
        city_tint=(0.28, 0.34, 0.54),
        mist_color=(32, 40, 72),
        arch_tint=(0.60, 0.64, 0.86),
        sakura_tint=(0.48, 0.48, 0.70),
        foliage_tint=(0.44, 0.50, 0.68),
        water_tint=(24, 34, 66),
        lantern_glow=1.08,
        window_glow=0.95,
        star_alpha=1.00,
        moon_alpha=1.00,
        sun_alpha=0.0,
    ),
]


def _lerp_float(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def _lerp_tuple3(a: tuple[float, float, float], b: tuple[float, float, float], t: float) -> tuple[float, float, float]:
    return (
        _lerp_float(a[0], b[0], t),
        _lerp_float(a[1], b[1], t),
        _lerp_float(a[2], b[2], t),
    )


def _smoothstep(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def evaluate_lighting(progress: float) -> LightingState:
    """Interpolate lighting parameters across [0.0, 1.0] (Golden Sunset -> Night)."""
    p = max(0.0, min(1.0, progress))
    k0, k1 = KEYFRAMES[0], KEYFRAMES[-1]
    for idx in range(len(KEYFRAMES) - 1):
        if KEYFRAMES[idx].at <= p <= KEYFRAMES[idx + 1].at:
            k0, k1 = KEYFRAMES[idx], KEYFRAMES[idx + 1]
            break

    span = max(1e-6, k1.at - k0.at)
    t = _smoothstep((p - k0.at) / span)
    stage_name = k0.name if t < 0.5 else k1.name

    # Sun arcs down behind the city horizon between p=0.0 and p=0.38
    sun_y = int(134 + min(1.0, p / 0.38) * 86)
    sun_x = 456

    # Moon rises smoothly on the right-center sky between p=0.45 and p=1.0 (like Reference A)
    moon_t = max(0.0, min(1.0, (p - 0.45) / 0.55))
    moon_x = 576
    moon_y = int(166 - moon_t * 102)

    return LightingState(
        stage_name=stage_name,
        progress=p,
        sky_stops=[lerp_rgb(a, b, t) for a, b in zip(k0.sky_stops, k1.sky_stops)],
        cloud_shadow=lerp_rgb(k0.cloud_shadow, k1.cloud_shadow, t),
        cloud_mid=lerp_rgb(k0.cloud_mid, k1.cloud_mid, t),
        cloud_light=lerp_rgb(k0.cloud_light, k1.cloud_light, t),
        city_tint=_lerp_tuple3(k0.city_tint, k1.city_tint, t),
        mist_color=lerp_rgb(k0.mist_color, k1.mist_color, t),
        arch_tint=_lerp_tuple3(k0.arch_tint, k1.arch_tint, t),
        sakura_tint=_lerp_tuple3(k0.sakura_tint, k1.sakura_tint, t),
        foliage_tint=_lerp_tuple3(k0.foliage_tint, k1.foliage_tint, t),
        water_tint=lerp_rgb(k0.water_tint, k1.water_tint, t),
        lantern_glow=_lerp_float(k0.lantern_glow, k1.lantern_glow, t),
        window_glow=_lerp_float(k0.window_glow, k1.window_glow, t),
        star_alpha=_lerp_float(k0.star_alpha, k1.star_alpha, t),
        moon_alpha=_lerp_float(k0.moon_alpha, k1.moon_alpha, t),
        moon_pos=(moon_x, moon_y),
        sun_alpha=_lerp_float(k0.sun_alpha, k1.sun_alpha, t),
        sun_pos=(sun_x, sun_y),
    )


def build_stars() -> list[tuple[int, int, float, float, int]]:
    """Generate deterministic stars: (x, y, phase, speed, size)."""
    rng = random.Random(SEED + 505)
    stars = []
    for _ in range(STAR_COUNT):
        x = rng.randint(12, MASTER_WIDTH - 12)
        y = rng.randint(6, 126)
        phase = rng.uniform(0.0, math.tau)
        speed = rng.uniform(1.1, 2.8)
        size = 2 if rng.random() < 0.16 else 1
        stars.append((x, y, phase, speed, size))
    return stars

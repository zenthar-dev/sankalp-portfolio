"""Continuous wrapped 7-stage day-to-night lighting controller with disjoint sun/moon cycle.

Interpolates smoothly across Morning -> Afternoon -> Golden Sunset -> Pink Twilight (1:1 artwork match)
-> Blue Hour -> Night -> Dawn -> Morning with per-layer RGB tints and guaranteed non-overlapping
sun and moon visibility.
"""

from dataclasses import dataclass
import math


@dataclass(frozen=True)
class LightingState:
    phase: float
    stage_name: str
    sky_top: tuple[float, float, float]
    sky_mid: tuple[float, float, float]
    sky_hor: tuple[float, float, float]
    cloud_tint: tuple[float, float, float]
    mtn_far_tint: tuple[float, float, float]
    mtn_mid_tint: tuple[float, float, float]
    foliage_tint: tuple[float, float, float]
    env_tint: tuple[float, float, float]
    water_sky_tint: tuple[float, float, float]
    lantern_intensity: float
    star_alpha: float
    sun_alpha: float
    sun_pos: tuple[float, float]
    sun_core: tuple[float, float, float]
    sun_halo: tuple[float, float, float]
    moon_alpha: float
    moon_pos: tuple[float, float]


@dataclass(frozen=True)
class _Keyframe:
    name: str
    at: float
    sky_top: tuple[float, float, float]
    sky_mid: tuple[float, float, float]
    sky_hor: tuple[float, float, float]
    cloud_tint: tuple[float, float, float]
    mtn_far_tint: tuple[float, float, float]
    mtn_mid_tint: tuple[float, float, float]
    foliage_tint: tuple[float, float, float]
    env_tint: tuple[float, float, float]
    water_sky_tint: tuple[float, float, float]
    lantern_intensity: float
    star_alpha: float
    sun_core: tuple[float, float, float]
    sun_halo: tuple[float, float, float]


# Keyframe 0.50 (Pink Twilight) uses identity (1,1,1) tints so the scene matches the uploaded artwork 1:1!
_KEYFRAMES: list[_Keyframe] = [
    _Keyframe(
        name="Morning",
        at=0.00,
        sky_top=(112, 160, 224),
        sky_mid=(186, 210, 238),
        sky_hor=(250, 220, 194),
        cloud_tint=(1.24, 1.20, 1.15),
        mtn_far_tint=(1.18, 1.24, 1.28),
        mtn_mid_tint=(1.14, 1.20, 1.18),
        foliage_tint=(1.12, 1.12, 1.08),
        env_tint=(1.14, 1.12, 1.09),
        water_sky_tint=(144, 180, 220),
        lantern_intensity=0.06,
        star_alpha=0.00,
        sun_core=(255, 240, 178),
        sun_halo=(255, 196, 128),
    ),
    _Keyframe(
        name="Afternoon",
        at=0.17,
        sky_top=(70, 134, 216),
        sky_mid=(146, 196, 240),
        sky_hor=(238, 232, 210),
        cloud_tint=(1.32, 1.28, 1.22),
        mtn_far_tint=(1.10, 1.22, 1.32),
        mtn_mid_tint=(1.12, 1.24, 1.14),
        foliage_tint=(1.18, 1.16, 1.08),
        env_tint=(1.22, 1.18, 1.08),
        water_sky_tint=(120, 174, 224),
        lantern_intensity=0.00,
        star_alpha=0.00,
        sun_core=(255, 248, 200),
        sun_halo=(255, 224, 148),
    ),
    _Keyframe(
        name="Golden Sunset",
        at=0.36,
        sky_top=(92, 68, 136),
        sky_mid=(218, 126, 108),
        sky_hor=(255, 194, 112),
        cloud_tint=(1.18, 0.96, 0.78),
        mtn_far_tint=(1.12, 0.92, 0.86),
        mtn_mid_tint=(1.10, 0.90, 0.84),
        foliage_tint=(1.12, 0.96, 0.84),
        env_tint=(1.12, 0.95, 0.82),
        water_sky_tint=(226, 150, 108),
        lantern_intensity=0.38,
        star_alpha=0.00,
        sun_core=(255, 224, 122),
        sun_halo=(255, 146, 68),
    ),
    _Keyframe(
        name="Pink Twilight",
        at=0.50,
        sky_top=(64, 55, 143),
        sky_mid=(146, 98, 160),
        sky_hor=(240, 142, 146),
        cloud_tint=(1.00, 1.00, 1.00),
        mtn_far_tint=(1.00, 1.00, 1.00),
        mtn_mid_tint=(1.00, 1.00, 1.00),
        foliage_tint=(1.00, 1.00, 1.00),
        env_tint=(1.00, 1.00, 1.00),
        water_sky_tint=(164, 118, 162),
        lantern_intensity=0.86,
        star_alpha=0.26,
        sun_core=(255, 246, 186),
        sun_halo=(255, 174, 128),
    ),
    _Keyframe(
        name="Blue Hour",
        at=0.62,
        sky_top=(26, 36, 92),
        sky_mid=(58, 62, 128),
        sky_hor=(112, 84, 138),
        cloud_tint=(0.56, 0.56, 0.80),
        mtn_far_tint=(0.64, 0.70, 0.94),
        mtn_mid_tint=(0.60, 0.66, 0.88),
        foliage_tint=(0.68, 0.68, 0.88),
        env_tint=(0.72, 0.74, 0.92),
        water_sky_tint=(68, 76, 134),
        lantern_intensity=0.98,
        star_alpha=0.68,
        sun_core=(255, 200, 128),
        sun_halo=(255, 146, 98),
    ),
    _Keyframe(
        name="Night",
        at=0.76,
        sky_top=(10, 14, 42),
        sky_mid=(20, 28, 66),
        sky_hor=(38, 44, 88),
        cloud_tint=(0.30, 0.34, 0.58),
        mtn_far_tint=(0.40, 0.46, 0.70),
        mtn_mid_tint=(0.36, 0.42, 0.66),
        foliage_tint=(0.48, 0.50, 0.74),
        env_tint=(0.52, 0.56, 0.78),
        water_sky_tint=(28, 38, 78),
        lantern_intensity=1.18,
        star_alpha=1.00,
        sun_core=(255, 214, 142),
        sun_halo=(244, 146, 98),
    ),
    _Keyframe(
        name="Dawn",
        at=0.92,
        sky_top=(68, 64, 136),
        sky_mid=(162, 118, 158),
        sky_hor=(244, 176, 148),
        cloud_tint=(0.94, 0.84, 0.90),
        mtn_far_tint=(0.88, 0.84, 1.02),
        mtn_mid_tint=(0.86, 0.82, 0.96),
        foliage_tint=(0.92, 0.88, 0.94),
        env_tint=(0.88, 0.86, 0.94),
        water_sky_tint=(152, 128, 166),
        lantern_intensity=0.42,
        star_alpha=0.18,
        sun_core=(255, 224, 152),
        sun_halo=(255, 176, 118),
    ),
]


def _smoothstep(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def _lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def _lerp3(a: tuple[float, float, float], b: tuple[float, float, float], t: float) -> tuple[float, float, float]:
    return (_lerp(a[0], b[0], t), _lerp(a[1], b[1], t), _lerp(a[2], b[2], t))


def stage_name_for_phase(phase: float) -> str:
    """Single source of truth mapping wrapped phase [0..1) -> chronological stage name."""
    p = phase % 1.0
    n = len(_KEYFRAMES)
    k0, k1 = _KEYFRAMES[-1], _KEYFRAMES[0]
    span = (1.0 - k0.at) + k1.at
    local_t = ((p - k0.at) % 1.0) / max(1e-6, span)
    for i in range(n - 1):
        if _KEYFRAMES[i].at <= p < _KEYFRAMES[i + 1].at:
            k0, k1 = _KEYFRAMES[i], _KEYFRAMES[i + 1]
            span = k1.at - k0.at
            local_t = (p - k0.at) / max(1e-6, span)
            break
    return k0.name if local_t < 0.5 else k1.name


def _sun_visibility_and_pos(p: float) -> tuple[float, tuple[float, float]]:
    """Sun strictly visible on [0.90..1.00] U [0.00..0.55]; zero during Blue Hour & Night!"""
    if 0.55 <= p <= 0.90:
        return 0.0, (0.583, 0.44)

    # Map wrapped dawn->morning->afternoon->twilight into s in [0.0, 1.0]
    s = ((p - 0.90) % 1.0) / 0.65
    s = max(0.0, min(1.0, s))

    # Keep sun arc strictly in the clear valley/sky gap (x: 0.48 -> 0.62 -> 0.583, y: 0.37 -> 0.19 -> 0.365)
    sun_x = 0.49 + 0.11 * math.sin(s * math.pi * 0.85) + 0.04 * s
    # At s=0.923 (p=0.50 Pink Twilight), match original artwork sun center (0.583, 0.365) closely
    if s >= 0.72:
        t_set = (s - 0.72) / 0.28
        sun_x = _lerp(0.578, 0.583, t_set)
        sun_y = _lerp(0.285, 0.395, t_set)
    else:
        sun_y = 0.375 - math.sin((s / 0.72) * math.pi * 0.72) * 0.185

    if s < 0.16:
        alpha = _smoothstep(s / 0.16) * 0.82
    elif s <= 0.86:
        alpha = 0.88 + 0.12 * math.sin(((s - 0.16) / 0.70) * math.pi)
    else:
        alpha = _smoothstep(1.0 - (s - 0.86) / 0.14) * 0.92
    return alpha, (sun_x, sun_y)


def _moon_visibility_and_pos(p: float) -> tuple[float, tuple[float, float]]:
    """Moon strictly visible on [0.59..0.88]; zero during Morning, Afternoon, Sunset, Twilight & Dawn!"""
    if p <= 0.59 or p >= 0.88:
        return 0.0, (0.62, 0.32)

    m = (p - 0.59) / (0.88 - 0.59)  # 0.0 -> 1.0 across Blue Hour -> Night -> early Dawn
    # Open sky window right of sakura tips and left of pagoda spire (x: 0.60..0.68, y: 0.13..0.24)
    moon_x = 0.61 + m * 0.055
    moon_y = 0.23 - math.sin(m * math.pi) * 0.105

    if m < 0.24:
        alpha = _smoothstep(m / 0.24)
    elif m <= 0.72:
        alpha = 1.0
    else:
        alpha = _smoothstep(1.0 - (m - 0.72) / 0.28)
    return alpha, (moon_x, moon_y)


def evaluate_lighting(phase: float) -> LightingState:
    """Smoothly wrap-interpolate lighting state across [0.0, 1.0)."""
    p = phase % 1.0
    n = len(_KEYFRAMES)
    k0, k1 = _KEYFRAMES[-1], _KEYFRAMES[0]
    span = (1.0 - k0.at) + k1.at
    local_t = ((p - k0.at) % 1.0) / max(1e-6, span)

    for i in range(n - 1):
        if _KEYFRAMES[i].at <= p < _KEYFRAMES[i + 1].at:
            k0, k1 = _KEYFRAMES[i], _KEYFRAMES[i + 1]
            span = k1.at - k0.at
            local_t = (p - k0.at) / max(1e-6, span)
            break

    t = _smoothstep(local_t)
    sun_alpha, sun_pos = _sun_visibility_and_pos(p)
    moon_alpha, moon_pos = _moon_visibility_and_pos(p)

    return LightingState(
        phase=p,
        stage_name=k0.name if local_t < 0.5 else k1.name,
        sky_top=_lerp3(k0.sky_top, k1.sky_top, t),
        sky_mid=_lerp3(k0.sky_mid, k1.sky_mid, t),
        sky_hor=_lerp3(k0.sky_hor, k1.sky_hor, t),
        cloud_tint=_lerp3(k0.cloud_tint, k1.cloud_tint, t),
        mtn_far_tint=_lerp3(k0.mtn_far_tint, k1.mtn_far_tint, t),
        mtn_mid_tint=_lerp3(k0.mtn_mid_tint, k1.mtn_mid_tint, t),
        foliage_tint=_lerp3(k0.foliage_tint, k1.foliage_tint, t),
        env_tint=_lerp3(k0.env_tint, k1.env_tint, t),
        water_sky_tint=_lerp3(k0.water_sky_tint, k1.water_sky_tint, t),
        lantern_intensity=_lerp(k0.lantern_intensity, k1.lantern_intensity, t),
        star_alpha=_lerp(k0.star_alpha, k1.star_alpha, t),
        sun_alpha=sun_alpha,
        sun_pos=sun_pos,
        sun_core=_lerp3(k0.sun_core, k1.sun_core, t),
        sun_halo=_lerp3(k0.sun_halo, k1.sun_halo, t),
        moon_alpha=moon_alpha,
        moon_pos=moon_pos,
    )

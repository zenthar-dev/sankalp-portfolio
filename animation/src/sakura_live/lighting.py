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


# Shared continuous orbit constants:
# theta(p) = 2*pi*(p - _SUN_RISE_PHASE)
# Sun is above the horizon for alpha in (0, pi); Moon (alpha + pi) for alpha in (pi, 2*pi).
# Both cross the horizon at the exact same point (cx, y_hor) = (0.585, 0.415).
_SUN_RISE_PHASE = 0.01
_ORBIT_CX = 0.585
_ORBIT_RX = 0.045
_ORBIT_Y_HOR = 0.415
_ORBIT_RY = 0.220


def _orbit_point(angle: float) -> tuple[float, float]:
    """Single continuous periodic arc shared by sun and moon (matches at angle = 0 and pi)."""
    x = _ORBIT_CX + _ORBIT_RX * math.sin(2.0 * angle)
    y = _ORBIT_Y_HOR - _ORBIT_RY * math.sin(angle)
    return (x, y)


def _sun_visibility_and_pos(p: float) -> tuple[float, tuple[float, float]]:
    """Sun travels the day half of the shared orbit; strictly hidden below horizon."""
    alpha = math.tau * ((p - _SUN_RISE_PHASE) % 1.0)
    pos = _orbit_point(alpha)
    elev = math.sin(alpha)
    if elev <= 0.0:
        return 0.0, pos
    fade = _smoothstep(elev / 0.16)
    return fade, pos


def _moon_visibility_and_pos(p: float) -> tuple[float, tuple[float, float]]:
    """Moon sits opposite the sun on the same orbit; rises strictly from the sun-set horizon point."""
    alpha_moon = math.tau * ((p - _SUN_RISE_PHASE) % 1.0) + math.pi
    pos = _orbit_point(alpha_moon)
    elev = math.sin(alpha_moon)
    if elev <= 0.0:
        return 0.0, pos
    fade = _smoothstep(elev / 0.16)
    return fade, pos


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

"""Central gusting wind controller driving petals, branches, lanterns, and cloth sway."""

from dataclasses import dataclass
import math


@dataclass(frozen=True)
class WindState:
    """Instantaneous wind vector and gust strength at time t."""

    vx: float       # Horizontal drift speed (px/s), positive = blowing right
    gust: float     # 0.0 -> 1.0 normalized gust envelope
    sway: float     # Smooth signed sway offset (-1.0 -> +1.0)


def sample_wind(t: float, loop_period: float | None = None) -> WindState:
    """Evaluate non-repetitive wind (or exact periodic wind when loop_period is set)."""
    if loop_period is not None and loop_period > 0.0:
        # Harmonic frequencies ensure seamless looping in ambient mode
        omega = math.tau / loop_period
        base = 0.55 + 0.25 * math.sin(omega * t) + 0.15 * math.sin(2.0 * omega * t + 1.1)
        sway = 0.65 * math.sin(omega * t + 0.4) + 0.35 * math.sin(3.0 * omega * t)
    else:
        # Irrational frequency ratios prevent visible repetition in cinematic mode
        base = (
            0.52
            + 0.26 * math.sin(t * 0.41)
            + 0.17 * math.sin(t * 0.89 + 1.7)
            + 0.09 * math.sin(t * 1.73 + 0.6)
        )
        sway = 0.62 * math.sin(t * 0.77 + 0.3) + 0.38 * math.sin(t * 1.61 + 1.9)

    gust = max(0.0, min(1.0, base))
    vx = 10.0 + gust * 22.0
    return WindState(vx=vx, gust=gust, sway=max(-1.0, min(1.0, sway)))

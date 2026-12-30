"""Central non-repetitive wind controller driving petals and gentle canopy breeze."""

from dataclasses import dataclass
import math


@dataclass(frozen=True)
class WindState:
    vx: float     # Horizontal wind velocity (px/s)
    gust: float   # 0.0 -> 1.0 gust envelope
    sway: float   # -1.0 -> +1.0 directional sway


def sample_wind(sim_time: float, intensity: float = 1.0, period_s: float = 45.0) -> WindState:
    """Evaluate smooth periodic wind speed & gust bursts closing exactly over period_s."""
    w = math.tau / max(1e-6, period_s)
    base = (
        0.52
        + 0.25 * math.sin(sim_time * w * 3.0)
        + 0.16 * math.sin(sim_time * w * 6.0 + 1.4)
        + 0.09 * math.sin(sim_time * w * 11.0 + 0.5)
    )
    gust = max(0.0, min(1.0, base))
    sway = 0.65 * math.sin(sim_time * w * 4.0 + 0.2) + 0.35 * math.sin(sim_time * w * 9.0 + 1.8)
    vx = (8.0 + gust * 26.0 + sway * 7.0) * max(0.0, intensity)
    return WindState(vx=vx, gust=gust * max(0.0, intensity), sway=max(-1.0, min(1.0, sway)))

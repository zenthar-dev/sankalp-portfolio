"""Sparse-indexed uint16 lantern & pagoda window illumination (zero float32 full copies!)."""

import math
import numpy as np

from .assets import SceneAssets
from .lighting import LightingState

_DIM_COL = np.array((72, 68, 86), dtype=np.uint16)
_WARM_COL = np.array((255, 198, 92), dtype=np.uint16)
_SPILL_COL = np.array((244, 128, 52), dtype=np.uint16)


def apply_lantern_emissive_u8(
    frame_u8: np.ndarray,
    assets: SceneAssets,
    lighting: LightingState,
    sim_time: float,
    enable_lighting: bool = True,
) -> None:
    if not enable_lighting:
        return
    intensity = lighting.lantern_intensity
    # Periodic flicker closing cleanly over 45.0 s (harmonics 40 & 80).
    w = math.tau / 45.0
    flicker = 0.93 + 0.045 * math.sin(sim_time * w * 40.0) + 0.025 * math.sin(sim_time * w * 80.0 + 0.9)
    eff = intensity * flicker

    lys, lxs = assets.lantern_ys, assets.lantern_xs
    lw_u16 = assets.lantern_w_u16

    bright_factor = min(1.0, eff)
    if bright_factor < 0.995:
        dim_k = int((1.0 - bright_factor) * 256)
        w = (lw_u16 * dim_k) >> 8
        pix = frame_u8[lys, lxs].astype(np.uint16)
        frame_u8[lys, lxs] = ((pix * (256 - w) + _DIM_COL * w) >> 8).astype(np.uint8)

    if eff > 0.25:
        boost_k = int(min(1.5, (eff - 0.25) * 0.65) * 256)
        w = (lw_u16 * boost_k) >> 8
        pix = frame_u8[lys, lxs].astype(np.uint16) + ((_WARM_COL * w) >> 8)
        frame_u8[lys, lxs] = np.minimum(pix, 255).astype(np.uint8)

        spill_boost = max(0.0, (eff - 0.42) * 0.36)
        if spill_boost > 0.01:
            sys_s, sxs_s = assets.spill_ys, assets.spill_xs
            sk = int(spill_boost * 256)
            sw = (assets.spill_w_u16 * sk) >> 8
            spix = frame_u8[sys_s, sxs_s].astype(np.uint16) + ((_SPILL_COL * sw) >> 8)
            frame_u8[sys_s, sxs_s] = np.minimum(spix, 255).astype(np.uint8)

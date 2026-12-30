"""Blazing-fast uint8/uint16 ROI water animation: calm ripples, reflections, shimmer & splash rings."""

import math
import random
import numpy as np

from .assets import SceneAssets
from .config import INTERNAL_H, INTERNAL_W, LANTERN_REFLECTIONS, SEED
from .lighting import LightingState


class WaterSystem:
    """Animates pond strictly inside water ROI using cached uint8 gather (zero float32 full copies!)."""

    def __init__(self, assets: SceneAssets) -> None:
        self.assets = assets
        self.y0 = assets.water_y_min
        self.y1 = assets.water_y_max
        self.x0 = assets.water_x_min
        self.x1 = assets.water_x_max
        self.rh = self.y1 - self.y0 + 1
        self.rw = self.x1 - self.x0 + 1
        self.mask_roi = assets.water_mask_roi
        self._wys, self._wxs = np.where(self.mask_roi)

        self._y_grid = np.arange(self.rh, dtype=np.int32)[:, None]
        self._x_grid = np.arange(self.rw, dtype=np.int32)[None, :]
        self._y_abs = np.arange(self.y0, self.y1 + 1, dtype=np.float32)
        self._depth = np.linspace(0.0, 1.0, self.rh, dtype=np.float32)

        # Cached tinted base water ROI + 3-channel mask for copyto
        self._mask_3 = np.broadcast_to(self.mask_roi[..., None], (self.rh, self.rw, 3)).copy()
        self._tinted_roi_u8 = assets.base_u8[self.y0:self.y1 + 1, self.x0:self.x1 + 1].copy()
        self._warped_buf_u8 = self._tinted_roi_u8.copy()
        self._cached_phase = -9.0
        self._cached_light_flag: bool | None = None
        self._cached_wave_key: tuple | None = None

        rng = random.Random(SEED + 202)
        self._dashes = [
            (
                rng.randint(self.y0 + 4, self.y1 - 4),
                rng.uniform(0.0, float(self.rw)),
                rng.randint(8, 26),
                rng.uniform(4.5, 11.5),
                rng.uniform(0.0, math.tau),
            )
            for _ in range(44)
        ]

    def _ensure_tinted_water(self, frame_u8: np.ndarray, lighting: LightingState, enable_lighting: bool) -> None:
        if (
            self._cached_light_flag == enable_lighting
            and (not enable_lighting or abs(lighting.phase - self._cached_phase) < 1e-6)
        ):
            return
        self._cached_light_flag = enable_lighting
        self._cached_phase = lighting.phase

        src = frame_u8[self.y0:self.y1 + 1, self.x0:self.x1 + 1]
        np.copyto(self._tinted_roi_u8, src)
        if enable_lighting:
            d_tw = min(abs(lighting.phase - 0.50), 1.0 - abs(lighting.phase - 0.50))
            blend = min(0.56, d_tw * 1.40)
            if blend > 0.005:
                a = int(round(blend * 256))
                inv = 256 - a
                tgt = np.array(lighting.water_sky_tint, dtype=np.uint16)
                pix = self._tinted_roi_u8[self._wys, self._wxs].astype(np.uint16)
                self._tinted_roi_u8[self._wys, self._wxs] = ((pix * inv + tgt * a) >> 8).astype(np.uint8)

    def render_into_u8(
        self,
        frame_u8: np.ndarray,
        lighting: LightingState,
        sim_time: float,
        water_strength: float,
        enable_water: bool = True,
        enable_lighting: bool = True,
        ripples: list[tuple[float, float, float]] | None = None,
    ) -> None:
        self._ensure_tinted_water(frame_u8, lighting, enable_lighting)
        roi_u8 = frame_u8[self.y0:self.y1 + 1, self.x0:self.x1 + 1]
        m = self.mask_roi

        if enable_water and water_strength > 0.01:
            # Periodic water harmonics closing cleanly over 45.0 s.
            u = (sim_time % 45.0) / 45.0
            w_p = math.tau * u
            # Update warped wave cache at ~30 Hz (smooth ripples, half the gather work!)
            wkey = (int(sim_time * 60.0), round(water_strength, 2), self._cached_phase, self._cached_light_flag)
            if wkey != self._cached_wave_key:
                self._cached_wave_key = wkey
                amp = (1.3 + self._depth * 2.1) * water_strength
                shifts = np.rint(
                    np.sin(self._y_abs * 0.25 - w_p * 22.0) * amp
                    + np.sin(self._y_abs * 0.10 + w_p * 10.0) * (amp * 0.5)
                ).astype(np.int32)[:, None]
                gather_x = np.clip(self._x_grid - shifts, 0, self.rw - 1)
                warped = self._tinted_roi_u8[self._y_grid, gather_x]
                shimmer = (256 + np.rint(16.0 * water_strength * np.sin(self._y_abs * 0.38 - w_p * 27.0)).astype(np.int32))[:, None, None]
                self._warped_buf_u8[:] = np.minimum((warped.astype(np.uint16) * shimmer) >> 8, 255).astype(np.uint8)
            np.copyto(roi_u8, self._warped_buf_u8, where=self._mask_3)

            # Drifting pale horizontal shimmer dashes (exact integer wraps over 45.0 s)
            dc = (
                int(lighting.water_sky_tint[0] * 0.45 + 244 * 0.55),
                int(lighting.water_sky_tint[1] * 0.45 + 224 * 0.55),
                int(lighting.water_sky_tint[2] * 0.45 + 234 * 0.55),
            )
            dc_arr = np.array(dc, dtype=np.uint16)
            for idx, (dy, dx0, dw, dspd, ph) in enumerate(self._dashes):
                ry = dy - self.y0
                span = max(1, self.rw - dw)
                k_wrap = 1 if (idx % 3 != 0) else 2
                rx = int((dx0 + u * k_wrap * span) % span)
                a = int(((0.14 + 0.18 * (0.5 + 0.5 * math.sin(w_p * 18.0 + ph))) * min(1.3, water_strength)) * 256)
                inv = 256 - a
                seg_m = m[ry, rx:rx + dw]
                if np.any(seg_m):
                    cur = roi_u8[ry, rx:rx + dw][seg_m].astype(np.uint16)
                    roi_u8[ry, rx:rx + dw][seg_m] = ((cur * inv + dc_arr * a) >> 8).astype(np.uint8)
        else:
            roi_u8[self._wys, self._wxs] = self._tinted_roi_u8[self._wys, self._wxs]

        # Shimmering vertical lantern reflection columns (periodic over 45.0 s)
        glow = lighting.lantern_intensity if enable_lighting else 0.85
        if enable_water and glow > 0.12:
            w_p = math.tau * ((sim_time % 45.0) / 45.0)
            flick = 0.90 + 0.10 * math.sin(w_p * 37.0)
            col_gold = np.array((255, 204, 96), dtype=np.uint16)
            col_org = np.array((244, 132, 58), dtype=np.uint16)
            for lx_n, yt_n, yb_n, hw in LANTERN_REFLECTIONS:
                lx = int(round(lx_n * INTERNAL_W)) - self.x0
                yt = max(0, int(round(yt_n * INTERNAL_H)) - self.y0)
                yb = min(self.rh - 1, int(round(yb_n * INTERNAL_H)) - self.y0)
                for ry in range(yt, yb, 2):
                    wave = math.sin(ry * 0.34 - w_p * 30.0 + lx * 0.08)
                    if wave < -0.45:
                        continue
                    ox = int(round(wave * 2.4 * max(0.3, water_strength)))
                    cur_hw = max(1, int(hw * (1.0 - 0.50 * (ry - yt) / max(1, yb - yt))))
                    xa = max(0, lx + ox - cur_hw)
                    xb = min(self.rw, lx + ox + cur_hw + 1)
                    if xb <= xa:
                        continue
                    seg_m = m[ry, xa:xb]
                    if not np.any(seg_m):
                        continue
                    col = col_gold if (ry % 6 == 0) else col_org
                    a = int(min(0.75, glow * flick * 0.48 * (0.62 + 0.38 * wave)) * 256)
                    cur = roi_u8[ry, xa:xb][seg_m].astype(np.uint16)
                    roi_u8[ry, xa:xb][seg_m] = ((cur * (256 - a) + col * a) >> 8).astype(np.uint8)

        # Crisp 2-ring expanding elliptical ripples where petals touch the pond
        if enable_water and ripples:
            for rx, ry, age in ripples:
                ix = int(round(rx)) - self.x0
                iy = int(round(ry)) - self.y0
                for ring_scale, alpha_mul in ((1.0, 0.72), (0.58, 0.48)):
                    r = int(round((2.5 + age * 14.0) * ring_scale))
                    ry_e = max(1, r // 3)
                    a = int(max(0.0, 1.0 - age) * alpha_mul * 256)
                    inv = 256 - a
                    for ang in range(0, 360, 20):
                        rad = math.radians(ang)
                        px = ix + int(round(math.cos(rad) * r))
                        py = iy + int(round(math.sin(rad) * ry_e))
                        if 0 <= px < self.rw and 0 <= py < self.rh and m[py, px]:
                            cur = roi_u8[py, px]
                            roi_u8[py, px] = (
                                (int(cur[0]) * inv + 246 * a) >> 8,
                                (int(cur[1]) * inv + 220 * a) >> 8,
                                (int(cur[2]) * inv + 232 * a) >> 8,
                            )

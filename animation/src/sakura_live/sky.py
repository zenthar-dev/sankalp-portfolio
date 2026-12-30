"""Ultra-fast uint8/uint16 sky gradient, disjoint sun/moon arcs, stars & parallax clouds."""

import math
import random
import numpy as np

from .assets import SceneAssets
from .config import INTERNAL_W, SEED, STAR_COUNT
from .lighting import LightingState


class SkySystem:
    """Renders sky strictly via uint8/uint16 fixed-point math inside open sky pixels."""

    def __init__(self, assets: SceneAssets) -> None:
        self.assets = assets
        self.sy_end = assets.sky_y_end
        self._buf_u8 = np.empty((self.sy_end, INTERNAL_W, 3), dtype=np.uint8)
        self._grad_cache_u8 = np.empty((self.sy_end, 1, 3), dtype=np.uint8)
        self._cached_phase = -9.0

        # Binary sky pixel indices (instant direct write, avoids 226x960 float32 blend!)
        sky_roi = assets.sky_mask[:self.sy_end]
        self._sky_ys, self._sky_xs = np.where(sky_roi)
        # Keep soft-edge border pixels only for clean anti-aliased edge
        soft = assets.sky_soft_roi[..., 0]
        edge_mask = (soft > 0.02) & (soft < 0.98)
        self._edge_ys, self._edge_xs = np.where(edge_mask)
        self._edge_a = (soft[self._edge_ys, self._edge_xs, None] * 256.0).astype(np.uint16)
        self._edge_inv = (256 - self._edge_a).astype(np.uint16)

        y_arr = np.linspace(0.0, 1.0, self.sy_end, dtype=np.float32)
        self._t_up = np.clip(y_arr * 2.0, 0.0, 1.0)[:, None]
        self._t_dn = np.clip((y_arr - 0.5) * 2.0, 0.0, 1.0)[:, None]
        self._upper_mask = (y_arr < 0.5)[:, None]

        # Stars inside open sky mask (integer harmonic speeds so twinkling closes over 45.0 s)
        rng = random.Random(SEED + 101)
        self.stars: list[tuple[int, int, float, float, int]] = []
        max_star_y = min(self.sy_end, int(assets.height * 0.30))
        ys, xs = np.where(assets.sky_mask[:max_star_y])
        if len(ys) > 0:
            idxs = rng.sample(range(len(ys)), min(STAR_COUNT, len(ys)))
            for idx in idxs:
                k_harm = float(rng.randint(7, 20))
                self.stars.append((
                    int(xs[idx]),
                    int(ys[idx]),
                    rng.uniform(0.0, math.tau),
                    k_harm,
                    2 if rng.random() < 0.18 else 1,
                ))

        # Pre-store cloud layers in compact uint8 + fixed-point opacity (only rows where clouds exist!)
        c_rgb = np.clip(assets.cloud_rgb, 0, 255).astype(np.uint8)
        c_a = (assets.cloud_alpha[..., 0] * 0.72 * 255.0).astype(np.uint8)
        cys = np.where(c_a.max(axis=1) > 0)[0]
        self._near_y0 = int(cys.min()) if len(cys) else 0
        self._near_y1 = int(cys.max()) + 1 if len(cys) else 1
        self._near_rgb = c_rgb[self._near_y0:self._near_y1].copy()
        self._near_a = c_a[self._near_y0:self._near_y1].copy()
        # Sparse non-zero cloud coordinates per row -> wait, even faster: precomputed tint cache!
        self._cached_cloud_tint = (-1.0, -1.0, -1.0)
        self._near_tinted_u8 = self._near_rgb.copy()

        # Far parallax cloud layer: tiled cleanly at 480 px so it wraps 2x slower yet closes at t=45.0 s
        half_w = INTERNAL_W // 2
        far_tile_rgb = np.roll(self._near_rgb, 340, axis=1)[:, :half_w].copy()
        far_tile_a = (np.roll(self._near_a, 340, axis=1)[:, :half_w].astype(np.uint16) * 115 // 256).astype(np.uint8)
        # Softly cross-blend the 32 px seam so the 480 px tile wraps seamlessly
        blend_w = 32
        t_b = np.linspace(0.0, 1.0, blend_w, dtype=np.float32)[None, :]
        t_b3 = t_b[..., None]
        left_rgb = far_tile_rgb[:, :blend_w].astype(np.float32)
        right_rgb = far_tile_rgb[:, -blend_w:].astype(np.float32)
        far_tile_rgb[:, :blend_w] = np.clip(right_rgb * (1.0 - t_b3) + left_rgb * t_b3, 0, 255).astype(np.uint8)
        left_a = far_tile_a[:, :blend_w].astype(np.float32)
        right_a = far_tile_a[:, -blend_w:].astype(np.float32)
        far_tile_a[:, :blend_w] = np.clip(right_a * (1.0 - t_b) + left_a * t_b, 0, 255).astype(np.uint8)
        far_rgb = np.concatenate([far_tile_rgb, far_tile_rgb], axis=1)
        far_a = np.concatenate([far_tile_a, far_tile_a], axis=1)
        self._far_y0 = max(0, self._near_y0 - 6)
        self._far_y1 = self._far_y0 + (self._near_y1 - self._near_y0)
        if self._far_y1 > self.sy_end:
            cut = self._far_y1 - self.sy_end
            far_rgb = far_rgb[:-cut]
            far_a = far_a[:-cut]
            self._far_y1 = self.sy_end
        self._far_rgb = far_rgb.copy()
        self._far_a = far_a.copy()
        self._far_tinted_u8 = self._far_rgb.copy()

        # Keep backplate uint8 for toggle-off lighting + composite cache for 60+ FPS
        self._backplate_u8 = np.clip(assets.sky_backplate_roi, 0, 255).astype(np.uint8)
        self._sky_mask_roi3 = np.broadcast_to(sky_roi[..., None], (self.sy_end, INTERNAL_W, 3)).copy()
        self._cache_key: tuple | None = None
        self._edge_src_cached = np.empty((len(self._edge_ys), 3), dtype=np.uint16)

    def _update_caches(self, lighting: LightingState) -> None:
        if abs(lighting.phase - self._cached_phase) >= 1e-6:
            self._cached_phase = lighting.phase
            top = np.array(lighting.sky_top, dtype=np.float32)
            mid = np.array(lighting.sky_mid, dtype=np.float32)
            hor = np.array(lighting.sky_hor, dtype=np.float32)
            up = top * (1.0 - self._t_up) + mid * self._t_up
            dn = mid * (1.0 - self._t_dn) + hor * self._t_dn
            grad = np.clip(np.where(self._upper_mask, up, dn), 0, 255).astype(np.uint8)
            self._grad_cache_u8[:, 0, :] = grad

        ct = lighting.cloud_tint
        if abs(ct[0] - self._cached_cloud_tint[0]) + abs(ct[1] - self._cached_cloud_tint[1]) + abs(ct[2] - self._cached_cloud_tint[2]) > 0.01:
            self._cached_cloud_tint = ct
            t_arr = np.array(ct, dtype=np.float32)
            self._near_tinted_u8 = np.clip(self._near_rgb * t_arr, 0, 255).astype(np.uint8)
            self._far_tinted_u8 = np.clip(self._far_rgb * (t_arr * 0.88), 0, 255).astype(np.uint8)

    def _draw_disc_u8(
        self,
        cx_norm: float,
        cy_norm: float,
        r_core: int,
        r_halo: int,
        core_col: tuple[float, float, float],
        halo_col: tuple[float, float, float],
        alpha: float,
    ) -> None:
        if alpha <= 0.02:
            return
        cx = int(round(cx_norm * INTERNAL_W))
        cy = int(round(cy_norm * self.assets.height))
        y0, y1 = max(0, cy - r_halo), min(self.sy_end, cy + r_halo + 1)
        x0, x1 = max(0, cx - r_halo), min(INTERNAL_W, cx + r_halo + 1)
        if y1 <= y0 or x1 <= x0:
            return
        yy, xx = np.ogrid[y0:y1, x0:x1]
        dist = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
        falloff = np.clip(1.0 - dist / max(1.0, float(r_halo)), 0.0, 1.0) ** 2.0
        halo_a = (falloff * alpha * 0.52)[..., None]
        reg = self._buf_u8[y0:y1, x0:x1].astype(np.float32)
        reg = reg * (1.0 - halo_a) + np.array(halo_col, dtype=np.float32) * halo_a
        core = dist <= r_core
        reg[core] = reg[core] * (1.0 - alpha) + np.array(core_col, dtype=np.float32) * alpha
        self._buf_u8[y0:y1, x0:x1] = np.clip(reg, 0, 255).astype(np.uint8)

    def _blit_cloud_u16(self, y0: int, y1: int, rgb: np.ndarray, alpha: np.ndarray, shift_px: int) -> None:
        """Fast uint16 fixed-point horizontal-wrap alpha blend (no np.roll, no float32!)."""
        s = shift_px % INTERNAL_W
        dst = self._buf_u8[y0:y1]
        if s == 0:
            a = alpha[..., None].astype(np.uint16)
            inv = 256 - a
            dst[:] = ((dst.astype(np.uint16) * inv + rgb.astype(np.uint16) * a) >> 8).astype(np.uint8)
            return
        split = INTERNAL_W - s
        a_l = alpha[:, split:, None].astype(np.uint16)
        dst[:, :s] = ((dst[:, :s].astype(np.uint16) * (256 - a_l) + rgb[:, split:].astype(np.uint16) * a_l) >> 8).astype(np.uint8)
        a_r = alpha[:, :split, None].astype(np.uint16)
        dst[:, s:] = ((dst[:, s:].astype(np.uint16) * (256 - a_r) + rgb[:, :split].astype(np.uint16) * a_r) >> 8).astype(np.uint8)

    def render_into_u8(
        self,
        frame_u8: np.ndarray,
        lighting: LightingState,
        sim_time: float,
        cloud_speed: float,
        enable_clouds: bool = True,
        enable_lighting: bool = True,
    ) -> None:
        # Strictly periodic cloud drift closing over 45.0 s:
        #   near: 1 full tile (960 px) per 45 s
        #   far:  1 half-tile (480 px, 2:1 seamless tile) per 45 s
        u = (sim_time % 45.0) / 45.0
        s_far = int(round(u * (INTERNAL_W // 2))) % INTERNAL_W if enable_clouds else 0
        s_near = int(round(u * INTERNAL_W)) % INTERNAL_W if enable_clouds else 0
        star_bucket = int(sim_time * 60.0) if (enable_lighting and lighting.star_alpha > 0.02) else 0
        phase_bucket = int(lighting.phase * 2700.0) if enable_lighting else -1
        key = (enable_lighting, enable_clouds, phase_bucket, s_far, s_near, star_bucket)

        if key != self._cache_key:
            self._cache_key = key
            if enable_lighting:
                self._update_caches(lighting)
                self._buf_u8[:] = self._grad_cache_u8
            else:
                np.copyto(self._buf_u8, self._backplate_u8)

            if enable_lighting and lighting.star_alpha > 0.02:
                w_p = math.tau * u
                for sx, sy, ph, k_harm, sz in self.stars:
                    tw = 0.55 + 0.45 * math.sin(w_p * k_harm + ph)
                    a = lighting.star_alpha * tw
                    if a < 0.14:
                        continue
                    br = self._buf_u8[sy, sx]
                    inv = 1.0 - a
                    self._buf_u8[sy, sx] = (
                        int(br[0] * inv + 255 * a),
                        int(br[1] * inv + 248 * a),
                        int(br[2] * inv + 232 * a),
                    )
                    if sz == 2 and sx + 1 < INTERNAL_W:
                        br2 = self._buf_u8[sy, sx + 1]
                        a2 = a * 0.55
                        inv2 = 1.0 - a2
                        self._buf_u8[sy, sx + 1] = (
                            int(br2[0] * inv2 + 238 * a2),
                            int(br2[1] * inv2 + 236 * a2),
                            int(br2[2] * inv2 + 255 * a2),
                        )

            if enable_lighting:
                if lighting.sun_alpha > 0.02:
                    self._draw_disc_u8(
                        lighting.sun_pos[0], lighting.sun_pos[1], 18, 52,
                        lighting.sun_core, lighting.sun_halo, lighting.sun_alpha,
                    )
                if lighting.moon_alpha > 0.02:
                    self._draw_disc_u8(
                        lighting.moon_pos[0], lighting.moon_pos[1], 13, 38,
                        (238, 242, 255), (144, 166, 232), lighting.moon_alpha,
                    )

            if enable_clouds:
                self._blit_cloud_u16(self._far_y0, self._far_y1, self._far_tinted_u8, self._far_a, s_far)
                self._blit_cloud_u16(self._near_y0, self._near_y1, self._near_tinted_u8, self._near_a, s_near)
            else:
                rgb = self._near_tinted_u8 if enable_lighting else self._near_rgb
                self._blit_cloud_u16(self._near_y0, self._near_y1, rgb, self._near_a, 0)

            self._edge_src_cached[:] = self._buf_u8[self._edge_ys, self._edge_xs]

        # Fast contiguous masked copy + edge AA blend
        np.copyto(frame_u8[:self.sy_end], self._buf_u8, where=self._sky_mask_roi3)
        dst_e = frame_u8[self._edge_ys, self._edge_xs].astype(np.uint16)
        frame_u8[self._edge_ys, self._edge_xs] = ((dst_e * self._edge_inv + self._edge_src_cached * self._edge_a) >> 8).astype(np.uint8)

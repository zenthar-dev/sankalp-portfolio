"""Independent kimono character & contact-shadow layer with pixel-art Sakura Spirit mode."""

from pathlib import Path
import json
import math
import numpy as np
from PIL import Image, ImageFilter

from .easter_egg import SpiritState
from .lighting import LightingState


class CharacterLayer:
    """Renders the extracted kimono sprite, contact shadow, and optional Sakura Spirit form."""

    def __init__(self, mask_dir: Path) -> None:
        meta = json.loads((mask_dir / "woman_meta.json").read_text())

        self.x0 = int(meta["x0"])
        self.y0 = int(meta["y0"])
        self.width = int(meta["width"])
        self.height = int(meta["height"])
        self.anchor_x = int(meta["anchor_x"])
        self.anchor_y = int(meta["anchor_y"])

        spr = np.array(Image.open(mask_dir / "woman_sprite_rgba.png").convert("RGBA"), dtype=np.uint8)
        self.sprite_rgb = spr[..., :3].copy()
        self.sprite_mask = spr[..., 3] > 0
        self._ys, self._xs = np.where(self.sprite_mask)
        self._sprite_rgb_f = self.sprite_rgb.astype(np.float32)

        # Precompute 2-step pixel-art outer rim halo mask around exact silhouette
        pad = 2
        padded = np.zeros((self.height + pad * 2, self.width + pad * 2), dtype=np.uint8)
        padded[pad:pad + self.height, pad:pad + self.width] = self.sprite_mask.astype(np.uint8) * 255
        dil1 = np.array(Image.fromarray(padded).filter(ImageFilter.MaxFilter(3))) > 127
        dil2 = np.array(Image.fromarray(padded).filter(ImageFilter.MaxFilter(5))) > 127
        rim_inner = dil1 & ~(padded > 127)
        rim_outer = dil2 & ~dil1
        self._rim_pad = pad
        self._rim_in_ys, self._rim_in_xs = np.where(rim_inner)
        self._rim_out_ys, self._rim_out_xs = np.where(rim_outer)

        # Precompute luminance-preserving ethereal sakura-spirit palette
        lum = (
            0.299 * self._sprite_rgb_f[..., 0]
            + 0.587 * self._sprite_rgb_f[..., 1]
            + 0.114 * self._sprite_rgb_f[..., 2]
        ) / 255.0
        self._spirit_rgb_f = np.empty_like(self._sprite_rgb_f)
        self._spirit_rgb_f[..., 0] = np.clip(92.0 + lum * 172.0, 0, 255)
        self._spirit_rgb_f[..., 1] = np.clip(112.0 + lum * 140.0, 0, 255)
        self._spirit_rgb_f[..., 2] = np.clip(192.0 + lum * 64.0, 0, 255)

        # Precompute luminance-preserving afterimage colors (no flat silhouette!)
        self._echo_pix_u16 = np.clip(
            np.stack([
                98.0 + lum[self._ys, self._xs] * 148.0,
                92.0 + lum[self._ys, self._xs] * 124.0,
                168.0 + lum[self._ys, self._xs] * 84.0,
            ], axis=1),
            0, 255,
        ).astype(np.uint16)

        # Preallocated color constants (zero per-frame NumPy array allocations!)
        self._col_rim_in = np.array((250, 214, 248), dtype=np.uint16)
        self._col_rim_out = np.array((178, 206, 255), dtype=np.uint16)

        # Cache tinted normal sprite pixels
        self._cached_tint = (-1.0, -1.0, -1.0)
        self._tinted_pix_u8 = self.sprite_rgb[self._ys, self._xs].copy()

        # Independent contact shadow beneath sandals
        sh_meta = meta["shadow"]
        self.sx0 = int(sh_meta["x0"])
        self.sy0 = int(sh_meta["y0"])
        self.sw = int(sh_meta["width"])
        self.sh = int(sh_meta["height"])
        sh_rgba = np.array(Image.open(mask_dir / "woman_shadow_rgba.png").convert("RGBA"), dtype=np.uint8)
        self.shadow_rgb = sh_rgba[..., :3].astype(np.uint16)
        self.shadow_a_u16 = (sh_rgba[..., 3:4].astype(np.uint16) * 256) // 255

        self.visible: bool = True
        self.opacity: float = 1.0
        self.shadow_visible: bool = True
        self.shadow_opacity: float = 1.0

    def _ensure_tinted_sprite(self, env_tint: tuple[float, float, float]) -> None:
        if (
            abs(env_tint[0] - self._cached_tint[0])
            + abs(env_tint[1] - self._cached_tint[1])
            + abs(env_tint[2] - self._cached_tint[2])
        ) < 0.002:
            return
        self._cached_tint = env_tint
        t_arr = np.array(env_tint, dtype=np.float32)
        pix = self._sprite_rgb_f[self._ys, self._xs] * t_arr
        self._tinted_pix_u8 = np.clip(pix, 0, 255).astype(np.uint8)

    def _draw_ground_aura_ring(self, frame_u8: np.ndarray, alpha: float, sim_time: float) -> None:
        """Continuous crisp pixel-art elliptical sakura ring (deduped integer pixels)."""
        if alpha <= 0.02:
            return
        h, w, _ = frame_u8.shape
        cx, cy = self.anchor_x, self.anchor_y
        rx = 16.0 + math.sin(sim_time * 3.0) * 1.5
        ry = 3.2
        a = min(0.65, alpha)
        inv = 1.0 - a
        col = (242, 206, 255)
        seen: set[tuple[int, int]] = set()
        for ang in range(0, 360, 3):
            rad = math.radians(ang)
            px = int(round(cx + math.cos(rad) * rx))
            py = int(round(cy + math.sin(rad) * ry))
            if (px, py) in seen:
                continue
            seen.add((px, py))
            if 0 <= px < w and 0 <= py < h:
                cur = frame_u8[py, px]
                frame_u8[py, px] = (
                    min(255, int(cur[0] * inv + col[0] * a)),
                    min(255, int(cur[1] * inv + col[1] * a)),
                    min(255, int(cur[2] * inv + col[2] * a)),
                )

    def render_into_u8(
        self,
        frame_u8: np.ndarray,
        lighting: LightingState,
        enable_lighting: bool = True,
        spirit: SpiritState | None = None,
        sim_time: float = 0.0,
    ) -> None:
        """Composite shadow, aura ring, time-delayed afterimage, rim halo & character sprite."""
        shadow_mul = spirit.shadow_scale if (spirit and spirit.active) else 1.0
        eff_shadow_a = self.shadow_opacity * shadow_mul

        if self.shadow_visible and eff_shadow_a > 0.01:
            dst = frame_u8[self.sy0:self.sy0 + self.sh, self.sx0:self.sx0 + self.sw]
            if eff_shadow_a >= 0.999:
                a = self.shadow_a_u16
            else:
                a = (self.shadow_a_u16 * int(round(eff_shadow_a * 256))) >> 8
            inv = 256 - a
            frame_u8[self.sy0:self.sy0 + self.sh, self.sx0:self.sx0 + self.sw] = (
                (dst.astype(np.uint16) * inv + self.shadow_rgb * a) >> 8
            ).astype(np.uint8)

        if spirit and spirit.active and spirit.ring_alpha > 0.02:
            self._draw_ground_aura_ring(frame_u8, spirit.ring_alpha, sim_time)

        if not self.visible or self.opacity <= 0.01:
            return

        tint = lighting.env_tint if enable_lighting else (1.0, 1.0, 1.0)
        self._ensure_tinted_sprite(tint)

        # Normal mortal path (exact 1:1 original pixels!)
        if spirit is None or not spirit.active or spirit.spirit_amount <= 0.005:
            roi = frame_u8[self.y0:self.y0 + self.height, self.x0:self.x0 + self.width]
            if self.opacity >= 0.999:
                roi[self._ys, self._xs] = self._tinted_pix_u8
            else:
                a = int(round(max(0.0, min(1.0, self.opacity)) * 256))
                inv = 256 - a
                dst_pix = roi[self._ys, self._xs].astype(np.uint16)
                roi[self._ys, self._xs] = ((dst_pix * inv + self._tinted_pix_u8.astype(np.uint16) * a) >> 8).astype(np.uint8)
            return

        fh, fw, _ = frame_u8.shape
        amt = max(0.0, min(1.0, spirit.spirit_amount))
        dy = int(round(spirit.float_y))
        y_top = max(0, self.y0 + dy)

        # 1. True time-delayed luminance-preserving afterimage (uses echo_float_y history!)
        if spirit.echo_alpha > 0.02:
            echo_dy = int(round(spirit.echo_float_y))
            echo_y = max(0, min(fh - self.height, self.y0 + echo_dy))
            e_roi = frame_u8[echo_y:echo_y + self.height, self.x0:self.x0 + self.width]
            ea = int(round(spirit.echo_alpha * 256))
            einv = 256 - ea
            dst_e = e_roi[self._ys, self._xs].astype(np.uint16)
            e_roi[self._ys, self._xs] = ((dst_e * einv + self._echo_pix_u16 * ea) >> 8).astype(np.uint8)

        # 2. Crisp 2-step discrete pixel-art rim halo around her exact silhouette
        pad = self._rim_pad
        hy0 = y_top - pad
        hx0 = self.x0 - pad
        if hy0 >= 0 and hx0 >= 0 and hy0 + self.height + pad * 2 <= fh and hx0 + self.width + pad * 2 <= fw:
            h_roi = frame_u8[hy0:hy0 + self.height + pad * 2, hx0:hx0 + self.width + pad * 2]
            shimmer = 0.85 + 0.15 * math.sin(sim_time * 4.8)
            a_in = int(min(200, amt * shimmer * 155))
            a_out = int(min(120, amt * shimmer * 78))
            p_in = h_roi[self._rim_in_ys, self._rim_in_xs].astype(np.uint16)
            h_roi[self._rim_in_ys, self._rim_in_xs] = ((p_in * (256 - a_in) + self._col_rim_in * a_in) >> 8).astype(np.uint8)
            p_out = h_roi[self._rim_out_ys, self._rim_out_xs].astype(np.uint16)
            h_roi[self._rim_out_ys, self._rim_out_xs] = ((p_out * (256 - a_out) + self._col_rim_out * a_out) >> 8).astype(np.uint8)

        # 3. Blend solid kimono -> ethereal translucent sakura-pearl spirit silhouette
        roi = frame_u8[y_top:y_top + self.height, self.x0:self.x0 + self.width]
        mortal_f = self._tinted_pix_u8.astype(np.float32)
        spirit_f = self._spirit_rgb_f[self._ys, self._xs]
        blended_src = mortal_f * (1.0 - amt) + spirit_f * amt
        alpha = self.opacity * (1.0 - amt * 0.32 + 0.04 * math.sin(sim_time * 3.6) * amt)
        a_u16 = int(round(max(0.0, min(1.0, alpha)) * 256))
        inv = 256 - a_u16
        dst_pix = roi[self._ys, self._xs].astype(np.uint16)
        src_u16 = np.clip(blended_src, 0, 255).astype(np.uint16)
        roi[self._ys, self._xs] = ((dst_pix * inv + src_u16 * a_u16) >> 8).astype(np.uint8)

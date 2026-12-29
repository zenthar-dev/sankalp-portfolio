"""Optimized asset loader with ROI slices & sparse indices for stable 60 FPS rendering."""

from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

from .config import INTERNAL_H, INTERNAL_W, MASK_DIR


def _load_mask_float(path: Path, blur_radius: float = 0.0) -> np.ndarray:
    im = Image.open(path).convert("L")
    if blur_radius > 0.0:
        im = im.filter(ImageFilter.GaussianBlur(radius=blur_radius))
    return (np.array(im, dtype=np.float32) / 255.0)[..., None]


class SceneAssets:
    """Immutable loaded plate, masks, ROI bounds, sparse emissive indices & petal origins."""

    def __init__(self, mask_dir: Path = MASK_DIR) -> None:
        self.width = INTERNAL_W
        self.height = INTERNAL_H

        self.mask_dir = mask_dir
        clean_plate_path = mask_dir / "base_plate_no_woman_960x540.png"
        plate_path = clean_plate_path if clean_plate_path.exists() else (mask_dir / "base_plate_960x540.png")
        base_im = Image.open(plate_path).convert("RGB")
        self.base_u8 = np.array(base_im, dtype=np.uint8)
        self.base_rgb = self.base_u8.astype(np.float32)

        sky_plate_im = Image.open(mask_dir / "sky_backplate.png").convert("RGB")
        self.sky_backplate = np.array(sky_plate_im, dtype=np.float32)

        clouds_im = Image.open(mask_dir / "clouds_extracted.png").convert("RGBA")
        clouds_arr = np.array(clouds_im, dtype=np.float32)
        self.sky_y_end = int(INTERNAL_H * 0.42)
        self.cloud_rgb = clouds_arr[:self.sky_y_end, :, :3].copy()
        self.cloud_alpha = (clouds_arr[:self.sky_y_end, :, 3:4] / 255.0).copy()

        # Masks
        self.sky_mask = np.array(Image.open(mask_dir / "mask_sky.png").convert("L")) > 127
        self.sky_soft_roi = _load_mask_float(mask_dir / "mask_sky.png", blur_radius=0.8)[:self.sky_y_end].copy()
        self.sky_backplate_roi = self.sky_backplate[:self.sky_y_end].copy()

        self.water_mask = np.array(Image.open(mask_dir / "mask_water.png").convert("L")) > 127
        wys, wxs = np.where(self.water_mask)
        self.water_y_min = int(wys.min()) if len(wys) else int(INTERNAL_H * 0.72)
        self.water_y_max = int(wys.max()) if len(wys) else INTERNAL_H - 1
        self.water_x_min = int(wxs.min()) if len(wxs) else 0
        self.water_x_max = int(wxs.max()) if len(wxs) else INTERNAL_W - 1
        self.water_mask_roi = self.water_mask[self.water_y_min:self.water_y_max + 1, self.water_x_min:self.water_x_max + 1].copy()

        # Sparse emissive indices (only ~0.87% lantern px + local spill pixels instead of full 518K!)
        lantern_soft = _load_mask_float(mask_dir / "mask_lanterns.png", blur_radius=1.0)[..., 0]
        sky_full_soft = _load_mask_float(mask_dir / "mask_sky.png", blur_radius=0.8)[..., 0]
        lantern_spill = _load_mask_float(mask_dir / "mask_lanterns.png", blur_radius=12.0)[..., 0] * (1.0 - sky_full_soft)

        ly, lx = np.where(lantern_soft > 0.02)
        self.lantern_ys = ly
        self.lantern_xs = lx
        self.lantern_w = lantern_soft[ly, lx, None].astype(np.float32)
        self.lantern_w_u16 = (self.lantern_w * 256.0).astype(np.uint16)

        sy, sx = np.where(lantern_spill > 0.03)
        self.spill_ys = sy
        self.spill_xs = sx
        self.spill_w = lantern_spill[sy, sx, None].astype(np.float32)
        self.spill_w_u16 = (self.spill_w * 256.0).astype(np.uint16)

        # Normalized per-layer static tint weights summing cleanly to 1.0 for 1-pass cached tinting
        w_mf = _load_mask_float(mask_dir / "mask_mountains_far.png", blur_radius=0.8)[..., 0]
        w_mm = _load_mask_float(mask_dir / "mask_mountains_mid.png", blur_radius=0.8)[..., 0]
        w_fp = _load_mask_float(mask_dir / "mask_foliage_pink.png", blur_radius=0.6)[..., 0]
        self.mtn_far_soft = w_mf
        self.mtn_mid_soft = w_mm
        self.foliage_pink_soft = w_fp
        # Priority blend weights (exclusive partition for fast single matrix multiply)
        rem = np.ones((INTERNAL_H, INTERNAL_W), dtype=np.float32)
        self.w_fp = w_fp
        rem *= (1.0 - w_fp)
        self.w_mm = w_mm * rem
        rem *= (1.0 - w_mm)
        self.w_mf = w_mf * rem
        rem *= (1.0 - w_mf)
        self.w_env = rem

        # Precompute weighted base RGB channels for blazing-fast static tint updates
        self.base_env = (self.base_rgb * self.w_env[..., None])
        self.base_mf = (self.base_rgb * self.w_mf[..., None])
        self.base_mm = (self.base_rgb * self.w_mm[..., None])
        self.base_fp = (self.base_rgb * self.w_fp[..., None])

        # Canopy spawn origins for sakura petals
        self.foliage_pink_mask = np.array(Image.open(mask_dir / "mask_foliage_pink.png").convert("L")) > 127
        pys, pxs = np.where(self.foliage_pink_mask)
        self.petal_origins = np.stack([pxs, pys], axis=1).astype(np.float32)

"""Prepare normalized 960x540 base plate, semantic masks, cloud strips & debug sheet.

Preserves exact 16:9 aspect ratio (zero stretching) and produces inspectable PNG masks
in animation/assets/masks/ from animation/assets/source/sakura_shrine_base.jpg.
"""

from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SRC_PATH = ROOT / "assets" / "source" / "sakura_shrine_base.jpg"
MASK_DIR = ROOT / "assets" / "masks"

TARGET_W = 960
TARGET_H = 540


def _fit_exact_16_9(im: Image.Image) -> Image.Image:
    """Center-crop minimally (no stretching) to exact 16:9, then downsample to 960x540."""
    w, h = im.size
    target_aspect = TARGET_W / TARGET_H
    cur_aspect = w / h
    print(f"Source image: {w}x{h} (aspect={cur_aspect:.5f}, target={target_aspect:.5f})")
    if cur_aspect > target_aspect:
        new_w = int(round(h * target_aspect))
        left = (w - new_w) // 2
        im = im.crop((left, 0, left + new_w, h))
    elif cur_aspect < target_aspect:
        new_h = int(round(w / target_aspect))
        top = (h - new_h) // 2
        im = im.crop((0, top, w, top + new_h))
    print(f"Cropped (no distortion): {im.size[0]}x{im.size[1]} -> resizing to {TARGET_W}x{TARGET_H}")
    return im.resize((TARGET_W, TARGET_H), resample=Image.Resampling.LANCZOS)


def _poly_mask(pts_norm: list[tuple[float, float]]) -> np.ndarray:
    m = Image.new("L", (TARGET_W, TARGET_H), 0)
    pts = [(int(round(x * TARGET_W)), int(round(y * TARGET_H))) for x, y in pts_norm]
    ImageDraw.Draw(m).polygon(pts, fill=255)
    return np.array(m) > 0


def _soft_dilate(mask: np.ndarray, size: int = 3) -> np.ndarray:
    im = Image.fromarray((mask.astype(np.uint8) * 255))
    return np.array(im.filter(ImageFilter.MaxFilter(size))) > 127


def _soft_erode(mask: np.ndarray, size: int = 3) -> np.ndarray:
    im = Image.fromarray((mask.astype(np.uint8) * 255))
    return np.array(im.filter(ImageFilter.MinFilter(size))) > 127


def _save_mask(mask: np.ndarray, path: Path) -> None:
    Image.fromarray((mask.astype(np.uint8) * 255), mode="L").save(path)


def _save_overlay_preview(base: np.ndarray, masks: dict[str, np.ndarray], out_path: Path) -> None:
    pw, ph = 480, 270
    items = [
        ("Base 960x540", None, (255, 255, 255)),
        ("Sky Mask (cyan)", masks["sky"], (60, 220, 255)),
        ("Water Mask (blue)", masks["water"], (60, 150, 255)),
        ("Lanterns & Windows (amber)", masks["lanterns"], (255, 195, 50)),
        ("Mountains (violet)", masks["mountains_far"] | masks["mountains_mid"], (190, 120, 255)),
        ("Sakura Foliage (pink)", masks["foliage_pink"], (255, 110, 185)),
    ]
    sheet = Image.new("RGB", (pw * 3, ph * 2), (10, 10, 18))
    draw = ImageDraw.Draw(sheet)
    for idx, (label, m, tint) in enumerate(items):
        comp = base.astype(np.float32).copy()
        if m is not None:
            comp[~m] *= 0.32
            comp[m] = comp[m] * 0.45 + np.array(tint, dtype=np.float32) * 0.55
        tile = Image.fromarray(np.clip(comp, 0, 255).astype(np.uint8)).resize((pw, ph), Image.Resampling.NEAREST)
        x0 = (idx % 3) * pw
        y0 = (idx // 3) * ph
        sheet.paste(tile, (x0, y0))
        draw.rectangle([x0, y0, x0 + 210, y0 + 20], fill=(8, 8, 16))
        draw.text((x0 + 6, y0 + 4), label, fill=(245, 240, 232))
    sheet.save(out_path)


def main() -> None:
    MASK_DIR.mkdir(parents=True, exist_ok=True)
    raw = Image.open(SRC_PATH).convert("RGB")
    plate = _fit_exact_16_9(raw)
    plate_path = MASK_DIR / "base_plate_960x540.png"
    plate.save(plate_path)

    arr = np.array(plate, dtype=np.uint8)
    r = arr[..., 0].astype(np.int16)
    g = arr[..., 1].astype(np.int16)
    b = arr[..., 2].astype(np.int16)
    luma = 0.299 * r + 0.587 * g + 0.114 * b

    yy, xx = np.mgrid[0:TARGET_H, 0:TARGET_W]
    xn = xx / float(TARGET_W)
    yn = yy / float(TARGET_H)

    # 1. Exclusion polygons for foreground hero pagoda & dark architecture
    # Keep spire cutout strictly to dark spire pixels so sky flows seamlessly around the finial!
    pagoda_poly = _poly_mask([
        (0.76, 0.49), (0.81, 0.45), (0.79, 0.39), (0.83, 0.34), (0.815, 0.28),
        (0.848, 0.23), (0.896, 0.23), (0.935, 0.28),
        (0.925, 0.34), (0.965, 0.39), (0.955, 0.45), (1.00, 0.48), (1.00, 0.62), (0.76, 0.62),
    ]) | (
        _poly_mask([(0.858, 0.03), (0.885, 0.03), (0.885, 0.23), (0.858, 0.23)]) & (luma < 92)
    )
    # Warm glowing lanterns & pagoda/shrine windows
    sun_sky_excl = (yn < 0.44) & (xn > 0.28) & (xn < 0.78)
    warm_glow = (
        (~sun_sky_excl)
        & (r > 175)
        & (g > 72)
        & ((r - b) > 58)
        & (yn > 0.34)
        & (yn < 0.72)
    )
    warm_core = (
        (~sun_sky_excl)
        & (luma > 205)
        & (r > 225)
        & (g > 175)
        & (yn > 0.34)
        & (yn < 0.72)
    )
    lantern_zones = (
        _poly_mask([(0.055, 0.40), (0.115, 0.40), (0.115, 0.56), (0.055, 0.56)])  # Left main hanging lantern
        | _poly_mask([(0.135, 0.46), (0.185, 0.46), (0.185, 0.57), (0.135, 0.57)])  # Left secondary hanging lantern
        | _poly_mask([(0.132, 0.60), (0.185, 0.60), (0.185, 0.72), (0.132, 0.72)])  # Left stone lantern
        | _poly_mask([(0.205, 0.61), (0.238, 0.61), (0.238, 0.72), (0.205, 0.72)])  # Mid-left bank stone lantern
        | _poly_mask([(0.33, 0.60), (0.66, 0.60), (0.66, 0.70), (0.33, 0.70)])  # Bridge post lanterns
        | _poly_mask([(0.685, 0.51), (0.755, 0.51), (0.755, 0.64), (0.685, 0.64)])  # Right stair-side hanging lanterns
        | _poly_mask([(0.775, 0.42), (0.925, 0.42), (0.925, 0.60), (0.775, 0.60)])  # Pagoda glowing windows
        | _poly_mask([(0.928, 0.50), (0.985, 0.50), (0.985, 0.64), (0.928, 0.64)])  # Right foreground hanging lantern
    )
    mask_lanterns = (warm_glow | warm_core) & lantern_zones
    pink_blossom = (r > 165) & (b > 125) & ((r - g) > 28) & ((b - g) > 10)
    mask_lanterns = mask_lanterns & (~(pink_blossom & (g < 155) & (b > r - 30)))

    # 2. Pink sakura foliage mask (tightened polygons + cooler magenta-pink test so coral sunset clouds are excluded!)
    hero_sakura_zone = _poly_mask([
        (0.00, 0.00), (0.58, 0.00), (0.56, 0.13), (0.43, 0.14), (0.35, 0.21),
        (0.24, 0.26), (0.14, 0.34), (0.12, 0.57), (0.00, 0.57),
    ])
    mid_left_sakura_zone = _poly_mask([(0.21, 0.45), (0.34, 0.45), (0.34, 0.62), (0.21, 0.62)])
    mid_right_sakura_zone = _poly_mask([
        (0.53, 0.45), (0.61, 0.39), (0.71, 0.39), (0.73, 0.57), (0.53, 0.57),
    ])
    far_right_sakura_zone = _poly_mask([(0.895, 0.31), (1.00, 0.31), (1.00, 0.54), (0.895, 0.54)])
    sakura_zones = hero_sakura_zone | mid_left_sakura_zone | mid_right_sakura_zone | far_right_sakura_zone
    # Real sakura pixels are magenta-pink (B > G + 18), unlike warm peach/coral clouds (G > B)
    mask_foliage_pink = sakura_zones & (r > 150) & (b > g + 16) & ((r - g) > 26) & (luma > 96)

    # 3. Sky polygon above mountain crest
    sky_env = _poly_mask([
        (0.00, 0.00), (1.00, 0.00), (1.00, 0.34), (0.91, 0.32), (0.84, 0.32),
        (0.75, 0.30), (0.68, 0.36), (0.63, 0.39), (0.58, 0.40), (0.53, 0.40),
        (0.46, 0.38), (0.39, 0.34), (0.34, 0.37), (0.28, 0.41), (0.19, 0.41), (0.00, 0.36),
    ])
    dark_obj = luma < 72
    canopy_block = _soft_dilate(mask_foliage_pink, size=3)
    mask_sky = sky_env & (~dark_obj) & (~pagoda_poly) & (~canopy_block)

    # 4. Mountains (exclude sky, pagoda, and sakura canopies)
    mtn_far_env = _poly_mask([
        (0.18, 0.32), (0.39, 0.31), (0.49, 0.36), (0.63, 0.37), (0.76, 0.29), (0.83, 0.31),
        (0.83, 0.48), (0.55, 0.49), (0.18, 0.49),
    ])
    mtn_mid_env = _poly_mask([
        (0.24, 0.44), (0.74, 0.44), (0.74, 0.64), (0.24, 0.64),
    ])
    mask_mtn_far = mtn_far_env & (~mask_sky) & (~pagoda_poly) & (~canopy_block) & (b > r - 22)
    mask_mtn_mid = mtn_mid_env & (~mask_mtn_far) & (~pagoda_poly) & (~canopy_block) & (luma > 55) & (b > r - 18)

    # 5. Pond water polygon (smooth natural curve hugging left bank, kimono visitor, bridge arch & right bank)
    water_env = _poly_mask([
        (0.18, 0.785), (0.29, 0.785), (0.315, 0.73), (0.41, 0.70), (0.52, 0.70),
        (0.615, 0.73), (0.70, 0.765), (0.79, 0.782), (0.915, 0.795), (0.955, 0.875),
        (0.915, 0.99), (0.51, 0.99), (0.38, 0.925), (0.27, 0.875), (0.19, 0.84),
    ])
    kimono_protect = _poly_mask([
        (0.253, 0.57), (0.295, 0.57), (0.295, 0.855), (0.253, 0.855),
    ])
    bush_protect = _poly_mask([
        (0.00, 0.81), (0.33, 0.875), (0.51, 0.96), (0.53, 1.00), (0.00, 1.00),
    ])
    mask_water = water_env & (~kimono_protect) & (~bush_protect)
    bridge_arch_dark = (yn < 0.735) & (xn > 0.30) & (xn < 0.64) & (luma < 52)
    mask_water = mask_water & (~bridge_arch_dark)
    railing_protect = _poly_mask([(0.895, 0.845), (1.00, 0.845), (1.00, 1.00), (0.895, 1.00)])
    mask_water = mask_water & (~railing_protect)

    # 6. Extract clean cloud alpha sprites from upper sky band + smooth sky backplate
    # Sample per-row median open sky color across x in [0.40..0.95] to build a seamless hole-free sky backplate
    sky_plate = arr.copy()
    sky_grad_rows = np.zeros((TARGET_H, 3), dtype=np.float32)
    for y in range(TARGET_H):
        row_mask = mask_sky[y]
        if np.any(row_mask):
            # Take cooler/darker half (open sky, excluding bright clouds) as base sky color
            vals = arr[y, row_mask].astype(np.float32)
            lum_v = 0.299 * vals[:, 0] + 0.587 * vals[:, 1] + 0.114 * vals[:, 2]
            keep = lum_v <= np.percentile(lum_v, 52)
            sky_grad_rows[y] = np.median(vals[keep] if np.any(keep) else vals, axis=0)
        elif y > 0:
            sky_grad_rows[y] = sky_grad_rows[y - 1]
        else:
            sky_grad_rows[y] = np.array([64, 55, 143], dtype=np.float32)

    # Smooth row gradient vertically to eliminate banding jitter
    kernel = np.array([1, 2, 3, 2, 1], dtype=np.float32) / 9.0
    for c in range(3):
        sky_grad_rows[:, c] = np.convolve(np.pad(sky_grad_rows[:, c], 2, mode="edge"), kernel, mode="valid")
    for y in range(TARGET_H):
        sky_plate[y] = np.clip(sky_grad_rows[y], 0, 255).astype(np.uint8)

    # Cloud alpha: bright warm pink/peach/lavender wisps inside open sky (y < 0.34, excluding sun disc)
    sun_disc = ((xn - 0.583) ** 2 + ((yn - 0.365) * 1.777) ** 2) < 0.048 ** 2
    row_luma = 0.299 * sky_plate[..., 0] + 0.587 * sky_plate[..., 1] + 0.114 * sky_plate[..., 2]
    cloud_diff = np.abs(luma - row_luma) + np.maximum(0, r - sky_plate[..., 0]) * 0.65
    cloud_mask = mask_sky & (yn > 0.05) & (yn < 0.34) & (~sun_disc) & (cloud_diff > 28) & (r > 120)

    clouds_rgba = np.zeros((TARGET_H, TARGET_W, 4), dtype=np.uint8)
    clouds_rgba[cloud_mask, :3] = arr[cloud_mask]
    clouds_rgba[cloud_mask, 3] = 235

    # Save all assets
    _save_mask(mask_sky, MASK_DIR / "mask_sky.png")
    _save_mask(mask_water, MASK_DIR / "mask_water.png")
    _save_mask(mask_lanterns, MASK_DIR / "mask_lanterns.png")
    _save_mask(mask_mtn_far, MASK_DIR / "mask_mountains_far.png")
    _save_mask(mask_mtn_mid, MASK_DIR / "mask_mountains_mid.png")
    _save_mask(mask_foliage_pink, MASK_DIR / "mask_foliage_pink.png")
    Image.fromarray(sky_plate, mode="RGB").save(MASK_DIR / "sky_backplate.png")
    Image.fromarray(clouds_rgba, mode="RGBA").save(MASK_DIR / "clouds_extracted.png")

    # Save diagnostic overlay contact sheet
    _save_overlay_preview(
        arr,
        {
            "sky": mask_sky,
            "water": mask_water,
            "lanterns": mask_lanterns,
            "mountains_far": mask_mtn_far,
            "mountains_mid": mask_mtn_mid,
            "foliage_pink": mask_foliage_pink,
        },
        MASK_DIR / "mask_debug_overlay.png",
    )

    print("Saved masks & plates to:", MASK_DIR)
    for name, m in [
        ("sky", mask_sky),
        ("water", mask_water),
        ("lanterns", mask_lanterns),
        ("mtn_far", mask_mtn_far),
        ("mtn_mid", mask_mtn_mid),
        ("foliage_pink", mask_foliage_pink),
        ("clouds", cloud_mask),
    ]:
        print(f"  {name:14s}: {100.0 * m.mean():5.2f}% of frame ({int(m.sum())} px)")


if __name__ == "__main__":
    main()

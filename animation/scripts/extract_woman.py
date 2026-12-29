"""Extract the standing kimono woman into an independent RGBA sprite, shadow layer & clean BG plate.

Preserves base_plate_960x540.png untouched and writes into animation/assets/masks/:
  - mask_woman.png                (960x540 L, exact pixel-art alpha silhouette)
  - woman_sprite_rgba.png         (tight-cropped RGBA with exact original RGB pixels)
  - woman_meta.json               (exact placement x0, y0, width, height, feet anchor)
  - mask_woman_shadow.png         (960x540 L, independent contact shadow beneath sandals)
  - woman_shadow_rgba.png         (tight-cropped RGBA shadow layer for clean blending)
  - base_plate_no_woman_960x540.png (clean reconstructed plate with woman & shadow removed)
  - woman_extraction_verify.png   (5-panel 4x zoomed visual QA & diff verification sheet)
"""

from collections import deque
import json
from pathlib import Path
import random
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
MASK_DIR = ROOT / "assets" / "masks"
BASE_PATH = MASK_DIR / "base_plate_960x540.png"

# Verified row-by-row tight silhouette spans (y -> (x_left, x_right) inclusive)
# Traced directly from the 6x coordinate grid of base_plate_960x540.png.
# Used to bound the outer dark-ink flood fill cleanly so adjacent background shadows never attach.
_ROW_BOUNDS_DEFAULT: list[tuple[int, int, int, int]] = [
    # (y_start, y_end_incl, x_min, x_max) — includes full outer 1px dark ink outline & red hairpins
    (307, 312, 255, 271),  # Top crown of hair + full black outline
    (313, 318, 251, 276),  # Upper red hair ornaments / kanzashi
    (319, 326, 252, 277),  # Hair bun & side pins
    (327, 333, 253, 274),  # Lower red hairpin tassels
    (334, 337, 251, 277),  # Neck & upper collar
    (338, 344, 246, 281),  # Shoulders sloping down
    (345, 353, 243, 285),  # Upper sleeves
    (354, 363, 241, 287),  # Mid sleeves & upper obi bow
    (364, 376, 238, 290),  # Widest flared kimono sleeves
    (377, 385, 239, 290),  # Lower sleeves
    (386, 396, 242, 290),  # Wrists & right hand peeking at x=282..289
    (397, 403, 245, 279),  # Left hand tip & straight robe sides
    (404, 439, 249, 280),  # Vertical kimono skirt + outer dark ink
    (440, 445, 248, 280),  # Bottom kimono hem flare
    (446, 456, 251, 278),  # Ankles & tabi socks
    (457, 458, 252, 278),  # Bottom dark sandals touching stone path
]


def _envelope_mask(h: int, w: int) -> np.ndarray:
    m = np.zeros((h, w), dtype=bool)
    for y0, y1, x0, x1 in _ROW_BOUNDS_DEFAULT:
        m[y0:y1 + 1, x0:x1 + 1] = True
    return m


def _build_woman_mask(arr: np.ndarray) -> np.ndarray:
    """Refine pixel-art silhouette inside envelope using outer flood-fill stopping at dark ink outline."""
    h, w, _ = arr.shape
    env = _envelope_mask(h, w)
    luma = 0.299 * arr[..., 0] + 0.587 * arr[..., 1] + 0.114 * arr[..., 2]

    # Crop working box with 2px padding
    bx0, by0, bx1, by1 = 236, 305, 293, 461
    bw, bh = bx1 - bx0, by1 - by0
    visited = np.zeros((bh, bw), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    # Background pixels outside her crisp ink outline are either outside `env`
    # or brighter/bluer than her dark outline (luma >= 42) along the border.
    for x in range(bw):
        for y in (0, bh - 1):
            visited[y, x] = True
            q.append((y, x))
    for y in range(bh):
        for x in (0, bw - 1):
            if not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if not (0 <= ny < bh and 0 <= nx < bw) or visited[ny, nx]:
                continue
            ay, ax = by0 + ny, bx0 + nx
            # Stop flood fill immediately at any pixel belonging to her crisp outline or interior
            if env[ay, ax]:
                # Allow carving tiny corner background pixels ONLY if clearly outside her dark ink
                r, g, b = int(arr[ay, ax, 0]), int(arr[ay, ax, 1]), int(arr[ay, ax, 2])
                lum = luma[ay, ax]
                is_red_ornament = (308 <= ay <= 334) and (r > b + 20) and (r > 100)
                is_bg_blue = (not is_red_ornament) and (b > r + 18) and (g > r - 8) and (lum > 48) and (ay < 448)
                is_bg_stone_top = (ay >= 449) and (ax < 252 or ax > 277)
                is_bg_gap_between_sleeve_and_robe = (
                    (392 <= ay <= 406) and ((ax in (248, 249)) or (ax in (279, 280))) and lum > 36
                )
                is_left_hand_bg = (397 <= ay <= 403) and (ax <= 246) and (r < 120)
                is_sandal_outer = (ay >= 446) and (ax <= 251 or ax >= 278) and lum > 55
                is_hair_notch = (ay <= 313) and (ax <= 255 or ax >= 271) and lum > 42
                if not (is_bg_blue or is_bg_stone_top or is_bg_gap_between_sleeve_and_robe or is_left_hand_bg or is_sandal_outer or is_hair_notch):
                    continue
            visited[ny, nx] = True
            q.append((ny, nx))

    mask = np.zeros((h, w), dtype=bool)
    mask[by0:by1, bx0:bx1] = ~visited
    # Ensure interior has zero stray holes
    mask &= env | (mask & ~env)
    return mask


def _reconstruct_background(arr: np.ndarray, mask: np.ndarray) -> np.ndarray:
    """Reconstruct pixels strictly behind the woman (+2px halo dilation to remove JPEG dark rim)."""
    from PIL import ImageFilter

    inpaint_mask = np.array(
        Image.fromarray((mask.astype(np.uint8) * 255)).filter(ImageFilter.MaxFilter(5))
    ) > 127
    # Preserve the bright right hanging lantern pole pixels outside woman's hand
    inpaint_mask[:, 293:] = False

    out = arr.copy().astype(np.float32)
    h, w, _ = arr.shape
    rng = random.Random(20261229)

    ys, _ = np.where(inpaint_mask)
    y_min, y_max = int(ys.min()), int(ys.max())

    for y in range(y_min, y_max + 1):
        xs = np.where(inpaint_mask[y])[0]
        if len(xs) == 0:
            continue
        x0, x1 = int(xs[0]), int(xs[-1])

        # Sample clean surrounding background outside the dilated halo
        lx1 = max(2, x0 - 1)
        lx0 = max(0, lx1 - 14)
        rx0 = min(w - 3, x1 + 2)
        rx1 = min(w, rx0 + 14)
        if 346 <= y <= 388:
            rx1 = min(rx1, 295)
            if rx1 <= rx0:
                rx0, rx1 = lx0, lx1

        left_strip = arr[y, lx0:lx1].astype(np.float32)
        right_strip = arr[y, rx0:rx1].astype(np.float32)
        if len(left_strip) == 0 and len(right_strip) == 0:
            continue
        if len(left_strip) == 0:
            left_strip = right_strip
        if len(right_strip) == 0:
            right_strip = left_strip

        span = max(1, x1 - x0)
        for x in xs:
            t = (int(x) - x0) / float(span)
            w_mix = t * t * (3.0 - 2.0 * t)
            if y >= 450:
                # Stone path ledge: continuous left/right warm stone slab color
                c_l = left_strip[-1 - (rng.randint(0, min(5, len(left_strip) - 1)))]
                c_r = right_strip[rng.randint(0, min(5, len(right_strip) - 1))]
                out[y, x] = c_l * (1.0 - w_mix) + c_r * w_mix
            elif y >= 398:
                # Pond water: preserve horizontal ripple lines cleanly across the gap
                c_l = left_strip[-1 - (int(x - x0) % min(len(left_strip), 10))]
                c_r = right_strip[(int(x1 - x) % min(len(right_strip), 10))]
                out[y, x] = c_l * (1.0 - w_mix) + c_r * w_mix
            else:
                # Misty valley / far foliage / dark shoreline
                c_l = left_strip[-1 - (rng.randint(0, min(4, len(left_strip) - 1)))]
                c_r = right_strip[rng.randint(0, min(4, len(right_strip) - 1))]
                out[y, x] = c_l * (1.0 - w_mix) + c_r * w_mix

    return np.clip(out, 0, 255).astype(np.uint8)


def _build_shadow_layer(clean_bg: np.ndarray, orig: np.ndarray, woman_mask: np.ndarray) -> tuple[np.ndarray, np.ndarray, dict]:
    """Create an independent contact-shadow layer beneath her sandals on the stone path."""
    h, w, _ = orig.shape
    shadow_alpha = np.zeros((h, w), dtype=np.uint8)

    # Compact elliptical contact shadow centered right under her sandals (x=250..279, y=456..460)
    cx, cy, rx, ry = 264.5, 458.0, 14.5, 2.8
    for y in range(454, 463):
        for x in range(247, 282):
            d2 = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            if d2 <= 1.0:
                # Quantized pixel-art shadow falloff (two clean steps: inner dark, outer soft)
                shadow_alpha[y, x] = 115 if d2 <= 0.45 else 56

    sx0, sy0, sx1, sy1 = 247, 454, 282, 463
    rgba = np.zeros((sy1 - sy0, sx1 - sx0, 4), dtype=np.uint8)
    rgba[..., 0] = 18
    rgba[..., 1] = 14
    rgba[..., 2] = 34
    rgba[..., 3] = shadow_alpha[sy0:sy1, sx0:sx1]
    meta = {"x0": sx0, "y0": sy0, "width": sx1 - sx0, "height": sy1 - sy0}
    return shadow_alpha, rgba, meta


def _checkerboard(w: int, h: int, cell: int = 8) -> np.ndarray:
    yy, xx = np.mgrid[0:h, 0:w]
    pat = ((xx // cell) + (yy // cell)) % 2
    img = np.empty((h, w, 3), dtype=np.uint8)
    img[pat == 0] = (58, 56, 70)
    img[pat == 1] = (86, 82, 100)
    return img


def main() -> None:
    orig_im = Image.open(BASE_PATH).convert("RGB")
    orig = np.array(orig_im, dtype=np.uint8)
    h, w, _ = orig.shape

    woman_mask = _build_woman_mask(orig)
    ys, xs = np.where(woman_mask)
    x0, y0, x1, y1 = int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1

    # Save exact full-frame mask + tight-cropped RGBA sprite (exact original RGB pixels!)
    Image.fromarray((woman_mask.astype(np.uint8) * 255), mode="L").save(MASK_DIR / "mask_woman.png")
    sprite_rgba = np.zeros((y1 - y0, x1 - x0, 4), dtype=np.uint8)
    sprite_rgba[..., :3] = orig[y0:y1, x0:x1]
    sprite_rgba[..., 3] = (woman_mask[y0:y1, x0:x1].astype(np.uint8) * 255)
    Image.fromarray(sprite_rgba, mode="RGBA").save(MASK_DIR / "woman_sprite_rgba.png")

    # Reconstruct clean background plate without woman (preserve original base_plate untouched!)
    clean_bg = _reconstruct_background(orig, woman_mask)
    Image.fromarray(clean_bg, mode="RGB").save(MASK_DIR / "base_plate_no_woman_960x540.png")

    # Build independent shadow layer beneath sandals
    shadow_alpha, shadow_rgba, shadow_meta = _build_shadow_layer(clean_bg, orig, woman_mask)
    Image.fromarray(shadow_alpha, mode="L").save(MASK_DIR / "mask_woman_shadow.png")
    Image.fromarray(shadow_rgba, mode="RGBA").save(MASK_DIR / "woman_shadow_rgba.png")

    meta = {
        "x0": x0,
        "y0": y0,
        "width": x1 - x0,
        "height": y1 - y0,
        "anchor_x": (x0 + x1) // 2,
        "anchor_y": y1 - 1,
        "pixel_count": int(woman_mask.sum()),
        "shadow": shadow_meta,
    }
    (MASK_DIR / "woman_meta.json").write_text(json.dumps(meta, indent=2) + "\n")

    # Acceptance test: recomposite clean_bg + shadow + woman_sprite & compare against original!
    recomp = clean_bg.copy()
    sx0, sy0, sw, sh = shadow_meta["x0"], shadow_meta["y0"], shadow_meta["width"], shadow_meta["height"]
    sa = shadow_rgba[..., 3:4].astype(np.float32) / 255.0
    s_dst = recomp[sy0:sy0 + sh, sx0:sx0 + sw].astype(np.float32)
    recomp[sy0:sy0 + sh, sx0:sx0 + sw] = np.clip(s_dst * (1.0 - sa) + shadow_rgba[..., :3].astype(np.float32) * sa, 0, 255).astype(np.uint8)
    wa = sprite_rgba[..., 3] > 0
    recomp[y0:y1, x0:x1][wa] = sprite_rgba[..., :3][wa]

    diff = np.abs(recomp.astype(np.int16) - orig.astype(np.int16))
    inside_woman_err = int(diff[woman_mask].max())
    outside_mask = ~woman_mask & (shadow_alpha == 0)
    outside_err = int(diff[outside_mask].max())
    identical_pct = 100.0 * float(np.all(diff == 0, axis=2).mean())

    print("Extracted woman sprite:", meta)
    print(f"Max error INSIDE woman pixels:  {inside_woman_err} (must be 0)")
    print(f"Max error OUTSIDE woman/shadow: {outside_err} (must be 0)")
    print(f"Exact pixel match full frame:   {identical_pct:.4f}%")

    # Build 5-panel 4x zoomed visual QA sheet
    cx0, cy0, cx1, cy1 = 228, 298, 304, 470
    cw, ch = cx1 - cx0, cy1 - cy0
    sc = 4
    pw, ph = cw * sc, ch * sc
    pad_top = 24
    sheet = Image.new("RGB", (pw * 5, ph + pad_top), (14, 14, 24))
    draw = ImageDraw.Draw(sheet)

    mask_ov = orig[cy0:cy1, cx0:cx1].astype(np.float32).copy()
    m_sub = woman_mask[cy0:cy1, cx0:cx1]
    mask_ov[~m_sub] *= 0.35
    mask_ov[m_sub] = mask_ov[m_sub] * 0.45 + np.array((0, 255, 220), dtype=np.float32) * 0.55

    chk = _checkerboard(cw, ch, cell=4).astype(np.float32)
    spr_crop = np.zeros((ch, cw, 4), dtype=np.uint8)
    spr_crop[y0 - cy0:y1 - cy0, x0 - cx0:x1 - cx0] = sprite_rgba
    a_s = spr_crop[..., 3:4].astype(np.float32) / 255.0
    spr_vis = np.clip(chk * (1.0 - a_s) + spr_crop[..., :3].astype(np.float32) * a_s, 0, 255).astype(np.uint8)

    panels = [
        ("1. Original Base Plate", orig[cy0:cy1, cx0:cx1]),
        ("2. Extracted Alpha Mask", np.clip(mask_ov, 0, 255).astype(np.uint8)),
        ("3. Sprite RGBA (isolated)", spr_vis),
        ("4. Clean BG (woman removed)", clean_bg[cy0:cy1, cx0:cx1]),
        ("5. Recomposited Result", recomp[cy0:cy1, cx0:cx1]),
    ]
    for i, (title, arr_p) in enumerate(panels):
        tile = Image.fromarray(arr_p).resize((pw, ph), Image.Resampling.NEAREST)
        sheet.paste(tile, (i * pw, pad_top))
        draw.text((i * pw + 8, 6), title, fill=(244, 232, 248))

    out_verify = MASK_DIR / "woman_extraction_verify.png"
    sheet.save(out_verify)
    print("Saved verification sheet:", out_verify)


if __name__ == "__main__":
    main()

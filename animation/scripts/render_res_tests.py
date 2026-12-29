"""Render Phase 1 three-resolution pixel-art comparison tests (960x540, 1280x720, 1920x1080)."""

import sys
import time
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from sakura_v2.scene_v2 import render_sakura_sanctuary  # noqa: E402


def main() -> None:
    out_dir = ROOT / "output" / "phase1_tests"
    out_dir.mkdir(parents=True, exist_ok=True)

    configs = [
        ("A", 960, 540, "preview_A_960x540_to_1080p.png"),
        ("B", 1280, 720, "preview_B_1280x720_to_1080p.png"),
        ("C", 1920, 1080, "preview_C_1920x1080_native.png"),
    ]

    exported_1080: dict[str, Image.Image] = {}
    for label, w, h, filename in configs:
        t0 = time.perf_counter()
        native = render_sakura_sanctuary(w, h)
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        n_colors = len(np.unique(np.array(native).reshape(-1, 3), axis=0))

        if (w, h) != (1920, 1080):
            native.save(out_dir / f"native_{label}_{w}x{h}.png", format="PNG")
            final_img = native.resize((1920, 1080), resample=Image.Resampling.NEAREST)
        else:
            final_img = native

        out_path = out_dir / filename
        final_img.save(out_path, format="PNG")
        exported_1080[label] = final_img
        size_kb = out_path.stat().st_size / 1024.0
        print(f"Preview {label}: internal={w}x{h} -> 1920x1080 | {elapsed_ms:.1f} ms | colors={n_colors} | file={size_kb:.1f} KB | {out_path}")

    # Build 3-column zoomed pixel comparison crop focused on shrine + torii + visitors
    crop_box = (880, 440, 1460, 780)  # 580x340 region on the 1920x1080 exports
    cw, ch = crop_box[2] - crop_box[0], crop_box[3] - crop_box[1]
    sheet = Image.new("RGB", (cw * 3 + 20, ch + 34), (16, 16, 26))
    sdraw = ImageDraw.Draw(sheet)
    labels = [
        ("A", "A: 960x540 (2x integer NN)"),
        ("B", "B: 1280x720 (1.5x non-integer NN)"),
        ("C", "C: 1920x1080 (1x native)"),
    ]
    for i, (key, title) in enumerate(labels):
        crop = exported_1080[key].crop(crop_box)
        x0 = i * (cw + 10)
        sheet.paste(crop, (x0, 30))
        sdraw.text((x0 + 8, 9), title, fill=(244, 224, 200))
    cmp_path = out_dir / "zoom_comparison_shrine_and_visitors.png"
    sheet.save(cmp_path, format="PNG")
    print(f"Zoom comparison saved: {cmp_path}")


if __name__ == "__main__":
    main()

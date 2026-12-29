"""Stream 60 FPS Sakura Shrine frames directly from SakuraLiveEngine to H.264 MP4 via AVFoundation."""

import argparse
from pathlib import Path
import subprocess
import sys
import time
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = ROOT.parent
sys.path.insert(0, str(ROOT / "src"))

from sakura_live.compositor import SakuraLiveEngine  # noqa: E402
from sakura_live.config import INTERNAL_H, INTERNAL_W  # noqa: E402

SWIFT_ENCODER = ROOT / "scripts" / "encode_mp4.swift"
DEFAULT_OUT = REPO_ROOT / "public" / "media" / "sakura-shrine-cycle.mp4"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--fps", type=int, default=60)
    parser.add_argument("--duration", type=float, default=24.0, help="Full 7-stage cycle seconds")
    parser.add_argument("--bitrate", type=int, default=2_400_000, help="Average H.264 bps")
    parser.add_argument("--out", type=str, default=str(DEFAULT_OUT))
    args = parser.parse_args()

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    total_frames = int(round(args.fps * args.duration))

    eng = SakuraLiveEngine()
    eng.time.set_phase(0.0)
    eng.time.cycle_duration_s = args.duration
    eng.time.paused = False
    # Scale spirit transformation smoothly so it plays cleanly inside the Night window
    eng.spirit.duration_s = max(2.5, args.duration * 0.14)
    eng.spirit.auto_enabled = True

    # Preallocated BGRA buffer for CoreVideo pixel format
    bgra = np.empty((INTERNAL_H, INTERNAL_W, 4), dtype=np.uint8)
    bgra[..., 3] = 255

    cmd = [
        "swift",
        "-module-cache-path",
        "/tmp/clang-cache",
        str(SWIFT_ENCODER),
        str(out_path),
        str(INTERNAL_W),
        str(INTERNAL_H),
        str(args.fps),
        str(args.bitrate),
    ]
    print(f"Encoding {total_frames} frames @ {args.fps} fps ({INTERNAL_W}x{INTERNAL_H}, {args.bitrate / 1e6:.1f} Mbps)...")
    t0 = time.perf_counter()
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    assert proc.stdin is not None
    try:
        dt = 1.0 / args.fps
        for i in range(total_frames):
            rgb = eng.render_rgb()
            bgra[..., 0] = rgb[..., 2]
            bgra[..., 1] = rgb[..., 1]
            bgra[..., 2] = rgb[..., 0]
            proc.stdin.write(bgra.tobytes())
            eng.step(dt)
            if (i + 1) % (args.fps * 4) == 0:
                print(f"  {i + 1}/{total_frames} frames streamed ({time.perf_counter() - t0:.1f}s)")
    finally:
        proc.stdin.close()

    rc = proc.wait()
    if rc != 0:
        raise RuntimeError(f"Swift encoder failed with exit code {rc}")
    size_mb = out_path.stat().st_size / (1024 * 1024)
    print(f"Done in {time.perf_counter() - t0:.1f}s -> {out_path} ({size_mb:.2f} MB)")


if __name__ == "__main__":
    main()

"""Stream a seamless, stateless 45s 60 FPS Sakura Shrine MP4 from one global clock t."""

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

FPS = 60
DURATION_S = 45.0
TOTAL_FRAMES = int(round(FPS * DURATION_S))  # 2700


def encode_cycle(out_path: Path, bitrate: int) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    eng = SakuraLiveEngine()
    eng.time.cycle_duration_s = DURATION_S
    eng.time.paused = False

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
        str(FPS),
        str(bitrate),
    ]
    print(f"Encoding {TOTAL_FRAMES} seamless frames @ {FPS} fps ({INTERNAL_W}x{INTERNAL_H}, {bitrate / 1e6:.1f} Mbps)...")
    t0 = time.perf_counter()
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    assert proc.stdin is not None

    spirit_start_observed: int | None = None
    spirit_end_observed: int | None = None

    try:
        for i in range(TOTAL_FRAMES):
            t = i / FPS
            eng.evaluate_at_time(t, period_s=DURATION_S)

            if eng._spirit_state.active and spirit_start_observed is None:
                spirit_start_observed = i
            if spirit_start_observed is not None and not eng._spirit_state.active and spirit_end_observed is None:
                spirit_end_observed = i

            rgb = eng.render_rgb()
            bgra[..., 0] = rgb[..., 2]
            bgra[..., 1] = rgb[..., 1]
            bgra[..., 2] = rgb[..., 0]
            proc.stdin.write(bgra.tobytes())

            if (i + 1) % (FPS * 5) == 0:
                print(f"  {i + 1}/{TOTAL_FRAMES} frames streamed ({time.perf_counter() - t0:.1f}s)")
    finally:
        proc.stdin.close()

    rc = proc.wait()
    if rc != 0:
        raise RuntimeError(f"Swift encoder failed with exit code {rc}")

    size_bytes = out_path.stat().st_size
    size_mb = size_bytes / (1024 * 1024)
    print(f"SPIRIT_FRAMES: start={spirit_start_observed}, end={spirit_end_observed}")
    print(f"Done in {time.perf_counter() - t0:.1f}s -> {out_path} ({size_mb:.2f} MB / {size_bytes} bytes)")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--bitrate", type=int, default=2_600_000, help="Average H.264 bps")
    parser.add_argument("--out", type=str, default=str(DEFAULT_OUT))
    args = parser.parse_args()
    encode_cycle(Path(args.out), args.bitrate)


if __name__ == "__main__":
    main()

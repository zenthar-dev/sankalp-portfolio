"""Central configuration defaults for the live Sakura Shrine environment."""

from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MASK_DIR = ROOT / "assets" / "masks"
PREVIEW_OUT_DIR = ROOT / "output" / "live_previews"

# Internal working resolution (2x integer nearest-neighbor -> 1920x1080)
INTERNAL_W = 960
INTERNAL_H = 540
DISPLAY_SCALE = 2
TARGET_FPS = 60

# Shared day-to-night cycle defaults
DEFAULT_CYCLE_DURATION_S = 120.0   # Configurable full Morning -> Dawn -> Morning cycle
INITIAL_CYCLE_T = 0.50             # Start at Pink Twilight (exact match to supplied artwork!)

# Default live system parameters
DEFAULT_SPEED = 1.0
DEFAULT_WIND = 1.0
DEFAULT_PETAL_DENSITY = 1.0
DEFAULT_WATER_STRENGTH = 1.0
DEFAULT_CLOUD_SPEED = 1.0

# Base particle counts scaled by petal_density slider
MAX_PETALS_AIR = 170
MAX_PETALS_WATER = 42
MAX_RIPPLES = 32
STAR_COUNT = 104
SEED = 20261228

# Named quick-select stages in chronological order (phase in [0.0, 1.0))
TIME_STAGES: list[tuple[str, float]] = [
    ("Morning", 0.00),
    ("Afternoon", 0.17),
    ("Golden Sunset", 0.36),
    ("Pink Twilight", 0.50),
    ("Blue Hour", 0.62),
    ("Night", 0.76),
    ("Dawn", 0.92),
]

# Known lantern/reflection horizontal centers (normalized x, water top y, water bot y, half-width px)
LANTERN_REFLECTIONS: list[tuple[float, float, float, int]] = [
    (0.088, 0.785, 0.88, 8),
    (0.160, 0.785, 0.90, 6),
    (0.220, 0.785, 0.88, 5),
    (0.382, 0.740, 0.85, 4),
    (0.456, 0.735, 0.84, 4),
    (0.518, 0.735, 0.85, 4),
    (0.605, 0.750, 0.89, 5),
    (0.718, 0.770, 0.95, 7),
    (0.785, 0.780, 0.96, 8),
    (0.952, 0.800, 0.92, 6),
]

"""Configuration constants for the Sakura Shrine 16-bit pixel-art animation pipeline."""

MASTER_WIDTH = 840    # 21:9 internal pixel-art resolution
MASTER_HEIGHT = 360
SAFE_16_9_WIDTH = 640
SAFE_16_9_X0 = (MASTER_WIDTH - SAFE_16_9_WIDTH) // 2  # 100
SAFE_16_9_X1 = SAFE_16_9_X0 + SAFE_16_9_WIDTH        # 740

UPSCALE_FACTOR = 3    # 2520 x 1080 nearest-neighbor export
FPS = 30
SEED = 20261224
HORIZON_Y = 206

# Animation defaults
CINEMATIC_DURATION_S = 48.0   # Version A: sunset -> twilight -> blue hour -> early night -> night
AMBIENT_LOOP_S = 16.0         # Version B: seamless twilight/night ambient loop
PREVIEW_FPS = 12              # Lightweight GIF/WebP preview frame rate
PREVIEW_DURATION_S = 8.0      # Compressed full-cycle preview length

# Particle counts by depth layer
PETALS_FAR = 42
PETALS_MID = 56
PETALS_NEAR = 24
PETALS_WATER = 26
STAR_COUNT = 78

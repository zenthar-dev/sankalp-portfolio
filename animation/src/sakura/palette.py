"""16-bit color palettes, Bayer dithering, and 5-stage sunset-to-night ramps."""

import numpy as np

RGB = tuple[int, int, int]

BAYER_4X4 = (
    np.array(
        [
            [0, 8, 2, 10],
            [12, 4, 14, 6],
            [3, 11, 1, 9],
            [15, 7, 13, 5],
        ],
        dtype=np.float32,
    )
    / 16.0
)

# Reference B signature palette (Stage 2 Pink Twilight baseline)
SKY_REF: list[RGB] = [
    (74, 72, 120),
    (112, 102, 152),
    (164, 138, 174),
    (226, 174, 172),
    (248, 206, 182),
]

CLOUD_SHADOW: RGB = (118, 106, 154)
CLOUD_MID: RGB = (176, 146, 176)
CLOUD_LIGHT: RGB = (244, 198, 184)

# Pale hazy city skyline & mist
CITY_FAR: RGB = (188, 192, 224)
CITY_MID: RGB = (158, 166, 204)
CITY_NEAR: RGB = (132, 142, 186)
CITY_WINDOW: RGB = (255, 240, 210)
MIST_HAZE: RGB = (168, 174, 212)

# Deep indigo-navy architecture (pagoda, bridge, lantern posts)
NAVY_DEEP: RGB = (16, 18, 42)
NAVY_DARK: RGB = (26, 32, 68)
NAVY_MID: RGB = (42, 54, 104)
NAVY_LIGHT: RGB = (68, 86, 142)
NAVY_RIM: RGB = (138, 148, 196)

# Stone stairs, bridge & shoreline
STONE_DARK: RGB = (42, 46, 78)
STONE_MID: RGB = (86, 94, 128)
STONE_LIGHT: RGB = (142, 148, 178)
STONE_BRIGHT: RGB = (196, 198, 218)

# Sakura bark & micro-pixel blossom clusters
BARK_DARK: RGB = (18, 16, 40)
BARK_MID: RGB = (36, 30, 66)
BARK_RIM: RGB = (84, 62, 102)

SAKURA_DEEP: RGB = (116, 54, 98)
SAKURA_MID: RGB = (184, 92, 138)
SAKURA_LIGHT: RGB = (234, 146, 178)
SAKURA_BRIGHT: RGB = (255, 204, 216)

# Lush foliage & flowers
LEAF_DEEP: RGB = (18, 30, 48)
LEAF_DARK: RGB = (28, 48, 66)
LEAF_MID: RGB = (44, 74, 84)
LEAF_LIGHT: RGB = (76, 112, 104)
FLOWER_RED: RGB = (224, 74, 72)
FLOWER_PINK: RGB = (246, 142, 164)
FLOWER_BLUE: RGB = (174, 202, 246)

# Warm glowing lanterns (red-orange outer -> amber -> bright yellow-white core)
LANTERN_FRAME: RGB = (22, 16, 36)
LANTERN_RED: RGB = (196, 44, 34)
LANTERN_ORANGE: RGB = (244, 112, 42)
LANTERN_GOLD: RGB = (255, 196, 86)
LANTERN_WHITE: RGB = (255, 242, 196)


def lerp_rgb(c0: RGB, c1: RGB, t: float) -> RGB:
    """Linearly interpolate two RGB tuples with clamping."""
    t = max(0.0, min(1.0, t))
    return (
        int(round(c0[0] + (c1[0] - c0[0]) * t)),
        int(round(c0[1] + (c1[1] - c0[1]) * t)),
        int(round(c0[2] + (c1[2] - c0[2]) * t)),
    )


def dithered_vertical_gradient(width: int, height: int, stops: list[RGB]) -> np.ndarray:
    """Create a 16-bit Bayer-dithered vertical gradient (H, W, 3) uint8 array."""
    arr = np.zeros((height, width, 3), dtype=np.uint8)
    n_seg = len(stops) - 1
    bayer_tiled = np.tile(BAYER_4X4, (height // 4 + 1, width // 4 + 1))[:height, :width]
    for y in range(height):
        pos = (y / max(1, height - 1)) * n_seg
        idx = min(n_seg - 1, int(pos))
        frac = pos - idx
        c0 = np.array(stops[idx], dtype=np.uint8)
        c1 = np.array(stops[idx + 1], dtype=np.uint8)
        mask = (frac > bayer_tiled[y]).astype(np.uint8)[:, None]
        arr[y] = mask * c1 + (1 - mask) * c0
    return arr

"""Controlled 48-color retro 16-bit pixel-art palette for Sakura Shrine (Stage 1-2 Sunset/Twilight)."""

RGB = tuple[int, int, int]

# Sky ramp (6 bands: dusty indigo-plum -> lavender -> mauve -> coral-rose -> peach -> golden apricot)
SKY_0: RGB = (46, 40, 78)
SKY_1: RGB = (76, 62, 108)
SKY_2: RGB = (122, 86, 126)
SKY_3: RGB = (178, 110, 128)
SKY_4: RGB = (228, 152, 122)
SKY_5: RGB = (248, 200, 138)
SKY_RAMP: list[RGB] = [SKY_0, SKY_1, SKY_2, SKY_3, SKY_4, SKY_5]

# Clouds (3-tone sculpted pixel puffs)
CLOUD_SHD: RGB = (108, 78, 118)
CLOUD_MID: RGB = (182, 126, 134)
CLOUD_LIT: RGB = (250, 208, 158)

# Mountains (3 atmospheric depth bands + distant snow/rim highlight)
MTN_FAR_LIT: RGB = (146, 122, 158)
MTN_FAR: RGB = (104, 88, 130)
MTN_MID: RGB = (72, 66, 106)
MTN_MID_RIM: RGB = (124, 98, 132)
MTN_NEAR: RGB = (46, 52, 78)
MTN_NEAR_RIM: RGB = (68, 74, 98)

# Ground, moss, grass & foliage (natural greens tinted by warm dusk)
GRASS_DARK: RGB = (30, 46, 48)
GRASS_MID: RGB = (48, 72, 62)
GRASS_LIGHT: RGB = (76, 106, 74)
GRASS_HIGH: RGB = (114, 138, 86)

# Earth path & stone masonry
STONE_DARK: RGB = (50, 52, 68)
STONE_MID: RGB = (88, 88, 104)
STONE_LIGHT: RGB = (138, 130, 138)
STONE_HIGH: RGB = (186, 168, 158)

# Shrine architecture: weathered dark slate roof tiles, cypress wood, vermilion lacquer, cream plaster
ROOF_DARK: RGB = (34, 34, 52)
ROOF_MID: RGB = (54, 56, 78)
ROOF_LIGHT: RGB = (84, 86, 110)
ROOF_RIM: RGB = (144, 118, 126)

WOOD_DARK: RGB = (58, 36, 36)
WOOD_MID: RGB = (96, 58, 48)
WOOD_LIGHT: RGB = (138, 86, 62)

VERMILION_DARK: RGB = (114, 36, 42)
VERMILION_MID: RGB = (176, 56, 54)
VERMILION_LIGHT: RGB = (224, 94, 70)

PLASTER_SHD: RGB = (178, 156, 148)
PLASTER_LIT: RGB = (232, 206, 184)

# Sakura bark (warm dark cedar-brown) & 4-tone blossom cluster ramp
BARK_DARK: RGB = (44, 28, 36)
BARK_MID: RGB = (76, 48, 52)
BARK_LIGHT: RGB = (118, 74, 68)

SAKURA_SHD: RGB = (136, 66, 98)
SAKURA_MID: RGB = (196, 104, 134)
SAKURA_LIGHT: RGB = (238, 154, 174)
SAKURA_HIGH: RGB = (254, 212, 214)

# Lantern glow & brass finials
GOLD_DARK: RGB = (196, 114, 48)
GOLD_MID: RGB = (244, 174, 66)
GOLD_CORE: RGB = (255, 238, 166)

# Calm water palette tint & accents
WATER_DEEP: RGB = (42, 54, 84)
WATER_MID: RGB = (68, 82, 114)
WATER_LIGHT: RGB = (118, 120, 148)
WATER_RIPPLE: RGB = (236, 194, 168)

# Sprite accents (clothing variety for visitors)
SPRITE_OUTLINE: RGB = (28, 22, 34)
SKIN: RGB = (234, 186, 156)
HAIR_DARK: RGB = (38, 28, 42)
OUTFIT_NAVY: RGB = (48, 66, 116)
OUTFIT_CREAM: RGB = (226, 208, 186)
OUTFIT_TEAL: RGB = (58, 112, 106)
OUTFIT_PLUM: RGB = (128, 64, 96)

# Collect strictly controlled palette list (for verification/reporting)
MASTER_PALETTE: list[RGB] = sorted(
    {
        SKY_0, SKY_1, SKY_2, SKY_3, SKY_4, SKY_5,
        CLOUD_SHD, CLOUD_MID, CLOUD_LIT,
        MTN_FAR_LIT, MTN_FAR, MTN_MID, MTN_MID_RIM, MTN_NEAR, MTN_NEAR_RIM,
        GRASS_DARK, GRASS_MID, GRASS_LIGHT, GRASS_HIGH,
        STONE_DARK, STONE_MID, STONE_LIGHT, STONE_HIGH,
        ROOF_DARK, ROOF_MID, ROOF_LIGHT, ROOF_RIM,
        WOOD_DARK, WOOD_MID, WOOD_LIGHT,
        VERMILION_DARK, VERMILION_MID, VERMILION_LIGHT,
        PLASTER_SHD, PLASTER_LIT,
        BARK_DARK, BARK_MID, BARK_LIGHT,
        SAKURA_SHD, SAKURA_MID, SAKURA_LIGHT, SAKURA_HIGH,
        GOLD_DARK, GOLD_MID, GOLD_CORE,
        WATER_DEEP, WATER_MID, WATER_LIGHT, WATER_RIPPLE,
        SPRITE_OUTLINE, SKIN, HAIR_DARK, OUTFIT_NAVY, OUTFIT_CREAM, OUTFIT_TEAL, OUTFIT_PLUM,
    }
)

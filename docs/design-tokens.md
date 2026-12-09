# Design Tokens & Comic-Night Theme Guide

The visual system is a **dark-only, vivid comic cover at night** shared across CSS
(`src/styles/tokens.css`) and Phaser / JavaScript (`src/config/theme.js`).

---

## Palette & Roles

| CSS Token | JS Key (`theme.js`) | Hex | Role |
|---|---|---|---|
| `--color-night` | `colors.night` / `colorsNum.night` | `#0A1030` | Main background (`--color-bg`) |
| `--color-skyline-far` | `colors.skylineFar` / `colorsNum.skylineFar` | `#121A4A` | Distant skyline & panel surface (`--color-surface`) |
| `--color-skyline-near` | `colors.skylineNear` / `colorsNum.skylineNear` | `#1B2766` | Closer skyline & raised surface (`--color-surface-raised`) |
| `--color-red` | `colors.red` / `colorsNum.red` | `#E5202E` | **Lead accent:** hero red, primary buttons, danger |
| `--color-blue` | `colors.blue` / `colorsNum.blue` | `#1E4BD8` | **Supporting accent:** hero blue, secondary controls, UI frames |
| `--color-paper` | `colors.paper` / `colorsNum.paper` | `#F5F1E8` | **Readable text & comic paper** (`--color-text`, captions, speech panels) |
| `--color-ink` | `colors.ink` / `colorsNum.ink` | `#07080F` | **Outlines & shadows** (`--color-border`, `--outline-color`, `--shadow-comic`) |
| `--color-burst` | `colors.burst` / `colorsNum.burst` | `#FFD23F` | **Sparingly:** sound-effect starbursts, focus rings, high-contrast badges |

### Comic styling tokens
- `--outline-width` (`3px`) and `--outline-color` (`var(--color-ink)`): bold comic panel borders.
- `--shadow-comic` (`4px 4px 0 var(--color-ink)`): crisp hard offset shadow with zero blur.
- `--halftone-dot`: subtle radial-gradient dot pattern usable at low opacity on surfaces.
- `--panel-clip` and `--burst-clip`: `clip-path` polygons for angled panels and sound-effect bursts.

---

## Contrast Notes

Run `npm run check:contrast` anytime to print WCAG contrast ratios against `--color-night`,
`--color-skyline-far`, and `--color-skyline-near` (plus `--color-burst` against night and ink).

- **Body & small text:** Always use `--color-paper` (`--color-text`) or `--color-text-muted`
  (`rgba(245, 241, 232, 0.72)`). Both comfortably exceed WCAG AA `4.5:1` across all three
  night-blue background layers.
- **`--color-red` (`#E5202E`) and `--color-blue` (`#1E4BD8`):** Both are saturated comic hues
  against dark blue and fall below `4.5:1` for small text on night surfaces (`#1E4BD8` also sits
  below `3.0:1` on dark blues). Use `--color-red` and `--color-blue` as solid fills paired with
  `--color-paper` text, or for frames, strokes, and UI blocks — **not** as raw body text on dark
  night backgrounds.
- **`--color-burst` (`#FFD23F`):** Achieves very high contrast against both `#0A1030` and `#07080F`
  (`> 12:1`), making it ideal for sound-effect callouts on ink/night and keyboard focus outlines.

---

## Keeping `tokens.css` and `theme.js` in Sync

`src/styles/tokens.css` is the CSS single source of truth, and `src/config/theme.js` mirrors all 8
core colors as hex strings (`colors`) and Phaser numeric literals (`colorsNum`).

### How to change a token safely
1. Update the hex value in `src/styles/tokens.css` (and update `--color-text-muted` / `--halftone-dot`
   if `--color-paper` changes).
2. Update both `colors` and `colorsNum` in `src/config/theme.js`.
3. Run `npm run check:tokens` — exits non-zero if `tokens.css`, `colors`, or `colorsNum` diverge
   (also enforced in CI).
4. Run `npm run check:contrast` — verify foreground/background ratios stay within policy.
5. Inspect `/design-check` locally (`npm run dev`) to review swatches, comic shapes, and tiers.

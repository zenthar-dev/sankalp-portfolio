# Asset Guidelines

Rules for managing assets in this project. Read before adding any file to `public/`.

---

## Core rule: `public/` is for small files only

The `public/` folder is committed to Git and deployed to Vercel.
**Never put large files here.** Large assets must live on external CDNs.

| Type | Threshold | Where it goes |
|------|-----------|---------------|
| Images (web-ready) | < 200 KB each | `public/images/` |
| Fonts (WOFF2 only) | < 100 KB each | `public/fonts/` |
| Short UI audio clips | < 500 KB | `public/audio/` |
| `.glb` models (placeholder / very low-poly) | < 500 KB | `public/models/` |
| **High-res images, videos, production 3-D** | Any size | External CDN (see below) |

---

## External CDN — where large assets go

| Asset type | Recommended service |
|------------|-------------------|
| Images (high-res, generated OG) | Cloudinary (free tier: 25 GB storage) |
| Video (intro animations, demo recordings) | YouTube (unlisted) or Vimeo (free tier) |
| Large audio | Cloudflare R2 (free tier: 10 GB) or Cloudinary |
| High-poly 3-D models, HDR maps | Cloudflare R2 |
| PSD / Blender source files | Git LFS or Dropbox — never in this repo |

---

## Image format rules

- **Always export WebP** (primary format). Provide AVIF as a bonus where tooling supports it.
- Use Next.js `<Image>` component for all in-app images — it handles lazy loading and format negotiation automatically.
- Never commit raw PNGs or JPEGs exported directly from design tools.
- Naming: `descriptive-lowercase-kebab-case.webp` (e.g. `hero-skyline-night.webp`).

## Audio rules

- Format: MP3 or OGG for broad browser support. Prefer OGG for smaller files.
- Short UI sounds (< 2 s) can go in `public/audio/`.
- Background / ambient tracks must be on an external CDN and streamed, not downloaded.
- All audio must be opt-in (never autoplay without user gesture). The `enableSound` feature flag controls this.

## Font rules

- Self-host only WOFF2 (drop WOFF, TTF, EOT).
- Subset fonts to the characters actually used (use `pyftsubset` or Fonttools).
- Declare fonts via `@font-face` in CSS; use `font-display: swap`.

## 3-D model rules

- Low-poly placeholder models (for layout testing) may live in `public/models/`.
- Production models go to Cloudflare R2 and are fetched at runtime.
- Always DRACO-compress `.glb` files before deploying.

---

## What NOT to commit

- Raw source files: `*.psd`, `*.blend`, `*.ai`, `*.mov`, `*.aep`
- Unoptimized images: `*.png` exported from Figma at 3×, etc.
- Video files of any kind

The `.gitignore` already blocks these extensions.

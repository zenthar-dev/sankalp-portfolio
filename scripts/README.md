# scripts/

One-off utility scripts live here (Node.js or shell).

## Status
⏳ **Empty** — no scripts yet.

## Examples of scripts to add later
| Script | Purpose |
|--------|---------|
| `generate-og-images.js` | Generate Open Graph cover images for each project |
| `optimize-images.js` | Batch-convert images to WebP/AVIF |
| `seed-content.js` | Pull data from a future CMS and write to `src/content/` |
| `check-links.js` | Crawl the built site and report broken links |

## Usage convention
Run scripts directly with Node:
```bash
node scripts/my-script.js
```
Or add them as `npm run` entries in `package.json` if used frequently.

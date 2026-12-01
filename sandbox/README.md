# sandbox/

This folder is a **throwaway experiment space**. Nothing in here is imported by the app.

Use it to try ideas, spike prototypes, test libraries, or explore animation concepts
before committing them to `src/`.

## Rules
- Files here are **never** imported by `src/` or referenced in `package.json` scripts.
- Do not commit secrets or `.env` files here.
- Clean it up periodically — it won't be deployed, but it clutters the repo.

## Suggested structure (as needed)
```
sandbox/
├── gsap-playground/
├── three-js-spike/
├── css-experiments/
└── ...
```

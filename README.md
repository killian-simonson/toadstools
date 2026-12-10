# Bingod

Static web app for Scrabble-style study against a bundled **NWL2023** word list (Check / Bingod / Hooker).

No Node server is required to use the site. Open the files under `docs/` via any static host (or GitHub Pages).

## GitHub Pages

Expected URL (project site):

`https://killian-simonson.github.io/Bingod/`

Enable Pages:

1. Repo **Settings** → **Pages**
2. **Build and deployment** → Source: **Deploy from a branch**
3. Branch: **`main`** / folder: **`/docs`**
4. Save, wait a minute, then open the URL above (hard-refresh if needed)

The site uses **relative** asset paths so it works under `/Bingod/`.

## Local preview (optional)

From this repo:

```bash
cd docs
python3 -m http.server 8787
```

Then open http://127.0.0.1:8787

Or open `docs/index.html` only if your browser allows local `fetch` of JSON (many block `file://`; prefer a tiny static server).

## Features

- **Check** — ≤15-letter NWL validity, collapsed lightly cleaned NWL definition
- **Bingod** — 7-tile bingo finder (blanks; all distinct 8/9 board-letter placements)  
- **Hooker** — front / back / front+back hooks  

## Word list note

A copy of **NWL2023** word forms (and gloss text used for definitions) is bundled under `docs/` as JSON for offline static use (`bingo-index.json`, `nwl-words.json`, `nwl-defs.json`). This repository does **not** assert licensing rights beyond redistribution of that bundled data for personal/study use of this app. Verify NWL licensing yourself before any commercial or public-distribution claims.

Source text used to build indexes also lives in `data/NWL2023.txt` for rebuilds:

```bash
python3 scripts/build_index.py
# then copy public outputs into docs/ if you rebuild from the private layout
```

In this public repo, rebuild scripts write to `docs/` (see `scripts/build_index.py`).

## Privacy

The original development copy remains private locally as `Bingod`. This public **Bingod** GitHub repo is meant for GitHub Pages publishing.

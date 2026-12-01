# Unbiased Trading: homepage directions

Design work for Mounir's personal-brand site (unbiasedtrading.info): hero explorations and five built-out homepage directions, with a live switcher.

**Live site:** https://designerdxx.github.io/unbiased-trading-site/
Use keys **1–5**, or the small panel bottom-right, to switch between the five directions.

| Key | Direction | Idea |
| --- | --- | --- |
| 1 | A · Terminal Calm | `whoami` intro, a calm ASCII candle tape; click the chart for random market events |
| 2 | D · Working paper | The homepage as page one of a quant research paper |
| 3 | E · Graph paper | An equity curve made of square cells that react to the cursor (after craft.wild.as) |
| 4 | G · macOS terminal | A frosted Terminal window on a desktop wallpaper, with a boot screen |
| 5 | H · Character grid | The whole page as one monospace grid, with extruded ASCII candles (after ertdfgcvb.xyz) |

## What's here
- `site/`: the working website (Vite + React shell, DialKit switcher, one static page per direction). See [`site/README.md`](site/README.md).
  - `site/public/variants/<key>/`: each direction's page and its motion script.
  - `site/tools/source/`: the design-canvas artboards the pages were built from.
- `brief/`, `PRODUCT.md`, `DESIGN.md`: the brief and the design context.
- `index.html`, `a/`, `b/`, `c/`, `shared/`, `shots/`: round 1 hero directions (A, B, C) and their renders.
- `research/moodboard.md`: references and notes. The reference screenshots stay local and aren't in this repo.

## Run it locally
```
cd site
npm install
npm run dev        # http://localhost:4477
```

## Not real yet
- Content is placeholder: stats are sample figures, video and post titles are dummy, "worked with" is to confirm, and internal links go nowhere.
- The portrait is a stock placeholder (see `shared/img/PROVENANCE.md`); G's wallpaper photo still needs its licence confirmed.
- Desktop layouts only; narrow screens get the 1440 design scaled down.
- All charts are synthetic. Nothing here is investment advice.

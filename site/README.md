# Unbiased Trading — homepage variants

Five built-out homepage directions for Mounir's site, with a subtle switcher.

```
npm install
npm run dev        # http://localhost:4477
npm run build      # static build in dist/
```

## Switching variants
- **Keys 1–5** (A, D, E, G, H), from anywhere on the page.
- **DialKit panel**: the small icon bottom-right. Variant, accent colour (Custom → On), motion on/off, speed and Replay.
- **Link a variant directly** with the hash: `/#a`, `/#d`, `/#e`, `/#g`, `/#h`.

| Key | Variant | Hero motion (after its reference) |
| --- | --- | --- |
| 1 · `a` | Terminal Calm | `whoami` types, name decodes, candles draw in; then new candles form (wick first, body springs and settles) and the chart glides left (Ambroise, Helio). Hover light trails the cursor; portrait hover reveals the photo. Audited against the 12 principles: `tools/A-motion-audit.md` |
| 2 · `d` | Working paper | Name decodes once, text fades up, the chart draws like a plot; then it lives as a tape: a new candle forms every ~4s, the chart glides left, today's close breathes (karpathy.ai restraint) |
| 3 · `e` | Graph paper | Cell mass assembles, then the cells move freely: they hop along the grid, ripple through a flow field and some wander off on their own. Cells near the cursor get dragged along and spring back; click sends a shockwave (craft.wild.as) |
| 4 · `g` | macOS terminal | Terminal window opens, a real-feeling session types `whoami`, `cat`, `plot`, `open` |
| 5 · `h` | Character grid | ASCII builds in by density, text columns decode, candles breathe and slowly turn; click the hero for a new scene (ertdfgcvb.xyz) |

Every variant: sections fade up on scroll; `prefers-reduced-motion` and motion-off show the final static design.
Every link, button, card and field has hover, press and keyboard-focus states in its variant's own idiom (`tools/HOVER-BRIEF.md`);
hovers only apply on devices with a mouse, and nothing that isn't clickable reacts.

## Structure
- `src/App.jsx` — shell: DialKit panel, variant frame (crossfade), keys, URL hash.
- `public/variants/<key>/index.html` — each variant page (generated from the design canvas by `tools/convert.py`), `hero.js` — its motion.
- `public/variants/shared/runtime.js` — scaling (pages are 1440px designs, zoomed down on narrower screens), settings from the shell, motion helpers.
- `tools/source/*.dc.html` — the canvas artboards the pages came from.

## Not real yet
- Desktop layouts only (narrow screens get the 1440 design scaled down); no mobile layouts.
- Placeholder content: stats are sample figures, video and post titles are dummy, "worked with" is to confirm,
  the about photo is a stock placeholder, links point to `#`. All charts are synthetic.
- G's wallpaper is a user-supplied photo; confirm its licence before launch. Tool logos come from Simple Icons.
- Re-running `tools/convert.py` overwrites a variant's `index.html` (A and G add hook ids by hand in theirs).

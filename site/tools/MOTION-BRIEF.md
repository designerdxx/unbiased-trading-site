# Hero motion brief (shared by all five variant builders)

Site: `~/Claude/Projects/UnbiasedTrading/site/` (Vite + React shell; variants are static pages in `public/variants/<key>/`).
Dev server is already running: `http://localhost:4477/` (shell) and `http://localhost:4477/variants/<key>/index.html` (a page on its own).

## Your scope
- Write the variant's motion in `public/variants/<key>/hero.js` (plain JS, no libraries, no build step).
- You may add ids / data attributes / small wrapper spans to `public/variants/<key>/index.html` when the script needs hooks,
  but the page's static look must stay exactly as it is (it's the approved design). The END STATE of every animation = the current static page.
- Don't touch other variants, `shared/runtime.js` or `src/`.

## Runtime (already loaded before hero.js): `window.UT`
- `UT.ready(fn)` run after DOM + fonts. `UT.motion` false when motion is off in the panel or prefers-reduced-motion → show the final state immediately, no animation.
- `UT.speed` time multiplier (1 = designed timing); `UT.wait(ms)` respects it; `UT.loop(fn, fps)` rAF loop capped at fps, pauses when hidden, `fn(t)` gets seconds × speed.
- `UT.decode(el, {duration})` scramble-settle text; `UT.type(el, text, {cps})` typewriter.
- `UT.reveal(selector)` sections fade up on scroll — call it for the section blocks below the hero.
- `UT.on('replay', fn)` restart the intro (panel's Replay). `UT.on('change', fn)` motion/speed/accent changed — if motion turned off mid-animation, jump to the final state.
- Accent colour is the CSS var `--accent` (it can change live). Never hard-code the accent hex in JS.

## Brief rules (client's words)
- Headings decode in once on load (scrambled characters settle into the word).
- Sections fade up on scroll. Subtle, fast.
- One moving ASCII piece per screen at most. Everything else stays still and clean.
- Must respect reduced motion and stay fast. Prefer canvas or a single <pre> string update per frame, never thousands of DOM nodes.
- No matrix rain, no neon everywhere, no hacker cosplay. Calm.

## Verify
Use Playwright from `/private/tmp/claude-501/-Users-l-a--Claude-Projects-AskEdgar-ae/a3233887-d377-4787-af2c-fb45fdb3c625/scratchpad/pw`
(require('playwright'), Chrome at `~/Library/Caches/ms-playwright/chromium-1243*/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`; see `shotE.js` there for the launch snippet).
Load the variant URL at 1440×900, screenshot at several moments (e.g. 0.2s, 0.8s, 1.6s, 3s, 6s) to confirm the intro plays and lands exactly on the static design;
also load with `reducedMotion: 'reduce'` (browser context option) and confirm the final state shows at once. Check the console for errors.
Put screenshots in `/private/tmp/claude-501/-Users-l-a--Claude-Projects-AskEdgar-ae/30a17013-76ec-45dc-b6ef-4e2c9b3a4ebe/scratchpad/build/shots/motion-<key>-*.png`.
Report (short): what animates, timings, how replay/motion-off behave, anything unresolved.

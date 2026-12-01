# Variant A: hero motion audit (12 principles)

Scope: `public/variants/a/hero.js`, along with the CSS and markup it drives in `public/variants/a/index.html`.
Line numbers refer to the files **before** this pass. Every finding below is fixed in the current code.

## Findings

```
hero.js:217 - [timing-consistent] Hero fade-up runs 480ms, but the section reveals (UT.reveal) run 500ms on the same curve. Similar entrances should share one timing.
hero.js:317 - [timing-consistent] The chart fade-in uses a third timing: 400ms on the `ease-out` keyword, not the page's cubic-bezier(.22,1,.36,1).
hero.js:326 - [physics-no-excessive-stagger] The surname decode starts 110ms after the first name (over 50ms per item).
hero.js:329 - [physics-no-excessive-stagger] The buttons fade 90ms after the one-liner (over 50ms per item).
hero.js:256-259 - [physics-no-excessive-stagger] Draw-in places 30 candles over 1750ms on an ease-out head. Gaps run from 39ms up to 106ms and 181ms for the last candles (58ms average).
hero.js:320-332 - [staging-one-focal-point] The chart draw-in (450ms to 2.2s) runs alongside the whoami typing and the name decode, so two prominent animations compete.
hero.js:221-228,299 - [staging-one-focal-point] The cursor blinks forever (iterations: Infinity) and competes with every new-candle formation.
hero.js:268-271 - [staging-one-focal-point] The accent jumps to the entering stub on the first frame of the slide, so the motion and the accent change happen together. The handoff should come after the candle forms.
hero.js:80-89 - [physics-spring-for-overshoot] partial() grows the wicks and the body together on a quadratic ease-out. There is no anticipation (wick first) and no follow-through (overshoot, then settle). A settle needs a spring.
hero.js:274-277 - [physics-spring-for-overshoot] The slide is a plain cubic-bezier with no settle. Its distance is canvas-measured px (159-168), so the snap could drift if that measurement differs from layout.
hero.js:199 - [easing-no-linear-motion] Decode settles characters at a constant rate: n = floor(p * len).
hero.js:342-357 - [easing-natural-decay] The reveal centre jumps straight to the cursor on every frame. It has no inertia, where it should approach the cursor on a critically damped spring.
hero.js:358-361 - [easing-natural-decay] On mouseleave, --rx/--ry are set to -999px, so the bright circle disappears in one frame instead of shrinking with an exponential decay.
index.html:82,204 - [easing-entrance-ease-out] Both reveal masks use a fixed radius (circle 200px / 150px), so the circle pops in at full size with no entrance.
index.html:41-42 - [physics-active-state] The hero CTAs have no :active or pressed transform. The header ⌘K button and the Join button (31-32) lack one too.
index.html:15,41-42 - [timing-consistent] Hero buttons have no hover. The global a:hover is instant, and the inline styles override it anyway. Hover timing should match the page's one curve.
index.html:46 - [staging-z-index-hierarchy] The chart figure is positioned after the text column and has no z-index. It paints above the CTAs, so the hover's lit layer draws bright glyphs over the buttons.
```

## Summary

| Rule | Count | Severity | Fix |
|------|-------|----------|-----|
| `staging-one-focal-point` | 3 | HIGH | Strict sequence: type → decode (copy and buttons fade as the name settles) → chart sweep. The cursor is solid while typing, then blinks for 6s and rests solid. The first idle candle waits until the blink has stopped. Idle cycle: slide → form → accent handoff. |
| `physics-no-excessive-stagger` | 3 | MEDIUM | Surname +40ms, buttons +40ms. Sweep gaps slow down from 22 to 48ms per candle (1.0s total). |
| `physics-spring-for-overshoot` | 2 | MEDIUM | New candle: the open tick, then the wicks extend over 200ms, then the body grows on an underdamped spring (ω 16, ζ .45). Its overshoot maps to at most 1 row and settles in about 520ms. Slide: a spring (ω 18, ζ .42) follows a sine ease-in-out ramp. The result is sampled into WAAPI keyframes in `ch` units (about 1.5px settle, 830ms), then the content snaps and the transform resets. |
| `timing-consistent` | 3 | MEDIUM | One entrance token (500ms, cubic-bezier(.22,1,.36,1), the same as UT.reveal) and one UI token (150ms, same curve) for all hover and press. |
| `easing-natural-decay` | 2 | MEDIUM | The reveal follows on a critically damped spring (ω 26 rad/s, about 150ms to 90%). On leave, the radius decays exponentially (τ 48ms). |
| `physics-active-state` | 1 | MEDIUM | Hero CTAs, ⌘K and Join: `:active { scale(0.98) }`, 150ms. Off when motion is off. |
| `easing-entrance-ease-out` | 1 | MEDIUM | The radius is a variable (`--rr`, `--pr`; the markup defaults stay 200px / 150px). It eases out from 0 to full in 240ms when the cursor enters the chart or portrait. |
| `staging-z-index-hierarchy` | 1 | LOW | `#top > section { z-index: 1 }`. Static change: 150 px with a delta of 4/255 or less, under the CTAs. |
| `easing-no-linear-motion` | 1 | LOW | Decode settles on an ease-out. |
| `timing-under-300ms` | 0 | — | Pass. The new user-initiated motion is all 240ms or less (hover 150ms, press 150ms, radius grow 240ms, follow about 150ms). |
| `easing-exit-ease-in` | 0 | — | Pass. The only exit is the reveal shrink, which the brief asks to be exponential. |
| `physics-subtle-deformation` | 0 | — | Pass. Press is 0.98. |

## Round 2: live tape (random, faster, smooth)

Scope: `hero.js` only (the idle chart engine and generator, plus the press timing). The intro, hover reveal, blink-stop and motion-off paths are unchanged.

What changed:
- **Random.** The tape is seeded from the clock on every load, and Replay reseeds it. Four regimes drive it: quiet stretches of dojis, normal chop, short trends and volatility bursts with gaps and long wicks. Each candle mean-reverts toward a midline that wanders, and soft walls near the top and bottom re-normalise the walk without rescaling the grid, so nothing clips and no candle shrinks. A 10k-candle simulation gave 0 clipped candles, closes p1–p99 at rows 3–30, and a body mix close to the designed tape's (about 29% one-row, 29% two-row, tails up to 10 rows), with 9.5% gaps and an even up/down split.
- **Faster.** A new candle arrives every 0.9–2.0s divided by `UT.speed`; the regime sets the cadence, so bursts run faster and quiet stretches slower. The slide takes 430ms and the form 400ms. The form starts at 82% of the slide, on a still layer, once less than 2px of travel is left. The hand-off comes 70ms after the candle settles, and at least 120ms of stillness follows before the next slide.
- **Smooth.** One rAF engine runs on designed time. A long frame is capped at 34ms, so a stall slows the tape for a frame instead of jumping it. Each frame writes only `translateX(… ch)` on one composited layer. The tape string is rebuilt once per step, at the snap. The forming candle redraws only when it gains a row. The accent hand-off flips a CSS variable (`--ho`) and needs no rebuild. The live layers keep the static string's inline-item structure (transparent dot twins and ghost prefixes), because the static markup itself drifts up to +0.47px on the dot rows (each item is rounded to 1/64px).

Measured with Playwright at 1440×900:
- Cadence: intervals of 966–1433ms (mean 1221, sd 167) over 11 steps.
- Frame pacing: frame-to-frame time median 16.7ms, p99 16.8ms.
- Glyph positions across the snap: at most 0.028px of movement over 6 snaps; the effective position changes by 0.02px or less on snap frames.
- Intro to live: layered rest vs merged rest differs by 2/255 or less outside the cursor (compositor noise).
- Clipping: 0 overflow rows. Pause off-screen: yes. Reduced motion: static design. Replay, then motion off: the static design, and `--ho` is cleared.
- Console errors: none.

Rule checks:

| Rule | Result |
|------|--------|
| `timing-consistent` | Pass. The slide and form durations are constant on every step, and only the rest between steps varies. Press is now 120ms to match the rest of the page; hover stays 150ms. The intro's landing candle keeps its 690ms formation on purpose: it is the intro's single settle, and the tape uses a compressed copy of the same shape. |
| `easing-no-linear-motion` | Pass. The slide uses smootherstep (ease-in-out with zero velocity and acceleration at both ends), so it starts and stops without a jolt. |
| `physics-spring-for-overshoot` | Pass. The only overshoot is the body (ω 26, ζ .5, mapped to at most 1 row). The slide no longer overshoots: a 1.5px settle on every 1–2s step read as wobble, and it would have competed with the body spring during the overlap. |
| `staging-one-focal-point` | Pass. The slide and form overlap only in the slide's last 18%, with under 2px left to travel. Formation runs on a still layer, and the hand-off comes after the settle. The first step waits for the cursor blink to end. |
| `physics-no-excessive-stagger` | Pass, unchanged (the intro sweep runs 22–48ms per candle). |
| `easing-natural-decay`, `easing-entrance-ease-out`, `staging-z-index-hierarchy`, `physics-active-state` | Pass, unchanged from round 1. |
| `timing-under-300ms` | Pass. Press is 120ms, hover 150ms and the reveal grows over 240ms. The tape is ambient, not user-initiated. |

## Round 3: the new chart look (motion rules re-checked)

- **New look.** Geist Mono at 10/13px. Bodies are solid `█` blocks (up in ink, down in grey) and wicks are `│`, centred, in the body's colour. Guides are a `┄` line every 8 rows. The chart is 37 slots × 24 rows at x 286–1384 and y 275–587, so the copy and the chart sit in separate zones.
- **Seams.** A 1px `currentColor` text-shadow closes the joints between rows. Only wick cells on guide rows carry a 4px guide mask, so there's no seam in live mode either.
- **Re-measured.** One slide is now 30px (5ch at 6px), with a peak of 2.19px per frame. The snap is pixel-exact (0 px over 8/255; glyphs move 0.016px or less). Live vs static differs by 1/255 or less. Intervals were 1367–1767ms in this run (900–2000ms in simulation). Frames run at 16.7ms. Nothing goes out of bounds: 0 of 720 samples. No console errors.
- **Rules.** Unchanged from round 2. The sweep still runs at 50ms or less per candle (22→48ms) over 37 candles.

## Round 4: old look restored, interactions added

The client preferred the old look, so the chart is back to the old glyphs (`###` / `===` / `|`), `·` grid, 12/16 type and the 290 / 162 / 1094×576 figure. Round 3 is retired. The round-2 tape engine now drives the old renderer.

Re-measured: intervals of 1103–1752ms, frames every 16.7ms, a peak slide step of 2.62px, and glyphs move at most 0.023px across the snap. The live chart matches the static one, and the artboard matches the published old artboard pixel for pixel.

Interactions only run on fine pointers, while the live tape is running, over the chart and right of the copy column. They are off under reduced motion and motion-off.

- **Hover.** The candle under the pointer brightens (its wick and down-body step up), and a mono price tick `◂ 103.2` (#7f7f7b) sits just right of the chart and glides to that candle's close row. Both use 150ms ease-out. The reveal light is unchanged.
- **Click.** Each click plays one random event, never the same one twice in a row, and the next click is ignored until it finishes.
  - *Ripple:* glyphs within 120px scramble through `#=|·` (stepping every 45ms), and the front spreads outward on an ease-out, all settled by about 380ms.
  - *Accent fill:* a `+` flashes accent at the click point, and the nearest candle re-forms in accent on the body spring (at most one row of overshoot), then fades back over 200ms ease-out. Total about 560ms.
  - *Burst:* the next three candles arrive at the fastest cadence with long wicks.
  - *Gap:* the next candle opens 2–4 rows away, toward the side with room.
  - While a ripple or fill plays, the tape holds and starts no new step. In the middle of a step, only burst or gap can play, and they queue until the hand-off.

Rules: `timing-under-300ms` passes (hover 150ms). Click events settle in 600ms or less. `easing-no-linear-motion` passes: the ripple front and the fades use ease-out, and the slide uses smootherstep. `physics-spring-for-overshoot` passes with at most one row. `staging-one-focal-point` passes: one effect at a time, and the tape holds during ripple and fill.

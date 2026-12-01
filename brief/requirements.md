# Round 1 requirements — hero only

Checked at the end of the round. `[x]` met · `[~]` partly · `[ ]` missing.

## Scope (brief §5)
- [x] Homepage **hero only** — nothing below it designed yet
- [x] Hero at **desktop (1440)** and **mobile (390)**
- [x] Hero in **both accents**: terminal green and warm amber (toggle on page)
- [x] One **ASCII motion test**: candles drawing in, with a screen recording
- [x] **Three** meaningfully different directions (A Terminal Calm, B Big Name, C Portrait), not recolours

## Hero content (brief §1.1, §2)
- [x] His name (placeholder surname — "Mounir [surname]")
- [x] One line: "I build trading algorithms and teach traders to build theirs."
- [x] A moving ASCII piece — candles, equity curve or order book in characters, moving slowly
- [x] Two buttons: YouTube and newsletter (`> watch on youtube`, `> get the newsletter`)
- [x] `~/home` / `whoami` prompt above the name
- [~] Nav: mark + name · about · content · learn · partners · blog · [join]
- [x] Agency is not in the hero (at most one small link elsewhere)
- [x] 10-second test: who he is, why listen, where to watch, how to learn

## Colour (brief §3)
- [x] Dark by default: near-black bg, off-white text, grey secondary
- [x] One accent, used sparingly
- [x] Red/green only inside the chart, never as decoration
- [x] Text passes WCAG AA

## Type
- [x] Clean sans (Inter or Geist) for headline/body — big, tight, lots of space
- [x] Mono (Geist Mono / JetBrains Mono) for labels, numbers, section names, ASCII
- [x] Section labels as file paths (`~/home`, `~/about`…)

## Motion
- [x] Heading decodes in **once** on load (scramble → settle)
- [~] Sections fade up on scroll (subtle, fast) — mechanism in place for the full page
- [x] Hover state on every link, button and card
- [x] Max **one** moving ASCII piece per screen
- [x] ASCII drawn on `<canvas>`, not DOM nodes
- [x] `prefers-reduced-motion`: no decode, static finished art, no fades
- [~] Fast on mobile (DPR-capped canvas, throttled frame rate, pauses offscreen/hidden tab)

## Avoid
- [x] No Matrix rain, no neon glow everywhere, no hacker cosplay
- [x] No fake P&L tickers, no "LIVE" badges, nothing that reads as a signal
- [x] No walls of text — short lines

## Direction-specific
- [x] **A Terminal Calm** — whoami prompt, name + one-liner left, ASCII candles drawing in right, file-path labels, two `> ` buttons
- [x] **B Big Name** — viewport-wide name, thin ASCII equity-curve band drawing beneath, menu overlay, local time in nav ("Dubai, 9:41 PM")
- [x] **C Portrait** — still halftone/ASCII portrait that resolves to the photo on hover (placeholder photo), one compact moving piece (order book or candle strip)

## Per direction
- [x] Rationale: references drawn on + trade-offs
- [x] impeccable critique/audit pass done
- [x] Verified in preview: no console errors, no horizontal scroll at 390, reduced-motion fallback works

## Process deliverables
- [x] `brief/website-brief.md` saved copy
- [x] `research/` screenshots of reference sites
- [x] `research/moodboard.md` — 8–12 Mobbin picks with links + one line each, "patterns to avoid"
- [x] `motion-test/` standalone page with speed/density controls + recording (.webm/.mp4)
- [x] `index.html` linking all 3 + motion test, with screenshots at desktop and mobile, both accents
- [x] Static HTML/CSS/JS, no framework
- [x] Placeholders obvious; no invented stats that look real
- [x] Open questions list for Mounir

## Check, 2026-12-01 (end of round 1)
- **Nav `[~]`**: A and C have the full nav. B swaps the link row for `menu` plus a Dubai clock (pinned by the B brief), and the links live in the overlay. On mobile, all three collapse to a menu or join.
- **Fade-up `[~]`**: the mechanism (`.reveal` with IntersectionObserver, off under reduced motion) is built and wired to the `~/proof` stub under each hero. There's nothing more to fade until round 2.
- **Fast on mobile `[~]`**: DPR is capped at 2, frames are throttled to 20–30 fps, canvases pause offscreen and in hidden tabs, and there are no DOM glyphs. Not measured on a real phone or with a CPU-throttled Lighthouse run.
- **Not done:** a CSP or production build, a real YouTube/newsletter/social URLs (placeholders), a real photo, and real stats (none shown, by design).
- **Contrast:** --ink 16.9:1, --ink-2 8.1:1, --ink-3 4.9:1, and both accents ≥ 9.9:1 on #0b0b0c. --ink-4 is used for decoration only (grid dots, wash).

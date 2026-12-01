---
name: Unbiased Trading
description: A practitioner's homepage set like a quiet terminal; near-black ground, one accent, text-drawn charts.
colors:
  ground: "#0b0b0c"
  ground-raise: "#131315"
  ground-hover: "#1a1a1d"
  hairline: "rgba(237, 237, 234, 0.08)"
  hairline-strong: "rgba(237, 237, 234, 0.16)"
  ink: "#ededea"
  ink-2: "#a5a5a1"
  ink-3: "#7f7f7b"
  ink-4: "#45454a"
  accent-green: "#63d98d"
  accent-amber: "#f0a945"
  chart-up: "#58c47d"
  chart-down: "#e1655c"
typography:
  display:
    fontFamily: "Geist, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "clamp(52px, 7.4vw, 112px)"
    fontWeight: 500
    lineHeight: 0.94
    letterSpacing: "-0.038em"
  display-fitted:
    fontFamily: "Geist, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "fitted to the measure (max 300px)"
    fontWeight: 600
    lineHeight: 0.86
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Geist, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "clamp(34px, 5.2vw, 76px)"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "-0.035em"
  lead:
    fontFamily: "Geist, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "clamp(19px, 1.6vw, 23px)"
    fontWeight: 400
    lineHeight: 1.38
    letterSpacing: "-0.012em"
  body:
    fontFamily: "Geist, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  ui:
    fontFamily: "Geist, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1
  prompt:
    fontFamily: "Geist Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  control:
    fontFamily: "Geist Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "14px"
    fontWeight: 450
    lineHeight: 1
  label:
    fontFamily: "Geist Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0"
  caption:
    fontFamily: "Geist Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.4
  micro:
    fontFamily: "Geist Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: 1
rounded:
  control: "6px"
  key: "4px"
  dialog: "12px"
spacing:
  s1: "4px"
  s2: "8px"
  s3: "12px"
  s4: "16px"
  s5: "20px"
  s6: "24px"
  s8: "32px"
  s10: "40px"
  s12: "48px"
  s16: "64px"
  s20: "80px"
  s24: "96px"
  gutter: "clamp(16px, 4vw, 56px)"
  column-gap: "24px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ground}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0 20px 0 16px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "#ffffff"
    textColor: "{colors.ground}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0 20px 0 16px"
    height: "48px"
  button-ghost-hover:
    backgroundColor: "{colors.ground-hover}"
    textColor: "{colors.ink}"
  button-small:
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "34px"
  nav-link:
    textColor: "{colors.ink-2}"
    typography: "{typography.ui}"
  nav-link-hover:
    textColor: "{colors.ink}"
  path-label:
    textColor: "{colors.ink-3}"
    typography: "{typography.label}"
  fig-caption:
    textColor: "{colors.ink-3}"
    typography: "{typography.caption}"
  key-cap:
    textColor: "{colors.ink-2}"
    typography: "{typography.micro}"
    rounded: "{rounded.key}"
    height: "22px"
  command-palette:
    backgroundColor: "{colors.ground-raise}"
    textColor: "{colors.ink}"
    rounded: "{rounded.dialog}"
    width: "min(560px, calc(100vw - 32px))"
---

# Design System: Unbiased Trading

## Overview

**Creative North Star: "The Quiet Terminal"**

The site reads like a well-kept shell session belonging to someone who builds things: near-black ground, off-white type, a grey secondary voice, and exactly one coloured signal. Everything a trader would recognise from a terminal (a prompt, a cursor, file paths, figures drawn in characters) is present, but set with editorial calm rather than hacker theatre. Big, tight Geist carries the person; Geist Mono carries every label, number, control and drawing. Nothing glows, nothing rains, nothing ticks like a feed.

One shared world is expressed in three round-1 hero compositions that differ only in layout: **A "Terminal Calm"** (split, candles bleeding off the right edge, ⌘K palette), **B "Big Name"** (the name fitted edge to edge, an equity-curve band beneath, full-screen menu overlay, local clock in the nav), **C "Portrait"** (an ASCII portrait filed as a document beside the copy, a small breathing order book). Tokens, type, controls, captions and motion grammar are identical across all three; composition is the only variable.

Density is low and deliberate: one heading, one line, two actions, one figure per viewport. Depth is flat. Motion happens once on load and then a single ASCII piece keeps breathing.

**Key Characteristics:**
- Dark by default; `color-scheme: dark`, no light mode.
- One accent, used as a signal (caret, sigil, cursor, the live end of a figure), never as fill.
- Sans for the person, mono for the machine: labels, numbers, section names, buttons and ASCII are all Geist Mono.
- Section labels are file paths (`~/home`, `~/proof`); figures are captioned `fig.NN name.txt · synthetic`.
- Charts are drawn as text on canvas and labelled synthetic; red/green exists only inside them, and only as an option.
- One moving ASCII piece per screen; everything else is still once the load sequence settles.

## Colors

A neutral ink-on-near-black palette with one switchable signal colour and a chart-only red/green pair.

### Primary
- **Terminal Green** (`accent-green`): the default accent. Appears on the prompt's `$` sigil, the typing cursor, ghost-button carets, the forming candle, the equity curve's pen head, the order book's mid-price, the palette's selected path, the text caret, the focus ring, and (at 18% mixed into transparent) the text selection. 11.6:1 on ground.
- **Warm Amber** (`accent-amber`): the alternate accent, swapped in wholesale via `[data-accent="amber"]` on the root. Same placements, never shown alongside green. 9.9:1 on ground.

### Neutral
- **Near-Black Ground** (`ground`): page background, browser theme colour, scrollbar track, menu overlay fill.
- **Raised Ground** (`ground-raise`): the only lifted surface, the ⌘K palette.
- **Hover Ground** (`ground-hover`): hover fill for ghost buttons, the mark, palette rows and segmented controls.
- **Hairline** (`hairline`) and **Strong Hairline** (`hairline-strong`): off-white at 8% and 16%. Section dividers and list rules use the light one; control outlines, key caps and the palette outline use the strong one.
- **Off-White Ink** (`ink`): headlines, emphasised words in the lead line, primary button fill. 16.9:1.
- **Grey Ink** (`ink-2`): secondary text, the lead line, nav links, prompt body. 8.1:1.
- **Caption Grey** (`ink-3`): path labels, fig captions, placeholders such as `[surname]`, prompt host. 4.9:1, the floor for small text.
- **Shadow Grey** (`ink-4`): decorative only (chart grid dots, ASCII shading, scrollbar thumb, link underlines). Never carries meaning as text.

### Chart-only
- **Chart Up** (`chart-up`) and **Chart Down** (`chart-down`): used only by the canvas scenes when `[data-chart="market"]`. The default chart mode is **mono**: up draws in ink, down in caption grey.

### Named Rules
**The One Signal Rule.** One accent per page, green or amber, never both. It marks where the machine is "live" (a caret, a sigil, a pen head, a mid-price) and never fills a surface, a button or a heading.

**The Red/Green Quarantine Rule.** Chart Up and Chart Down never leave a canvas figure. Outside charts, positive and negative are not coloured at all.

**The Decorative Grey Rule.** Shadow Grey is for texture; anything a reader must read sits at Caption Grey or brighter.

## Typography

**Display Font:** Geist (variable, self-hosted, with ui-sans-serif / system-ui fallback)
**Body Font:** Geist
**Label/Mono Font:** Geist Mono (variable, self-hosted, with ui-monospace / SF Mono / Menlo fallback)

**Character:** Geist set big and tight carries the human (a name, a sentence); Geist Mono at small sizes carries every piece of machinery around it. The contrast is scale and voice, not weight: almost everything sits at 400–500.

### Hierarchy
- **Display** (500, clamp(52px, 7.4vw, 112px), 0.94, -0.038em, optical -0.05em left indent): the hero name in A and C (C caps lower, about 92px).
- **Display Fitted** (600, sized by script to fill the measure, 0.86, -0.04em): B's name, one line on desktop and one word per line on phones. The only 600 in the system.
- **Headline** (500, clamp(34px, 5.2vw, 76px), 1, -0.035em): menu-overlay section names.
- **Lead** (400, clamp(19px, 1.6vw, 23px), 1.38, -0.012em, 24–26ch): the one-liner under the name, grey with the first clause lifted to ink. 18px on phones.
- **Body** (400, 16px, 1.5): base text.
- **UI** (400, 14px): nav links and palette rows.
- **Prompt** (Mono 400, 15px, 1.5; 14px on phones): the `guest@unbiased:~/home$ whoami` line (A, C) or `guest@unbiased:~$ whoami` under B's separate `~/home` label.
- **Control** (Mono 450, 14px; 13px small): button labels, always lowercase.
- **Label** (Mono 400, 13px, 1.4, no tracking): file-path section labels, nav clock, palette search.
- **Caption** (Mono 400, 12px, 1.4): `fig.` captions, palette path hints.
- **Micro** (Mono 400, 11px): key caps, palette footer, figure corner metadata.

### Named Rules
**The Machine Speaks Mono Rule.** Labels, numbers, section names, buttons, captions, the clock and every ASCII glyph are Geist Mono. Headlines and sentences are never mono.

**The Lowercase Controls Rule.** Buttons, nav links and paths are lowercase (`watch on youtube`, `join`, `~/learn`). Title case is reserved for list items that name destinations (palette rows, menu items).

## Layout

A 12-column grid (`column-gap` 24px) inside a fluid gutter of clamp(16px, 4vw, 56px). Heroes fill clamp(620–660px, 100svh − 72px, 900–920px). The nav is a 72px three-slot grid (brand left, centre slot, actions right), 64px on phones. Spacing sits on a 4px rhythm (`s1`…`s24`); the common vertical intervals are 16–40px between hero elements and 32/64px around section boundaries.

Figures are allowed to break the grid: A's candles bleed off the right edge behind a horizontal mask fade, B's equity band runs full-bleed past both gutters. Copy never bleeds.

At 720px and below every hero collapses to a single column in reading order (identity, line, actions, then the figure, except C, which leads with a landscape-cropped portrait), action buttons stretch to full width and stack, nav links hide, and the primary action stays above an 844px fold. 960px is the intermediate step where A's art fades to 55% behind full-width copy and C goes 6/6.

**The Path Label Rule.** Every section names itself with exactly one file-path label (`~/home`, `~/proof`) in Caption Grey mono. Below the hero it sits at the section's top-left. In the hero the path is either folded into the prompt (`guest@unbiased:~/home$`, A and C) or set apart in the top-left corner (B), and never stacked as a separate label directly over the prompt and name. It names the section; it never restates the headline or adds a slogan.

## Elevation & Depth

Flat. Depth comes from tone (ground, raised ground, hover ground) and from hairlines, not from shadows. The single exception is the ⌘K palette, which floats over a dimmed, lightly blurred backdrop because it is a true modal.

### Shadow Vocabulary
- **Palette lift** (`box-shadow: 0 24px 64px rgba(0,0,0,0.55), 0 2px 8px rgba(0,0,0,0.4)`; backdrop `rgba(5,5,6,0.62)` with `blur(3px)`): the command palette only.

### Named Rules
**The Flat Page Rule.** Nothing on the page itself casts a shadow. If a surface needs separation, give it a hairline or step it one tone up.

## Shapes

Small, square-shouldered controls: buttons, the nav command trigger and segmented controls use a 6px corner (`rounded.control`); key caps and the focus ring use 4px; the palette dialog uses 12px. Outlines are 1px hairlines; the focus ring is 1.5px accent at 3px offset. Figures have no frame: canvases sit directly on the ground and dissolve at their edges through linear mask fades (A, B) or a bottom fade into the ground (C's portrait). The only circles are the scrollbar thumb ends and C's radial reveal mask.

## Components

### Buttons
Terminal commands you can press: mono, lowercase, led by a `>` caret.
- **Shape:** gently squared (6px), 48px tall, padding 0 20px 0 16px, 10px gap between caret and label.
- **Primary:** solid off-white ink with ground-coloured text and caret. One per hero, always `watch on youtube`.
- **Ghost:** transparent with a strong-hairline border, ink text, accent caret. Used for the secondary action and every nav-row action (`join`, `menu`, `close`).
- **Small:** 34px tall, 12px padding, 13px label; nav-row only.
- **Hover:** caret nudges 3px right, a block cursor (`.tail`) grows in after the label and blinks; primary brightens to pure white, ghost gains the hover ground and a Caption Grey border. **Active:** 1px press down. Transitions 200ms on the system ease.

### Navigation
- **Desktop:** brand (a 26px outlined `M` mark plus the lowercase wordmark) left; lowercase Geist links at 14px in Grey Ink, 28px apart; ghost-small actions right. Hover lifts links to ink with a 1px underline in Shadow Grey at 6px offset.
- **Centre slot:** free per composition (A: empty; B: the local clock, `Dubai, 9:41 PM`, mono 13px tabular).
- **Phones:** links hide; a `menu` ghost-small button takes over (A and C open the ⌘K palette, B the overlay).

### Path Label
Caption Grey Geist Mono 13px, no tracking, lowercase, `~/` prefixed. The section-naming device for the whole site.

### Figure Caption
Mono 12px Caption Grey: `fig.NN` in Grey Ink, the file name, a `·` separator (hidden under 720px), then the honesty clause (`synthetic data, illustrative`, `synthetic, not a track record`, `synthetic instrument, not a live market`). Every chart carries one.

### Prompt
`guest@unbiased:~/home$ whoami` in mono 15px (B: `~$`, with `~/home` as its own top-left label): host in Caption Grey, `$` sigil in accent, command in ink, then a block cursor in accent that types the command, blinks five times and stops. Sits directly above the hero name.

### Command Palette (signature, A)
A native `<dialog>` 560px wide at 14vh from the top: raised ground, 12px corners, strong-hairline outline, palette lift. Search field in mono 15px with an accent `$` sigil and the placeholder `cd ~/…  where to?`; rows in Geist 14px with their path in mono 12px on the right; selected row takes the hover ground and turns its path accent. Footer of key hints in micro mono. Opened by ⌘K/Ctrl+K or the nav `jump to ⌘K` trigger.

### Menu Overlay (signature, B)
A full-screen dialog on the ground that wipes down (clip-path, 550ms). Section names in the Headline style, Grey Ink, each with its path in mono on the right, between hairlines; hover lifts to ink, indents 14px and turns the path accent. Items stagger in 40ms apart.

### ASCII Figures (signature)
All drawings are Geist Mono glyphs on a DPR-aware canvas grid (cell = font size × 1.3 line height), redrawn from the CSS tokens so accent and chart mode re-theme live.
- **Candles (A):** `·` grid in Shadow Grey, bodies and wicks drawn left to right, older candles fading toward 35%, the forming candle in accent; then one candle drifts every few seconds.
- **Equity band (B):** a curve with a character wash beneath it, drawn by a block pen head in accent over about 7s, then drifting.
- **Order book (C):** price / depth / size columns, asks in Caption Grey and bids in Grey Ink (mono mode), mid-price in accent on a `─` rule; sizes change slowly.
- **Portrait (C):** a still density ramp (` .,:;-~=+*#%@`) or halftone from a photo, ink on ground, resolving to the photo through a growing circle from the pointer (tap or the `show photo` button on touch).

### Motion
One load sequence per page: nav settles, the prompt types `whoami`, the name decodes in place (each word holds its final width so nothing reflows), copy and caption settle 8px upward over 800ms. Below the fold, sections fade up 14px over 700ms once. The system ease is `cubic-bezier(0.16, 1, 0.3, 1)`. Under `prefers-reduced-motion` (or `data-motion="reduced"`) nothing types, decodes or blinks, every figure renders its finished still frame, and content is visible without JavaScript.

## Do's and Don'ts

### Do:
- **Do** keep the accent to signals: sigils, carets, cursors, the live end of a figure, focus and selection.
- **Do** label every section with one file path and caption every figure `fig.NN name.txt · synthetic…`.
- **Do** draw charts as Geist Mono glyphs on canvas, default to mono colour, and say they are synthetic in the caption and the aria-label.
- **Do** set the person in Geist (500, 600 only for a fitted name) and everything mechanical in Geist Mono.
- **Do** keep readable text at Caption Grey (4.9:1) or brighter; Shadow Grey is texture.
- **Do** let exactly one ASCII piece keep moving after load, and give it a finished still frame for reduced motion.
- **Do** mark unconfirmed content visibly as a placeholder (`[surname]`, `[handle]`) in Caption Grey.

### Don't:
- **Don't** use red, or green as a gain/loss colour, outside a chart (the green accent is a signal, not an up-colour), and don't use both accents on one page.
- **Don't** fill a surface, heading or primary button with the accent.
- **Don't** add Matrix rain, neon glow, fake P&L tickers, "LIVE" badges or anything that reads as a trade signal or a live feed.
- **Don't** imply real performance: no returns, stats or subscriber counts that have not been supplied.
- **Don't** put shadows on page elements; the palette is the only lifted surface.
- **Don't** run two moving figures in one viewport.
- **Don't** set headlines or sentences in mono, or labels and numbers in sans.

## Open decisions

Recorded, not decided (owner: Mounir):
- **Direction:** A "Terminal Calm", B "Big Name" or C "Portrait".
- **Accent:** green (`#63d98d`) or amber (`#f0a945`); both are wired and pass AA.
- **Chart colour mode:** mono (default) or market red/green.
- **Brand name and domain:** Mounir, Goshawk or Unbiased Trading; surname; `.info` or a personal domain. The `M` mark, `mounir` wordmark and `guest@unbiased` host are placeholders tied to this.
- **Portrait:** C's photo is a labelled Unsplash placeholder, not Mounir (provenance in `shared/img/PROVENANCE.md`); ASCII vs halftone rendering is also open.

Not part of the design system: the review bar (`.review`, accent / chart / motion / replay toggles), the root `index.html` review index, the `motion-test/` page, and the `.next` peek strip's "come next, once the hero is picked" text are review tooling.

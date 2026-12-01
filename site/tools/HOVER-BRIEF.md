# Hover states brief (one builder per variant)

Goal: every interactive element on the variant's homepage gets a considered hover (and pressed / focus-visible) state in that
variant's own visual language. The client's brief: "Hover states on every card and link."

## Files — edit BOTH, identically
1. Site page: `~/Claude/Projects/UnbiasedTrading/site/public/variants/<key>/index.html` (live, has hero.js motion)
2. Canvas artboard: `/private/tmp/claude-501/-Users-l-a--Claude-Projects-AskEdgar-ae/30a17013-76ec-45dc-b6ef-4e2c9b3a4ebe/scratchpad/build/out/project/<KEY>-home.dc.html`
   (the design-canvas source; the site page was generated from it, so their markup matches apart from
   `{{accent}}` ↔ `var(--accent)`, ids/hooks added for motion, and `./img/` ↔ `../img/`).
   In the artboard, put CSS inside the existing `<helmet><style>…</style></helmet>`; in the site page, inside `<head>`.
   Write your changes as a small Python script that applies the same edits to both files and run it, so they can't drift.
   Keep `{{accent}}` holes in the artboard and `var(--accent)` in the site page (in CSS rules you may use `var(--accent)` in both:
   for the artboard, define `--accent` on `main` via an inline `style="--accent: {{accent}}"` if it's not already set).
- Add classes to elements as needed (most elements only have inline styles). Inline styles beat stylesheet rules, so hover rules need
  `!important` on properties the inline style also sets, or move that property from the inline style into the class rule.
- Don't change the resting look at all. Don't touch hero.js motion, other variants, the shell, or runtime.js.

## Motion rules (12 principles of animation — /Users/l.a./.claude/skills/12-principles-of-animation/SKILL.md)
- Hover transitions 120–200ms, ease-out (`cubic-bezier(.22,1,.36,1)`), the SAME timing for similar elements across the page.
- Pressed (`:active`): `transform: scale(0.98)` (buttons/pills) or 0.99 (cards), ≤120ms. No bigger deformation.
- `:focus-visible` matches hover plus a clear 1–2px outline in the variant's style (keyboard users).
- No linear easing on motion; nothing bouncy; one focal point (don't animate neighbours).
- Respect reduced motion: under `@media (prefers-reduced-motion: reduce)` keep colour changes, drop transforms/transitions.
- Wrap hover rules in `@media (hover: hover)` so touch devices don't get sticky hovers.

## What to cover (whatever exists on your page)
Nav links, the wordmark, top-bar buttons (Join / ⌘K), hero buttons, text links ("Full story", "Visit", "Learn more", "All writing", "Sponsor kit"),
project cards (CMG / AskEdgar / Agency), video cards (+ their thumbnail and play button), learn rows, partner card + open slots,
tool cards, writing rows, newsletter field + button, contact fields (hover + focus) and send button, footer links, social pills.
Cards: subtle lift via border/background/shadow change, title brightens, any arrow nudges 2–3px in its direction.
Rows: title brightens, arrow nudges, NO resting tint (a background tint only on hover is fine if it suits the variant).
Links: colour shift to ink + underline with offset, or the variant's own idiom.

## Verify
Playwright (see `/private/tmp/claude-501/-Users-l-a--Claude-Projects-AskEdgar-ae/a3233887-d377-4787-af2c-fb45fdb3c625/scratchpad/pw/shotE.js` for the launch snippet):
load the site page at 1440×900, hover each element type (page.hover) and screenshot crops; check the resting page still looks identical
(diff a screenshot before vs after your edit with the mouse parked off-page); no console errors. Also render the artboard file
(`node …/pw/shotPage.js <artboard> <prefix>`) to confirm it still renders. Shots into
`/private/tmp/claude-501/-Users-l-a--Claude-Projects-AskEdgar-ae/30a17013-76ec-45dc-b6ef-4e2c9b3a4ebe/scratchpad/build/shots/hover-<key>-*.png`.
Don't publish. Report briefly: what each element type does on hover/press/focus.

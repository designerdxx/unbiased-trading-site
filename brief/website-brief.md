<!-- Source: Slack #p-edgar thread https://webrevived.slack.com/archives/C0B4EH5HUJ3/p1796080701473459
     File: website-brief-lee.md (F0CN8PEAG1X), posted by Mounir 2026-12-01 07:17 CST.
     Thread message: "hey lee, i need some help designing a new main website for my Unbiased Trading business,
     here is a rough guide of the stuff i need on it and inspiration, if you could come up with a couple versions that be amazing" -->

*Website redesign brief for Lee* :computer:

Hey Lee, here's the brief for the new unbiasedtrading.info. Have a read, then mock up the homepage hero first so I can react before you do the rest.

*What's changing*
• Old site = agency sales page (we build backtests and algos for traders, book a call).
• New site = a hub for me as a person and a brand. Content first. The agency becomes one small link, not the whole site.
• Someone landing on it should get in 10 seconds: who I am, why I'm worth listening to, where to watch me, how to learn from me.

*The vibe in one line*
Apple-clean and calm, with ASCII art as the signature. Trading and code drawn as text characters, so a boring subject (algo trading) gets something you remember.

━━━━━━━━━━━━━━━━━━━━

*1. Homepage sections, in order*

1. *Hero*: my name, one line on what I do, a moving ASCII piece (candles or an equity curve drawing itself in characters). Two buttons: YouTube and newsletter.
2. *Proof strip*: 3 or 4 numbers plus "worked with" logos. Clear Street gets its own spot as partner.
3. *About / my story*: short timeline, Karpathy style. Coding since 12 > quant > agency > CMG > AskEdgar. Photo of me, ASCII version that turns into the real photo on hover.
4. *What I'm building*: cards for CMG, AskEdgar, and the agency (smallest of the three).
5. *Content*: latest YouTube videos (should pull in automatically), plus my socials.
6. *Learn*: two columns. Free (free education, community, free resources) and Paid (Backtest Bootcamp, CMG).
7. *Partners*: Clear Street featured big. Room for 2 or 3 more later.
8. *Tools I use*: a clean grid of logos with a one-liner each. Can carry affiliate links later.
9. *Writing*: blog and articles, a dated list, newest first.
10. *Newsletter*: big email box styled like a terminal prompt.
11. *Contact*: one form with a dropdown: sponsorship / CMG / agency work / other.
12. *Footer*: socials, risk disclaimer (must have, it's a trading site), terms.

Pages beyond the homepage: `/about`, `/blog`, `/learn`, `/partners` (media kit for sponsors: audience, formats, past partners), `/agency` (keep the old testimonials and FAQ here so old links still work).

━━━━━━━━━━━━━━━━━━━━

*2. Rough wireframe* (desktop, homepage)

```
+--------------------------------------------------------------+
| [M] mounir      about  content  learn  partners  blog [join] |
+--------------------------------------------------------------+
|                                                              |
|  ~/home                                     |                |
|                                         |  |||  |            |
|  MOUNIR [surname]                      |||  |  |||    |      |
|  I build trading algorithms            |    |  |||   |||     |
|  and teach traders to build theirs.         |   |   |||      |
|                                                  |           |
|  [ > watch on youtube ]  [ > get the newsletter ]            |
|                              ^ ASCII candles draw on load    |
+--------------------------------------------------------------+
|  ~/proof                                                     |
|  [stat]      |  [stat]      |  [stat]      |  [stat]         |
|  worked with: SMB Capital . CenterPoint . Suncoast . ...     |
|  partner:     CLEAR STREET                                   |
+--------------------------------------------------------------+
|  ~/about                                                     |
|  +----------+   age 12  started coding                       |
|  | .:#%@%#: |   20xx  quant / own algos                      |
|  | :%@@@@%: |   20xx  Unbiased Trading agency                |
|  | .:#%%#:. |   2025  launched CMG                           |
|  +----------+   20xx  AskEdgar             [ full story > ]  |
|   ASCII me, real photo on hover                              |
+--------------------------------------------------------------+
|  ~/building                                                  |
|  +----------------+  +----------------+  +----------+        |
|  | CMG            |  | AskEdgar       |  | Agency   |        |
|  | crypto algo    |  | SEC filing     |  | custom   |        |
|  | mentorship     |  | analysis       |  | algos    |        |
|  +----------------+  +----------------+  +----------+        |
+--------------------------------------------------------------+
|  ~/content                       [youtube] [x] [ig] [...]    |
|  +--------+  +--------+  +--------+  +--------+              |
|  | video  |  | video  |  | video  |  | video  |  < latest,   |
|  +--------+  +--------+  +--------+  +--------+    auto-pull |
+--------------------------------------------------------------+
|  ~/learn                                                     |
|  FREE                         |  PAID                        |
|  > free course / community    |  > Backtest Bootcamp         |
|  > templates and guides       |  > CMG mentorship            |
+--------------------------------------------------------------+
|  ~/partners   CLEAR STREET  (big)     [ sponsor kit > ]      |
|  ~/tools      [logo] [logo] [logo] [logo] [logo] [logo]      |
|  ~/writing    2026-11-20  title of a post .............  >   |
|               2026-11-02  title of a post .............  >   |
+--------------------------------------------------------------+
|  ~/newsletter                                                |
|  $ subscribe --email  you@email.com_          [ enter ]      |
+--------------------------------------------------------------+
|  ~/contact    [ sponsorship v ]  name  email  message  [send]|
+--------------------------------------------------------------+
|  socials . risk disclaimer . terms           (c) Unbiased    |
+--------------------------------------------------------------+
```
Dates and stats are placeholders. I'll send real ones.

━━━━━━━━━━━━━━━━━━━━

*3. Style guide*

*Colour*
• Dark by default: near-black background, off-white text, grey for secondary text.
• One accent colour, used sparingly. Try two options in the hero mock: terminal green and warm amber.
• Red and green only inside charts, never as decoration.

*Type*
• Headlines and body: a clean sans (Inter, Geist or similar). Big, tight, lots of space around it.
• Labels, numbers, section names, ASCII: a mono (Geist Mono, JetBrains Mono, Berkeley Mono).
• Section labels as file paths: `~/about`, `~/content`, `~/learn` (from Ambroise's site).

*Where ASCII goes*
• Hero art: candles, an equity curve or order book drawn in characters. Moves slowly.
• My photo and video thumbnails: ASCII or halftone version that resolves to the real image on hover.
• Section dividers, the loader, the newsletter box.
• Rule: one moving ASCII piece per screen at most. Everything else stays still and clean.

*Motion*
• Headings decode in once on load (scrambled characters settle into the word).
• Sections fade up on scroll. Subtle, fast.
• Hover states on every card and link.
• Must respect "reduced motion" and stay fast on mobile. Draw ASCII on canvas, not thousands of DOM elements.

*Avoid*
• Matrix rain, neon everywhere, hacker cosplay.
• Fake P&L tickers or "LIVE" badges that look like signals. We don't sell signals.
• Walls of text. Short lines everywhere.

━━━━━━━━━━━━━━━━━━━━

*4. References and what to take from each*
• karpathy.ai: the restraint. Simple timeline of what he's done, talks grid, dated writing list. Credibility from content, not hype.
• dennissnellenberg.com: huge name headline, menu overlay, local time in the footer ("Dubai, 9:41 PM" would be a nice touch).
• ambroise-krzanowski.fr/en: closest to what I want. `whoami` prompt above the name, file-path section labels, Ctrl+K command menu, ASCII thumbnails.
• opencode.ai: terminal and code blocks that still feel premium. Copyable command block idea could work for the newsletter or free templates.
• Dribbble, 007 Halftone Branding: the halftone image treatment for my photo and thumbnails.
• Dribbble, Kern AI Infrastructure: how to make a dark technical site feel premium.
• Dribbble, Helio AI hero: hero layout and motion.
• Dribbble, AI Agent ASCII Website: the ASCII-as-art direction overall.
None of these is the answer on its own. Take the parts above and keep the overall feel calm and polished.

━━━━━━━━━━━━━━━━━━━━

*5. What I'd like back first*
• Homepage hero, desktop and mobile, in both accent colours.
• One ASCII motion test (the candles drawing in). A screen recording is fine.
• Then the full homepage once we've agreed the hero.

*Still open, I'll come back to you on*
• Name on the site: Mounir, Goshawk, or Unbiased Trading as the main brand.
• Domain: keep unbiasedtrading.info or move to a personal one.
• Real stats for the proof strip, the timeline dates, and the free education links.
• Which tools go in the tools grid.

Shout if anything's unclear :pray:

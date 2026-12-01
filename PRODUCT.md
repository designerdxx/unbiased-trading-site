# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Static HTML/CSS/JS, no framework (Lee's instruction, 2026-12-01). ASCII art drawn on `<canvas>`.

## Users

- **Primary:** retail and semi-pro traders who code, or want to, landing from YouTube, X or a search. They want to know in about 10 seconds who Mounir is, why he's worth listening to, where to watch him, and how to learn from him.
- **Secondary:** sponsors and partners checking audience and credibility (served later by `/partners`), and the occasional agency lead (served by one small link and `/agency`).

## Product Purpose

unbiasedtrading.info moves from an agency sales page ("we build backtests and algos, book a call") to a content-first hub for Mounir as a person and a brand. Success means a visitor subscribes to the newsletter or the YouTube channel. The agency becomes one small link.

## Positioning

A practitioner who builds trading algorithms *and* teaches others to build theirs. He sells education and tools, not signals. Hero line (from the brief): "I build trading algorithms and teach traders to build theirs."

## Operating Context

Visitors arrive mostly on mobile from video and social links. Homepage order (brief §1): hero → proof strip → about/timeline → building (CMG, AskEdgar, agency) → content (auto-pulled YouTube) → learn (free / paid) → partners (Clear Street featured) → tools → writing → newsletter → contact → footer with risk disclaimer.

## Capabilities and Constraints

- Round 1 covers the hero only (desktop 1440, mobile 390, green and amber accents) plus one ASCII motion test. The rest of the homepage waits until Mounir picks a hero.
- Motion: headings decode once on load; at most one moving ASCII piece per screen; respect `prefers-reduced-motion`; must stay fast on mobile.
- **Open (do not decide for him):** main brand name (Mounir / Goshawk / Unbiased Trading), surname, domain (keep .info or move to a personal one), real stats, timeline dates, free-education links, tools list.
- Confirmed by Lee 2026-12-01: his local time is **Dubai (Asia/Dubai)**. No photo is supplied yet, so use a clearly labelled placeholder.

## Brand Commitments

- Binding style guide from Mounir's brief: dark by default (near-black, off-white, grey secondary); ONE accent used sparingly, tested as terminal green vs warm amber; red/green only inside charts; clean sans (Inter/Geist) big and tight; mono (Geist Mono / JetBrains Mono) for labels, numbers, section names and ASCII; section labels as file paths (`~/about`).
- Voice: calm, Apple-clean, short lines. Nothing that reads as hype.
- Avoid: Matrix rain, neon, hacker cosplay, fake P&L tickers, "LIVE" badges or anything that looks like a trade signal, walls of text.

## Evidence on Hand

- Brief: `brief/website-brief.md`. Named partner: Clear Street. Worked with (per wireframe): SMB Capital, CenterPoint, Suncoast. Projects: CMG (crypto algo mentorship, launched 2025), AskEdgar (SEC filing analysis), Unbiased Trading agency. Courses: Backtest Bootcamp, CMG mentorship.
- **Absent, must not be fabricated:** stats, subscriber counts, returns, dates other than "2025 launched CMG" and "age 12 started coding", testimonials, surname, a photo.

## Product Principles

1. Credibility comes from content and track record, never from hype or performance claims.
2. One thing moves. Everything else is still, quiet and legible.
3. The person comes first and the business second. The agency is a footnote.
4. Never look like a signal seller. Charts are illustrations of the craft, not live data.

## Accessibility & Inclusion

WCAG AA contrast on all text. Full `prefers-reduced-motion` fallback (static art, no decode). Keyboard-reachable controls with visible focus.

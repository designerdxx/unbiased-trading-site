/* Variant A (Terminal Calm): hero motion.
 * One focal point at a time, in this order:
 *   1. `whoami` types after the prompt (cursor solid while typing, then blinks; the blink stops ~6s later).
 *   2. The name decodes (surname 40ms behind); the one-liner and buttons fade up as it settles.
 *   3. The chart sweeps in left to right (decelerating stagger, 22 -> 48ms per candle); the accent rides the
 *      sweep and the last candle forms with the full wick-then-spring formation.
 * Live tape (one rAF engine; first step once the blink has stopped, then every 0.9-2.0s / UT.speed, random):
 *   tape   - a time-seeded random walk with regimes (quiet stretches of dojis, normal chop, short trends,
 *            volatility bursts with gaps and long wicks). Mean reversion to a wandering mid plus soft walls keep it
 *            inside the 35 rows without ever rescaling (no clipping, no shrinking candles). Replay reseeds.
 *   slide  - the moving layer eases one slot left (430ms smootherstep: zero velocity AND acceleration at both ends),
 *            sub-character via translateX in `ch`; at the end one snap rebuilds the tape string and resets the
 *            transform in the same frame (same pixels). The tape string is rebuilt once per step, never per frame.
 *   form   - starts as the slide settles (82%, < 2px left to travel, on a still layer): open tick, wicks extend
 *            (110ms), then the body springs open -> close (w 26, z .5; <= 1 row of overshoot; 400ms in all).
 *   handoff- 70ms after the candle settles the accent moves from the previous head to the new candle.
 * Hover: the bright reveal follows the cursor on a critically damped spring (~150ms), grows in from radius 0
 *   (ease-out, 240ms) when the cursor enters the chart / portrait and shrinks with an exponential decay on leave.
 * Hero buttons: 150ms hover + 120ms pressed scale(0.98) (the page's press timing), the page's one curve.
 * Motion off / reduced motion: the static page at once, cursor solid, chart still; hover follows without lag.
 * The chart is rebuilt from the markup's own candles, so the first rendered frame equals the static design.
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const main = document.querySelector('body > main');
  const fig = $('a-chart');
  if (!main || !fig) return;
  const [dimPre, litPre] = fig.querySelectorAll('pre');
  const cmd = $('a-cmd'), cursor = $('a-cursor');
  const name1 = $('a-name1'), name2 = $('a-name2');
  const line = $('a-line'), cta = $('a-cta');
  const portrait = main.querySelector('[data-portrait]');
  const CMD = cmd.textContent, NAME1 = name1.textContent, NAME2 = name2.textContent;

  /* ---------------- motion tokens (one curve, one UI duration, one entrance duration) ---------------- */
  const EASE = 'cubic-bezier(.22,1,.36,1)'; // same curve as UT.reveal (runtime) for every entrance
  const ENTER = 500;                        // entrance duration, = UT.reveal
  const UI = 150;                           // hover, user-initiated (< 300ms)
  const PRESS = 120;                        // pressed scale, = the rest of the page's press timing
  const easeOut = (p) => 1 - Math.pow(1 - p, 4);             // frame-driven stand-in for EASE
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const clamp01 = (v) => clamp(v, 0, 1);

  /* hero buttons: hover + pressed state, and keep the interactive column above the decorative chart */
  const css = document.createElement('style');
  css.textContent =
    '#top > section { z-index: 1 }' +
    '#top [data-btn] { transition: background-color ' + UI + 'ms ' + EASE + ', box-shadow ' + UI + 'ms ' + EASE + ', color ' + UI + 'ms ' + EASE + ', transform ' + PRESS + 'ms ' + EASE + ' }' +
    'html[data-motion="on"] #top [data-btn]:active { transform: scale(0.98) }' +
    'html[data-motion="off"] #top [data-btn] { transition: none }' +
    '#top [data-btn="solid"]:hover { background-color: #ffffff !important }' +
    '#top [data-btn="ghost"]:hover { background-color: rgba(237,237,234,0.08) !important }' +
    '#top [data-btn="chip"]:hover { background-color: rgba(237,237,234,0.08) !important; color: #ededea !important }' +
    '#top [data-btn="join"]:hover { background-color: rgba(237,237,234,0.12) !important }';
  document.head.appendChild(css);
  {
    const [solid, ghost] = cta.querySelectorAll('a');
    if (solid) solid.dataset.btn = 'solid';
    if (ghost) ghost.dataset.btn = 'ghost';
    const head = main.querySelector('#top > header');
    const chip = head && head.querySelector('button');
    const join = head && head.querySelector('a[href="#newsletter"]');
    if (chip) chip.dataset.btn = 'chip';
    if (join) join.dataset.btn = 'join';
  }

  /* ---------------- chart model ---------------- */
  /* The approved look: Geist Mono 12/16, bodies `###` (up, ink) / `===` (down, grey) on a 5-column pitch, `|` wicks
   * on the body's centre column, `·` grid rows every 8 rows. 30 slots x 35 rows; the static markup is the end state. */
  const ROWS = 35, SLOTS = 30, STEP = 5, C0 = 2, COLS = 150;
  const DOT_ROWS = [2, 10, 18, 26, 34];
  const BG = '#0b0b0c';
  const PAL = {
    dim: { dot: '#2c2c30', g: '#7f7f7b', w: '#ededea', a: 'var(--accent)' },
    lit: { dot: '#5c5c60', g: '#c9c9c5', w: '#ffffff', a: 'var(--accent)' },
  };
  /* hand-off cells: accent while the <pre> carries --ho, their own colour once it is removed (no rebuild) */
  Object.values(PAL).forEach((p) => { p.hw = 'var(--ho, ' + p.w + ')'; p.hg = 'var(--ho, ' + p.g + ')'; p.td = 'transparent'; });

  /* read the designed candles back out of the static markup (rows: 0 = top) */
  function parseCandles(text) {
    const rows = text.split('\n');
    const at = (r, c) => (rows[r] || '')[c] || ' ';
    const out = [];
    for (let i = 0; i < SLOTS; i++) {
      const c = C0 + STEP * i;
      let top = -1, bot = -1, hi = -1, lo = -1, up = true;
      for (let r = 0; r < ROWS; r++) {
        const b = at(r, c), w = at(r, c + 1);
        if (b === '#' || b === '=') { if (top < 0) { top = r; up = b === '#'; } bot = r; }
        if (b === '#' || b === '=' || w === '|') { if (hi < 0) hi = r; lo = r; }
      }
      if (top < 0) return null;
      out.push({ hi, lo, open: up ? bot : top, close: up ? top : bot, up });
    }
    return out;
  }
  const DESIGN = parseCandles(dimPre.textContent);
  if (!DESIGN) return;

  /* rng (mulberry32), seeded from the clock on every intro: each load and each Replay gets its own tape */
  let seed = 0;
  const rng = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += rng(); return (u - 3) * 1.414; }; // ~N(0,1)
  const pick = (a) => a[(rng() * a.length) | 0];
  const between = (a, b) => a + rng() * (b - a);

  /* market regimes (row units; up = smaller row). `every` = ms between candles (start to start, / UT.speed).
   * Bursts cluster volatility and are followed by calm, like a real tape. */
  const REGIME = {
    quiet:  { sig: 1.0, doji: 0.25, pin: 0.05, gap: 0,    wick: [0, 1, 1, 1, 2],       every: [1450, 2000], len: [3, 7], next: { normal: 0.7, trend: 0.2, burst: 0.1 } },
    normal: { sig: 2.6, doji: 0.08, pin: 0.10, gap: 0.10, wick: [1, 1, 1, 2, 2, 3],    every: [1050, 1800], len: [2, 6], next: { quiet: 0.35, trend: 0.4, burst: 0.25 } },
    trend:  { sig: 1.8, doji: 0.05, pin: 0.05, gap: 0.08, wick: [0, 1, 1, 2, 2],       every: [950, 1500],  len: [3, 7], next: { normal: 0.6, quiet: 0.2, burst: 0.2 }, drift: 1.3 },
    burst:  { sig: 3.6, doji: 0.04, pin: 0.18, gap: 0.35, wick: [1, 2, 3, 3, 4, 5],    every: [900, 1250],  len: [2, 4], next: { normal: 0.55, quiet: 0.45 } },
  };
  const B_TOP = 2, B_BOT = ROWS - 3; // bodies live in rows 2..32, wicks may reach 0..34 (never past)
  const MID = 17;
  let tape = null;
  function reseed() {
    seed = (Date.now() ^ Math.floor(performance.now() * 1000) ^ Math.floor(Math.random() * 0x7fffffff)) | 0;
    tape = { reg: 'normal', left: 1 + Math.floor(rng() * 4), dir: -1, mid: MID, gap: 0, longWicks: 0 };
  }
  function nextRegime(at) {
    let u = rng(), name = 'normal';
    for (const [k, p] of Object.entries(REGIME[tape.reg].next)) if ((u -= p) < 0) { name = k; break; }
    const R = REGIME[name];
    tape.reg = name;
    tape.left = R.len[0] + Math.floor(rng() * (R.len[1] - R.len[0] + 1));
    /* trends lean toward the side with room (65%), so the tape wanders without hugging an edge */
    const room = Math.sign(tape.mid - at) || 1;
    tape.dir = rng() < 0.65 ? room : -room;
  }
  /* next candle: open at the last close (or gap), body from the regime, pulled toward a wandering mid; soft walls
   * near the edges re-normalise the walk smoothly (the pull grows with proximity), so nothing is ever rescaled */
  function nextCandle(prev) {
    if (--tape.left < 0) nextRegime(prev.close);
    const R = REGIME[tape.reg];
    tape.mid = clamp(tape.mid + gauss() * 1.1, 9, 25);
    let open = prev.close;
    if (tape.gap) {                                     // a click asked for a gap: 2-4 rows, toward the side with room
      open += tape.gap; tape.gap = 0;
    } else if (rng() < R.gap) open += (rng() < 0.5 ? -1 : 1) * (1 + Math.floor(rng() * (tape.reg === 'burst' ? 3 : 2)));
    open = clamp(open, B_TOP, B_BOT);
    let pull = (tape.mid - open) * 0.06;
    if (open < 7) pull += (7 - open) * 0.5;
    if (open > ROWS - 8) pull -= (open - (ROWS - 8)) * 0.5;
    const u = rng();
    let body, wUp, wDn;
    if (u < R.doji) {                                   // doji: one-row body; sometimes long-legged
      body = 0;
      const legs = rng() < 0.3 ? [2, 3, 4, 5] : [0, 1, 1, 2];
      wUp = pick(legs); wDn = pick(legs);
    } else if (u < R.doji + R.pin) {                    // pin bar: small body, one long wick
      body = gauss() * 0.8 + pull * 0.5;
      const long = 3 + Math.floor(rng() * 4), short = pick([0, 0, 1]);
      if (rng() < 0.5) { wUp = long; wDn = short; } else { wUp = short; wDn = long; }
    } else {                                            // regular body; 1 in 12 is a strong (2 sigma) candle
      body = gauss() * R.sig * (rng() < 0.083 ? 2 : 1) + (R.drift ? tape.dir * R.drift : 0) + pull;
      wUp = pick(R.wick); wDn = pick(R.wick);
    }
    if (tape.longWicks > 0) { tape.longWicks--; wUp = Math.max(wUp, 2 + Math.floor(rng() * 4)); wDn = Math.max(wDn, 2 + Math.floor(rng() * 4)); }
    const close = clamp(open + clamp(Math.round(body), -9, 9), B_TOP, B_BOT); // strongest body: 10 rows
    const top = Math.min(open, close), bot = Math.max(open, close);
    return {
      open, close, up: close < open || (close === open && rng() < 0.5),
      hi: Math.max(0, top - wUp),                       // wicks shorten at the edge, the candle never moves or clips
      lo: Math.min(ROWS - 1, bot + wDn),
    };
  }
  const interval = () => { const e = REGIME[tape.reg].every; return between(e[0], e[1]); };

  /* ---------------- candle formation ---------------- */
  /* underdamped spring step response 0 -> 1 (t in seconds) */
  function spring(t, w, z) {
    const wd = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
  }
  const peakOf = (z) => Math.exp((-Math.PI * z) / Math.sqrt(1 - z * z));
  /* intro landing (the sweep's last candle): w 16, z .45, peak ~220ms, settles ~550ms */
  const INTRO_BODY = { w: 16, z: 0.45, peak: peakOf(0.45), ms: 520 };
  const WICK = 200, BODY_AT = 170, FORM = BODY_AT + INTRO_BODY.ms;
  /* live tape, compressed for the 0.9-2.0s cadence: w 26, z .5 (peak ~140ms, <= 1.6% left at 320ms) */
  const LIVE_BODY = { w: 26, z: 0.5, peak: peakOf(0.5), ms: 320 };
  const L_WICK = 110, L_BODY_AT = 80, L_FORM = L_BODY_AT + LIVE_BODY.ms; // 400ms

  /* body end (rows from the open) for a body of `len` rows, `t` ms after the body starts:
   * the spring's approach maps onto the body, its overshoot maps onto at most ONE row past the close */
  function bodyRows(len, t, S = INTRO_BODY) {
    if (len === 0 || t <= 0) return 0;
    if (t >= S.ms) return len;
    const s = spring(t / 1000, S.w, S.z);
    return s <= 1 ? len * s : len + Math.min(1, (s - 1) / S.peak);
  }

  function shape(k, wickE, body) {
    const dir = Math.sign(k.close - k.open);
    const end = k.open + dir * Math.round(body);
    const top = Math.min(k.open, end), bot = Math.max(k.open, end);
    return {
      open: k.open, close: end, up: k.up,
      hi: Math.min(top, Math.round(k.open + (k.hi - k.open) * wickE)),
      lo: Math.max(bot, Math.round(k.open + (k.lo - k.open) * wickE)),
    };
  }
  /* full formation, t ms in: open tick -> wicks extend (anticipation) -> body springs open -> close */
  function formFull(k, t) {
    if (t >= FORM) return k;
    return shape(k, easeOut(clamp01(t / WICK)), bodyRows(Math.abs(k.close - k.open), t - BODY_AT));
  }
  /* live formation, same shape, 400ms */
  function formLive(k, t) {
    if (t >= L_FORM) return k;
    return shape(k, easeOut(clamp01(t / L_WICK)), bodyRows(Math.abs(k.close - k.open), t - L_BODY_AT, LIVE_BODY));
  }
  /* quick formation for the intro sweep (220ms): wick leads the body by 40ms, both ease out */
  const QUICK = 220;
  function formQuick(k, t) {
    if (t >= QUICK) return k;
    return shape(k, easeOut(clamp01(t / 160)), Math.abs(k.close - k.open) * easeOut(clamp01((t - 40) / 180)));
  }
  const keyOf = (list) => list.map((k) => (k ? k.hi + ',' + k.close + ',' + k.lo : '-')).join(';');

  /* ---------------- painting ---------------- */
  const blank = (w) => {
    const ch = [], cl = [];
    for (let r = 0; r < ROWS; r++) { ch.push(new Array(w).fill(' ')); cl.push(new Array(w).fill('')); }
    return { ch, cl };
  };
  /* mode: 'n' its own colours, 'a' accent, 'h' hand-off (accent while the <pre> carries --ho) */
  function drawCandle(g, k, c, mode) {
    const top = Math.min(k.open, k.close), bot = Math.max(k.open, k.close);
    const pre = mode === 'h' ? 'h' : '';
    const body = mode === 'a' ? 'a' : pre + (k.up ? 'w' : 'g');
    const wick = mode === 'a' ? 'a' : pre + 'g';
    for (let r = Math.max(0, k.hi); r <= Math.min(ROWS - 1, k.lo); r++) {
      if (r >= top && r <= bot) {
        for (let x = 0; x < 3; x++) { g.ch[r][c + x] = k.up ? '#' : '='; g.cl[r][c + x] = body; }
      } else { g.ch[r][c + 1] = '|'; g.cl[r][c + 1] = wick; }
    }
  }
  function paint(list, accentIdx, hoIdx) {
    const g = blank(COLS);
    list.forEach((k, i) => k && drawCandle(g, k, C0 + STEP * i, i === accentIdx ? 'a' : i === hoIdx ? 'h' : 'n'));
    return g;
  }
  function dots(occ) {
    const g = blank(COLS);
    for (const r of DOT_ROWS) {
      for (let c = 1; c < COLS; c += 4) if (!occ || occ.ch[r][c] === ' ') { g.ch[r][c] = '·'; g.cl[r][c] = 'dot'; }
    }
    return g;
  }
  /* opaque: glyph runs carry the page background so the still dots under a moving candle stay hidden.
   * 'td' = transparent dot (never opaque): a layout twin of a merged-string dot, see the live tape notes */
  const OPAQUE = '; background: ' + BG;
  function serRow(row, cls, pal, bg, from) {
    let end = row.length - 1;
    while (end >= from && row[end] === ' ') end--;
    let s = '';
    for (let c = from; c <= end; ) {
      if (row[c] === ' ') { s += ' '; c++; continue; }
      let run = '';
      const k = cls[c];
      while (c <= end && row[c] !== ' ' && cls[c] === k) run += row[c++];
      s += '<span style="color: ' + pal[k] + (k === 'td' ? '' : bg) + '">' + run + '</span>';
    }
    return s;
  }
  function serialize(g, pal, opaque) {
    return g.ch.map((row, r) => serRow(row, g.cl[r], pal, opaque ? OPAQUE : '', 0)).join('\n');
  }
  const GHOST = {};
  ['dot', 'g', 'w', 'a', 'hw', 'hg', 'td'].forEach((k) => { GHOST[k] = 'transparent'; });
  const PRES = [[dimPre, PAL.dim], [litPre, PAL.lit]];

  /* rest / intro: one string per <pre>, dots merged in (the static design's markup shape).
   * Both layers come from one cell grid so the hover layer can never drift from the dim one. */
  let live = null; // the layered DOM while the tape runs
  function render(list, accentIdx) {
    live = null;
    const g = paint(list, accentIdx, -1);
    const d = dots(g);
    for (const r of DOT_ROWS) for (let c = 0; c < COLS; c++) if (d.ch[r][c] !== ' ') { g.ch[r][c] = d.ch[r][c]; g.cl[r][c] = d.cl[r][c]; }
    PRES.forEach(([pre, pal]) => { pre.style.removeProperty('--ho'); pre.innerHTML = serialize(g, pal); });
  }

  let candles = DESIGN.slice();
  const renderRest = () => render(candles, candles.length - 1);

  /* live tape: per <pre>
   *   dots (absolute, still, built once)
   *   move (block, composited, the only thing that translates)
   *     tape  slots 0..28, rebuilt ONCE per step (at the snap)
   *     head  slot 29 (a one-candle string, rebuilt only when the forming candle gains a row)
   *   next  outside `move`: holds the new candle while it starts forming during the slide's
   *         settle, so the forming candle never travels; it hands over to `head` at the snap (same position).
   * Glyph x positions in the static string drift by up to +0.47px toward the right on the five dot rows (every
   * split inline item is rounded up to 1/64px). So the live layers keep the merged string's item structure:
   * `tape` carries transparent twins of the dots, and each `head` / `next` row is prefixed with a transparent ghost of
   * the tape row. Same items, same sub-pixel positions: going live, the snap and motion-off move nothing. */
  const HEAD_COL = C0 + STEP * (SLOTS - 1);
  const twinDots = (g, r, upto) => { for (let c = 1; c < upto; c += 4) if (g.ch[r][c] === ' ') { g.ch[r][c] = '·'; g.cl[r][c] = 'td'; } };
  function enterLive() {
    const abs = 'position: absolute; top: 0; left: ';
    PRES.forEach(([pre, pal]) => {
      pre.style.removeProperty('--ho');
      pre.innerHTML =
        '<span style="' + abs + '0">' + serialize(dots(null), pal) + '</span>' +
        '<span data-move style="display: block; position: relative; will-change: transform">' +
        '<span data-tape></span><span data-head style="' + abs + '0"></span></span>' +
        '<span data-next style="' + abs + '0"></span>';
    });
    const q = (sel) => PRES.map(([pre, pal]) => [pre.querySelector(sel), pal]);
    live = { move: q('[data-move]').map(([el]) => el), tape: q('[data-tape]'), head: q('[data-head]'), next: q('[data-next]'), x: 0 };
    setTape(tapeModel(candles.slice(0, SLOTS - 1), -1));
    setSlot(live.head, candles[SLOTS - 1], 'a');
    ensureFx();
  }
  /* slots 0..28 as a cell grid + its ghost rows (built once per step, before the slide) */
  function tapeModel(list, hoIdx) {
    const g = paint(list, -1, hoIdx);
    for (const r of DOT_ROWS) twinDots(g, r, HEAD_COL);
    const ends = g.ch.map((row) => { let e = row.length - 1; while (e >= 0 && row[e] === ' ') e--; return e + 1; });
    return { g, ends, ghost: g.ch.map((row, r) => serRow(row, g.cl[r], GHOST, '', 0)) };
  }
  function setTape(model) {
    live.model = model;
    live.tape.forEach(([el, pal]) => { el.innerHTML = serialize(model.g, pal, true); });
  }
  function setSlot(layer, k, mode, model = live.model) {
    let g = null;
    if (k) { g = blank(COLS); drawCandle(g, k, HEAD_COL, mode); }
    layer.forEach(([el, pal]) => {
      el.innerHTML = !g ? '' : g.ch.map((row, r) => (row[HEAD_COL] === ' ' && row[HEAD_COL + 1] === ' ' ? ''
        : model.ghost[r] + ' '.repeat(HEAD_COL - model.ends[r]) + serRow(row, g.cl[r], pal, OPAQUE, HEAD_COL))).join('\n');
    });
  }
  function setX(x) {
    if (x === live.x) return;
    live.x = x;
    const v = x ? 'translateX(' + x.toFixed(4) + 'ch)' : '';
    live.move.forEach((el) => { el.style.transform = v; });
    if (fx) fx.move.style.transform = v; // the hover highlight rides with its candle
  }
  const setHo = (on) => PRES.forEach(([pre]) => (on ? pre.style.setProperty('--ho', 'var(--accent)') : pre.style.removeProperty('--ho')));

  /* ---------------- run control ---------------- */
  let run = 0, anims = [], blink = null, blinkTimer = 0, blinkEnd = 0;
  const timers = new Set(), rafs = new Set();
  let state = UT.motion ? 'pending' : 'static'; // pending | intro | idle | static
  const alive = (id) => id === run && UT.motion;
  const sleep = (ms, id) => new Promise((res) => {
    const h = setTimeout(() => { timers.delete(h); res(alive(id)); }, ms / UT.speed);
    timers.add(h);
  });
  /* frame-driven tween; fn gets progress 0..1 and the elapsed DESIGNED ms (speed already applied) */
  const frames = (ms, id, fn) => new Promise((res) => {
    const t0 = performance.now();
    let h = 0;
    const tick = (now) => {
      rafs.delete(h);
      if (!alive(id)) return res(false);
      const p = Math.min(1, ((now - t0) * UT.speed) / ms);
      fn(p, p * ms);
      if (p < 1) { h = requestAnimationFrame(tick); rafs.add(h); } else res(true);
    };
    h = requestAnimationFrame(tick); rafs.add(h);
  });

  function stopAll() {
    run++;
    timers.forEach(clearTimeout); timers.clear();
    rafs.forEach(cancelAnimationFrame); rafs.clear();
    anims.forEach((a) => a.cancel());
    anims = [];
    stopTape();
    clearFx();
  }

  /* ---------------- text pieces ---------------- */
  const SCRAMBLE = '!<>-_\\/[]{}=+*^?#01';
  function decode(el, final, ms, id) {
    el.style.opacity = '';
    return frames(ms, id, (p) => {
      const n = Math.floor(easeOut(p) * final.length); // characters settle fast, the last ones land gently
      let s = final.slice(0, n);
      for (let i = n; i < final.length; i++) s += final[i] === ' ' ? ' ' : SCRAMBLE[(Math.random() * SCRAMBLE.length) | 0];
      el.textContent = p < 1 ? s : final;
    });
  }
  async function type(el, text, cps, id) {
    for (let i = 1; i <= text.length; i++) {
      el.textContent = text.slice(0, i);
      if (i < text.length && !(await sleep((1000 / cps) * (0.6 + Math.random() * 0.8), id))) return false;
    }
    return alive(id);
  }
  function fadeUp(el, delay) {
    el.style.opacity = '';
    el.style.transform = '';
    anims.push(el.animate(
      [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
      { duration: ENTER / UT.speed, delay: delay / UT.speed, easing: EASE, fill: 'backwards' }
    ));
  }
  /* blink for ~6s after the last keystroke, then rest solid (= static design) so it never competes with the chart */
  const BLINK_FOR = 6000;
  function startBlink() {
    stopBlink();
    blink = cursor.animate(
      [{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }],
      { duration: 1060, iterations: Infinity }
    );
    blink.playbackRate = UT.speed;
    blinkTimer = setTimeout(stopBlink, BLINK_FOR / UT.speed);
    blinkEnd = performance.now() + BLINK_FOR / UT.speed;
  }
  function stopBlink() {
    clearTimeout(blinkTimer);
    if (blink) { blink.cancel(); blink = null; }
  }

  /* ---------------- states ---------------- */
  function hideHero() {
    cmd.textContent = '';
    name1.style.opacity = '0';
    name2.style.opacity = '0';
    [line, cta].forEach((el) => { el.style.opacity = '0'; el.style.transform = 'translateY(10px)'; });
    fig.style.opacity = '0';
    render([], -1);
  }

  /* the static page, exactly (chart keeps whatever tape it has) */
  function finalize() {
    stopAll();
    state = 'static';
    stopBlink();
    cmd.textContent = CMD;
    name1.textContent = NAME1; name2.textContent = NAME2;
    [name1, name2, line, cta, fig].forEach((el) => { el.style.opacity = ''; el.style.transform = ''; });
    renderRest();
  }

  /* ---------------- chart motion ---------------- */
  /* intro sweep: candle i starts at START[i]; gaps decelerate 22 -> 48ms (<= 50ms per item).
   * The accent rides the newest started candle; the last one gets the full formation. */
  const START = [0];
  for (let i = 1; i < SLOTS; i++) START.push(START[i - 1] + 22 + 26 * ((i - 1) / (SLOTS - 2)));
  const SWEEP = START[SLOTS - 1] + FORM;
  function drawIn(id) {
    let key = '';
    return frames(SWEEP, id, (p, t) => {
      const list = new Array(SLOTS).fill(null);
      let head = -1;
      for (let i = 0; i < SLOTS; i++) {
        const dt = t - START[i];
        if (dt < 0) break;
        head = i;
        list[i] = i === SLOTS - 1 ? formFull(candles[i], dt) : formQuick(candles[i], dt);
      }
      const k = head + '|' + keyOf(list);
      if (k !== key) { key = k; render(list, head); }
    });
  }

  /* ---------------- live tape engine (one rAF loop, no per-frame string building) ---------------- */
  const SL = 430;                          // slide, designed ms
  const FS = Math.round(SL * 0.82);        // the new candle starts forming as the slide settles (< 2px left)
  const HOLD = 70;                         // settled candle -> accent hand-off
  const BUSY = FS + L_FORM + HOLD;         // 823ms of motion per step
  const REST_MIN = 120;                    // always some stillness between the hand-off and the next slide
  const smoother = (p) => p * p * p * (p * (p * 6 - 15) + 10); // ease-in-out; zero velocity + acceleration at both ends
  const DT_MAX = 34;                       // a long frame slows the tape for that frame instead of jumping it
  let eng = null, heroVisible = true;

  function startTape(id, firstWait) {
    stopTape();
    state = 'idle';
    enterLive();
    eng = { id, t: -firstWait, step: null, every: 0, last: 0, raf: 0, parked: false, hold: 0, rush: 0, pending: false };
    eng.raf = requestAnimationFrame(tapeTick);
  }
  function stopTape() {
    if (eng) cancelAnimationFrame(eng.raf);
    eng = null;
  }
  function resumeTape() {
    const E = eng;
    if (!E || !E.parked || !heroVisible || document.hidden || !alive(E.id)) return;
    E.parked = false; E.last = 0;
    E.raf = requestAnimationFrame(tapeTick);
  }
  function tapeTick(now) {
    const E = eng;
    if (!E || !alive(E.id) || !live) return;
    E.raf = 0;
    if (document.hidden || !heroVisible) { E.parked = true; return; } // off-screen: the loop and its clock stop
    E.t += (E.last ? Math.min(now - E.last, DT_MAX) : 0) * UT.speed;
    E.last = now;
    /* a click effect is on screen: finish the current step, start no new one (one focal event at a time) */
    if (E.hold) {
      if (!E.step) E.t = Math.min(E.t, -1);
      else if (E.step.handed) E.t = Math.min(E.t, E.every - 1);
    }
    if (E.t >= 0) {
      if (!E.step) {
        const next = nextCandle(candles[SLOTS - 1]);
        /* the post-snap tape is known now: its grid + ghost rows serve `next` during the settle and the snap */
        E.step = { next, model: tapeModel(candles.slice(1, SLOTS), SLOTS - 2), snapped: false, handed: false, key: '' };
        /* start-to-start, 0.9-2.0s by regime; a click burst runs at the minimum */
        E.every = E.rush > 0 ? BUSY + REST_MIN : Math.max(interval(), BUSY + REST_MIN);
        if (E.rush > 0) E.rush--;
      }
      stepAt(E.step, E.t);
      if (E.t >= E.every) { E.t -= E.every; E.step = null; }
    }
    E.raf = requestAnimationFrame(tapeTick);
  }
  function stepAt(S, t) {
    /* 1. slide: only the transform changes per frame */
    if (!S.snapped) {
      if (t < SL) setX(-STEP * smoother(t / SL));
      else {
        /* snap, all in this frame: shift the tape string (its one rebuild this step), the old head joins it and
         * keeps the accent through --ho, the forming candle moves from `next` to `head` (same spot), transform 0 */
        candles = candles.slice(1).concat([S.next]);
        setTape(S.model);
        setHo(true);
        setSlot(live.next, null);
        S.key = '';
        setX(0);
        S.snapped = true;
        hoverRefresh(); // the candle under the pointer changed
      }
    }
    /* 2. form (overlaps the slide's settle on the still `next` layer); redraw only when a row changes */
    if (t >= FS && !S.handed) {
      const k = formLive(S.next, t - FS);
      const key = (S.snapped ? 'h' : 'n') + keyOf([k]);
      if (key !== S.key) { S.key = key; setSlot(S.snapped ? live.head : live.next, k, 'n', S.model); }
    }
    /* 3. accent hand-off once the candle has settled */
    if (!S.handed && t >= BUSY) {
      setHo(false);
      setSlot(live.head, S.next, 'a');
      S.handed = true;
      if (eng.pending) { eng.pending = false; eng.every = Math.max(t, BUSY + REST_MIN); }
      if (eng.onHanded) { const f = eng.onHanded; eng.onHanded = null; f(); }
      hoverRefresh();
    }
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((en) => { heroVisible = en[en.length - 1].isIntersecting; resumeTape(); }).observe(fig);
  }
  document.addEventListener('visibilitychange', resumeTape);


  /* ---------------- interaction: hover price tick + candle highlight, random click events ---------------- */
  /* Fine pointers only, live tape only (motion on, after the intro), never under the copy column.
   * One overlay <pre> on top of both layers (no mask: it only draws where the pointer is, inside the reveal):
   *   hl  the hovered candle, a step brighter (rides the slide with the tape; retargets at the snap)
   *   fx  click effects (ripple / accent fill), drawn over a still tape (the tape holds while they play)
   * plus a mono price tick just right of the chart that glides to the hovered candle's close (150ms ease-out).
   * Overlays reuse the merged string's cell grid and run boundaries, so they sit on the glyphs they cover. */
  const FINE = window.matchMedia('(hover: hover) and (pointer: fine)');
  const copyCol = main.querySelector('#top > section');
  const CH = 7.2, LH = 16;                                   // 12px Geist Mono: 0.6em advance, 16px rows
  const HL = { w: '#ffffff', g: '#e4e4e0', wick: '#f2f2ee' };
  const SCR = '#=|·';
  let fx = null, hoverSlot = -1, fxBusy = false, lastEvent = '';
  function ensureFx() {
    if (fx) return fx;
    const pre = document.createElement('pre');
    pre.setAttribute('aria-hidden', 'true');
    pre.style.cssText = "position: absolute; inset: 0; margin: 0; font: 400 12px/16px 'Geist Mono', ui-monospace, Menlo, monospace; letter-spacing: 0; white-space: pre; color: #ededea; pointer-events: none";
    pre.innerHTML = '<span data-fxmove style="display: block; position: relative; will-change: transform">' +
      '<span data-hl style="position: absolute; left: 0; top: 0; opacity: 0; transition: opacity ' + UI + 'ms ' + EASE + '"></span></span>' +
      '<span data-fx style="position: absolute; left: 0; top: 0"></span>';
    const tick = document.createElement('span');
    tick.setAttribute('aria-hidden', 'true');
    tick.style.cssText = "position: absolute; left: calc(100% + 6px); top: 0; font: 400 11px/16px 'Geist Mono', ui-monospace, Menlo, monospace; " +
      'letter-spacing: 0; white-space: pre; color: #7f7f7b; pointer-events: none; opacity: 0; ' +
      'transition: opacity ' + UI + 'ms ' + EASE + ', transform ' + UI + 'ms ' + EASE;
    fig.appendChild(pre); fig.appendChild(tick);
    fx = { pre, move: pre.querySelector('[data-fxmove]'), hl: pre.querySelector('[data-hl]'), fx: pre.querySelector('[data-fx]'), tick };
    return fx;
  }
  function clearFx() {
    fxBusy = false; hoverSlot = -1;
    if (!fx) return;
    fx.hl.style.opacity = '0'; fx.hl.innerHTML = '';
    fx.fx.innerHTML = ''; fx.fx.getAnimations().forEach((a) => a.cancel());
    fx.tick.style.opacity = '0';
    fx.move.style.transform = '';
  }
  /* the merged rest grid (what the live layers show between steps) */
  function restGrid() {
    const g = paint(candles, SLOTS - 1, -1), d = dots(g);
    for (const r of DOT_ROWS) for (let c = 0; c < COLS; c++) if (d.ch[r][c] !== ' ') { g.ch[r][c] = d.ch[r][c]; g.cl[r][c] = d.cl[r][c]; }
    return g;
  }
  /* overlay string: `at(r, c)` -> [glyph, colour] draws an opaque cell there; everything else keeps the grid's
   * runs as transparent text, so every drawn cell lands exactly on the glyph it covers */
  function overlay(g, at, rows) {
    const out = [];
    for (let r = 0; r < ROWS; r++) {
      if (rows && !rows.has(r)) { out.push(''); continue; }
      const row = g.ch[r], cls = g.cl[r];
      let end = COLS - 1;
      while (end >= 0 && row[end] === ' ' && !at(r, end)) end--;
      let s = '';
      for (let c = 0; c <= end; ) {
        const hit = at(r, c);
        if (hit) { s += '<span style="color: ' + hit[1] + OPAQUE + '">' + hit[0] + '</span>'; c++; continue; }
        if (row[c] === ' ') { s += ' '; c++; continue; }
        let run = '';
        const k = cls[c];
        while (c <= end && row[c] !== ' ' && cls[c] === k && !at(r, c)) run += row[c++];
        s += '<span style="color: transparent">' + run + '</span>';
      }
      out.push(s);
    }
    return out.join('\n');
  }
  const price = (row) => (100 + (MID - row) * 0.35).toFixed(1);
  /* pointer -> chart slot (or -1): inside the chart, right of the copy column */
  function slotAt(x, y) {
    const f = fig.getBoundingClientRect(), k = f.width / 1094;
    if (y < f.top || y > f.bottom || x > f.right) return -1;
    if (copyCol && x < copyCol.getBoundingClientRect().right) return -1;
    const col = (x - f.left) / k / CH;
    const i = Math.round((col - C0 - 1) / STEP);
    return i >= 0 && i < SLOTS ? i : -1;
  }
  const fxReady = () => UT.motion && FINE.matches && state === 'idle' && live && eng;
  function hoverRefresh() {
    if (!fx) return;
    const i = fxReady() && inside ? slotAt(mx, my) : -1;
    hoverSlot = i;
    if (i < 0) { fx.hl.style.opacity = '0'; fx.tick.style.opacity = '0'; return; }
    const head = i === SLOTS - 1, forming = eng.step && !eng.step.handed;
    const k = head && forming && eng.step.snapped ? eng.step.next : candles[i];
    fx.tick.textContent = '◂ ' + price(k.close);
    fx.tick.style.transform = 'translateY(' + k.close * LH + 'px)';
    fx.tick.style.opacity = '1';
    /* the head keeps its accent; a candle mid-formation is not highlighted */
    if (head || fxBusy) { fx.hl.style.opacity = '0'; return; }
    const g = restGrid(), c0 = C0 + STEP * i, top = Math.min(k.open, k.close), bot = Math.max(k.open, k.close);
    const rows = new Set();
    for (let r = k.hi; r <= k.lo; r++) rows.add(r);
    fx.hl.innerHTML = overlay(g, (r, c) => {
      if (r < k.hi || r > k.lo || c < c0 || c > c0 + 2) return null;
      if (r >= top && r <= bot) return [k.up ? '#' : '=', k.up ? HL.w : HL.g];
      return c === c0 + 1 ? ['|', HL.wick] : null;
    }, rows);
    fx.hl.style.opacity = '1';
  }
  let hoverQueued = false;
  main.addEventListener('mousemove', () => {
    if (!fx || hoverQueued) return;
    hoverQueued = true;
    requestAnimationFrame(() => { hoverQueued = false; if (slotAt(mx, my) !== hoverSlot || hoverSlot < 0) hoverRefresh(); });
  });
  main.addEventListener('mouseleave', () => { if (fx) hoverRefresh(); });

  /* frame loop for a click effect (designed ms; ends itself) */
  function fxFrames(ms, fn) {
    const id = run, t0 = performance.now();
    return new Promise((res) => {
      let h = 0;
      const tick = (now) => {
        rafs.delete(h);
        if (!alive(id) || !fx) return res(false);
        const t = Math.min(ms, (now - t0) * UT.speed);
        fn(t);
        if (t < ms) { h = requestAnimationFrame(tick); rafs.add(h); } else res(true);
      };
      h = requestAnimationFrame(tick); rafs.add(h);
    });
  }
  /* 1. ripple: glyphs around the click scramble through # = | · and settle outward (front decelerates: ease-out),
   *    all settled by ~380ms; the characters step every 45ms, not every frame */
  async function ripple(cx, cy) {
    const g = restGrid(), R = 120, cells = new Map(), rows = new Set();
    let last = 0;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (g.ch[r][c] === ' ') continue;
      const d = Math.hypot((c + 0.5) * CH - cx, (r + 0.5) * LH - cy);
      if (d > R) continue;
      const ts = 40 + 340 * Math.pow(d / R, 1.7);
      cells.set(r * COLS + c, { ts, col: PAL.lit[g.cl[r][c]] || PAL.lit.w });
      rows.add(r); last = Math.max(last, ts);
    }
    let key = '';
    await fxFrames(last + 1, (t) => {
      const stepN = Math.floor(t / 45), live2 = [...cells.values()].filter((v) => t < v.ts).length;
      const k2 = stepN + ':' + live2;
      if (k2 === key) return;
      key = k2;
      fx.fx.innerHTML = overlay(g, (r, c) => {
        const v = cells.get(r * COLS + c);
        if (!v || t >= v.ts) return null;
        return [SCR[(r * 7 + c * 13 + stepN * 5) % SCR.length], v.col];
      }, rows);
    });
    fx.fx.innerHTML = '';
  }
  /* 2. accent fill: the click point flashes accent, the nearest candle re-forms in accent on the body spring
   *    (<= 1 row of overshoot), then the overlay fades out (ease-out) and the candle is itself again: <= 580ms */
  async function fill(cx, cy, slot) {
    const g = restGrid(), k = candles[slot], c0 = C0 + STEP * slot, len = Math.abs(k.close - k.open);
    const pc = Math.floor(cx / CH), pr = Math.floor(cy / LH);
    const rows = new Set([pr]);
    for (let r = Math.max(0, k.hi - 1); r <= Math.min(ROWS - 1, k.lo + 1); r++) rows.add(r);
    let key = '';
    await fxFrames(360, (t) => {
      const sh = shape(k, 1, bodyRows(len, t - 40, LIVE_BODY));
      const flash = t < 180;
      const kk = keyOf([sh]) + flash;
      if (kk === key) return;
      key = kk;
      const top = Math.min(sh.open, sh.close), bot = Math.max(sh.open, sh.close);
      fx.fx.innerHTML = overlay(g, (r, c) => {
        if (flash && r === pr && c === pc && (c < c0 || c > c0 + 2)) return ['+', 'var(--accent)'];
        if (c < c0 || c > c0 + 2) return null;
        if (r >= top && r <= bot) return [k.up ? '#' : '=', 'var(--accent)'];
        if (c === c0 + 1 && r >= sh.hi && r <= sh.lo) return ['|', 'var(--accent)'];
        if (g.ch[r][c] !== ' ' && g.cl[r][c] !== 'dot') return [g.ch[r][c], BG]; // hide the original until it is re-formed
        return null;
      }, rows);
    });
    const fade = fx.fx.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200 / UT.speed, easing: EASE, fill: 'forwards' });
    await fade.finished.catch(() => {});
    if (fx) { fx.fx.innerHTML = ''; fade.cancel(); }
  }
  /* 3. volatility burst: the next three candles come at the fastest cadence with long wicks */
  function burst() {
    tape.reg = 'burst'; tape.left = 2; tape.longWicks = 3;
    eng.rush = 3;
    stepNow();
  }
  /* 4. gap: the next candle opens 2-4 rows away from the last close, toward the side with room */
  function gap() {
    const close = candles[SLOTS - 1].close;
    const dir = close < 10 ? 1 : close > ROWS - 11 ? -1 : (Math.random() < 0.5 ? -1 : 1);
    tape.gap = dir * (2 + Math.floor(Math.random() * 3));
    stepNow();
  }
  /* bring the next step forward (keeping the 120ms of stillness after a hand-off) */
  function stepNow() {
    const E = eng;
    if (E.t < 0) E.t = 0;
    else if (E.step && E.step.handed) E.every = Math.max(E.t, BUSY + REST_MIN);
    else E.pending = true;
  }
  main.addEventListener('click', async (e) => {
    if (!fxReady() || fxBusy || e.button !== 0) return;
    if (e.target.closest('a, button, input, select, textarea, label, [role="button"]')) return;
    const f = fig.getBoundingClientRect(), z = f.width / 1094;
    if (slotAt(e.clientX, e.clientY) < 0) return;
    const cx = (e.clientX - f.left) / z, cy = (e.clientY - f.top) / z;
    /* mid-step only the tape events can queue; at rest any of the four, never the same twice in a row */
    const midStep = eng.step && !eng.step.handed;
    const pool = (midStep ? ['burst', 'gap'] : ['burst', 'gap', 'ripple', 'fill']).filter((n) => n !== lastEvent);
    const ev = pool[Math.floor(Math.random() * pool.length)];
    lastEvent = ev;
    main.dataset.utFx = ev; // the event now playing (read by tests)
    fxBusy = true;
    fx.hl.style.opacity = '0';
    if (ev === 'burst' || ev === 'gap') {
      (ev === 'burst' ? burst : gap)();
      /* stays the focal event until its candles have formed */
      const id = run, need = ev === 'burst' ? 3 : 1;
      let seen = 0;
      const wait = () => { if (!eng || eng.id !== id) return; if (++seen >= need) { fxBusy = false; hoverRefresh(); } else eng.onHanded = wait; };
      eng.onHanded = wait;
    } else {
      eng.hold++;
      const slot = Math.max(0, Math.min(SLOTS - 2, Math.round((cx / CH - C0 - 1) / STEP)));
      await (ev === 'ripple' ? ripple(cx, cy) : fill(cx, cy, slot));
      if (eng) eng.hold = Math.max(0, eng.hold - 1);
      fxBusy = false;
      hoverRefresh();
    }
  });

  /* ---------------- intro ---------------- */
  async function intro() {
    stopAll();
    const id = run;
    candles = DESIGN.slice();
    reseed(); // a new tape every load and every Replay
    if (!UT.motion) return finalize();
    state = 'intro';
    stopBlink();
    hideHero();

    /* text: type -> decode -> copy + buttons fade up as the name settles */
    if (!(await sleep(180, id))) return;
    if (!(await type(cmd, CMD, 13, id))) return;
    startBlink();
    if (!(await sleep(200, id))) return;
    const a = decode(name1, NAME1, 560, id);
    const b = sleep(40, id).then((ok) => ok && decode(name2, NAME2, 600, id));
    if (!(await sleep(300, id))) return;
    fadeUp(line, 0);
    fadeUp(cta, 40);
    await Promise.all([a, b]);
    if (!alive(id)) return;

    /* chart: the grid fades in, then the sweep */
    anims.push(fig.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ENTER / UT.speed, easing: EASE }));
    fig.style.opacity = '';
    if (!(await sleep(80, id))) return;
    if (!(await drawIn(id))) return;
    anims = [];
    renderRest();
    /* first new candle only after the cursor has stopped blinking */
    startTape(id, Math.max(0, blinkEnd - performance.now()) * UT.speed + between(400, 900));
  }

  /* ---------------- hover reveal (chart + portrait) ---------------- */
  /* position: critically damped spring, w = 26 rad/s (90% in ~150ms).
   * radius: eases out from its current size to full in 240ms on enter; exponential decay (tau 48ms) on leave. */
  const HW = 26, GROW = 240, TAU = 48;
  const R_CHART = 200, R_PORT = 150;
  let mx = -1e4, my = -1e4, inside = false;
  const pos = { x: -1e4, y: -1e4, vx: 0, vy: 0 };
  const rad = {
    chart: { r: 0, to: 0, from: 0, t0: 0, max: R_CHART },
    port: { r: 0, to: 0, from: 0, t0: 0, max: R_PORT },
  };
  let hoverRaf = 0, lastT = 0;
  const near = (el, x, y) => {
    if (!el) return false;
    const b = el.getBoundingClientRect();
    return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;
  };
  function retarget(now) {
    [['chart', fig], ['port', portrait]].forEach(([key, el]) => {
      const R = rad[key], want = inside && near(el, mx, my) ? R.max : 0;
      if (want !== R.to) { R.to = want; R.from = R.r; R.t0 = now; }
    });
  }
  function hoverTick(now) {
    hoverRaf = 0;
    const dt = Math.min(0.05, Math.max(0, (now - (lastT || now)) / 1000));
    lastT = now;
    retarget(now);
    const moving = UT.motion;
    const sp = UT.speed;
    /* fresh entry: start the spring at the cursor so the circle never swoops in from the last exit point */
    if (!moving || (rad.chart.r < 1 && rad.port.r < 1)) { pos.x = mx; pos.y = my; pos.vx = pos.vy = 0; }
    else {
      const w = HW * sp, e = Math.exp(-w * dt);
      [['x', 'vx', mx], ['y', 'vy', my]].forEach(([p, v, target]) => {
        const d = pos[p] - target, B = pos[v] + w * d;
        pos[p] = target + (d + B * dt) * e;
        pos[v] = (pos[v] - w * B * dt) * e;
      });
    }
    let busy = moving && (Math.abs(pos.x - mx) > 0.2 || Math.abs(pos.y - my) > 0.2);
    Object.values(rad).forEach((R) => {
      if (!moving) { R.r = R.to; return; }
      if (R.to > R.r) {
        R.r = R.from + (R.to - R.from) * easeOut(clamp01(((now - R.t0) * sp) / GROW));
      } else if (R.r > 0) {
        R.r *= Math.exp((-dt * 1000 * sp) / TAU);
        if (R.r < 0.5) R.r = 0;
      }
      if (R.r !== R.to) busy = true;
    });
    const k = 1440 / main.getBoundingClientRect().width; // undo the runtime's page zoom
    const f = fig.getBoundingClientRect();
    main.style.setProperty('--rx', ((pos.x - f.left) * k).toFixed(1) + 'px');
    main.style.setProperty('--ry', ((pos.y - f.top) * k).toFixed(1) + 'px');
    main.style.setProperty('--rr', rad.chart.r.toFixed(1) + 'px');
    if (portrait) {
      const q = portrait.getBoundingClientRect();
      main.style.setProperty('--px', ((pos.x - q.left) * k).toFixed(1) + 'px');
      main.style.setProperty('--py', ((pos.y - q.top) * k).toFixed(1) + 'px');
      main.style.setProperty('--pr', rad.port.r.toFixed(1) + 'px');
    }
    if (busy) kick(); else lastT = 0;
  }
  const kick = () => { if (!hoverRaf) hoverRaf = requestAnimationFrame(hoverTick); };
  main.addEventListener('mousemove', (e) => { mx = e.clientX; my = e.clientY; inside = true; kick(); });
  main.addEventListener('mouseleave', () => { inside = false; kick(); });
  window.addEventListener('scroll', () => { if (inside) kick(); }, { passive: true });
  /* at rest the reveal is closed: radius 0 (the markup's 200px / 150px defaults only matter with no script) */
  main.style.setProperty('--rr', '0px');
  main.style.setProperty('--pr', '0px');

  /* ---------------- wiring ---------------- */
  const REVEAL = 'main > section[id]:not(#top), main > footer';
  if (UT.motion) hideHero(); // before first paint where possible; UT.ready waits for fonts

  UT.ready(() => {
    UT.reveal(REVEAL);
    intro();
  });
  UT.on('replay', intro);
  UT.on('change', () => {
    if (!UT.motion) {
      if (state !== 'static') finalize();
      document.querySelectorAll(REVEAL).forEach((el) => { el.style.opacity = '1'; el.style.transform = 'none'; });
      kick(); // hover snaps to the cursor
      return;
    }
    if (blink) blink.playbackRate = UT.speed;
    if (state === 'static') {
      /* motion came back on after being off: no intro, just resume the live tape */
      stopAll();
      startTape(run, interval());
    }
  });
})();

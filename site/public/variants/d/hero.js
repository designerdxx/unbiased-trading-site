/* Variant D, Working paper: hero intro.
 * One rAF clock drives the whole intro (design-time ms, scaled live by UT.speed):
 *   0     metadata line fades in
 *   80    name decodes once (scramble -> settle, left to right)
 *   420   subtitle fades up, 520 abstract fades up
 *   700   figure rules fade in, 780 the ASCII candles draw in column by column
 *   1560  today's accent candle lands last with a soft glow that settles
 *   1660  the two buttons fade up; intro ends at ~2.1s
 * After the intro the chart becomes a living tape (see "living tape" below): every ~3.9-5s a new
 * candle forms at the right edge, the chart glides left one candle step and the oldest fades off.
 * End state of every step = the static page (inline styles are removed, not overwritten). */
(function () {
  const UT = window.UT;
  const intro = document.querySelector('section[aria-label="Intro"] article');
  if (!UT || !intro) return;

  const meta = intro.firstElementChild;
  const h1 = intro.querySelector('h1');
  const sub = h1.nextElementSibling;
  const abs = intro.querySelector('section[aria-label="Abstract"]');
  const fig = intro.querySelector('figure');
  const pre = fig.querySelector('pre');
  const btns = intro.querySelector('nav[aria-label="Start here"]');
  const ORIGINAL = pre.innerHTML; /* the approved static chart; restored on replay / motion off */
  const findToday = () => [...pre.querySelectorAll('span')].filter((s) => /--accent/.test(s.getAttribute('style') || ''));
  let today = findToday();

  /* hooks: wrap the plain "Mounir" text node so it can decode separately from the grey "[surname]" span */
  let nameSpan = h1.querySelector('[data-d-name]');
  if (!nameSpan) {
    const tn = [...h1.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
    const word = tn.textContent.trim();
    const rest = tn.textContent.slice(tn.textContent.indexOf(word) + word.length);
    nameSpan = document.createElement('span');
    nameSpan.dataset.dName = '';
    nameSpan.textContent = word;
    h1.insertBefore(nameSpan, tn);
    tn.textContent = rest;
  }
  const surSpan = h1.querySelector('span:not([data-d-name])');
  const segs = [nameSpan, surSpan].map((el) => ({ el, final: el.textContent }));
  const h1Label = segs.map((s) => s.final).join(' ');

  const CHARS = '!<>-_\\/[]{}=+*^?#01';
  const cols = Math.max(...pre.textContent.split('\n').map((l) => l.length));

  /* timeline (design ms at speed 1) */
  const T = {
    meta: [0, 450, 0],
    h1: [80, 260, 0],
    decode: [80, 720],
    sub: [420, 480, 8],
    abs: [520, 480, 8],
    fig: [700, 320, 0],
    sweep: [780, 780],
    today: [1560, 520],
    btns: [1660, 440, 8],
  };
  const END = 2100;
  const fades = [
    [meta, T.meta], [h1, T.h1], [sub, T.sub], [abs, T.abs], [fig, T.fig], [btns, T.btns],
  ];

  const clamp = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const outCubic = (p) => 1 - Math.pow(1 - p, 3);
  const inOutSine = (p) => 0.5 - Math.cos(Math.PI * p) / 2;

  let raf = 0, playing = false, done = false, t = 0, last = 0, textFrac = 1, lastScramble = -1e9;

  /* ---- name decode: ghost keeps the final width, an overlay shows the scramble ---- */
  function decodeStart() {
    h1.setAttribute('aria-label', h1Label);
    segs.forEach((s) => {
      s.el.style.position = 'relative';
      s.el.innerHTML = '';
      s.ghost = document.createElement('span');
      s.ghost.style.visibility = 'hidden';
      s.ghost.textContent = s.final;
      s.over = document.createElement('span');
      s.over.setAttribute('aria-hidden', 'true');
      s.over.style.cssText = 'position:absolute;left:0;right:0;top:0;white-space:pre;overflow-x:clip;overflow-y:visible';
      s.el.append(s.ghost, s.over);
    });
  }
  function decodeFrame(p, refresh) {
    const total = segs.reduce((n, s) => n + s.final.length, 0);
    let settled = Math.floor(p * total);
    segs.forEach((s) => {
      const n = Math.min(settled, s.final.length);
      settled -= n;
      if (!refresh && n === s.n) return;
      s.n = n;
      let out = s.final.slice(0, n);
      for (let i = n; i < s.final.length; i++) out += CHARS[(Math.random() * CHARS.length) | 0];
      s.over.textContent = out;
    });
  }
  function decodeEnd() {
    segs.forEach((s) => {
      s.el.textContent = s.final;
      s.el.style.removeProperty('position');
      s.ghost = s.over = null;
      s.n = -1;
    });
    h1.removeAttribute('aria-label');
  }

  /* ---- states ---- */
  function hideAll() {
    fades.forEach(([el, [, , dy]]) => {
      el.style.opacity = '0';
      if (dy) el.style.transform = `translateY(${dy}px)`;
    });
    pre.style.clipPath = 'inset(0 100% 0 0)';
    today.forEach((s) => (s.style.opacity = '0'));
  }
  function clearAll() {
    fades.forEach(([el]) => { el.style.removeProperty('opacity'); el.style.removeProperty('transform'); });
    pre.style.removeProperty('clip-path');
    today.forEach((s) => { s.style.removeProperty('opacity'); s.style.removeProperty('text-shadow'); });
    if (segs[0].over) decodeEnd();
  }

  function measure() {
    const probe = document.createElement('span');
    probe.textContent = '0'.repeat(cols);
    pre.appendChild(probe);
    const w = pre.getBoundingClientRect().width;
    textFrac = w ? Math.min(1, probe.getBoundingClientRect().width / w) : 1;
    probe.remove();
  }

  function render() {
    fades.forEach(([el, [s, d, dy]]) => {
      const p = clamp((t - s) / d);
      if (p >= 1) { el.style.removeProperty('opacity'); el.style.removeProperty('transform'); return; }
      const e = outCubic(p);
      el.style.opacity = String(e);
      if (dy) el.style.transform = `translateY(${((1 - e) * dy).toFixed(2)}px)`;
    });

    /* name: scramble refreshes at ~16 fps so it reads calm, the settled front moves every frame */
    const dp = clamp((t - T.decode[0]) / T.decode[1]);
    if (segs[0].over) {
      if (dp >= 1) decodeEnd();
      else if (dp > 0 || t >= T.decode[0]) {
        const refresh = t - lastScramble > 60;
        if (refresh) lastScramble = t;
        decodeFrame(dp, refresh);
      }
    }

    /* candles: quantised to whole character columns, like a plot being drawn */
    const sp = clamp((t - T.sweep[0]) / T.sweep[1]);
    if (sp >= 1) pre.style.removeProperty('clip-path');
    else {
      const shown = Math.round(inOutSine(sp) * cols);
      const right = 100 - (shown / cols) * textFrac * 100;
      pre.style.clipPath = `inset(0 ${right.toFixed(3)}% 0 0)`;
    }

    /* today's candle: appears after the sweep, glow settles to nothing */
    const tp = clamp((t - T.today[0]) / T.today[1]);
    today.forEach((s) => {
      if (tp >= 1) { s.style.removeProperty('opacity'); s.style.removeProperty('text-shadow'); return; }
      s.style.opacity = String(clamp(tp / 0.3));
      s.style.textShadow = tp > 0 ? `0 0 ${(7 * (1 - outCubic(tp))).toFixed(2)}px` : '';
    });
  }

  function frame(now) {
    if (!playing) return;
    t += (now - last) * UT.speed;
    last = now;
    render();
    if (t >= END) { stop(); clearAll(); done = true; startTape(); return; }
    raf = requestAnimationFrame(frame);
  }
  function stop() { playing = false; cancelAnimationFrame(raf); }

  /* ---- living tape (after the intro) -------------------------------------------------------
   * The <pre> is re-rendered from a candle model; at rest the markup equals the approved chart.
   * Cycle (design ms, x UT.speed):
   *   breathe  2300-3400 (first one 1800): today's close nudges +/-1 row 2-3 times (520ms in-out)
   *   form     900: new candle at the right edge, body grows open->close (600ms ease-out),
   *                 wick extends 450-750, the previous newest crossfades accent -> ink (320ms)
   *   glide    700: whole <pre> translates one candle step (5 cols, ease-in-out); per-candle
   *                 opacity eases to its new age tier, the oldest fades to 0; then the content
   *                 snaps one step and the transform is cleared in the same frame (no drift)
   * Seeded random walk with a gentle pull to the middle row keeps the vertical range stable.
   * Runs only while the figure is on screen and the tab is visible. */
  const STEP = 5, MID = 7.5, ROW_MIN = 1, ROW_MAX = 14;
  const INK = '#ededea', GREY = '#7f7f7b';
  let tape = null, tapeDrawn = false;

  function mulberry32(a) {
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let r = Math.imul(a ^ (a >>> 15), 1 | a);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }
  const inOutCubic = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const lerp = (a, b, p) => a + (b - a) * p;
  const fmt = (x) => String(+x.toFixed(3));

  /* read candles, age tiers, grid dots and their styles from the approved markup */
  function parseChart(html) {
    const box = document.createElement('pre');
    box.innerHTML = html;
    const rows = [[]];
    box.childNodes.forEach((n) => {
      const st = n.nodeType === 1 ? n.getAttribute('style') || '' : '';
      for (const ch of n.textContent) {
        if (ch === '\n') rows.push([]);
        else rows[rows.length - 1].push([ch, st]);
      }
    });
    const at = (r, c) => (rows[r] && rows[r][c]) || [' ', ''];
    const opOf = (st) => (/--accent/.test(st) ? 1 : (/opacity:\s*([\d.]+)/.exec(st) || [0, 1])[1] * 1);
    const candles = [], tiers = [];
    for (let i = 0; ; i++) {
      const x = i * STEP, body = [], wick = [];
      let ch = '', st = '';
      rows.forEach((_, r) => {
        const b = at(r, x);
        if (b[0] === '#' || b[0] === '=') { body.push(r); ch = b[0]; st = b[1]; }
        if (at(r, x + 1)[0] === '|') wick.push(r);
      });
      if (!body.length) break;
      const top = Math.min(...body), bot = Math.max(...body), up = ch === '#';
      const o = up ? bot : top, c = up ? top : bot;
      candles.push({ o, c, cf: c, up, hi: Math.min(top, ...wick), lo: Math.max(bot, ...wick) });
      tiers.push(opOf(st));
    }
    const dotRows = [], dots = new Set();
    let dotStyle = '';
    rows.forEach((row, r) => row.forEach(([ch, st], c) => {
      if (ch !== '·') return;
      if (!dotRows.includes(r)) dotRows.push(r);
      dots.add(c);
      dotStyle = st;
    }));
    return { candles, tiers, nRows: rows.length, dotRows, dotStyle, dots: [...dots] };
  }

  /* one character in the pre's own CSS px (the runtime may CSS-zoom the page below 1440) */
  function charWidth() {
    const probe = document.createElement('span');
    probe.textContent = '0'.repeat(100);
    pre.appendChild(probe);
    const zoom = pre.getBoundingClientRect().width / (pre.offsetWidth || 1) || 1;
    const w = probe.getBoundingClientRect().width / 100 / zoom;
    probe.remove();
    return w;
  }

  /* ---- rendering: one innerHTML string per frame, only while something changes ---- */
  function styleOf(color, op) {
    return op >= 0.999 ? `color: ${color}` : `color: ${color}; opacity: ${fmt(op)}`;
  }
  function colorOf(ink, mix) {
    if (mix >= 0.999) return 'var(--accent)';
    if (mix <= 0.001) return ink;
    return `color-mix(in srgb, var(--accent) ${(mix * 100).toFixed(1)}%, ${ink})`;
  }
  function paintCandle(grid, cd, x, op, mix, grow, wickP, fadeIn) {
    const dir = cd.cf > cd.o ? 1 : cd.cf < cd.o ? -1 : 0;
    const up = dir ? dir < 0 : cd.up;
    const L = 1 + Math.abs(cd.cf - cd.o) * grow;
    const bodyA = {};
    for (let k = 0; k < Math.ceil(L - 1e-6); k++) bodyA[cd.o + dir * k] = Math.min(1, L - k) * (k === 0 ? fadeIn : 1);
    const top = Math.min(cd.o, cd.c), bot = Math.max(cd.o, cd.c);
    const wickA = (r) => {
      if (r < cd.hi || r > cd.lo) return 0;
      if (r >= top && r <= bot) return cd.forming ? 0 : 1;
      const k = r < top ? top - 1 - r : r - bot - 1;
      const len = r < top ? top - cd.hi : cd.lo - bot;
      return Math.max(0, Math.min(1, len * wickP - k));
    };
    const bodyStyle = (a) => styleOf(colorOf(up ? INK : GREY, mix), op * a);
    const wickStyle = (a) => styleOf(colorOf(GREY, mix), op * a);
    const put = (r, cols, ch, st, a) => {
      if (op * a < 0.02 || !grid[r]) return;
      cols.forEach((c) => { if (c >= 0 && c < grid[r].length) grid[r][c] = [ch, st]; });
    };
    const lo = Math.min(cd.hi, ...Object.keys(bodyA).map(Number));
    const hi = Math.max(cd.lo, ...Object.keys(bodyA).map(Number));
    for (let r = lo; r <= hi; r++) {
      const a = bodyA[r] || 0, w = wickA(r);
      const bodyCh = up ? '#' : '=';
      if (a > 0 && w > 0 && a < 1) {
        /* body leaving / entering an established wick row: crossfade through empty */
        if (a < 0.5) put(r, [x + 1], '|', wickStyle(w * (1 - 2 * a)), w * (1 - 2 * a));
        else put(r, [x, x + 1, x + 2], bodyCh, bodyStyle(2 * a - 1), 2 * a - 1);
      } else if (a > 0) put(r, [x, x + 1, x + 2], bodyCh, bodyStyle(a), a);
      else if (w > 0) put(r, [x + 1], '|', wickStyle(w), w);
    }
  }
  function toHTML(grid) {
    return grid.map((row) => {
      let line = '', run = '', runSt = null;
      const flush = () => {
        if (run) line += runSt ? `<span style="${runSt}">${run}</span>` : run;
        run = '';
      };
      row.forEach(([ch, st]) => {
        if (st !== runSt) { flush(); runSt = st; }
        run += ch;
      });
      flush();
      return line.replace(/ +$/, '');
    }).join('\n');
  }
  function blankGrid(rows, w) {
    return Array.from({ length: rows }, () => Array.from({ length: w }, () => [' ', '']));
  }
  /* candles live in the moving <pre>; the dotted price levels sit in a static layer behind it
   * (price levels do not scroll) and a dot fades while a candle glyph passes over it.
   * Both layers carry the other layer's glyphs invisibly: inline boxes round to 1/64px, so keeping
   * the original span/text segmentation keeps every glyph on the exact pixel of the static design. */
  const HIDE = '; visibility: hidden';
  function renderTape(s) {
    const grid = blankGrid(s.nRows, s.cols + STEP + 1);
    const last = s.rest - 1, g = s.glideE;
    const tier = (i) => (i < 0 ? 0 : i >= last ? 1 : s.tiers[i]);
    s.candles.forEach((cd, i) => {
      const op = lerp(tier(i), tier(i - 1), g);
      let mix = 0;
      if (i === last) mix = cd === s.newest ? 1 : 1 - s.handoff;
      if (i === last + 1) mix = 1;
      const forming = cd === s.newest && cd.forming;
      paintCandle(grid, cd, i * STEP, op, mix, forming ? s.grow : 1, forming ? s.wickP : 1, forming ? s.fadeIn : 1);
    });

    const off = STEP * g;
    const front = grid.map((row) => row.slice());
    const back = grid.map((row) => row.map(([ch, st]) => (ch === ' ' ? [ch, st] : [ch, st + HIDE])));
    s.dotRows.forEach((r) => {
      const inked = [];
      grid[r].forEach(([ch], c) => { if (ch !== ' ') inked.push(c - off); });
      s.dots.forEach((d) => {
        if (grid[r][d][0] === ' ') front[r][d] = ['·', s.dotStyle + HIDE];
        let a = 1;
        for (const v of inked) a = Math.min(a, Math.abs(d - v));
        if (a < 1 || grid[r][d][0] === ' ') back[r][d] = ['·', a >= 0.999 ? s.dotStyle : `${s.dotStyle}; opacity: ${fmt(a)}`];
      });
    });
    pre.innerHTML = toHTML(front);
    tapeDrawn = true;
    const dh = toHTML(back);
    if (dh !== s.dotsHTML) s.dotsEl.innerHTML = s.dotsHTML = dh;
  }

  /* ---- the walk ---- */
  function gauss(rng) {
    return Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
  }
  function nextCandle(s) {
    const prev = s.candles[s.candles.length - 1];
    const o = prev.c;
    const d = Math.max(-3, Math.min(3, Math.round(gauss(s.rng) * 1.5 + (MID - o) * 0.2)));
    const c = Math.max(ROW_MIN, Math.min(ROW_MAX, o + d));
    const wick = () => (s.rng() < 0.55 ? (s.rng() < 0.72 ? 1 : 2) : 0);
    const top = Math.min(o, c), bot = Math.max(o, c);
    return {
      o, c, cf: o, up: c < o || (c === o && s.rng() < 0.5),
      hi: Math.max(0, top - wick()), lo: Math.min(s.nRows - 2, bot + wick()), forming: true,
    };
  }
  function planBreath(s, len) {
    s.phase = 'breathe';
    s.pt = 0;
    s.len = len;
    s.base = s.newest.c;
    const n = 2 + (s.rng() < 0.5 ? 1 : 0), slot = (len - 300) / n;
    s.nudges = [];
    for (let i = 0; i < n; i++) s.nudges.push({ at: 150 + slot * i + s.rng() * Math.max(0, slot - 560), dur: Math.min(520, slot - 60) });
  }

  function step(s, dt) {
    s.pt += dt;
    const nw = s.newest;
    if (s.phase === 'breathe') {
      let dirty = false;
      for (const nd of s.nudges) {
        if (nd.done || s.pt < nd.at) continue;
        if (!nd.started) {
          nd.started = true;
          const cur = nw.c;
          let to = cur + (s.rng() < 0.5 ? -1 : 1);
          if (Math.abs(to - s.base) > 1 || to < ROW_MIN || to > ROW_MAX) to = 2 * cur - to;
          if (Math.abs(to - s.base) > 1 || to < ROW_MIN || to > ROW_MAX) to = cur;
          nd.from = cur;
          nd.to = to;
        }
        const p = clamp((s.pt - nd.at) / nd.dur);
        nw.cf = lerp(nd.from, nd.to, inOutSine(p));
        if (p >= 1) {
          nd.done = true;
          nw.c = nw.cf = nd.to;
          nw.hi = Math.min(nw.hi, nd.to);
          nw.lo = Math.max(nw.lo, nd.to);
        }
        dirty = true;
      }
      if (s.pt >= s.len) {
        s.phase = 'form';
        s.pt = 0;
        s.candles.push(nextCandle(s));
        s.prevNewest = nw;
        s.newest = s.candles[s.candles.length - 1];
        s.grow = 0; s.wickP = 0; s.fadeIn = 0; s.handoff = 0;
        dirty = true;
      }
      return dirty;
    }
    if (s.phase === 'form') {
      const t = s.pt;
      s.grow = outCubic(clamp(t / 600));
      s.fadeIn = outCubic(clamp(t / 180));
      s.wickP = outCubic(clamp((t - 450) / 300));
      s.handoff = outCubic(clamp(t / 320));
      nw.cf = nw.c; /* body length is driven by grow */
      if (t >= 900) { nw.forming = false; s.phase = 'glide'; s.pt = 0; s.cw = charWidth(); }
      return true;
    }
    if (s.phase === 'glide') {
      const p = clamp(s.pt / 700);
      s.glideE = inOutCubic(p);
      if (p >= 1) {
        s.candles.shift();
        s.glideE = 0;
        s.handoff = 0;
        s.prevNewest = null;
        pre.style.removeProperty('transform');
        planBreath(s, 2300 + s.rng() * 1100);
        return true;
      }
      pre.style.transform = `translateX(${(-s.glideE * STEP * s.cw).toFixed(2)}px)`;
      return true;
    }
    return false;
  }

  /* s.rest = candle count at rest; index rest-1 is today's (accent), rest is the one forming */
  function startTape() {
    stopTape(false);
    if (!UT.motion) return;
    const m = parseChart(ORIGINAL);
    if (m.candles.length < 3) return;
    const s = (tape = {
      ...m,
      cols: Math.max(...pre.textContent.split('\n').map((l) => l.length)),
      cw: charWidth(),
      rng: mulberry32(0x0d5eed),
      glideE: 0, dotsHTML: '', grow: 1, wickP: 1, fadeIn: 1, handoff: 0,
      raf: 0, last: 0, running: false, visible: true, io: null,
    });
    s.dotsEl = pre.cloneNode(false);
    s.dotsEl.style.cssText += ';position:absolute;left:0;top:0;pointer-events:none';
    pre.parentElement.style.position = 'relative';
    pre.style.position = 'relative';
    pre.parentElement.insertBefore(s.dotsEl, pre);
    s.rest = s.candles.length;
    s.newest = s.candles[s.rest - 1];
    planBreath(s, 1800);
    renderTape(s);

    const tick = (now) => {
      if (!s.running) return;
      const dt = Math.min(64, now - s.last) * UT.speed;
      s.last = now;
      if (step(s, dt)) renderTape(s);
      s.raf = requestAnimationFrame(tick);
    };
    s.sync = () => {
      const go = s.visible && !document.hidden && UT.motion && tape === s;
      if (go && !s.running) { s.running = true; s.last = performance.now(); s.raf = requestAnimationFrame(tick); }
      if (!go && s.running) { s.running = false; cancelAnimationFrame(s.raf); }
    };
    if ('IntersectionObserver' in window) {
      s.io = new IntersectionObserver((en) => { s.visible = en[en.length - 1].isIntersecting; s.sync(); });
      s.io.observe(fig);
    }
    document.addEventListener('visibilitychange', s.sync);
    s.sync();
  }
  function stopTape(restore) {
    const s = tape;
    if (s) {
      s.running = false;
      cancelAnimationFrame(s.raf);
      if (s.io) s.io.disconnect();
      document.removeEventListener('visibilitychange', s.sync);
      if (s.dotsEl) s.dotsEl.remove();
      tape = null;
    }
    pre.style.removeProperty('transform');
    pre.style.removeProperty('position');
    pre.parentElement.style.removeProperty('position');
    if (restore && tapeDrawn) { pre.innerHTML = ORIGINAL; tapeDrawn = false; }
  }

  function finalState() { stop(); stopTape(true); clearAll(); done = true; }

  function play() {
    finalState();
    today = findToday();
    if (!UT.motion) return;
    done = false;
    measure();
    hideAll();
    decodeStart();
    t = 0;
    lastScramble = -1e9;
    decodeFrame(0, true);
    playing = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  /* hide the hero before fonts land so nothing flashes, then play */
  if (UT.motion) hideAll();
  UT.ready(() => {
    play();
    UT.reveal('main > section[id]');
  });

  UT.on('replay', play);
  UT.on('change', () => {
    if (!UT.motion) { finalState(); return; }
    if (done && !tape) startTape();
  });
})();

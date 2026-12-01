/* Variant G (macOS terminal). Any click / key / wheel / scroll during the intro skips to the finished page.
 * Boot (first visit per browser session, and on Replay), ~0.9s: black screen, the candle mark, a thin macOS progress bar
 * that fills in 3 uneven ease-out steps, 80ms hold, then the screen fades out (ease-in 250ms) while the wallpaper
 * brightens and settles (scale 1.015 -> 1, ease-out 450ms) and the menu bar slides down.
 * Launch, ~410ms: the Terminal window grows out of the Dock (bottom-centre) on a stiff spring (scale peak ~1.014),
 * the glass stays frosted (only its contents fade, 150ms). Then the zsh session at its original, human pace (~6.5s):
 * whoami -> MOUNIR cells sweep in -> cat about.txt -> plot candles.txt prints row by row -> open -> buttons ->
 * idle prompt with a blinking block cursor; 100ms later a frosted "Scroll" pill fades up under the window.
 * After that the candle plot is a calm live tape (see `tape` below).
 * Every intro step only toggles visibility / clip / opacity / WAAPI transforms on the static markup, so the end state is the static page.
 * Motion off or reduced motion: no boot, the finished session shows at once, cursor solid, the plot static.
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const term = $('g-term');
  if (!term) return;

  /* hooks in index.html */
  const cmds = [1, 2, 3, 4].map((n) => $('g-c' + n));       // typed command spans
  const texts = cmds.map((el) => el.textContent);
  const prompts = [1, 2, 3, 4, 5].map((n) => $('g-c' + n).parentElement); // prompt lines
  const out1 = $('g-o1'), name = $('g-name'), surname = $('g-surname'), role = $('g-role');
  const about1 = $('g-about1'), about2 = $('g-about2');
  const chart = $('g-chart'), chartPre = chart.firstElementChild;
  const openBtns = $('g-open');
  const cursor = $('g-cursor');
  const cells = [...name.querySelectorAll('rect')].sort((a, b) => a.getAttribute('x') - b.getAttribute('x'));
  const maxX = +cells[cells.length - 1].getAttribute('x');

  /* everything that starts hidden and gets printed */
  const printed = [prompts[1], prompts[2], prompts[3], prompts[4], out1, surname, role, about1, about2, chart, openBtns];

  const css = document.createElement('style');
  css.textContent =
    '#g-term.g-pre{visibility:hidden}' +
    '#g-term .g-off{visibility:hidden}' +
    '@keyframes g-blink{0%{opacity:1}50%{opacity:0}100%{opacity:0}}' +
    '#g-term .g-blink{animation:g-blink var(--g-blink,1s) steps(1,end) infinite}' +
    /* live tape layers */
    '#g-chart .g-tape{position:absolute;inset:0;pointer-events:none}' +
    '#g-chart .g-tape pre{position:absolute;left:0;top:0;margin:0;font:inherit;letter-spacing:0;white-space:pre}' +
    '#g-chart .g-tape-dots{color:#45454a}' +
    '#g-chart .g-tape .g-ph{color:transparent}' +
    '#g-chart .g-tape-mask,#g-chart .g-tape-mover{position:absolute;inset:0}' +
    '#g-chart .g-tape .g-tw,#g-chart .g-tape .g-td{color:#7f7f7b}' +
    '#g-chart .g-tape .g-tu{color:#ededea}' +
    '#g-chart .g-tape .g-ta{color:var(--accent)}' +
    '#g-chart .g-tape .g-ta,#g-chart .g-tape-form{transition:color 200ms cubic-bezier(.22,1,.36,1)}' +
    '#g-chart .g-tape-c.g-handed .g-ta.g-tu{color:#ededea}' +
    '#g-chart .g-tape-c.g-handed .g-ta.g-td,#g-chart .g-tape-c.g-handed .g-ta.g-tw{color:#7f7f7b}' +
    '#g-chart .g-tape .g-tx{transition:opacity 300ms cubic-bezier(.4,0,1,1)}' +
    '#g-chart .g-tape-c.g-gliding .g-tx{opacity:0}';
  document.head.appendChild(css);

  let run = 0;          // bumps on replay / finalize; stale async steps bail out
  /* scroll cue pill under the window */
  const cue = $('g-scroll');
  let cueTimer = 0;
  let anims = [];       // every WAAPI animation of the intro, cancelled on replay / finalize
  const track = (a) => (anims.push(a), a);
  let sweepRaf = 0;
  let typingCursor = null;
  let done = false;
  let playing = false;  // intro in progress (skippable)

  const setBlink = () => term.style.setProperty('--g-blink', 1 / UT.speed + 's');

  /* a cursor that rides inside the command span while typing (the static one lives on the last prompt) */
  const makeCursor = () => {
    const c = cursor.cloneNode(false);
    c.removeAttribute('id');
    return c;
  };

  function hideAll() {
    printed.forEach((el) => el.classList.add('g-off'));
    cells.forEach((r) => (r.style.opacity = '0'));
    cmds.forEach((el) => (el.textContent = ''));
    chartPre.style.clipPath = 'inset(0 0 100% 0)';
    cursor.classList.remove('g-blink');
    clearTimeout(cueTimer);
    cue.classList.add('g-wait');
    cue.classList.remove('g-idle');
  }

  /* the static page, exactly */
  function showAll(keepBoot) {
    printed.forEach((el) => el.classList.remove('g-off'));
    cells.forEach((r) => (r.style.opacity = ''));
    cmds.forEach((el, i) => (el.textContent = texts[i]));
    chartPre.style.clipPath = '';
    term.classList.remove('g-pre');
    if (typingCursor) typingCursor.remove(), (typingCursor = null);
    cancelAnimationFrame(sweepRaf);
    anims.forEach((a) => a.cancel());
    anims = [];
    if (!keepBoot) removeBoot();
    tape.stop();
  }

  /* ---------- boot screen ---------- */
  const BOOT_KEY = 'ut-g-booted';
  const html = document.documentElement;
  const main = document.querySelector('body > main');
  const wallpaper = document.querySelector('#top > img');
  const menubar = document.querySelector('#top > header');
  const store = (fn) => { try { return fn(sessionStorage); } catch (e) { return null; } };

  function removeBoot() {
    const el = $('g-boot');
    if (el) el.remove();
    html.classList.remove('g-boot');
  }

  /* fixed on the document, so it covers the zoomed <main> at any viewport; sized like the 1440 design, never below 75% */
  function makeBoot() {
    let el = $('g-boot');
    if (el) return el;
    const k = Math.max(0.75, Math.min(1, window.innerWidth / 1440));
    el = document.createElement('div');
    el.id = 'g-boot';
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText =
      'position:fixed;inset:0;z-index:2147483000;background:#000;display:flex;flex-direction:column;' +
      `align-items:center;justify-content:center;gap:${Math.round(52 * k)}px;padding-bottom:${Math.round(24 * k)}px;cursor:default`;
    // the menu-bar candle (wick + body), same 7x16 geometry scaled to 28x64
    el.innerHTML =
      `<svg width="${28 * k}" height="${64 * k}" viewBox="0 0 7 16" shape-rendering="crispEdges" style="display:block;opacity:0">` +
      '<rect x="3" y="0" width="1" height="16" fill="#f5f5f7"/><rect x="0.5" y="4" width="6" height="8" fill="#f5f5f7"/></svg>' +
      `<div style="width:${Math.round(208 * k)}px;height:${Math.max(3, Math.round(4 * k))}px;border-radius:9px;overflow:hidden;` +
      'background:rgba(255,255,255,0.2);opacity:0">' +
      '<div style="width:100%;height:100%;border-radius:9px;background:#f5f5f7;transform:translateX(-100%)"></div></div>';
    document.body.appendChild(el);
    html.classList.remove('g-boot'); // the overlay now does the covering
    return el;
  }

  const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
  const EASE_IN = 'cubic-bezier(0.5, 0, 0.75, 0)';
  /* 3 uneven steps: [target, step ms, pause after ms]; the last pause is the hold at 100% */
  const STEPS = [[0.42, 110, 50], [0.71, 100, 80], [1, 110, 80]];

  async function boot(token) {
    store((s) => s.setItem(BOOT_KEY, '1'));
    const el = makeBoot();
    const [mark, bar] = el.children;
    const fill = bar.firstElementChild;
    const sp = UT.speed;

    // mark + empty track come up first: a beat before anything moves
    [mark, bar].forEach((n) => track(n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 / sp, easing: EASE_OUT, fill: 'forwards' })));
    await UT.wait(120);
    if (token !== run) return false;

    let from = 0;
    for (const [to, dur, pause] of STEPS) {
      track(fill.animate(
        [{ transform: `translateX(${(from - 1) * 100}%)` }, { transform: `translateX(${(to - 1) * 100}%)` }],
        { duration: dur / UT.speed, easing: EASE_OUT, fill: 'forwards' }
      ));
      from = to;
      await UT.wait(dur + pause);
      if (token !== run) return false;
    }

    // screen out (ease-in), desktop in (ease-out): wallpaper brightens and settles, menu bar drops in after it
    const s2 = UT.speed;
    track(el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250 / s2, easing: EASE_IN, fill: 'forwards' }));
    track(wallpaper.animate(
      [{ transform: 'scale(1.015)', filter: 'brightness(0.55)' }, { transform: 'none', filter: 'none' }],
      { duration: 450 / s2, easing: EASE_OUT }
    ));
    track(menubar.animate(
      [{ transform: 'translateY(-30px)' }, { transform: 'none' }],
      { duration: 250 / s2, delay: 100 / s2, easing: EASE_OUT, fill: 'backwards' }
    ));
    // the window launches as the black is nearly gone (ease-in fade) and the menu bar is still landing
    setTimeout(() => token === run && el.remove(), 250 / s2); // never blocks interaction once the desktop is up
    await UT.wait(150);
    return token === run;
  }

  /* ---------- Terminal launch: grows out of the Dock on a spring ---------- */
  const springAt = (t, w, z) => {
    if (z >= 1) return 1 - (1 + w * t) * Math.exp(-w * t);
    const wd = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
  };
  const S0 = 0.08;  // Dock-icon size
  function launchKeyframes(dy) {
    // scale: stiff underdamped spring (zeta .8 -> peak ~1.014); rise: critically damped, so the window never bobs above its place
    const fps = 120, frames = [];
    let n = 0;
    for (;; n++) {
      const t = n / fps;
      const ps = springAt(t, 20, 0.8), py = springAt(t, 24, 1);
      frames.push({ ps, py });
      if (t > 0.2 && Math.abs(1 - ps) < 0.002 && Math.abs(1 - py) < 0.002) break;
    }
    const kf = frames.map(({ ps, py }, i) => {
      const sc = S0 + (1 - S0) * ps;
      return {
        offset: i / n,
        transform: `translate(0px, ${(dy * (1 - py)).toFixed(2)}px) scale(${sc.toFixed(4)})`,
        borderRadius: `${Math.min(150, 12 / sc).toFixed(2)}px`, // reads as a rounded icon while small
      };
    });
    kf[kf.length - 1].transform = 'none';
    kf[kf.length - 1].borderRadius = '12px';
    return { kf, duration: (n / fps) * 1000 };
  }

  function launch() {
    const z = parseFloat(main && main.style.zoom) || 1;
    const cy = term.offsetTop + term.offsetHeight / 2;
    const hero = term.offsetParent ? term.offsetParent.offsetHeight : 900;
    const dockY = Math.max(cy + 80, Math.min(hero, window.innerHeight / z) - 40);
    const { kf, duration } = launchKeyframes(dockY - cy);
    const sp = UT.speed;
    term.classList.remove('g-pre');
    track(term.animate(kf, { duration: duration / sp }));
    // the glass may be faint only while it is tiny; from there on it stays frosted and only the contents fade
    track(term.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 90 / sp, easing: EASE_OUT }));
    [...term.children].forEach((c) =>
      track(c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 / sp, delay: 80 / sp, easing: EASE_OUT, fill: 'backwards' }))
    );
  }

  /* ---------- live tape: after the session the candle plot keeps printing, calmly ----------
   * Model = the static plot (27 slots, 5-col pitch, 16 rows of 12px). Every 1.5-2.5s a candle forms at the right edge
   * (wick first, then the body grows row by row on a spring that overshoots by at most one row), takes the accent from
   * today's candle, then the plot glides one pitch left (400ms ease-in-out) while the oldest candle fades out.
   * The candle string is rebuilt once per candle; per frame only the glide transform / the forming body's clip change.
   * Age tiers (0.25 / 0.5 / 0.75 / 1) come from a static mask with soft ramps in the gaps, so candles shade smoothly as they move.
   */
  const tape = (() => {
    const ROWS = 16, PITCH = 5, SLOTS = 27, LH = 12;
    let base = null;                 // { candles, tiers, dots, width } parsed from the static plot
    let token = 0, layer = null, dotsPre = null, mover = null, cpre = null, raf = 0, live = [];
    let onScreen = true, waiter = null;

    function parse() {
      const grid = [[]];
      chartPre.childNodes.forEach((n) => {
        const st = n.nodeType === 1 ? n.getAttribute('style') || '' : '';
        for (const ch of n.textContent) ch === '\n' ? grid.push([]) : grid[grid.length - 1].push({ ch, st });
      });
      const at = (r, c) => (grid[r] && grid[r][c]) || { ch: ' ', st: '' };
      const candles = [], tiers = [], dots = [];
      for (let k = 0; k < SLOTS; k++) {
        const c = PITCH * k + 1, wick = [], body = [];
        let st = '';
        for (let r = 0; r < ROWS; r++) {
          if (at(r, c).ch === '|') wick.push(r), (st = at(r, c).st);
          if ('#='.includes(at(r, c - 1).ch)) body.push(r), (st = at(r, c - 1).st);
        }
        const a = Math.min(...body), b = Math.max(...body);
        candles.push({ up: at(a, c - 1).ch === '#', a, b, hi: Math.min(a, ...wick), lo: Math.max(b, ...wick) });
        const m = /opacity:\s*([\d.]+)/.exec(st);
        tiers.push(m ? +m[1] : 1);
      }
      grid.forEach((row, r) => row.forEach((cell, c) => cell.ch === '\u00b7' && dots.push([r, c])));
      return { candles, tiers, dots, width: Math.max(...grid.map((r) => r.length)) };
    }

    const cellsOf = (cd, k) => {
      const out = [], c = PITCH * k + 1;
      for (let r = cd.hi; r <= cd.lo; r++)
        if (r >= cd.a && r <= cd.b) out.push([r, c - 1, cd.up ? '#' : '=', cd.up ? 'g-tu' : 'g-td'], [r, c, cd.up ? '#' : '=', cd.up ? 'g-tu' : 'g-td'], [r, c + 1, cd.up ? '#' : '=', cd.up ? 'g-tu' : 'g-td']);
        else out.push([r, c, '|', 'g-tw']);
      return out;
    };

    const toHTML = (grid) =>
      grid.map((row) => {
        let out = '', run = '', cls = null;
        const flush = () => { if (run) out += cls ? `<span class="${cls}">${run}</span>` : run; run = ''; };
        for (let i = 0; i < row.length; i++) {
          const [ch, k] = row[i] || [' ', null];
          if (k !== cls) flush(), (cls = k);
          run += ch;
        }
        flush();
        return out.replace(/\s+$/, '');
      }).join('\n') + '\n';

    function draw(candles, extra = []) {
      const W = base.width + PITCH;
      const grid = Array.from({ length: ROWS }, () => new Array(W).fill(null));
      const taken = new Set();
      candles.forEach((cd, k) => {
        const today = k === candles.length - 1, old = k === 0;
        cellsOf(cd, k).forEach(([r, c, ch, cls]) => {
          grid[r][c] = [ch, (today ? 'g-ta ' : '') + (old ? 'g-tx ' : '') + cls];
          taken.add(r * 1000 + c);
        });
      });
      extra.forEach(([r, c]) => taken.add(r * 1000 + c));
      const dg = Array.from({ length: ROWS }, () => []);
      base.dots.forEach(([r, c]) => {
        if (taken.has(r * 1000 + c)) return;
        dg[r][c] = ['·', null];
        // invisible twin in the candle layer: each line shapes into the same text runs as the static plot,
        // so the glyphs land on the same subpixels
        if (!grid[r][c]) grid[r][c] = ['·', 'g-ph'];
      });
      cpre.innerHTML = toHTML(grid);
      dotsPre.innerHTML = toHTML(dg);
    }

    function mount() {
      chart.style.position = 'relative';
      layer = document.createElement('div');
      layer.className = 'g-tape';
      layer.setAttribute('aria-hidden', 'true');
      const font = `font-family:${chartPre.style.fontFamily};font-size:${chartPre.style.fontSize};line-height:${chartPre.style.lineHeight};letter-spacing:0;white-space:pre`;
      layer.style.cssText = font;
      layer.innerHTML = '<pre class="g-tape-dots"></pre><div class="g-tape-mask"><div class="g-tape-mover"><pre class="g-tape-c"></pre></div></div>';
      chart.appendChild(layer);
      [dotsPre, , ] = layer.children;
      const mask = layer.children[1];
      mover = mask.firstElementChild;
      cpre = mover.firstElementChild;
      // age tiers as a mask in ch (1ch = one monospace cell): flat over each candle, ramps across the 2-col gaps
      const stops = base.tiers.map((t, k) => `rgba(0,0,0,${t}) ${PITCH * k}ch, rgba(0,0,0,${t}) ${PITCH * k + 3}ch`).join(', ');
      mask.style.webkitMaskImage = mask.style.maskImage = `linear-gradient(to right, ${stops}, #000 ${PITCH * SLOTS}ch)`;
      chartPre.style.visibility = 'hidden';
    }

    /* random walk on the close row with mean reversion to the middle; bodies stay in rows 1..14 so the overshoot row fits */
    function nextCandle(prev) {
      const cr = prev.up ? prev.a : prev.b;
      const up = Math.random() < Math.min(0.85, Math.max(0.15, 0.5 + 0.09 * (cr - 7.5)));
      const q = Math.random(), n = q < 0.35 ? 1 : q < 0.7 ? 2 : q < 0.95 ? 3 : 4;
      const c0 = Math.min(14, Math.max(1, cr));
      const a = up ? Math.max(1, c0 - (n - 1)) : c0, b = up ? c0 : Math.min(14, c0 + (n - 1));
      const w = () => { const x = Math.random(); return x < 0.45 ? 0 : x < 0.85 ? 1 : 2; };
      return { up, a, b, hi: Math.max(0, a - w()), lo: Math.min(ROWS - 1, b + w()) };
    }

    const springAt0 = (t, w, z) => {
      const wd = w * Math.sqrt(1 - z * z);
      return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
    };

    /* the body grows from the open, one row at a time, peaks one row past the close, settles */
    function growBody(el, n, up, tk) {
      const f = Math.min(0.3, 0.6 / n), lf = Math.log(f), z = -lf / Math.sqrt(Math.PI * Math.PI + lf * lf), w = 17;
      const clip = (r) => (up ? `inset(${(n + 1 - r) * LH}px 0 0 0)` : `inset(0 0 ${(n + 1 - r) * LH}px 0)`);
      el.style.clipPath = clip(0);
      return new Promise((res) => {
        const t0 = performance.now();
        let shown = 0;
        const tick = (now) => {
          if (tk !== token) return res(false);
          const t = ((now - t0) / 1000) * UT.speed, v = n * springAt0(t, w, z);
          const r = Math.max(0, Math.min(n + 1, Math.round(v)));
          if (r !== shown) (shown = r), (el.style.clipPath = clip(r));
          if (t > 0.25 && Math.abs(v - n) < 0.05) return (el.style.clipPath = clip(n)), res(true);
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      });
    }

    const keep = (a) => (live.push(a), a);
    const ok = (tk) => tk === token;

    async function cycle(candles, tk) {
      const nc = nextCandle(candles[candles.length - 1]);
      const k = SLOTS, left = `${PITCH * k}ch`;
      const fresh = cellsOf(nc, k).map(([r, c]) => [r, c]);
      // overshoot row may cover a grid dot for a moment; hide dots under the whole forming footprint
      fresh.push(nc.up ? [nc.a - 1, PITCH * k] : [nc.b + 1, PITCH * k], nc.up ? [nc.a - 1, PITCH * k + 2] : [nc.b + 1, PITCH * k + 2]);
      draw(candles, fresh);

      const wick = document.createElement('pre');
      wick.className = 'g-tape-form g-tw';
      wick.style.cssText = `left:${left};top:${nc.hi * LH}px`;
      let wl = [];
      for (let r = nc.hi; r <= nc.lo; r++) wl.push(r >= nc.a && r <= nc.b ? '' : ' |');
      wick.textContent = wl.join('\n');
      const body = document.createElement('pre');
      body.className = 'g-tape-form ' + (nc.up ? 'g-tu' : 'g-td');
      body.style.cssText = `left:${left};top:${(nc.up ? nc.a - 1 : nc.a) * LH}px`;
      body.textContent = new Array(nc.b - nc.a + 2).fill(nc.up ? '###' : '===').join('\n');
      body.style.clipPath = 'inset(100% 0 0 0)';
      mover.append(wick, body);

      // 1. the wick prints first
      keep(wick.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 / UT.speed, easing: EASE_OUT }));
      await UT.wait(160);
      if (!ok(tk)) return null;
      // 2. the body grows and settles
      if (!(await growBody(body, nc.b - nc.a + 1, nc.up, tk))) return null;
      // 3. today's accent hands over to the new candle
      cpre.classList.add('g-handed');
      wick.classList.add('g-ta');
      body.classList.add('g-ta');
      await UT.wait(260);
      if (!ok(tk)) return null;
      // 4. the tape glides one pitch; the oldest candle fades on its way out
      cpre.classList.add('g-gliding');
      const g = keep(mover.animate([{ transform: 'none' }, { transform: `translateX(-${PITCH}ch)` }], { duration: 400 / UT.speed, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'forwards' }));
      await g.finished.catch(() => {});
      if (!ok(tk)) return null;
      // 5. one rebuild, same pixels: new string, glide reset
      const next = candles.slice(1).concat(nc);
      draw(next);
      wick.remove();
      body.remove();
      cpre.classList.remove('g-handed', 'g-gliding');
      g.cancel();
      live = [];
      return next;
    }

    const visibleNow = () => onScreen && !document.hidden;
    const wake = () => { if (waiter && visibleNow()) { const w = waiter; waiter = null; w(); } };
    const whenVisible = () => (visibleNow() ? Promise.resolve() : new Promise((r) => (waiter = r)));
    if ('IntersectionObserver' in window)
      new IntersectionObserver((es) => { onScreen = es[es.length - 1].isIntersecting; wake(); }).observe(chart);
    document.addEventListener('visibilitychange', wake);

    async function loop(tk) {
      let candles = base.candles.map((c) => ({ ...c }));
      await UT.wait(1500 + Math.random() * 1000);
      while (ok(tk)) {
        await whenVisible();
        if (!ok(tk)) return;
        const t0 = performance.now();
        candles = await cycle(candles, tk);
        if (!candles || !ok(tk)) return;
        const spent = (performance.now() - t0) * UT.speed;
        await UT.wait(Math.max(600, 1500 + Math.random() * 1000 - spent));
      }
    }

    return {
      start() {
        this.stop();
        if (!UT.motion) return;
        if (!base) base = parse();
        mount();
        draw(base.candles); // identical to the static plot
        loop(++token);
      },
      stop() {
        token++;
        if (waiter) { const w = waiter; waiter = null; w(); }
        cancelAnimationFrame(raf);
        live.forEach((a) => a.cancel());
        live = [];
        if (layer) layer.remove(), (layer = null);
        chartPre.style.visibility = '';
      },
    };
  })();

  function finalize() {
    run++;
    playing = false;
    showAll();
    done = true;
    setBlink();
    cursor.classList.toggle('g-blink', UT.motion);
    if (!UT.motion) {
      clearTimeout(cueTimer);
      cue.classList.remove('g-wait', 'g-idle');
    }
    tape.start(); // no-op with motion off: the plot stays the static design
  }

  /* after the session: a beat, then the pill fades up 6px; later the chevron starts its idle nudge */
  function cueIn(delay = 100, instant = false) {
    clearTimeout(cueTimer);
    cueTimer = setTimeout(() => {
      if (!UT.motion) return;
      if (instant) cue.style.transition = 'none'; // skipped intro: the pill is simply there
      cue.classList.remove('g-wait');
      if (instant) cue.offsetWidth, (cue.style.transition = '');
      if (!instant && !cue.classList.contains('g-away'))
        track(cue.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 300 / UT.speed, easing: EASE_OUT }));
      setNudge();
      cue.classList.add('g-idle');
    }, delay / UT.speed);
  }
  const setNudge = () => {
    cue.style.setProperty('--g-nudge', 1.6 / UT.speed + 's');
    cue.style.setProperty('--g-nudge-delay', 1.1 / UT.speed + 's');
  };

  // hide once the reader is on their way down, back at the top it returns
  const onScroll = () => cue.classList.toggle('g-away', window.scrollY > 80);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  cue.addEventListener('click', (e) => {
    const target = document.getElementById('proof');
    if (!target) return;
    e.preventDefault();
    // the hero's bottom edge, not the section box: the section may still carry its 14px reveal offset
    const top = document.getElementById('top').getBoundingClientRect().bottom + window.scrollY;
    window.scrollTo({ top: Math.round(top), behavior: UT.motion ? 'smooth' : 'auto' });
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true }); // keyboard users land in the section, not on a pill that just hid
  });

  /* type a command the way a person does: cursor idles (blinking), goes solid while keys land, Enter */
  async function command(i, cps, idle, token) {
    const span = cmds[i];
    const typed = document.createElement('span'); // UT.type writes here; a stale typer only touches a detached node
    typingCursor = makeCursor();
    typingCursor.classList.add('g-blink');
    span.replaceChildren(typed, typingCursor);
    await UT.wait(idle);
    if (token !== run) return false;
    typingCursor.classList.remove('g-blink');
    await UT.type(typed, texts[i], { cps });
    if (token !== run) return false;
    typingCursor.classList.add('g-blink');
    await UT.wait(i === 0 ? 260 : 200); // Enter
    if (token !== run) return false;
    span.textContent = texts[i];
    typingCursor = null;
    return true;
  }

  /* MOUNIR: cells switch on in a fast left-to-right sweep */
  function sweep(duration, token) {
    return new Promise((res) => {
      const t0 = performance.now(), d = duration / UT.speed;
      let k = 0;
      const tick = (now) => {
        if (token !== run) return res();
        const edge = Math.min(1, (now - t0) / d) * (maxX + 8);
        while (k < cells.length && +cells[k].getAttribute('x') <= edge) cells[k++].style.opacity = '';
        k < cells.length ? (sweepRaf = requestAnimationFrame(tick)) : res();
      };
      sweepRaf = requestAnimationFrame(tick);
    });
  }

  const show = (el) => el.classList.remove('g-off');

  async function play(withBoot) {
    if (!UT.motion) return finalize();
    const token = ++run;
    done = false;
    playing = true;
    showAll(withBoot);
    hideAll();
    setBlink();
    term.classList.add('g-pre');

    const step = async (ms) => (await UT.wait(ms), token === run);

    if (withBoot) {
      if (!(await boot(token))) return;
    } else if (!(await step(100))) return; // a beat on the bare desktop before the app opens
    launch();
    if (!(await step(420))) return; // window has landed, contents are in

    // "Last login" + first prompt are there as soon as the window is
    if (!(await command(0, 14, 650, token))) return;

    show(out1);
    await sweep(420, token);
    if (token !== run) return;
    show(surname);
    if (!(await step(70))) return;
    show(role);
    if (!(await step(60))) return;
    show(prompts[1]);

    if (!(await command(1, 18, 420, token))) return;
    show(about1);
    if (!(await step(70))) return;
    show(about2);
    if (!(await step(60))) return;
    show(prompts[2]);

    if (!(await command(2, 26, 380, token))) return;
    show(chart);
    const rows = Math.round(chart.clientHeight / 12);
    for (let r = 1; r <= rows; r++) {
      chartPre.style.clipPath = r === rows ? '' : `inset(0 0 calc(100% - ${r * 12}px) 0)`;
      if (!(await step(40))) return;
    }
    show(prompts[3]);

    if (!(await command(3, 14, 360, token))) return;
    show(openBtns);
    if (!(await step(60))) return;
    show(prompts[4]);
    finalize();
    cueIn(100);
  }

  /* any click, key, wheel or scroll during the intro jumps straight to the finished page */
  const skip = () => {
    if (!playing || !UT.motion) return;
    finalize();
    cueIn(0, true);
  };
  ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach((ev) =>
    window.addEventListener(ev, skip, { capture: true, passive: true })
  );

  /* hide before first paint so the finished session never flashes ahead of the intro */
  const firstBoot = UT.motion && !store((st) => st.getItem(BOOT_KEY));
  if (UT.motion) {
    term.classList.add('g-pre');
    hideAll();
    if (firstBoot) makeBoot();
  }
  html.classList.remove('g-boot', 'g-intro'); // head guards: hero.js has taken over hiding

  play(firstBoot);
  UT.ready(() => UT.reveal('main > div > section[id]'));

  UT.on('replay', () => play(true));
  UT.on('change', () => {
    setBlink();
    if (!UT.motion) {
      finalize();
      // sections that were waiting to fade up: show them as the static page
      document.querySelectorAll('main > div > section[id]').forEach((el) => {
        el.style.opacity = el.style.transform = el.style.transition = '';
      });
    } else if (done) {
      cursor.classList.add('g-blink');
      setNudge();
      cue.classList.add('g-idle');
      tape.start();
    }
  });
})();

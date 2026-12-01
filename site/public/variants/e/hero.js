/* Variant E, Graph paper: hero motion.
 * The hero art is an SVG of 10px cells on a 12px hairline grid. With motion on, the cells are drawn on one
 * <canvas> laid exactly over the SVG (the SVG keeps its hairline grid; its cell rects are hidden). With motion
 * off / reduced motion the canvas is removed and the SVG shows exactly as designed.
 *
 * Intro (design ms at speed 1; every timing is scaled live by UT.speed):
 *   0      hairline grid fades in
 *   100    "Mounir" decodes, 260 "[surname]" decodes (scramble -> settle, left to right)
 *   200    the cell mass assembles left -> right on the canvas: each cell grows from its centre, ease-out quint,
 *          delay = x (~9.6ms per column) + jitter
 *   460    the mono label types in line by line; 1200 the caption fades in
 *   1300   stray cells pop in, scattered
 *   1500   one-liner fades up, 1600 buttons fade up
 *   1650   the neon today column fills bottom -> top (16ms per row); intro lands on the static design at 2.4s
 * Field (after the intro): every cell is a particle = home grid slot + continuous offset. The offset is computed
 * smoothly, then ROUNDED to the 12px grid when drawn, so the cells hop slot to slot like pixels (never sub-pixel).
 * All ambient motion ramps in over 2.4s (sine in-out) after the intro, so the intro lands exactly on the design.
 *   ripple  each column of the mass rides two layers of value noise (x, t): the curve's top edge undulates
 *           +-1..3 cells around the designed profile (tapered to ~30% at the today column so the endpoint holds).
 *   chunks  a rightward-travelling noise band (~50px/s) hops patches of cells one slot along the curve and back.
 *   shading the slow heat map (~16px/s) migrates bright bands along the curve; warm lifts ~1 grey step, cool dims.
 *   strays  ~7% of cells (the strays above the curve and the dark dust below it) random-walk at ~7px/s with a
 *           noise-steered heading; after 6-16s or 5.5 cells they fade out (ease-in, 0.4s) and respawn at the
 *           same depth relative to the curve's edge in another column, fading in (ease-out, 0.5s).
 *   drag    (mouse / pen) the pointer is a fluid brush: cells within 80px take on 55% of the smoothed pointer
 *           velocity (falloff (1-d^2/R^2)^2, coupling scales with pointer speed), and every cell rides a
 *           critically damped spring (omega 13/s, settles in ~450ms, no overshoot) back to its home slot,
 *           so a sweep smears the field and it relaxes behind the cursor. Offsets are capped at 7 cells.
 *   hover   cells within ~80px heat up: ink core, light-grey falloff, one ring of cells in the accent at <=0.45
 *           alpha; empty slots light dimly so the blob reads round. Heat attacks in ~45ms, cools tau 160ms.
 *           The blob radius rides a spring (grows in with a small overshoot on enter).
 *   click   (tap on touch) a neon echo: a lead ring expands 720px in 740ms (exponential ease-out) followed by two
 *           fainter echo rings (+65ms at 86% reach / 50% strength, +130ms at 72% / 26%); everything settles by
 *           870ms. Cells the fronts pass flash in the accent (<=0.95 alpha, soft accent glow on the bright front)
 *           and cool back to their grey behind it (exponential tail). The lead front kicks cells outward
 *           (1600px/s at the click, decaying with the wave), then the spring returns them; the blob radius gets
 *           a spring kick; the shading noise reseeds and crossfades to the new pattern over 1s. Max 4 clicks live.
 *   stats   the proof section's four stat tiles get the same hover heat on their 12px graph paper (see statHeat).
 *   today   the accent column has no ambient motion and no hover heat; drag and shockwave move it like the
 *           others and its spring always brings it home.
 * Frame rate: 60fps while the pointer / springs / waves are active, 30fps idle, paused off-screen / hidden tab.
 * window.__heroE exposes state for verification. */
(function () {
  const UT = window.UT;
  const hero = document.getElementById('top');
  const fig = hero && hero.querySelector('figure');
  const svg = fig && fig.querySelector('svg');
  if (!UT || !svg) return;

  const h1 = hero.querySelector('h1');
  const labelBox = h1.nextElementSibling;
  const [labelP, captionP] = labelBox.querySelectorAll('p');
  const lede = fig.nextElementSibling;
  const [ledeP, ledeBtns] = lede.children;
  const buttons = [...ledeBtns.children];

  /* ---------------- grid model, read from the SVG ---------------- */
  const FW = 1440, FH = 360, PITCH = 12, SIZE = 10, OFF = 1;
  const COLS = FW / PITCH, ROWS = FH / PITCH, N = COLS * ROWS;
  const TODAY_COL = 118; // x >= 1417: the today column (accent cells + grey caps), locked
  /* grey ladder, darkest -> ink; index = level. Level 0 is the page background (empty). */
  const LADDER = ['#0b0b0c', '#1c1c1f', '#2a2a2e', '#45454a', '#7f7f7b', '#a5a5a1', '#ededea', '#ffffff'];
  const LEVEL = {};
  LADDER.forEach((c, i) => { LEVEL[c] = i; });
  const STRAY_FILLS = ['#45454a', '#7f7f7b', '#ededea'];

  const all = [...svg.querySelectorAll('rect')];
  const gridRect = all[0];
  const base = new Float32Array(N); // level, 0 = empty
  const kind = new Uint8Array(N); // 0 empty, 1 mass, 2 stray, 3 today grey cap, 4 today accent
  const todayOp = new Float32Array(N);
  const filled = [];
  all.slice(1).forEach((el) => {
    const x = +el.getAttribute('x'), y = +el.getAttribute('y');
    const i = Math.round((x - OFF) / PITCH), j = Math.round((y - OFF) / PITCH), k = j * COLS + i;
    const fill = (el.getAttribute('fill') || '').toLowerCase();
    if (/--accent/.test(el.getAttribute('style') || '')) {
      kind[k] = 4;
      todayOp[k] = el.hasAttribute('fill-opacity') ? +el.getAttribute('fill-opacity') : 1;
    } else {
      base[k] = LEVEL[fill] ?? 4;
      kind[k] = i >= TODAY_COL ? 3 : STRAY_FILLS.includes(fill) ? 2 : 1;
    }
    filled.push(k);
  });

  /* colour per quantised level (1/8 step; integer levels are the exact design colours) */
  const Q = 8, QMAX = (LADDER.length - 1) * Q;
  const hex = (c) => [1, 3, 5].map((o) => parseInt(c.slice(o, o + 2), 16));
  const RGB = LADDER.map(hex);
  const COLOR = [];
  for (let q = 0; q <= QMAX; q++) {
    const lo = Math.floor(q / Q), f = (q % Q) / Q, a = RGB[lo], b = RGB[Math.min(lo + 1, RGB.length - 1)];
    COLOR.push(f === 0 ? LADDER[lo] : 'rgb(' + a.map((v, n) => Math.round(v + (b[n] - v) * f)).join(',') + ')');
  }
  let accent = '#39ff14';
  const readAccent = () => {
    accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || document.documentElement.dataset.accent || accent;
  };

  /* hide the SVG's cells while the canvas draws them; the hairline grid stays in the SVG */
  const css = document.createElement('style');
  css.textContent =
    '#top figure.e-canvas svg>rect:not(:first-of-type){visibility:hidden}' +
    '#top figure>canvas{position:absolute;left:0;top:0;width:1440px;height:360px;display:block;pointer-events:none}' +
    'html.e-pre #top figure rect,html.e-pre #top h1,html.e-pre #top h1+div>p,html.e-pre #top figure+section>*>*,html.e-pre #top figure+section>p{opacity:0}';
  document.head.appendChild(css);

  let canvas = null, ctx = null, scale = 1;
  function enableCanvas() {
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      ctx = canvas.getContext('2d');
    }
    if (!canvas.isConnected) fig.appendChild(canvas);
    fig.classList.add('e-canvas');
    readAccent();
    sizeCanvas();
  }
  function disableCanvas() {
    if (canvas && canvas.isConnected) canvas.remove();
    fig.classList.remove('e-canvas');
  }
  const zoomOf = () => {
    const main = document.querySelector('body > main');
    return (main && parseFloat(main.style.zoom)) || 1;
  };
  function sizeCanvas() {
    if (!canvas) return;
    const dev = zoomOf() * (window.devicePixelRatio || 1);
    const w = Math.round(FW * dev), h = Math.round(FH * dev);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    scale = w / FW;
    dirty = true;
  }

  /* ---------------- helpers ---------------- */
  const CHARS = '!<>-_\\/[]{}=+*^?#01';
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const rand = (a, b) => a + Math.random() * (b - a);
  const sstep = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
  const outQuint = (k) => 1 - Math.pow(1 - k, 5); // ~ cubic-bezier(.22,1,.36,1)
  const outQuad = (k) => 1 - (1 - k) * (1 - k); // ~ CSS ease-out
  const inOutSine = (k) => 0.5 - 0.5 * Math.cos(Math.PI * k);
  const EASE_OUT = 'cubic-bezier(.22,1,.36,1)';

  /* value noise, [-1, 1] */
  const hash = (i, j) => {
    let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) & 0xffff) / 32767.5 - 1;
  };
  function vnoise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const field = (i, j, t, p) =>
    0.65 * vnoise(i * 0.09 + t * 0.1 + p[0], j * 0.16 + t * 0.03 + p[1]) +
    0.35 * vnoise(i * 0.19 - t * 0.08 + p[0] * 1.7, j * 0.3 + t * 0.06 + p[1] * 1.3);
  /* per base level: how far a warm patch lifts it, how far a cool patch dims it, and its clamp */
  const UP = [0, 1.2, 1.1, 0.9, 0.9, 0.9, 0, 0];
  const DOWN = [0, 0.4, 0.7, 1.2, 1.4, 1.1, 1.2, 0];
  const FLOOR = [0, 0.6, 0.8, 1.4, 1.8, 3.6, 4.6, 0];

  /* ---------------- intro ---------------- */
  /* timeline, design ms */
  const T = {
    grid: [0, 600],
    name: [100, 700],
    surname: [260, 800],
    type1: 460, type2: 900, charMs: 23,
    caption: [1200, 420],
    massFrom: 200, massSpan: 1150, massJitter: 160, massDur: 340,
    strayFrom: 1300, straySpan: 480, strayDur: 380,
    lede: [1500, 520], btns: [1600, 80, 480],
    today: 1650, todayStep: 16, todayDur: 240,
  };
  const END = 2400;
  const introStart = new Float32Array(N), introDur = new Float32Array(N);
  function planIntro() {
    filled.forEach((k) => {
      const i = k % COLS, j = (k / COLS) | 0, x = i * PITCH + OFF;
      if (kind[k] >= 3) { introStart[k] = T.today + (ROWS - 1 - j) * T.todayStep + (i > TODAY_COL ? 8 : 0); introDur[k] = T.todayDur; }
      else if (kind[k] === 2) { introStart[k] = T.strayFrom + Math.random() * T.straySpan; introDur[k] = T.strayDur; }
      else { introStart[k] = T.massFrom + (x / FW) * T.massSpan + Math.random() * T.massJitter; introDur[k] = T.massDur; }
    });
  }
  function drawIntro(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    for (const k of filled) {
      const p = clamp((t - introStart[k]) / introDur[k]);
      if (p <= 0) continue;
      const x = (k % COLS) * PITCH + OFF, y = ((k / COLS) | 0) * PITCH + OFF;
      if (kind[k] >= 3) { // today column: opacity only, bottom row first
        ctx.globalAlpha = outQuad(p) * (kind[k] === 4 ? todayOp[k] : 1);
        ctx.fillStyle = kind[k] === 4 ? accent : LADDER[base[k]];
        ctx.fillRect(x, y, SIZE, SIZE);
      } else { // grow from the cell's centre
        const e = outQuint(p), s = SIZE * e;
        ctx.globalAlpha = e;
        ctx.fillStyle = LADDER[base[k]];
        ctx.fillRect(x + (SIZE - s) / 2, y + (SIZE - s) / 2, s, s);
      }
    }
    ctx.globalAlpha = 1;
  }

  let state = 'idle'; // idle | intro | ambient | off
  let anims = [];
  let raf = 0;

  /* ---- text hooks: text nodes are written in place, so <br> and spans survive ---- */
  const textNode = (el) => [...el.childNodes].find((n) => n.nodeType === 3 && n.nodeValue.trim());
  const nameParts = [textNode(h1), textNode(h1.querySelector('span'))].map((n) => ({ n, final: n.nodeValue }));
  const labelParts = [...labelP.childNodes].filter((n) => n.nodeType === 3).map((n) => ({ n, final: n.nodeValue }));
  const restoreText = () => [...nameParts, ...labelParts].forEach((p) => { p.n.nodeValue = p.final; });

  function animate(el, frames, delay, duration, easing = EASE_OUT) {
    const a = el.animate(frames, { delay, duration, easing, fill: 'backwards' });
    a.playbackRate = UT.speed;
    anims.push(a);
    return a;
  }

  function runIntro() {
    stopAll();
    state = 'intro';
    enableCanvas();
    planIntro();
    const fadeUp = [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }];

    animate(gridRect, [{ opacity: 0 }, { opacity: 1 }], T.grid[0], T.grid[1], 'ease-out');
    animate(captionP, [{ opacity: 0 }, { opacity: 1 }], T.caption[0], T.caption[1], 'ease-out');
    animate(ledeP, fadeUp, T.lede[0], T.lede[1]);
    buttons.forEach((b, i) => animate(b, fadeUp, T.btns[0] + i * T.btns[1], T.btns[2]));

    /* text + canvas cells: one rAF clock in design ms, advanced by UT.speed */
    h1.setAttribute('aria-label', nameParts.map((p) => p.final.trim()).join(' '));
    labelP.setAttribute('aria-label', labelParts.map((p) => p.final.trim()).join(' '));
    /* empty last lines collapse their block while text is written in: hold the heights */
    h1.style.minHeight = h1.offsetHeight + 'px';
    labelP.style.minHeight = labelP.offsetHeight + 'px';
    nameParts.forEach((p) => { p.n.nodeValue = ''; });
    labelParts.forEach((p) => { p.n.nodeValue = ''; });
    let t = 0, last = performance.now(), lastScramble = -1e9;
    const decodeAt = (p, [from, dur], scramble) => {
      if (t < from) { p.n.nodeValue = ''; return; }
      const k = clamp((t - from) / dur), n = Math.floor(k * p.final.length);
      if (k >= 1) { p.n.nodeValue = p.final; return; }
      if (!scramble) return;
      let out = p.final.slice(0, n);
      for (let i = n; i < p.final.length; i++) out += p.final[i] === ' ' ? ' ' : CHARS[(Math.random() * CHARS.length) | 0];
      p.n.nodeValue = out;
    };
    const typeAt = (p, from) => { p.n.nodeValue = p.final.slice(0, Math.max(0, Math.floor((t - from) / T.charMs))); };
    const tick = (now) => {
      t += Math.min(64, now - last) * UT.speed;
      last = now;
      const scramble = now - lastScramble > 40; // ~25 scrambles/s, calmer than every frame
      if (scramble) lastScramble = now;
      decodeAt(nameParts[0], T.name, scramble);
      decodeAt(nameParts[1], T.surname, scramble);
      typeAt(labelParts[0], T.type1);
      typeAt(labelParts[1], T.type2);
      drawIntro(t);
      if (t < END) { raf = requestAnimationFrame(tick); return; }
      raf = 0;
      finishIntro();
    };
    drawIntro(0);
    document.documentElement.classList.remove('e-pre');
    raf = requestAnimationFrame(tick);
  }

  function finishIntro() {
    restoreText();
    labelP.style.minHeight = h1.style.minHeight = '';
    h1.removeAttribute('aria-label');
    labelP.removeAttribute('aria-label');
    anims.forEach((a) => a.cancel()); // all finished already; cancel drops any leftover effect
    anims = [];
    startAmbient();
  }

  /* ---------------- live field ---------------- */
  const R0 = 80; // hover + drag radius, design px
  const TAU_UP = 0.045, TAU_DOWN = 0.16, TAU_RING_DOWN = 0.07; // s
  const WAVE = { dur: 0.74, reach: 720, k: 3.5, kick: 1600 }; // kick: px/s outward at the click, scaled by wave alpha
  /* echo rings per click: [delay s, reach scale, strength]; only the lead ring kicks cells */
  const RINGS = [[0, 1, 1], [0.065, 0.86, 0.5], [0.13, 0.72, 0.26]];
  const WAVE_END = WAVE.dur + RINGS[RINGS.length - 1][0]; // 0.87s: the whole echo has settled
  const NEON = 0.95; // peak accent alpha of a cell under the lead front
  const GLOW_B = 12; // accent alpha buckets for the glow pass
  const RESEED = 1.0; // s
  const OMEGA = 13; // critically damped return spring, 1/s (settles ~450ms)
  const DRAG = { gain: 0.6, mom: 0.12, vMax: 3000, tauV: 0.05 }; // gain: share of pointer travel a cell under the cursor takes
  const MAX_OFF = 7 * PITCH;
  const heat = new Float32Array(N), ring = new Float32Array(N), gArr = new Float32Array(N);
  const slotV = new Float32Array(N), slotAcc = new Float32Array(N);
  const qArr = new Uint8Array(N), aArr = new Float32Array(N), order = new Int16Array(N), counts = new Int32Array(QMAX + 2);
  const cx = new Float32Array(N), cy = new Float32Array(N);
  for (let k = 0; k < N; k++) { cx[k] = (k % COLS) * PITCH + OFF + SIZE / 2; cy[k] = ((k / COLS) | 0) * PITCH + OFF + SIZE / 2; }

  /* ---- particles: one per designed cell ---- */
  const P = filled.length;
  const pKind = new Uint8Array(P), pBase = new Float32Array(P), pOp = new Float32Array(P);
  const i0 = new Int16Array(P), j0 = new Int16Array(P), hi = new Int16Array(P), hj = new Int16Array(P);
  const ox = new Float32Array(P), oy = new Float32Array(P), vx = new Float32Array(P), vy = new Float32Array(P);
  filled.forEach((k, p) => {
    pKind[p] = kind[k]; pBase[p] = base[k]; pOp[p] = todayOp[k];
    i0[p] = k % COLS; j0[p] = (k / COLS) | 0;
  });
  /* the curve's top edge per column (first mass cell at grey 2+), for stray respawn depth */
  const topRow = new Int16Array(COLS).fill(-1);
  for (let p = 0; p < P; p++) {
    if (pKind[p] !== 1 || pBase[p] < 2) continue;
    const i = i0[p];
    if (topRow[i] < 0 || j0[p] < topRow[i]) topRow[i] = j0[p];
  }
  for (let i = 0; i < COLS; i++) if (topRow[i] < 0) topRow[i] = i > 0 ? topRow[i - 1] : 20;
  /* wanderers: ~7% of cells, drawn from the strays above the edge and the dark dust below it */
  const isW = new Uint8Array(P), dj0 = new Int16Array(P);
  const wx = new Float32Array(P), wy = new Float32Array(P), wLife = new Float32Array(P), wAge = new Float32Array(P);
  const wMax = new Float32Array(P), wHead = new Float32Array(P), wSeed = new Float32Array(P), wPhase = new Uint8Array(P);
  {
    const cand = [];
    for (let p = 0; p < P; p++) {
      if (pKind[p] >= 3 || i0[p] < 2 || i0[p] > TODAY_COL - 4) continue;
      if (j0[p] < topRow[i0[p]] || pBase[p] === 1) cand.push(p);
    }
    for (let n = cand.length - 1; n > 0; n--) { const m = (Math.random() * (n + 1)) | 0; [cand[n], cand[m]] = [cand[m], cand[n]]; }
    cand.slice(0, Math.round(P * 0.07)).forEach((p) => { isW[p] = 1; dj0[p] = j0[p] - topRow[i0[p]]; });
  }
  const colY = new Float32Array(COLS); // ripple per column, cells
  const lvP = new Float32Array(P);
  const homeOf = new Int16Array(N).fill(-1); // designed slot -> mass particle (not wanderers / today)
  let chunkT = 0, chunkAmp = 0;
  /* ripple weight by row: full at and above the curve's edge, easing to 0 at the bottom row (anchored) */
  const gRow = (i, r) => { const e = topRow[i] + 2; return r <= e ? 1 : Math.max(0, (ROWS - 1 - r) / (ROWS - 1 - e)); };
  /* chunk flow: a rightward-travelling noise band hops patches one slot along the curve */
  const hopAt = (i, j) => chunkAmp * sstep(0.22, 0.6, vnoise(i * 0.11 - chunkT * 0.45, j * 0.35 + 11));
  function place(p, c, r) {
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return;
    const s = r * COLS + c;
    lastSlot[p] = s;
    if (pKind[p] === 4) { if (lvP[p] > slotAcc[s]) slotAcc[s] = lvP[p]; }
    else if (lvP[p] > slotV[s]) slotV[s] = lvP[p];
  }
  const W_SPEED = 7, W_REACH = 5.5 * PITCH, W_IN = 0.5, W_OUT = 0.4;

  for (let p = 0; p < P; p++) if (pKind[p] < 3 && !isW[p]) homeOf[filled[p]] = p;
  function resetParticles() {
    hi.set(i0); hj.set(j0);
    ox.fill(0); oy.fill(0); vx.fill(0); vy.fill(0);
    wx.fill(0); wy.fill(0); wAge.fill(0); wPhase.fill(1); wLife.fill(1);
    for (let p = 0; p < P; p++) if (isW[p]) { wMax[p] = rand(6, 16); wHead[p] = rand(0, 2 * Math.PI); wSeed[p] = rand(0, 500); }
  }
  let respawns = 0;
  function respawn(p) {
    respawns++;
    const i = (2 + Math.random() * (TODAY_COL - 6)) | 0;
    hi[p] = i;
    hj[p] = Math.max(0, Math.min(ROWS - 1, topRow[i] + dj0[p]));
    wx[p] = wy[p] = 0; ox[p] = oy[p] = vx[p] = vy[p] = 0;
    wAge[p] = 0; wMax[p] = rand(6, 16); wHead[p] = rand(0, 2 * Math.PI); wPhase[p] = 0; wLife[p] = 0;
  }

  let F = null; // live state
  let dirty = true;
  const debug = (window.__heroE = {
    flow: 1,
    get state() { return state; }, get F() { return F; },
    /* spring offsets (cells): mean, max, how many cells are displaced >=1 slot; slotsChanged = grid slots whose
       occupancy differs from the static design right now */
    probe() {
      let sum = 0, max = 0, moved = 0, diff = 0;
      for (let p = 0; p < P; p++) { const m = Math.hypot(ox[p], oy[p]) / PITCH; sum += m; if (m > max) max = m; if (m >= 0.5) moved++; }
      for (let k = 0; k < N; k++) if ((slotV[k] > 0 || slotAcc[k] > 0) !== (kind[k] > 0)) diff++;
      return { particles: P, wanderers: isW.reduce((a, b) => a + b, 0), meanSpring: +(sum / P).toFixed(3), maxSpring: +max.toFixed(2), moved, slotsChanged: diff, respawns, hot: F && F.hot, fps: F && Math.round(F.fps) };
    },
  });
  const lastSlot = new Int32Array(P);

  function newField() {
    return {
      t: 0, ramp: 0,
      phaseA: [rand(0, 100), rand(0, 100)], phaseB: null, reseedT0: 0,
      ripA: rand(0, 100),
      px: 0, py: 0, inside: false,
      mdx: 0, mdy: 0, pvx: 0, pvy: 0, // pointer delta since last step, smoothed pointer velocity (px/s)
      s: 1, sv: 0, // blob radius scale, spring
      waves: [],
      hot: false, fps: 0,
    };
  }

  function stepField(dt) {
    const f = F;
    f.t += dt;
    if (f.ramp < 1) f.ramp = Math.min(1, f.ramp + dt / 2.4);
    const amp = debug.flow * inOutSine(f.ramp);
    const t = f.t;

    /* spring on the blob radius: stiffness 260, damping 16 (zeta ~0.5: one small overshoot, settles) */
    for (let left = dt; left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      f.sv += (-260 * (f.s - 1) - 16 * f.sv) * h;
      f.s += f.sv * h;
    }
    const springing = Math.abs(f.s - 1) > 0.002 || Math.abs(f.sv) > 0.01;

    /* reseed crossfade */
    let mix = 0;
    if (f.phaseB) {
      const k = (f.t - f.reseedT0) / RESEED;
      if (k >= 1) { f.phaseA = f.phaseB; f.phaseB = null; }
      else mix = inOutSine(clamp(k));
    }

    /* pointer velocity, exponentially smoothed; decays to 0 when the pointer rests */
    if (dt > 0) {
      const aV = 1 - Math.exp(-dt / DRAG.tauV);
      f.pvx += (f.mdx / dt - f.pvx) * aV;
      f.pvy += (f.mdy / dt - f.pvy) * aV;
      const sp = Math.hypot(f.pvx, f.pvy);
      if (sp > DRAG.vMax) { f.pvx *= DRAG.vMax / sp; f.pvy *= DRAG.vMax / sp; }
    }
    const dm = Math.hypot(f.mdx, f.mdy), dk = dm > R0 / 2 ? R0 / 2 / dm : 1; // at most half a radius per step
    const dpx = f.mdx * dk, dpy = f.mdy * dk;
    f.mdx = f.mdy = 0;
    const brush = f.inside && (dpx || dpy || f.pvx * f.pvx + f.pvy * f.pvy > 100);
    const R = R0 * f.s, R2 = R0 * R0;

    /* waves: each click is a lead ring plus two fainter echo rings, staggered 65ms */
    f.waves = f.waves.filter((w) => f.t - w.t0 < WAVE_END);
    const waves = [];
    for (const w of f.waves) {
      for (let n = 0; n < RINGS.length; n++) {
        const [dl, rs, am] = RINGS[n], k = (f.t - w.t0 - dl) / WAVE.dur;
        if (k <= 0 || k >= 1) continue;
        const r = (rs * WAVE.reach * (1 - Math.exp(-WAVE.k * k))) / (1 - Math.exp(-WAVE.k)); // exponential ease-out
        /* w: trailing length of the lit band (sharp while fast, longer as it slows = cells cool behind the front) */
        waves.push({ x: w.x, y: w.y, r, w: 8 + 16 * k, a: am * Math.pow(1 - k, 2), lead: n === 0, hit: w.hit });
      }
    }

    /* column ripple: the curve's top edge undulates around the designed profile */
    for (let i = 0; i < TODAY_COL; i++) {
      const taper = i > TODAY_COL - 10 ? 0.3 + 0.7 * ((TODAY_COL - i) / 10) : 1;
      colY[i] = amp * taper * (2.4 * vnoise(i * 0.055 + t * 0.11 + f.ripA, 5.7) + 1.1 * vnoise(i * 0.13 - t * 0.17, 9.1 + f.ripA)); // cells
    }
    chunkT = t; chunkAmp = amp;

    slotV.fill(0); slotAcc.fill(0);
    const eS = Math.exp(-OMEGA * dt);
    let moving = false;
    for (let p = 0; p < P; p++) {
      const kd = pKind[p], i = hi[p], j = hj[p];
      let ax = 0, ay = 0, life = 1;

      /* ambient position (where the flow shows this cell), used for the brush and the waves */
      if (kd < 3) {
        if (isW[p]) {
          if (wPhase[p] === 0) { wLife[p] = Math.min(1, wLife[p] + dt / W_IN); if (wLife[p] >= 1) wPhase[p] = 1; }
          else if (wPhase[p] === 1) {
            wAge[p] += dt * amp;
            const th = wHead[p] + 2.4 * vnoise(wSeed[p] + t * 0.35, 1.7);
            wx[p] += Math.cos(th) * W_SPEED * amp * dt;
            wy[p] += Math.sin(th) * W_SPEED * 0.6 * amp * dt;
            if (wAge[p] > wMax[p] || Math.hypot(wx[p], wy[p]) > W_REACH) wPhase[p] = 2;
          } else {
            wLife[p] -= dt / W_OUT;
            if (wLife[p] <= 0) { respawn(p); lastSlot[p] = -1; lvP[p] = 0; continue; }
          }
          ax = wx[p]; ay = colY[i] * PITCH + wy[p];
          life = wPhase[p] === 2 ? wLife[p] * wLife[p] : outQuad(wLife[p]); // fade out ease-in, fade in ease-out
        } else {
          ay = colY[i] * PITCH * gRow(i, j);
          ax = hopAt(i, j) * PITCH;
        }
      }

      const hx = i * PITCH + OFF + SIZE / 2 + ax, hy = j * PITCH + OFF + SIZE / 2 + ay;
      let x = ox[p], y = oy[p], u = vx[p], v = vy[p];

      /* brush: cells near the cursor are carried along the pointer's path, with a little of its momentum */
      if (brush) {
        const dx = hx + x - f.px, dy = hy + y - f.py;
        if (dx < R0 && dx > -R0 && dy < R0 && dy > -R0) {
          const d2 = dx * dx + dy * dy;
          if (d2 < R2) {
            const w = 1 - d2 / R2, a = w * w;
            x += dpx * a * DRAG.gain; y += dpy * a * DRAG.gain;
            u += (f.pvx * 0.5 - u) * a * DRAG.mom; v += (f.pvy * 0.5 - v) * a * DRAG.mom;
          }
        }
      }
      /* shockwave: kick outward as the front passes */
      for (let n = 0; n < waves.length; n++) {
        const wv = waves[n];
        if (!wv.lead) continue;
        const dx = hx + x - wv.x, dy = hy + y - wv.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d <= wv.r && !wv.hit[p]) { // each cell is kicked once per wave
          wv.hit[p] = 1;
          const kick = WAVE.kick * wv.a;
          if (d > 0.5) { u += (dx / d) * kick; v += (dy / d) * kick; }
          else { const th = Math.random() * 2 * Math.PI; u += Math.cos(th) * kick; v += Math.sin(th) * kick; }
        }
      }
      /* critically damped spring home (exact step) */
      if (x || y || u || v) {
        const tx = (u + OMEGA * x) * dt, ty = (v + OMEGA * y) * dt;
        x = (x + tx) * eS; u = (u - OMEGA * tx) * eS;
        y = (y + ty) * eS; v = (v - OMEGA * ty) * eS;
        const m = Math.hypot(x, y);
        if (m > MAX_OFF) { x *= MAX_OFF / m; y *= MAX_OFF / m; }
        if (m < 0.05 && u * u + v * v < 0.25) x = y = u = v = 0;
        else moving = true;
        ox[p] = x; oy[p] = y; vx[p] = u; vy[p] = v;
      }

      /* level */
      if (kd === 4) lvP[p] = pOp[p];
      else {
        const b = pBase[p];
        let lv = b;
        if (kd < 3 && amp > 0) {
          let n = field(i0[p], j0[p], t, f.phaseA);
          if (mix > 0) n += (field(i0[p], j0[p], t, f.phaseB) - n) * mix;
          lv = Math.max(FLOOR[b], Math.min(6, b + amp * (UP[b] * sstep(0.1, 0.5, n) - DOWN[b] * sstep(0.15, 0.55, -n))));
        }
        lvP[p] = lv * life;
      }
      /* wanderers and the today column are placed directly; the mass is sampled per column below */
      if (kd >= 3 || isW[p]) place(p, i + Math.round((ax + x) / PITCH), j + Math.round((ay + y) / PITCH));
    }

    /* the mass, sampled: each destination slot pulls the cell its column's ripple / chunk flow maps onto it,
       so the band stretches and compresses without holes; the bottom row stays anchored */
    for (let i = 0; i < TODAY_COL; i++) {
      for (let r = 0; r < ROWS; r++) {
        const sc = i - Math.round(hopAt(i, r));
        if (sc < 0) continue;
        const sr = r - Math.round(colY[i] * gRow(i, r));
        if (sr < 0 || sr >= ROWS) continue;
        const p = homeOf[sr * COLS + sc];
        if (p < 0) continue;
        place(p, i + Math.round(ox[p] / PITCH), r + Math.round(oy[p] / PITCH));
      }
    }

    /* per slot: hover heat, ring, wave light */
    const aU = 1 - Math.exp(-dt / TAU_UP), aD = 1 - Math.exp(-dt / TAU_DOWN), aRD = 1 - Math.exp(-dt / TAU_RING_DOWN);
    const reach = R * 1.35;
    let anyHeat = false;
    for (let k = 0; k < N; k++) {
      let target = 0, rt = 0;
      if (f.inside && k % COLS < TODAY_COL) {
        const dx = cx[k] - f.px, dy = cy[k] - f.py;
        if (dx < reach && dx > -reach && dy < reach && dy > -reach) {
          const r = Math.sqrt(dx * dx + dy * dy) / R;
          if (r < 1.35) {
            target = r < 1 ? 0.12 + 0.88 * (1 - sstep(0.12, 1, r)) : 0.12 * (1 - sstep(1, 1.35, r));
            const g = (r - 0.97) / 0.07;
            rt = g * g < 9 ? Math.exp(-g * g) : 0;
          }
        }
      }
      let H = heat[k], Rg = ring[k];
      if (H !== target) { H += (target - H) * (target > H ? aU : aD); if (H < 0.003 && target === 0) H = 0; heat[k] = H; }
      if (Rg !== rt) { Rg += (rt - Rg) * (rt > Rg ? aU : aRD); if (Rg < 0.003 && rt === 0) Rg = 0; ring[k] = Rg; }
      if (H || Rg) anyHeat = true;

      /* wave light: soft Gaussian lead edge ahead of the front, exponential cool-down behind it */
      let W = 0;
      for (let n = 0; n < waves.length; n++) {
        const w = waves[n], dx = cx[k] - w.x, dy = cy[k] - w.y, d = Math.sqrt(dx * dx + dy * dy);
        let pr = 0;
        if (d > w.r) { const g = (d - w.r) / (0.5 * w.w); if (g < 3) pr = Math.exp(-g * g); }
        else { const e = (w.r - d) / w.w; if (e < 4) pr = Math.exp(-e); }
        if (pr * w.a > W) W = pr * w.a;
      }

      const acc = slotAcc[k];
      if (acc > 0) { // today accent cell: only the wave brightens it
        qArr[k] = 0;
        aArr[k] = acc + (1 - acc) * 0.75 * W;
        gArr[k] = 0;
        continue;
      }
      let v = slotV[k];
      if (v > 0) {
        const h = 1 - (1 - 0.88 * H) * (1 - 0.3 * W);
        v += (7 - v) * h;
      } else if (H || W) {
        v = 3.6 * Math.pow(H, 1.3) + 1.2 * W; // empty positions light dimly
      }
      qArr[k] = Math.min(QMAX, Math.round(v * Q));
      const a = 0.45 * Rg * (1 - H);
      aArr[k] = a > 0.02 ? a : 0;
      gArr[k] = W * NEON > 0.03 ? W * NEON : 0; // neon flash: accent over the cell, cooling back to its grey
    }
    f.hot = f.inside || moving || anyHeat || f.waves.length > 0 || !!f.phaseB || springing;
  }

  function drawField() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    /* counting sort by colour, one path per colour */
    counts.fill(0);
    for (let k = 0; k < N; k++) if (qArr[k]) counts[qArr[k] + 1]++;
    for (let q = 1; q <= QMAX + 1; q++) counts[q] += counts[q - 1];
    const startOf = counts.slice();
    for (let k = 0; k < N; k++) { const q = qArr[k]; if (q) order[startOf[q]++] = k; }
    for (let q = 1; q <= QMAX; q++) {
      const s = counts[q], e = counts[q + 1];
      if (s === e) continue;
      ctx.fillStyle = COLOR[q];
      ctx.beginPath();
      for (let n = s; n < e; n++) { const k = order[n]; ctx.rect(cx[k] - 5, cy[k] - 5, SIZE, SIZE); }
      ctx.fill();
    }
    /* accent: today column, hover ring */
    ctx.fillStyle = accent;
    let anyG = false;
    for (let k = 0; k < N; k++) {
      if (gArr[k]) anyG = true;
      const a = aArr[k];
      if (!a) continue;
      ctx.globalAlpha = a > 1 ? 1 : a;
      ctx.fillRect(cx[k] - 5, cy[k] - 5, SIZE, SIZE);
    }
    /* shockwave: neon cells with a soft accent glow, one path per alpha bucket */
    if (anyG) {
      counts.fill(0, 0, GLOW_B + 2);
      for (let k = 0; k < N; k++) if (gArr[k]) counts[Math.min(GLOW_B, Math.ceil(gArr[k] * GLOW_B)) + 1]++;
      for (let b = 1; b <= GLOW_B + 1; b++) counts[b] += counts[b - 1];
      const startOf = counts.slice(0, GLOW_B + 2);
      for (let k = 0; k < N; k++) if (gArr[k]) order[startOf[Math.min(GLOW_B, Math.ceil(gArr[k] * GLOW_B))]++] = k;
      ctx.shadowColor = accent;
      for (let b = 1; b <= GLOW_B; b++) {
        const s = counts[b], e = counts[b + 1];
        if (s === e) continue;
        ctx.globalAlpha = b / GLOW_B;
        ctx.shadowBlur = b / GLOW_B > 0.3 ? 10 * scale : 0; // glow on the bright front only
        ctx.beginPath();
        for (let n = s; n < e; n++) { const k = order[n]; ctx.rect(cx[k] - 5, cy[k] - 5, SIZE, SIZE); }
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      ctx.shadowColor = 'rgba(0,0,0,0)';
    }
    ctx.globalAlpha = 1;
  }

  /* ---- loop: 60fps while hot, 24fps idle, paused when hidden / off-screen ---- */
  let onScreen = true, loopId = 0, lastNow = 0, lastDraw = 0;
  function frame(now) {
    loopId = 0;
    if (state !== 'ambient' || !onScreen || document.hidden) return;
    loopId = requestAnimationFrame(frame);
    const interval = F.hot || dirty ? 1000 / 60 - 4 : 1000 / 30 - 2;
    if (now - lastDraw < interval) return;
    const dt = Math.min(0.05, (now - lastNow) / 1000) * UT.speed;
    F.fps += ((1000 / Math.max(1, now - lastNow)) - F.fps) * 0.1;
    lastNow = lastDraw = now;
    stepField(dt);
    drawField();
    dirty = false;
  }
  function wake() {
    if (loopId || state !== 'ambient' || !onScreen || document.hidden) return;
    lastNow = lastDraw = performance.now() - 1000;
    loopId = requestAnimationFrame(frame);
  }
  function sleep() { if (loopId) cancelAnimationFrame(loopId); loopId = 0; }
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver((en) => { onScreen = en[en.length - 1].isIntersecting; onScreen ? wake() : sleep(); })
    : null;
  if (io) io.observe(fig);
  document.addEventListener('visibilitychange', () => (document.hidden ? sleep() : wake()));
  window.addEventListener('resize', () => { if (canvas && canvas.isConnected) sizeCanvas(); });

  /* ---- pointer: design coords under CSS zoom ---- */
  function local(e) {
    const r = fig.getBoundingClientRect(), z = zoomOf();
    /* standardized CSS zoom reports zoomed rects; older engines report unzoomed ones in zoomed space */
    if (Math.abs(r.width - FW * z) < 2) return [(e.clientX - r.left) / z, (e.clientY - r.top) / z];
    return [e.clientX / z - r.left, e.clientY / z - r.top];
  }
  let downType = 'mouse';
  function onMove(e) {
    if (e.pointerType === 'touch' || !F) return;
    const [x, y] = local(e);
    if (!F.inside) { F.s = 0.6; F.sv = 0; } // grow in (spring overshoot)
    else if (Math.abs(x - F.px) + Math.abs(y - F.py) < 2 * R0) { F.mdx += x - F.px; F.mdy += y - F.py; } // travel -> brush (a jump is a re-entry, not a drag)
    F.px = x; F.py = y; F.inside = true;
    wake();
  }
  function onLeave(e) {
    if (e.pointerType === 'touch' || !F) return;
    F.inside = false;
  }
  function burst(x, y) {
    F.waves.push({ x, y, t0: F.t, hit: new Uint8Array(P) });
    if (F.waves.length > 4) F.waves.shift();
    F.sv += 5.5; // radius kick
    if (F.phaseB) F.phaseA = F.phaseB;
    F.phaseB = [F.phaseA[0] + rand(7, 13) * (Math.random() < 0.5 ? -1 : 1), F.phaseA[1] + rand(5, 9) * (Math.random() < 0.5 ? -1 : 1)];
    F.reseedT0 = F.t;
    wake();
  }
  function onDown(e) {
    downType = e.pointerType;
    if (e.pointerType === 'touch' || e.button !== 0 || !F) return;
    const [x, y] = local(e);
    burst(x, y);
  }
  function onClick(e) { // touch: a tap is a click
    if (downType !== 'touch' || !F) return;
    const [x, y] = local(e);
    burst(x, y);
  }
  let listening = false;
  function listen(on) {
    if (on === listening) return;
    listening = on;
    const m = on ? 'addEventListener' : 'removeEventListener';
    fig[m]('pointermove', onMove);
    fig[m]('pointerleave', onLeave);
    fig[m]('pointerdown', onDown);
    fig[m]('click', onClick);
  }

  function startAmbient() {
    state = 'ambient';
    enableCanvas();
    F = newField();
    heat.fill(0); ring.fill(0);
    resetParticles();
    listen(true);
    dirty = true;
    sleep();
    wake();
  }

  /* ---------------- proof stat tiles: the hero's hover heat on each tile's 12px graph paper ----------------
   * One canvas per tile, under its text (tile becomes an isolated stacking context, canvas z-index -1), cells
   * drawn at the hero's geometry (10px at +1px inside every 12px square of the tile's background grid).
   * Same model as the hero's empty slots: heat attacks tau 45ms, cools tau 160ms (the cooling is the trail),
   * grey ladder in 1/8 steps, one ring of cells in the accent at <=0.45 alpha, blob radius 80px on a spring that
   * grows in with a small overshoot. The rAF runs only while a tile is hovered or still has heat.
   * Only with motion on and a hover-capable fine pointer. Ambient feedback: no cursor change, no press state. */
  const statHeat = (() => {
    const grid = document.querySelector('#proof > div:nth-of-type(2)');
    const els = grid ? [...grid.children].filter((el) => el.style.height === '216px') : [];
    const fine = window.matchMedia ? matchMedia('(hover: hover) and (pointer: fine)') : { matches: false };
    const tiles = els.map((el) => ({ el, cv: null, ctx: null, w: 0, h: 0, cols: 0, rows: 0, sc: 1, heat: null, ring: null, px: 0, py: 0, inside: false, s: 1, sv: 0, hot: false }));
    let on = false, rafId = 0, lastT = 0, cX = 0, cY = 0;
    const saved = new Map();
    const TILE_PEAK = 2.5, TILE_PEAK_Q = TILE_PEAK * Q; // hero empty slots peak at 3.6; tiles sit under text

    function size(t) {
      const cs = getComputedStyle(t.el);
      t.w = parseFloat(cs.width) - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
      t.h = parseFloat(cs.height) - parseFloat(cs.borderTopWidth) - parseFloat(cs.borderBottomWidth);
      const dev = zoomOf() * (window.devicePixelRatio || 1);
      const bw = Math.ceil(t.w * dev), bh = Math.ceil(t.h * dev);
      if (t.cv.width !== bw || t.cv.height !== bh) { t.cv.width = bw; t.cv.height = bh; }
      t.cv.style.width = bw / dev + 'px';
      t.cv.style.height = bh / dev + 'px';
      t.sc = dev;
      const cols = Math.ceil(t.w / PITCH), rows = Math.ceil(t.h / PITCH);
      if (cols !== t.cols || rows !== t.rows) { t.cols = cols; t.rows = rows; t.heat = new Float32Array(cols * rows); t.ring = new Float32Array(cols * rows); }
    }
    function pos(t, x, y) { // client -> tile design px (same zoom handling as the hero)
      const r = t.el.getBoundingClientRect(), z = zoomOf(), bw = t.w + 1;
      if (Math.abs(r.width - bw * z) < 2) return [(x - r.left) / z, (y - r.top) / z, r.width / z, r.height / z];
      return [x / z - r.left, y / z - r.top, r.width, r.height];
    }
    function move(t, e) {
      if (e.pointerType === 'touch') return;
      cX = e.clientX; cY = e.clientY;
      const [x, y] = pos(t, cX, cY);
      if (!t.inside) { t.s = 0.6; t.sv = 0; } // grow in (spring overshoot), as the hero
      t.px = x; t.py = y; t.inside = true; t.hot = true;
      wakeS();
    }
    function leave(t, e) { if (e.pointerType !== 'touch') t.inside = false; }
    function onScroll() { // the tile moves under a resting pointer: follow it, or let go
      for (const t of tiles) {
        if (!t.inside) continue;
        const [x, y, w, h] = pos(t, cX, cY);
        if (x < 0 || y < 0 || x > w || y > h) t.inside = false;
        else { t.px = x; t.py = y; }
        wakeS();
      }
    }
    function step(t, dt) {
      for (let left = dt; left > 0; left -= 1 / 120) { // blob radius spring, same constants as the hero
        const h = Math.min(left, 1 / 120);
        t.sv += (-260 * (t.s - 1) - 16 * t.sv) * h;
        t.s += t.sv * h;
      }
      const springing = Math.abs(t.s - 1) > 0.002 || Math.abs(t.sv) > 0.01;
      const aU = 1 - Math.exp(-dt / TAU_UP), aD = 1 - Math.exp(-dt / TAU_DOWN), aRD = 1 - Math.exp(-dt / TAU_RING_DOWN);
      const R = R0 * t.s, reach = R * 1.35, cols = t.cols, heatA = t.heat, ringA = t.ring;
      let any = false;
      for (let k = 0; k < heatA.length; k++) {
        let target = 0, rt = 0;
        if (t.inside) {
          const dx = (k % cols) * PITCH + OFF + SIZE / 2 - t.px, dy = ((k / cols) | 0) * PITCH + OFF + SIZE / 2 - t.py;
          if (dx < reach && dx > -reach && dy < reach && dy > -reach) {
            const r = Math.sqrt(dx * dx + dy * dy) / R;
            if (r < 1.35) {
              target = r < 1 ? 0.12 + 0.88 * (1 - sstep(0.12, 1, r)) : 0.12 * (1 - sstep(1, 1.35, r));
              const g = (r - 0.97) / 0.07;
              rt = g * g < 9 ? Math.exp(-g * g) : 0;
            }
          }
        }
        let H = heatA[k], Rg = ringA[k];
        if (H !== target) { H += (target - H) * (target > H ? aU : aD); if (H < 0.003 && target === 0) H = 0; heatA[k] = H; }
        if (Rg !== rt) { Rg += (rt - Rg) * (rt > Rg ? aU : aRD); if (Rg < 0.003 && rt === 0) Rg = 0; ringA[k] = Rg; }
        if (H || Rg) any = true;
      }
      t.hot = t.inside || any || springing;
    }
    function draw(t) {
      const c = t.ctx, cols = t.cols;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, t.cv.width, t.cv.height);
      c.setTransform(t.sc, 0, 0, t.sc, 0, 0);
      /* empty-slot shading on the hero's ladder and curve (H^1.3, 1/8 steps), peak capped at level 2.5
         (rgb 56,56,60) so the #a5a5a1 label keeps 4.72:1 and the #ededea figure 9.95:1 over the hottest cell */
      for (let k = 0; k < t.heat.length; k++) {
        const H = t.heat[k];
        if (!H) continue;
        const q = Math.min(TILE_PEAK_Q, Math.round(TILE_PEAK * Math.pow(H, 1.3) * Q));
        if (!q) continue;
        const x = (k % cols) * PITCH + OFF, y = ((k / cols) | 0) * PITCH + OFF;
        c.fillStyle = COLOR[q];
        c.fillRect(x, y, Math.min(SIZE, t.w - x), Math.min(SIZE, t.h - y));
      }
      c.fillStyle = accent;
      for (let k = 0; k < t.ring.length; k++) {
        const a = 0.45 * t.ring[k] * (1 - t.heat[k]);
        if (a <= 0.02) continue;
        const x = (k % cols) * PITCH + OFF, y = ((k / cols) | 0) * PITCH + OFF;
        c.globalAlpha = a;
        c.fillRect(x, y, Math.min(SIZE, t.w - x), Math.min(SIZE, t.h - y));
      }
      c.globalAlpha = 1;
    }
    function frameS(now) {
      rafId = 0;
      const dt = Math.min(0.05, (now - lastT) / 1000) * UT.speed;
      lastT = now;
      let any = false;
      for (const t of tiles) {
        if (!t.hot) continue;
        step(t, dt);
        draw(t);
        if (t.hot) any = true;
      }
      if (any && on) rafId = requestAnimationFrame(frameS);
    }
    function wakeS() {
      if (rafId || !on) return;
      lastT = performance.now() - 1000 / 60;
      rafId = requestAnimationFrame(frameS);
    }
    const handlers = tiles.map((t) => ({ move: (e) => move(t, e), leave: (e) => leave(t, e) }));
    function enable() {
      if (on) return;
      on = true;
      tiles.forEach((t, i) => {
        const st = t.el.style;
        saved.set(t.el, [st.position, st.isolation]);
        st.position = 'relative';
        st.isolation = 'isolate';
        if (!t.cv) {
          t.cv = document.createElement('canvas');
          t.cv.setAttribute('aria-hidden', 'true');
          t.cv.style.cssText = 'position:absolute;left:0;top:0;z-index:-1;pointer-events:none;display:block';
          t.ctx = t.cv.getContext('2d');
        }
        t.el.prepend(t.cv);
        size(t);
        t.heat.fill(0); t.ring.fill(0); t.inside = false; t.hot = false; t.s = 1; t.sv = 0;
        t.el.addEventListener('pointermove', handlers[i].move);
        t.el.addEventListener('pointerleave', handlers[i].leave);
      });
      window.addEventListener('scroll', onScroll, { passive: true });
    }
    function disable() {
      if (!on) return;
      on = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      tiles.forEach((t, i) => {
        if (t.cv) t.cv.remove();
        const [p, iso] = saved.get(t.el) || ['', ''];
        t.el.style.position = p;
        t.el.style.isolation = iso;
        t.el.removeEventListener('pointermove', handlers[i].move);
        t.el.removeEventListener('pointerleave', handlers[i].leave);
      });
      window.removeEventListener('scroll', onScroll);
    }
    function sync() { UT.motion && fine.matches && tiles.length ? enable() : disable(); }
    if (fine.addEventListener) fine.addEventListener('change', sync);
    window.addEventListener('resize', () => { if (on) tiles.forEach((t) => { size(t); t.hot = true; }), wakeS(); });
    return { sync, tiles };
  })();
  debug.stats = statHeat.tiles;

  /* ---------------- reset / wiring ---------------- */
  function stopAll() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    sleep();
    listen(false);
    F = null;
    anims.forEach((a) => a.cancel());
    anims = [];
    disableCanvas();
    restoreText();
    labelP.style.minHeight = h1.style.minHeight = '';
    h1.removeAttribute('aria-label');
    labelP.removeAttribute('aria-label');
    document.documentElement.classList.remove('e-pre');
    state = 'off';
  }

  let started = false;
  function start() {
    if (started) return;
    started = true;
    UT.motion ? runIntro() : stopAll();
  }

  if (UT.motion) document.documentElement.classList.add('e-pre'); // hide until fonts are in, no flash
  UT.ready(start);
  setTimeout(start, 1500); // never leave the hero hidden if fonts stall

  UT.on('replay', () => { if (UT.motion) { started = true; runIntro(); } });
  UT.ready(statHeat.sync);
  UT.on('change', () => {
    statHeat.sync();
    if (!UT.motion) { stopAll(); return; }
    readAccent();
    dirty = true;
    anims.forEach((a) => a.updatePlaybackRate ? a.updatePlaybackRate(UT.speed) : (a.playbackRate = UT.speed));
    if (state === 'off' && started) startAmbient(); // motion back on: resume the live field, no replay
    else if (state === 'ambient') wake();
  });

  UT.reveal('main > section:not(#top) > *, main > footer > *');
})();

/* Unbiased Trading — ASCII on <canvas>. One grid helper, four scenes:
   candles (A, motion test), equity curve (B), order book (C), portrait (C).
   All market data is synthetic and seeded. Nothing here is a price feed. */
(function () {
  const { rng, theme } = window.UT;

  /* ── Grid: monospace cells on a DPR-aware canvas ─────────────────────── */
  class Grid {
    constructor(canvas, opts) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.size = (opts && opts.size) || 13;
      this.lh = (opts && opts.lh) || 1.3;
      this.onResize = (opts && opts.onResize) || null;
      this.ready = document.fonts ? document.fonts.load(`${this.size}px "Geist Mono"`).catch(() => {}) : Promise.resolve();
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(canvas);
    }
    setSize(px) { this.size = px; this.ready = document.fonts.load(`${px}px "Geist Mono"`).catch(() => {}); this.resize(); }
    resize() {
      const r = this.canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = r.width; this.h = r.height; this.dpr = dpr;
      this.canvas.width = Math.round(r.width * dpr);
      this.canvas.height = Math.round(r.height * dpr);
      const c = this.ctx;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.font = `${this.size}px "Geist Mono", ui-monospace, monospace`;
      c.textBaseline = "middle";
      this.cw = c.measureText("M").width;
      this.ch = Math.round(this.size * this.lh);
      this.cols = Math.floor(r.width / this.cw);
      this.rows = Math.floor(r.height / this.ch);
      this._fill = null;
      if (this.onResize) this.onResize(this);
    }
    clear() { this.ctx.clearRect(0, 0, this.w, this.h); this._fill = null; this.ctx.globalAlpha = 1; }
    put(col, row, ch, color, alpha) {
      if (col < 0 || row < 0 || col >= this.cols || row >= this.rows || ch === " ") return;
      const c = this.ctx;
      if (this._fill !== color) { c.fillStyle = color; this._fill = color; }
      c.globalAlpha = alpha == null ? 1 : alpha;
      c.fillText(ch, col * this.cw, row * this.ch + this.ch / 2);
    }
    text(col, row, str, color, alpha) { for (let i = 0; i < str.length; i++) this.put(col + i, row, str[i], color, alpha); }
  }

  const ease = (t) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);
  const GLYPHS = {
    ascii: { wick: "|", up: "#", down: "=", flat: "-" },
    blocks: { wick: "│", up: "█", down: "▒", flat: "─" },
  };

  /* ── Synthetic candles: a seeded walk with volatility clustering ─────── */
  function makeCandles(seed, n) {
    const r = rng(seed);
    const out = [];
    let p = 100, vol = 0.9;
    for (let i = 0; i < n; i++) out.push(nextCandle());
    function nextCandle() {
      vol = Math.max(0.35, Math.min(2.2, vol * (0.9 + r() * 0.22) + (r() < 0.06 ? 0.7 : 0)));
      const o = p;
      const drift = Math.sin(out.length / 23) * 0.12;
      const c = o + (r() - 0.5 + drift * 0.35) * vol * 2.1;
      const h = Math.max(o, c) + r() * vol * 0.9;
      const l = Math.min(o, c) - r() * vol * 0.9;
      p = c;
      return { o, h, l, c };
    }
    out.next = () => { const k = nextCandle(); return k; };
    out.rand = r;
    return out;
  }

  /* ── Scene: candles drawing in, then drifting one candle at a time ──── */
  function candles(canvas, opts) {
    const o = Object.assign({ seed: 7, size: 13, body: 3, gap: 2, speed: 1, glyphs: "ascii", rightPad: 12, grid: true, fps: 30, ageFloor: 0.35 }, opts);
    const g = new Grid(canvas, { size: o.size, lh: 1.25 });
    let data = makeCandles(o.seed, 600);
    let th = theme();
    let n = 0, start = 0, ymin = 0, ymax = 1, t = 0, phase = "draw", lastShift = 0, lastTick = 0;
    let live = null; // forming candle state
    const stagger = 78, grow = 520;

    function layout() {
      const slot = o.body + o.gap;
      n = Math.max(4, Math.floor((g.cols - o.rightPad) / slot));
      start = Math.max(0, 180 - n); // fixed seed window so replays match
      const v = data.slice(start, start + n);
      ymin = Math.min(...v.map((k) => k.l)); ymax = Math.max(...v.map((k) => k.h));
    }
    g.onResize = () => { layout(); draw(); };

    const yOf = (p, top, h) => top + ((ymax - p) / (ymax - ymin || 1)) * h;

    function draw() {
      if (!g.cols) return;
      const G = GLYPHS[o.glyphs];
      g.clear();
      const top = 1, h = g.rows - 3;
      // Faint price grid: dots every 4 rows, every 3rd column.
      const slot = o.body + o.gap;
      if (o.grid) for (let r = top; r <= top + h; r += 4) for (let c = 0; c < g.cols; c += 3) {
        const inCandle = c < n * slot && c % slot < o.body;
        if (!inCandle) g.put(c, r, "·", th.ink4, 0.9);
      }
      const vis = data.slice(start, start + n);
      const drawT = phase === "draw" ? t : Infinity;
      vis.forEach((k, i) => {
        const p = phase === "draw" ? ease((drawT - i * stagger) / grow) : 1;
        if (p <= 0) return;
        const isLive = phase !== "draw" && i === vis.length - 1;
        const x = i * slot;
        const mid = x + ((o.body - 1) >> 1);
        const up = k.c >= k.o;
        const c = k.o + (k.c - k.o) * p;
        const hh = k.o + (k.h - k.o) * p, ll = k.o + (k.l - k.o) * p;
        const yh = Math.floor(yOf(hh, top, h)), yl = Math.floor(yOf(ll, top, h));
        const yo = yOf(k.o, top, h), yc = yOf(c, top, h);
        const b0 = Math.floor(Math.min(yo, yc)), b1 = Math.floor(Math.max(yo, yc));
        const bodyCol = isLive ? th.accent : up ? th.up : th.down;
        const wickCol = isLive ? th.accent : th.market ? (up ? th.up : th.down) : th.ink3;
        // Older candles recede: tone ramps from ~35% at the left edge to full at the newest.
        const age = isLive ? 1 : o.ageFloor + (1 - o.ageFloor) * Math.pow(i / Math.max(1, vis.length - 1), 1.3);
        for (let r = yh; r <= yl; r++) if (r < b0 || r > b1) g.put(mid, r, G.wick, wickCol, (th.market ? 0.75 : 1) * age);
        for (let r = b0; r <= b1; r++) for (let b = 0; b < o.body; b++) g.put(x + b, r, b1 === b0 && Math.abs(yo - yc) < 0.5 ? G.flat : up ? G.up : G.down, bodyCol, age);
      });
    }

    function frame(time, dt) {
      t += dt * o.speed;
      if (phase === "draw") {
        if (t > (n - 1) * stagger + grow + 900) { phase = "live"; lastShift = t; lastTick = t; live = { target: data[start + n - 1].c }; }
      } else {
        const k = data[start + n - 1];
        // Ease the forming candle's close toward its target; retarget every ~1.6s.
        if (t - lastTick > 1600) {
          lastTick = t;
          live.target = k.c + (data.rand() - 0.5) * 1.1;
        }
        k.c += (live.target - k.c) * Math.min(1, dt * o.speed / 600);
        k.h = Math.max(k.h, k.c); k.l = Math.min(k.l, k.c);
        if (t - lastShift > 7200) {
          lastShift = t;
          const prev = data[start + n - 1];
          const nk = data.next(); const d = prev.c - nk.o;
          nk.o += d; nk.c += d; nk.h += d; nk.l += d; nk.c = nk.o; nk.h = nk.o + 0.05; nk.l = nk.o - 0.05;
          data.splice(start + n, 0, nk); start++;
          live.target = nk.o + (data.rand() - 0.5) * 1.2;
        }
        const v = data.slice(start, start + n);
        const tmin = Math.min(...v.map((q) => q.l)), tmax = Math.max(...v.map((q) => q.h));
        ymin += (tmin - ymin) * 0.05; ymax += (tmax - ymax) * 0.05;
      }
      draw();
    }

    const api = {
      grid: g,
      frame,
      finish() { phase = "live"; t = 1e9; live = { target: data[start + n - 1].c }; draw(); },
      restart() { data = makeCandles(o.seed, 600); phase = "draw"; t = 0; layout(); draw(); },
      set(k, v) { o[k] = v; if (k === "size") g.setSize(v); else { layout(); draw(); } },
      retheme() { th = theme(); draw(); },
      ready: g.ready.then(() => g.resize()),
    };
    return api;
  }

  /* ── Scene: equity curve drawn by a pen, left to right ──────────────── */
  function equity(canvas, opts) {
    const o = Object.assign({ seed: 21, size: 12, speed: 1, drawMs: 6400 }, opts);
    const g = new Grid(canvas, { size: o.size, lh: 1.2 });
    let th = theme();
    const r = rng(o.seed);
    let series = [], pen = 0, t = 0, phase = "draw", lastShift = 0, ymin = 0, ymax = 1;
    let v = 100, m = 0;
    function step() {
      // Drift up slowly, with real drawdowns: this is an illustration, not a track record.
      m = m * 0.92 + (r() - 0.47) * 0.6;
      v += m + (r() - 0.5) * 0.9;
      return v;
    }
    function build() {
      series = []; v = 100; m = 0;
      for (let i = 0; i < 40; i++) step();
      for (let i = 0; i < g.cols; i++) series.push(step());
      fit(1);
    }
    function fit(k) {
      const vis = series.slice(0, Math.max(2, phase === "draw" ? g.cols : g.cols));
      const lo = Math.min(...vis), hi = Math.max(...vis);
      ymin += (lo - ymin) * k; ymax += (hi - ymax) * k;
    }
    g.onResize = () => { build(); draw(); };

    // A pen line with a faint wash beneath it. The line is the brightest thing in the band.
    const WASH = [[":", 0.3], [".", 0.18], [".", 0.1]];
    const endCol = () => Math.max(2, g.cols - (o.endPad || 0));
    function draw() {
      if (!g.cols) return;
      g.clear();
      const top = 0.3, h = g.rows - 1.8;
      const yOf = (val) => top + ((ymax - val) / (ymax - ymin || 1)) * h;
      const upto = Math.min(series.length, Math.floor(pen), endCol());
      for (let x = 0; x < upto; x++) {
        const y = yOf(series[x]);
        const row = Math.floor(y), frac = y - row;
        const yp = x > 0 ? yOf(series[x - 1]) : y, yn = x < upto - 1 ? yOf(series[x + 1]) : y;
        const slope = yn - yp;
        WASH.forEach(([ch, a], d) => { if (d < 2 || (x + row) % 2 === 0) g.put(x, row + 1 + d, ch, th.ink, a); });
        // Steep moves: a vertical stroke keeps the line continuous.
        const pr = Math.floor(yp);
        if (Math.abs(pr - row) > 1) for (let rr = Math.min(pr, row) + 1; rr < Math.max(pr, row); rr++) g.put(x, rr, "|", th.ink, 0.9);
        let ch = frac < 0.34 ? "¯" : frac < 0.67 ? "-" : "_";
        if (slope < -0.7) ch = "/"; else if (slope > 0.7) ch = "\\";
        const head = x === upto - 1;
        g.put(x, row, head ? "█" : ch, head ? th.accent : th.ink, 1);
      }
    }

    function frame(time, dt) {
      t += dt * o.speed;
      if (phase === "draw") {
        pen = (t / o.drawMs) * endCol();
        if (pen >= endCol()) { pen = endCol(); phase = "live"; lastShift = t; }
      } else if (t - lastShift > 900) {
        lastShift = t;
        series.shift(); series.push(step());
      }
      if (phase === "live") fit(0.04);
      draw();
    }

    return {
      grid: g, frame,
      finish() { pen = endCol(); phase = "done"; draw(); },
      restart() { phase = "draw"; pen = 0; t = 0; build(); draw(); },
      retheme() { th = theme(); draw(); },
      ready: g.ready.then(() => g.resize()),
    };
  }

  /* ── Scene: order book ladder, sizes breathing, mid moving a tick at a time ── */
  function orderbook(canvas, opts) {
    const o = Object.assign({ seed: 5, size: 12, tick: 0.01, mid: 101.42, speed: 1 }, opts);
    const g = new Grid(canvas, { size: o.size, lh: 1.45 });
    let th = theme();
    const r = rng(o.seed);
    let levels = 0, asks = [], bids = [], mid = o.mid, t = 0, lastRetarget = 0, lastMid = 0;
    const mk = (i) => { const base = 400 + r() * 2600 * (1 + i * 0.25); return { s: base, target: base }; };
    function build() {
      levels = Math.max(3, Math.floor((g.rows - 1) / 2));
      asks = Array.from({ length: levels }, (_, i) => mk(i));
      bids = Array.from({ length: levels }, (_, i) => mk(i));
    }
    g.onResize = () => { build(); draw(); };
    const fmtSize = (n) => Math.round(n).toLocaleString("en-US");

    function draw() {
      if (!g.cols) return;
      g.clear();
      const priceW = 7, sizeW = 6;
      const barX = priceW + 2, barMax = Math.max(6, g.cols - barX - sizeW - 2);
      const maxS = Math.max(...asks.map((a) => a.s), ...bids.map((b) => b.s));
      const G = th.market ? { ask: "█", bid: "█" } : { ask: "░", bid: "▓" };
      const row = (y, price, lvl, side) => {
        const len = Math.max(1, Math.round((lvl.s / maxS) * barMax));
        const col = side === "ask" ? (th.market ? th.down : th.ink3) : (th.market ? th.up : th.ink2);
        g.text(0, y, price.toFixed(2).padStart(priceW), th.ink2);
        for (let i = 0; i < len; i++) g.put(barX + i, y, G[side], col, th.market ? 0.55 : 1);
        g.text(g.cols - sizeW, y, fmtSize(lvl.s).padStart(sizeW), th.ink3);
      };
      const off = 0;
      const _row = row; const rowAt = (y, p, l, sd) => _row(y + off, p, l, sd);
      for (let i = 0; i < levels; i++) rowAt(levels - 1 - i, mid + o.tick * (i + 1), asks[i], "ask");
      const my = levels;
      const label = mid.toFixed(2).padStart(priceW), spread = "spread 0.01";
      const sx = barX + 1, sEnd = sx + spread.length + 1;
      for (let c = priceW + 1; c < g.cols; c++) if (c < sx - 1 || c > sEnd) g.put(c, my + off, "─", th.ink4);
      g.text(0, my + off, label, th.accent);
      g.text(sx, my + off, spread, th.ink3);
      for (let i = 0; i < levels; i++) rowAt(my + 1 + i, mid - o.tick * (i + 1), bids[i], "bid");
    }

    function frame(time, dt) {
      t += dt * o.speed;
      if (t - lastRetarget > 950) {
        lastRetarget = t;
        for (let k = 0; k < 3; k++) {
          const side = r() < 0.5 ? asks : bids; const l = side[(r() * side.length) | 0];
          l.target = Math.max(120, l.target * (0.6 + r() * 0.8));
        }
      }
      if (t - lastMid > 6200) {
        lastMid = t;
        const dir = r() < 0.5 ? -1 : 1;
        mid = Math.round((mid + dir * o.tick) * 100) / 100;
        // Shift the ladder with the mid: consumed side loses a level, the other gains one.
        if (dir > 0) { asks.shift(); asks.push(mk(levels)); bids.unshift(mk(0)); bids.pop(); }
        else { bids.shift(); bids.push(mk(levels)); asks.unshift(mk(0)); asks.pop(); }
      }
      [...asks, ...bids].forEach((l) => (l.s += (l.target - l.s) * Math.min(1, dt / 500)));
      draw();
    }
    return { grid: g, frame, finish() { draw(); }, restart() { build(); draw(); }, retheme() { th = theme(); draw(); }, ready: g.ready.then(() => g.resize()) };
  }

  /* ── Portrait: still. ASCII density ramp or halftone dots from a photo ── */
  function portrait(canvas, img, opts) {
    const o = Object.assign({ size: 9, mode: "ascii", gamma: 0.72, zoom: 1.45, fx: 0.5, fy: 0.36, ramp: " .,:;-~=+*#%@", photo: null }, opts);
    const g = new Grid(canvas, { size: o.size, lh: 1.18 });
    let th = theme(), lum = null;
    function sample() {
      if (!img.complete || !img.naturalWidth || !g.cols) return;
      const isDots = o.mode === "halftone";
      const step = isDots ? Math.max(5, Math.round(g.w / 96)) : 0;
      const cols = isDots ? Math.floor(g.w / step) : g.cols;
      const rows = isDots ? Math.floor(g.h / step) : g.rows;
      const cellW = isDots ? step : g.cw, cellH = isDots ? step : g.ch;
      const off = document.createElement("canvas"); off.width = cols; off.height = rows;
      const c = off.getContext("2d", { willReadFrequently: true });
      // object-fit: cover, honouring the cell aspect ratio.
      const targetAR = (cols * cellW) / (rows * cellH), imgAR = img.naturalWidth / img.naturalHeight;
      let sw = img.naturalWidth, sh = img.naturalHeight;
      if (imgAR > targetAR) sw = sh * targetAR; else sh = sw / targetAR;
      sw /= o.zoom; sh /= o.zoom; // crop in on the face
      const sx = Math.min(Math.max(img.naturalWidth * o.fx - sw / 2, 0), img.naturalWidth - sw);
      const sy = Math.min(Math.max(img.naturalHeight * o.fy - sh / 2, 0), img.naturalHeight - sh);
      c.drawImage(img, sx, sy, sw, sh, 0, 0, cols, rows);
      // The photo under the ASCII uses the exact same crop, so the reveal resolves instead of reframing.
      if (o.photo) {
        const pc = o.photo, dpr = g.dpr || 1, W = cols * cellW, H = rows * cellH;
        pc.width = Math.round(g.w * dpr); pc.height = Math.round(g.h * dpr);
        const px = pc.getContext("2d"); px.setTransform(dpr, 0, 0, dpr, 0, 0);
        px.clearRect(0, 0, g.w, g.h);
        px.filter = "grayscale(0.35) contrast(1.06)";
        px.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
        px.filter = "none";
        // Same bottom fade as the ASCII, so the shoulders sink into the ground either way.
        const fade = px.createLinearGradient(0, H * 0.78, 0, H);
        fade.addColorStop(0, "rgba(11,11,12,0)"); fade.addColorStop(1, th.bg);
        px.fillStyle = fade; px.fillRect(0, H * 0.78, W, H * 0.22 + 1);
      }
      const d = c.getImageData(0, 0, cols, rows).data;
      lum = { cols, rows, step, v: new Float32Array(cols * rows) };
      for (let i = 0; i < cols * rows; i++) lum.v[i] = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;
      // Auto-levels: stretch the 4th..99.5th percentile to the full ramp (low-key photos stay readable).
      const sorted = Float32Array.from(lum.v).sort();
      const lo = sorted[Math.floor(sorted.length * 0.04)], hi = sorted[Math.floor(sorted.length * 0.995)] || 1;
      for (let i = 0; i < lum.v.length; i++) lum.v[i] = Math.pow(Math.min(1, Math.max(0, (lum.v[i] - lo) / (hi - lo || 1))), o.gamma);
    }
    function draw() {
      if (!lum) return;
      g.clear();
      const { cols, rows, v, step } = lum;
      const fadeFrom = rows * 0.78;
      if (o.mode === "halftone") {
        const ctx = g.ctx; ctx.fillStyle = th.ink;
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
          let L = v[y * cols + x]; if (y > fadeFrom) L *= 1 - (y - fadeFrom) / (rows - fadeFrom);
          const rad = (step / 2) * Math.pow(L, 0.85) * 0.98;
          if (rad < 0.45) continue;
          ctx.globalAlpha = 0.35 + L * 0.65;
          ctx.beginPath(); ctx.arc(x * step + step / 2, y * step + step / 2, rad, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        return;
      }
      const R = o.ramp, n = R.length - 1;
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        let L = v[y * cols + x]; if (y > fadeFrom) L *= 1 - (y - fadeFrom) / (rows - fadeFrom);
        const ch = R[Math.round(L * n)];
        if (ch !== " ") g.put(x, y, ch, th.ink, 0.42 + L * 0.58);
      }
    }
    g.onResize = () => { sample(); draw(); };
    if (!img.complete) img.addEventListener("load", () => { sample(); draw(); }, { once: true });
    return {
      grid: g,
      setMode(m) { o.mode = m; sample(); draw(); },
      retheme() { th = theme(); draw(); },
      ready: g.ready.then(() => g.resize()),
    };
  }

  window.ASCII = { Grid, candles, equity, orderbook, portrait };
})();

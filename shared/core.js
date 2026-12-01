/* Unbiased Trading — shared runtime: motion preference, theme, review bar, decode, entrances, palette.
   Plain script (no modules) so pages also open from file://. */
(function () {
  const root = document.documentElement;
  const params = new URLSearchParams(location.search);
  const store = {
    get(k) { try { return localStorage.getItem("ut:" + k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem("ut:" + k, v); } catch (e) {} },
  };

  /* ── State: accent, chart colour, motion, review bar ── */
  const accent = params.get("accent") || store.get("accent") || "green";
  const chart = params.get("chart") || store.get("chart") || "mono";
  const motion = params.get("motion") || "full";
  root.dataset.accent = accent;
  root.dataset.chart = chart;
  if (motion === "reduced") root.dataset.motion = "reduced";
  if (params.get("review") === "0") root.dataset.review = "off";

  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = () => mq.matches || root.dataset.motion === "reduced";
  if (!reduced()) root.classList.add("js-motion");

  const emit = (name) => window.dispatchEvent(new CustomEvent(name));

  function cssVar(name) { return getComputedStyle(root).getPropertyValue(name).trim(); }
  function theme() {
    return {
      bg: cssVar("--bg"), ink: cssVar("--ink"), ink2: cssVar("--ink-2"), ink3: cssVar("--ink-3"), ink4: cssVar("--ink-4"),
      accent: cssVar(root.dataset.accent === "amber" ? "--accent-amber" : "--accent-green"),
      up: root.dataset.chart === "market" ? cssVar("--chart-up") : cssVar("--ink"),
      down: root.dataset.chart === "market" ? cssVar("--chart-down") : cssVar("--ink-3"),
      market: root.dataset.chart === "market",
      mono: cssVar("--font-mono"),
    };
  }

  /* ── Seeded RNG so every replay draws the same synthetic market ── */
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ── Frame loop: throttled, paused offscreen and in hidden tabs ── */
  function loop(el, fn, fps) {
    let raf = 0, last = 0, visible = true, running = false, t0 = 0, acc = 0, prev = 0;
    const step = 1000 / (fps || 30);
    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (!prev) prev = now;
      const dt = Math.min(now - prev, 100); prev = now;
      acc += dt;
      if (now - last < step - 1) return;
      last = now;
      fn(acc, dt);
    }
    function start() { if (!running && visible && !document.hidden) { running = true; prev = 0; raf = requestAnimationFrame(frame); } }
    function stop() { running = false; cancelAnimationFrame(raf); }
    const io = new IntersectionObserver((e) => { visible = e[0].isIntersecting; visible ? start() : stop(); }, { threshold: 0 });
    io.observe(el);
    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
    return { start, stop, reset() { acc = 0; } };
  }

  /* ── Decode: scrambled glyphs settle into the word, once ── */
  const GLYPHS = "abcdeghkmnopqrsuvwxyz0123456789#%&*+=<>~";
  function decode(el, opts) {
    const o = Object.assign({ delay: 0, perChar: 34, scramble: 380 }, opts);
    if (!el) return Promise.resolve();
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    if (reduced()) { el.style.opacity = "1"; return Promise.resolve(); }
    // Wrap every word in a fixed-width span so the line never reflows while glyphs change.
    const words = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((n) => {
      const frag = document.createDocumentFragment();
      n.data.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
        const s = document.createElement("span"); s.className = "dw"; s.textContent = part; s.setAttribute("aria-hidden", "true");
        frag.appendChild(s); words.push(s);
      });
      n.parentNode.replaceChild(frag, n);
    });
    words.forEach((w) => { w.style.width = w.getBoundingClientRect().width + "px"; w.dataset.final = w.textContent; });
    words.forEach((w) => (w.textContent = "\u2007".repeat([...w.dataset.final].length)));
    el.style.opacity = "1";
    let idx = 0;
    const chars = [];
    words.forEach((w) => [...w.dataset.final].forEach((c, i) => chars.push({ w, i, c, at: o.delay + idx++ * o.perChar + o.scramble * Math.random() * 0.6 })));
    const end = Math.max(...chars.map((c) => c.at)) + o.scramble;
    return new Promise((resolve) => {
      const t0 = performance.now();
      let lastSwap = 0;
      function tick(now) {
        const t = now - t0;
        if (now - lastSwap > 55 || t >= end) {
          lastSwap = now;
          words.forEach((w) => {
            const fin = w.dataset.final;
            let s = "";
            for (let i = 0; i < fin.length; i++) {
              const ch = chars.find((c) => c.w === w && c.i === i);
              if (t >= ch.at + o.scramble * 0.5) s += fin[i];
              else if (t >= ch.at - 260) s += GLYPHS[(Math.random() * GLYPHS.length) | 0];
              else s += " "; // figure space keeps the slot
            }
            w.textContent = s;
          });
        }
        if (t < end) requestAnimationFrame(tick);
        else { words.forEach((w) => { w.textContent = w.dataset.final; w.style.width = ""; }); resolve(); }
      }
      requestAnimationFrame(tick);
    });
  }

  /* ── Type a command into a prompt, then hand over ── */
  function type(el, text, opts) {
    const o = Object.assign({ delay: 0, speed: 62 }, opts);
    if (!el) return Promise.resolve();
    if (reduced()) { el.textContent = text; return Promise.resolve(); }
    el.textContent = "";
    return new Promise((res) => {
      let i = 0;
      setTimeout(function next() {
        el.textContent = text.slice(0, ++i);
        if (i < text.length) setTimeout(next, o.speed + Math.random() * 40); else res();
      }, o.delay);
    });
  }

  function enter(selector, delay) {
    const els = document.querySelectorAll(selector || "[data-enter]");
    els.forEach((el, i) => {
      const d = (delay || 0) + (Number(el.dataset.enter) || i * 90);
      if (reduced()) { el.classList.add("entered"); return; }
      setTimeout(() => el.classList.add("entered"), d);
    });
  }

  function reveals() {
    const els = document.querySelectorAll(".reveal");
    if (reduced()) { els.forEach((e) => e.classList.add("in")); return; }
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }), { rootMargin: "0px 0px -8% 0px" });
    els.forEach((e) => io.observe(e));
  }

  /* ── Live clock, e.g. "Dubai, 9:41 PM" ── */
  function clock(el, tz, city) {
    if (!el) return;
    const fmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz });
    const paint = () => { el.textContent = city + ", " + fmt.format(new Date()); el.setAttribute("datetime", new Date().toISOString()); };
    paint(); setInterval(paint, 15000);
  }

  /* ── ⌘K palette ── */
  function palette(dialog, openers) {
    if (!dialog) return;
    const input = dialog.querySelector("input");
    const items = [...dialog.querySelectorAll(".palette-list a")];
    let sel = 0;
    const visibleItems = () => items.filter((a) => !a.parentElement.hidden);
    function mark() { visibleItems().forEach((a, i) => a.setAttribute("aria-selected", i === sel ? "true" : "false")); }
    function open() { if (dialog.open) return; input.value = ""; filter(); dialog.showModal(); input.focus(); }
    function filter() {
      const q = input.value.toLowerCase().trim();
      items.forEach((a) => (a.parentElement.hidden = q && !a.textContent.toLowerCase().includes(q)));
      sel = 0; mark();
    }
    input.addEventListener("input", filter);
    dialog.addEventListener("keydown", (e) => {
      const v = visibleItems();
      if (e.key === "ArrowDown") { sel = Math.min(sel + 1, v.length - 1); mark(); e.preventDefault(); }
      if (e.key === "ArrowUp") { sel = Math.max(sel - 1, 0); mark(); e.preventDefault(); }
      if (e.key === "Enter" && v[sel]) { v[sel].click(); dialog.close(); }
    });
    dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
    items.forEach((a) => a.addEventListener("click", () => dialog.close()));
    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); dialog.open ? dialog.close() : open(); }
    });
    (openers || []).forEach((b) => b && b.addEventListener("click", open));
  }

  /* ── Review bar: accent, chart colour, motion preview, replay ── */
  function reviewBar(opts) {
    const o = Object.assign({ chart: true, extra: "" }, opts);
    const bar = document.createElement("div");
    bar.className = "review"; bar.setAttribute("role", "toolbar"); bar.setAttribute("aria-label", "Review controls (not part of the design)");
    const seg = (name, values, cur) => `<span class="seg">${values.map(([v, label, sw]) =>
      `<button type="button" data-${name}="${v}" aria-pressed="${v === cur}">${sw ? `<span class="sw" style="background:${sw}"></span>` : ""}${label}</button>`).join("")}</span>`;
    bar.innerHTML =
      `<a href="${o.home || "../index.html"}" title="All directions">← index</a>` +
      `<span class="lbl">accent</span>` + seg("accent", [["green", "green", "#63d98d"], ["amber", "amber", "#f0a945"]], root.dataset.accent) +
      (o.chart ? `<span class="lbl">chart</span>` + seg("chart", [["mono", "mono"], ["market", "red/green"]], root.dataset.chart) : "") +
      o.extra +
      `<span class="lbl">motion</span>` + seg("motion", [["full", "full"], ["reduced", "reduced"]], root.dataset.motion === "reduced" ? "reduced" : "full") +
      `<button type="button" data-replay title="Replay the load sequence">↻ replay</button>` +
      `<span class="lbl" title="YouTube, newsletter and social links are placeholders until Mounir confirms them">links: placeholder</span>`;
    document.body.appendChild(bar);
    const go = (k, v) => { const p = new URLSearchParams(location.search); p.set(k, v); location.search = p.toString(); };
    bar.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.accent) { store.set("accent", b.dataset.accent); root.dataset.accent = b.dataset.accent; sync(); emit("ut:theme"); }
      else if (b.dataset.chart) { store.set("chart", b.dataset.chart); root.dataset.chart = b.dataset.chart; sync(); emit("ut:theme"); }
      else if (b.dataset.motion) go("motion", b.dataset.motion);
      else if (b.hasAttribute("data-replay")) location.reload();
      else if (b.dataset.opt) { emit("ut:opt:" + b.dataset.opt); }
    });
    function sync() {
      bar.querySelectorAll("[data-accent]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.accent === root.dataset.accent));
      bar.querySelectorAll("[data-chart]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.chart === root.dataset.chart));
    }
    return bar;
  }

  window.UT = { reduced, theme, rng, loop, decode, type, enter, reveals, clock, palette, reviewBar, store, params, emit };
})();

/* Shared runtime for every variant page.
 * - scales the fixed 1440px design to the viewport (zoom below 1440, centred above)
 * - receives settings from the shell (accent, motion on/off, speed, replay) via postMessage
 * - forwards 1-5 key presses to the shell so variant switching works while the page has focus
 * - small helpers for hero motion: UT.loop, UT.decode, UT.type, UT.wait
 *
 * Hero scripts should:
 *   UT.ready(() => { ...start... })         run after DOM + fonts
 *   if (!UT.motion) { show final state }     motion off or prefers-reduced-motion
 *   UT.on('replay', fn)                       restart the intro
 *   UT.on('change', fn)                       accent / motion / speed changed
 *   use UT.speed as a time multiplier (1 = designed timing)
 */
(function () {
  const W = 1440;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const listeners = {};
  const UT = (window.UT = {
    motionPref: true,
    speed: 1,
    get reduced() { return reduce.matches; },
    get motion() { return UT.motionPref && !reduce.matches; },
    on(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    emit(ev, data) { (listeners[ev] || []).forEach((fn) => { try { fn(data); } catch (e) { console.error(e); } }); },
    ready(fn) {
      const go = () => (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(fn);
      document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', go) : go();
    },
    wait(ms) { return new Promise((r) => setTimeout(r, ms / UT.speed)); },
    /* rAF loop at a capped fps; pauses when the tab is hidden; returns {stop, start} */
    loop(fn, fps = 30) {
      let id = 0, last = 0, t0 = performance.now(), running = false;
      const step = (now) => {
        if (!running) return;
        id = requestAnimationFrame(step);
        if (now - last < 1000 / fps) return;
        last = now;
        fn(((now - t0) / 1000) * UT.speed);
      };
      const api = {
        start() { if (running) return api; running = true; id = requestAnimationFrame(step); return api; },
        stop() { running = false; cancelAnimationFrame(id); return api; },
        reset() { t0 = performance.now(); return api; },
      };
      document.addEventListener('visibilitychange', () => (document.hidden ? api.stop() : UT.motion && api.start()));
      return api;
    },
    /* scramble text into place: characters settle left to right */
    decode(el, { duration = 900, chars = '!<>-_\\/[]{}=+*^?#01' } = {}) {
      const final = el.textContent;
      if (!UT.motion) { el.textContent = final; return Promise.resolve(); }
      return new Promise((res) => {
        const t0 = performance.now(), d = duration / UT.speed;
        const tick = (now) => {
          const p = Math.min(1, (now - t0) / d);
          const n = Math.floor(p * final.length);
          let out = final.slice(0, n);
          for (let i = n; i < final.length; i++) out += final[i] === ' ' ? ' ' : chars[(Math.random() * chars.length) | 0];
          el.textContent = out;
          p < 1 ? requestAnimationFrame(tick) : ((el.textContent = final), res());
        };
        requestAnimationFrame(tick);
      });
    },
    /* type text into el at ~cps chars/second */
    type(el, text, { cps = 28 } = {}) {
      if (!UT.motion) { el.textContent = text; return Promise.resolve(); }
      el.textContent = '';
      return new Promise((res) => {
        let i = 0;
        const next = () => {
          el.textContent = text.slice(0, ++i);
          i < text.length ? setTimeout(next, (1000 / cps / UT.speed) * (0.6 + Math.random() * 0.8)) : res();
        };
        next();
      });
    },
  });

  /* sections fade up on scroll (brief: subtle, fast). Pass a selector for the blocks to reveal. */
  UT.reveal = function (selector) {
    const els = [...document.querySelectorAll(selector)];
    if (!UT.motion || !('IntersectionObserver' in window)) return;
    els.forEach((el) => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(14px)';
      el.style.transition = 'opacity .5s cubic-bezier(.22,1,.36,1), transform .5s cubic-bezier(.22,1,.36,1)';
    });
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.style.opacity = '1';
        en.target.style.transform = 'none';
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach((el) => io.observe(el));
  };

  /* settings from the shell */
  window.addEventListener('message', (e) => {
    const m = e.data || {};
    if (m.type === 'ut:config') {
      const html = document.documentElement;
      html.style.setProperty('--accent', m.accent || html.dataset.accent);
      UT.motionPref = m.motion !== false;
      UT.speed = Math.max(0.1, +m.speed || 1);
      html.dataset.motion = UT.motion ? 'on' : 'off';
      UT.emit('change', m);
    } else if (m.type === 'ut:replay') {
      UT.emit('replay');
    }
  });
  reduce.addEventListener('change', () => UT.emit('change', {}));

  /* forward variant-switch keys to the shell */
  window.addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (/^[1-5]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey && window.parent !== window)
      window.parent.postMessage({ type: 'ut:key', key: e.key }, '*');
  });

  /* fit the 1440 design: zoom down on narrow viewports, centre on wide ones */
  const fit = () => {
    const main = document.querySelector('body > main');
    if (!main) return;
    const z = Math.min(1, window.innerWidth / W);
    main.style.zoom = z < 1 ? String(z) : '';
  };
  window.addEventListener('resize', fit);
  document.addEventListener('DOMContentLoaded', fit);

  /* tell the shell we're alive so it can send the current config */
  document.addEventListener('DOMContentLoaded', () => {
    document.documentElement.dataset.motion = UT.motion ? 'on' : 'off';
    if (window.parent !== window) window.parent.postMessage({ type: 'ut:hello', variant: document.documentElement.dataset.variant }, '*');
  });
})();

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DialRoot, useDialKitController } from 'dialkit';
import { AnimatePresence, motion } from 'motion/react';

/* The five built-out directions. key = folder under public/variants/ */
export const VARIANTS = [
  { key: 'a', label: 'A · Terminal Calm', accent: '#63d98d' },
  { key: 'd', label: 'D · Working paper', accent: '#39ff14' },
  { key: 'e', label: 'E · Graph paper', accent: '#39ff14' },
  { key: 'g', label: 'G · macOS terminal', accent: '#39ff14' },
  { key: 'h', label: 'H · Character grid', accent: '#39ff14' },
];
const byKey = Object.fromEntries(VARIANTS.map((v) => [v.key, v]));

function initialVariant() {
  const h = window.location.hash.replace('#', '').toLowerCase();
  return byKey[h] ? h : VARIANTS[0].key;
}

const CONFIG = {
  variant: { type: 'select', options: VARIANTS.map((v) => ({ value: v.key, label: v.label })), default: initialVariant() },
  accent: {
    custom: false,
    color: '#39ff14',
  },
  motion: {
    enabled: true,
    speed: [1, 0.25, 3, 0.25],
    replay: { type: 'action' },
  },
};

export default function App() {
  const frames = useRef({});
  const dial = useDialKitController('Site', CONFIG, {
    id: 'ut-site',
    defaultCollapsed: true,
    onAction: (path) => {
      if (path === 'motion.replay') post({ type: 'ut:replay' });
    },
  });
  const values = dial.values;
  const variant = byKey[values.variant] || VARIANTS[0];
  const [tagVisible, setTagVisible] = useState(false);

  const config = useMemo(
    () => ({
      type: 'ut:config',
      accent: values.accent.custom ? values.accent.color : null,
      motion: values.motion.enabled,
      speed: values.motion.speed,
    }),
    [values.accent.custom, values.accent.color, values.motion.enabled, values.motion.speed],
  );

  function post(msg) {
    const f = frames.current[variant.key];
    if (f && f.contentWindow) f.contentWindow.postMessage(msg, '*');
  }

  // keep the URL hash in sync so a variant can be linked directly
  useEffect(() => {
    if (window.location.hash !== '#' + variant.key) history.replaceState(null, '', '#' + variant.key);
    setTagVisible(true);
    const t = setTimeout(() => setTagVisible(false), 1600);
    return () => clearTimeout(t);
  }, [variant.key]);

  // push settings into the active page whenever they change
  useEffect(() => { post(config); }, [config, variant.key]);

  // messages from pages: hello (send config), number keys (switch variant)
  useEffect(() => {
    const onMsg = (e) => {
      const m = e.data || {};
      if (m.type === 'ut:hello') e.source && e.source.postMessage(config, '*');
      if (m.type === 'ut:key') switchTo(+m.key - 1);
    };
    const onKey = (e) => {
      if (/^[1-5]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) switchTo(+e.key - 1);
    };
    const onHash = () => {
      const k = window.location.hash.replace('#', '').toLowerCase();
      if (byKey[k]) dial.setValue('variant', k);
    };
    window.addEventListener('message', onMsg);
    window.addEventListener('keydown', onKey);
    window.addEventListener('hashchange', onHash);
    return () => {
      window.removeEventListener('message', onMsg);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('hashchange', onHash);
    };
  }, [config]);

  function switchTo(i) {
    const v = VARIANTS[i];
    if (v) dial.setValue('variant', v.key);
  }

  return (
    <>
      <div className="stage">
        <AnimatePresence initial={false}>
          <motion.iframe
            key={variant.key}
            ref={(el) => { if (el) frames.current[variant.key] = el; }}
            src={`${import.meta.env.BASE_URL}variants/${variant.key}/index.html`}
            title={variant.label}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          />
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {tagVisible && (
          <motion.div
            className="variant-tag"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.22 }}
          >
            {variant.label}
            <kbd>1–5</kbd>
          </motion.div>
        )}
      </AnimatePresence>
      <DialRoot position="bottom-right" theme="dark" defaultOpen={false} productionEnabled />
    </>
  );
}

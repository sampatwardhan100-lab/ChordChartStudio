/* Chord Chart Studio facelift: app-wide settings (this device). Loaded first so the chosen style and theme apply before anything draws. */
(function () {
  'use strict';
  const KEY = 'ccs_set';
  const DEF = { style: 'table', theme: 'auto', paper: 'a4', barNums: true, header: true, gigAuto: 'off', autoJump: true, jumpDelay: 1, capoMode: 'shapes', smartSets: false, midiPC: false, midiOut: '', gigAudio: false, skin: 'ocean', accent: '', bgc: '', swipeL: 'delete', swipeR: 'setlist', slL: 'remove', slR: 'none', stL: 'delete', stR: 'none', cmL: 'resolve', cmR: 'none' };
  const STYLES = [['table', 'Table', 'Boxed bars, like a grid'], ['open', 'Open', 'Just bar lines, like printed charts'], ['cards', 'Cards', 'Soft rounded bars']];
  let cur = null;
  function load() { if (cur) return cur; let o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {} cur = Object.assign({}, DEF, o); if (!STYLES.some(s => s[0] === cur.style)) cur.style = 'table'; return cur; }
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  /* ---- colour themes: a preset is just an (accent, background) pair; the user can override either one on its own ---- */
  const PRESETS = [['ocean', 'Ocean', '#2563eb', '#eef0f4'], ['sapphire', 'Sapphire', '#1e40af', '#edf0f8'], ['violet', 'Violet', '#7c3aed', '#f1eef9'], ['plum', 'Plum', '#7e2a8c', '#f5eef6'], ['rose', 'Rose', '#e11d48', '#f8eef0'], ['copper', 'Copper', '#b4532a', '#f7eee8'], ['sunset', 'Sunset', '#c2410c', '#f8f0ea'], ['amber', 'Amber', '#b45309', '#f7f3ea'], ['gold', 'Gold', '#a8791c', '#f6f1e6'], ['forest', 'Forest', '#15803d', '#eef3ee'], ['emerald', 'Emerald', '#047857', '#ebf4f0'], ['teal', 'Teal', '#0f766e', '#ecf4f3'], ['graphite', 'Graphite', '#475569', '#eceff1'], ['onyx', 'Onyx', '#1f2937', '#f0f0f0']];
  const HEX = /^#[0-9a-f]{6}$/i;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const hex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v * t + y[i] * (1 - t))); };
  const lum = h => { const c = rgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const inkOn = h => (lum(h) > .42 ? '#111827' : '#ffffff');
  function resolve(s) { s = s || load(); const p = PRESETS.find(q => q[0] === s.skin) || PRESETS[0]; return { accent: HEX.test(s.accent || '') ? s.accent.toLowerCase() : p[2], bg: HEX.test(s.bgc || '') ? s.bgc.toLowerCase() : p[3], custom: HEX.test(s.accent || '') || HEX.test(s.bgc || ''), preset: p }; }
  function paintTheme() {
    const s = load(), r = resolve(s), root = document.documentElement; let el = document.getElementById('ccsTheme');
    if (r.preset[0] === 'ocean' && !r.custom) { root.removeAttribute('data-skin'); if (el) el.textContent = ''; return; }
    root.setAttribute('data-skin', r.custom ? 'custom' : r.preset[0]); if (!el) { el = document.createElement('style'); el.id = 'ccsTheme'; document.head.appendChild(el); }
    const A = r.accent, B = r.bg, dA = mix(A, '#ffffff', .72), soft = mix(A, '#ffffff', .14), dsoft = mix(A, '#000000', .38);
    el.textContent = 'html[data-skin] body{--accent:' + A + ';--accent-ink:' + inkOn(A) + ';--accent-soft:' + soft + ';--bg:' + B + ';--surface:' + mix(B, '#ffffff', .22) + ';--line:' + mix(B, '#000000', .86) + '}' +
      'html[data-skin] body.dark{--accent:' + dA + ';--accent-ink:' + inkOn(dA) + ';--accent-soft:' + dsoft + ';--seld:' + dsoft + ';--bg:' + mix(B, '#000000', .06) + ';--surface:' + mix(B, '#000000', .11) + ';--line:' + mix(B, '#000000', .2) + '}' +
      'html[data-skin] body.dark .paper{border-color:' + mix(B, '#000000', .2) + '}';
  }
  function apply() {
    const s = load(); document.documentElement.setAttribute('data-cstyle', s.style); paintTheme();
    const dark = s.theme === 'dark' || (s.theme === 'auto' && mq && mq.matches);
    const go = () => { if (document.body) document.body.classList.toggle('dark', !!dark); };
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', dark ? '#0f172a' : '#ffffff');
  }
  function set(k, v) { const s = load(); s[k] = v; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} apply(); }
  if (mq && mq.addEventListener) mq.addEventListener('change', () => { if (load().theme === 'auto') apply(); });
  apply();
  window.CCSSET = { get: load, set, apply, PRESETS, resolve, HEX, STYLES, DEF };
})();

/* Chord Chart Studio facelift: app-wide settings (this device). Loaded first so the chosen style and theme apply before anything draws. */
(function () {
  'use strict';
  const KEY = 'ccs_set';
  const DEF = { style: 'table', theme: 'light', paper: 'a4', barNums: true, header: true, gigAuto: 'off', launch: 'lib', spacing: 'normal', openMode: 'preview', tabMode: 'note', keypadMode: 'auto', scInvert: 'auto', autoJump: true, jumpDelay: 1, capoMode: 'shapes', smartSets: false, midiPC: false, midiOut: '', gigAudio: false, skin: 'ocean', accent: '', bgc: '', swipeL: 'delete', swipeR: 'setlist', slL: 'remove', slR: 'none', stL: 'delete', stR: 'none', cmL: 'resolve', cmR: 'none' };
  const STYLES = [['table', 'Table', 'Boxed bars, like a grid'], ['open', 'Open', 'Just bar lines, like printed charts'], ['cards', 'Cards', 'Soft rounded bars'], ['book', 'Real Book', 'Handwritten jazz chart, like the Real Book and iReal Pro']];
  let cur = null;
  function load() { if (cur) return cur; let o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {} cur = Object.assign({}, DEF, o); if (!STYLES.some(s => s[0] === cur.style)) cur.style = 'table'; return cur; }
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  /* ---- colour themes: a preset is just an (accent, background) pair; the user can override either one on its own ---- */
  const PRESETS = [['ocean', 'Ocean', '#2563eb', '#e1e9f7'], ['sapphire', 'Sapphire', '#1e40af', '#d9e2f5'], ['violet', 'Violet', '#7c3aed', '#e7defa'], ['plum', 'Plum', '#7e2a8c', '#efdcf3'], ['rose', 'Rose', '#e11d48', '#fbdfe6'], ['copper', 'Copper', '#b4532a', '#f4e0d3'], ['sunset', 'Sunset', '#c2410c', '#fbe3d0'], ['amber', 'Amber', '#b45309', '#f6e8c8'], ['gold', 'Gold', '#a8791c', '#f1e6c4'], ['forest', 'Forest', '#15803d', '#dbebdc'], ['emerald', 'Emerald', '#047857', '#d3eee2'], ['teal', 'Teal', '#0f766e', '#d2ebe8'], ['graphite', 'Graphite', '#475569', '#dfe3e9'], ['onyx', 'Onyx', '#1f2937', '#e3e3e5']];
  const HEX = /^#[0-9a-f]{6}$/i;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const hex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v * t + y[i] * (1 - t))); };
  const lum = h => { const c = rgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const inkOn = h => (lum(h) > .42 ? '#111827' : '#ffffff');
  function resolve(s) { s = s || load(); const p = PRESETS.find(q => q[0] === s.skin) || PRESETS[0]; return { accent: HEX.test(s.accent || '') ? s.accent.toLowerCase() : p[2], bg: HEX.test(s.bgc || '') ? s.bgc.toLowerCase() : p[3], custom: HEX.test(s.accent || '') || HEX.test(s.bgc || ''), preset: p }; }
  function paintTheme() {
    const s = load(), r = resolve(s), root = document.documentElement; let el = document.getElementById('ccsTheme');
        root.setAttribute('data-skin', r.custom ? 'custom' : r.preset[0]); if (!el) { el = document.createElement('style'); el.id = 'ccsTheme'; document.head.appendChild(el); }
    const A = r.accent, B = r.bg, DB = mix(B, A, .62), dA = mix(A, '#ffffff', .72), soft = mix(A, '#ffffff', .14), dsoft = mix(A, '#000000', .38);
    el.textContent = 'html[data-skin] body{--accent:' + A + ';--accent-ink:' + inkOn(A) + ';--accent-soft:' + soft + ';--bg:' + B + ';--surface:' + mix(B, '#ffffff', .5) + ';--line:' + mix(B, '#000000', .86) + '}' +
      'html[data-skin] body.dark{--accent:' + dA + ';--accent-ink:' + inkOn(dA) + ';--accent-soft:' + dsoft + ';--seld:' + dsoft + ';--bg:' + mix(DB, '#000000', .11) + ';--surface:' + mix(DB, '#000000', .19) + ';--line:' + mix(DB, '#000000', .3) + '}' +
      'html[data-skin] body.dark .paper{border-color:' + mix(DB, '#000000', .3) + '}';
  }
  function apply() {
    const s = load(); document.documentElement.setAttribute('data-cstyle', s.style); if (s.style === 'book' && document.fonts && document.fonts.load) document.fonts.load('30px "Petaluma Script"').catch(() => {}); paintTheme();
    const dark = s.theme === 'dark' || (s.theme === 'auto' && mq && mq.matches);
    const go = () => { if (document.body) { document.body.classList.toggle('dark', !!dark); ['tight', 'normal', 'roomy', 'classic'].forEach(k => document.body.classList.toggle('sp-' + k, (s.spacing || 'normal') === k)); } };
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', dark ? '#0f172a' : '#ffffff');
  }
  function set(k, v) { const s = load(); s[k] = v; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} apply(); }
  if (mq && mq.addEventListener) mq.addEventListener('change', () => { if (load().theme === 'auto') apply(); });
  apply();
  /* like the main app: open straight into the chart without an account on a first visit or from a view link; sign in from Settings or Library */
  try { if (!localStorage.getItem('ccs_wasin') && !localStorage.getItem('ccs_guest') && (/[#&]view=/.test(location.hash) || !localStorage.getItem('ccs_firstrun'))) localStorage.setItem('ccs_guest', '1'); localStorage.setItem('ccs_firstrun', '1'); } catch (e) {}
  window.CCSSET = { get: load, set, apply, PRESETS, resolve, HEX, STYLES, DEF };
})();

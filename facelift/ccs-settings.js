/* Chord Chart Studio facelift: app-wide settings (this device). Loaded first so the chosen style and theme apply before anything draws. */
(function () {
  'use strict';
  const KEY = 'ccs_set';
  const DEF = { style: 'table', theme: 'auto', paper: 'a4', barNums: true, header: true, gigAuto: 'off', autoJump: true, jumpDelay: 1, capoMode: 'shapes', smartSets: false, midiPC: false, midiOut: '', gigAudio: false, skin: 'ocean', swipeL: 'delete', swipeR: 'setlist', slL: 'remove', slR: 'none', stL: 'delete', stR: 'none', cmL: 'resolve', cmR: 'none' };
  const STYLES = [['table', 'Table', 'Boxed bars, like a grid'], ['open', 'Open', 'Just bar lines, like printed charts'], ['cards', 'Cards', 'Soft rounded bars']];
  let cur = null;
  function load() { if (cur) return cur; let o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {} cur = Object.assign({}, DEF, o); if (!STYLES.some(s => s[0] === cur.style)) cur.style = 'table'; return cur; }
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function apply() {
    const s = load(); document.documentElement.setAttribute('data-cstyle', s.style); if (s.skin && s.skin !== 'ocean') document.documentElement.setAttribute('data-skin', s.skin); else document.documentElement.removeAttribute('data-skin');
    const dark = s.theme === 'dark' || (s.theme === 'auto' && mq && mq.matches);
    const go = () => { if (document.body) document.body.classList.toggle('dark', !!dark); };
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', dark ? '#0f172a' : '#ffffff');
  }
  function set(k, v) { const s = load(); s[k] = v; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} apply(); }
  if (mq && mq.addEventListener) mq.addEventListener('change', () => { if (load().theme === 'auto') apply(); });
  apply();
  window.CCSSET = { get: load, set, apply, STYLES, DEF };
})();

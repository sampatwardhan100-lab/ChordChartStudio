/* Chord Chart Studio · Facelift: works offline + "Install app" */
(function () {
  'use strict';
  const F = window.__fl; if (!F) return; const { $, esc, openSheet, toast } = F;
  let dp = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); dp = e; });
  window.addEventListener('appinstalled', () => { dp = null; toast('Installed'); });
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  const standalone = () => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } };
  const ios = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function help() {
    let el = document.getElementById('sheetInst'); if (!el) { el = document.createElement('div'); el.id = 'sheetInst'; el.className = 'sheet'; el.setAttribute('role', 'dialog'); document.body.appendChild(el); }
    const steps = ios() ? ['Open this page in <b>Safari</b> (not inside another app).', 'Tap the <b>Share</b> button (square with an arrow).', 'Scroll and tap <b>Add to Home Screen</b>, then <b>Add</b>.'] : ['Open this page in <b>Chrome</b>.', 'Tap the <b>⋮ menu</b> at the top right.', 'Tap <b>Install app</b> (or <b>Add to Home screen</b>).'];
    el.innerHTML = '<div class="grab"></div><h2>Install Chord Chart Studio</h2><div class="legend" style="padding:0 2px 8px">It then opens like a normal app, full screen, and the app itself loads without internet. Songs from the cloud need a connection the first time.</div><ol style="margin:0 0 10px 20px;line-height:1.7;font-size:15px">' + steps.map(s => '<li>' + s + '</li>').join('') + '</ol><button class="btn" data-lib="sclose">Got it</button>';
    openSheet('#sheetInst');
  }
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-pwa]'); if (!t) return; e.stopPropagation();
    if (standalone()) { toast('Already running as an installed app'); return; }
    if (dp) { dp.prompt(); dp.userChoice.finally(() => { dp = null; }); return; }
    F.closeSheets(); setTimeout(help, 150);
  }, true);
  F.__pwa = { standalone, ios };
})();

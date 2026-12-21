/* ccs-classic.js (10A): what the main (Classic v12.2) app added that the facelift didn't have yet.
   - Keypad colour themes and a settings button on the keypad (same choices and the same stored key as Classic)
   - Chord text Bold / Italic / Underline: for all chords (Settings → Look) and for one bar (line tools, ⌘B/⌘I/⌘U); bar.fmt like Classic
   - Section settings: colour, size and style in the section sheet (hold a section name or tap ⋯); section.color / .size / .fmt like Classic
   - Bar widths and line start / end: handles in the line tools and buttons (Equal widths, Start a bar later / earlier, Fill the line); bar.w / .lead / .tail
   - Push mark (_P, off-beat) is drawn by app.js / the PDF; here it gets ⌥P
   - Keyboard shortcuts for Mac, Windows and iPad keyboards, with a searchable list (⌘/ · ? · F1)
   - Solid strip under the iPhone / iPad status bar for Home Screen use */
(function () {
  'use strict';
  const F = window.__fl; if (!F || !F.S) return;
  const S = F.S, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)], esc = F.esc, toast = F.toast;
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const IS_MAC = /Mac|iPhone|iPad|iPod/.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || navigator.userAgent);
  const song = () => S.cur && S.cur.song;
  const edit = () => F.canEdit && F.canEdit() && S.view === 'chart' && song() && !song().pdfRef;

  /* ------------------------------------------------------------ keypad colours */
  const THEMES = [['classic', 'App', '', '', ''], ['light', 'Light', '#f1f5f9', '#ffffff', '#e2e8f0'], ['midnight', 'Midnight', '#000000', '#1c1c1e', '#2c2c2e'], ['ocean', 'Ocean', '#0b1f3a', '#123259', '#e0ecff'], ['warm', 'Warm', '#2b1d12', '#4a3220', '#fde9cf'], ['forest', 'Forest', '#0f2a1d', '#1c4430', '#e3f4e9'], ['contrast', 'High contrast', '#000000', '#111111', '#ffffff']];
  const kpTheme = () => { const v = lsGet('ccs_kp_theme'); return THEMES.some(t => t[0] === v) ? v : 'classic'; };
  const applyKpTheme = () => { const v = kpTheme(); if (v === 'classic') document.documentElement.removeAttribute('data-kpt'); else document.documentElement.setAttribute('data-kpt', v); };
  applyKpTheme();
  const themePicker = () => '<div class="kptgrid">' + THEMES.map(([k, l, bg, key, q]) => '<button type="button" data-kpt-pick="' + k + '"' + (kpTheme() === k ? ' class="on"' : '') + '><span class="sw"' + (bg ? ' style="background:' + bg + '"' : '') + '>' + (bg ? '<i style="background:' + key + '"></i><i style="background:' + q + '"></i>' : '<i class="app"></i><i class="app2"></i>') + '</span>' + l + '</button>').join('') + '</div>';
  function kpSettings() {
    const el = F.mkSheet('sheetKps'); const full = !!S.dockFull, aj = $('#dock .ajbtn'), ajOn = !!(aj && aj.classList.contains('on'));
    const hl = F.v12 && F.v12.hist ? F.v12.hist().length : 0;
    el.innerHTML = '<div class="grab"></div><h2>Keypad settings</h2><div class="form">' +
      '<label>Colours</label>' + themePicker() +
      '<label>Size</label><div class="chiprow"><button data-kps="full"' + (full ? ' class="on"' : '') + '>Tall</button><button data-kps="compact"' + (!full ? ' class="on"' : '') + '>Compact</button></div>' +
      (aj ? '<label>Auto jump to the next bar</label><div class="chiprow"><button data-kps="aj"' + (ajOn ? ' class="on"' : '') + '>' + (ajOn ? 'On' : 'Off') + '</button></div>' : '') +
      '<label>Chord history</label><div class="chiprow"><button data-kps="hist"' + (F.v12 && F.v12.settings().hist ? ' class="on"' : '') + '>' + (F.v12 && F.v12.settings().hist ? 'Shown' : 'Hidden') + '</button><button data-kps="clear"' + (hl ? '' : ' disabled') + '>Clear (' + hl + ')</button></div>' +
      '<label>Keyboard</label><div class="chiprow"><button data-kps="keys"><i class="fas fa-keyboard"></i> Keyboard shortcuts</button></div>' +
      '<div class="legend">More in Settings → Keypad and typing.</div></div>';
    F.openSheet('#sheetKps');
  }
  /* a settings button in the keypad header, next to Done */
  function kpButton() { $$('#dockBody .kprow, #kpWide .kprow').forEach(row => { if ($('[data-kpset]', row)) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'kpsetbtn'; b.dataset.kpset = '1'; b.title = 'Keypad settings'; b.setAttribute('aria-label', 'Keypad settings'); b.innerHTML = '<i class="fas fa-sliders"></i>'; const h = $('[data-v12hist]', row); if (h) row.insertBefore(b, h); else row.appendChild(b); }); }
  new MutationObserver(kpButton).observe(document.body, { childList: true, subtree: true });

  /* ------------------------------------------------------------ chord text style (all + per bar) and section looks */
  const gFmt = () => { try { return Object.assign({ b: true, i: false, u: false }, JSON.parse(lsGet('ccs_chordfmt') || '{}')); } catch (e) { return { b: true, i: false, u: false }; } };
  const setGFmt = f => { lsSet('ccs_chordfmt', JSON.stringify(f)); paintFmt(); };
  function barFmt(b) { return Object.assign({}, gFmt(), (b && b.fmt) || {}); }
  function paintFmt() {
    const sg = song(), gig = F.gigOn && F.gigSong ? F.gigSong() : null;
    const byId = new Map(); [sg, gig].forEach(x => x && (x.sections || []).forEach(sc => sc.lines.forEach(l => l.forEach(b => b.bid && byId.set(b.bid, b)))));
    $$('.bar[data-bid]').forEach(el => { const f = barFmt(byId.get(el.dataset.bid)); el.classList.toggle('cfx-reg', !f.b); el.classList.toggle('cfx-i', !!f.i); el.classList.toggle('cfx-u', !!f.u); });
    const secOf = (s, si) => s && s.sections[si];
    $$('#v-chart .sec').forEach(el => { const inp = $('[data-secname]', el); const si = inp ? +inp.dataset.secname : -1; secLook(el, secOf(sg, si), inp); });
    $$('#gig .gs[data-si]').forEach(el => secLook(el, secOf(gig || sg, +el.dataset.si), null));
  }
  function secLook(el, sec, inp) {
    if (!sec) return; const f = sec.fmt || {};
    if (sec.color) { el.classList.add('secc', 'secown'); el.style.setProperty('--secc', sec.color); } else if (el.classList.contains('secown')) { el.classList.remove('secown', 'secc'); el.style.removeProperty('--secc'); }
    const t = inp || el; t.style.fontSize = sec.size ? (inp ? sec.size + 'px' : (sec.size / 30) + 'em') : ''; t.style.fontWeight = f.b === false ? '500' : ''; t.style.fontStyle = f.i ? 'italic' : ''; t.style.textDecoration = f.u ? 'underline' : '';
  }
  /* section sheet: colour, size, style */
  const SW = ['#2563eb', '#16a34a', '#dc2626', '#9333ea', '#ea580c', '#0891b2', '#db2777', '#ca8a04', '#4f46e5', '#059669', '#b91c1c', '#7c3aed', '#475569', '#000000'];
  function secExtras() {
    const form = $('#secForm'); if (!form || $('[data-secx]', form)) return; const inp = $('[data-secname]', form); if (!inp) return; const si = +inp.dataset.secname; const sec = song() && song().sections[si]; if (!sec) return; const f = sec.fmt || {}, size = sec.size || 0;
    const box = document.createElement('div'); box.dataset.secx = String(si);
    box.innerHTML = '<label>Colour</label><div class="swr secsw"><button class="chip' + (!sec.color ? ' on' : '') + '" data-sx="color:">Default</button>' + SW.map(c => '<button class="sw' + (sec.color === c ? ' on' : '') + '" style="background:' + c + '" data-sx="color:' + c + '" aria-label="Colour ' + c + '"></button>').join('') + '</div>' +
      '<label>Size</label><div class="chiprow">' + [['S', 20], ['M', 26], ['L', 0], ['XL', 38], ['XXL', 46]].map(([l, v]) => '<button data-sx="size:' + v + '"' + (size === v ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</div>' +
      '<label>Style</label><div class="chiprow">' + [['b', 'Bold'], ['i', 'Italic'], ['u', 'Underline']].map(([k, l]) => { const on = k === 'b' ? f.b !== false : !!f[k]; return '<button data-sx="fmt:' + k + '"' + (on ? ' class="on"' : '') + '>' + l + '</button>'; }).join('') + '</div>';
    const first = form.querySelector('.btn'); form.insertBefore(box, first);
  }
  new MutationObserver(secExtras).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-sx]'); if (!b) return; e.preventDefault(); e.stopPropagation(); const box = b.closest('[data-secx]'); const si = +box.dataset.secx; const i = b.dataset.sx.indexOf(':'), k = b.dataset.sx.slice(0, i), v = b.dataset.sx.slice(i + 1);
    F.mutate(s => { const sc = s.sections[si]; if (!sc) return false; if (k === 'color') { if (v) sc.color = v; else delete sc.color; } else if (k === 'size') { if (+v) sc.size = +v; else delete sc.size; } else { const f = Object.assign({}, sc.fmt || {}); const on = v === 'b' ? f.b !== false : !!f[v]; f[v] = !on; sc.fmt = f; } });
    box.remove(); secExtras();
  }, true);
  /* hold a section name to open its sheet (like Classic) */
  let secHold = null;
  document.addEventListener('pointerdown', e => { const s = e.target.closest && e.target.closest('#v-chart .sec'); if (!s || e.pointerType === 'mouse' || !F.canEdit()) return; const btn = $('.secmenu', s); if (!btn) return; secHold = { x: e.clientX, y: e.clientY, t: setTimeout(() => { secHold = null; try { document.activeElement.blur(); } catch (x) {} btn.click(); F.buzz && F.buzz(15); }, 520) }; }, true);
  document.addEventListener('pointermove', e => { if (secHold && Math.hypot(e.clientX - secHold.x, e.clientY - secHold.y) > 10) { clearTimeout(secHold.t); secHold = null; } }, true);
  ['pointerup', 'pointercancel'].forEach(n => document.addEventListener(n, () => { if (secHold) { clearTimeout(secHold.t); secHold = null; } }, true));

  /* ------------------------------------------------------------ line tools: widths, start / end, this bar's text style, drag handles */
  function lineOf(si, li) { const s = song(); return s && s.sections[si] && s.sections[si].lines[li]; }
  function lineMut(si, li, fn) { F.mutate(s => { const l = s.sections[si] && s.sections[si].lines[li]; if (!l) return false; return fn(l); }); }
  function paintLineTools() {
    const lt = S.lineTools, lb = $('.linebar'); if (!lt || !lb || $('.lbx', lb)) { if (lt) handles(lt.si, lt.li); return; }
    const l = lineOf(lt.si, lt.li); if (!l) return; const lead = (l[0] && l[0].lead) || 0, tail = (l[l.length - 1] && l[l.length - 1].tail) || 0, anyW = l.some(b => b.w && b.w !== 1);
    const sb = F.selBar && F.selBar(); const f = barFmt(sb && sb.bar);
    const x = document.createElement('div'); x.className = 'lbx';
    x.innerHTML = '<span>Widths</span><button data-lx="equal"' + (anyW ? '' : ' disabled') + ' title="Make every bar in this line the same width">Equal</button><button data-lx="later" title="Start this line a bar later">Start later</button><button data-lx="earlier"' + (lead > 0 ? '' : ' disabled') + ' title="Start this line a bar earlier">Start earlier</button><button data-lx="fill"' + (lead > 0 || tail > 0 ? '' : ' disabled') + ' title="Let the line fill the width again">Fill line</button>' +
      (sb ? '<span class="sep">This bar</span>' + [['b', 'B'], ['i', 'I'], ['u', 'U']].map(([k, t]) => '<button data-lx="f' + k + '" class="fx fx' + k + (f[k] ? ' on' : '') + '" title="' + ({ b: 'Bold', i: 'Italic', u: 'Underline' })[k] + ' chords in this bar">' + t + '</button>').join('') : '') +
      '<span class="hint">Drag the handles between bars to change widths</span>';
    lb.appendChild(x); handles(lt.si, lt.li);
  }
  function handles(si, li) {
    const row = $('#v-chart .row[data-si="' + si + '"][data-li="' + li + '"]'); if (!row || $('.bh', row)) return; row.classList.add('lt');
    const bars = [...row.children].filter(c => c.classList.contains('bar')); const n = bars.length;
    bars.forEach((b, i) => { if (i < n - 1) add(b, 'mid', i); if (i === 0) add(b, 'lead', 0); if (i === n - 1) add(b, 'tail', i); });
    function add(b, kind, i) { const h = document.createElement('div'); h.className = 'bh bh-' + kind; h.dataset.bh = kind; h.dataset.i = String(i); h.innerHTML = '<span></span>'; h.title = kind === 'mid' ? 'Drag to change bar widths · double-tap to make these two equal' : kind === 'lead' ? 'Drag right to start this line later' : 'Drag left to end this line earlier'; b.appendChild(h); }
  }
  let drag = null;
  document.addEventListener('pointerdown', e => {
    const h = e.target.closest && e.target.closest('.bh'); if (!h || !S.lineTools) return; e.preventDefault(); e.stopPropagation();
    const { si, li } = S.lineTools, l = lineOf(si, li); const row = h.closest('.row'); if (!l || !row) return;
    const W = l.map(b => b.w || 1), lead = (l[0].lead || 0), tail = (l[l.length - 1].tail || 0), U = W.reduce((a, c) => a + c, 0) + lead + tail;
    drag = { h, kind: h.dataset.bh, i: +h.dataset.i, si, li, W, lead, tail, U, px: row.getBoundingClientRect().width || 1, x0: e.clientX, row, nw: W.slice(), nl: lead, nt: tail, moved: false };
    try { h.setPointerCapture(e.pointerId); } catch (x) {}
  }, true);
  document.addEventListener('pointermove', e => {
    if (!drag) return; const d = (e.clientX - drag.x0) * drag.U / drag.px; if (Math.abs(e.clientX - drag.x0) > 3) drag.moved = true;
    const snap = v => { const r = Math.round(v); return Math.abs(v - r) < 0.15 ? r : Math.round(v * 4) / 4; };
    if (drag.kind === 'mid') { const pair = drag.W[drag.i] + drag.W[drag.i + 1]; const a = Math.max(0.35, Math.min(pair - 0.35, drag.W[drag.i] + d)); drag.nw[drag.i] = a; drag.nw[drag.i + 1] = pair - a; }
    else if (drag.kind === 'lead') drag.nl = Math.max(0, Math.min(drag.W.reduce((x, c) => x + c, 0) * 3, snap(drag.lead + d)));
    else drag.nt = Math.max(0, Math.min(drag.W.reduce((x, c) => x + c, 0) * 3, snap(drag.tail - d)));
    const fake = drag.nw.map((w, i) => ({ w, lead: i === 0 ? drag.nl : 0, tail: i === drag.nw.length - 1 ? drag.nt : 0 }));
    drag.row.style.gridTemplateColumns = F.rowCols(fake); const first = drag.row.querySelector('.bar'); if (first) first.style.gridColumnStart = drag.nl > 0 ? '2' : '';
  }, true);
  const endDrag = () => { if (!drag) return; const g = drag; drag = null; if (!g.moved) return; lineMut(g.si, g.li, l => { l.forEach((b, i) => { const w = Math.round(g.nw[i] * 100) / 100; if (Math.abs(w - 1) < 0.04) delete b.w; else b.w = w; }); if (g.nl > 0) l[0].lead = g.nl; else delete l[0].lead; if (g.nt > 0) l[l.length - 1].tail = g.nt; else delete l[l.length - 1].tail; }); };
  document.addEventListener('pointerup', endDrag, true); document.addEventListener('pointercancel', endDrag, true);
  document.addEventListener('dblclick', e => { const h = e.target.closest && e.target.closest('.bh'); if (!h || !S.lineTools) return; e.preventDefault(); e.stopPropagation(); const { si, li } = S.lineTools, i = +h.dataset.i, k = h.dataset.bh; lineMut(si, li, l => { if (k === 'mid') { delete l[i].w; delete l[i + 1].w; } else if (k === 'lead') delete l[0].lead; else delete l[l.length - 1].tail; }); }, true);
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-lx]'); if (!b || !S.lineTools) return; e.preventDefault(); e.stopPropagation(); const { si, li } = S.lineTools, k = b.dataset.lx;
    if (k === 'equal') lineMut(si, li, l => { l.forEach(x => delete x.w); });
    else if (k === 'later') lineMut(si, li, l => { l[0].lead = Math.round(((l[0].lead || 0) + 1) * 4) / 4; });
    else if (k === 'earlier') lineMut(si, li, l => { const v = Math.max(0, (l[0].lead || 0) - 1); if (v > 0.01) l[0].lead = v; else delete l[0].lead; });
    else if (k === 'fill') lineMut(si, li, l => { delete l[0].lead; delete l[l.length - 1].tail; });
    else if (k[0] === 'f') barFmtToggle(k.slice(1));
  }, true);
  function barFmtToggle(k) {
    if (!S.sel || !F.canEdit()) return; const bid = S.sel;
    F.mutate(s => { const p = F.locate(s, bid); if (!p) return false; const b = s.sections[p.si].lines[p.li][p.bi]; const on = barFmt(b)[k]; b.fmt = Object.assign({}, b.fmt || {}, { [k]: !on }); });
  }

  /* ------------------------------------------------------------ after every chart paint */
  const prevRender = F.onRender;
  F.onRender = function () { if (prevRender) { try { prevRender(); } catch (e) {} } try { paintFmt(); paintLineTools(); } catch (e) {} };
  new MutationObserver(muts => { for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.id === 'gig' || (n.closest && n.closest('#gstage')))) { paintFmt(); return; } }).observe(document.body, { childList: true, subtree: true });

  /* ------------------------------------------------------------ Settings → Look: chord text style; Keypad: colours + shortcuts */
  if (F.groupSettings) {
    const og = F.groupSettings;
    F.groupSettings = function (h) {
      const out = og.call(this, h); const box = document.createElement('div'); box.innerHTML = out; const f = gFmt();
      const card = '<div class="card v12card"><h3>Chord text style</h3><div class="kv"><span>For all chords (one bar can differ: line tools or ' + (IS_MAC ? '⌘B / ⌘I / ⌘U' : 'Ctrl+B / I / U') + ')</span><div class="chiprow">' + [['b', 'Bold'], ['i', 'Italic'], ['u', 'Underline']].map(([k, l]) => '<button data-gfx="' + k + '"' + (f[k] ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</div></div></div>' +
        '<div class="card v12card"><h3>Keypad and keyboard</h3><div class="kv"><span>Keypad colours</span></div>' + themePicker() + '<div class="kv"><span>Keyboard shortcuts (Mac, Windows, iPad keyboard)</span><button class="chip" data-kps="keys">Show list</button></div></div>';
      const look = box.querySelector('details[data-g="look"]'); if (look) look.insertAdjacentHTML('beforeend', card); else box.insertAdjacentHTML('beforeend', card);
      return box.innerHTML;
    };
  }
  const repaintYou = () => { if (F.repaintYou) { const v = $('#v-you'), y = v ? v.scrollTop : 0; F.repaintYou(); if (v) v.scrollTop = y; } };
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-gfx],[data-kpt-pick],[data-kps]'); if (!t) return; e.preventDefault(); e.stopPropagation();
    if (t.dataset.gfx) { const f = gFmt(); f[t.dataset.gfx] = !f[t.dataset.gfx]; setGFmt(f); repaintYou(); return; }
    if (t.dataset.kptPick) { lsSet('ccs_kp_theme', t.dataset.kptPick); applyKpTheme(); repaintYou(); if ($('#sheetKps.on')) kpSettings(); return; }
    const k = t.dataset.kps;
    if (k === 'keys') { F.closeSheets(); setTimeout(shortcutsSheet, 80); return; }
    if (k === 'full' || k === 'compact') { S.dockFull = k === 'full'; lsSet('ccs_dockfull', S.dockFull ? '1' : '0'); F.render(); kpSettings(); return; }
    if (k === 'aj') { const a = $('#dock .ajbtn'); if (a) a.click(); setTimeout(kpSettings, 60); return; }
    if (k === 'hist') { const st = F.v12 && F.v12.settings(); if (st) { const b = document.querySelector('[data-v12s^="hist:"]'); st.hist = !st.hist; try { localStorage.setItem('ccs_v12', JSON.stringify(st)); } catch (x) {} F.render(); } kpSettings(); return; }
    if (k === 'clear') { const c = document.querySelector('[data-hclr]'); if (c) c.click(); kpSettings(); return; }
  }, true);
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-kpset]'); if (!b) return; e.preventDefault(); e.stopPropagation(); kpSettings(); }, true);

  /* ------------------------------------------------------------ keyboard shortcuts */
  const LIST = [
    ['Song', [['M+S', 'Save'], ['M+S+S', 'Save as…', 'M+S+S'], ['M+O', 'Open a file'], ['A+N', 'New song'], ['M+P', 'Download PDF'], ['M+S+P', 'Download picture (JPG)', 'M+A+P'], ['M+E', 'Download & import'], ['M+K', 'Share'], ['M+G', 'Gig mode'], ['M+,', 'Settings'], ['M+/', 'This list (also ? or F1)']]],
    ['Edit', [['M+Z', 'Undo'], ['M+S+Z', 'Redo'], ['M+C', 'Copy bar(s)'], ['M+X', 'Cut bar(s)'], ['M+V', 'Paste after'], ['M+D', 'Duplicate'], ['M+Backspace', 'Delete bar(s)'], ['A+Backspace', 'Clear the chords'], ['M+Enter', 'Insert an empty bar after'], ['M+S+Enter', 'Insert an empty bar before'], ['A+1 … A+4', 'Chords in this bar: 1 to 4']]],
    ['Lines', [['M+S+C', 'Copy line', 'A+S+C'], ['M+S+X', 'Cut line', 'A+S+X'], ['M+S+V', 'Paste line below', 'A+S+V'], ['M+S+D', 'Duplicate line', 'A+S+D'], ['M+S+Backspace', 'Delete line'], ['A+L', 'Line tools (widths, start, bar count)'], ['M+A+] / M+A+[', 'Start the line a bar later / earlier']]],
    ['Bars', [['A+← / A+→', 'Move bar left / right'], ['A+↑ / A+↓', 'Move up / down a line'], ['M+A+→ / M+A+←', 'Wider / narrower'], ['M+A+0', 'Equal widths in this line'], ['A+[', 'Repeat start'], ['A+]', 'Repeat end'], ['A+M', 'Bar options'], ['A+S+M', 'Section settings'], ['|', 'Bar line before the chord']]],
    ['Chord', [['A–G', 'Type a chord on the selected bar'], ['Space / Enter / →', 'Next bar'], ['Tab / S+Tab', 'Next / previous chord'], ['S+arrows', 'Select several bars'], ['A+H', 'Hold'], ['A+S', 'Stop'], ['A+.', 'Dotted'], ['A+T', 'Tie'], ['A+P', 'Push (just before the beat)'], ['M+B / M+I / M+U', 'Bold / italic / underline this bar']]],
    ['Key & view', [['M+S+↑ / M+S+↓', 'Transpose the song up / down'], ['A+S+↑ / A+S+↓', 'Capo up / down'], ['M+Home / M+End', 'First / last bar'], ['Esc', 'Close, then deselect']]]
  ];
  const keyName = t => ({ Backspace: IS_MAC ? '⌫' : 'Backspace', Enter: IS_MAC ? '↩' : 'Enter', Tab: IS_MAC ? '⇥' : 'Tab', Home: IS_MAC ? '↖' : 'Home', End: IS_MAC ? '↘' : 'End' })[t] || t;
  const modName = t => t === 'M' ? (IS_MAC ? '⌘' : 'Ctrl') : t === 'A' ? (IS_MAC ? '⌥' : 'Alt') : t === 'S' ? (IS_MAC ? '⇧' : 'Shift') : t;
  const label = k => k.split(' / ').map(part => part.split(' … ').map(q => { if (q.length <= 2 || /^[A-Z]–[A-Z]$/.test(q)) return '<kbd>' + esc(q) + '</kbd>'; const t = q.split('+'); return t.map((x, i) => '<kbd>' + esc(i < t.length - 1 ? modName(x) : keyName(x)) + '</kbd>').join(''); }).join('<i>…</i>')).join('<i>/</i>');
  function shortcutsSheet(q) {
    const el = F.mkSheet('sheetKeys', 'tall'); const lq = String(q || '').toLowerCase();
    el.innerHTML = '<div class="grab"></div><h2>Keyboard shortcuts</h2><div class="form"><input class="fld" id="keysQ" placeholder="Find a shortcut" value="' + esc(q || '') + '" autocomplete="off"></div><div class="keysgrid">' +
      LIST.map(([g, rows]) => { const r = rows.filter(([k, d]) => !lq || d.toLowerCase().includes(lq) || g.toLowerCase().includes(lq)); if (!r.length) return ''; return '<div><div class="panel-h">' + g + '</div>' + r.map(([k, d, kw]) => '<div class="krow2"><span>' + esc(d) + '</span><span class="kk">' + label(!IS_MAC && kw ? kw : k) + '</span></div>').join('') + '</div>'; }).join('') +
      '</div><div class="legend">' + (IS_MAC ? '' : 'Windows: Chrome and Edge keep Ctrl+Shift+C, Ctrl+Shift+S and Ctrl+Shift+P for themselves, so the Alt versions shown here are the ones to use. ') + 'Bar shortcuts work on the selected bar. Works with iPad keyboards too (⌘).</div>';
    if (!$('#sheetKeys.on')) F.openSheet('#sheetKeys');
  }
  document.addEventListener('input', e => { if (e.target && e.target.id === 'keysQ') { const v = e.target.value, pos = e.target.selectionStart; shortcutsSheet(v); const n = $('#keysQ'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } } });
  function fakeIo(k) { if (F.ioAct) return F.ioAct(k); const b = document.createElement('button'); b.dataset.io = k; b.style.display = 'none'; document.body.appendChild(b); b.click(); b.remove(); }
  function toggleMark(m) {
    if (!S.sel) return; const bid = S.sel, slot = S.slot || 0;
    F.mutate(s => { const p = F.locate(s, bid); if (!p) return false; const b = s.sections[p.si].lines[p.li][p.bi]; if (!b.slots || !b.slots.length) b.slots = ['']; let v = b.slots[slot] || ''; if (!v.trim()) return false;
      if (v.indexOf(m) >= 0) v = v.replace(m, ''); else { if (m === '_H') v = v.replace('_S', ''); if (m === '_S') v = v.replace('_H', ''); v = v + m; } b.slots[slot] = v; });
  }
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.isComposing || (F.gigOn)) return;
    const mod = e.metaKey || e.ctrlKey, alt = e.altKey, sh = e.shiftKey, code = e.code || '', key = e.key || '';
    const letter = code.startsWith('Key') ? code.slice(3) : code.startsWith('Digit') ? code.slice(5) : '';
    const ae = document.activeElement, typing = ae && (/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) || ae.isContentEditable) && ae.id !== 'kpText';
    const go = fn => { e.preventDefault(); e.stopImmediatePropagation(); fn(); };
    if (mod && (code === 'Slash' || key === '/')) return go(() => shortcutsSheet());
    if (key === 'F1') return go(() => shortcutsSheet());
    if (mod && !sh && !alt && (code === 'Comma' || key === ',')) return go(() => { F.closeSheets(); F.showView('you'); });
    if (mod && alt && letter === 'S') return go(() => { const b = document.createElement('button'); b.dataset.act = 'saveas'; b.style.display = 'none'; document.body.appendChild(b); b.click(); b.remove(); });
    if (typing) return;
    if (!mod && !alt && key === '?') return go(() => shortcutsSheet());
    if (document.querySelector('.sheet.on') || $('#auth.on')) return;
    if (mod && !alt && !sh && letter === 'O') return go(() => { F.ioSheet && F.ioSheet('import'); setTimeout(() => { const f = $('#ioFile'); if (f) f.click(); }, 50); });
    if (alt && !mod && !sh && letter === 'N') return go(() => { if (S.user && F.newSong) F.newSong(); else if (F.draftSheet) F.draftSheet(); });
    if (mod && letter === 'P') return go(() => fakeIo((sh || alt) ? 'jpg' : 'pdf'));
    if (mod && !alt && !sh && letter === 'E') return go(() => F.ioSheet && F.ioSheet());
    if (mod && !alt && !sh && letter === 'K') return go(() => F.quickShare && F.quickShare());
    if (mod && !alt && !sh && letter === 'G') return go(() => F.gigOpen && F.gigOpen());
    if (S.view !== 'chart' || !song()) return;
    if (mod && sh && !alt && (key === 'ArrowUp' || key === 'ArrowDown') && F.canEdit()) return go(() => F.transposeSong && F.transposeSong(key === 'ArrowUp' ? 1 : -1));
    if (alt && sh && !mod && (key === 'ArrowUp' || key === 'ArrowDown') && F.canEdit()) return go(() => F.mutate(s => { s.capo = Math.max(0, Math.min(11, (Number(s.capo) || 0) + (key === 'ArrowUp' ? 1 : -1))); }));
    if (mod && (key === 'Home' || key === 'End')) return go(() => { const ids = F.allBids(); if (ids.length) F.setSel(key === 'Home' ? ids[0] : ids[ids.length - 1], 0, true); });
    if (!edit() || !S.sel) return;
    const op = o => F.selOp(o);
    const lines = fn => { if (S.selKind !== 'lines') F.selOp('kind-lines'); fn(); };
    if (((mod && sh) || (alt && sh)) && !(mod && alt) && ['C', 'X', 'V', 'D'].includes(letter)) return go(() => lines(() => op(letter === 'C' ? 'copy' : letter === 'X' ? 'cut' : letter === 'V' ? 'paste-after' : 'dup')));
    if ((key === 'Backspace' || key === 'Delete') && mod && !alt) return go(() => sh ? lines(() => op('delete')) : op('delete'));
    if ((key === 'Backspace' || key === 'Delete') && alt && !mod) return go(() => op('clear'));
    if (key === 'Enter' && mod && !alt) return go(() => op(sh ? 'insert-before' : 'insert-after'));
    if (alt && !mod && !sh && /^Arrow/.test(key)) return go(() => op(key === 'ArrowLeft' ? 'left' : key === 'ArrowRight' ? 'right' : key === 'ArrowUp' ? 'up' : 'down'));
    const sb = F.selBar(); if (!sb) return; const p = F.locate(song(), S.sel); if (!p) return;
    if (alt && mod && (key === 'ArrowLeft' || key === 'ArrowRight')) return go(() => F.mutate(s => { const b = s.sections[p.si].lines[p.li][p.bi]; const w = Math.max(0.35, Math.min(4, (b.w || 1) + (key === 'ArrowRight' ? 0.25 : -0.25))); if (Math.abs(w - 1) < 0.01) delete b.w; else b.w = w; }));
    if (alt && mod && letter === '0') return go(() => lineMut(p.si, p.li, l => { l.forEach(b => delete b.w); }));
    if (alt && mod && (code === 'BracketRight' || code === 'BracketLeft')) return go(() => lineMut(p.si, p.li, l => { const v = Math.max(0, (l[0].lead || 0) + (code === 'BracketRight' ? 1 : -1)); if (v > 0.01) l[0].lead = v; else delete l[0].lead; }));
    if (alt && !mod && !sh && code === 'BracketLeft') return go(() => op('rep-start'));
    if (alt && !mod && !sh && code === 'BracketRight') return go(() => op('rep-end'));
    if (alt && !mod && !sh && letter === 'L') return go(() => F.showLineTools && F.showLineTools(S.sel));
    if (alt && !mod && !sh && letter === 'M') return go(() => F.openBarSheet && F.openBarSheet());
    if (alt && sh && !mod && letter === 'M') return go(() => F.openSecSheet && F.openSecSheet(p.si));
    const marks = { H: '_H', S: '_S', T: '_T', P: '_P' };
    if (alt && !mod && !sh && marks[letter]) return go(() => toggleMark(marks[letter]));
    if (alt && !mod && !sh && code === 'Period') return go(() => toggleMark('.'));
    if (mod && !alt && !sh && ['B', 'I', 'U'].includes(letter)) return go(() => barFmtToggle(letter.toLowerCase()));
  }, true);

  /* ------------------------------------------------------------ Home Screen app on iPhone / iPad: a solid bar under the status bar */
  if (!$('#ccs-sat')) { const d = document.createElement('div'); d.id = 'ccs-sat'; d.setAttribute('aria-hidden', 'true'); document.body.appendChild(d); }

  F.classic = { shortcutsSheet, kpSettings, paintFmt };
  try { F.render(); } catch (e) {}
})();

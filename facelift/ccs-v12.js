/* ccs-v12.js: ideas brought over from the main app (v12) into the facelift.
   - Chord history in the keypad: the song's chords as one-tap chips (newest on the right), Clear, hold a chip to remove it
   - Keypad header counts lines and bars through the whole song
   - New song from a template (blank, song form, 12-bar blues, 32-bar AABA, ii–V–I), for cloud songs and for the draft
   - View links: the chart travels inside the link, opens read-only without an account, "Edit a copy"
   - Chord text sizes and positions, chord font, section colours, bar numbers at line starts only
   - Long chords shrink to fit their bar; Gig mode shows the clock and how long the song has been on
   Same data as the main app: view links made here open in the main app and the other way round. */
(function () {
  'use strict';
  const F = window.__fl; if (!F || !F.S) return;
  const S = F.S, C = window.CCS, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = F.esc, toast = F.toast;
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

  /* ------------------------------------------------------------ settings (this device) */
  const KEY = 'ccs_v12';
  const CT_PRESETS = {
    app: null,
    classic: { acc: 1, q: .47, n: .6, bass: .8, accPos: 'line', qPos: 'line', nPos: 'raised' },
    balanced: { acc: .72, q: .6, n: .72, bass: .8, accPos: 'raised', qPos: 'line', nPos: 'raised' },
    even: { acc: .8, q: .8, n: .8, bass: .85, accPos: 'line', qPos: 'line', nPos: 'line' },
    small: { acc: .62, q: .55, n: .62, bass: .7, accPos: 'raised', qPos: 'low', nPos: 'low' }
  };
  const CT_NAMES = [['app', 'App'], ['classic', 'Classic'], ['balanced', 'Balanced'], ['even', 'Even'], ['small', 'Small marks'], ['custom', 'My own']];
  const FONTS = [['auto', 'Automatic', ''], ['pen', 'Real Book pen', '"Petaluma Script",cursive'], ['marker', 'Marker', '"MuseJazz Text",cursive'], ['serif', 'Printed', 'Georgia,"Times New Roman",serif'], ['mono', 'Typewriter', '"Courier New",monospace']];
  const SEC_TYPES = [['intro', 'Intro', /^(intro|opening)/], ['verse', 'Verse', /^(verse|v\d|a\b|a\d)/], ['pre', 'Pre-chorus', /^(pre|build|lift)/], ['chorus', 'Chorus', /^(chorus|refrain|hook|c\d|b\b)/], ['bridge', 'Bridge', /^(bridge|middle|interlude|break)/], ['solo', 'Solo', /^(solo|instrumental|inst)/], ['outro', 'Outro', /^(outro|ending|coda|tag|end)/]];
  const SWATCH = ['#2563eb', '#16a34a', '#dc2626', '#9333ea', '#ea580c', '#0891b2', '#db2777', '#ca8a04', '#4f46e5', '#059669', '#b91c1c', '#7c3aed', '#475569', '#000000'];
  const SEC_DEF = { intro: '#475569', verse: '#2563eb', pre: '#0891b2', chorus: '#dc2626', bridge: '#9333ea', solo: '#ea580c', outro: '#475569', other: '#16a34a' };
  const DEF = { ct: 'app', ctx: Object.assign({}, CT_PRESETS.classic), font: 'auto', secCol: false, pal: Object.assign({}, SEC_DEF), bnMode: 'all', fit: true, hist: true, page: false };
  let set = (() => { let o = {}; try { o = JSON.parse(lsGet(KEY) || '{}') || {}; } catch (e) {} const s = Object.assign({}, DEF, o); s.ctx = Object.assign({}, DEF.ctx, o.ctx || {}); s.pal = Object.assign({}, SEC_DEF, o.pal || {}); return s; })();
  const save = () => { lsSet(KEY, JSON.stringify(set)); apply(); };
  const POS = { low: '.22em', line: '0', raised: '-.38em' };
  function ctVals() { return set.ct === 'custom' ? set.ctx : CT_PRESETS[set.ct]; }
  function apply() {
    const r = document.documentElement, v = ctVals();
    r.classList.toggle('ctc', !!v);
    if (v) { r.style.setProperty('--ct-acc', v.acc); r.style.setProperty('--ct-q', v.q); r.style.setProperty('--ct-n', v.n); r.style.setProperty('--ct-bass', v.bass); r.style.setProperty('--ct-accp', POS[v.accPos] || '0'); r.style.setProperty('--ct-qp', POS[v.qPos] || '0'); r.style.setProperty('--ct-np', POS[v.nPos] || '0'); }
    const f = FONTS.find(x => x[0] === set.font); r.classList.toggle('cfont', !!(f && f[2])); if (f && f[2]) r.style.setProperty('--ccs-font', f[2]); else r.style.removeProperty('--ccs-font');
    if (f && f[0] === 'pen' && document.fonts) document.fonts.load('30px "Petaluma Script"').catch(() => {}); if (f && f[0] === 'marker' && document.fonts) document.fonts.load('30px "MuseJazz Text"').catch(() => {});
    r.classList.toggle('bn-line', set.bnMode === 'line'); r.classList.toggle('secc-on', !!set.secCol);
    r.classList.toggle('pgview', !!set.page); if (set.page) requestAnimationFrame(paginate); else unpaginate();
    paintSecs(document); fitAll(document);
  }

  /* ------------------------------------------------------------ helpers */
  const song = () => S.cur && S.cur.song;
  const canEdit = () => F.canEdit && F.canEdit();
  const songKey = () => (S.cur ? (S.cur.mode === 'cloud' ? 'c:' + S.cur.id : S.cur.mode) + ':' + ((S.cur.song && S.cur.song.sections[0] && S.cur.song.sections[0].id) || '') : '') + '';
  const songChords = s => { const out = []; if (!s) return out; s.sections.forEach(sc => sc.lines.forEach(l => l.forEach(b => (b.slots || []).forEach(t => { const c = cleanChord(t); if (c && !out.includes(c)) out.push(c); })))); return out; };
  function cleanChord(t) { const c = String(t || '').replace(/_H|_S|_T|\./g, '').trim(); return /^[A-G]/.test(c) ? c : ''; }
  function where(s, bid) { let ln = 0, bn = 0; for (const sc of s.sections) { for (const l of sc.lines) { ln++; for (const b of l) { bn++; if (b.bid === bid) return { name: sc.name || '', line: ln, bar: bn }; } } } return null; }
  function secType(name) { const n = String(name || '').trim().toLowerCase(); const t = SEC_TYPES.find(x => x[2].test(n)); return t ? t[0] : 'other'; }

  /* ------------------------------------------------------------ chord history in the keypad */
  const H = { key: null, list: [], cleared: false, last: null };
  function histSync() {
    const s = song(); if (!s) return; const k = songKey();
    if (k !== H.key) { H.key = k; H.list = songChords(s); H.cleared = false; H.last = null; }
    const now = S.sel ? S.sel + '#' + S.slot : null;
    if (H.last && H.last !== now) { const [bid, sl] = H.last.split('#'); const p = F.locate(s, bid); if (p) { const b = s.sections[p.si].lines[p.li][p.bi]; const c = cleanChord((b.slots || [])[+sl]); if (c) { H.list = H.list.filter(x => x !== c); H.list.push(c); } } }
    H.last = now;
  }
  function histHTML() {
    const chips = H.list.map(c => '<button type="button" data-hc="' + esc(c) + '" title="Tap to use, hold to remove">' + F.fmtChord(c) + '</button>').join('');
    return '<div class="kphist" data-v12hist="1"><span class="hl">Used</span><div class="hs">' + (chips || '<em>Chords you type show up here</em>') + '</div>' + (H.list.length ? '<button type="button" class="hclr" data-hclr="1">Clear</button>' : '') + '</div>';
  }
  function decorateKp(root) {
    if (!root || !set.hist) return; const row = $('.kprow', root); const s = song(); if (!row || !s || !S.sel) return;
    const old = $('[data-v12hist]', row), html = histHTML();
    if (old && old.dataset.sig === html.length + ':' + H.list.join('|')) return;
    if (old) old.remove(); row.insertAdjacentHTML('beforeend', html); const el = $('[data-v12hist]', row); el.dataset.sig = html.length + ':' + H.list.join('|');
    const hs = $('.hs', el); if (hs) hs.scrollLeft = hs.scrollWidth;
  }
  function decorateHead(root) {
    const s = song(); if (!root || !s || !S.sel) return; const sp = $('.kphead > span:not(.barstep):not(.grow)', root); const w = where(s, S.sel); if (!sp || !w) return;
    const t = '<b>Bar ' + w.bar + '</b><small>Line ' + w.line + '</small>'; if (sp.innerHTML !== t) { sp.innerHTML = t; sp.classList.add('v12pos'); sp.title = (w.name ? w.name + ' · ' : '') + 'line ' + w.line + ', bar ' + w.bar + ' of the song'; }
  }
  function kpAll() { ['#dockBody', '#kpWide'].forEach(id => { const r = $(id); if (r) { decorateKp(r); decorateHead(r); } }); }
  function putChord(c) {
    if (!S.sel || !canEdit()) return; const bid = S.sel, slot = S.slot;
    F.mutate(s => { const p = F.locate(s, bid); if (!p) return false; const b = s.sections[p.si].lines[p.li][p.bi]; if (!b.slots || !b.slots.length) b.slots = ['']; while (b.slots.length <= slot) b.slots.push(''); b.slots[slot] = c; });
    F.buzz && F.buzz(6);
    const sb = F.selBar(); const n = sb ? F.slotsOf(sb.bar).length : 1;
    if (slot < n - 1) { F.setSel(bid, slot + 1, true); return; }
    const ids = F.allBids(), i = ids.indexOf(bid); if (i >= 0 && i < ids.length - 1) F.setSel(ids[i + 1], 0, true);
  }
  let holdT = 0, held = false;
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest && e.target.closest('[data-hc]'); if (!b) return; held = false; clearTimeout(holdT);
    holdT = setTimeout(() => { held = true; const c = b.dataset.hc; H.list = H.list.filter(x => x !== c); F.buzz && F.buzz(15); kpAll(); }, 550);
  }, true);
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => document.addEventListener(n, () => clearTimeout(holdT), true));
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-hc],[data-hclr]'); if (!b) return; e.preventDefault(); e.stopPropagation();
    if (b.dataset.hclr) { H.list = []; H.cleared = true; kpAll(); return; }
    if (held) { held = false; return; } putChord(b.dataset.hc);
  }, true);
  document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('[data-hc]')) e.preventDefault(); }, true);

  const mo = new MutationObserver(() => { mo.disconnect(); try { histSync(); kpAll(); } finally { watch(); } });
  function watch() { ['#dockBody', '#right'].forEach(id => { const r = $(id); if (r) mo.observe(r, { childList: true, subtree: true }); }); }
  watch();

  /* ------------------------------------------------------------ section colours, auto-fit, view banner (after each chart paint) */
  function paintSecs(root) {
    $$('#v-chart .sec, #gig .gs', root).forEach(el => {
      if (!set.secCol) { el.classList.remove('secc'); el.style.removeProperty('--secc'); return; }
      const inp = $('.secin', el), name = inp ? inp.value : el.textContent; const col = set.pal[secType(name)] || set.pal.other;
      el.classList.add('secc'); el.style.setProperty('--secc', col);
    });
  }
  function fitAll(root) {
    $$('.bar .slots', root).forEach(el => {
      el.style.fontSize = ''; if (!set.fit) return; let f = 1, guard = 0;
      while (el.scrollWidth > el.clientWidth + 1 && f > 0.56 && guard++ < 8) { f -= 0.08; el.style.fontSize = f.toFixed(2) + 'em'; }
    });
  }
  function viewBanner() {
    const v = $('#v-chart'); if (!v) return; const on = S.cur && S.cur.mode === 'view' && !(S.cur.song && S.cur.song.pdfRef);
    let b = $('.v12view', v); if (!on) { if (b) b.remove(); return; }
    if (!b) { v.insertAdjacentHTML('afterbegin', '<div class="v12view"><i class="fas fa-eye"></i><span><b>Shared chart</b><small>Read only. Transpose, print and Gig mode still work.</small></span><button data-v12="editcopy">Edit a copy</button><button data-v12="leaveview" class="alt">Close</button></div>'); }
  }
  const prevRender = F.onRender;
  F.onRender = function () { if (prevRender) { try { prevRender(); } catch (e) {} } try { histSync(); paintSecs(document); requestAnimationFrame(() => { fitAll($('#v-chart')); if (set.page) paginate(); }); viewBanner(); } catch (e) {} };
  let fitT = 0; addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(() => fitAll(document), 150); });

  /* ------------------------------------------------------------ Gig mode: clock and song timer; fit and section colours on the stage */
  const G = { title: '', t0: 0 };
  setInterval(() => {
    const g = $('#gig'); if (!g || !g.isConnected || !$('#gstage', g)) return; const foot = $('.gfoot', g); if (!foot) return;
    const t = ($('#gtitle', g) || {}).textContent || ''; if (t !== G.title) { G.title = t; G.t0 = Date.now(); }
    let el = $('#gclock', g); if (!el) { el = document.createElement('span'); el.id = 'gclock'; foot.insertBefore(el, foot.firstChild); }
    const d = new Date(), sec = Math.floor((Date.now() - G.t0) / 1000), pad = n => String(n).padStart(2, '0');
    el.innerHTML = '<b>' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + '</b> <span title="Time on this song">⏱ ' + Math.floor(sec / 60) + ':' + pad(sec % 60) + '</span>';
  }, 1000);
  const gmo = new MutationObserver(muts => { for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.id === 'gig' || n.closest && n.closest('#gstage'))) { const st = $('#gstage'); if (st) { paintSecs(document); requestAnimationFrame(() => fitAll(st)); } return; } });
  gmo.observe(document.body, { childList: true, subtree: true });

  /* ------------------------------------------------------------ Page view: the chart as A4 (or Letter) sheets, like the main app; still editable */
  function pageSize() { const letter = (window.CCSSET && window.CCSSET.get().paper) === 'letter'; return letter ? { w: 816, h: 1056 } : { w: 794, h: 1123 }; }
  const PM = 56; /* page margin inside a sheet, top and bottom */
  function unpaginate() { const p = $('#v-chart .paper'); if (!p) return; $$('.pgpush,.pgsep,.pgfoot', p).forEach(n => n.remove()); p.style.minHeight = ''; p.style.zoom = ''; }
  function paginate() {
    const v = $('#v-chart'), p = v && $('.paper', v); if (!p || !set.page) return;
    $$('.pgpush,.pgsep,.pgfoot', p).forEach(n => n.remove()); p.style.minHeight = '';
    const sz = pageSize(); p.style.setProperty('--pgw', sz.w + 'px');
    const avail = Math.max(260, v.clientWidth - 16); const z = Math.min(1, avail / sz.w); p.style.zoom = z < 0.999 ? z.toFixed(4) : '';
    const kids = [...p.children].filter(el => !/^(svg|datalist)$/i.test(el.tagName) && getComputedStyle(el).position !== 'absolute');
    let page = 1;
    const push = (el, h) => { const sp = document.createElement('div'); sp.className = 'pgpush'; sp.style.height = Math.max(0, h) + 'px'; el.before(sp); };
    for (let i = 0; i < kids.length; i++) {
      const el = kids[i]; let top = el.offsetTop; const bottom = top + el.offsetHeight, end = page * sz.h - PM, start = (page - 1) * sz.h + PM;
      if (el.classList.contains('pgbrk') && top > start + 4) { push(el, page * sz.h + PM - top); page++; continue; }
      if (bottom > end && top > start + 4) {
        let at = el; const prev = kids[i - 1]; if (el.classList.contains('row') && prev && prev.classList.contains('sec') && prev.offsetTop > start + 4) at = prev;
        top = at.offsetTop; push(at, page * sz.h + PM - top); page++;
        while (el.offsetTop + el.offsetHeight > page * sz.h - PM && el.offsetHeight < sz.h - 2 * PM) page++;
      }
    }
    const pages = Math.max(1, Math.ceil((p.scrollHeight - 1) / sz.h)); p.style.minHeight = (pages * sz.h) + 'px';
    for (let k = 1; k <= pages; k++) {
      if (k < pages) { const g = document.createElement('div'); g.className = 'pgsep'; g.style.top = (k * sz.h) + 'px'; g.setAttribute('aria-hidden', 'true'); p.appendChild(g); }
      const f = document.createElement('div'); f.className = 'pgfoot'; f.style.top = (k * sz.h - 34) + 'px'; f.textContent = 'Page ' + k + ' of ' + pages; f.setAttribute('aria-hidden', 'true'); p.appendChild(f);
    }
  }
  let pgT = 0; addEventListener('resize', () => { if (!set.page) return; clearTimeout(pgT); pgT = setTimeout(paginate, 120); });
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { if (set.page) paginate(); });
  /* the View sheet gets a Page view switch under Chart style */
  function pvRow() { return '<div data-v12pv="1"><div class="panel-h">Page view</div><div class="chiprow"><button data-v12s="page:0"' + (!set.page ? ' class="on"' : '') + '>Full width</button><button data-v12s="page:1"' + (set.page ? ' class="on"' : '') + '>A4 pages</button></div></div>'; }
  const svmo = new MutationObserver(() => { const el = $('#sheetView'); if (!el || $('[data-v12pv]', el)) return; const cr = $('.chiprow', el); if (cr) cr.insertAdjacentHTML('afterend', pvRow()); });
  svmo.observe(document.body, { childList: true, subtree: true });

  /* ------------------------------------------------------------ templates */
  const TPL = [['blank', 'Blank', 'One empty line', 'file'], ['pop', 'Song form', 'Intro, Verse, Pre-chorus, Chorus, Bridge, Outro', 'music'], ['blues', '12-bar blues', 'I7 · IV7 · V7 in the song key', 'guitar'], ['aaba', '32-bar AABA', 'Standard jazz form, 8 bars each', 'book-open'], ['ii-v', 'ii–V–I practice', 'Four keys of ii–V–I', 'rotate']];
  function tplSong(kind, key, perLine) {
    const s = C.getFreshSong(); const n0 = Math.max(2, Math.min(8, perLine || 4));
    const M = window.CCSM, k = String(key || 'C'), minor = /m$/.test(k), root = k.replace(/m$/, '');
    const steps = (() => { try { const i = M.getNoteIndex(root); return i < 0 ? 0 : i; } catch (e) { return 0; } })();
    const tr = c => { if (!c || !steps) return c; try { return M.transposeChordString(c, steps, /b/.test(root) || root === 'F'); } catch (e) { return c; } };
    const bars = (n, chords) => Array.from({ length: n }, (_, i) => ({ leftBar: '|', rightBar: '', slots: [chords && chords[i] ? tr(chords[i]) : ''] }));
    const lines = (n, chords) => { const L = []; for (let i = 0; i < n; i += n0) L.push(bars(Math.min(n0, n - i), chords ? chords.slice(i, i + n0) : null)); return L; };
    let sid = Date.now(); const sec = (name, n, chords) => ({ id: ++sid, name, lines: lines(n, chords) });
    if (kind === 'pop') s.sections = [sec('Intro', 4), sec('Verse', 8), sec('Pre-chorus', 4), sec('Chorus', 8), sec('Bridge', 4), sec('Outro', 4)];
    else if (kind === 'blues') { s.title = '12-BAR BLUES'; s.sections = [sec('Blues', 12, ['C7', 'C7', 'C7', 'C7', 'F7', 'F7', 'C7', 'C7', 'G7', 'F7', 'C7', 'G7'])]; const L = s.sections[0].lines, last = L[L.length - 1]; last[last.length - 1].rightBar = ':|'; L[0][0].leftBar = '|:'; }
    else if (kind === 'aaba') s.sections = [sec('A', 8), sec('A', 8), sec('B', 8), sec('A', 8)];
    else if (kind === 'ii-v') { s.title = 'II–V–I IN FOUR KEYS'; s.sections = [sec('C', 4, ['Dm7', 'G7', 'Cmaj7', 'Cmaj7']), sec('F', 4, ['Gm7', 'C7', 'Fmaj7', 'Fmaj7']), sec('Bb', 4, ['Cm7', 'F7', 'Bbmaj7', 'Bbmaj7']), sec('Eb', 4, ['Fm7', 'Bb7', 'Ebmaj7', 'Ebmaj7'])]; }
    else s.sections = [sec('Intro', n0)];
    if (kind === 'ii-v' || minor) { /* ii–V–I keys are fixed; blues in a minor key keeps the major-key shapes moved to the root */ }
    s.key = kind === 'ii-v' ? 'C' : k; s.barsPerLine = n0; s.sections[0].lines[0][0].timeSignature = s.timeSignature || '4/4';
    return C.ensureIds(s);
  }
  let pick = 'blank';
  const tplRow = () => '<label>Start from</label><div class="tplgrid" id="v12tpl">' + TPL.map(t => '<button type="button" data-tpl="' + t[0] + '"' + (t[0] === pick ? ' class="on"' : '') + '><i class="fas fa-' + t[3] + '"></i><b>' + t[1] + '</b><small>' + t[2] + '</small></button>').join('') + '</div>';
  if (F.newSong) {
    const orig = F.newSong;
    F.newSong = function () { pick = 'blank'; const r = orig.apply(this, arguments); const el = $('#sheetNew .form'); if (el && !$('#v12tpl', el)) { const lab = $('label', el); lab.insertAdjacentHTML('beforebegin', tplRow()); } return r; };
  }
  document.addEventListener('click', async e => {
    const t = e.target.closest && e.target.closest('[data-tpl]'); if (t) { e.preventDefault(); e.stopPropagation(); pick = t.dataset.tpl; $$('[data-tpl]').forEach(b => b.classList.toggle('on', b.dataset.tpl === pick)); if (t.closest('#sheetTpl')) useTplDraft(pick); return; }
    const go = e.target.closest && e.target.closest('#sheetNew [data-ns="go"]'); if (go && pick !== 'blank') {
      e.preventDefault(); e.stopImmediatePropagation();
      const key = (($('#nsKey .on') || {}).dataset || {}).v || 'C', per = +((($('#sheetNew [data-ns="bars"].on') || {}).dataset || {}).v) || 4;
      const s = tplSong(pick, key, per); const ti = (($('#nsTitle') || {}).value || '').trim(), ar = (($('#nsArtist') || {}).value || '').trim();
      if (ti) s.title = ti.toUpperCase(); else if (!s.title || /^UNTITLED/i.test(s.title)) s.title = 'UNTITLED SONG'; s.artist = ar;
      try { const id = await F.createSong(s); F.closeSheets(); F.openCloud(id); toast('Song created from “' + (TPL.find(x => x[0] === pick) || [])[1] + '”.'); } catch (x) { toast(C.friendlyError ? C.friendlyError(x) : 'Could not create the song'); }
    }
  }, true);
  /* guests: Draft sheet gets "New from template" */
  if (F.draftSheet) {
    const od = F.draftSheet;
    F.draftSheet = function () { const r = od.apply(this, arguments); const a = $('#sheetDraft .actions'); if (a && !$('[data-v12="tplsheet"]', a)) a.insertAdjacentHTML('afterbegin', '<button data-v12="tplsheet"><i class="fas fa-shapes"></i><span>New from template</span></button>'); return r; };
  }
  function tplSheet() {
    const el = F.mkSheet('sheetTpl'); el.innerHTML = '<div class="grab"></div><h2>New from template</h2><div class="form">' + tplRow().replace('<label>Start from</label>', '') + '<div class="legend">This replaces the draft on this device. Save the draft first if you want to keep it.</div></div>';
    F.openSheet('#sheetTpl');
  }
  function useTplDraft(kind) {
    const go = () => { const s = tplSong(kind, (song() && song().key) || 'C', 4); H.key = null; F.openDraft(); F.resetDraft(); F.mutate(x => { Object.assign(x, s); }, { noHist: true }); F.closeSheets(); F.showView('chart'); toast('New chart from “' + (TPL.find(x => x[0] === kind) || [])[1] + '”.'); };
    const has = songChords(F.loadDraft ? F.loadDraft() : null).length > 0;
    if (has && F.confirmSheet) F.confirmSheet('Replace the draft on this device?', 'Replace', go); else go();
  }

  /* ------------------------------------------------------------ start card: an empty draft offers templates, paste, open and recent songs */
  F.startCard = function (s) {
    if (S.startOff || (S.ink && S.ink.on) || !s || ((s.title || '').trim() && !/^untitled/i.test(s.title.trim())) || songChords(s).length) return '';
    let rec = []; try { const ids = JSON.parse(lsGet('ccs_recent') || '[]'); rec = (ids || []).map(id => (S.songs || []).find(x => x.id === id)).filter(Boolean).slice(0, 4); } catch (e) {}
    return '<div class="startcard" data-startcard><div class="sc-h"><b>Start a chart</b><button class="mini-btn" data-start="hide" aria-label="Hide">Hide</button></div>' +
      '<div class="tplgrid">' + TPL.filter(t => t[0] !== 'blank').map(t => '<button type="button" data-start="' + t[0] + '"><i class="fas fa-' + t[3] + '"></i><b>' + t[1] + '</b><small>' + t[2] + '</small></button>').join('') + '</div>' +
      '<div class="chiprow"><button data-pastesong="1"><i class="fas fa-paste"></i> Paste chords</button><button data-start="lib"><i class="fas fa-folder-open"></i> Open a song</button>' + (S.user ? '<button data-io="imp"><i class="fas fa-file-import"></i> Import</button>' : '<button data-start="signin"><i class="fas fa-user"></i> Sign in</button>') + '</div>' +
      (rec.length ? '<div class="legend" style="margin:8px 0 4px">Recent</div><div class="chiprow">' + rec.map(x => '<button data-start-open="' + esc(x.id) + '">' + esc(x.title || 'Untitled') + '</button>').join('') + '</div>' : '') +
      '<div class="legend" style="margin-top:6px">Or just tap a bar below and start typing.</div></div>';
  };
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-start],[data-start-open]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (b.dataset.startOpen) { F.openCloud(b.dataset.startOpen); return; }
    const k = b.dataset.start;
    if (k === 'hide') { S.startOff = true; F.render(); return; }
    if (k === 'lib') { F.showView('lib'); return; }
    if (k === 'signin') { F.showView('you'); return; }
    useTplDraft(k);
  }, true);

  /* ------------------------------------------------------------ view links (no sign-in) */
  const b64u = u8 => { let b = ''; for (let i = 0; i < u8.length; i += 0x8000) b += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64u = s => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  async function encodeView(sg) {
    const s = JSON.parse(JSON.stringify(C.ccsStrip ? C.ccsStrip(sg) : sg)); ['cloudId', 'updatedAt', 'strokes', 'audio', 'pdfRef', 'midiPC', 'ink', 'layers'].forEach(k => delete s[k]);
    (s.sections || []).forEach(sec => (sec.lines || []).forEach(l => (l || []).forEach(b => { delete b.bid; })));
    const bytes = new TextEncoder().encode(JSON.stringify(s));
    if (window.CompressionStream) { try { const z = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); return 'z' + b64u(z); } catch (e) {} }
    return 'j' + b64u(bytes);
  }
  async function decodeView(str) {
    let bytes = unb64u(str.slice(1)); if (str[0] === 'z') bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    const sg = C.sanitizeSong(JSON.parse(new TextDecoder().decode(bytes)), C.getFreshSong); if (!sg) throw new Error('bad'); return C.ensureIds(sg);
  }
  const viewURL = async sg => location.href.split('#')[0].split('?')[0].replace(/index\.html$/, '') + '#view=' + await encodeView(sg);
  async function copyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { return false; } }
  async function shareView() {
    const sg = song(); if (!sg) { toast('Open a song first.'); return; }
    if (sg.pdfRef) { toast('View links work for charts, not PDF scores.'); return; }
    const url = await viewURL(sg);
    if (navigator.share) { try { await navigator.share({ title: sg.title || 'Chord chart', url }); F.closeSheets(); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    if (await copyText(url)) { toast('View link copied. Anyone can open it, no account needed.'); F.closeSheets(); }
    else { const el = F.mkSheet('sheetVL'); el.innerHTML = '<div class="grab"></div><h2>View link</h2><div class="form"><textarea class="fld" rows="4" readonly>' + esc(url) + '</textarea><div class="legend">Select the link and copy it.</div></div>'; F.openSheet('#sheetVL'); }
  }
  if (F.quickShare) {
    const oq = F.quickShare;
    F.quickShare = function () { const r = oq.apply(this, arguments); const a = $('#sheetQS .actions'); if (a && !$('[data-v12="viewlink"]', a)) a.insertAdjacentHTML('afterbegin', '<button data-v12="viewlink"><i class="fas fa-eye"></i><span>View link<small style="display:block;font-weight:600;opacity:.7">no sign-in</small></span></button>'); const lg = $('#sheetQS .legend'); if (lg && !lg.dataset.v12) { lg.dataset.v12 = '1'; lg.insertAdjacentHTML('beforeend', ' A view link carries the chart inside the link: anyone can open it without an account. It is a snapshot; send a new link after changes.'); } return r; };
  }
  async function openView(str) {
    let sg; try { sg = await decodeView(str); } catch (e) { toast('This view link is damaged or incomplete.'); return; }
    if (!S.user) { S.guest = true; S.authForce = false; lsSet('ccs_guest', '1'); }
    const a = $('#auth'); if (a && !S.user) a.classList.remove('on');
    S.cur = { mode: 'view', id: null, song: sg, base: null, rev: 0, dirty: false, role: 'viewer', meta: null, status: 'view', timer: null, flushing: false, lastApplied: null, lastVersionAt: 0, unsub: null };
    S.sel = null; S.slot = 0; S.hist = []; S.fut = []; F.showView('chart'); F.render();
  }
  async function editCopy() {
    const sg = song(); if (!sg) return; const copy = JSON.parse(JSON.stringify(sg));
    if (S.user) { try { const id = await F.createSong(copy); history.replaceState(null, '', location.pathname); F.openCloud(id); toast('Saved a copy to your library.'); } catch (e) { toast('Could not save a copy.'); } return; }
    const go = () => { history.replaceState(null, '', location.pathname); H.key = null; F.openDraft(); F.resetDraft(); F.mutate(x => { Object.assign(x, C.ensureIds(copy)); }, { noHist: true }); F.showView('chart'); toast('Copied to the draft on this device. Sign in to keep it in your library.'); };
    const has = songChords(F.loadDraft ? F.loadDraft() : null).length > 0;
    if (has && F.confirmSheet) F.confirmSheet('Replace the draft on this device with this chart?', 'Replace', go); else go();
  }
  function leaveView() { history.replaceState(null, '', location.pathname); F.openDraft(); if (S.user) F.showView('lib'); }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-v12]'); if (!b) return; const k = b.dataset.v12;
    if (['viewlink', 'editcopy', 'leaveview', 'tplsheet'].indexOf(k) < 0) return; e.preventDefault(); e.stopPropagation();
    if (k === 'viewlink') shareView(); else if (k === 'editcopy') editCopy(); else if (k === 'leaveview') leaveView(); else if (k === 'tplsheet') { F.closeSheets(); setTimeout(tplSheet, 80); }
  }, true);
  const hv = () => { const m = /[#&]view=([A-Za-z0-9_-]+)/.exec(location.hash); if (m) openView(m[1]); };
  addEventListener('hashchange', hv); setTimeout(hv, 0);

  /* ------------------------------------------------------------ Settings: Chord text, Sections & bar numbers */
  function chipRow(k, opts, cur) { return '<div class="chiprow">' + opts.map(o => '<button data-v12s="' + k + ':' + o[0] + '"' + (String(cur) === String(o[0]) ? ' class="on"' : '') + '>' + esc(o[1]) + '</button>').join('') + '</div>'; }
  function numRow(k, label, v) { return '<div class="kv"><span>' + label + '</span><span class="v12num"><button data-v12n="' + k + ':-">−</button><b>' + Math.round(v * 100) + '%</b><button data-v12n="' + k + ':+">+</button></span></div>'; }
  function posRow(k, label, v) { return '<div class="kv"><span>' + label + '</span>' + chipRow('pos-' + k, [['low', 'Low'], ['line', 'On line'], ['raised', 'Raised']], v) + '</div>'; }
  function previewHTML() { return '<div class="v12prev bar">' + ['Cm7', 'F♯m7♭5', 'B♭maj9', 'G7sus4/D', 'E♭dim7'].map(c => '<span class="slot">' + F.fmtChord(c.replace(/♯/g, '#').replace(/♭/g, 'b')) + '</span>').join('') + '</div>'; }
  function cardsHTML() {
    const v = ctVals() || CT_PRESETS.classic, cu = set.ct === 'custom';
    let h = '<div class="card v12card"><h3>Chord text</h3><div class="legend">How the parts of a chord are sized on the chart and in Gig mode (not used by the Real Book style, which has its own look; PDF and picture exports keep their own layout).</div>' +
      chipRow('ct', CT_NAMES, set.ct) + previewHTML();
    if (cu) h += numRow('acc', '♯ / ♭', v.acc) + posRow('accPos', '♯ / ♭ sits', v.accPos) + numRow('q', 'Letters (m, sus, add, dim)', v.q) + posRow('qPos', 'Letters sit', v.qPos) + numRow('n', 'Numbers (7, 9, 13)', v.n) + posRow('nPos', 'Numbers sit', v.nPos) + numRow('bass', 'Bass note (/E)', v.bass);
    else if (set.ct !== 'app') h += '<div class="legend">Pick “My own” to change each part.</div>';
    h += '<div class="kv"><span>Chord font</span>' + chipRow('font', FONTS, set.font) + '</div>';
    h += '<div class="kv"><span>Shrink long chords to fit the bar</span><button class="chip" data-v12s="fit:' + (set.fit ? '0' : '1') + '">' + (set.fit ? 'On' : 'Off') + '</button></div>';
    h += '<div class="kv"><span>Chord history in the keypad</span><button class="chip" data-v12s="hist:' + (set.hist ? '0' : '1') + '">' + (set.hist ? 'On' : 'Off') + '</button></div></div>';
    h += '<div class="card v12card"><h3>Sections & bar numbers</h3><div class="kv"><span>Colour sections by type</span><button class="chip" data-v12s="secCol:' + (set.secCol ? '0' : '1') + '">' + (set.secCol ? 'On' : 'Off') + '</button></div>';
    if (set.secCol) h += SEC_TYPES.concat([['other', 'Other']]).map(t => '<div class="kv"><span style="color:' + set.pal[t[0]] + ';font-weight:800">' + t[1] + '</span><span class="swr">' + SWATCH.map(c => '<button class="sw' + (set.pal[t[0]] === c ? ' on' : '') + '" style="background:' + c + '" data-v12s="pal-' + t[0] + ':' + c + '" aria-label="' + t[1] + ' colour"></button>').join('') + '</span></div>').join('');
    h += '<div class="kv"><span>Page view (A4 sheets, like the main app)</span><button class="chip" data-v12s="page:' + (set.page ? '0' : '1') + '">' + (set.page ? 'On' : 'Off') + '</button></div>';
    h += '<div class="kv"><span>Bar numbers</span>' + chipRow('bnMode', [['all', 'Every bar'], ['line', 'Start of line']], set.bnMode) + '</div><div class="legend">Bar numbers count through the whole song. Turn them off with “Bar numbers” in Chart style.</div></div>';
    return h;
  }
  if (F.groupSettings) {
    const og = F.groupSettings;
    F.groupSettings = function (h) {
      const out = og.call(this, h); const box = document.createElement('div'); box.innerHTML = out;
      const look = box.querySelector('details[data-g="look"]'); if (look) look.insertAdjacentHTML('beforeend', cardsHTML()); else box.insertAdjacentHTML('beforeend', cardsHTML());
      return box.innerHTML;
    };
  }
  const repaintYou = () => { if (F.repaintYou) { const v = $('#v-you'), y = v ? v.scrollTop : 0; F.repaintYou(); if (v) v.scrollTop = y; } };
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-v12s],[data-v12n]'); if (!b) return; e.preventDefault(); e.stopPropagation();
    if (b.dataset.v12n) {
      const [k, d] = b.dataset.v12n.split(':'); if (set.ct !== 'custom') { set.ctx = Object.assign({}, ctVals() || CT_PRESETS.classic); set.ct = 'custom'; }
      set.ctx[k] = Math.max(.3, Math.min(1.4, Math.round(((+set.ctx[k] || .6) + (d === '+' ? .05 : -.05)) * 100) / 100)); save(); repaintYou(); F.render(); return;
    }
    const i = b.dataset.v12s.indexOf(':'), k = b.dataset.v12s.slice(0, i), v = b.dataset.v12s.slice(i + 1);
    if (k === 'ct') { if (v === 'custom' && set.ct !== 'custom') set.ctx = Object.assign({}, ctVals() || CT_PRESETS.classic); set.ct = v; }
    else if (k.indexOf('pos-') === 0) { if (set.ct !== 'custom') { set.ctx = Object.assign({}, ctVals() || CT_PRESETS.classic); set.ct = 'custom'; } set.ctx[k.slice(4)] = v; }
    else if (k.indexOf('pal-') === 0) set.pal[k.slice(4)] = v;
    else if (k === 'fit' || k === 'hist' || k === 'secCol' || k === 'page') set[k] = v === '1';
    else set[k] = v;
    save(); repaintYou(); F.render();
    if (k === 'page') { const pv = $('[data-v12pv]'); if (pv) pv.outerHTML = pvRow(); }
  }, true);

  apply(); try { F.render(); } catch (e) {}
  F.v12 = { tplSong, encodeView, decodeView, settings: () => set, hist: () => H.list.slice() };
})();

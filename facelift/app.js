/* Chord Chart Studio · Facelift  (stages S1 + S2: sign-in, cloud library, real chart view and editing)
   Reads and writes the same Firebase songs as Classic; see ccs-core.js for the shared data code. */
(function () {
  'use strict';
  const C = window.CCS;
  const VERSION = '12.0.0-alpha.6';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const buzz = n => { try { navigator.vibrate && navigator.vibrate(n || 8); } catch (e) {} };
  const tsMs = t => !t ? 0 : (typeof t === 'number' ? t : (t.toMillis ? t.toMillis() : (t.seconds ? t.seconds * 1000 : 0)));
  const ago = t => { const ms = tsMs(t); if (!ms) return ''; const s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 45) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; if (s < 86400) return Math.round(s / 3600) + ' h ago';
    if (s < 7 * 86400) return Math.round(s / 86400) + ' d ago'; return new Date(ms).toLocaleDateString(); };
  const DRAFT_KEY = 'chordChartV8';
  const fb = () => C.fbx();

  const S = {
    auth: 'loading', user: null, guest: false, authMode: 'signin', authErr: '', authInfo: '', authBusy: false,
    songs: [], invites: [], libErr: '', libLoading: false, query: '', filter: 'all',
    view: 'chart', sel: null, slot: 0, clip: null, hist: [], fut: [], flat: false, kp: { root: '', q: '', bass: '' },
    cur: null, dark: false, sort: (function () { try { return localStorage.getItem('ccs_sort') || 'recent'; } catch (e) { return 'recent'; } })(), dock: false, typing: false, bassMode: false, typeMode: false, autoKeys: true,
    ink: { on: false, seen: false, color: '#111827', size: 4, erase: false }, midi: { on: false, name: '', status: 'off' }
  };
  let libUnsubs = [], authUnsub = null;

  /* ------------------------------------------------------------ toast + sheets */
  function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 1900); }
  function openSheet(id) { $('#scrim').classList.add('on'); $(id).classList.add('on'); }
  function closeSheets() { $('#scrim').classList.remove('on'); $$('.sheet').forEach(s => s.classList.remove('on')); }

  /* ------------------------------------------------------------ current song */
  function newCur(mode, id) { return { mode, id: id || null, song: null, base: null, rev: 0, dirty: false, role: mode === 'draft' ? 'owner' : 'loading', meta: null, status: mode === 'draft' ? 'draft' : 'loading', timer: null, flushing: false, lastApplied: null, lastVersionAt: 0, unsub: null }; }
  function stopCur() { const c = S.cur; if (!c) return; clearTimeout(c.timer); if (c.unsub) { try { c.unsub(); } catch (e) {} } if (c.mode === 'draft') saveDraftNow(); S.cur = null; }
  function loadDraft() {
    let song = null;
    try { const raw = localStorage.getItem(DRAFT_KEY); if (raw) song = C.sanitizeSong(JSON.parse(raw), C.getFreshSong); } catch (e) {}
    if (!song) song = C.getFreshSong();
    return C.ensureIds(song);
  }
  function openDraft() {
    stopCur(); const c = newCur('draft'); c.song = loadDraft(); S.cur = c; S.sel = null; S.slot = 0; S.hist = []; S.fut = []; render(); showView('chart');
  }
  function saveDraftNow() { const c = S.cur; if (!c || c.mode !== 'draft' || !c.song) return; try { localStorage.setItem(DRAFT_KEY, JSON.stringify(C.ccsStrip(c.song))); } catch (e) {} }
  function openCloud(id) {
    const f = fb(); if (!f) return;
    stopCur(); const c = newCur('cloud', id); S.cur = c; S.sel = null; S.slot = 0; S.hist = []; S.fut = []; render(); showView('chart');
    c.unsub = f.onSnapshot(f.doc(f.db, C.SONGS, id), snap => {
      if (S.cur !== c) return;
      if (!snap.exists()) { lost('deleted'); return; }
      const d = snap.data(); const { content, ...m } = d; c.meta = { id: snap.id, ...m };
      c.role = (S.user && m.members && m.members[S.user.uid] && m.members[S.user.uid].role) || 'viewer';
      if (snap.metadata && snap.metadata.hasPendingWrites && c.base) return;
      let remote = null; try { remote = C.sanitizeSong(JSON.parse(content), null); } catch (e) {}
      if (!remote) { c.status = 'error'; render(); return; }
      if (c.base && d.rev === c.rev) { c.status = c.dirty ? 'saving' : 'saved'; paintStatus(); return; }
      const first = !c.base;
      const merged = (!first && c.dirty) ? C.mergeSong(c.base, C.ensureIds(c.song), remote) : remote;
      c.base = remote; c.rev = d.rev || 0;
      if (first || !C.ccsEq(C.ccsStrip(merged), C.ccsStrip(c.song))) { c.lastApplied = merged; c.song = merged; if (!first && d.updatedByName && d.updatedBy !== (S.user && S.user.uid)) toast('Updated by ' + d.updatedByName); render(); }
      c.status = c.dirty ? 'saving' : 'saved'; paintStatus();
      if (c.dirty && !C.ccsEq(C.ccsStrip(merged), C.ccsStrip(remote))) { clearTimeout(c.timer); c.timer = setTimeout(flush, 300); }
    }, e => { if (/permission/.test(String(e && e.code))) lost('denied'); else { c.status = 'offline'; paintStatus(); } });
  }
  function lost(why) { toast(why === 'deleted' ? 'That song was deleted.' : 'You no longer have access to that song.'); openDraft(); showView('lib'); }
  const canEdit = () => { const c = S.cur; return !!c && (c.mode === 'draft' || c.role === 'owner' || c.role === 'editor'); };

  async function flush() {
    const c = S.cur, f = fb(); if (!c || c.mode !== 'cloud' || !f || !S.user || c.flushing || !c.dirty) return;
    if (c.role === 'loading') { c.timer = setTimeout(flush, 500); return; }
    if (!canEdit()) { c.dirty = false; return; }
    if (navigator.onLine === false) { c.status = 'offline'; paintStatus(); return; }
    c.flushing = true; clearTimeout(c.timer); c.status = 'saving'; paintStatus();
    const sent = c.song, uid = S.user.uid, uname = C.userLabel(S.user);
    try {
      const ref = f.doc(f.db, C.SONGS, c.id);
      const out = await f.runTransaction(f.db, async tx => {
        const snap = await tx.get(ref);
        if (!snap.exists()) { const e = new Error('deleted'); e.code = 'not-found'; throw e; }
        const d = snap.data(); let remote = null; try { remote = C.sanitizeSong(JSON.parse(d.content), null); } catch (e) {}
        const local = C.ensureIds(sent); let merged = local;
        if (remote && !(d.rev === c.rev && C.ccsEq(remote, c.base))) merged = C.mergeSong(c.base, local, remote);
        const clean = C.ccsStrip(merged);
        tx.update(ref, { content: JSON.stringify(clean), title: clean.title || '', artist: clean.artist || '', key: clean.key || '', rev: (d.rev || 0) + 1, updatedAt: f.serverTimestamp(), updatedBy: uid, updatedByName: uname });
        return { merged: clean, rev: (d.rev || 0) + 1 };
      });
      if (S.cur !== c) return;
      c.base = out.merged; c.rev = out.rev;
      if (c.song === sent) {
        c.dirty = false;
        if (!C.ccsEq(C.ccsStrip(out.merged), C.ccsStrip(sent))) { c.lastApplied = out.merged; c.song = out.merged; render(); }
        c.status = 'saved';
      } else { c.dirty = true; c.timer = setTimeout(flush, 500); }
      if (Date.now() - c.lastVersionAt > 10 * 60 * 1000) {
        c.lastVersionAt = Date.now();
        try { await f.setDoc(f.doc(f.db, C.SONGS, c.id, 'versions', C.ccsRid()), { content: JSON.stringify(out.merged), ts: Date.now(), byUid: uid, byName: uname, title: out.merged.title || '' }); } catch (e) {}
      }
    } catch (e) {
      if (e && e.code === 'not-found') lost('deleted');
      else if (e && /permission/.test(String(e.code || e.message))) { c.status = 'error'; toast('You do not have permission to edit this song.'); }
      else { c.status = navigator.onLine === false ? 'offline' : 'error'; c.timer = setTimeout(flush, 5000); }
    } finally { c.flushing = false; paintStatus(); }
  }
  function edited() {
    const c = S.cur; if (!c) return;
    if (c.mode === 'draft') { clearTimeout(c.timer); c.timer = setTimeout(saveDraftNow, 400); c.status = 'draft'; }
    else { c.dirty = true; c.status = 'saving'; clearTimeout(c.timer); c.timer = setTimeout(flush, 700); }
  }

  /* ------------------------------------------------------------ editing helpers */
  const clone = o => JSON.parse(JSON.stringify(o));
  function locate(song, bid) {
    for (let si = 0; si < song.sections.length; si++) { const sec = song.sections[si];
      for (let li = 0; li < sec.lines.length; li++) { const bi = sec.lines[li].findIndex(b => b.bid === bid); if (bi >= 0) return { si, li, bi }; } }
    return null;
  }
  const emptyBar = () => ({ leftBar: '|', rightBar: '', slots: [''] });
  function mutate(fn, opts) {
    const c = S.cur; if (!c || !c.song) return false;
    if (!canEdit()) { toast(c.role === 'loading' ? 'Still loading…' : 'View only: you can’t edit this song.'); return false; }
    const before = JSON.stringify(c.song);
    const next = clone(c.song); const r = fn(next); if (r === false) return false;
    const fixed = C.ensureIds(next);
    if (JSON.stringify(fixed) === before) return false;
    if (!(opts && opts.noHist)) { S.hist.push(before); if (S.hist.length > 80) S.hist.shift(); S.fut = []; }
    c.song = fixed; edited(); render(); return true;
  }
  function undo() { const c = S.cur; if (!c || !S.hist.length || !canEdit()) return; S.fut.push(JSON.stringify(c.song)); c.song = JSON.parse(S.hist.pop()); edited(); render(); }
  function redo() { const c = S.cur; if (!c || !S.fut.length || !canEdit()) return; S.hist.push(JSON.stringify(c.song)); c.song = JSON.parse(S.fut.pop()); edited(); render(); }
  const selBar = () => { const c = S.cur; if (!c || !c.song || !S.sel) return null; const p = locate(c.song, S.sel); return p ? { ...p, bar: c.song.sections[p.si].lines[p.li][p.bi] } : null; };
  const allBids = () => { const out = []; if (S.cur && S.cur.song) S.cur.song.sections.forEach(s => s.lines.forEach(l => l.forEach(b => out.push(b.bid)))); return out; };

  function setSlotText(bid, slot, text, noHist) {
    mutate(s => { const p = locate(s, bid); if (!p) return false; const b = s.sections[p.si].lines[p.li][p.bi]; while (b.slots.length <= slot) b.slots.push(''); b.slots[slot] = text; }, { noHist: !!noHist });
  }
  function barOp(op) {
    const bid = S.sel; if (!bid) { toast('Tap a bar first.'); return; }
    const c = S.cur; const pos = locate(c.song, bid); if (!pos) return;
    if (op === 'copy' || op === 'cut') { const b = c.song.sections[pos.si].lines[pos.li][pos.bi]; S.clip = clone(b); delete S.clip.bid; if (op === 'copy') { toast('Bar copied'); paintTools(); return; } }
    if (op === 'paste-before' || op === 'paste-after') { if (!S.clip) { toast('Nothing copied yet.'); return; } }
    const ok = mutate(s => {
      const p = locate(s, bid); const line = s.sections[p.si].lines[p.li];
      if (op === 'cut' || op === 'delete') {
        if (allBidsOf(s).length <= 1) { line[p.bi] = emptyBar(); return; }
        line.splice(p.bi, 1);
        if (!line.length) { s.sections[p.si].lines.splice(p.li, 1); if (!s.sections[p.si].lines.length) s.sections.splice(p.si, 1); }
      } else if (op === 'paste-before') line.splice(p.bi, 0, clone(S.clip));
      else if (op === 'paste-after') line.splice(p.bi + 1, 0, clone(S.clip));
      else if (op === 'insert-before') line.splice(p.bi, 0, emptyBar());
      else if (op === 'insert-after') line.splice(p.bi + 1, 0, emptyBar());
      else if (op === 'left') { if (p.bi === 0) return false; const t = line[p.bi - 1]; line[p.bi - 1] = line[p.bi]; line[p.bi] = t; }
      else if (op === 'right') { if (p.bi >= line.length - 1) return false; const t = line[p.bi + 1]; line[p.bi + 1] = line[p.bi]; line[p.bi] = t; }
    });
    if (op === 'cut' && ok) { toast('Bar cut'); }
    if (op === 'cut' || op === 'delete') { const ids = allBids(); if (!ids.includes(S.sel)) { S.sel = null; paintTools(); } }
    if ((op === 'left' || op === 'right') && !ok) toast(op === 'left' ? 'Already first in the line.' : 'Already last in the line.');
  }
  const allBidsOf = s => { const o = []; s.sections.forEach(x => x.lines.forEach(l => l.forEach(b => o.push(b.bid)))); return o; };
  function addLine(si) { mutate(s => { const sec = s.sections[si]; const n = Math.max(1, Math.min(8, s.barsPerLine || (sec.lines[sec.lines.length - 1] || []).length || 4)); sec.lines.push(Array.from({ length: n }, emptyBar)); }); }
  function addSection() { mutate(s => { const n = Math.max(1, Math.min(8, s.barsPerLine || 4)); s.sections.push({ id: Date.now(), name: 'Section ' + (s.sections.length + 1), lines: [Array.from({ length: n }, emptyBar)] }); }); }

  /* ------------------------------------------------------------ chord helpers */
  function fmtChord(ch) {
    if (!ch) return '';
    const m = /^([A-G])([#b♯♭]?)(.*)$/.exec(ch);
    if (!m) return esc(ch);
    const acc = m[2] === '#' ? '♯' : m[2] === 'b' ? '♭' : m[2];
    let rest = m[3] || '', slash = '';
    const si = rest.indexOf('/'); if (si >= 0) { slash = rest.slice(si); rest = rest.slice(0, si); }
    const sl = slash ? '<small>/</small>' + fmtChord(slash.slice(1)) : '';
    return esc(m[1] + acc) + (rest ? '<small>' + esc(rest) + '</small>' : '') + sl;
  }
  function parseChord(ch) { const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(ch || ''); return m ? { root: m[1], q: m[2] || '', bass: m[3] || '' } : { root: '', q: '', bass: '' }; }
  const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const QUALS = ['', 'm', '7', 'maj7', 'm7', '6', '9', 'sus4', 'sus2', 'dim', 'aug', 'm7b5', 'add9', '5'];
  const pretty = n => n.replace('#', '♯').replace(/^([A-G])b$/, '$1♭');

  /* ------------------------------------------------------------ rendering: chart */
  function barHTML(b) {
    const sel = b.bid === S.sel;
    const l = b.leftBar == null ? '|' : b.leftBar, r = b.rightBar || '';
    const cls = ['bar', 'lb' + (l === '||' ? 'd' : l === '|:' ? 'r' : l === '' ? 'n' : 's'), 'rb' + (r === '||' ? 'd' : r === ':|' ? 'r' : r === '|' ? 's' : 'n')]; if (sel) cls.push('sel');
    const slots = (b.slots && b.slots.length ? b.slots : ['']).map((x, i) => '<span class="slot' + (x ? '' : ' empty') + (sel && i === S.slot ? ' on' : '') + '" data-slot="' + i + '">' + (x ? fmtChord(x) : '·') + '</span>').join('');
    const ts = b.timeSignature ? (() => { const m = String(b.timeSignature).split('/'); return '<span class="ts"><b>' + esc(m[0] || '') + '</b><b>' + esc(m[1] || '') + '</b></span>'; })() : '';
    return '<div class="' + cls.join(' ') + '" data-bid="' + esc(b.bid) + '" tabindex="0">' + ts + (b.topText ? '<span class="tt">' + esc(b.topText) + '</span>' : '') + (r === ':|' && b.repeatCount ? '<span class="rc">' + esc(b.repeatCount) + '</span>' : '') + '<div class="slots">' + slots + '</div></div>';
  }
  function chartHTML() {
    const c = S.cur; if (!c || !c.song) return '<div class="empty-note">' + (c && c.status === 'loading' ? 'Opening song…<br><small>If this takes more than a few seconds, check your connection.</small>' : 'No song open.') + '</div>';
    const s = c.song, ed = canEdit(); let n = 0; let h = '';
    if (c.mode === 'cloud' && !ed && c.role !== 'loading') h += '<div class="ro">View only: you can read this song but not edit it.</div>';
    h += '<div class="paper' + (S.ink.on ? ' inking' : '') + '"><svg class="ink" preserveAspectRatio="none" aria-hidden="true"></svg>';
    h += ed ? '<input class="h1in" data-fld="title" value="' + esc(s.title) + '" placeholder="Song title" aria-label="Song title" autocomplete="off" autocapitalize="characters">' : '<h1>' + esc(s.title || 'Untitled') + '</h1>';
    h += ed ? '<input class="artin" data-fld="artist" value="' + esc(s.artist) + '" placeholder="Artist" aria-label="Artist" autocomplete="off">' : '<div class="meta">' + esc((s.artist || '').toUpperCase()) + '</div>';
    h += '<' + (ed ? 'button data-act="info"' : 'div') + ' class="meta metabtn">' + (s.key ? 'KEY ' + esc(s.key) : 'KEY –') + ' · ♩ ' + esc(s.tempo || '–') + ' · ' + esc(s.timeSignature || '4/4') + (Number(s.capo) ? ' · CAPO ' + esc(s.capo) : '') + '</' + (ed ? 'button' : 'div') + '>';
    s.sections.forEach((sec, si) => {
      h += '<div class="sec">' + (ed ? '<input class="secin" data-secname="' + si + '" value="' + esc(sec.name) + '" aria-label="Section name" autocomplete="off"><button class="secmenu" data-sec="' + si + '" aria-label="Section options">⋯</button>' : '<b>' + esc(sec.name) + '</b>') + '</div>';
      sec.lines.forEach((line, li) => {
        h += '<div class="row" style="grid-template-columns:repeat(' + Math.max(1, line.length) + ',minmax(0,1fr))">' + line.map(b => { n++; return barHTML(b).replace(/<\/div>$/, '<span class="n">' + n + '</span></div>'); }).join('') + '</div>';
        if (ed && S.sel && line.some(b => b.bid === S.sel)) h += lineBarHTML(si, li, line.length);
      });
      if (ed) h += '<button class="addline" data-addline="' + si + '">+ ADD LINE</button>';
    });
    if (ed) h += '<button class="addsec" data-addsec="1">+ Add section</button>';
    return h + '</div>';
  }
  function lineBarHTML(si, li, n) {
    return '<div class="linebar" data-si="' + si + '" data-li="' + li + '"><span>Line</span><button data-lb="-" data-si="' + si + '" data-li="' + li + '" aria-label="Remove a bar from this line">−</button><b>' + n + ' bar' + (n === 1 ? '' : 's') + '</b><button data-lb="+" data-si="' + si + '" data-li="' + li + '" aria-label="Add a bar to this line">+</button><button data-lb="menu" data-si="' + si + '" data-li="' + li + '" class="wide">Line options</button></div>';
  }
  function setLineCount(si, li, delta) {
    const sel = S.sel;
    mutate(s => { const line = s.sections[si] && s.sections[si].lines[li]; if (!line) return false; if (delta > 0) { if (line.length >= 16) return false; for (let i = 0; i < delta; i++) line.push(emptyBar()); } else { if (line.length <= 1) return false; for (let i = 0; i < -delta && line.length > 1; i++) line.pop(); } });
    const c = S.cur; if (!c || !c.song) return;
    if (sel && !allBids().includes(sel)) { const ln = c.song.sections[si].lines[li]; S.sel = ln[ln.length - 1].bid; S.slot = 0; render(); }
  }
  function render() {
    const v = $('#v-chart'), top = v.scrollTop; v.innerHTML = chartHTML(); v.scrollTop = top;
    const c = S.cur, s = c && c.song;
    $('#hTitle').textContent = s ? (s.title || 'Untitled') : 'Chord Chart Studio';
    const act = document.activeElement; if (act && act.matches && act.matches('.h1in,.artin,.secin')) act.blur();
    $('#undoBtn').disabled = !S.hist.length || !canEdit(); $('#redoBtn').disabled = !S.fut.length || !canEdit();
    $('#undoBtn').style.opacity = S.hist.length ? 1 : .35; $('#redoBtn').style.opacity = S.fut.length ? 1 : .35;
    $('#infoChip').textContent = s ? ('Key ' + (s.key || '–') + ' · ♩ ' + (s.tempo || '–')) : '';
    paintStatus(); paintTools(); paintKp(); paintLists();
    $('#kbBtn').style.display = (S.view === 'chart' && s && canEdit()) ? '' : 'none';
    paintInk(); paintInkbar();
  }
  function paintStatus() {
    const c = S.cur; let t = 'Draft on this device', k = '';
    if (c) {
      if (c.mode === 'cloud') {
        if (c.role === 'viewer') { t = 'View only'; k = 'view'; }
        else if (c.status === 'saving') { t = 'Saving…'; k = 'saving'; } else if (c.status === 'offline') { t = 'Offline: will sync'; k = 'offline'; }
        else if (c.status === 'error') { t = 'Save problem'; k = 'error'; } else if (c.status === 'loading') { t = 'Loading…'; k = 'saving'; } else { t = 'Saved'; }
      }
    }
    const el = $('#statChip'); el.className = 'chip stat ' + k; el.lastElementChild.textContent = t;
    const sub = $('#hSub'); if (c && c.song) { const who = c.mode === 'cloud' ? (c.meta && c.meta.ownerName ? c.meta.ownerName : '') : 'Draft'; sub.textContent = [c.song.artist, t].filter(Boolean).join(' · '); }
    else sub.textContent = '';
  }
  function paintTools() {
    const sb = selBar(); $('#selInfo').textContent = sb ? ('Bar ' + (allBids().indexOf(S.sel) + 1)) : 'Tap a bar';
    const r = $('#right'); if (!r) return;
    const edit = canEdit(); const dis = edit ? '' : ' disabled';
    const A = [['copy', 'Copy', '<i class="fas fa-copy"></i>'], ['cut', 'Cut', '<i class="fas fa-scissors"></i>'], ['paste-after', 'Paste after', '<i class="fas fa-paste"></i>'], ['paste-before', 'Paste before', '<i class="fas fa-paste"></i>'], ['insert-after', 'Insert after', '<i class="fas fa-plus"></i>'], ['insert-before', 'Insert before', '<i class="fas fa-plus"></i>'], ['left', 'Move left', '←'], ['right', 'Move right', '→'], ['delete', 'Delete', '<i class="fas fa-trash"></i>']];
    const s = S.cur && S.cur.song; const wide = document.body.classList.contains('wide');
    r.innerHTML = '<div class="saverow"><button class="btn" data-act="save">Save</button><button class="btn alt" data-act="saveas">Save as…</button></div>' +
      '<div class="panel-h">Chords</div><div class="card" style="padding:8px">' + (wide ? '<div class="kp wide" id="kpWide"></div>' : '<button class="btn" data-act="keys" style="margin:0"' + dis + '><i class="fas fa-keyboard"></i> Open chord keypad</button><div class="legend">You can also type on a physical keyboard or play a MIDI keyboard.</div>') + '</div>' +
      '<div class="panel-h">Selected bar</div><div class="card" style="padding:8px">' + (sb ? '' : '<div class="legend">Click a bar to edit it.</div>') + '<div class="actions" style="grid-template-columns:repeat(3,1fr)">' +
      A.map(a => '<button data-op="' + a[0] + '"' + (a[0] === 'delete' ? ' class="d"' : '') + (sb ? dis : ' disabled') + '>' + a[2] + '<span>' + a[1] + '</span></button>').join('') + '</div></div>' +
      '<div class="panel-h">Tools</div><div class="card" style="padding:8px"><div class="actions" style="grid-template-columns:repeat(3,1fr)">' + toolButtons() + '</div></div>' +
      '<div class="panel-h">Song</div><div class="card" style="padding:4px 8px">' + (s ? ['Key|' + (s.key || '–'), 'Tempo|' + (s.tempo || '–'), 'Time|' + (s.timeSignature || '–'), 'Capo|' + (s.capo || 0)].map(x => { const [a, b] = x.split('|'); return '<div class="kv"><span>' + a + '</span><b>' + esc(b) + '</b></div>'; }).join('') + '<button class="btn alt" data-act="info" style="margin:10px 0 6px"' + dis + '>Edit song details</button>' : '') + '</div>';
  }
  function toolButtons() {
    const edit = canEdit() ? '' : ' disabled';
    return '<button data-act="ink"' + edit + (S.ink.on ? ' class="on"' : '') + '><i class="fas fa-pencil"></i><span>Pencil ' + (S.ink.on ? 'on' : 'off') + '</span></button>' +
      '<button data-act="midi"' + edit + (S.midi.on ? ' class="on"' : '') + '><i class="fas fa-plug"></i><span>' + (S.midi.on ? 'MIDI ' + (S.midi.status === 'listening' ? 'on' : S.midi.status) : 'MIDI off') + '</span></button>' +
      '<button data-act="gig"><i class="fas fa-guitar"></i><span>Gig mode</span></button>' +
      '<button data-act="props"' + edit + '><i class="fas fa-sliders"></i><span>Bar options</span></button>' +
      '<button data-act="download"><i class="fas fa-download"></i><span>Download</span></button>' +
      '<button data-act="info"' + edit + '><i class="fas fa-music"></i><span>Song details</span></button>';
  }

  /* ------------------------------------------------------------ library */
  function myRole(sg) { const m = sg.members && S.user && sg.members[S.user.uid]; return m ? m.role : 'viewer'; }
  function libHTML(compact) {
    let h = '';
    if (!S.user) {
      h += '<div class="card"><h3>Draft on this device</h3><button class="item' + (S.cur && S.cur.mode === 'draft' ? ' cur' : '') + '" data-draft="1"><span class="art"><i class="fas fa-mobile-screen"></i></span><span class="t"><b>' + esc((loadDraftTitle()) || 'Untitled draft') + '</b><small>Stored only on this device</small></span></button></div>' +
        '<div class="empty-note">Sign in to see your cloud songs and share live with your band.<br><button class="btn" data-goauth="1" style="margin-top:12px">Sign in or create account</button></div>';
      return h;
    }
    h += '<button class="btn" data-newsong="1"><i class="fas fa-plus"></i> New song</button>';
    if (S.invites.length) h += '<div class="card"><h3>Invitations</h3>' + S.invites.map(i => '<div class="item pend"><span class="art"><i class="fas fa-envelope"></i></span><span class="t"><b>' + esc(i.title || 'Song') + '</b><small>' + esc(i.inviterName || 'Someone') + ' invited you as ' + esc(i.role) + '</small></span><span class="acts"><button class="chip" data-accept="' + esc(i.id) + '">Accept</button><button class="chip" style="background:var(--bg);color:var(--ink2)" data-decline="' + esc(i.id) + '">Decline</button></span></div>').join('') + '</div>';
    if (!compact) h += '<div class="search"><i class="fas fa-search"></i><input placeholder="Search songs or artists" id="q" value="' + esc(S.query) + '"></div>' +
      '<div class="pill-row">' + '<select id="sortSel" aria-label="Sort songs">' + [['recent', 'Recent'], ['title', 'Title A–Z'], ['artist', 'Artist A–Z'], ['key', 'Key'], ['mine', 'Mine first']].map(o => '<option value="' + o[0] + '"' + (S.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>' + [['all', 'All'], ['mine', 'Mine'], ['shared', 'Shared with me']].map(p => '<button class="pill' + (S.filter === p[0] ? ' on' : '') + '" data-filter="' + p[0] + '">' + p[1] + '</button>').join('') + '</div>';
    const q = S.query.trim().toLowerCase();
    const list = S.songs.filter(x => (S.filter === 'all' || (S.filter === 'mine' ? x.ownerUid === S.user.uid : x.ownerUid !== S.user.uid)) && (!q || ((x.title || '') + ' ' + (x.artist || '')).toLowerCase().includes(q)));
    list.sort((a, b) => S.sort === 'title' ? (a.title || '').localeCompare(b.title || '') : S.sort === 'artist' ? (a.artist || '').localeCompare(b.artist || '') || (a.title || '').localeCompare(b.title || '') : S.sort === 'key' ? (a.key || '~').localeCompare(b.key || '~') : S.sort === 'mine' ? ((b.ownerUid === S.user.uid) - (a.ownerUid === S.user.uid)) || (tsMs(b.updatedAt) - tsMs(a.updatedAt)) : (tsMs(b.updatedAt) - tsMs(a.updatedAt)));
    h += '<div class="card"><h3>Songs' + (S.libLoading ? ' · loading' : '') + '</h3>';
    if (S.libErr) h += '<div class="err" style="margin:8px">' + esc(S.libErr) + '</div>';
    const SORTS = [['recent', 'Recent'], ['title', 'Title A–Z'], ['artist', 'Artist A–Z'], ['key', 'Key'], ['mine', 'Mine first']];
    h += list.length ? list.map(x => '<div class="itemrow"><button class="item' + (S.cur && S.cur.id === x.id ? ' cur' : '') + '" data-song="' + esc(x.id) + '"><span class="art">' + esc((x.title || '?')[0]) + '</span><span class="t"><b>' + esc(x.title || 'Untitled') + (x.ownerUid !== S.user.uid ? '<span class="badge">' + esc(myRole(x)) + '</span>' : '') + '</b><small>' + esc(x.artist || '') + (x.updatedAt ? ' · ' + ago(x.updatedAt) : '') + '</small></span><span class="k">' + esc(x.key || '') + '</span></button><button class="more" data-lm="' + esc(x.id) + '" aria-label="Song options">⋯</button></div>').join('') : '<div class="list-empty">' + (S.libLoading ? 'Loading your songs…' : 'No songs yet. Tap New song to start.') + '</div>';
    h += '</div>';
    if (S.user) h += '<div class="card"><h3>This device</h3><button class="item' + (S.cur && S.cur.mode === 'draft' ? ' cur' : '') + '" data-draft="1"><span class="art"><i class="fas fa-mobile-screen"></i></span><span class="t"><b>' + esc(loadDraftTitle() || 'Draft') + '</b><small>Draft saved on this device</small></span></button></div><div class="legend">Long-press or right-click a song for more options.</div>';
    return h;
  }
  function loadDraftTitle() { try { const raw = localStorage.getItem(DRAFT_KEY); return raw ? (JSON.parse(raw).title || '') : ''; } catch (e) { return ''; } }
  function paintLists() { $('#v-lib').innerHTML = libHTML(false); const l = $('#left'); l.innerHTML = '<div class="panel-h">Library</div>' + libHTML(true); const q = $('#q'); }
  function subscribeLibrary() {
    setTimeout(() => window.dispatchEvent(new Event('ccsuser')), 0);
    libUnsubs.forEach(u => { try { u(); } catch (e) {} }); libUnsubs = [];
    const f = fb(); const u = S.user; S.songs = []; S.invites = []; S.libErr = '';
    if (!f || !u) { paintLists(); return; }
    S.libLoading = true;
    const q = f.query(f.collection(f.db, C.SONGS), f.where('memberUids', 'array-contains', u.uid));
    libUnsubs.push(f.onSnapshot(q, snap => {
      const list = []; snap.forEach(d => { const x = d.data(); list.push({ id: d.id, title: x.title, artist: x.artist, key: x.key, ownerUid: x.ownerUid, ownerName: x.ownerName, members: x.members || {}, linkRole: x.linkRole || 'off', rev: x.rev || 0, updatedAt: x.updatedAt }); });
      list.sort((a, b) => tsMs(b.updatedAt) - tsMs(a.updatedAt)); S.songs = list; S.libLoading = false; S.libErr = ''; paintLists();
    }, e => { S.libLoading = false; S.libErr = C.friendlyError(e); paintLists(); }));
    const em = C.cleanEmail(u.email);
    if (em) libUnsubs.push(f.onSnapshot(f.query(f.collection(f.db, 'ccs_invites'), f.where('email', '==', em)), snap => { const l = []; snap.forEach(d => l.push({ id: d.id, ...d.data() })); S.invites = l; paintLists(); }, () => {}));
  }
  async function createSong(song) {
    const f = fb(), u = S.user; const ref = f.doc(f.collection(f.db, C.SONGS)); const clean = C.ccsStrip(C.ensureIds(song));
    await f.setDoc(ref, { title: clean.title || 'UNTITLED SONG', artist: clean.artist || '', key: clean.key || '', content: JSON.stringify(clean), rev: 1, ownerUid: u.uid, ownerName: C.userLabel(u),
      members: { [u.uid]: { role: 'owner', name: C.userLabel(u), email: C.cleanEmail(u.email) } }, memberUids: [u.uid], linkRole: 'off', createdAt: f.serverTimestamp(), updatedAt: f.serverTimestamp(), updatedBy: u.uid, updatedByName: C.userLabel(u) });
    return ref.id;
  }
  async function acceptInvite(id) {
    const f = fb(), u = S.user, inv = S.invites.find(i => i.id === id); if (!inv) return;
    try {
      await f.updateDoc(f.doc(f.db, C.SONGS, inv.songId), { ['members.' + u.uid]: { role: inv.role, name: C.userLabel(u), email: C.cleanEmail(u.email) }, memberUids: f.arrayUnion(u.uid) });
      try { await f.deleteDoc(f.doc(f.db, 'ccs_invites', id)); } catch (e) {}
      toast('Joined “' + (inv.title || 'song') + '”');
    } catch (e) { toast(C.friendlyError(e)); }
  }
  async function declineInvite(id) { const f = fb(); try { await f.deleteDoc(f.doc(f.db, 'ccs_invites', id)); } catch (e) { toast(C.friendlyError(e)); } }
  async function deleteSong(id) {
    const f = fb(); if (S.cur && S.cur.id === id) openDraft();
    for (const sub of ['comments', 'versions', 'presence', 'private']) { try { const snap = await f.getDocs(f.collection(f.db, C.SONGS, id, sub)); for (const d of snap.docs) { try { await f.deleteDoc(d.ref); } catch (e) {} } } catch (e) {} }
    await f.deleteDoc(f.doc(f.db, C.SONGS, id));
  }
  async function leaveSong(id) {
    const f = fb(), uid = S.user.uid; if (S.cur && S.cur.id === id) openDraft();
    try { await f.deleteDoc(f.doc(f.db, C.SONGS, id, 'private', uid)); } catch (e) {} try { await f.deleteDoc(f.doc(f.db, C.SONGS, id, 'presence', uid)); } catch (e) {}
    await f.updateDoc(f.doc(f.db, C.SONGS, id), { ['members.' + uid]: f.deleteField(), memberUids: f.arrayRemove(uid) });
  }

  /* ------------------------------------------------------------ account + other tabs */
  function youHTML() {
    const u = S.user; let h = '<div class="card"><h3>Account</h3>';
    if (u) h += '<div class="kv"><span>Name</span><b>' + esc(C.userLabel(u)) + '</b></div><div class="kv"><span>Email</span><b>' + esc(u.email || '') + '</b></div><div style="padding:10px"><button class="btn alt" data-signout="1">Sign out</button></div>';
    else h += '<div style="padding:12px"><p style="margin:0 0 10px;color:var(--ink2)">You are using a draft on this device. Sign in to keep songs in the cloud and share them.</p><button class="btn" data-goauth="1">Sign in or create account</button></div>';
    h += '</div><div class="card"><h3>Editing</h3><div class="kv"><span>Open chord keypad when I tap a bar</span><button class="chip" data-act="autokeys">' + (S.autoKeys ? 'On' : 'Off') + '</button></div></div>' + (window.__fl.youExtra ? window.__fl.youExtra() : '');
    h += '<div class="card"><h3>About</h3><div class="kv"><span>Facelift</span><b>' + VERSION + '</b></div><div class="kv"><span>Stages live</span><b>S1 sign-in · S2 chart editing</b></div><div style="padding:10px"><a class="lnk" href="../">Open the full Classic app</a></div></div>';
    return h;
  }
  function soonHTML(name, stage, what) {
    return '<div class="tabnote"><h2 style="margin:0 0 8px">' + name + '</h2><p>' + what + '</p><p><b>Not in the facelift yet</b> (planned for stage ' + stage + '). It works in the Classic app today:</p><p><a href="../">Open Classic</a></p></div>';
  }

  /* ------------------------------------------------------------ auth screen */
  function authHTML() {
    const m = S.authMode; const busy = S.authBusy ? ' disabled' : '';
    const title = m === 'signup' ? 'Create your account' : m === 'reset' ? 'Reset password' : 'Welcome back';
    const sub = m === 'signup' ? 'Songs you save are kept in the cloud and shared live with your band.' : m === 'reset' ? 'We will email you a link to choose a new password.' : 'Sign in to open your songs.';
    let h = '<div class="authcard"><div class="logo" style="width:46px;height:46px;font-size:22px">C</div><h1>' + title + '</h1><p>' + sub + '</p>';
    if (S.authErr) h += '<div class="err" role="alert">' + esc(S.authErr) + '</div>';
    if (S.authInfo) h += '<div class="ok" role="status">' + esc(S.authInfo) + '</div>';
    h += '<form id="authForm" novalidate>';
    if (m === 'signup') h += '<input class="fld" name="name" id="af-name" placeholder="Your name" autocomplete="name">';
    h += '<input class="fld" name="email" id="af-email" type="email" placeholder="Email" autocomplete="email" inputmode="email">';
    if (m !== 'reset') h += '<div class="pwrap"><input class="fld" name="password" id="af-pw" type="password" placeholder="Password (6+ characters)" autocomplete="' + (m === 'signup' ? 'new-password' : 'current-password') + '"><button type="button" id="pwEye" aria-label="Show password" aria-pressed="false"><i class="fas fa-eye"></i></button></div>';
    h += '<button class="btn" type="submit"' + busy + '>' + (S.authBusy ? 'Please wait…' : m === 'signup' ? 'Create account' : m === 'reset' ? 'Send reset link' : 'Sign in') + '</button></form>';
    if (m === 'signin') h += '<button class="lnk" data-am="reset" style="width:100%">Forgot password?</button>';
    if (m !== 'reset' && !window.CCSNative) h += '<button class="btn g" id="gBtn"' + busy + '>Continue with Google</button>';
    h += m === 'signup' ? '<button class="lnk" data-am="signin" style="width:100%">I already have an account</button>' : m === 'reset' ? '<button class="lnk" data-am="signin" style="width:100%">Back to sign in</button>' : '<button class="lnk" data-am="signup" style="width:100%">Create an account</button>';
    h += '<button class="lnk" id="guestBtn" style="width:100%;color:var(--ink2)">Continue without an account</button></div>';
    return h;
  }
  function paintAuth() { const a = $('#auth'); const show = S.auth === 'out' && !S.guest || S.authForce; a.classList.toggle('on', !!show); if (show) { const keep = { n: ($('#af-name') || {}).value, e: ($('#af-email') || {}).value }; a.innerHTML = authHTML(); if (keep.e) $('#af-email').value = keep.e; if (keep.n && $('#af-name')) $('#af-name').value = keep.n; } }
  async function submitAuth(e) {
    e.preventDefault(); const f = fb(); const m = S.authMode;
    const name = ($('#af-name') || {}).value || '', email = ($('#af-email') || {}).value || '', pw = ($('#af-pw') || {}).value || '';
    S.authErr = ''; S.authInfo = '';
    if (!f) { S.authErr = 'Can’t reach the sign-in service. Check your connection and reload.'; paintAuth(); return; }
    if (!C.isEmail(email)) { S.authErr = 'Enter a valid email address.'; paintAuth(); return; }
    if (m !== 'reset' && pw.length < 6) { S.authErr = 'Password must be at least 6 characters.'; paintAuth(); return; }
    if (m === 'signup' && !name.trim()) { S.authErr = 'Enter your name.'; paintAuth(); return; }
    S.authBusy = true; paintAuth();
    try {
      await Promise.race([(async () => {
        if (m === 'signin') await f.signInWithEmailAndPassword(f.auth, C.cleanEmail(email), pw);
        else if (m === 'signup') { const cred = await f.createUserWithEmailAndPassword(f.auth, C.cleanEmail(email), pw); try { await f.updateProfile(cred.user, { displayName: name.trim() }); } catch (x) {} try { await f.sendEmailVerification(cred.user); } catch (x) {} }
        else { await f.sendPasswordResetEmail(f.auth, C.cleanEmail(email)); S.authInfo = 'If that email has an account, a reset link is on its way.'; }
      })(), new Promise((_, rej) => setTimeout(() => rej({ code: 'ccs/timeout' }), 25000))]);
    } catch (x) { S.authErr = C.friendlyError(x); }
    S.authBusy = false; paintAuth();
  }
  async function googleSignIn() {
    const f = fb(); if (!f) return; S.authErr = ''; S.authBusy = true; paintAuth();
    try { await f.signInWithPopup(f.auth, new f.GoogleAuthProvider()); } catch (x) { S.authErr = C.friendlyError(x); }
    S.authBusy = false; paintAuth();
  }
  function onAuth(u) {
    const had = !!S.user; S.user = u || null; S.auth = u ? 'in' : 'out'; S.authForce = false;
    if (u) { S.guest = false; try { localStorage.removeItem('ccs_guest'); } catch (e) {} }
    paintAuth(); subscribeLibrary();
    if (!u && !S.cur) openDraft();
    if (u && !had) { const first = S.songs.length === 0; if (S.cur && S.cur.mode === 'draft') { /* keep the draft open until the user picks a song */ } showView('lib'); }
    if (!u && had) { openDraft(); }
    paintLists(); paintStatus(); $('#v-you').innerHTML = youHTML();
  }

  /* ------------------------------------------------------------ keypad (bottom dock on phones, side panel on wide landscape) */
  const isWide = () => matchMedia('(min-width:700px) and (orientation:landscape)').matches || matchMedia('(min-width:1100px)').matches;
  function applyWide() { const w = isWide(); document.body.classList.toggle('wide', w); if (w && S.dock) closeDock(); render(); }
  const chordStr = k => k.root ? k.root + k.q + (k.bass ? '/' + k.bass : '') : '';
  const slotsOf = b => (b.slots && b.slots.length ? b.slots : ['']);
  function kpHTML(inline) {
    const sb = selBar();
    if (!sb) return '<div class="legend" style="padding:10px 4px">Tap a bar to start typing chords. On a physical keyboard just type them: C, Am7, F#m, G/B. Space or → goes to the next bar.</div>' + (inline ? '' : '<button class="btn" data-k="close" style="margin:6px 0 0">Done</button>');
    const song = S.cur.song, sec = song.sections[sb.si], line = sec.lines[sb.li];
    let n0 = 0; for (let a = 0; a < sb.si; a++) song.sections[a].lines.forEach(l => { n0 += l.length; }); for (let a = 0; a < sb.li; a++) n0 += sec.lines[a].length;
    const slots = slotsOf(sb.bar); if (S.slot >= slots.length) S.slot = slots.length - 1;
    S.kp = parseChord(slots[S.slot]);
    let h = '';
    h += '<div class="kphead"><b>' + esc(sec.name) + '</b><span>line ' + (sb.li + 1) + '/' + sec.lines.length + '</span><span class="barstep"><button data-lb="-" data-si="' + sb.si + '" data-li="' + sb.li + '" aria-label="Fewer bars in this line">−</button><b>' + line.length + ' bars</b><button data-lb="+" data-si="' + sb.si + '" data-li="' + sb.li + '" aria-label="More bars in this line">+</button></span><span class="grow"></span>' + (inline ? '' : '<button class="done" data-k="close">Done</button>') + '</div>';
    if (!inline) h += '<div class="kpline" style="grid-template-columns:repeat(' + Math.max(1, line.length) + ',minmax(0,1fr))">' + line.map((b, i) => '<div class="mini' + (b.bid === S.sel ? ' on' : '') + '" data-sb="' + esc(b.bid) + '"><i>' + (n0 + i + 1) + '</i>' + slotsOf(b).map((x, k) => '<span class="ms' + (b.bid === S.sel && k === S.slot ? ' on' : '') + '" data-ms="' + k + '">' + (x ? fmtChord(x) : '·') + '</span>').join('') + '</div>').join('') + '</div>';
    h += '<div class="kprow"><span class="now">' + (slots[S.slot] ? fmtChord(slots[S.slot]) : '<em>empty</em>') + '</span><div class="chips">' + slots.map((x, i) => '<button data-sl="' + i + '"' + (i === S.slot ? ' class="on"' : '') + '>' + (i + 1) + '</button>').join('') + (slots.length < 8 ? '<button data-addslot="1" aria-label="Add slot">+</button>' : '') + (slots.length > 1 ? '<button data-delslot="1" aria-label="Remove slot" style="color:var(--danger)">−</button>' : '') + '</div></div>';
    if (S.typeMode) h += '<div class="kptype"><input id="kpText" class="fld" value="' + esc(slots[S.slot] || '') + '" placeholder="Type a chord, e.g. F#m7, then Enter" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="next"></div>';
    const R = S.flat ? FLAT : SHARP;
    h += '<div class="keys roots">' + R.map(r => '<button data-r="' + r + '"' + (r === S.kp.root ? ' class="on"' : '') + '>' + pretty(r) + '</button>').join('') + '</div>';
    if (S.bassMode) h += '<div class="keys bass"><button class="q' + (!S.kp.bass ? ' on' : '') + '" data-b="">none</button>' + R.map(r => '<button class="q' + (r === S.kp.bass ? ' on' : '') + '" data-b="' + r + '">/' + pretty(r) + '</button>').join('') + '</div>';
    else h += '<div class="keys quals">' + QUALS.map(q => '<button class="q' + (q === S.kp.q && S.kp.root ? ' on' : '') + '" data-q="' + q + '">' + (q || 'maj') + '</button>').join('') + '</div>';
    h += '<div class="krow"><button data-k="prev">‹ Bar</button><button data-k="next">Bar ›</button><button data-k="bassmode"' + (S.bassMode ? ' class="on"' : '') + '>/ Bass</button><button data-k="flat">♯/♭</button><button data-k="same" aria-label="Repeat previous chord">%</button><button data-k="type"' + (S.typeMode ? ' class="on"' : '') + ' aria-label="Type with the device keyboard">⌨</button><button data-k="clear" class="clr">⌫</button></div>';
    return h;
  }
  function paintKp() {
    const ok = !!(S.cur && S.cur.song && canEdit());
    if (!ok && S.dock) closeDock();
    const wide = document.body.classList.contains('wide');
    const typing = document.activeElement && document.activeElement.id === 'kpText';
    const fill = (el, html) => { if (!el) return; if (typing) { const keep = $('#kpText', el); if (keep) { const tmp = document.createElement('div'); tmp.innerHTML = html; const nt = $('#kpText', tmp); if (nt) nt.replaceWith(keep); el.innerHTML = ''; while (tmp.firstChild) el.appendChild(tmp.firstChild); return; } } el.innerHTML = html; };
    if (S.dock && !wide) { fill($('#dockBody'), kpHTML(false)); sizeDock(); }
    const w = $('#kpWide'); if (w) fill(w, ok ? kpHTML(true) : '');
    if (typing) { const t = $('#kpText'); const sb2 = selBar(); if (t && sb2) { const v = slotsOf(sb2.bar)[S.slot] || ''; if (t.value !== v && !S.typingInput) t.value = v; } }
  }
  function sizeDock() { const d = $('#dock'); const h = d.offsetHeight; document.documentElement.style.setProperty('--dockh', h + 'px'); }
  function ensureVisible() {
    const el = $('.bar[data-bid="' + CSS.escape(S.sel || '') + '"]'); const v = $('#v-chart'); if (!el || !v) return;
    const vr = v.getBoundingClientRect(), er = el.getBoundingClientRect();
    let bottom = vr.bottom; if (S.dock) { const dr = $('#dock').getBoundingClientRect(); bottom = Math.min(bottom, dr.top); }
    if (er.bottom > bottom - 12) v.scrollTop += er.bottom - bottom + 24; else if (er.top < vr.top + 8) v.scrollTop -= vr.top - er.top + 24;
  }
  function openDock() { S.dock = true; $('#dock').classList.add('on'); document.body.classList.add('dockopen'); paintKp(); ensureVisible(); }
  function closeDock() { S.dock = false; $('#dock').classList.remove('on'); document.body.classList.remove('dockopen'); document.documentElement.style.removeProperty('--dockh'); }
  function openKeypad() {
    if (!canEdit()) { toast('View only: you can’t edit this song.'); return; }
    if (S.view !== 'chart') showView('chart');
    if (!S.sel) { const ids = allBids(); if (!ids.length) return; S.sel = ids[0]; S.slot = 0; S.typing = false; render(); }
    if (!document.body.classList.contains('wide')) openDock(); else paintKp();
  }
  function applyKp() { if (!S.sel) return; S.typing = false; setSlotText(S.sel, S.slot, chordStr(S.kp)); buzz(6); }
  function setSel(bid, slot, quiet) { S.sel = bid; S.slot = slot || 0; S.typing = false; render(); ensureVisible(); if (!quiet) buzz(5); }
  function moveBar(dir, create) {
    const ids = allBids(); if (!ids.length) return; let i = ids.indexOf(S.sel); if (i < 0) i = dir > 0 ? -1 : 0; let n = i + dir;
    if (n >= ids.length) {
      if (create && canEdit()) { mutate(s => { const sec = s.sections[s.sections.length - 1]; const last = sec.lines[sec.lines.length - 1] || []; const cnt = Math.max(1, Math.min(8, last.length || s.barsPerLine || 4)); sec.lines.push(Array.from({ length: cnt }, emptyBar)); }, { noHist: S.typing }); const ids2 = allBids(); n = Math.min(ids.length, ids2.length - 1); setSel(ids2[n], 0, true); return; }
      n = ids.length - 1;
    }
    if (n < 0) n = 0; setSel(ids[n], 0, true);
  }
  function moveLine(dir) {
    const song = S.cur.song, lines = []; song.sections.forEach(sec => sec.lines.forEach(l => lines.push(l)));
    const p = locate(song, S.sel); if (!p) return; const cur = song.sections[p.si].lines[p.li]; const li = lines.indexOf(cur); const tgt = lines[li + dir]; if (!tgt) return;
    setSel(tgt[Math.min(p.bi, tgt.length - 1)].bid, 0, true);
  }
  function moveSlot(dir) {
    const sb = selBar(); if (!sb) return; const slots = slotsOf(sb.bar);
    if (dir > 0) {
      if (S.slot < slots.length - 1) { S.slot++; S.typing = false; render(); return; }
      if (slots[S.slot] && slots.length < 8) { mutate(s => { const q = locate(s, S.sel); s.sections[q.si].lines[q.li][q.bi].slots.push(''); }); S.slot = slots.length; S.typing = false; render(); return; }
      moveBar(1, true);
    } else {
      if (S.slot > 0) { S.slot--; S.typing = false; render(); return; }
      const ids = allBids(), i = ids.indexOf(S.sel); if (i > 0) { setSel(ids[i - 1], 0, true); const b = selBar(); if (b) { S.slot = slotsOf(b.bar).length - 1; render(); } }
    }
  }

  /* ---- physical keyboard typing ---- */
  function typeChar(ch) {
    if (!S.sel) { const ids = allBids(); if (!ids.length) return false; S.sel = ids[0]; S.slot = 0; S.typing = false; }
    const sb = selBar(); if (!sb) return false; const slots = slotsOf(sb.bar); const cur = slots[S.slot] || '';
    let next;
    if (!S.typing || !cur) { if (!/^[A-Ga-g]$/.test(ch)) return false; next = ch.toUpperCase(); }
    else {
      if (/^[A-G]$/.test(ch) && !cur.endsWith('/')) { moveBar(1, true); S.typing = false; return typeChar(ch); }
      if (/^[a-g]$/.test(ch) && cur.endsWith('/')) ch = ch.toUpperCase();
      if (!/^[A-Za-z0-9#\/()+\-]$/.test(ch)) return false;
      next = cur + ch;
    }
    const first = !S.typing; setSlotText(S.sel, S.slot, next, !first); S.typing = true; return true;
  }
  function onKey(e) {
    if (window.__fl && window.__fl.gigOn) return;
    const tg = e.target; if (/INPUT|TEXTAREA|SELECT/.test(tg.tagName) || tg.isContentEditable) return;
    const mod = e.metaKey || e.ctrlKey, k = e.key;
    if (mod) {
      const l = k.toLowerCase();
      if (l === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      else if (l === 'y') { e.preventDefault(); redo(); }
      else if (l === 's') { e.preventDefault(); e.shiftKey ? openSave() : saveNow(); }
      else if (S.view === 'chart' && S.sel && canEdit() && (l === 'c' || l === 'x' || l === 'v')) { e.preventDefault(); barOp(l === 'c' ? 'copy' : l === 'x' ? 'cut' : 'paste-after'); if (S.sel && l !== 'c') setSel(S.sel, S.slot, true); }
      return;
    }
    if (k === 'Escape') { closeSheets(); closeDock(); return; }
    if (e.altKey || S.view !== 'chart' || !S.cur || !S.cur.song || !canEdit()) return;
    if ($('#auth.on') || document.querySelector('.sheet.on')) return;
    const eat = () => { e.preventDefault(); const a = document.activeElement; if (a && a.tagName === 'BUTTON') a.blur(); };
    if (k === 'ArrowRight' || k === ' ' || k === 'Enter') { eat(); moveBar(1, true); return; }
    if (k === 'ArrowLeft') { eat(); moveBar(-1); return; }
    if (k === 'ArrowDown') { eat(); moveLine(1); return; }
    if (k === 'ArrowUp') { eat(); moveLine(-1); return; }
    if (k === 'Tab') { eat(); moveSlot(e.shiftKey ? -1 : 1); return; }
    if (!S.sel) { if (!/^[A-Ga-g]$/.test(k)) return; }
    if (k === 'Backspace') { eat(); const sb = selBar(); if (!sb) return; const cur = slotsOf(sb.bar)[S.slot] || ''; if (cur) { setSlotText(S.sel, S.slot, cur.slice(0, -1), S.typing); S.typing = true; } else moveBar(-1); return; }
    if (k === 'Delete') { eat(); setSlotText(S.sel, S.slot, ''); S.typing = false; return; }
    if (k.length === 1 && typeChar(k)) eat();
  }

  /* ---- MIDI keyboard ---- */
  const MIDI = { access: null, notes: new Set(), deb: null, wrote: false };
  const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  function detectChord(midiNotes) {
    if (!midiNotes.length) return null;
    const sorted = [...midiNotes].sort((a, b) => a - b), low = sorted[0], bassName = NOTE_NAMES[low % 12];
    const pcs = Array.from(new Set(sorted.map(n => n % 12))).sort((a, b) => a - b);
    const map = { '0,4,7': '', '0,3,7': 'm', '0,4,7,11': 'maj7', '0,3,7,10': 'm7', '0,4,7,10': '7', '0,3,6': 'dim', '0,4,8': 'aug', '0,5,7': 'sus4', '0,2,7': 'sus2', '0,3,6,9': 'dim7', '0,3,6,10': 'm7b5', '0,4,7,9': '6', '0,3,7,9': 'm6', '0,2,4,7,10': '9', '0,2,3,7,10': 'm9', '0,2,4,7,11': 'maj9', '0,4,10': '7', '0,3,10': 'm7', '0,4,11': 'maj7', '0,2,4,7': 'add9', '0,5,7,10': '7sus4', '0,4': '', '0,3': 'm' };
    for (let i = 0; i < pcs.length; i++) { const root = pcs[i]; const iv = pcs.map(pc => (pc - root + 12) % 12).sort((a, b) => a - b).join(','); if (map[iv] !== undefined) return NOTE_NAMES[root] + map[iv] + (root === low % 12 ? '' : '/' + bassName); }
    if (pcs.length === 1) return bassName;
    if (pcs.length === 2) { const iv = (pcs[1] - pcs[0] + 12) % 12; if (iv === 7) return NOTE_NAMES[pcs[0]] + '5'; if (iv === 5) return NOTE_NAMES[pcs[1]] + '5'; }
    return null;
  }
  function onMidi(ev) {
    const [st, note, vel] = ev.data; const status = st & 0xf0; if (note < 21 || !canEdit() || S.view !== 'chart') return;
    if (status === 0x90 && vel > 0) { MIDI.notes.add(note); clearTimeout(MIDI.deb); MIDI.deb = setTimeout(midiWrite, 60); }
    else if (status === 0x80 || (status === 0x90 && vel === 0)) {
      MIDI.notes.delete(note);
      if (!MIDI.notes.size) { clearTimeout(MIDI.deb); if (MIDI.wrote) { MIDI.wrote = false; moveBar(1, true); } } else { clearTimeout(MIDI.deb); MIDI.deb = setTimeout(midiWrite, 60); }
    }
  }
  function midiWrite() {
    const ch = detectChord([...MIDI.notes]); if (!ch) return;
    if (!S.sel) { const ids = allBids(); if (!ids.length) return; S.sel = ids[0]; S.slot = 0; }
    S.typing = false; setSlotText(S.sel, S.slot, ch); MIDI.wrote = true; toast('MIDI chord: ' + ch);
  }
  async function midiSet(on) {
    if (!on) { if (MIDI.access) { MIDI.access.inputs.forEach(i => { i.onmidimessage = null; }); MIDI.access.onstatechange = null; } MIDI.access = null; MIDI.notes.clear(); S.midi = { on: false, name: '', status: 'off' }; paintTools(); return; }
    if (!navigator.requestMIDIAccess) { toast('This browser can’t do MIDI. Chrome or Edge on a computer or Android can; Safari on iPhone and iPad can’t.'); return; }
    try { MIDI.access = await navigator.requestMIDIAccess(); } catch (e) { toast('MIDI permission was refused.'); return; }
    const bind = () => { const names = []; MIDI.access.inputs.forEach(i => { i.onmidimessage = onMidi; names.push(i.name); }); S.midi = { on: true, name: names.join(', '), status: names.length ? 'listening' : 'no device' }; paintTools(); };
    MIDI.access.onstatechange = bind; bind(); toast(S.midi.status === 'listening' ? 'MIDI listening: ' + S.midi.name : 'MIDI on: plug in a keyboard');
  }

  /* ---- pencil / ink ---- */
  const INK_DARK = c => (!c || c === '#000' || c === '#000000' || c === '#111827') ? '#e5e7eb' : c;
  function strokeSVG(st) {
    const col = S.dark ? INK_DARK(st.color) : (st.color || '#111827'); const pts = st.points || [];
    if (pts.length === 1) return '<circle cx="' + pts[0].x + '" cy="' + pts[0].y + '" r="' + ((st.size || 3) / 2) + '" fill="' + col + '"/>';
    return '<polyline points="' + pts.map(p => p.x + ',' + p.y).join(' ') + '" fill="none" stroke="' + col + '" stroke-width="' + (st.size || 3) + '" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  function paintInk() {
    const p = $('#v-chart .paper'), svg = p && $('.ink', p); if (!svg) return; const r = p.getBoundingClientRect(); if (!r.width) return;
    svg.setAttribute('viewBox', '0 0 800 ' + (r.height / r.width * 800).toFixed(1));
    const strokes = (S.cur && S.cur.song && S.cur.song.strokes) || []; svg.innerHTML = strokes.map(strokeSVG).join('');
  }
  function paintInkbar() {
    const b = $('#inkbar'); const show = (S.ink.on || S.ink.seen) && S.view === 'chart' && canEdit(); b.classList.toggle('on', !!show); if (!show) return;
    const C2 = ['#111827', '#dc2626', '#2563eb', '#16a34a'];
    b.innerHTML = '<button data-ink="size" data-v="2" class="' + (S.ink.size === 2 ? 'on' : '') + '" aria-label="Thin"><i style="width:4px;height:4px"></i></button><button data-ink="size" data-v="4" class="' + (S.ink.size === 4 ? 'on' : '') + '" aria-label="Medium"><i style="width:8px;height:8px"></i></button><button data-ink="size" data-v="8" class="' + (S.ink.size === 8 ? 'on' : '') + '" aria-label="Thick"><i style="width:13px;height:13px"></i></button><span class="sep"></span>' +
      C2.map(c => '<button data-ink="color" data-v="' + c + '" class="' + (S.ink.color === c && !S.ink.erase ? 'on' : '') + '" aria-label="Colour"><i style="width:16px;height:16px;background:' + c + '"></i></button>').join('') + '<span class="sep"></span>' +
      '<button data-ink="erase" class="' + (S.ink.erase ? 'on' : '') + '" aria-label="Eraser"><i class="fas fa-eraser"></i></button><button data-ink="clear" aria-label="Clear all ink"><i class="fas fa-trash"></i></button><button data-ink="finger" class="' + (S.ink.on ? 'on' : '') + '" aria-label="Draw with finger or mouse" title="Draw with finger or mouse"><i class="fas fa-hand-pointer"></i></button><button data-ink="hide" aria-label="Hide pencil bar">✕</button>';
  }
  let ink = null, penTapAt = 0;
  const inPaper = e => { const p = e.target.closest && e.target.closest('.paper'); return p && !(e.target.closest('button')); };
  function toPaper(e, p) { const r = p.getBoundingClientRect(); return { x: +((e.clientX - r.left) / r.width * 800).toFixed(1), y: +((e.clientY - r.top) / r.width * 800).toFixed(1) }; }
  function inkDown(e) {
    if (S.view !== 'chart' || !canEdit() || !inPaper(e)) return; const pen = e.pointerType === 'pen';
    if (!pen && !S.ink.on) return; if (e.pointerType === 'mouse' && e.button !== 0) return;
    const p = $('#v-chart .paper'); const svg = $('.ink', p); if (!svg) return; clearTimeout(lp); lp = null;
    const erase = S.ink.erase || (pen && (e.buttons & 32)); if (pen && !S.ink.seen) { S.ink.seen = true; paintInkbar(); }
    ink = { p, svg, pts: [toPaper(e, p)], erase, x0: e.clientX, y0: e.clientY, moved: 0, pen, id: e.pointerId, erased: false, el: null };
    if (!erase) { const el = document.createElementNS('http://www.w3.org/2000/svg', 'polyline'); el.setAttribute('fill', 'none'); el.setAttribute('stroke', S.dark ? INK_DARK(S.ink.color) : S.ink.color); el.setAttribute('stroke-width', S.ink.size); el.setAttribute('stroke-linecap', 'round'); el.setAttribute('stroke-linejoin', 'round'); svg.appendChild(el); ink.el = el; }
  }
  function inkMove(e) {
    if (!ink || e.pointerId !== ink.id) return; const q = toPaper(e, ink.p); const last = ink.pts[ink.pts.length - 1];
    ink.moved = Math.max(ink.moved, Math.hypot(e.clientX - ink.x0, e.clientY - ink.y0)); if (ink.moved < 4) return;
    if (ink.erase) { const R = 14; const before = (S.cur.song.strokes || []).length; const keep = (S.cur.song.strokes || []).filter(st => !(st.points || []).some(pt => Math.hypot(pt.x - q.x, pt.y - q.y) < R)); if (keep.length !== before) { const fresh = !ink.erased; ink.erased = true; mutate(s => { s.strokes = keep; }, { noHist: !fresh }); } return; }
    if (Math.hypot(q.x - last.x, q.y - last.y) < 1.2) return; ink.pts.push(q); ink.el.setAttribute('points', ink.pts.map(pt => pt.x + ',' + pt.y).join(' ')); e.preventDefault && e.cancelable && e.preventDefault();
  }
  function inkUp(e) {
    if (!ink || e.pointerId !== ink.id) return; const g = ink; ink = null;
    if (g.moved < 4) {
      if (g.el) g.el.remove();
      if (g.pen) { penTapAt = Date.now(); const under = document.elementFromPoint(e.clientX, e.clientY); const bar = under && under.closest('.bar'); if (bar) { const sl = under.closest('.slot'); setSel(bar.dataset.bid, sl ? +sl.dataset.slot : 0); } }
      return;
    }
    if (g.erase) return;
    if (g.pts.length < 2) g.pts.push({ x: g.pts[0].x + 0.1, y: g.pts[0].y });
    const st = { points: g.pts, size: S.ink.size, color: S.ink.color };
    mutate(s => { s.strokes = (s.strokes || []).concat([st]); });
  }
  function bindInk() {
    document.addEventListener('pointerdown', inkDown, true); document.addEventListener('pointermove', inkMove, { passive: false }); document.addEventListener('pointerup', inkUp); document.addEventListener('pointercancel', inkUp);
    document.addEventListener('touchstart', e => { const t = e.touches[0]; if (t && t.touchType === 'stylus' && e.target.closest && e.target.closest('.paper') && !e.target.closest('button')) e.preventDefault(); }, { passive: false });
    document.addEventListener('pointerover', e => { if (e.pointerType === 'pen' && e.target.closest && e.target.closest('#v-chart')) $('#v-chart').classList.add('penhover'); });
    document.addEventListener('pointerout', e => { if (e.pointerType === 'pen' && !e.relatedTarget) $('#v-chart').classList.remove('penhover'); });
    window.addEventListener('resize', () => { applyWide(); });
  }

  /* ---- save / save as ---- */
  async function saveNow() {
    const c = S.cur; if (!c || !c.song) return;
    if (c.mode === 'draft') {
      saveDraftNow();
      if (S.user) { try { const id = await createSong(c.song); try { localStorage.removeItem(DRAFT_KEY); } catch (e) {} openCloud(id); toast('Saved to your library'); } catch (e) { toast(C.friendlyError(e)); } }
      else toast('Draft saved on this device. Sign in to keep it in the cloud.');
      return;
    }
    if (!canEdit()) { toast('View only: nothing to save.'); return; }
    if (c.dirty) { clearTimeout(c.timer); await flush(); }
    const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    toast(c.status === 'saved' || !c.dirty ? 'Saved ✓ ' + t : c.status === 'offline' ? 'Offline: will sync when you’re back' : 'Couldn’t save yet, retrying…');
  }
  function openSave() {
    const c = S.cur; if (!c || !c.song) return; const t = c.song.title || 'Untitled';
    $('#saveForm').innerHTML = '<div class="legend" style="padding:0 2px 8px">' + (c.mode === 'draft' ? 'This is a draft stored on this device.' : 'Cloud song. Changes save automatically.') + '</div><button class="btn" data-act="save">Save now</button><label>Save as a new song</label><input class="fld" id="saveAsTitle" value="' + esc(c.mode === 'cloud' ? t + ' (copy)' : t) + '">' +
      (S.user ? '<button class="btn alt" data-act="savecopy">Save to my library</button>' : '<button class="btn alt" data-goauth="1">Sign in to save to your library</button>') + '<button class="btn alt" data-act="download">Download as a file</button>';
    openSheet('#sheetSave');
  }
  async function saveCopy() {
    const c = S.cur; if (!c || !c.song || !S.user) return; const title = (($('#saveAsTitle') || {}).value || '').trim() || 'Untitled'; const song = clone(c.song); song.title = title;
    try { const id = await createSong(song); closeSheets(); openCloud(id); toast('Saved “' + title + '” to your library'); } catch (e) { toast(C.friendlyError(e)); }
  }
  function download() {
    const c = S.cur; if (!c || !c.song) return; const clean = C.ccsStrip(c.song); const name = ((clean.title || 'chart').replace(/[^\w\- ]+/g, '').trim() || 'chart') + '.json';
    const blob = new Blob([JSON.stringify(clean, null, 1)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); toast('Downloaded ' + name);
  }
  function openMore() { $('#moreActs').innerHTML = '<button data-act="save"><i class="fas fa-floppy-disk"></i><span>Save</span></button><button data-act="saveas"><i class="fas fa-copy"></i><span>Save as…</span></button>' + toolButtons().replace('<button data-act="saveas"><i class="fas fa-copy"></i><span>Save as…</span></button>', '') + '<button data-act="keys"><i class="fas fa-keyboard"></i><span>Chords</span></button>'; openSheet('#sheetMore'); }
  async function doAct(a) {
    if (a === 'autokeys') { S.autoKeys = !S.autoKeys; try { localStorage.setItem('ccs_autokeys', S.autoKeys ? '1' : '0'); } catch (e) {} $('#v-you').innerHTML = youHTML(); return; }
    if (a === 'save') { closeSheets(); saveNow(); }
    else if (a === 'saveas') { closeSheets(); setTimeout(openSave, 60); }
    else if (a === 'savecopy') saveCopy();
    else if (a === 'download') { closeSheets(); download(); }
    else if (a === 'more') openMore();
    else if (a === 'keys') { closeSheets(); openKeypad(); }
    else if (a === 'info') { closeSheets(); setTimeout(openInfo, 60); }
    else if (a === 'gig') { closeSheets(); if (window.__fl.gigOpen) window.__fl.gigOpen(); else toast('Gig mode is loading…'); }
    else if (a === 'props') { closeSheets(); if (!S.sel) { toast('Tap a bar first.'); return; } if (window.__fl.barProps) window.__fl.barProps(); }
    else if (a === 'ink') { S.ink.on = !S.ink.on; if (S.ink.on) S.ink.seen = true; closeSheets(); render(); toast(S.ink.on ? 'Pencil: draw with finger or mouse too. Pencil always draws.' : 'Finger drawing off. Pencil still draws.'); }
    else if (a === 'midi') { closeSheets(); await midiSet(!S.midi.on); }
  }

  /* ------------------------------------------------------------ views + events */
  function showView(v) {
    S.view = v; $$('.view').forEach(e => e.classList.toggle('on', e.id === 'v-' + v));
    $$('#tabs button').forEach((b, i) => { const on = b.dataset.v === v; if (on) { b.setAttribute('aria-current', 'page'); $('#tabInd').style.transform = 'translateX(' + (i * 100) + '%)'; } else b.removeAttribute('aria-current'); });
    if (v === 'lib') $('#v-lib').innerHTML = libHTML(false);
    if (v === 'set') { if (window.__fl.onSetlistView) window.__fl.onSetlistView(); else $('#v-set').innerHTML = soonHTML('Setlists', 'S4', 'Loading…'); }
    if (v === 'you') $('#v-you').innerHTML = youHTML();
    $('#kbBtn').style.display = (v === 'chart' && S.cur && S.cur.song && canEdit()) ? '' : 'none';
  }
  function selectBar(bid, slot) {
    S.sel = bid; S.slot = slot || 0; S.typing = false; render();
    const el = $('.bar[data-bid="' + CSS.escape(bid) + '"]'); if (!el) return;
    $$('.bartools').forEach(x => x.remove());
    ensureVisible();
    if (!canEdit() || S.dock || document.body.classList.contains('wide')) return;
    const bt = document.createElement('div'); bt.className = 'bartools';
    bt.innerHTML = '<button data-op="left" aria-label="Move left">←</button><button data-op="right" aria-label="Move right">→</button><button data-op="copy" aria-label="Copy"><i class="fas fa-copy"></i></button><button data-op="cut" aria-label="Cut"><i class="fas fa-scissors"></i></button><button data-op="more" aria-label="More">⋯</button>';
    const row = el.parentElement, idx = [...row.children].indexOf(el);
    if (idx === 0) bt.style.left = '0'; else if (idx === row.children.length - 1) bt.style.right = '0'; else { bt.style.left = el.offsetLeft + el.offsetWidth / 2 + 'px'; bt.style.transform = 'translateX(-50%)'; }
    row.appendChild(bt); buzz(6);
  }
  function openBarSheet() {
    const sb = selBar(); if (!sb) return; $('#sbT').textContent = 'Bar ' + (allBids().indexOf(S.sel) + 1);
    const A = [['keys', 'Chords', '<i class="fas fa-keyboard"></i>'], ['copy', 'Copy', '<i class="fas fa-copy"></i>'], ['cut', 'Cut', '<i class="fas fa-scissors"></i>'], ['paste-after', 'Paste after', '<i class="fas fa-paste"></i>'], ['paste-before', 'Paste before', '<i class="fas fa-paste"></i>'], ['insert-after', 'Insert after', '<i class="fas fa-plus"></i>'], ['insert-before', 'Insert before', '<i class="fas fa-plus"></i>'], ['delete', 'Delete', '<i class="fas fa-trash"></i>']];
    $('#barActions').innerHTML = A.map(a => '<button data-op="' + a[0] + '"' + (a[0] === 'delete' ? ' class="d"' : '') + '>' + a[2] + '<span>' + a[1] + '</span></button>').join(''); openSheet('#sheetBar');
  }
  function openInfo() {
    const s = S.cur && S.cur.song; if (!s) return; if (!canEdit()) { toast('View only: you can’t edit this song.'); return; }
    const F = (k, label, v, extra) => '<label>' + label + '</label><input class="fld" data-f="' + k + '" value="' + esc(v) + '" ' + (extra || '') + '>';
    $('#infoForm').innerHTML = F('title', 'Title', s.title) + F('artist', 'Artist', s.artist) + F('key', 'Key', s.key) + F('tempo', 'Tempo (BPM)', s.tempo, 'inputmode="numeric"') + F('timeSignature', 'Time signature', s.timeSignature) + F('capo', 'Capo', s.capo || 0, 'inputmode="numeric"') +
      '<label>Default bars per line (new lines)</label><div class="chiprow">' + [2, 3, 4, 5, 6, 8].map(n => '<button data-bpl="' + n + '"' + ((s.barsPerLine || 4) === n ? ' class="on"' : '') + '>' + n + '</button>').join('') + '</div>' +
      '<label>Transpose (changes the chords)</label><div class="rowline" style="border:0"><button class="mini-btn" data-tr="-1" style="flex:1">− semitone</button><b style="min-width:54px;text-align:center" id="trKey">' + esc(s.key || '–') + '</b><button class="mini-btn" data-tr="1" style="flex:1">+ semitone</button></div>' +
      '<button class="btn" data-k="close" style="margin-top:14px">Done</button>';
    openSheet('#sheetInfo');
  }
  function transposeSong(steps) {
    const M = window.CCSM; if (!M) return;
    mutate(s => { const nk = M.ccsTransposeKey(s.key, steps); const fl = s.key ? M.ccsKeyFlats(nk) : undefined; s.key = s.key ? nk : s.key; s.sections.forEach(sec => sec.lines.forEach(l => l.forEach(b => { b.slots = b.slots.map(x => M.transposeChordString(x, steps, fl)); }))); });
    const t = $('#trKey'); if (t && S.cur && S.cur.song) t.textContent = S.cur.song.key || '–'; const kf = $('#infoForm [data-f=key]'); if (kf && S.cur) kf.value = S.cur.song.key || '';
  }
  function openSecSheet(si) {
    const sec = S.cur && S.cur.song && S.cur.song.sections[si]; if (!sec) return; if (!canEdit()) { toast('View only: you can’t edit this song.'); return; }
    $('#ssT').textContent = 'Section';
    $('#secForm').innerHTML = '<label>Name</label><input class="fld" data-secname="' + si + '" value="' + esc(sec.name) + '"><button class="btn alt" data-secop="dup" data-si="' + si + '">Duplicate section</button><button class="btn alt" data-secop="up" data-si="' + si + '">Move up</button><button class="btn alt" data-secop="down" data-si="' + si + '">Move down</button><button class="btn" style="background:#fee2e2;color:var(--danger)" data-secop="del" data-si="' + si + '">Delete section</button>';
    openSheet('#sheetSec');
  }
  function openLibSheet(id) { if (window.__fl.libSheet) window.__fl.libSheet(id); }
  const HOOKS = [];
  let confirmFn = null;
  function ask(msg, yes) { const t = $('#toast'); confirmFn = yes; $('#slT').textContent = msg; $('#libActions').innerHTML = '<button data-lo="no"><i class="fas fa-xmark"></i><span>Cancel</span></button><span></span><button class="d" data-lo="yes"><i class="fas fa-check"></i><span>Yes</span></button>'; openSheet('#sheetLib'); }

  document.addEventListener('click', async e => {
    const t = e.target.closest('button,.bar,.scrim,a,[data-sec]'); if (!t) return;
    if (t.id === 'scrim') { closeSheets(); return; }
    if (t.tagName === 'A') return;
    const d = t.dataset;
    for (const hk of HOOKS) { try { if (hk(e, t, d)) return; } catch (x) { console.error(x); } }
    if (d.v) { showView(d.v); buzz(6); return; }
    if (t.id === 'undoBtn') { undo(); return; } if (t.id === 'redoBtn') { redo(); return; }
    if (d.act) { doAct(d.act); return; }
    if (t.id === 'kbBtn') { openKeypad(); return; }
    if (d.ink) {
      if (d.ink === 'size') S.ink.size = +d.v; else if (d.ink === 'color') { S.ink.color = d.v; S.ink.erase = false; } else if (d.ink === 'erase') S.ink.erase = !S.ink.erase;
      else if (d.ink === 'clear') { mutate(s => { if (!(s.strokes || []).length) return false; s.strokes = []; }); }
      else if (d.ink === 'finger') { S.ink.on = !S.ink.on; render(); toast(S.ink.on ? 'Drawing with finger or mouse on' : 'Finger drawing off'); }
      else if (d.ink === 'hide') { S.ink.on = false; S.ink.seen = false; render(); }
      paintInkbar(); return;
    }
    if (d.tr) { transposeSong(+d.tr); return; }
    if (d.bpl) { const n = +d.bpl; mutate(s => { s.barsPerLine = n; }); $$('#infoForm [data-bpl]').forEach(b => b.classList.toggle('on', +b.dataset.bpl === n)); return; }
    if (d.lb) { const si = +d.si, li = +d.li; if (d.lb === '+') setLineCount(si, li, 1); else if (d.lb === '-') setLineCount(si, li, -1); else if (window.__fl.lineSheet) window.__fl.lineSheet(si, li); return; }
    if (d.sb) { const ms = e.target.closest('[data-ms]'); setSel(d.sb, ms ? +ms.dataset.ms : 0, true); return; }
    if (t.id === 'hTitle' || t.closest('#hTitle')) return;
    if (d.sec != null) { openSecSheet(+d.sec); return; }
    if (d.addline != null) { addLine(+d.addline); return; }
    if (d.addsec) { addSection(); return; }
    if (t.classList.contains('bar')) { if (Date.now() - penTapAt < 600) return; const sl = e.target.closest('.slot'); if (canEdit() && S.autoKeys && !document.body.classList.contains('wide') && !S.dock) openDock(); selectBar(t.dataset.bid, sl ? +sl.dataset.slot : 0); return; }
    if (d.op) { if (d.op === 'more') { openBarSheet(); return; } if (d.op === 'keys') { closeSheets(); setTimeout(openKeypad, 120); return; } const was = $('#sheetBar').classList.contains('on'); barOp(d.op); if (was) closeSheets(); if (S.sel) selectBar(S.sel, S.slot); return; }
    if (d.r != null && t.closest('.kp')) { S.kp = { root: d.r, q: S.kp.q && S.kp.root ? S.kp.q : '', bass: '' }; applyKp(); return; }
    if (d.q != null && t.classList.contains('q') && t.closest('.kp')) { if (!S.kp.root) { toast('Pick a root note first.'); return; } S.kp.q = d.q; applyKp(); return; }
    if (d.b != null && t.closest('.kp')) { if (!S.kp.root) { toast('Pick a root note first.'); return; } S.kp.bass = d.b; applyKp(); return; }
    if (d.sl != null) { S.slot = +d.sl; S.typing = false; render(); return; }
    if (d.addslot) { const p = selBar(); if (p) { mutate(s => { const q = locate(s, S.sel); s.sections[q.si].lines[q.li][q.bi].slots.push(''); }); S.slot = (selBar().bar.slots.length - 1); S.typing = false; render(); } return; }
    if (d.delslot) { const p = selBar(); if (p && p.bar.slots.length > 1) { mutate(s => { const q = locate(s, S.sel); s.sections[q.si].lines[q.li][q.bi].slots.splice(S.slot, 1); }); S.slot = Math.max(0, Math.min(S.slot, selBar().bar.slots.length - 1)); S.typing = false; render(); } return; }
    if (d.k) {
      if (d.k === 'close') { closeSheets(); closeDock(); }
      else if (d.k === 'clear') { if (S.sel) { S.typing = false; setSlotText(S.sel, S.slot, ''); } }
      else if (d.k === 'flat') { S.flat = !S.flat; paintKp(); toast(S.flat ? 'Showing flats' : 'Showing sharps'); }
      else if (d.k === 'bassmode') { S.bassMode = !S.bassMode; paintKp(); }
      else if (d.k === 'same') { const ids = allBids(), i = ids.indexOf(S.sel); let prev = ''; const song = S.cur.song; if (S.slot > 0) { const sb = selBar(); prev = slotsOf(sb.bar)[S.slot - 1] || ''; } else if (i > 0) { const p = locate(song, ids[i - 1]); const slots = slotsOf(song.sections[p.si].lines[p.li][p.bi]); prev = slots[slots.length - 1] || ''; } if (prev) { S.typing = false; setSlotText(S.sel, S.slot, prev); } else toast('No previous chord to repeat.'); }
      else if (d.k === 'type') { S.typeMode = !S.typeMode; paintKp(); if (S.typeMode) setTimeout(() => { const t = $('#kpText'); if (t) { t.focus(); t.select(); } }, 60); }
      else if (d.k === 'next') moveBar(1, true); else if (d.k === 'prev') moveBar(-1);
      return;
    }
    if (d.secop) { const si = +d.si; if (d.secop === 'del') { if ((S.cur.song.sections.length) <= 1) { toast('A song needs at least one section.'); return; } mutate(s => { s.sections.splice(si, 1); }); }
      else if (d.secop === 'dup') mutate(s => { const cp = clone(s.sections[si]); cp.id = Date.now(); cp.name = cp.name + ' (copy)'; cp.lines.forEach(l => l.forEach(b => { delete b.bid; })); s.sections.splice(si + 1, 0, cp); });
      else if (d.secop === 'up') { if (si > 0) mutate(s => { const x = s.sections.splice(si, 1)[0]; s.sections.splice(si - 1, 0, x); }); }
      else if (d.secop === 'down') mutate(s => { if (si < s.sections.length - 1) { const x = s.sections.splice(si, 1)[0]; s.sections.splice(si + 1, 0, x); } else return false; });
      closeSheets(); return; }
    if (d.am) { S.authMode = d.am; S.authErr = ''; S.authInfo = ''; paintAuth(); return; }
    if (t.id === 'pwEye') { const i = $('#af-pw'); const show = i.type === 'password'; i.type = show ? 'text' : 'password'; t.setAttribute('aria-pressed', show); t.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); t.firstElementChild.className = 'fas ' + (show ? 'fa-eye-slash' : 'fa-eye'); return; }
    if (t.id === 'gBtn') { googleSignIn(); return; }
    if (t.id === 'guestBtn') { S.guest = true; S.authForce = false; try { localStorage.setItem('ccs_guest', '1'); } catch (x) {} paintAuth(); if (!S.cur) openDraft(); showView('chart'); return; }
    if (d.goauth) { S.authForce = true; S.authMode = 'signin'; paintAuth(); return; }
    if (d.signout) { try { await fb().signOut(fb().auth); } catch (x) { toast(C.friendlyError(x)); } return; }
    if (d.lm) { openLibSheet(d.lm); return; }
    if (d.newsong) { if (window.__fl.newSong) { window.__fl.newSong(); return; } try { const id = await createSong(C.getFreshSong()); openCloud(id); toast('New song created'); } catch (x) { toast(C.friendlyError(x)); } return; }
    if (d.draft) { openDraft(); return; }
    if (d.song) { openCloud(d.song); return; }
    if (d.filter) { S.filter = d.filter; paintLists(); return; }
    if (d.accept) { acceptInvite(d.accept); return; }
    if (d.decline) { declineInvite(d.decline); return; }
    if (d.lo) { const id = d.id; if (d.lo === 'open') { closeSheets(); openCloud(id); } else if (d.lo === 'del') ask('Delete this song for everyone?', async () => { try { await deleteSong(id); toast('Song deleted'); } catch (x) { toast(C.friendlyError(x)); } }); else if (d.lo === 'leave') ask('Leave this shared song?', async () => { try { await leaveSong(id); toast('You left the song'); } catch (x) { toast(C.friendlyError(x)); } }); else if (d.lo === 'yes') { const fn = confirmFn; confirmFn = null; closeSheets(); fn && fn(); } else closeSheets(); return; }
  });
  document.addEventListener('submit', e => { if (e.target.id === 'authForm') submitAuth(e); });
  document.addEventListener('change', e => {
    const t = e.target; if (t.id === 'sortSel') { S.sort = t.value; try { localStorage.setItem('ccs_sort', S.sort); } catch (x) {} paintLists(); return; }
    if (!t.dataset) return;
    if (t.dataset.fld) { const k = t.dataset.fld; mutate(s => { s[k] = k === 'title' ? t.value.toUpperCase() : t.value; }); }
    else if (t.dataset.secname != null) { const si = +t.dataset.secname; mutate(s => { if (s.sections[si]) s.sections[si].name = t.value; }); }
  });
  document.addEventListener('keydown', e => {
    if (e.target.id === 'kpText') { if (e.key === 'Enter' || e.key === ' ' && e.target.value.trim()) { e.preventDefault(); moveBar(1, true); setTimeout(() => { const t = $('#kpText'); if (t) { t.value = ''; t.focus(); } }, 30); } }
    else if (e.target.matches && e.target.matches('.h1in,.artin,.secin') && e.key === 'Enter') { e.target.blur(); }
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'q') { S.query = t.value; const pos = t.selectionStart; paintLists(); const q = $('#q'); if (q) { q.focus(); q.setSelectionRange(pos, pos); } return; }
    if (t.id === 'kpText') { const v = t.value.replace(/[^A-Za-z0-9#♯♭\/()+\-. ]/g, '').replace(/♯/g, '#').replace(/♭/g, 'b'); if (!S.sel) return; const first = !S.typing; let w = v.trim(); if (w && !S.typing) w = w[0].toUpperCase() + w.slice(1); S.typingInput = true; setSlotText(S.sel, S.slot, w, !first); S.typing = true; S.typingInput = false; return; }
    if (t.dataset && t.dataset.f) { const k = t.dataset.f; mutate(s => { s[k] = k === 'capo' ? (Number(t.value) || 0) : t.value; }, { noHist: false }); return; }
    return;
  });
  // long-press / right-click: bar actions sheet on the chart, options sheet in the library
  let lp = null, sx = 0, sy = 0;
  document.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; const b = e.target.closest('.bar'), it = e.target.closest('.item[data-song]'); if (b || it) lp = setTimeout(() => { lp = null; buzz(22); if (b) { selectBar(b.dataset.bid, 0); openBarSheet(); } else openLibSheet(it.dataset.song); }, 480); });
  document.addEventListener('pointermove', e => { if (lp && (Math.abs(e.clientX - sx) > 10 || Math.abs(e.clientY - sy) > 10)) { clearTimeout(lp); lp = null; } });
  ['pointerup', 'pointercancel'].forEach(n => document.addEventListener(n, () => { clearTimeout(lp); lp = null; }));
  document.addEventListener('contextmenu', e => { const b = e.target.closest('.bar'), it = e.target.closest('.item[data-song]'); if (b) { e.preventDefault(); selectBar(b.dataset.bid, 0); openBarSheet(); } else if (it) { e.preventDefault(); openLibSheet(it.dataset.song); } });
  document.addEventListener('keydown', onKey);
  window.addEventListener('beforeunload', () => saveDraftNow());
  bindInk();
  window.addEventListener('online', () => { const c = S.cur; if (c && c.dirty) flush(); });

  /* ------------------------------------------------------------ boot */
  function boot() {
    try { S.guest = localStorage.getItem('ccs_guest') === '1'; } catch (e) {}
    try { S.autoKeys = localStorage.getItem('ccs_autokeys') !== '0'; } catch (e) {} document.body.classList.toggle('wide', isWide()); openDraft(); showView('chart'); paintAuth();
    try { matchMedia('(orientation:landscape)').addEventListener('change', applyWide); } catch (e) {}
    let started = false;
    const start = () => {
      if (started) return; started = true;
      const f = fb();
      if (!f) { S.auth = 'out'; S.authErr = 'Can’t reach the sign-in service right now. You can still use a draft on this device.'; paintAuth(); return; }
      const timer = setTimeout(() => { if (S.auth === 'loading') { S.auth = 'out'; paintAuth(); } }, 6000);
      authUnsub = f.onAuthStateChanged(f.auth, u => { clearTimeout(timer); onAuth(u); });
    };
    if (window.ccsFb || window.ccsFbFailed) start(); else { window.addEventListener('ccsfb', start, { once: true }); setTimeout(start, 6500); }
  }
  window.__ccsFacelift = { S, VERSION };
  window.__fl = Object.assign(window.__fl || {}, { S, C, VERSION, $, $$, esc, toast, openSheet, closeSheets, render, paintLists, paintTools, canEdit, mutate, locate, emptyBar, allBids, setSel, selBar, fmtChord, openCloud, openDraft, showView, createSong, flush, clone, tsMs, ago, slotsOf, buzz, HOOKS, youHTML,  setLineCount, saveNow, openInfo });
  boot();
})();

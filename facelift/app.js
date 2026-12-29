/* Chord Chart Studio · Facelift  (stages S1 + S2: sign-in, cloud library, real chart view and editing)
   Reads and writes the same Firebase songs as Classic; see ccs-core.js for the shared data code. */
(function () {
  'use strict';
  const C = window.CCS;
  const VERSION = '12.0.0-alpha.10H';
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

  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const S = {
    auth: 'loading', user: null, guest: false, authMode: 'signin', authErr: '', authInfo: '', authBusy: false,
    songs: [], invites: [], libErr: '', libLoading: false, query: '', filter: 'all',
    view: 'chart', sel: null, slot: 0, clip: null, hist: [], fut: [], flat: false, kp: { root: '', q: '', bass: '' },
    libView: (function () { try { return localStorage.getItem('ccs_libview') === 'tiles' ? 'tiles' : 'details'; } catch (e) { return 'details'; } })(), preview: false, cur: null, dark: false, sort: (function () { try { return localStorage.getItem('ccs_sort') || 'recent'; } catch (e) { return 'recent'; } })(), dock: false, dockFull: (function () { try { return localStorage.getItem('ccs_dockfull') === '1'; } catch (e) { return false; } })(), dockTab: 'keys', anchor: null, rangeMode: false, selKind: 'bars', keepAnchor: false, lineTools: null, typing: false, bassMode: false, typeMode: false, autoKeys: true,
    ink: { on: false, seen: false, color: 'auto', size: 4, erase: false, min: lsGet('ccs_inkmin') === '1', mode: lsGet('ccs_inkmode') === 'type' ? 'type' : 'free' }, midi: { on: false, name: '', status: 'off' }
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
  function resetDraft() { const c = S.cur; if (c && c.mode === 'draft') { clearTimeout(c.timer); S.cur = null; } try { localStorage.removeItem(DRAFT_KEY); } catch (e) {} if (!S.cur) { openDraft(); } paintLists(); }
  function saveDraftNow() { const c = S.cur; if (!c || c.mode !== 'draft' || !c.song) return; try { localStorage.setItem(DRAFT_KEY, JSON.stringify(C.ccsStrip(c.song))); } catch (e) {} }
  /* the songs in the list the song was opened from, in screen order (for swiping to the next / previous song in Preview) */
  function pvListFrom(view) { const v = $('#v-' + view); const out = []; if (v) v.querySelectorAll('[data-song], [data-sl="song"][data-sid]').forEach(e => { const k = e.dataset.song || e.dataset.sid; if (k && out.indexOf(k) < 0) out.push(k); }); return out; }
  function openSaved(id) { S.pvFrom = (S.view === 'set' ? 'set' : 'lib'); if (S.view === 'set' || S.view === 'lib') S.pvList = pvListFrom(S.view); openCloud(id); try { if (String(window.CCSSET.get().openMode || 'preview') === 'preview') setPreview(true); } catch (e) {} }
  function openCloud(id, keepPreview) {
    const f = fb(); if (!f) return; if (S.preview && !keepPreview) setPreview(false);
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
  /* beat model: bar.pos[k] = where slot k starts, in beats from the bar start (0 = beat 1, 1.5 = the & of 2). No pos = slots split the bar evenly. */
  /* Time signature model: song.timeSignature is the meter at bar 1; a bar's own timeSignature is a change that lasts until the next change. */
  function tsMapOf(song) {
    const m = new Map(); let cur = String((song && song.timeSignature) || '4/4'), first = true;
    ((song && song.sections) || []).forEach(sec => (sec.lines || []).forEach(l => l.forEach(b => { let show = false; if (b.timeSignature && b.timeSignature !== cur) { cur = String(b.timeSignature); show = true; } if (first) { show = true; first = false; } m.set(b.bid, { ts: cur, show }); })));
    return m;
  }
  const tsMark = e => { const m = String(e.ts).split('/'); return '<span class="ts" data-tsedit="1" role="button" aria-label="Time signature ' + esc(e.ts) + ', tap to change"><b>' + esc(m[0] || '') + '</b><b>' + esc(m[1] || '') + '</b></span>'; };
  const beatsOf = b => { const te = b && S.ts && S.ts.get(b.bid); const ts = String(te ? te.ts : ((b && b.timeSignature) || (S.cur && S.cur.song && S.cur.song.timeSignature) || '4/4')); const n = parseInt(ts, 10); return n > 0 && n <= 16 ? n : 4; };
  const hasPos = b => Array.isArray(b.pos) && b.pos.some(v => v != null);
  const slotFrac = (b, k, n) => { const v = b.pos && b.pos[k]; return v != null ? Math.max(0, Math.min(0.97, v / beatsOf(b))) : k / n; };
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
  /* ---- selection (bars, ranges, lines) + operations ---- */
  const flatBars = song => { const o = []; song.sections.forEach((sc, si) => sc.lines.forEach((l, li) => l.forEach((b, bi) => o.push({ bid: b.bid, si, li, bi })))); return o; };
  function rangeIds(song) {
    song = song || (S.cur && S.cur.song); if (!song || !S.sel) return [];
    const fl = flatBars(song); const ix = bid => fl.findIndex(x => x.bid === bid);
    const b = ix(S.sel); if (b < 0) return []; let a = S.anchor ? ix(S.anchor) : b; if (a < 0) a = b;
    const lo = Math.min(a, b), hi = Math.max(a, b);
    if (S.selKind === 'lines') { const f0 = fl[lo], f1 = fl[hi]; return fl.filter(x => (x.si > f0.si || (x.si === f0.si && x.li >= f0.li)) && (x.si < f1.si || (x.si === f1.si && x.li <= f1.li))).map(x => x.bid); }
    return fl.slice(lo, hi + 1).map(x => x.bid);
  }
  function selSummary() {
    const sb = selBar(); if (!sb) return { label: 'Tap a bar', n: 0 };
    const song = S.cur.song, fl = flatBars(song), ids = rangeIds();
    if (S.selKind === 'lines') {
      const keys = []; song.sections.forEach((sc, si) => sc.lines.forEach((l, li) => keys.push(si + '.' + li)));
      const set = new Set(ids.map(id => { const x = fl.find(y => y.bid === id); return x ? x.si + '.' + x.li : ''; }));
      const nums = [...set].map(k => keys.indexOf(k) + 1).filter(Boolean).sort((a, b) => a - b);
      return { label: nums.length > 1 ? 'Lines ' + nums[0] + '–' + nums[nums.length - 1] : 'Line ' + nums[0], n: nums.length, lines: true };
    }
    const ix = ids.map(id => fl.findIndex(x => x.bid === id)).filter(i => i >= 0), lo = Math.min(...ix), hi = Math.max(...ix);
    return { label: ix.length > 1 ? 'Bars ' + (lo + 1) + '–' + (hi + 1) + ' · ' + ix.length : 'Bar ' + (lo + 1), n: ix.length };
  }
  const stripBid = b => { const c = clone(b); delete c.bid; return c; };
  /* after bars are added/removed/pasted: the last bar of a line closes it, and a plain line between two bars is stored once (same as Classic) */
  function fixEnds(s) {
    s.sections.forEach(sc => sc.lines.forEach(l => { const n = l.length; if (!n) return;
      for (let i = 0; i < n - 1; i++) if (l[i].rightBar === '|' && (!l[i + 1].leftBar || l[i + 1].leftBar === '|')) l[i].rightBar = '';
      if (!l[n - 1].rightBar) l[n - 1].rightBar = '|'; }));
  }
  function cleanup(s) {
    s.sections.forEach(sc => { sc.lines = sc.lines.filter(l => l.length); }); s.sections = s.sections.filter(sc => sc.lines.length);
    if (!s.sections.length) s.sections = [{ id: Date.now(), name: 'Section 1', lines: [Array.from({ length: Math.max(1, Math.min(8, s.barsPerLine || 4)) }, emptyBar)] }];
    fixEnds(s);
  }
  function buildClip(song, idset, kind) {
    const rows = [];
    song.sections.forEach(sc => sc.lines.forEach(l => { if (kind === 'lines') { if (l.some(b => idset.has(b.bid))) rows.push(l.map(stripBid)); } else { const r = l.filter(b => idset.has(b.bid)).map(stripBid); if (r.length) rows.push(r); } }));
    return { kind, rows };
  }
  const clipText = c => { if (!c) return 'empty'; const n = c.rows.reduce((a, r) => a + r.length, 0); return c.kind === 'lines' ? c.rows.length + ' line' + (c.rows.length === 1 ? '' : 's') : n + ' bar' + (n === 1 ? '' : 's'); };
  /* change how many equal positions a bar has, keeping every chord at the same moment in time where it can */
  function regrid(old, n) {
    const L = old.length, nw = Array.from({ length: n }, () => '');
    if (n % L === 0) { old.forEach((c, i) => { nw[i * (n / L)] = c || ''; }); return nw; }
    old.forEach((c, i) => { if (!c) return; let k = Math.min(n - 1, Math.floor(i * n / L)); while (k < n && nw[k]) k++; if (k >= n) k = nw.indexOf(''); if (k >= 0) nw[k] = c; });
    return nw;
  }
  function selOp(op, clipOv) {
    const c = S.cur; if (!c || !c.song || !S.sel) { toast('Tap a bar first.'); return false; }
    if (!canEdit()) { toast('View only: you can’t edit this song.'); return false; }
    const ids = rangeIds(); const idset = new Set(ids); const kind = S.selKind;
    if (!ids.length) return false;
    if (op === 'copy' || op === 'cut') {
      S.clip = buildClip(c.song, idset, kind); toast((op === 'cut' ? 'Cut ' : 'Copied ') + clipText(S.clip));
      if (op === 'copy') { paintTools(); paintKp(); return true; }
      op = 'delete';
    }
    if (/^sub(1|2|3|4|6|8|12|16)$/.test(op)) {
      const n = +op.slice(3); mutate(s => { s.sections.forEach(sc => sc.lines.forEach(l => l.forEach(b => { if (!idset.has(b.bid)) return; b.slots = regrid(b.slots && b.slots.length ? b.slots : [''], n); }))); });
      S.slot = 0; S.typing = false; toast(n === 1 ? 'One chord per bar' : n + ' positions per bar'); render(); return true;
    }
    if (op === 'dup') { clipOv = buildClip(c.song, idset, kind); op = 'paste-after'; }
    const clip = clipOv || S.clip;
    if (op.indexOf('paste') === 0 && !clip) { toast('Nothing copied yet.'); return false; }
    const fl0 = flatBars(c.song); const idx0 = Math.max(0, fl0.findIndex(x => idset.has(x.bid)));
    const ok = mutate(s => {
      const pos = []; s.sections.forEach((sc, si) => sc.lines.forEach((l, li) => l.forEach((b, bi) => { if (idset.has(b.bid)) pos.push({ si, li, bi }); })));
      const refs = []; s.sections.forEach((sc, si) => sc.lines.forEach((l, li) => { if (l.some(b => idset.has(b.bid))) refs.push({ si, li }); }));
      const first = pos[0], last = pos[pos.length - 1]; if (!first) return false;
      const firstLine = s.sections[first.si].lines[first.li];
      const tb = p => s.sections[p.si].lines[p.li][p.bi];
      const removeBars = () => s.sections.forEach(sc => sc.lines.forEach(l => { for (let i = l.length - 1; i >= 0; i--) if (idset.has(l[i].bid)) l.splice(i, 1); }));
      if (op === 'delete') {
        if (kind === 'lines') refs.slice().reverse().forEach(r => s.sections[r.si].lines.splice(r.li, 1)); else removeBars();
        cleanup(s); return;
      }
      if (op === 'clear') { s.sections.forEach(sc => sc.lines.forEach(l => l.forEach(b => { if (idset.has(b.bid)) b.slots = (b.slots || ['']).map(() => ''); }))); return; }
      if (op === 'paste-before' || op === 'paste-after' || op === 'paste-replace') {
        if (clip.kind === 'lines' || kind === 'lines') {
          const rows = clip.kind === 'lines' ? clip.rows.map(r => r.map(clone)) : [clip.rows.reduce((a, r) => a.concat(r), []).map(clone)];
          const fr = refs[0], lr = refs[refs.length - 1];
          if (op === 'paste-replace') { refs.slice().reverse().forEach(r => s.sections[r.si].lines.splice(r.li, 1)); s.sections[fr.si].lines.splice(fr.li, 0, ...rows); }
          else if (op === 'paste-before') s.sections[fr.si].lines.splice(fr.li, 0, ...rows);
          else s.sections[lr.si].lines.splice(lr.li + 1, 0, ...rows);
          cleanup(s); return;
        }
        const rows = clip.rows.map(r => r.map(clone)); let line, at;
        if (op === 'paste-replace') { removeBars(); line = firstLine; at = first.bi; }
        else if (op === 'paste-before') { line = firstLine; at = first.bi; }
        else { line = s.sections[last.si].lines[last.li]; at = last.bi + 1; }
        line.splice(at, 0, ...rows[0]);
        if (rows.length > 1) { const sc = s.sections[(op === 'paste-after' ? last : first).si]; sc.lines.splice(sc.lines.indexOf(line) + 1, 0, ...rows.slice(1)); }
        cleanup(s); return;
      }
      if (op === 'insert-before' || op === 'insert-after') {
        if (kind === 'lines') { const r = op === 'insert-before' ? refs[0] : refs[refs.length - 1]; const ln = s.sections[r.si].lines[r.li]; s.sections[r.si].lines.splice(op === 'insert-before' ? r.li : r.li + 1, 0, Array.from({ length: ln.length }, emptyBar)); }
        else if (op === 'insert-before') firstLine.splice(first.bi, 0, emptyBar()); else s.sections[last.si].lines[last.li].splice(last.bi + 1, 0, emptyBar());
        fixEnds(s); return;
      }
      if (op === 'left' || op === 'right') {
        if (first.si !== last.si || first.li !== last.li) { toast('Select bars from one line to move them.'); return false; }
        const i0 = first.bi, i1 = last.bi;
        if (op === 'left') { if (i0 === 0) return false; const x = firstLine.splice(i0 - 1, 1)[0]; firstLine.splice(i1, 0, x); }
        else { if (i1 >= firstLine.length - 1) return false; const x = firstLine.splice(i1 + 1, 1)[0]; firstLine.splice(i0, 0, x); }
        return;
      }
      if (op === 'up' || op === 'down') {
        const fr = refs[0], lr = refs[refs.length - 1];
        if (fr.si !== lr.si) { toast('Select lines from one section to move them.'); return false; }
        const sc = s.sections[fr.si]; const cnt = lr.li - fr.li + 1; const total = sc.lines.length; const blk = sc.lines.splice(fr.li, cnt);
        if (op === 'up') { if (fr.li > 0) sc.lines.splice(fr.li - 1, 0, ...blk); else if (fr.si > 0) s.sections[fr.si - 1].lines.push(...blk); else return false; }
        else { if (lr.li < total - 1) sc.lines.splice(fr.li + 1, 0, ...blk); else if (fr.si < s.sections.length - 1) s.sections[fr.si + 1].lines.unshift(...blk); else return false; }
        cleanup(s); return;
      }
      if (op === 'rep-start') { const b = tb(first); b.leftBar = b.leftBar === '|:' ? '|' : '|:'; return; }
      if (op === 'rep-end') { const b = tb(last); if (b.rightBar === ':|') { b.rightBar = ''; delete b.repeatCount; } else b.rightBar = ':|'; return; }
      if (op === 'dbl') { const b = tb(last); b.rightBar = b.rightBar === '||' ? '' : '||'; if (b.rightBar !== ':|') delete b.repeatCount; return; }
      if (op === 'plain') { s.sections.forEach(sc => sc.lines.forEach(l => l.forEach(b => { if (idset.has(b.bid)) { b.leftBar = '|'; b.rightBar = ''; delete b.repeatCount; } }))); return; }
      return false;
    });
    const ids2 = allBids();
    if (!ids2.includes(S.sel)) { S.sel = ids2[Math.min(idx0, ids2.length - 1)] || null; S.slot = 0; }
    if (S.anchor && !ids2.includes(S.anchor)) S.anchor = null;
    if (op === 'delete' || op === 'paste-replace') { S.anchor = null; if (op === 'delete') S.rangeMode = false; }
    if (ok) render();
    return ok;
  }
  const barOp = op => selOp(op);
  function toggleRange() {
    if (!S.sel) { toast('Tap a bar first.'); return; }
    S.rangeMode = !S.rangeMode;
    if (S.rangeMode) { if (!S.anchor) S.anchor = S.sel; if (S.dock) closeDock(); toast(S.selKind === 'lines' ? 'Tap the last line you want' : 'Tap the last bar you want'); }
    render();
  }
  function extendRange(bid) { if (!S.anchor) S.anchor = S.sel; S.sel = bid; S.slot = 0; S.typing = false; render(); ensureVisible(); }
  function selectGroup(op) {
    const c = S.cur; if (!c || !c.song) return;
    if (op === 'desel' || op === 'kind-bars') { S.anchor = null; S.selKind = 'bars'; S.rangeMode = false; render(); return; }
    const p = selBar(); if (!p) { toast('Tap a bar first.'); return; }
    if (op === 'sel-line' || op === 'kind-lines') { S.selKind = 'lines'; S.anchor = null; }
    else if (op === 'sel-sec') { const sc = c.song.sections[p.si], f = sc.lines[0], l = sc.lines[sc.lines.length - 1]; S.selKind = 'lines'; S.anchor = f[0].bid; S.sel = l[l.length - 1].bid; }
    S.slot = 0; S.rangeMode = false; render();
  }
  function clearSel() { S.sel = null; S.anchor = null; S.selKind = 'bars'; S.rangeMode = false; S.typing = false; hideLineTools(); $$('.bartools').forEach(x => x.remove()); if (S.dock) closeDock(); render(); }
  function splitSection() {
    const c = S.cur; if (!c || !c.song || !S.sel) { toast('Tap a bar first.'); return; } const bid = rangeIds()[0] || S.sel;
    let msg = '';
    const ok = mutate(s => {
      const p = locate(s, bid); if (!p) return false; const sec = s.sections[p.si];
      if (p.li === 0 && p.bi === 0) { msg = 'That bar already starts the section.'; return false; }
      let rest = sec.lines.slice(p.li + 1); const line = sec.lines[p.li]; let keep = sec.lines.slice(0, p.li + 1);
      if (p.bi > 0) { keep[p.li] = line.slice(0, p.bi); rest = [line.slice(p.bi)].concat(rest); } else { keep = sec.lines.slice(0, p.li); rest = sec.lines.slice(p.li); }
      sec.lines = keep; s.sections.splice(p.si + 1, 0, { id: Date.now(), name: 'Section ' + (s.sections.length + 1), lines: rest });
    });
    if (ok) { S.lineTools = null; render(); toast('New section started here. Tap its name to rename.'); } else if (msg) toast(msg);
  }
  function doOp(op, fromSheet) {
    if (op === 'sheet-done') { S.sheetRun = false; S.sheetOpAt = 0; closeSheets(); return; }
    if (op === 'split') { closeSheets(); splitSection(); return; }
    if (op === 'note') { closeSheets(); setTimeout(() => window.__fl.notesSheet && window.__fl.notesSheet(), 120); return; }
    if (op === 'desel') { hideLineTools(); clearSel(); return; }
    if (op === 'more') { S.sheetRun = false; openBarSheet(); return; }
    if (op === 'keys') { closeSheets(); setTimeout(openKeypad, 120); return; }
    if (op === 'props') { closeSheets(); if (!S.sel) { toast('Tap a bar first.'); return; } if (window.__fl.barProps) window.__fl.barProps(); return; }
    if (op === 'range') { toggleRange(); if (fromSheet) closeSheets(); return; }
    if (op === 'sel-line' || op === 'sel-sec' || op === 'desel' || op === 'kind-bars' || op === 'kind-lines') { hideLineTools(); selectGroup(op); if (fromSheet) openBarSheet(); return; }
    if (op === 'lb+' || op === 'lb-') { const p = selBar(); if (p) setLineCount(p.si, p.li, op === 'lb+' ? 1 : -1); if (fromSheet) openBarSheet(); return; }
    selOp(op);
    if (fromSheet) { // a second action within 15 s keeps the menu open for a run of edits (Done closes it)
      const now = Date.now(), run = S.sheetOpAt && now - S.sheetOpAt < 15000; S.sheetOpAt = now;
      if (run && selBar()) { S.sheetRun = true; openBarSheet(); } else { S.sheetRun = false; closeSheets(); }
    }
  }
  function selbarHTML() {
    const sum = selSummary(); if (!S.sel || !(sum.n > 1 || S.selKind === 'lines' || S.rangeMode)) return '';
    const B = (op, lab, cls) => '<button data-op="' + op + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + lab + '</button>';
    return '<div class="selbar" role="toolbar" aria-label="Selection"><div class="sbtop"><b>' + esc(sum.label) + '</b>' + (S.rangeMode ? '<em>tap the last ' + (S.selKind === 'lines' ? 'line' : 'bar') + '</em>' : '') + '<span class="grow"></span>' + B('desel', '✕ Deselect') + '</div><div class="sbbtns">' +
      B('range', S.rangeMode ? 'Done' : 'Extend', S.rangeMode ? 'on' : '') + B('copy', 'Copy') + B('cut', 'Cut') + B('clear', 'Clear') + B('delete', 'Delete', 'd') + B('more', 'More…') + '</div></div>';
  }
  function editPanelHTML(o) {
    o = o || {}; const edit = canEdit(); const dis = edit ? '' : ' disabled'; const sum = selSummary(); const lines = S.selKind === 'lines';
    const B = (op, ic, lab, cls, off) => '<button data-op="' + op + '"' + (cls ? ' class="' + cls + '"' : '') + (off || !edit ? ' disabled' : '') + '>' + ic + '<span>' + lab + '</span></button>';
    const I = n => '<i class="fas fa-' + n + '"></i>', T = t => '<b class="ic">' + t + '</b>';
    const noClip = !S.clip;
    let h = '<div class="selhead">' + (o.sheet ? '' : '<b>' + esc(sum.label) + '</b>') + '<span class="grow"></span><span class="legend" style="margin:0">Clipboard: ' + esc(clipText(S.clip)) + '</span></div>';
    h += '<div class="seg"><button data-op="kind-bars"' + (!lines ? ' class="on"' : '') + '>Bars</button><button data-op="kind-lines"' + (lines ? ' class="on"' : '') + '>Lines</button></div>';
    h += '<div class="chiprow tight"><button data-op="range"' + (S.rangeMode ? ' class="on"' : '') + '>' + (S.rangeMode ? 'Pick last ' + (lines ? 'line' : 'bar') + '…' : 'Select range') + '</button><button data-op="sel-line">This line</button><button data-op="sel-sec">Whole section</button><button data-op="desel">Deselect</button></div>';
    h += '<div class="actions ' + (o.cols === 3 ? 'c3' : '') + '">';
    if (!lines) h += B('copy', I('copy'), 'Copy') + B('cut', I('scissors'), 'Cut') + B('dup', I('clone'), 'Duplicate') + B('paste-after', I('paste'), 'Paste after', '', noClip) + B('paste-before', I('paste'), 'Paste before', '', noClip) + B('paste-replace', I('right-left'), 'Replace', '', noClip) +
      B('insert-before', I('plus'), 'Insert before') + B('insert-after', I('plus'), 'Insert after') + B('left', T('←'), 'Move left') + B('right', T('→'), 'Move right') + B('clear', I('eraser'), 'Clear chords') + B('delete', I('trash'), 'Delete', 'd') +
      B('sub1', T('1'), 'Whole · 1 chord') + B('sub2', T('2'), 'Half · 2 chords') + B('sub4', T('4'), 'Quarter · 4 chords') + B('sub8', T('8'), 'Eighth · 8 chords') + B('sub16', T('16'), 'Sixteenth · 16') + B('sub3', T('3'), 'Triplet · 3') + B('sub6', T('6'), 'Triplet eighths · 6') + B('rep-start', T('|:'), 'Repeat start') + B('rep-end', T(':|'), 'Repeat end') + B('dbl', T('‖'), 'Double bar') + B('plain', T('|'), 'Plain barlines') + B('split', I('scissors'), 'New section here') + B('note', I('comment-dots'), 'Notes') + B('props', I('sliders'), 'Bar options');
    else h += B('copy', I('copy'), 'Copy') + B('cut', I('scissors'), 'Cut') + B('dup', I('clone'), 'Duplicate') + B('paste-after', I('paste'), 'Paste below', '', noClip) + B('paste-before', I('paste'), 'Paste above', '', noClip) + B('paste-replace', I('right-left'), 'Replace', '', noClip) +
      B('insert-before', I('arrow-up'), 'Line above') + B('insert-after', I('arrow-down'), 'Line below') + B('up', T('↑'), 'Move up') + B('down', T('↓'), 'Move down') + B('clear', I('eraser'), 'Clear chords') + B('delete', I('trash'), 'Delete', 'd') +
      B('lb+', T('+'), 'Add a bar') + B('lb-', T('−'), 'Remove a bar') + B('split', I('scissors'), 'New section here') + B('props', I('sliders'), 'Bar options');
    return h + '</div>';
  }
  const allBidsOf = s => { const o = []; s.sections.forEach(x => x.lines.forEach(l => l.forEach(b => o.push(b.bid)))); return o; };
  function addLine(si) { mutate(s => { const sec = s.sections[si]; const n = Math.max(1, Math.min(8, s.barsPerLine || (sec.lines[sec.lines.length - 1] || []).length || 4)); sec.lines.push(Array.from({ length: n }, emptyBar)); }); }
  function addSection() { mutate(s => { const n = Math.max(1, Math.min(8, s.barsPerLine || 4)); s.sections.push({ id: Date.now(), name: 'Section ' + (s.sections.length + 1), lines: [Array.from({ length: n }, emptyBar)] }); }); }

  /* ------------------------------------------------------------ chord helpers */
  // ---- view options (display only, the song data is never changed): notation, chord style, simplify, instrument
  const VW0 = { mode: 'standard', style: 'std', simplify: false, instr: 'C' };
  S.vw = (() => { try { return Object.assign({}, VW0, JSON.parse(localStorage.getItem('ccs_vw') || '{}')); } catch (e) { return Object.assign({}, VW0); } })();
  /* capo and transpose are two separate things:
     capo = the number you put the capo on; capoMode 'shapes' also shows chord shapes relative to the capo (chords change), 'label' only shows the number (chords stay as written).
     transpose (view) = shifts what is shown, for this song on this device only; the song itself is changed only by Song details > Transpose. */
  const gigNow = () => !!(window.__fl.gigOn && window.__fl.gigSong && window.__fl.gigSong());
  const activeSong = () => (window.__fl.__ovr ? window.__fl.__ovr.song : gigNow() ? window.__fl.gigSong() : (S.cur && S.cur.song)) || {};
  const capoMode = song => (song && song.capoMode) || (window.CCSSET && window.CCSSET.get().capoMode) || 'shapes';
  const capoNum = song => Number(!window.__fl.__ovr && gigNow() && window.__fl.gigCapo ? window.__fl.gigCapo() : (song && song.capo)) || 0;
  const capoShift = song => (capoMode(song) === 'label' ? 0 : capoNum(song));
  const trId = () => gigNow() ? (window.__fl.gigSid && window.__fl.gigSid()) || 'gig' : (S.cur && (S.cur.id || S.cur.mode)) || 'draft';
  const trMap = () => { try { return JSON.parse(localStorage.getItem('ccs_vtr') || '{}') || {}; } catch (e) { return {}; } };
  const viewTr = () => window.__fl.__ovr ? 0 : Number(trMap()[trId()]) || 0;
  function setViewTr(n) { n = Math.max(-11, Math.min(11, Math.round(n))); const m = trMap(); if (n) m[trId()] = n; else delete m[trId()]; try { localStorage.setItem('ccs_vtr', JSON.stringify(m)); } catch (e) {} }
  const vwActive = () => S.vw.mode !== 'standard' || S.vw.style !== 'std' || S.vw.simplify || S.vw.instr !== 'C' || viewTr() !== 0;
  function vwSave() { try { localStorage.setItem('ccs_vw', JSON.stringify(S.vw)); } catch (e) {} }
  function vwChord(raw) {
    const song = activeSong(), capo = capoShift(song), tr = viewTr();
    if (!raw || !window.CCSM || !vwActive() && !capo) return raw;
    const M = window.CCSM, v = S.vw; let c = raw;
    try {
      if (v.mode === 'solfege') c = M.chordToStyle(tr - capo !== 0 ? M.transposeChordString(c, tr - capo) : c, song.key, 'solfege');
      else if (v.mode !== 'standard') c = M.chordToStyle(c, song.key, v.mode);
      else if (M.CCS_INSTR[v.instr].st - capo + tr !== 0) c = M.ccsShiftChord(c, M.CCS_INSTR[v.instr].st - capo + tr, song.key);
      if (v.simplify && v.mode === 'standard') {
        const mods = ['_H', '_S', '_T', '_P', '.']; let found = ''; mods.forEach(m => { if (c.includes(m)) { found += m; c = c.replace(m, ''); } });
        c = c.split('/').map(p => { const m = p.match(/^([A-G][#b♯♭]?)(min|m(?!aj)|dim|aug|sus)?/i); return m ? m[1] + (m[2] ? m[2].toLowerCase().replace('min', 'm') : '') : p; }).join('/') + found;
      }
      if (v.mode === 'standard' && v.style !== 'std') c = M.ccsChordStyle(c, v.style);
    } catch (e) { return raw; }
    return c;
  }
  const fmtView = x => fmtChord(vwChord(x));
  function vwNote() {
    const sg = activeSong(); if (!vwActive() && !capoShift(sg)) return '';
    const v = S.vw, M = window.CCSM, bits = []; const tr = viewTr(); if (tr) bits.push('transposed ' + (tr > 0 ? '+' : '') + tr); const n = (M.CCS_NOTATIONS.find(x => x[0] === v.mode) || [])[2]; if (v.mode !== 'standard') bits.push(n); if (v.instr !== 'C' && v.mode === 'standard') bits.push(v.instr + ' instruments'); if (v.style !== 'std') bits.push('chord style'); if (v.simplify) bits.push('simplified');
    const capo = capoShift(sg); if (capo && v.mode === 'standard') bits.push('capo ' + capo + ' shapes'); if (!bits.length) return '';
    return '<div class="vwnote"><span>Showing: ' + esc(bits.join(' · ')) + '</span><button data-vw="open">Change</button></div>';
  }
  // slot marks (same codes as Classic): _H hold, _S stop, _T tie to next, '.' dotted
  function splitMods(ch) { let base = String(ch || ''), mods = ''; ['_H', '_S', '_T', '_P'].forEach(m => { if (base.indexOf(m) >= 0) { base = base.replace(m, ''); mods += m; } }); if (base.indexOf('.') >= 0) { base = base.replace('.', ''); mods += '.'; } return { base, mods }; }
  function fmtChord(ch) {
    if (!ch) return '';
    const { base, mods } = splitMods(ch); if (!mods) return fmtBase(base);
    const has = m => mods.indexOf(m) >= 0;
    return '<span class="cm' + (has('_T') ? ' tie' : '') + (has('_P') ? ' push' : '') + '">' + (has('_P') ? '<sup class="mk pu" title="Push: just before the beat">^</sup>' : '') + (has('_H') ? '<sup class="mk">H</sup>' : has('_S') ? '<sup class="mk">S</sup>' : '') + fmtBase(base) + (has('.') ? '<b class="dot">.</b>' : '') + '</span>';
  }
  function fmtBase(ch) {
    if (!ch) return '';
    const m = /^([A-G])([#b♯♭]?)(.*)$/.exec(ch);
    if (!m) return esc(String(ch).replace(/#/g, '♯').replace(/b(?=[1-7])/g, '♭'));
    const acc = m[2] === '#' ? '♯' : m[2] === 'b' ? '♭' : m[2];
    let rest = m[3] || '', slash = '';
    const si = rest.indexOf('/'); if (si >= 0) { slash = rest.slice(si); rest = rest.slice(0, si); }
    const sl = slash ? '<small>/</small><span class="bs">' + fmtBase(slash.slice(1)) + '</span>' : '';
    return esc(m[1]) + (acc ? '<span class="ac">' + esc(acc) + '</span>' : '') + (rest ? '<small class="tx">' + tensionHTML(rest) + '</small>' : '') + sl;
  }
  // chord tensions: letters (m, sus, add, dim, aug…) and numbers get their own spans; the Real Book style draws △ and ° as small pen shapes
  const TRI = '<span class="tri">△</span><svg class="tri-p" viewBox="0 0 22 20" aria-hidden="true"><path d="M11 2.5 L20 18 L2 18.4 Z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  const DIMS = '<span class="tri">°</span><svg class="dim-p" viewBox="0 0 20 20" aria-hidden="true"><ellipse cx="10" cy="10" rx="7" ry="7.5" fill="none" stroke="currentColor" stroke-width="3"/></svg>';
  function tensionHTML(rest) {
    const toks = String(rest).match(/(?:[#♯♭+\-]|b(?=\d))?\d+|[^\d]+/g) || [String(rest)];
    return toks.map(t => /\d/.test(t) ? '<span class="tn">' + esc(t.replace(/^#/, '♯').replace(/^b/, '♭')) + '</span>' : '<span class="tq">' + esc(t).replace(/[△Δ]/g, TRI).replace(/°/g, DIMS) + '</span>').join('');
  }
  function parseChord(ch) { const { base, mods } = splitMods(ch); const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(base || ''); return m ? { root: m[1], q: m[2] || '', bass: m[3] || '', mods } : { root: '', q: '', bass: '', mods: '' }; }
  const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const QUALS = ['', 'm', '7', 'maj7', 'm7', '6', '9', 'sus4', 'sus2', 'dim', 'aug', 'm7b5', 'add9', '5'];
  const pretty = n => n.replace('#', '♯').replace(/^([A-G])b$/, '$1♭');

  /* ------------------------------------------------------------ rendering: chart */
  let RS = new Set();
  // one marking per barline: the end of a bar and the start of the next are combined (a double bar or repeat is never mixed with a plain line)
  function edgeType(R, L) {
    const re = R === ':|', rs = L === '|:';
    if (re && rs) return 'rr'; if (re) return 'er'; if (rs) return 'sr'; if (R === '||' || L === '||') return 'd'; if (R === '|' || L === '|') return 's'; return '';
  }
  function barEdges(b, next, first) {
    const l = b.leftBar == null ? '|' : b.leftBar, r = b.rightBar || '';
    const lt = first ? (l === '|:' ? 'sr' : l === '||' ? 'd' : l === '|' ? 's' : '') : '';
    const rt = next ? edgeType(r, next.leftBar == null ? '|' : next.leftBar) : (r === ':|' ? 'er' : r === '||' ? 'd' : 's');
    const pl = first ? (lt === 'sr' ? ' pl' : '') : '', pr = (rt === 'er' || rt === 'rr') ? ' pr' : '';
    return { html: (lt ? '<i class="bd bl t-' + lt + '"></i>' : '') + (rt ? '<i class="bd br t-' + rt + '"></i>' : ''), cls: ' bov' + pl + pr + (!first && prevRT(b) ? ' pl' : '') };
  }
  const _pv = new WeakMap(); const prevRT = b => _pv.get(b);
  /* capo line under the key/tempo row: choose how the capo shows and what it means for the key */
  /* the capo chord-mode chips only show for 2 s after the capo is changed (or a chip is tapped), then get out of the way */
  let capoUntil = 0, capoT = 0;
  function capoShow() { capoUntil = Date.now() + 2000; clearTimeout(capoT); capoT = setTimeout(() => { capoUntil = 0; document.querySelectorAll('.capoline').forEach(e => e.remove()); }, 2050); }
  function capoLine(s) {
    const n = Number(s.capo) || 0; if (!n || Date.now() >= capoUntil) return ''; const lab = capoMode(s) === 'label', M = window.CCSM, key = s.key || '';
    const tk = (k, d) => { try { return k && M && M.ccsTransposeKey ? M.ccsTransposeKey(k, d) : ''; } catch (e) { return ''; } };
    const info = lab ? 'Chords stay as written' + (key ? ' (' + key + ') and sound in ' + tk(key, n) : '') + '. Capo ' + n + ' is only a reminder.' : 'Chords change to capo shapes' + (key ? ': the written key ' + key + ' is played as ' + tk(key, -n) + ' shapes' : '') + '.';
    const b = (v, l) => '<button data-cm="' + v + '"' + ((lab ? 'label' : 'shapes') === v ? ' class="on"' : '') + '>' + l + '</button>';
    return '<div class="capoline"><div class="chiprow" style="margin:0">' + b('shapes', 'Change chords') + b('label', 'Same chords') + '</div><div class="legend" style="padding:2px 2px 4px">' + esc(info) + '</div></div>';
  }
  function barHTML(b, next, first, prevB) {
    const sel = b.bid === S.sel; const EDG = barEdges(b, next, first); if (prevB) { const t = edgeType(prevB.rightBar || '', b.leftBar == null ? '|' : b.leftBar); if (t === 'sr' || t === 'rr') EDG.cls += ' pl'; }
    const l = b.leftBar == null ? '|' : b.leftBar, r = b.rightBar || '';
    const cls = ['bar', 'lb' + (l === '||' ? 'd' : l === '|:' ? 'r' : l === '' ? 'n' : 's'), 'rb' + (r === '||' ? 'd' : r === ':|' ? 'r' : r === '|' ? 's' : 'n')]; if (ccsVolta(b.topText)) cls.push('volta'); cls.push(EDG.cls.trim()); if (sel) cls.push('sel'); else if (RS.has(b.bid)) cls.push('rsel');
    const n0 = (b.slots && b.slots.length ? b.slots : ['']).length, abs = hasPos(b);
    const slots = (b.slots && b.slots.length ? b.slots : ['']).map((x, i) => '<span class="slot' + (x ? '' : ' empty') + (sel && i === S.slot ? ' on' : '') + '" data-slot="' + i + '"' + (abs ? ' style="--p:' + slotFrac(b, i, n0).toFixed(4) + '"' : '') + '>' + (x ? fmtView(x) : '·') + '</span>').join('');
    const te = S.ts && S.ts.get(b.bid), ts = te ? (te.show ? tsMark(te) : '') : (b.timeSignature ? tsMark({ ts: b.timeSignature }) : '');
    return '<div class="' + cls.join(' ') + '" data-bid="' + esc(b.bid) + '" tabindex="0">' + EDG.html + ts + ttHTML(b) + (window.__fl.badges ? window.__fl.badges(b.bid) : '') + (r === ':|' && b.repeatCount ? '<span class="rc">' + esc(b.repeatCount) + '</span>' : '') + '<div class="slots' + (abs ? ' abs' : '') + '" style="--nb:' + beatsOf(b) + '">' + slots + '</div></div>';
  }
  const ccsVolta = t => /(?:^|\s)\d(?:\s*[\/,&-]\s*\d)*\.(?=\s|$)/.test(String(t || ''));
  function ttHTML(b) {
    const parts = []; if (b.tempo) parts.push('<span class="ttk">♩ = ' + esc(b.tempo) + '</span>'); if (b.keyChange) parts.push('<span class="ttk">Key: ' + esc(String(b.keyChange).replace(/#/g, '♯').replace(/^(.)b/, '$1♭')) + '</span>'); if (b.topText) parts.push(esc(b.topText));
    return parts.length ? '<span class="tt">' + parts.join(' ') + '</span>' : '';
  }
  function chartHTML() {
    const c = S.cur; if (!c || !c.song) return '<div class="empty-note">' + (c && c.status === 'loading' ? 'Opening song…<br><small>If this takes more than a few seconds, check your connection.</small>' : 'No song open.') + '</div>';
    const s = c.song, ed = canEdit(); let n = 0; let h = (c.mode === 'draft' && window.__fl.startCard ? window.__fl.startCard(s) : ''); S.ts = tsMapOf(s);
    if (s.pdfRef && window.__fl.scoreCard) return window.__fl.scoreCard(s);
    const rids = S.sel ? rangeIds() : []; RS = new Set(rids.length > 1 ? rids : []);
    if (c.mode === 'cloud' && !ed && c.role !== 'loading') h += '<div class="ro">View only: you can read this song but not edit it.</div>';
    h += '<div class="paper' + (S.ink.on ? ' inking' : '') + '"><svg class="ink" preserveAspectRatio="none" aria-hidden="true"></svg>' + vwNote();
    h += ed ? '<input class="h1in" data-fld="title" value="' + esc(s.title) + '" placeholder="Song title" aria-label="Song title" autocomplete="off" autocapitalize="characters">' : '<h1>' + esc(s.title || 'Untitled') + '</h1>';
    h += ed ? '<input class="artin" data-fld="artist" value="' + esc(s.artist) + '" placeholder="Artist" aria-label="Artist" autocomplete="off">' : '<div class="meta">' + esc((s.artist || '').toUpperCase()) + '</div>';
    if (ed) {
      const keys = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B', 'Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];
      h += '<datalist id="keyList">' + keys.map(k => '<option value="' + k + '">').join('') + '</datalist><div class="metarow">' +
        '<label class="mf kf">Key<input class="mi" data-fld="key" value="' + esc(s.key || '') + '" placeholder="C" autocomplete="off" autocapitalize="characters" aria-label="Key"><button type="button" class="kpick" data-keypick="1" aria-label="Choose a key from the list">▾</button></label>' +
        '<label class="mf"><span>Tempo <small class="bpm">BPM</small></span><input class="mi" data-fld="tempo" value="' + esc(s.tempo || '') + '" placeholder="120" inputmode="numeric" autocomplete="off" aria-label="Tempo"></label>' +
        '<label class="mf">Capo<select class="mi" data-fld="capo" aria-label="Capo">' + Array.from({ length: 12 }, (_, i) => '<option value="' + i + '"' + ((Number(s.capo) || 0) === i ? ' selected' : '') + '>' + (i || '–') + '</option>').join('') + '</select></label>' +
        '<label class="mf">Time<input class="mi" data-tsmain="1" readonly inputmode="none" value="' + esc(s.timeSignature || '4/4') + '" aria-label="Time signature" autocomplete="off"></label></div>' + capoLine(s);
    } else h += '<div class="meta">' + (s.key ? 'KEY ' + esc(s.key) + (viewTr() && window.CCSM ? ' → ' + esc(window.CCSM.ccsTransposeKey(s.key, viewTr())) : '') : 'KEY –') + ' · ♩ ' + esc(s.tempo || '–') + ' · ' + esc(s.timeSignature || '4/4') + (Number(s.capo) ? ' · CAPO ' + esc(s.capo) : '') + '</div>';
    s.sections.forEach((sec, si) => {
      h += '<div class="sec">' + (ed ? '<input class="secin" data-secname="' + si + '" value="' + esc(sec.name) + '" aria-label="Section name" autocomplete="off"><button class="secmenu" data-sec="' + si + '" aria-label="Section options">⋯</button>' : '<b>' + esc(sec.name) + '</b>') + '</div>';
      sec.lines.forEach((line, li) => {
        if (line[0] && line[0].pageBreak && (si > 0 || li > 0)) h += '<div class="pgbrk"><span><i class="fas fa-scissors"></i> New page starts here</span></div>';
        const cols = rowCols(line);
        h += '<div class="row' + (rowCut(line) ? ' cut' : '') + '" data-si="' + si + '" data-li="' + li + '" style="grid-template-columns:' + cols + '">' + line.map((b, bi) => { n++; let bh = barHTML(b, line[bi + 1], bi === 0, line[bi - 1]).replace(/<\/div>$/, '<span class="n">' + n + '</span></div>'); if (bi === 0 && b.lead > 0) bh = bh.replace(/^<div /, '<div style="grid-column-start:2" '); return bh; }).join('') + '</div>';
        if (ed && S.lineTools && S.lineTools.si === si && S.lineTools.li === li) h += lineBarHTML(si, li, line.length);
      });
      if (ed) h += '<button class="addline" data-addline="' + si + '">+ ADD LINE</button>';
    });
    if (ed) h += '<button class="addsec" data-addsec="1">+ Add section</button>';
    return h + '</div>';
  }
  /* grid columns of a line: equal bars, or bar widths (bar.w) with room before the first bar (lead) and after the last (tail), all in bar-widths */
  function rowCut(line) { return !!(line[0] && (line[0].lead > 0 || line[line.length - 1].tail > 0)); }
  function rowCols(line) {
    const custom = line.some(b => (b.w && b.w !== 1)) || (line[0] && line[0].lead > 0) || (line[line.length - 1] && line[line.length - 1].tail > 0);
    return custom ? ((line[0].lead > 0 ? 'minmax(0,' + line[0].lead + 'fr) ' : '') + line.map(b => 'minmax(0,' + (b.w || 1) + 'fr)').join(' ') + (line[line.length - 1].tail > 0 ? ' minmax(0,' + line[line.length - 1].tail + 'fr)' : '')) : 'repeat(' + Math.max(1, line.length) + ',minmax(0,1fr))';
  }
  function lineBarHTML(si, li, n) {
    const pb = !!(S.cur.song.sections[si] && S.cur.song.sections[si].lines[li] && S.cur.song.sections[si].lines[li][0] && S.cur.song.sections[si].lines[li][0].pageBreak);
    return '<div class="linebar" data-si="' + si + '" data-li="' + li + '"><span>Line</span><button data-lb="-" data-si="' + si + '" data-li="' + li + '" aria-label="Remove a bar from this line">−</button><b>' + n + ' bar' + (n === 1 ? '' : 's') + '</b><button data-lb="+" data-si="' + si + '" data-li="' + li + '" aria-label="Add a bar to this line">+</button><button data-op="more" class="wide2">Bar menu</button><button data-op="split" class="wide2">New section here</button><button data-op="sel-line" class="wide">Select line</button><button data-lb="pb" data-si="' + si + '" data-li="' + li + '" class="wide2' + (pb ? ' on' : '') + '">' + (pb ? 'Remove page break' : 'Page break before') + '</button><button data-lb="menu" data-si="' + si + '" data-li="' + li + '" class="wide2">Line options</button><button data-lb="del" data-si="' + si + '" data-li="' + li + '" class="wide2 dl"><i class="fas fa-trash"></i> Delete line</button></div>';
  }
  function setLineCount(si, li, delta) {
    const sel = S.sel;
    mutate(s => { const line = s.sections[si] && s.sections[si].lines[li]; if (!line) return false; if (delta > 0) { if (line.length >= 16) return false; for (let i = 0; i < delta; i++) line.push(emptyBar()); } else { if (line.length <= 1) return false; for (let i = 0; i < -delta && line.length > 1; i++) line.pop(); } fixEnds({ sections: [{ lines: [line] }] }); });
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
    paintStatus(); paintTools(); paintKp(); paintLists(); requestAnimationFrame(() => drawTies(document)); if (window.__fl.onRender) { try { window.__fl.onRender(); } catch (e) {} }
    $('#kbBtn').style.display = (S.view === 'chart' && s && canEdit()) ? '' : 'none';
    const sbh = $('#selbarHost'); if (sbh) { const html = (S.view === 'chart' && s && canEdit()) ? selbarHTML() : ''; sbh.innerHTML = html; document.body.classList.toggle('selon', !!html); }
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
    const sv = document.querySelector('header [data-act=save]'); if (sv) { sv.dataset.st = k || (c && c.mode === 'draft' ? 'offline' : 'ok'); const tip = (c && c.mode === 'draft') ? 'Amber (crossed-out cloud): draft is only on this phone. Tap to save it to your library' : k === 'offline' ? 'Amber (crossed-out cloud): offline, will sync when you are back' : k === 'saving' ? 'Syncing…' : k === 'error' ? 'Red: save problem, tap to retry' : k === 'view' ? 'View only' : 'Green: synced to your library'; sv.dataset.tip = tip; sv.setAttribute('aria-label', tip); sv.removeAttribute('title'); }
    const el = $('#statChip'); el.className = 'chip stat ' + k; el.lastElementChild.textContent = t;
    const sub = $('#hSub'); if (c && c.song) { const who = c.mode === 'cloud' ? (c.meta && c.meta.ownerName ? c.meta.ownerName : '') : 'Draft'; sub.textContent = [c.song.artist, t].filter(Boolean).join(' · '); }
    else sub.textContent = '';
  }
  function paintTools() {
    const sb = selBar(); $('#selInfo').textContent = sb ? selSummary().label : 'Tap a bar';
    const r = $('#right'); if (!r) return;
    const edit = canEdit(); const dis = edit ? '' : ' disabled';
    const s = S.cur && S.cur.song; const wide = document.body.classList.contains('wide');
    r.innerHTML = '<button class="rtbtn" data-rt="hide" aria-label="Hide this panel"><i class="fas fa-angles-right"></i> Hide panel</button><div class="saverow"><button class="btn" data-act="save">Save</button><button class="btn alt" data-act="saveas">Save as…</button></div>' +
      '<div class="panel-h">Chords</div><div class="card" style="padding:8px">' + (wide ? '<div class="kp wide" id="kpWide"></div>' : '<button class="btn" data-act="keys" style="margin:0"' + dis + '><i class="fas fa-keyboard"></i> Open chord keypad</button><div class="legend">You can also type on a physical keyboard or play a MIDI keyboard.</div>') + '</div>' +
      '<div class="panel-h">Selection</div><div class="card" style="padding:8px">' + (sb ? editPanelHTML({ cols: 3 }) : '<div class="legend">Click a bar to edit it. Shift-click, drag, or use Select range to pick several bars.</div>') + '</div>' +
      '<div class="panel-h">Tools</div><div class="card" style="padding:8px"><div class="actions" style="grid-template-columns:repeat(3,1fr)">' + toolButtons() + '</div></div>' +
      '<div class="panel-h">Song</div><div class="card" style="padding:4px 8px">' + (s ? ['Key|' + (s.key || '–'), 'Tempo|' + (s.tempo || '–'), 'Time|' + (s.timeSignature || '–'), 'Capo|' + (s.capo || 0)].map(x => { const [a, b] = x.split('|'); return '<div class="kv"><span>' + a + '</span><b>' + esc(b) + '</b></div>'; }).join('') + '<button class="btn alt" data-act="info" style="margin:10px 0 6px"' + dis + '>Edit song details</button>' : '') + '</div>';
  }
  function toolButtons() {
    const edit = canEdit() ? '' : ' disabled';
    return '<button data-act="ink"' + edit + (S.ink.on ? ' class="on"' : '') + '><i class="fas fa-pencil"></i><span>Pencil ' + (S.ink.on ? 'on' : 'off') + '</span></button>' +
      '<button data-act="midi"' + edit + (S.midi.on ? ' class="on"' : '') + '><i class="fas fa-plug"></i><span>' + (S.midi.on ? 'MIDI ' + (S.midi.status === 'listening' ? 'on' : S.midi.status) : 'MIDI off') + '</span></button>' +
      '<button data-act="gig"><i class="fas fa-guitar"></i><span>Gig mode</span></button>' +
      '<button data-act="props"' + edit + '><i class="fas fa-sliders"></i><span>Bar options</span></button>' +
      '<button data-act="download"><i class="fas fa-file-export"></i><span>Download &amp; import</span></button>' +
      '<button data-act="info"' + edit + '><i class="fas fa-music"></i><span>Song details</span></button>';
  }

  /* ------------------------------------------------------------ library */
  function myRole(sg) { const m = sg.members && S.user && sg.members[S.user.uid]; return m ? m.role : 'viewer'; }
  /* tags live inside the song itself (song.tags), so they follow the song to every device */
  function tagsOf(c) { if (typeof c !== 'string' || c.indexOf('"tags"') < 0) return []; try { const t = JSON.parse(c).tags; return Array.isArray(t) ? t.map(String) : []; } catch (e) { return []; } }
  const allTags = () => { const m = new Map(); (S.songs || []).forEach(x => (x.tags || []).forEach(t => { const k = t.toLowerCase(); const o = m.get(k) || { t, n: 0 }; if (o.t === o.t.toLowerCase() && t !== t.toLowerCase()) o.t = t; o.n++; m.set(k, o); })); return [...m.values()].sort((a, b) => b.n - a.n || a.t.localeCompare(b.t)); };
  function libHTML(compact) {
    let h = '';
    if (!S.user && S.auth === 'loading' && (() => { try { return !!localStorage.getItem('ccs_wasin'); } catch (e) { return false; } })()) {
      /* draw the last known library exactly as it will look once signed in, but not tappable yet, so nothing jumps */
      let c = null; try { c = JSON.parse(localStorage.getItem('ccs_libcache2') || 'null'); } catch (e) {}
      if (!c || !c.uid || !Array.isArray(c.list)) return cachedLibHTML('signing in');
      const keepS = S.songs, keepL = S.libLoading; S.user = { uid: c.uid, cached: true }; S.songs = c.list.map(x => ({ id: x.id, title: x.t, artist: x.a, key: x.k, ownerUid: x.o, members: {}, tags: x.g || [], updatedAt: x.u, content: null })); S.libLoading = false;
      try { h = libHTML(compact); } finally { S.user = null; S.songs = keepS; S.libLoading = keepL; }
      return '<div class="libwaiting">' + h + '</div>';
    }
    if (!S.user) {
      h += '<div class="card"><h3>Draft on this device</h3><div class="itemrow"><button class="item' + (S.cur && S.cur.mode === 'draft' ? ' cur' : '') + '" data-draft="1"><span class="art"><i class="fas fa-mobile-screen"></i></span><span class="t"><b>' + esc((loadDraftTitle()) || 'Untitled draft') + '</b><small>Stored only on this device</small></span></button><button class="more" data-dm="1" aria-label="Draft options">⋯</button></div></div>' +
        '<div class="empty-note">Sign in to see your cloud songs and share live with your band.<br><button class="btn" data-goauth="1" style="margin-top:12px">Sign in or create account</button></div>';
      return h;
    }
    let hasClip = false; try { hasClip = !!localStorage.getItem('ccs_song_clip'); } catch (e) {}
    h += compact ? (hasClip ? '<div class="saverow"><button class="btn" data-newsong="1"><i class="fas fa-plus"></i> New song</button><button class="btn alt" data-pastesong="1"><i class="fas fa-paste"></i> Paste song</button></div>' : '<button class="btn" data-newsong="1"><i class="fas fa-plus"></i> New song</button>') : (hasClip ? '<button class="btn alt" data-pastesong="1"><i class="fas fa-paste"></i> Paste song</button>' : '');
    if (S.invites.length) h += '<div class="card"><h3>Invitations</h3>' + S.invites.map(i => '<div class="item pend"><span class="art"><i class="fas fa-envelope"></i></span><span class="t"><b>' + esc(i.title || 'Song') + '</b><small>' + esc(i.inviterName || 'Someone') + ' invited you as ' + esc(i.role) + '</small></span><span class="acts"><button class="chip" data-accept="' + esc(i.id) + '">Accept</button><button class="chip" style="background:var(--bg);color:var(--ink2)" data-decline="' + esc(i.id) + '">Decline</button></span></div>').join('') + '</div>';
    if (!compact) h += '<div class="search"><i class="fas fa-search"></i><input placeholder="Search songs or artists" id="q" value="' + esc(S.query) + '"></div>' +
      '<div class="pill-row">' + '<select id="sortSel" aria-label="Sort songs">' + [['recent', 'Recent'], ['title', 'Title A–Z'], ['artist', 'Artist A–Z'], ['key', 'Key'], ['tempo', 'Tempo'], ['mine', 'Mine first'], ['shared', 'Shared first'], ['oldest', 'Oldest first'], ['opened', 'Recently opened'], ['size', 'Size (largest)'], ['custom', 'My order']].map(o => '<option value="' + o[0] + '"' + (S.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select><button class="pill" data-libview="' + (S.libView === 'tiles' ? 'details' : 'tiles') + '" aria-label="Switch between details and tiles"><i class="fas fa-' + (S.libView === 'tiles' ? 'list' : 'table-cells-large') + '"></i> ' + (S.libView === 'tiles' ? 'Details' : 'Tiles') + '</button>' + [['all', 'All'], ['mine', 'Mine'], ['shared', 'Shared with me']].map(p => '<button class="pill' + (S.filter === p[0] ? ' on' : '') + '" data-filter="' + p[0] + '">' + p[1] + '</button>').join('') + (window.__fl.libPills ? window.__fl.libPills() : '') + '</div>' + (window.__fl.libFolders ? window.__fl.libFolders() : '');
    const q = S.query.trim().toLowerCase(), tsel = (S.tagSel || []).map(t => t.toLowerCase()), tq = q[0] === '#' ? q.slice(1) : null;
    const list = S.songs.filter(x => (!tsel.length || tsel[S.tagAny ? 'some' : 'every'](t => (x.tags || []).some(y => y.toLowerCase() === t))) && (tq === null || (x.tags || []).some(y => y.toLowerCase().indexOf(tq) === 0)) && (S.filter === 'all' || (S.filter === 'mine' ? x.ownerUid === S.user.uid : x.ownerUid !== S.user.uid)) && (!q || tq !== null || ((x.title || '') + ' ' + (x.artist || '') + ' ' + (x.tags || []).join(' ')).toLowerCase().includes(q)));
    const rcn = (() => { try { const r = JSON.parse(localStorage.getItem('ccs_recent')); return Array.isArray(r) ? r : []; } catch (e) { return []; } })(); const rix = x => { const i = rcn.indexOf(x.id); return i < 0 ? 999 : i; };
    const cord = (() => { try { const r = JSON.parse(localStorage.getItem('ccs_order')); return Array.isArray(r) ? r : []; } catch (e) { return []; } })(); const cix = x => { const i = cord.indexOf(x.id); return i < 0 ? -1 : i; };
    list.sort((a, b) => S.sort === 'custom' ? ((cix(a) < 0 ? 1e6 : cix(a)) - (cix(b) < 0 ? 1e6 : cix(b))) || (tsMs(b.updatedAt) - tsMs(a.updatedAt)) : S.sort === 'size' ? ((b.content || '').length - (a.content || '').length) : S.sort === 'opened' ? (rix(a) - rix(b)) || (tsMs(b.updatedAt) - tsMs(a.updatedAt)) : S.sort === 'oldest' ? (tsMs(a.updatedAt) - tsMs(b.updatedAt)) : S.sort === 'tempo' ? ((+a.tempo || 999) - (+b.tempo || 999)) || (a.title || '').localeCompare(b.title || '') : S.sort === 'shared' ? ((a.ownerUid === S.user.uid) - (b.ownerUid === S.user.uid)) || (tsMs(b.updatedAt) - tsMs(a.updatedAt)) : S.sort === 'title' ? (a.title || '').localeCompare(b.title || '') : S.sort === 'artist' ? (a.artist || '').localeCompare(b.artist || '') || (a.title || '').localeCompare(b.title || '') : S.sort === 'key' ? (a.key || '~').localeCompare(b.key || '~') : S.sort === 'mine' ? ((b.ownerUid === S.user.uid) - (a.ownerUid === S.user.uid)) || (tsMs(b.updatedAt) - tsMs(a.updatedAt)) : (tsMs(b.updatedAt) - tsMs(a.updatedAt)));
    if (!compact) S.lastList = list.map(x => x.id);
    if (S.sort === 'custom' && !compact) { try { const have = new Set(cord); const add = list.map(x => x.id).filter(i => !have.has(i)); if (add.length) localStorage.setItem('ccs_order', JSON.stringify(cord.concat(add))); } catch (e) {} }
    const AT = allTags(); if (AT.length && !compact) h += '<div class="tagrow">' + AT.map(o => '<button class="tagchip' + (tsel.includes(o.t.toLowerCase()) ? ' on' : '') + '" data-tag="' + esc(o.t) + '">#' + esc(o.t) + '<small>' + o.n + '</small></button>').join('') + (tsel.length > 1 ? '<button class="tagchip mode" data-tagany="1">Match ' + (S.tagAny ? 'any' : 'all') + '</button>' : '') + (tsel.length ? '<button class="tagchip clr" data-tag="">Clear</button>' : '') + '</div>';
    if ((tsel.length || tq !== null) && list.length && !compact) h += '<div class="tagact"><b>' + list.length + ' song' + (list.length === 1 ? '' : 's') + (tsel.length ? ' with ' + tsel.map(t => '#' + esc((AT.find(z => z.t.toLowerCase() === t) || { t }).t)).join(S.tagAny ? ' or ' : ' + ') : '') + '</b><span><button class="mini-btn" data-tg="addset">Add all to setlist</button><button class="mini-btn" data-tg="play">Practice back to back</button></span></div>';
    h += '<div class="card' + (S.libView === 'tiles' && !compact ? ' tiles' : '') + (S.sort === 'custom' && !compact ? ' custom' : '') + '"><h3>Songs' + (S.libLoading ? ' · loading' : '') + '</h3>';
    if (S.libErr) h += '<div class="err" style="margin:8px">' + esc(S.libErr) + '</div>';
    const SORTS = [['recent', 'Recent'], ['title', 'Title A–Z'], ['artist', 'Artist A–Z'], ['key', 'Key'], ['tempo', 'Tempo'], ['mine', 'Mine first'], ['shared', 'Shared first'], ['oldest', 'Oldest first'], ['opened', 'Recently opened'], ['size', 'Size (largest)'], ['custom', 'My order']];
    h += list.length ? list.map(x => '<div class="itemrow swp" data-swfull="1" data-sid="' + esc(x.id) + '">' + (S.sort === 'custom' && !compact ? '<button class="grip" data-grip="' + esc(x.id) + '" aria-label="Drag to reorder" title="Drag to reorder"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>' : '') + (window.__fl.swBg ? window.__fl.swBg(x) : '<div class="swbg"><button data-lm="' + esc(x.id) + '"><i class="fas fa-ellipsis"></i> Options</button></div>') + '<div class="swfg"><button class="item' + (S.cur && S.cur.id === x.id ? ' cur' : '') + (window.__fl.rowCls ? window.__fl.rowCls(x) : '') + '" data-song="' + esc(x.id) + '">' + (window.__fl.rowArt ? window.__fl.rowArt(x) : '<span class="art">' + esc((x.title || '?')[0]) + '</span>') + '<span class="t"><b>' + esc(x.title || 'Untitled') + (x.ownerUid !== S.user.uid ? '<span class="badge">' + esc(myRole(x)) + '</span>' : '') + '</b><small>' + esc(x.artist || '') + (x.updatedAt ? ' · ' + ago(x.updatedAt) : '') + '</small>' + ((x.tags || []).length ? '<small class="tgs">' + x.tags.map(t => '#' + esc(t)).join(' ') + '</small>' : '') + '</span><span class="k">' + esc(x.key || '') + '</span></button><button class="more" data-lm="' + esc(x.id) + '" aria-label="Song options">⋯</button></div></div>').join('') : (S.libLoading && !q && !tsel.length ? cachedLibHTML('loading').replace(/^<div class="card libwait"><h3>[^<]*<\/h3>/, '').replace(/<\/div>$/, '') : '<div class="list-empty">' + (S.libLoading ? 'Loading your songs…' : 'No songs yet. Tap New song to start.') + '</div>');
    h += '</div>';
    if (S.user) h += '<div class="card"><h3>This device</h3><div class="itemrow"><button class="item' + (S.cur && S.cur.mode === 'draft' ? ' cur' : '') + '" data-draft="1"><span class="art"><i class="fas fa-mobile-screen"></i></span><span class="t"><b>' + esc(loadDraftTitle() || 'Draft') + '</b><small>Draft saved on this device</small></span></button><button class="more" data-dm="1" aria-label="Draft options">⋯</button></div></div><div class="legend">Long-press or right-click a song for more options.</div>';
    return h;
  }
  /* last known song list, shown while sign-in and the first sync are on their way, so the Library doesn't jump on app open */
  function cachedLibHTML(note) {
    let L = []; try { L = JSON.parse(localStorage.getItem('ccs_libcache') || '[]') || []; } catch (e) {}
    const rows = L.slice(0, 40).map(x => '<div class="itemrow"><button class="item wait" disabled><span class="art">' + esc((x.t || '?')[0]) + '</span><span class="t"><b>' + esc(x.t || 'Untitled') + '</b><small>' + esc(x.a || '') + '</small></span><span class="k">' + esc(x.k || '') + '</span></button></div>').join('');
    return '<div class="card libwait"><h3>Songs · ' + note + '</h3>' + (rows || '<div class="list-empty">Loading your songs…</div>') + '</div>';
  }
  function loadDraftTitle() { try { const raw = localStorage.getItem(DRAFT_KEY); return raw ? (JSON.parse(raw).title || '') : ''; } catch (e) { return ''; } }
  function paintLists() { $('#v-lib').innerHTML = libHTML(false); const l = $('#left'); l.innerHTML = '<button class="rtbtn" data-lt="hide" aria-label="Hide this panel"><i class="fas fa-angles-left"></i> Hide panel</button><div class="panel-h">Library</div>' + libHTML(true); const q = $('#q'); }
  function subscribeLibrary() {
    setTimeout(() => window.dispatchEvent(new Event('ccsuser')), 0);
    libUnsubs.forEach(u => { try { u(); } catch (e) {} }); libUnsubs = [];
    const f = fb(); const u = S.user; S.songs = []; S.invites = []; S.libErr = '';
    if (!f || !u) { paintLists(); return; }
    S.libLoading = true;
    const q = f.query(f.collection(f.db, C.SONGS), f.where('memberUids', 'array-contains', u.uid));
    libUnsubs.push(f.onSnapshot(q, snap => {
      const list = []; snap.forEach(d => { const x = d.data(); list.push({ id: d.id, content: x.content, tags: tagsOf(x.content), title: x.title, artist: x.artist, key: x.key, ownerUid: x.ownerUid, ownerName: x.ownerName, members: x.members || {}, linkRole: x.linkRole || 'off', rev: x.rev || 0, updatedAt: x.updatedAt }); });
      list.sort((a, b) => tsMs(b.updatedAt) - tsMs(a.updatedAt)); S.songs = list; S.libLoading = false; try { localStorage.setItem('ccs_libcache', JSON.stringify(list.slice(0, 40).map(x => ({ t: x.title, a: x.artist, k: x.key })))); localStorage.setItem('ccs_libcache2', JSON.stringify({ uid: u.uid, list: list.slice(0, 80).map(x => ({ id: x.id, t: x.title, a: x.artist, k: x.key, o: x.ownerUid, g: x.tags, u: tsMs(x.updatedAt) })) })); } catch (e) {} S.libErr = ''; paintLists(); if (window.__fl.smartSchedule) window.__fl.smartSchedule();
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
    const f = fb(); try { if (window.__fl.bin) await window.__fl.bin.addSong(id); } catch (e) {} if (S.cur && S.cur.id === id) openDraft();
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
    h += '</div>' + (window.__fl.settingsHTML ? window.__fl.settingsHTML() : '') + '<div class="card"><h3>Editing</h3><div class="kv"><span>Open chord keypad when I tap a bar</span><button class="chip" data-act="autokeys">' + (S.autoKeys ? 'On' : 'Off') + '</button></div></div>' + (window.__fl.youExtra ? window.__fl.youExtra() : '');
    h += '<div class="card"><h3>App &amp; help</h3><div class="actions" style="grid-template-columns:repeat(3,1fr);padding:8px 8px 0"><button data-help="guide"><i class="fas fa-circle-question"></i><span>Help &amp; guide</span></button><button data-help="new"><i class="fas fa-star"></i><span>What&#39;s new</span></button><button data-help="tour"><i class="fas fa-route"></i><span>Take the tour</span></button></div><div class="actions" style="grid-template-columns:repeat(2,1fr);padding:8px"><button data-pwa="1"><i class="fas fa-download"></i><span>Install app</span></button><button data-dg="open"><i class="fas fa-bug"></i><span>Diagnostics</span></button></div><div class="kv"><span>Version</span><b>' + VERSION + '</b></div><div style="padding:10px"><a class="lnk" href="../">Open the full Classic app</a></div></div>';
    return window.__fl.groupSettings ? window.__fl.groupSettings(h) : h;
  }
  function soonHTML(name, stage, what) {
    return '<div class="tabnote"><h2 style="margin:0 0 8px">' + name + '</h2><p>' + what + '</p><p><b>Not in the facelift yet</b> (planned for stage ' + stage + '). It works in the Classic app today:</p><p><a href="../">Open Classic</a></p></div>';
  }

  /* ------------------------------------------------------------ auth screen */
  function authHTML() {
    const m = S.authMode; const busy = S.authBusy ? ' disabled' : '';
    const title = m === 'signup' ? 'Create your account' : m === 'reset' ? 'Reset password' : 'Welcome back';
    const sub = m === 'signup' ? 'Songs you save are kept in the cloud and shared live with your band.' : m === 'reset' ? 'We will email you a link to choose a new password.' : 'Sign in to open your songs.';
    let h = '<div class="authcard"><img class="alogo" src="icon-192.png" alt="" width="68" height="68"><div class="aname">Chord Chart Studio</div><h1>' + title + '</h1><p>' + sub + '</p>';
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
    if (u) { S.guest = false; try { localStorage.removeItem('ccs_guest'); localStorage.setItem('ccs_wasin', '1'); } catch (e) {} } else if (had) { try { localStorage.removeItem('ccs_wasin'); } catch (e) {} }
    paintAuth(); subscribeLibrary(); fabSync();
    if (!u && !S.cur) openDraft();
    if (u && !had) { const first = S.songs.length === 0; if (S.cur && S.cur.mode === 'draft') { /* keep the draft open until the user picks a song */ } if (S.startedOn !== 'lib' && S.view === 'chart') { let lg = 'lib'; try { lg = window.CCSSET.get().launch || 'lib'; } catch (x) {} if (lg === 'set' || lg === 'lib') showView(lg); } }
    if (!u && had) { openDraft(); }
    paintLists(); paintStatus(); $('#v-you').innerHTML = youHTML();
  }

  /* ------------------------------------------------------------ keypad (bottom dock on phones, side panel on wide landscape) */
  const rawWide = () => matchMedia('(min-width:700px) and (orientation:landscape)').matches || matchMedia('(min-width:1100px)').matches;
  /* the right-hand tools panel can be hidden; on a portrait tablet it starts hidden, on a landscape screen it starts open */
  const HWK = { on: (function () { try { return window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches; } catch (e) { return false; } })() };
  const keypadAuto = () => { try { return String(window.CCSSET.get().keypadMode || 'auto'); } catch (e) { return 'auto'; } };
  const rightHidden = () => { const km = keypadAuto(); if (!S.rtForce && (km === 'manual' || (km === 'auto' && HWK.on))) return true; try { const v = localStorage.getItem('ccs_right'); if (v === '1') return false; if (v === '0') return true; } catch (e) {} return (!rawWide() && innerWidth >= 700) || (innerHeight < 500 && innerWidth < 1000); };
  const isChart = () => S.view === 'chart';
  const isWide = () => rawWide() && !rightHidden() && isChart();
  /* the side panes belong to the chart: on Library, Setlists and Settings only the centre pane is shown */
  const leftHidden = () => { try { return localStorage.getItem('ccs_left') === '0'; } catch (e) { return false; } };
  function rightApply() {
    const hid = rightHidden(), b = document.body, ch = isChart(); b.classList.toggle('noright', hid && innerWidth >= 700); b.classList.toggle('solo', !ch && innerWidth >= 700);
    const lh = leftHidden(); b.classList.toggle('noleft', lh && innerWidth >= 1100);
    const t = document.getElementById('rtOpen'); if (t) t.style.display = hid && innerWidth >= 700 && ch ? '' : 'none';
    const u = document.getElementById('ltOpen'); if (u) u.style.display = lh && innerWidth >= 1100 && ch ? '' : 'none';
  }
  function leftSet(show) { try { localStorage.setItem('ccs_left', show ? '1' : '0'); } catch (e) {} rightApply(); }
  function rightSet(show) { S.rtForce = !!show; try { localStorage.setItem('ccs_right', show ? '1' : '0'); } catch (e) {} rightApply(); applyWide(); }
  /* swipe gestures for the right panel: swipe it to the right to hide; swipe in from the right edge to bring it back */
  (function () {
    let g = null;
    document.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || innerWidth < 700) return; const inR = e.target.closest && e.target.closest('#right'), hid = document.body.classList.contains('noright'); if (e.target.closest && e.target.closest('input,select,textarea,.swp,[type=range]')) return;
      if (!isChart()) { g = null; return; } const inL = e.target.closest && e.target.closest('#left'), lh = document.body.classList.contains('noleft');
      if (inR && !hid) g = { id: e.pointerId, x: e.clientX, y: e.clientY, k: 'hide' }; else if (hid && e.clientX > innerWidth - 36) g = { id: e.pointerId, x: e.clientX, y: e.clientY, k: 'show' }; else if (inL && !lh && innerWidth >= 1100) g = { id: e.pointerId, x: e.clientX, y: e.clientY, k: 'lhide' }; else if (lh && e.clientX < 36 && innerWidth >= 1100) g = { id: e.pointerId, x: e.clientX, y: e.clientY, k: 'lshow' }; else g = null; }, true);
    document.addEventListener('pointerup', e => { if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x, dy = e.clientY - g.y, k = g.k; g = null; if (Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.6) return; if (k === 'hide' && dx > 0) rightSet(false); else if (k === 'show' && dx < 0) rightSet(true); else if (k === 'lhide' && dx < 0) leftSet(false); else if (k === 'lshow' && dx > 0) leftSet(true); }, true);
    document.addEventListener('pointercancel', () => { g = null; }, true);
  })();
  function applyWide() { rightApply(); const w = isWide(); document.body.classList.toggle('wide', w); if (w && S.dock) closeDock(); render(); }
  const chordStr = k => k.root ? k.root + k.q + (k.bass ? '/' + k.bass : '') + (k.mods || '') : '';
  const slotsOf = b => (b.slots && b.slots.length ? b.slots : ['']);
  const QUALS_X = QUALS.concat(['m6', 'maj9', 'm9', '11', '13', '7sus4', 'dim7', '7b9', '7#9', '7b5', 'add11', 'mmaj7', 'maj7#11', 'm11']);
  function kpHTML(mode) {
    const inline = mode === 'side', full = mode === 'full', ext = full || inline;
    const sb = selBar();
    if (!sb) return '<div class="legend" style="padding:10px 4px">Tap a bar to start typing chords. On a physical keyboard just type them: C, Am7, F#m, G/B. Space or → goes to the next bar.</div>' + (inline ? '' : '<button class="btn" data-k="close" style="margin:6px 0 0">Done</button>');
    const song = S.cur.song, sec = song.sections[sb.si], line = sec.lines[sb.li];
    const flat = []; let n = 0; song.sections.forEach((sc, si) => sc.lines.forEach((l, li) => { flat.push({ si, li, l, n0: n }); n += l.length; }));
    const ci = flat.findIndex(x => x.si === sb.si && x.li === sb.li);
    const slots = slotsOf(sb.bar); if (S.slot >= slots.length) S.slot = slots.length - 1;
    S.kp = parseChord(slots[S.slot]);
    let h = '';
    h += '<div class="kphead"><b>' + esc(sec.name) + '</b><span>line ' + (sb.li + 1) + '/' + sec.lines.length + '</span><span class="barstep"><button data-lb="-" data-si="' + sb.si + '" data-li="' + sb.li + '" aria-label="Fewer bars in this line">−</button><b>' + line.length + ' bars</b><button data-lb="+" data-si="' + sb.si + '" data-li="' + sb.li + '" aria-label="More bars in this line">+</button></span><span class="grow"></span><button class="ajbtn' + (window.CCSSET.get().autoJump ? ' on' : '') + '" data-k="ajump" aria-label="Auto jump to next bar" title="Auto jump to next bar">⚡</button>' + (inline ? '' : '<button class="tabbtn" data-dk="' + (S.dockTab === 'edit' ? 'keys' : 'edit') + '">' + (S.dockTab === 'edit' ? 'Chords' : 'Edit') + '</button><button class="done" data-k="close">Done</button>') + '</div>';
    if (!inline && S.dockTab === 'edit') return h + editPanelHTML({ cols: 4 });
    if (full) [ci - 1, ci, ci + 1].forEach(k => { const x = flat[k]; if (!x) return; h += '<div class="kpline' + (k !== ci ? ' dim' : '') + '" style="grid-template-columns:repeat(' + Math.max(1, x.l.length) + ',minmax(0,1fr))">' + x.l.map((b, i) => '<div class="mini' + (b.bid === S.sel ? ' on' : '') + '" data-sb="' + esc(b.bid) + '"><i>' + (x.n0 + i + 1) + '</i>' + slotsOf(b).map((t, q) => '<span class="ms' + (b.bid === S.sel && q === S.slot ? ' on' : '') + '" data-ms="' + q + '">' + (t ? fmtChord(t) : '·') + '</span>').join('') + '</div>').join('') + '</div>'; });
    if (S.jumpOn) h += '<i class="kpj" style="animation-duration:' + S.jumpDur + 's"></i>';
    h += '<div class="kprow"><span class="now">' + (slots[S.slot] ? fmtChord(slots[S.slot]) : '<em>empty</em>') + '</span><div class="chips">' + slots.map((x, i) => '<button data-sl="' + i + '"' + (i === S.slot ? ' class="on"' : '') + '>' + (i + 1) + '</button>').join('') + '<button data-k="beat" class="' + (S.beatRow ? 'on' : '') + '" aria-label="Place on a beat" title="Place on a beat">♩</button>' + (slots.length < 8 ? '<button data-addslot="1" aria-label="Add slot">+</button>' : '') + (slots.length > 1 ? '<button data-delslot="1" aria-label="Remove slot" style="color:var(--danger)">−</button>' : '') + '</div></div>';
    if (S.beatRow) h += beatRowHTML(sb.bar, slots);
    if (S.typeMode) h += '<div class="kptype"><input id="kpText" class="fld" value="' + esc(splitMods(slots[S.slot] || '').base) + '" placeholder="Type a chord, e.g. F#m7, then Enter" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="next"></div><div class="kpacc" role="toolbar" aria-label="Typing shortcuts">' + [['prev', '‹ Bar'], ['next', 'Bar ›'], ['tab', 'Split ÷'], ['m', 'm'], ['7', '7'], ['maj7', 'maj7'], ['sus4', 'sus4'], ['dim', 'dim'], ['add9', 'add9'], ['/', '/'], ['#', '♯'], ['b', '♭']].map(x => '<button type="button" data-acc="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>';
    const R = S.flat ? FLAT : SHARP;
    h += '<div class="keys roots">' + R.map(r => '<button data-r="' + r + '"' + (r === S.kp.root ? ' class="on"' : '') + '>' + pretty(r) + '</button>').join('') + '</div>';
    const bassRow = '<div class="keys bass"><button class="q' + (!S.kp.bass ? ' on' : '') + '" data-b="">no bass</button>' + R.map(r => '<button class="q' + (r === S.kp.bass ? ' on' : '') + '" data-b="' + r + '">/' + pretty(r) + '</button>').join('') + '</div>';
    const qualRow = '<div class="keys quals">' + (ext ? QUALS_X : QUALS).map(q => '<button class="q' + (q === S.kp.q && S.kp.root ? ' on' : '') + '" data-q="' + q + '">' + (q || 'maj') + '</button>').join('') + '</div>';
    if (ext) h += qualRow + bassRow; else h += S.bassMode ? bassRow : qualRow;
    { const mm = S.kp.mods || ''; const M = (m, lab, tip) => '<button class="q' + (mm.indexOf(m) >= 0 ? ' on' : '') + '" data-mod="' + m + '" title="' + tip + '">' + lab + '</button>'; h += '<div class="keys marks">' + M('_H', 'Hold', 'Hold this chord') + M('_S', 'Stop', 'Stop (short hit)') + M('.', 'Dot', 'Dotted') + M('_T', 'Tie', 'Tie to the next chord') + M('_P', 'Push', 'Push: the chord comes in just before the beat (off-beat)') + '</div>'; }
    h += '<div class="krow" style="--kc:' + (ext ? 6 : 7) + '"><button data-k="prev">‹ Bar</button><button data-k="next">Bar ›</button>' + (ext ? '' : '<button data-k="bassmode"' + (S.bassMode ? ' class="on"' : '') + '>/ Bass</button>') + '<button data-k="flat">♯/♭</button><button data-k="same" aria-label="Repeat previous chord">%</button><button data-k="type"' + (S.typeMode ? ' class="on"' : '') + ' aria-label="Type with the device keyboard">⌨</button><button data-k="clear" class="clr">⌫</button></div>';
    return h;
  }
  const OFFS = [[0, 'on'], [0.25, 'e'], [0.333, '⅓'], [0.5, '&'], [0.667, '⅔'], [0.75, 'a']];
  function curPos(b, k, n) { const v = b.pos && b.pos[k]; return v != null ? v : null; }
  function beatRowHTML(b, slots) {
    const nb = beatsOf(b), p = curPos(b, S.slot, slots.length), bi = p == null ? -1 : Math.floor(p + 1e-6), off = p == null ? 0 : p - bi;
    let h = '<div class="keys beatrow" style="--kc:' + Math.min(nb + 1, 9) + '"><button class="q' + (p == null ? ' on' : '') + '" data-bt="auto">Auto</button>';
    for (let i = 0; i < nb; i++) h += '<button class="q' + (i === bi ? ' on' : '') + '" data-bt="' + i + '">' + (i + 1) + '</button>';
    h += '</div><div class="keys beatrow" style="--kc:6">' + OFFS.map(o => '<button class="q' + (p != null && Math.abs(off - o[0]) < 0.01 ? ' on' : '') + '" data-bo="' + o[0] + '">' + o[1] + '</button>').join('') + '</div>';
    return h;
  }
  function setPos(fn) {
    const sb = selBar(); if (!sb || !canEdit()) return; const n = slotsOf(sb.bar).length, k = S.slot;
    mutate(s => { const q = locate(s, S.sel); const b = s.sections[q.si].lines[q.li][q.bi]; const cur = b.pos && b.pos[k] != null ? b.pos[k] : null; const v = fn(cur, beatsOf(b), n, k); if (!Array.isArray(b.pos)) b.pos = []; while (b.pos.length < n) b.pos.push(null); b.pos[k] = v; if (!b.pos.some(x => x != null)) delete b.pos; });
    render();
  }
  function paintKp() {
    const ok = !!(S.cur && S.cur.song && canEdit());
    if (!ok && S.dock) closeDock();
    const wide = document.body.classList.contains('wide');
    const typing = document.activeElement && document.activeElement.id === 'kpText';
    /* while the chord field has focus, update the keypad in place: moving or replacing a focused input closes the phone keyboard */
    const morph = (from, to) => {
      if (from.nodeType !== to.nodeType || from.nodeName !== to.nodeName) { from.replaceWith(to.cloneNode(true)); return; }
      if (from.nodeType === 3) { if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue; return; }
      if (from.nodeType !== 1) return; if (from.id === 'kpText') return;
      [...from.attributes].forEach(at => { if (!to.hasAttribute(at.name)) from.removeAttribute(at.name); }); [...to.attributes].forEach(at => { if (from.getAttribute(at.name) !== at.value) from.setAttribute(at.name, at.value); });
      const fc = [...from.childNodes], tc = [...to.childNodes]; const n = Math.max(fc.length, tc.length);
      for (let i = 0; i < n; i++) { if (!fc[i]) from.appendChild(tc[i].cloneNode(true)); else if (!tc[i]) fc[i].remove(); else morph(fc[i], tc[i]); }
    };
    const fill = (el, html) => { if (!el) return; if (typing && $('#kpText', el)) { const tmp = document.createElement('div'); tmp.innerHTML = html; if ($('#kpText', tmp)) { morph(el, tmp); return; } } el.innerHTML = html; };
    if (S.dock && !wide) { $('#dock').classList.toggle('full', !!S.dockFull); fill($('#dockBody'), kpHTML(S.dockFull ? 'full' : 'half')); sizeDock(); }
    const w = $('#kpWide'); if (w) fill(w, ok ? kpHTML('side') : '');
    if (typing) { const t = $('#kpText'); const sb2 = selBar(); if (t && sb2) { const v = slotsOf(sb2.bar)[S.slot] || ''; if (t.value !== v && !S.typingInput) t.value = v; } }
  }
  function sizeDock() { const d = $('#dock'); const h = d.offsetHeight; document.documentElement.style.setProperty('--dockh', h + 'px'); }
  function ensureVisible() {
    const el = $('.bar[data-bid="' + CSS.escape(S.sel || '') + '"]'); const v = $('#v-chart'); if (!el || !v) return;
    const vr = v.getBoundingClientRect(), er = el.getBoundingClientRect();
    let bottom = vr.bottom; if (S.dock) { const dr = $('#dock').getBoundingClientRect(); bottom = Math.min(bottom, dr.top); }
    const sbar = $('#selbarHost .selbar'); if (sbar) bottom = Math.min(bottom, sbar.getBoundingClientRect().top);
    if (er.bottom > bottom - 12) v.scrollTop += er.bottom - bottom + 24; else if (er.top < vr.top + 8) v.scrollTop -= vr.top - er.top + 24;
  }
  function openDock() { S.dock = true; $('#dock').classList.add('on'); $('#dock').classList.toggle('full', !!S.dockFull); document.body.classList.add('dockopen'); paintKp(); ensureVisible(); }
  function closeDock() { S.dock = false; $('#dock').classList.remove('on', 'dragging'); $('#dock').style.height = ''; document.body.classList.remove('dockopen'); document.documentElement.style.removeProperty('--dockh'); }
  function openKeypad() {
    if (!canEdit()) { toast('View only: you can’t edit this song.'); return; }
    if (S.view !== 'chart') showView('chart');
    if (!S.sel) { const ids = allBids(); if (!ids.length) return; S.sel = ids[0]; S.slot = 0; S.typing = false; render(); }
    if (!document.body.classList.contains('wide')) openDock(); else { if (rightHidden()) { rightSet(true); } paintKp(); }
  }
  function toggleMod(mod) {
    const sb = selBar(); if (!sb) { toast('Tap a bar first.'); return; } const cur = slotsOf(sb.bar)[S.slot] || ''; if (!cur) { toast('Type a chord first.'); return; }
    const { base, mods } = splitMods(cur); let m = mods.split(/(?=_|\.)/).filter(Boolean); const on = m.includes(mod);
    m = m.filter(x => x !== mod); if (!on) { if (mod === '_H') m = m.filter(x => x !== '_S'); if (mod === '_S') m = m.filter(x => x !== '_H'); m.push(mod); }
    S.typing = false; setSlotText(S.sel, S.slot, base + m.join('')); buzz(6); jumpArm();
  }
  let jumpT = null;
  function jumpClear() { if (jumpT) { clearTimeout(jumpT); jumpT = null; } if (S.jumpOn) { S.jumpOn = false; $$('.kpj').forEach(e => e.remove()); } }
  function jumpArm() {
    jumpClear(); const st = window.CCSSET.get(); if (!st.autoJump || !canEdit() || !S.sel) return;
    const sel = S.sel, slot = S.slot, sb = selBar(); if (!sb || !slotsOf(sb.bar)[slot]) return;
    S.jumpOn = true; S.jumpDur = Math.max(1, Number(st.jumpDelay) || 1); paintKp();
    jumpT = setTimeout(() => { jumpT = null; S.jumpOn = false; if (S.sel === sel && S.slot === slot) moveBar(1, true); else $$('.kpj').forEach(e => e.remove()); }, S.jumpDur * 1000);
  }
  function applyKp() { if (!S.sel) return; S.typing = false; setSlotText(S.sel, S.slot, chordStr(S.kp)); buzz(6); jumpArm(); }
  function setSel(bid, slot, quiet) { jumpClear(); S.sel = bid; S.slot = slot || 0; S.typing = false; if (!S.keepAnchor) { S.anchor = null; S.selKind = 'bars'; S.rangeMode = false; } render(); ensureVisible(); if (!quiet) buzz(5); }
  /* backspace across bars, like text: erase here; when there is nothing here, step back one slot or bar and erase there */
  /* typing box: Space on an empty box skips to the next bar; Backspace on an empty box erases backwards across slots, bars and lines */
  let kpLast = 0;
  function kpSync() { setTimeout(() => { const t = $('#kpText'), sb = selBar(); if (t && sb) { t.value = splitMods(slotsOf(sb.bar)[S.slot] || '').base; t.focus(); try { t.setSelectionRange(t.value.length, t.value.length); } catch (x) {} } }, 30); }
  function kpBack() { if (Date.now() - kpLast < 120) return; kpLast = Date.now(); backErase(false); kpSync(); }
  function kpSkip() { if (Date.now() - kpLast < 120) return; kpLast = Date.now(); moveBar(1, false); kpSync(); }
  function backErase(whole) {
    if (!S.sel || !canEdit()) return; const sb = selBar(); if (!sb) return; const slots = slotsOf(sb.bar), cur = slots[S.slot] || '';
    if (cur) { S.typing = whole ? false : true; setSlotText(S.sel, S.slot, whole ? '' : cur.slice(0, -1), !whole && S.typing); if (whole) S.typing = false; return; }
    const ids = allBids(); let bi = ids.indexOf(S.sel), slot = S.slot - 1;
    if (slots.length > 1 && S.slot === slots.length - 1) mutate(s => { const q = locate(s, S.sel); const bb = s.sections[q.si].lines[q.li][q.bi]; bb.slots.pop(); if (bb.pos) { bb.pos.pop(); if (!bb.pos.some(x => x != null)) delete bb.pos; } });
    if (slot < 0) { if (bi <= 0) return; bi--; const q = locate(S.cur.song, ids[bi]); const pb = S.cur.song.sections[q.si].lines[q.li][q.bi]; slot = slotsOf(pb).length - 1; }
    setSel(ids[bi], Math.max(0, slot), true);
    const nb = selBar(); if (!nb) return; const t = slotsOf(nb.bar)[S.slot] || ''; if (t) { setSlotText(S.sel, S.slot, whole ? '' : t.slice(0, -1)); S.typing = !whole; }
  }
  /* a tie is an arc from the tied chord to the next chord, across the bar line (or a short tail at the end of a line) */
  function drawTies(root) {
    (root || document).querySelectorAll('.row').forEach(row => {
      row.querySelectorAll('.tiearc').forEach(n => n.remove());
      const tied = [...row.querySelectorAll('.cm.tie')]; if (!tied.length) return; const slots = [...row.querySelectorAll('.slot:not(.empty)')], rr = row.getBoundingClientRect();
      tied.forEach(cm => {
        const slot = cm.closest('.slot'), ix = slots.indexOf(slot); if (ix < 0) return; const a = cm.getBoundingClientRect(), nx = slots[ix + 1], b = nx ? (nx.querySelector('.cm') || nx).getBoundingClientRect() : null;
        const x1 = a.right - rr.left + 1, x2 = b ? Math.max(x1 + 10, b.left - rr.left - 1) : x1 + 20; const el = document.createElement('i'); el.className = 'tiearc'; el.style.left = x1 + 'px'; el.style.width = (x2 - x1) + 'px'; el.style.top = (a.bottom - rr.top - 3) + 'px'; row.appendChild(el);
      });
    });
  }
  /* a tie on the last chord of a line carries on to the first chord of the next line: draw a short lead-in arc there */
  const _drawTies = drawTies;
  drawTies = function (root) {
    _drawTies(root); const rows = [...(root || document).querySelectorAll('.row')];
    rows.forEach((row, i) => { const nx = rows[i + 1]; if (!nx) return; const slots = [...row.querySelectorAll('.slot:not(.empty)')], last = slots[slots.length - 1]; if (!last || !last.querySelector('.cm.tie')) return;
      const fs = nx.querySelector('.slot:not(.empty)'); const first = fs && (fs.querySelector('.cm') || fs); if (!first) return; const rr = nx.getBoundingClientRect(), b = first.getBoundingClientRect(), x2 = Math.max(14, b.left - rr.left - 1), x1 = Math.max(0, x2 - 22);
      const el = document.createElement('i'); el.className = 'tiearc'; el.style.left = x1 + 'px'; el.style.width = (x2 - x1) + 'px'; el.style.top = (b.bottom - rr.top - 2) + 'px'; nx.appendChild(el); });
  };
  window.addEventListener('resize', () => { try { drawTies(document); } catch (e) {} });
  /* Tab: split the bar whole → half → quarter → eighth (chords keep their beats), then go to the next bar. Shift+Tab goes back a spot. */
  function tabStep(back) {
    let tm = 'note'; try { tm = window.CCSSET.get().tabMode || 'note'; } catch (x) {}
    if (tm === 'note' && !back && S.sel && canEdit()) {
      const sb = selBar();
      if (sb) { const L = slotsOf(sb.bar).length, n = [1, 2, 4, 8].find(v => v > L);
        if (n) { const f = n / L; const cur = S.slot; mutate(s => { const q = locate(s, S.sel); const b = s.sections[q.si].lines[q.li][q.bi]; b.slots = regrid(b.slots && b.slots.length ? b.slots : [''], n); S.slot = Math.min(n - 1, Math.max(cur * f + 1, 1)); }); S.typing = false; render(); return; }
        moveBar(1, true); return; } }
    moveSlot(back ? -1 : 1);
  }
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
      else if (S.view === 'chart' && S.sel && canEdit() && (l === 'c' || l === 'x' || l === 'v' || l === 'd')) { e.preventDefault(); selOp(l === 'c' ? 'copy' : l === 'x' ? 'cut' : l === 'd' ? 'dup' : 'paste-after'); }
      return;
    }
    if (k === 'Escape') { if (S.lineTools) { hideLineTools(); return; } if (S.anchor || S.rangeMode || S.selKind === 'lines') { selectGroup('desel'); return; } closeSheets(); closeDock(); return; }
    if (e.altKey && /^Digit[1-4]$/.test(e.code) && S.view === 'chart' && S.sel && S.cur && S.cur.song && canEdit() && !document.querySelector('.sheet.on')) { e.preventDefault(); const n = +e.code.slice(5); mutate(s => { const q = locate(s, S.sel); if (!q) return false; const bb = s.sections[q.si].lines[q.li][q.bi], old = bb.slots || ['']; bb.slots = Array.from({ length: n }, (_, i) => old[i] || ''); delete bb.pos; }); if (S.slot >= n) S.slot = n - 1; render(); return; }
    if (e.altKey || S.view !== 'chart' || !S.cur || !S.cur.song || !canEdit()) return;
    if ($('#auth.on') || document.querySelector('.sheet.on')) return;
    const eat = () => { e.preventDefault(); const a = document.activeElement; if (a && a.tagName === 'BUTTON') a.blur(); };
    if (e.shiftKey && S.sel && /^Arrow(Right|Left|Down|Up)$/.test(k)) { eat(); if (!S.anchor) S.anchor = S.sel; S.keepAnchor = true; if (k === 'ArrowRight') moveBar(1, false); else if (k === 'ArrowLeft') moveBar(-1); else if (k === 'ArrowDown') moveLine(1); else moveLine(-1); S.keepAnchor = false; return; }
    if (k === 'ArrowRight' || k === ' ' || k === 'Enter') { eat(); moveBar(1, true); return; }
    if (k === 'ArrowLeft') { eat(); moveBar(-1); return; }
    if (k === 'ArrowDown') { eat(); moveLine(1); return; }
    if (k === 'ArrowUp') { eat(); moveLine(-1); return; }
    if (k === 'Tab') { eat(); tabStep(e.shiftKey); return; }
    if (!S.sel) { if (!/^[A-Ga-g]$/.test(k)) return; }
    if ((k === 'Backspace' || k === 'Delete') && S.sel && (S.anchor || S.selKind === 'lines') && rangeIds().length > 1) { eat(); selOp('clear'); return; }
    if (k === 'Backspace') { eat(); const sb = selBar(); if (!sb) return; const cur = slotsOf(sb.bar)[S.slot] || ''; backErase(false); return; }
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
  /* "ink" is theme-aware: white on dark skins, black on light ones. Exports always print it black. */
  const ADAPT = ['auto', '#000', '#000000', '#111827', '#111111', '#fff', '#ffffff', '#e5e7eb'];
  const inkCol = c => (!c || ADAPT.includes(String(c).toLowerCase())) ? (S.dark ? '#ffffff' : '#000000') : c;
  const INK_DARK = inkCol;
  /* Skins can make the page dark or light whatever the "theme" says, so ink looks at the real paper colour. */
  function paperDark() {
    let d = document.body.classList.contains('dark');
    try { const p = document.querySelector('#v-chart .paper'); const m = p && /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s\/]+([\d.]+))?/.exec(getComputedStyle(p).backgroundColor); if (m && (m[4] == null || +m[4] > 0.5)) d = (0.299 * m[1] + 0.587 * m[2] + 0.114 * m[3]) / 255 < 0.5; } catch (e) {}
    return d;
  }
  S.dark = paperDark();
  let darkT = 0; const themeWatch = () => { clearTimeout(darkT); darkT = setTimeout(() => { const d = paperDark(); if (d !== S.dark) { S.dark = d; paintInk(); paintInkbar(); } }, 40); };
  try { const mo = new MutationObserver(themeWatch); mo.observe(document.body, { attributes: true, attributeFilter: ['class'] }); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-skin', 'class'] }); } catch (e) {}
  /* Apple Pencil: width follows pressure. Builds a filled outline around the centre line. */
  const hasP = pts => pts.length > 2 && pts.some(q => q.p != null);
  function varPath(pts, size) {
    const n = pts.length; let r = pts.map(q => (size / 2) * (0.3 + 1.4 * (q.p == null ? 0.5 : q.p)));
    for (let k = 0; k < 2; k++) r = r.map((v, i) => (r[Math.max(0, i - 1)] + 2 * v + r[Math.min(n - 1, i + 1)]) / 4);
    const L = [], Rr = [];
    for (let i = 0; i < n; i++) { const a0 = pts[Math.max(0, i - 1)], b0 = pts[Math.min(n - 1, i + 1)]; let dx = b0.x - a0.x, dy = b0.y - a0.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; const nx = -dy, ny = dx; L.push({ x: pts[i].x + nx * r[i], y: pts[i].y + ny * r[i] }); Rr.push({ x: pts[i].x - nx * r[i], y: pts[i].y - ny * r[i] }); }
    const side = (s, first) => { let d = ''; for (let i = 1; i < s.length - 1; i++) { const mx = (s[i].x + s[i + 1].x) / 2, my = (s[i].y + s[i + 1].y) / 2; d += 'Q' + s[i].x.toFixed(1) + ' ' + s[i].y.toFixed(1) + ' ' + mx.toFixed(1) + ' ' + my.toFixed(1); } return d + 'L' + s[s.length - 1].x.toFixed(1) + ' ' + s[s.length - 1].y.toFixed(1); };
    const rr = Rr.slice().reverse(); let d = 'M' + L[0].x.toFixed(1) + ' ' + L[0].y.toFixed(1) + side(L) + 'A' + r[n - 1].toFixed(1) + ' ' + r[n - 1].toFixed(1) + ' 0 0 1 ' + rr[0].x.toFixed(1) + ' ' + rr[0].y.toFixed(1) + side(rr) + 'A' + r[0].toFixed(1) + ' ' + r[0].toFixed(1) + ' 0 0 1 ' + L[0].x.toFixed(1) + ' ' + L[0].y.toFixed(1) + 'Z';
    return d;
  }
  /* smooth curve through the points (midpoint quadratic) */
  const smoothD = pts => { if (!pts.length) return ''; let d = 'M' + pts[0].x + ' ' + pts[0].y; for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2; d += 'Q' + pts[i].x + ' ' + pts[i].y + ' ' + mx.toFixed(1) + ' ' + my.toFixed(1); } const l = pts[pts.length - 1]; return d + 'L' + l.x + ' ' + l.y; };
  function strokeSVG(st) {
    const col = inkCol(st.color); const pts = st.points || [];
    if (pts.length === 1) return '<circle cx="' + pts[0].x + '" cy="' + pts[0].y + '" r="' + ((st.size || 3) / 2) + '" fill="' + col + '"/>';
    if (hasP(pts)) return '<path d="' + varPath(pts, st.size || 3) + '" fill="' + col + '" stroke="none"/>';
    return '<path d="' + smoothD(pts) + '" fill="none" stroke="' + col + '" stroke-width="' + (st.size || 3) + '" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  /* ---- notes follow the music, not the screen ----
     Every stroke is saved relative to the bar it was drawn in (or, for a free note in the margin, relative to the nearest line),
     so it lands in the same place on any screen size, in Gig mode and in the PDF / JPG / print, which lay the page out differently. */
  const r4 = v => Math.round(v * 10000) / 10000;
  function inkGeom(p) {
    const pr = p.getBoundingClientRect(), u = 800 / (pr.width || 800);
    const U = r => ({ l: (r.left - pr.left) * u, t: (r.top - pr.top) * u, w: r.width * u, h: r.height * u });
    const bars = {}, rowOf = {}, rows = [];
    p.querySelectorAll('.row').forEach(row => { const g = U(row.getBoundingClientRect()); g.r = g.l + g.w; g.b = g.t + g.h; g.bars = []; row.querySelectorAll(':scope > .bar').forEach(b => { const q = U(b.getBoundingClientRect()); q.r = q.l + q.w; q.b = q.t + q.h; q.bid = b.dataset.bid; bars[q.bid] = q; rowOf[q.bid] = g; g.bars.push(q); }); if (g.bars.length) rows.push(g); });
    const c = rows.length ? { l: Math.min.apply(null, rows.map(r => r.l)), w: Math.max.apply(null, rows.map(r => r.w)) } : { l: 0, w: 800 };
    return { pr, u, bars, rowOf, rows, c };
  }
  function anchorize(st, g) {
    const pts = st.points || []; if (!pts.length || !g.rows.length || !(g.c.w > 0) || pts.some(q => !isFinite(q.x) || !isFinite(q.y))) return null;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; pts.forEach(q => { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); });
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; let bar = null;
    for (const r of g.rows) for (const b of r.bars) if (b.w > 0 && b.h > 0 && cx >= b.l && cx < b.r && cy >= b.t && cy < b.b) bar = b;
    const o = { size: st.size, color: st.color }, mk = (q, nx, ny) => { const n = { x: r4(nx), y: r4(ny) }; if (q.p != null) n.p = q.p; return n; };
    if (bar) { o.a = { k: 'b', b: bar.bid, w: r4(bar.w) }; o.points = pts.map(q => mk(q, (q.x - bar.l) / bar.w, (q.y - bar.t - bar.h / 2) / bar.w)); return o; }
    let row = null, bd = 1e9; for (const r of g.rows) { const d = cy < r.t ? r.t - cy : cy > r.b ? cy - r.b : 0; if (d < bd) { bd = d; row = r; } }
    if (!row) return null;
    let nb = row.bars[0], nd = 1e9; row.bars.forEach(b => { const d = cx < b.l ? b.l - cx : cx > b.r ? cx - b.r : 0; if (d < nd) { nd = d; nb = b; } });
    const e = cy < row.t + row.h / 2 ? 't' : 'b', ey = e === 't' ? row.t : row.b;
    o.a = { k: 'f', b: nb.bid, e, w: r4(g.c.w) }; o.points = pts.map(q => mk(q, (q.x - g.c.l) / g.c.w, (q.y - ey) / g.c.w)); return o;
  }
  function resolveStroke(st, g) {
    const a = st.a; if (!a) return st; const pts = st.points || [], sz = st.size || 3;
    if (a.k === 'b') { const b = g.bars[a.b]; if (!b) return null; const sc = b.w / (a.w || b.w), cy = b.t + b.h / 2; return { size: sz * sc, color: st.color, points: pts.map(q => ({ x: b.l + q.x * b.w, y: cy + q.y * b.w, p: q.p })) }; }
    const r = g.rowOf[a.b]; if (!r) return null; const sc = g.c.w / (a.w || g.c.w), ey = a.e === 't' ? r.t : r.b;
    return { size: sz * sc, color: st.color, points: pts.map(q => ({ x: g.c.l + q.x * g.c.w, y: ey + q.y * g.c.w, p: q.p })) };
  }
  /* strokes from older versions were saved as screen positions: once the page has settled they are tied to their bars */
  let inkMigT = 0, inkRO = null, inkROel = null, inkROraf = 0;
  function inkMigrate(song, p) {
    const w0 = p.getBoundingClientRect().width; clearTimeout(inkMigT);
    inkMigT = setTimeout(() => {
      if (S.view !== 'chart' || !S.cur || S.cur.song !== song || ink) return; const p2 = $('#v-chart .paper'); if (!p2 || Math.abs(p2.getBoundingClientRect().width - w0) > 1) return;
      const g = inkGeom(p2); if (!g.rows.length) return; const list = song.strokes || []; if (!list.some(s => !s.a)) return; let ch = false;
      const out = list.map(s => { if (s.a) return s; const n = anchorize(s, g); if (n) { ch = true; return n; } return s; });
      if (ch) { song.strokes = out; if (canEdit()) edited(); paintInk(); }
    }, 700);
  }
  function paintInk() {
    const p = $('#v-chart .paper'), svg = p && $('.ink', p); if (!svg) return; const r = p.getBoundingClientRect(); if (!r.width) return;
    S.dark = paperDark();
    if (window.ResizeObserver && inkROel !== p) { try { if (!inkRO) inkRO = new ResizeObserver(() => { cancelAnimationFrame(inkROraf); inkROraf = requestAnimationFrame(() => { if (!ink) paintInk(); }); }); else inkRO.disconnect(); inkRO.observe(p); inkROel = p; } catch (e) {} }
    svg.setAttribute('viewBox', '0 0 800 ' + (r.height / r.width * 800).toFixed(1));
    const song = S.cur && S.cur.song, strokes = (song && song.strokes) || []; if (!strokes.length) { svg.innerHTML = ''; return; }
    const g = inkGeom(p); svg.innerHTML = strokes.map(st => { const q = resolveStroke(st, g); return q ? strokeSVG(q) : ''; }).join('');
    if (strokes.some(s => !s.a)) inkMigrate(song, p);
  }
  function paintInkbar() {
    const ib = document.querySelector('header [data-slot=ink]'); if (ib) { ib.classList.toggle('inkon', !!S.ink.on); ib.setAttribute('aria-pressed', S.ink.on ? 'true' : 'false'); }
    const b = $('#inkbar'); const show = (S.ink.on || S.ink.seen) && S.view === 'chart' && canEdit(); b.classList.toggle('on', !!show); { const pp = $('#v-chart .paper'); if (pp) { pp.classList.toggle('inkpad', !!show); pp.classList.toggle('inking', !!(show && S.ink.on)); } } if (!show) return;
    const C2 = ['auto', '#dc2626', '#2563eb', '#16a34a', '#f59e0b'];
    b.classList.toggle('circ', !!S.ink.min);
    const PENSVG = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
    if (S.ink.min) { b.innerHTML = '<button data-ink="max" class="circbtn" aria-label="Open the pencil tools (drag to move)">' + PENSVG + '</button>'; applyInkPos(); return; }
    const ico = (p) => '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
    b.innerHTML = '<button class="grip" data-ink="grip" aria-label="Drag to move the pencil tools"><svg width="14" height="20" viewBox="0 0 14 20" aria-hidden="true"><g fill="currentColor"><circle cx="4" cy="4" r="1.6"/><circle cx="10" cy="4" r="1.6"/><circle cx="4" cy="10" r="1.6"/><circle cx="10" cy="10" r="1.6"/><circle cx="4" cy="16" r="1.6"/><circle cx="10" cy="16" r="1.6"/></g></svg></button><button class="modebtn' + (S.ink.mode === 'type' ? ' on' : '') + '" data-ink="mode" aria-label="Pencil mode: ' + (S.ink.mode === 'type' ? 'Write to type' : 'Draw') + '" title="Draw: the pencil draws on the page. Type: the pencil writes into text boxes.">' + (S.ink.mode === 'type' ? 'Type' : 'Draw') + '</button><span class="sep"></span>' +
      [[2, 4], [4, 8], [8, 13]].map(z => '<button data-ink="size" data-iv="' + z[0] + '" class="' + (S.ink.size === z[0] ? 'on' : '') + '" aria-label="Pen size ' + z[0] + '"><i style="width:' + z[1] + 'px;height:' + z[1] + 'px"></i></button>').join('') + '<span class="sep"></span>' +
      C2.map(c => '<button data-ink="color" data-iv="' + c + '" class="' + (S.ink.color === c && !S.ink.erase ? 'on' : '') + '" aria-label="' + (c === 'auto' ? 'Ink: white on dark pages, black on light pages and in print' : 'Colour (prints dark if it is light)') + '" title="' + (c === 'auto' ? 'Ink: white on dark pages, black on light pages and in print' : 'Colour') + '"><i class="sw' + (c === 'auto' ? ' auto' : '') + '"' + (c === 'auto' ? '' : ' style="background:' + c + '"') + '></i></button>').join('') + '<span class="sep"></span>' +
      '<button data-ink="erase" class="' + (S.ink.erase ? 'on' : '') + '" aria-label="Eraser">' + ico('<path d="M20 20H9l-5-5a2 2 0 0 1 0-3l8-8a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3L11 20"/><path d="M7 12l6 6"/>') + '</button><button data-ink="undo" aria-label="Undo">' + ico('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>') + '</button><button data-ink="redo" aria-label="Redo">' + ico('<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>') + '</button><button data-ink="clear" aria-label="Clear all marks">' + ico('<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>') + '</button><button data-ink="finger" class="' + (S.ink.on ? 'on' : '') + '" aria-label="Draw with finger or mouse" title="Draw with finger or mouse">' + ico('<path d="M9 11V5a2 2 0 0 1 4 0v6"/><path d="M13 10a2 2 0 0 1 4 0v3a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-3l-2-4a2 2 0 0 1 3-2l1 1"/>') + '</button><button data-ink="min" aria-label="Shrink to a dot">–</button><button data-ink="hide" aria-label="Turn the pencil off">✕</button>';
    applyInkPos();
  }
  /* movable palette: position kept as fractions of the work area */
  function applyInkPos() {
    const b = $('#inkbar'); if (!b) return; let p = null; try { p = JSON.parse(lsGet('ccs_inkpos')); } catch (e) {}
    const host = b.offsetParent || document.body, hr = host.getBoundingClientRect(); if (!p || !hr.width) { b.classList.remove('moved'); b.style.left = ''; b.style.top = ''; return; }
    b.classList.add('moved'); const w = b.offsetWidth || 200, h = b.offsetHeight || 44; b.style.left = Math.max(4, Math.min(hr.width - w - 4, p.l * hr.width)) + 'px'; b.style.top = Math.max(4, Math.min(hr.height - h - 4, p.t * hr.height)) + 'px';
  }
  let inkDrag = null, inkDragged = 0, dragRaf = 0, dragNext = null;
  document.addEventListener('pointerdown', e => {
    const g = e.target.closest && e.target.closest('#inkbar [data-ink=grip], #inkbar.circ [data-ink=max]'); if (!g) return;
    const b = $('#inkbar'), host = b.offsetParent || document.body, hr = host.getBoundingClientRect(), br = b.getBoundingClientRect();
    inkDrag = { id: e.pointerId, dx: e.clientX - br.left, dy: e.clientY - br.top, hr, bl: br.left - hr.left, bt: br.top - hr.top, w: br.width, h: br.height, x0: e.clientX, y0: e.clientY, moved: false, nl: 0, nt: 0 }; try { g.setPointerCapture(e.pointerId); } catch (x) {}
  }, true);
  document.addEventListener('pointermove', e => {
    if (!inkDrag || e.pointerId !== inkDrag.id) return; const d = inkDrag; if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return;
    if (!d.moved) { d.moved = true; const b = $('#inkbar'); b.classList.add('moved', 'drag'); b.style.left = d.bl + 'px'; b.style.top = d.bt + 'px'; }
    d.nl = Math.max(4, Math.min(d.hr.width - d.w - 4, e.clientX - d.dx - d.hr.left)); d.nt = Math.max(4, Math.min(d.hr.height - d.h - 4, e.clientY - d.dy - d.hr.top)); e.preventDefault();
    if (!dragRaf) dragRaf = requestAnimationFrame(() => { dragRaf = 0; const b = $('#inkbar'); if (b && inkDrag) b.style.transform = 'translate3d(' + (inkDrag.nl - inkDrag.bl) + 'px,' + (inkDrag.nt - inkDrag.bt) + 'px,0)'; });
  }, { passive: false });
  const endDrag = e => { if (!inkDrag || e.pointerId !== inkDrag.id) return; const d = inkDrag; inkDrag = null; cancelAnimationFrame(dragRaf); dragRaf = 0; if (!d.moved) return; inkDragged = Date.now(); const b = $('#inkbar'); b.style.left = d.nl + 'px'; b.style.top = d.nt + 'px'; b.style.transform = ''; b.classList.remove('drag'); lsSet('ccs_inkpos', JSON.stringify({ l: d.nl / d.hr.width, t: d.nt / d.hr.height })); };
  document.addEventListener('pointerup', endDrag); document.addEventListener('pointercancel', endDrag);
  window.addEventListener('resize', () => applyInkPos());
  /* iPadOS Scribble would turn pen strokes near a text box into typing: in Draw mode text boxes are read-only while the pencil is near */
  let scribT = 0;
  function lockFields(on) { document.querySelectorAll('#v-chart .paper input, #v-chart .paper textarea').forEach(i => { if (on) { if (!i.readOnly) { i.readOnly = true; i.dataset.rolock = '1'; } } else if (i.dataset.rolock) { i.readOnly = false; delete i.dataset.rolock; } }); }
  document.addEventListener('pointerover', e => { if (e.pointerType !== 'pen' || S.ink.mode !== 'free' || S.view !== 'chart') return; lockFields(true); clearTimeout(scribT); scribT = setTimeout(() => lockFields(false), 2500); }, true);
  document.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { clearTimeout(scribT); lockFields(false); } }, true);
  let ink = null, penTapAt = 0, inkRaf = 0, penAt = 0, inkSupp = 0, inkScroll = null;
  const tch = new Map(), CTL = 'button,a,select,label,[data-sec],.kpick,.addline,.addsec';
  const inPaper = e => { const t = e.target; return !!(t && t.closest && t.closest('.paper') && !t.closest(CTL)); };
  const tAvg = () => { let x = 0, y = 0; tch.forEach(q => { x += q.x; y += q.y; }); const n = tch.size || 1; return { x: x / n, y: y / n }; };
  const pPoint = (e, g) => { const q = { x: +((e.clientX - g.r.left) / g.r.width * 800).toFixed(1), y: +((e.clientY - g.r.top) / g.r.width * 800).toFixed(1) }; if (g.pen && e.pressure > 0) q.p = +e.pressure.toFixed(2); return q; };
  /* save strokes without redrawing the whole chart: only the ink layer is repainted */
  function commitStrokes(fn) {
    const c = S.cur; if (!c || !c.song || !canEdit()) return false; const before = JSON.stringify(c.song); const next = JSON.parse(before); next.strokes = fn(next) || []; if (!next.strokes.length) delete next.strokes;
    S.hist.push(before); if (S.hist.length > 80) S.hist.shift(); S.fut = []; c.song = next; edited(); paintInk(); return true;
  }
  /* fewer points, same line: drops points that lie within a fraction of a pixel of the path (keeps pressure changes). Smaller saves, faster redraws. */
  function simplifyPts(pts, eps) {
    const n = pts.length; if (n < 4) return pts; const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1; const st = [[0, n - 1]];
    while (st.length) { const [a, b] = st.pop(); let md = 0, mi = -1; const A = pts[a], B = pts[b], dx = B.x - A.x, dy = B.y - A.y, l2 = dx * dx + dy * dy;
      for (let i = a + 1; i < b; i++) { const P = pts[i]; let t = l2 ? ((P.x - A.x) * dx + (P.y - A.y) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t)); const d = Math.hypot(P.x - (A.x + t * dx), P.y - (A.y + t * dy)); if (d > md) { md = d; mi = i; } }
      if (md > eps && mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); } }
    const out = []; let lp = null; for (let i = 0; i < n; i++) { const q = pts[i]; if (keep[i] || (q.p != null && lp != null && Math.abs(q.p - lp) > 0.12)) { out.push(q); if (q.p != null) lp = q.p; } else if (q.p != null && lp == null) lp = q.p; } return out;
  }
  const segDist = (pts, q) => { let m = 1e9; if (pts.length === 1) return Math.hypot(pts[0].x - q.x, pts[0].y - q.y); for (let i = 1; i < pts.length; i++) { const A = pts[i - 1], B = pts[i], dx = B.x - A.x, dy = B.y - A.y, l2 = dx * dx + dy * dy; let t = l2 ? ((q.x - A.x) * dx + (q.y - A.y) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t)); const d = Math.hypot(q.x - (A.x + t * dx), q.y - (A.y + t * dy)); if (d < m) m = d; } return m; };
  function inkCancel() { if (!ink) return; const g = ink; ink = null; clearTimeout(g.holdT); cancelAnimationFrame(inkRaf); inkRaf = 0; if (g.el) g.el.remove(); if (g.erase && g.erased) paintInk(); }
  function inkDown(e) {
    const pen = e.pointerType === 'pen', touch = e.pointerType === 'touch'; if (pen) penAt = Date.now();
    if (S.view !== 'chart' || !canEdit()) return;
    /* a palm resting beside the Apple Pencil must not select bars, open the keypad or pop up menus */
    if (touch && (S.ink.on || S.ink.seen) && Date.now() - penAt < 800 && e.target.closest && e.target.closest('#v-chart .paper')) { e.stopImmediatePropagation(); return; }
    if (S.ink.mode === 'type') return; if (!pen && !S.ink.on) return; if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (touch && S.ink.on && e.target.closest && e.target.closest('#v-chart')) {   /* a second finger turns drawing into scrolling */
      const now = Date.now(); tch.forEach((q, k) => { if (now - q.t > 4000) tch.delete(k); }); tch.set(e.pointerId, { x: e.clientX, y: e.clientY, t: now });
      if (tch.size > 1) { inkCancel(); const c = tAvg(); inkScroll = { v: $('#v-chart'), x: c.x, y: c.y }; inkSupp = now + 800; e.stopImmediatePropagation(); e.cancelable && e.preventDefault(); return; }
    }
    if (!inPaper(e)) return; const onFld = !pen && !!e.target.closest('input,textarea');   /* on a text box a tap still edits it; dragging from it draws */
    if (touch && Math.max(e.width || 0, e.height || 0) > 56) { e.stopImmediatePropagation(); return; }
    const p = $('#v-chart .paper'); const svg = $('.ink', p); if (!svg) return;
    if (!pen && !onFld) { e.stopImmediatePropagation(); inkSupp = Date.now() + 800; }   /* drawing, not tapping: no selection, no long-press menu, no keypad */
    const erase = S.ink.erase || (pen && (e.buttons & 32)); if (pen && !S.ink.seen) { S.ink.seen = true; paintInkbar(); }
    ink = { p, svg, r: p.getBoundingClientRect(), pts: [], erase, x0: e.clientX, y0: e.clientY, moved: 0, pen, id: e.pointerId, erased: false, el: null, started: false, keep: null, fld: onFld, fldGo: false };
    ink.pts.push(pPoint(e, ink));
    if (!erase) { const el = document.createElementNS('http://www.w3.org/2000/svg', 'path'); el.setAttribute('fill', 'none'); el.setAttribute('stroke', inkCol(S.ink.color)); el.setAttribute('stroke-width', S.ink.size); el.setAttribute('stroke-linecap', 'round'); el.setAttribute('stroke-linejoin', 'round'); if (pen) { el.setAttribute('fill', inkCol(S.ink.color)); el.setAttribute('stroke', 'none'); } svg.appendChild(el); ink.el = el; }
    else { const g = inkGeom(p), list = (S.cur.song.strokes || []).slice(); ink.keep = list; ink.ab = new Map(list.map(st => [st, resolveStroke(st, g)])); }
  }
  function inkAdd(e) {
    const q = pPoint(e, ink);
    if (ink.erase) { const R = 14; const n = ink.keep.length; ink.keep = ink.keep.filter(st => { const a = ink.ab.get(st); return !(a && segDist(a.points, q) < R); }); if (ink.keep.length !== n) { ink.erased = true; ink.svg.innerHTML = ink.keep.map(st => { const a = ink.ab.get(st); return a ? strokeSVG(a) : ''; }).join(''); } return; }
    if (ink.snap) { ink.pts[1] = q; return; } const last = ink.pts[ink.pts.length - 1]; if (Math.hypot(q.x - last.x, q.y - last.y) < 1.4) return; ink.pts.push(q);
  }
  function inkMove(e) {
    if (e.pointerType === 'pen') penAt = Date.now();
    if (e.pointerType === 'touch' && tch.has(e.pointerId)) { tch.set(e.pointerId, { x: e.clientX, y: e.clientY, t: Date.now() }); if (inkScroll && tch.size > 1) { const c = tAvg(); if (inkScroll.v) { inkScroll.v.scrollTop -= c.y - inkScroll.y; inkScroll.v.scrollLeft -= c.x - inkScroll.x; } inkScroll.x = c.x; inkScroll.y = c.y; e.cancelable && e.preventDefault(); return; } }
    if (!ink || e.pointerId !== ink.id) return;
    ink.moved = Math.max(ink.moved, Math.hypot(e.clientX - ink.x0, e.clientY - ink.y0)); if (ink.moved < 3) return;
    if (ink.fld && !ink.fldGo && ink.moved >= 7) { ink.fldGo = true; inkSupp = Date.now() + 800; try { document.activeElement && document.activeElement.blur && document.activeElement.blur(); } catch (x) {} }
    clearTimeout(ink.holdT); ink.holdT = (ink.erase || ink.snap) ? 0 : setTimeout(() => { if (!ink || ink.erase || ink.pts.length < 3) return; const a0 = ink.pts[0], b0 = ink.pts[ink.pts.length - 1]; if (Math.hypot(b0.x - a0.x, b0.y - a0.y) < 30) return; ink.snap = true; ink.pts = [a0, b0]; ink.el.setAttribute('d', 'M' + a0.x + ' ' + a0.y + 'L' + b0.x + ' ' + b0.y); ink.el.setAttribute('fill', 'none'); ink.el.setAttribute('stroke', inkCol(S.ink.color)); ink.el.setAttribute('stroke-width', S.ink.size); ink.pen = false; try { navigator.vibrate && navigator.vibrate(8); } catch (x) {} }, 550);
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : null; (evs && evs.length ? evs : [e]).forEach(ev => inkAdd(ev));
    if (ink.el && !inkRaf) inkRaf = requestAnimationFrame(() => { inkRaf = 0; if (ink && ink.el) ink.el.setAttribute('d', ink.pen && ink.pts.length > 2 ? varPath(ink.pts, S.ink.size) : smoothD(ink.pts)); });
    e.cancelable && e.preventDefault();
  }
  function inkUp(e) {
    if (e.pointerType === 'touch') { tch.delete(e.pointerId); if (tch.size < 2) inkScroll = null; }
    if (!ink || e.pointerId !== ink.id) return; const g = ink; clearTimeout(g.holdT); ink = null; cancelAnimationFrame(inkRaf); inkRaf = 0;
    const tapOnFld = g.fld && !g.fldGo;
    if (!tapOnFld && (!g.pen || g.moved >= 3)) inkSupp = Date.now() + 600;
    if (g.moved < 3 || tapOnFld) {
      if (g.el) g.el.remove();
      if (g.pen) { penTapAt = Date.now(); const under = document.elementFromPoint(e.clientX, e.clientY); const bar = under && under.closest('.bar'); if (bar) { const sl = under.closest('.slot'); setSel(bar.dataset.bid, sl ? +sl.dataset.slot : 0); } }
      return;
    }
    if (g.erase) { if (g.erased) commitStrokes(() => g.keep); return; }
    if (g.pts.length < 2) g.pts.push({ x: g.pts[0].x + 0.1, y: g.pts[0].y });
    if (g.pts.length > 3) g.pts = simplifyPts(g.pts, 0.45);
    let st = { points: g.pts, size: S.ink.size, color: S.ink.color }; if (g.pts.length === 2) st.points = g.pts.map(q => ({ x: q.x, y: q.y }));
    try { const pp = g.p.isConnected ? g.p : $('#v-chart .paper'); const an = pp && anchorize(st, inkGeom(pp)); if (an) st = an; } catch (x) {}
    commitStrokes(s => (s.strokes || []).concat([st]));
  }
  function bindInk() {
    document.addEventListener('pointerdown', inkDown, true); document.addEventListener('pointermove', inkMove, { passive: false }); document.addEventListener('pointerup', inkUp); document.addEventListener('pointercancel', inkUp);
    document.addEventListener('pointerover', e => { if (e.pointerType === 'pen') penAt = Date.now(); }, true);
    /* taps that belong to drawing or to a resting palm never reach the chart (no bar selection, no keypad) */
    document.addEventListener('click', e => {
      const t = e.target; if (S.view !== 'chart' || !t || !t.closest || !t.closest('#v-chart')) return; const now = Date.now(), inPap = t.closest('.paper'), ctl = t.closest(CTL);
      const palm = e.pointerType === 'touch' && (S.ink.on || S.ink.seen) && now - penAt < 800;
      const drawing = S.ink.on && S.ink.mode !== 'type' && inPap && !ctl && !t.closest('input,textarea');
      const after = now < inkSupp && inPap && !ctl && !t.closest('input,textarea');
      if (palm || drawing || after) { e.stopImmediatePropagation(); e.preventDefault(); }
    }, true);
    document.addEventListener('touchstart', e => { const t = e.touches[0]; if (t && t.touchType === 'stylus' && e.target.closest && e.target.closest('.paper') && !e.target.closest('button')) e.preventDefault(); }, { passive: false });
    document.addEventListener('pointerover', e => { if (e.pointerType === 'pen' && e.target.closest && e.target.closest('#v-chart')) $('#v-chart').classList.add('penhover'); });
    document.addEventListener('pointerout', e => { if (e.pointerType === 'pen' && !e.relatedTarget) $('#v-chart').classList.remove('penhover'); });
    window.addEventListener('resize', () => { applyWide(); });
  }

  /* Gig mode: the same notes, laid over the performance pages. Colour follows the gig theme (white on dark, black on light). */
  window.__fl = Object.assign(window.__fl || {}, { inkOverlay(host, song, dark) {
    if (!host) return; const old = host.querySelector(':scope > svg.ink'); if (old) old.remove();
    const list = ((song && song.strokes) || []).filter(x => x && x.a); const r = host.getBoundingClientRect(); if (!list.length || !r.width) return;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    const g = inkGeom(host), was = S.dark; S.dark = !!dark;
    try { const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'ink'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('viewBox', '0 0 800 ' + (r.height / r.width * 800).toFixed(1)); svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4'; svg.innerHTML = list.map(x => { const q = resolveStroke(x, g); return q ? strokeSVG(q) : ''; }).join(''); host.appendChild(svg); } finally { S.dark = was; }
  } });

  /* ---- save / save as ---- */
  async function saveNow() {
    const c = S.cur; if (!c || !c.song) return;
    if (c.mode === 'draft') {
      saveDraftNow();
      if (S.user) { try { const id = await createSong(c.song); try { localStorage.removeItem(DRAFT_KEY); } catch (e) {} openCloud(id); toast('Green: synced to your library'); } catch (e) { toast(C.friendlyError(e)); } }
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
  function openMore() {
    const edit = canEdit() ? '' : ' disabled', B = (attr, ic, label, extra) => '<button ' + attr + (extra || '') + '><i class="fas fa-' + ic + '"></i><span>' + label + '</span></button>', H = t => '<div class="mgh">' + t + '</div>';
    $('#moreActs').innerHTML =
      H('Song') + B('data-newsong="1"', 'file-circle-plus', 'New song') + B('data-act="save"', 'floppy-disk', 'Save') + B('data-act="saveas"', 'copy', 'Save as…') + B('data-act="info"', 'music', 'Song details', edit) + B('data-nt="history"', 'clock-rotate-left', 'History') + B('data-nt="open"', 'comment-dots', 'Notes') +
      H('Share &amp; perform') + B('data-act="preview"', 'eye', 'Preview') + B('data-act="download"', 'file-export', 'Download &amp; import') + B('data-act="share"', 'share-nodes', 'Share') + B('data-act="gig"', 'guitar', 'Gig mode') + B('data-aud="1"', 'file-audio', 'Practice audio') +
      H('Chart tools') + B('data-act="keys"', 'keyboard', 'Chords') + B('data-act="props"', 'sliders', 'Bar options', edit) + B('data-vw="open"', 'eye', 'View') + B('data-split="open"', 'table-cells-large', 'Split bars', edit) + B('data-pr="open"', 'stopwatch', 'Practice') + B('data-pos="open"', 'hand-point-up', 'Chord positions') + B('data-lay="open"', 'layer-group', 'Layering planner') +
      B('data-act="ink"', 'pencil', 'Pencil ' + (S.ink.on ? 'on' : 'off'), edit + (S.ink.on ? ' class="on"' : '')) + B('data-act="midi"', 'plug', S.midi.on ? 'MIDI ' + (S.midi.status === 'listening' ? 'on' : S.midi.status) : 'MIDI off', edit + (S.midi.on ? ' class="on"' : '')) +
      '<button data-help="guide"><i class="fas fa-circle-question"></i><span>Help &amp; guide</span></button><button data-help="new"><i class="fas fa-star"></i><span>What&#39;s new</span></button><button class="mgset" data-goview="you" style="grid-column:1/-1"><i class="fas fa-gear"></i><span>Settings, install, diagnostics</span></button><div class="legend" style="grid-column:1/-1;text-align:center;margin:2px 0 0">Facelift ' + VERSION + '</div>';
    openSheet('#sheetMore');
  }
  async function doAct(a) {
    if (a === 'autokeys') { S.autoKeys = !S.autoKeys; try { localStorage.setItem('ccs_autokeys', S.autoKeys ? '1' : '0'); } catch (e) {} $('#v-you').innerHTML = youHTML(); return; }
    if (a === 'share') { if (window.__fl.quickShare) window.__fl.quickShare(); return; }
    if (a === 'dl') { if (window.__fl.ioSheet) window.__fl.ioSheet(); return; }
    if (a === 'save') { closeSheets(); saveNow(); }
    else if (a === 'saveas') { closeSheets(); setTimeout(openSave, 60); }
    else if (a === 'savecopy') saveCopy();
    else if (a === 'download') { closeSheets(); if (window.__fl.ioSheet) setTimeout(window.__fl.ioSheet, 60); else download(); }
    else if (a === 'more') openMore();
    else if (a === 'keys') { closeSheets(); openKeypad(); }
    else if (a === 'info') { closeSheets(); setTimeout(openInfo, 60); }
    else if (a === 'preview') { closeSheets(); setPreview(true); }
    else if (a === 'gig') { closeSheets(); if (window.__fl.gigStart) window.__fl.gigStart(); else if (window.__fl.gigOpen) window.__fl.gigOpen(); else toast('Gig mode is loading…'); }
    else if (a === 'props') { closeSheets(); if (!S.sel) { toast('Tap a bar first.'); return; } if (window.__fl.barProps) window.__fl.barProps(); }
    else if (a === 'ink') { if (!canEdit()) { toast('You can only view this song.'); return; } const was = S.ink.on || S.ink.seen; S.ink.on = !was; S.ink.seen = !was; if (was) S.ink.erase = false; else { if (S.dock) closeDock(); S.sel = null; S.anchor = null; S.typing = false; try { document.activeElement && document.activeElement.blur && document.activeElement.blur(); } catch (x) {} } closeSheets(); render(); paintInkbar(); toast(!was ? 'Pencil on: draw with finger, mouse or Apple Pencil.' : 'Pencil off'); }
    else if (a === 'midi') { closeSheets(); await midiSet(!S.midi.on); }
  }

  /* ------------------------------------------------------------ views + events */
  /* Preview: the chart exactly as it reads, no tools, nothing selectable */
  function setPreview(on) {
    S.preview = !!on; document.body.classList.toggle('preview', S.preview); if (S.preview) { clearSel && clearSel(); if (S.view !== 'chart') showView('chart'); const sc = $('#v-chart'); if (sc) sc.scrollTop = 0; }
    let x = $('#pvExit'); if (S.preview && !x) { x = document.createElement('button'); x.id = 'pvExit'; x.className = 'tap'; x.setAttribute('aria-label', 'Leave preview'); x.innerHTML = '<i class="fas fa-pen-to-square"></i> Edit'; document.body.appendChild(x); x.addEventListener('click', ev => { ev.stopPropagation(); setPreview(false); }); }
    if (!S.preview && x) x.remove();
    /* a way back to where the song was opened from (the top bar and tabs are hidden in preview) */
    let bk = $('#pvBack'); if (S.preview && !bk) { const to = S.pvFrom === 'set' ? 'set' : 'lib'; bk = document.createElement('button'); bk.id = 'pvBack'; bk.className = 'tap'; bk.setAttribute('aria-label', 'Back to ' + (to === 'set' ? 'Setlists' : 'Library')); bk.innerHTML = '<i class="fas fa-chevron-left"></i> ' + (to === 'set' ? 'Setlists' : 'Library'); document.body.appendChild(bk); bk.addEventListener('click', ev => { ev.stopPropagation(); pvLeave(); }); try { history.pushState({ ccsPv: 1 }, ''); } catch (e) {} }
    if (!S.preview && bk) bk.remove();
    if (S.preview && (S.pvList || []).length > 1 && !localStorage.getItem('ccs_pvswipe_tip')) { try { localStorage.setItem('ccs_pvswipe_tip', '1'); } catch (x) {} setTimeout(() => { if (S.preview && !pvStep._done) toast('Swipe left or right for the next song'); }, 700); }
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.preview) setPreview(false); });
  function pvLeave() { const to = S.pvFrom === 'set' ? 'set' : 'lib'; setPreview(false); showView(to); }
  /* the phone's back gesture / browser Back also leaves a song opened in preview */
  window.addEventListener('popstate', () => { if (S.preview) pvLeave(); });
  /* Preview: swipe left = next song, swipe right = previous song, in the order of the list it was opened from.
     (Gig mode keeps its own page turns for now; the same idea may come there later.) */
  function pvStep(dir) {
    const list = S.pvList || [], cur = S.cur && S.cur.id, i = list.indexOf(cur);
    if (!S.preview || i < 0 || list.length < 2) return false;
    const j = i + dir; const pill = msg => { let p = $('#pvPos'); if (!p) { p = document.createElement('div'); p.id = 'pvPos'; document.body.appendChild(p); } p.innerHTML = msg; p.classList.add('on'); clearTimeout(pvStep._t); pvStep._t = setTimeout(() => p.classList.remove('on'), 1600); };
    if (j < 0 || j >= list.length) { pill(j < 0 ? 'First song' : 'Last song'); const pp = $('#v-chart .paper'); if (pp) { pp.classList.remove('pvbump'); void pp.offsetWidth; pp.style.setProperty('--bump', dir > 0 ? '-14px' : '14px'); pp.classList.add('pvbump'); } return true; }
    const id = list[j], sg = (S.songs || []).find(x => x.id === id);
    pvStep._done = true; openCloud(id, true);
    const vc = $('#v-chart'); if (vc) { vc.classList.remove('pvin-l', 'pvin-r'); void vc.offsetWidth; vc.classList.add(dir > 0 ? 'pvin-l' : 'pvin-r'); clearTimeout(pvStep._a); pvStep._a = setTimeout(() => vc.classList.remove('pvin-l', 'pvin-r'), 450); vc.scrollTop = 0; }
    pill('<b>' + (j + 1) + ' / ' + list.length + '</b> ' + esc((sg && sg.title) || 'Untitled'));
    try { navigator.vibrate && navigator.vibrate(6); } catch (x) {}
    if (!localStorage.getItem('ccs_pvswipe_tip')) { try { localStorage.setItem('ccs_pvswipe_tip', '1'); } catch (x) {} }
    return true;
  }
  { let sx = 0, sy = 0, t0 = 0, on = false;
    document.addEventListener('touchstart', e => { on = false; if (!S.preview || e.touches.length !== 1 || document.querySelector('.scrim.on, .sheet.on')) return; const t = e.touches[0]; if (t.clientX <= 28) return; sx = t.clientX; sy = t.clientY; t0 = Date.now(); on = true; }, { passive: true });
    document.addEventListener('touchmove', e => { if (!on) return; const t = e.touches[0]; const dx = t.clientX - sx, dy = t.clientY - sy; if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) && e.cancelable) e.preventDefault(); }, { passive: false });
    document.addEventListener('touchend', e => { if (!on) return; on = false; const t = e.changedTouches[0]; const dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2 && Date.now() - t0 < 800) pvStep(dx < 0 ? 1 : -1); }, { passive: true });
    window.addEventListener('keydown', e => { if (!S.preview || e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) return; if (e.key === 'ArrowRight' || e.key === 'PageDown') { if (pvStep(1)) { e.preventDefault(); e.stopPropagation(); } } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { if (pvStep(-1)) { e.preventDefault(); e.stopPropagation(); } } }, true);
  }
  /* swipe in from the left edge of the screen = back to the Library / Setlists (Preview and the chart editor).
     The Home Screen app has no built-in back swipe, so the app does it itself; an arrow follows the finger. */
  { let sx = 0, sy = 0, on = false, dx = 0, arr = null;
    const busy = () => S.view !== 'chart' || F_gigOn() || (S.ink && S.ink.on) || document.querySelector('.scrim.on, #scrim.on, .sheet.on') || document.body.classList.contains('kpopen') || ($('#dock') && $('#dock').classList.contains('on'));
    const F_gigOn = () => !!(window.__fl && window.__fl.gigOn) || !!document.querySelector('#gig.on');
    const show = p => { if (!arr) { arr = document.createElement('div'); arr.id = 'edgeBack'; arr.innerHTML = '<i class="fas fa-chevron-left"></i>'; document.body.appendChild(arr); } arr.style.opacity = Math.min(1, p * 1.4); arr.style.transform = 'translate(' + Math.round(Math.min(1, p) * 46 - 46) + 'px,-50%) scale(' + (p >= 1 ? 1.12 : 1) + ')'; arr.classList.toggle('go', p >= 1); };
    const hide = () => { if (arr) { arr.style.opacity = 0; arr.style.transform = 'translate(-46px,-50%)'; } };
    document.addEventListener('touchstart', e => { on = false; dx = 0; if (e.touches.length !== 1) return; const t = e.touches[0]; if (t.clientX > 28 || busy()) return; sx = t.clientX; sy = t.clientY; on = true; }, { passive: true });
    document.addEventListener('touchmove', e => { if (!on) return; const t = e.touches[0]; dx = t.clientX - sx; const dy = Math.abs(t.clientY - sy); if (dy > 60 && dy > dx) { on = false; hide(); return; } if (dx > 6) { show(dx / 90); if (e.cancelable) e.preventDefault(); } }, { passive: false });
    const end = () => { if (!on) return; on = false; const go = dx >= 90; hide(); if (!go) return; try { navigator.vibrate && navigator.vibrate(8); } catch (x) {} if (S.preview) pvLeave(); else { if (typeof clearSel === 'function') clearSel(); showView(S.pvFrom === 'set' ? 'set' : 'lib'); } };
    document.addEventListener('touchend', end); document.addEventListener('touchcancel', () => { on = false; hide(); });
  }
  document.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('[data-acc]')) e.preventDefault(); }, true);
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-acc]'); if (!b) return; e.stopPropagation(); const k = b.dataset.acc, t = $('#kpText'); const refocus = () => setTimeout(() => { const x = $('#kpText'); if (x) { x.value = ''; x.focus(); } }, 30);
    if (k === 'prev') { moveBar(-1, false); kpSync(); setTimeout(() => { const x = $('#kpText'); if (x) x.focus(); }, 40); return; }
    if (k === 'next') { kpSkip(); refocus(); return; }
    if (k === 'tab') { tabStep(false); setTimeout(() => { const x = $('#kpText'); if (x) { kpSync(); x.focus(); } }, 40); return; }
    if (!t) return; t.focus(); const s0 = t.selectionStart == null ? t.value.length : t.selectionStart, e0 = t.selectionEnd == null ? s0 : t.selectionEnd; t.setRangeText(k, s0, e0, 'end'); t.dispatchEvent(new Event('input', { bubbles: true }));
  }, true);
  /* drag a song by its grip to set "My order" in the Library */
  (function () {
    let g = null;
    document.addEventListener('pointerdown', e => { const t = e.target.closest && e.target.closest('[data-grip]'); if (!t) return; e.preventDefault(); e.stopPropagation(); const row = t.closest('.itemrow'); g = { id: t.dataset.grip, row, y: e.clientY, pid: e.pointerId, over: null }; row.classList.add('dragging'); try { t.setPointerCapture(e.pointerId); } catch (x) {} }, true);
    document.addEventListener('pointermove', e => { if (!g || e.pointerId !== g.pid) return; e.preventDefault(); g.row.style.transform = 'translateY(' + (e.clientY - g.y) + 'px)'; g.row.style.zIndex = 5; const el = document.elementsFromPoint(e.clientX, e.clientY).find(x => x.classList && x.classList.contains('itemrow') && x !== g.row && x.dataset.sid); document.querySelectorAll('.itemrow.dropat').forEach(x => x.classList.remove('dropat')); g.over = el || null; if (el) el.classList.add('dropat'); const sc = document.getElementById('v-lib'); if (sc && (e.clientY < 90 || e.clientY > innerHeight - 90)) sc.scrollTop += e.clientY < 90 ? -10 : 10; }, true);
    const end = e => { if (!g || (e && e.pointerId !== g.pid)) return; const d = g; g = null; d.row.classList.remove('dragging'); d.row.style.transform = ''; d.row.style.zIndex = ''; document.querySelectorAll('.itemrow.dropat').forEach(x => x.classList.remove('dropat'));
      if (d.over && d.over.dataset.sid && d.over.dataset.sid !== d.id) { let ord = []; try { ord = JSON.parse(localStorage.getItem('ccs_order')) || []; } catch (x) {} const ids = S.lastList && S.lastList.length ? S.lastList.slice() : ord.slice(); const from = ids.indexOf(d.id), to = ids.indexOf(d.over.dataset.sid); if (from >= 0 && to >= 0) { ids.splice(to, 0, ids.splice(from, 1)[0]); const rest = ord.filter(i => !ids.includes(i)); try { localStorage.setItem('ccs_order', JSON.stringify(ids.concat(rest))); } catch (x) {} } }
      paintLists(); };
    document.addEventListener('pointerup', end, true); document.addEventListener('pointercancel', end, true);
  })();
  window.__fl = Object.assign(window.__fl || {}, { setPreview, openSaved });
  /* the one round + button: new song in Library, new setlist in Setlist, nowhere else */
  function fabSync() {
    const b = $('#fabNew'); if (!b) return; const v = S.view, on = (v === 'lib' || v === 'set') && !!S.user;
    b.style.display = on ? '' : 'none'; if (!on) return;
    if (v === 'lib') { b.dataset.newsong = '1'; delete b.dataset.sl; b.setAttribute('aria-label', 'New song'); } else { b.dataset.sl = 'new'; delete b.dataset.newsong; b.setAttribute('aria-label', 'New setlist'); }
  }
  window.__fl = Object.assign(window.__fl || {}, { fabSync });
  function showView(v) {
    if (!['chart','library','setlists','you','gig'].includes(v) && !document.getElementById('v-' + v)) return;
    const prevChart = S.view === 'chart'; if (v !== 'chart' && (S.ink.on || S.ink.seen)) { S.ink.on = false; S.ink.seen = false; S.ink.erase = false; paintInkbar(); } S.view = v; document.body.dataset.view = v; fabSync(); { const was = document.body.classList.contains('wide'); rightApply(); const w = isWide(); if (was !== w) { document.body.classList.toggle('wide', w); if (v === 'chart' || prevChart) setTimeout(render, 0); } }
    $$('.view').forEach(e => e.classList.toggle('on', e.id === 'v-' + v)); { const sbh = $('#selbarHost'); if (sbh) sbh.style.display = v === 'chart' ? '' : 'none'; }
    $$('#tabs button').forEach((b, i) => { const on = b.dataset.v === v; if (on) { b.setAttribute('aria-current', 'page'); $('#tabInd').style.transform = 'translateX(' + (i * 100) + '%)'; } else b.removeAttribute('aria-current'); });
    if (v === 'lib') $('#v-lib').innerHTML = libHTML(false);
    if (v === 'set') { if (window.__fl.onSetlistView) window.__fl.onSetlistView(); else $('#v-set').innerHTML = soonHTML('Setlists', 'S4', 'Loading…'); }
    if (v === 'you') $('#v-you').innerHTML = youHTML();
    $('#kbBtn').style.display = (v === 'chart' && S.cur && S.cur.song && canEdit()) ? '' : 'none';
  }
  function selectBar(bid, slot) {
    S.sel = bid; S.slot = slot || 0; S.typing = false; S.anchor = null; S.selKind = 'bars'; S.rangeMode = false; render();
    const el = $('.bar[data-bid="' + CSS.escape(bid) + '"]'); if (!el) return;
    $$('.bartools').forEach(x => x.remove());
    ensureVisible();
    if (!canEdit() || S.dock || document.body.classList.contains('wide')) return;
    const bt = document.createElement('div'); bt.className = 'bartools';
    bt.innerHTML = '<button data-op="left" aria-label="Move left">←</button><button data-op="right" aria-label="Move right">→</button><button data-op="copy" aria-label="Copy"><i class="fas fa-copy"></i></button><button data-op="cut" aria-label="Cut"><i class="fas fa-scissors"></i></button><button data-op="range" aria-label="Select several bars"><i class="fas fa-arrows-left-right"></i></button><button data-op="more" aria-label="More">⋯</button>';
    const row = el.parentElement, idx = [...row.children].indexOf(el);
    if (idx === 0) bt.style.left = '0'; else if (idx === row.children.length - 1) bt.style.right = '0'; else { bt.style.left = el.offsetLeft + el.offsetWidth / 2 + 'px'; bt.style.transform = 'translateX(-50%)'; }
    row.appendChild(bt); buzz(6);
  }
  function openBarSheet() {
    const sb = selBar(); if (!sb) return; $('#sbT').textContent = selSummary().label;
    const first = '<div class="actions c4" style="margin-bottom:8px"><button data-op="keys"><i class="fas fa-keyboard"></i><span>Chords</span></button></div>';
    $('#barActions').innerHTML = editPanelHTML({ cols: 4, sheet: true }) + (S.sheetRun ? '<button class="btn" data-op="sheet-done" style="margin-top:10px;width:100%">Done</button>' : ''); $('#barActions').className = 'editpanel'; openSheet('#sheetBar');
  }
  function openInfo() {
    const s = S.cur && S.cur.song; if (!s) return; if (!canEdit()) { toast('View only: you can’t edit this song.'); return; }
    const F = (k, label, v, extra) => '<label>' + label + '</label><input class="fld" data-f="' + k + '" value="' + esc(v) + '" ' + (extra || '') + '>';
    $('#infoForm').innerHTML = F('title', 'Title', s.title) + F('artist', 'Artist', s.artist) + F('key', 'Key', s.key) + F('tempo', 'Tempo (BPM)', s.tempo, 'inputmode="numeric"') + F('capo', 'Capo', s.capo || 0, 'inputmode="numeric"') +
      '<label>MIDI program change when this song opens in Gig (optional)</label><div class="row2" style="display:flex;gap:8px"><input class="fld" data-fld="midiPg" inputmode="numeric" placeholder="Program 0–127" value="' + (s.midiPC ? s.midiPC.prog : '') + '" autocomplete="off" aria-label="MIDI program"><input class="fld" data-fld="midiCh" inputmode="numeric" placeholder="Channel 1–16" value="' + (s.midiPC && s.midiPC.ch > 1 ? s.midiPC.ch : '') + '" autocomplete="off" aria-label="MIDI channel"></div>' + '<label>Capo shows</label><div id="capoModeBox">' + (window.__fl.capoChips ? window.__fl.capoChips(s) : '') + '</div>' + (window.__fl.tagsHTML ? window.__fl.tagsHTML(s) : '') + '<label>Default bars per line (new lines)</label><div class="chiprow">' + [2, 3, 4, 5, 6, 8].map(n => '<button data-bpl="' + n + '"' + ((s.barsPerLine || 4) === n ? ' class="on"' : '') + '>' + n + '</button>').join('') + '</div>' +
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
  function showLineTools(bid) {
    if (!canEdit()) return; if (S.dock) closeDock(); $$('.bartools').forEach(x => x.remove());
    S.sel = bid; S.slot = 0; S.typing = false; S.anchor = null; S.selKind = 'bars'; S.rangeMode = false;
    const p = locate(S.cur.song, bid); if (!p) return; S.lineTools = { si: p.si, li: p.li }; render(); buzz(12);
    const el = $('.linebar'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function hideLineTools() { if (S.lineTools) { S.lineTools = null; $$('.linebar').forEach(x => x.remove()); } }
  function openLibSheet(id) { if (window.__fl.libSheet) window.__fl.libSheet(id); }
  function openDraftSheet() { if (window.__fl.draftSheet) window.__fl.draftSheet(); }
  function focusTitle() { showView('chart'); const i = $('.h1in'); if (i) { $('#v-chart').scrollTop = 0; i.focus(); try { i.select(); } catch (x) {} } }
  const HOOKS = [];
  let confirmFn = null;
  function ask(msg, yes) { const t = $('#toast'); confirmFn = yes; $('#slT').textContent = msg; $('#libActions').innerHTML = '<button data-lo="no"><i class="fas fa-xmark"></i><span>Cancel</span></button><span></span><button class="d" data-lo="yes"><i class="fas fa-check"></i><span>Yes</span></button>'; openSheet('#sheetLib'); }

  document.addEventListener('click', async e => {
    if (e.target.closest('.ttl') && !e.target.closest('#gig')) { if (S.cur && S.cur.song && canEdit() && S.view === 'chart') { openInfo(); return; } focusTitle(); return; }
    if (!e.target.closest('.linebar')) hideLineTools();
    if (!e.target.closest('.bartools')) $$('.bartools').forEach(x => x.remove());
    if (S.sel && !e.target.closest('.bar,button,input,select,textarea,a,label,.linebar,.bartools,.selbar,#dock,#kpWide,.sheet,.scrim,#gig,.sec') && e.target.closest('#v-chart')) { clearSel(); return; }
    const tsMain = e.target.closest('[data-tsmain]'); if (tsMain && canEdit() && window.__fl.tsSheet) { e.stopPropagation(); try { tsMain.blur(); } catch (x) {} const sc0 = S.cur.song.sections[0], fb0 = (sc0 && sc0.lines[0] && sc0.lines[0][0]) || {}; if (fb0.bid) window.__fl.tsSheet(fb0.bid); return; }
    const tsEl = e.target.closest('#v-chart .bar .ts'); if (tsEl && canEdit() && window.__fl.tsSheet) { e.stopPropagation(); window.__fl.tsSheet(tsEl.closest('.bar').dataset.bid); return; }
    const t = e.target.closest('button,.bar,.scrim,a,[data-sec]'); if (!t) return;
    if (t.id === 'scrim') { closeSheets(); return; }
    if (t.tagName === 'A') return;
    const d = t.dataset;
    if (t && t.closest && t.closest('[data-lt]')) { leftSet(t.closest('[data-lt]').dataset.lt === 'show'); return; }
    if (t && t.closest && t.closest('[data-rt]')) { rightSet(t.closest('[data-rt]').dataset.rt === 'show'); return; }
    for (const hk of HOOKS) { try { if (hk(e, t, d)) return; } catch (x) { console.error(x); } }
    if (d.v && !d.ink) { showView(d.v); buzz(6); return; }
    if (t.id === 'undoBtn') { undo(); return; } if (t.id === 'redoBtn') { redo(); return; }
    if (d.act) { doAct(d.act); return; }
    if (t.id === 'kbBtn') { openKeypad(); return; }
    if (d.ink) {
      if (Date.now() - inkDragged < 350) return;
      if (d.ink === 'grip') return;
      if (d.ink === 'min') { S.ink.min = true; lsSet('ccs_inkmin', '1'); } else if (d.ink === 'max') { S.ink.min = false; lsSet('ccs_inkmin', '0'); }
      else if (d.ink === 'mode') { S.ink.mode = S.ink.mode === 'type' ? 'free' : 'type'; lsSet('ccs_inkmode', S.ink.mode); toast(S.ink.mode === 'type' ? 'Type: the pencil writes into text boxes' : 'Draw: the pencil draws on the page'); }
      else if (d.ink === 'size') S.ink.size = +d.iv; else if (d.ink === 'color') { S.ink.color = d.iv; S.ink.erase = false; } else if (d.ink === 'erase') S.ink.erase = !S.ink.erase;
      else if (d.ink === 'clear') { if ((S.cur && S.cur.song && S.cur.song.strokes || []).length && confirm('Clear all pencil marks on this chart?')) commitStrokes(() => []); }
      else if (d.ink === 'finger') { S.ink.on = !S.ink.on; if (S.ink.on) { if (S.dock) closeDock(); S.sel = null; S.anchor = null; S.typing = false; } render(); toast(S.ink.on ? 'Drawing with finger or mouse on' : 'Finger drawing off'); }
      else if (d.ink === 'undo') { undo(); } else if (d.ink === 'redo') { redo(); }
      else if (d.ink === 'hide') { S.ink.on = false; S.ink.seen = false; render(); }
      paintInkbar(); return;
    }
    if (d.tr) { transposeSong(+d.tr); return; }
    if (d.bpl) { const n = +d.bpl; mutate(s => { s.barsPerLine = n; }); $$('#infoForm [data-bpl]').forEach(b => b.classList.toggle('on', +b.dataset.bpl === n)); return; }
    if (d.lb) { const si = +d.si, li = +d.li; if (d.lb === 'pb') { mutate(s => { const b = s.sections[si].lines[li][0]; if (b.pageBreak) delete b.pageBreak; else b.pageBreak = true; }); toast('Page break toggled'); return; } if (d.lb === 'del') { const only = S.cur.song.sections.length === 1 && S.cur.song.sections[0].lines.length === 1; mutate(s => { const sec = s.sections[si]; if (!sec) return false; if (only) { sec.lines[li].forEach(b => { b.slots = ['']; }); } else { sec.lines.splice(li, 1); if (!sec.lines.length) s.sections.splice(si, 1); } }); hideLineTools(); S.sel = null; S.anchor = null; render(); toast(only ? 'Line cleared · tap Undo to bring it back' : 'Line deleted · tap Undo to bring it back'); return; } if (d.lb === '+') setLineCount(si, li, 1); else if (d.lb === '-') setLineCount(si, li, -1); else if (window.__fl.lineSheet) window.__fl.lineSheet(si, li); return; }
    if (d.sb) { const ms = e.target.closest('[data-ms]'); setSel(d.sb, ms ? +ms.dataset.ms : 0, true); return; }
    if (t.id === 'hTitle' || t.closest('#hTitle')) return;
    if (d.sec != null) { openSecSheet(+d.sec); return; }
    if (d.addline != null) { addLine(+d.addline); return; }
    if (d.addsec) { addSection(); return; }
    if (t.classList.contains('bar')) { if (Date.now() - penTapAt < 600 || Date.now() - dragSelAt < 350) return; const sl = e.target.closest('.slot'); if (canEdit() && S.sel && (e.shiftKey || S.rangeMode)) { extendRange(t.dataset.bid); return; } if (canEdit() && S.autoKeys && !document.body.classList.contains('wide') && !S.dock) openDock(); selectBar(t.dataset.bid, sl ? +sl.dataset.slot : 0); return; }
    if (d.op) { doOp(d.op, !!t.closest('#sheetBar')); return; }
    if (d.dk) { S.dockTab = d.dk; paintKp(); return; }
    if (d.sk) { selectGroup('kind-' + d.sk); return; }
    if (d.r != null && t.closest('.kp')) { S.kp = { root: d.r, q: S.kp.q && S.kp.root ? S.kp.q : '', bass: '', mods: S.kp.root ? S.kp.mods : '' }; applyKp(); return; }
    if (d.q != null && t.classList.contains('q') && t.closest('.kp')) { if (!S.kp.root) { toast('Pick a root note first.'); return; } S.kp.q = d.q; applyKp(); return; }
    if (d.b != null && t.closest('.kp')) { if (!S.kp.root) { toast('Pick a root note first.'); return; } S.kp.bass = d.b; applyKp(); return; }
    if (d.bt != null && t.closest('.kp')) { jumpClear(); setPos((cur, nb, n, k) => d.bt === 'auto' ? null : Number(d.bt) + (cur == null ? 0 : cur - Math.floor(cur + 1e-6))); return; }
    if (d.bo != null && t.closest('.kp')) { jumpClear(); setPos((cur, nb, n, k) => (cur == null ? Math.floor(k / n * nb) : Math.floor(cur + 1e-6)) + Number(d.bo)); return; }
    if (d.sl != null) { jumpClear(); S.slot = +d.sl; S.typing = false; render(); return; }
    if (d.addslot) { const p = selBar(); if (p) { mutate(s => { const q = locate(s, S.sel); s.sections[q.si].lines[q.li][q.bi].slots.push(''); }); S.slot = (selBar().bar.slots.length - 1); S.typing = false; render(); } return; }
    if (d.delslot) { const p = selBar(); if (p && p.bar.slots.length > 1) { mutate(s => { const q = locate(s, S.sel); { const bb = s.sections[q.si].lines[q.li][q.bi]; bb.slots.splice(S.slot, 1); if (bb.pos) { bb.pos.splice(S.slot, 1); if (!bb.pos.some(v => v != null)) delete bb.pos; } } }); S.slot = Math.max(0, Math.min(S.slot, selBar().bar.slots.length - 1)); S.typing = false; render(); } return; }
    if (d.mod && t.closest('.kp')) { toggleMod(d.mod); return; }
    if (d.k) {
      if (d.k === 'close') { closeSheets(); closeDock(); }
      else if (d.k === 'clear') { backErase(true); }
      else if (d.k === 'beat') { S.beatRow = !S.beatRow; jumpClear(); paintKp(); }
      else if (d.k === 'ajump') { const on = !window.CCSSET.get().autoJump; window.CCSSET.set('autoJump', on); jumpClear(); paintKp(); toast(on ? 'Auto jump on' : 'Auto jump off'); }
      else if (d.k === 'flat') { S.flat = !S.flat; paintKp(); toast(S.flat ? 'Showing flats' : 'Showing sharps'); }
      else if (d.k === 'bassmode') { S.bassMode = !S.bassMode; paintKp(); }
      else if (d.k === 'same') { const ids = allBids(), i = ids.indexOf(S.sel); let prev = ''; const song = S.cur.song; if (S.slot > 0) { const sb = selBar(); prev = slotsOf(sb.bar)[S.slot - 1] || ''; } else if (i > 0) { const p = locate(song, ids[i - 1]); const slots = slotsOf(song.sections[p.si].lines[p.li][p.bi]); prev = slots[slots.length - 1] || ''; } if (prev) { S.typing = false; setSlotText(S.sel, S.slot, prev); jumpArm(); } else toast('No previous chord to repeat.'); }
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
    if (d.dm) { openDraftSheet(); return; }
    if (d.libview) { S.libView = d.libview; try { localStorage.setItem('ccs_libview', S.libView); } catch (x) {} paintLists(); return; }
    if (d.newsong) { if (window.__fl.newSong) { window.__fl.newSong(); return; } try { const id = await createSong(C.getFreshSong()); openCloud(id); toast('New song created'); } catch (x) { toast(C.friendlyError(x)); } return; }
    if (d.draft) { openDraft(); return; }
    if (d.song) { openSaved(d.song); return; }
    if (d.filter) { S.filter = d.filter; paintLists(); return; }
    if (d.accept) { acceptInvite(d.accept); return; }
    if (d.decline) { declineInvite(d.decline); return; }
    if (d.lo) { const id = d.id; if (d.lo === 'open') { closeSheets(); openSaved(id); } else if (d.lo === 'del') ask('Delete this song for everyone? A copy stays in your Bin on this device for 30 days.', async () => { try { await deleteSong(id); toast('Song moved to the Bin (Settings → Bin and offline)'); } catch (x) { toast(C.friendlyError(x)); } }); else if (d.lo === 'leave') ask('Leave this shared song?', async () => { try { await leaveSong(id); toast('You left the song'); } catch (x) { toast(C.friendlyError(x)); } }); else if (d.lo === 'yes') { const fn = confirmFn; confirmFn = null; closeSheets(); fn && fn(); } else closeSheets(); return; }
  });
  document.addEventListener('submit', e => { if (e.target.id === 'authForm') submitAuth(e); });
  document.addEventListener('change', e => {
    const t = e.target; if (t.id === 'sortSel') { S.sort = t.value; try { localStorage.setItem('ccs_sort', S.sort); } catch (x) {} paintLists(); return; }
    if (!t.dataset) return;
    if (t.dataset.fld === 'midiPg' || t.dataset.fld === 'midiCh') { const v = parseInt(t.value, 10), isP = t.dataset.fld === 'midiPg'; mutate(s => { const m = Object.assign({}, s.midiPC || {}); if (isP) { if (v >= 0 && v <= 127) m.prog = v; else delete m.prog; } else { if (v >= 1 && v <= 16) m.ch = v; else delete m.ch; } if (m.prog == null) delete s.midiPC; else s.midiPC = { prog: m.prog, ch: m.ch || 1 }; }); return; }
    if (t.dataset.fld) { const k = t.dataset.fld; if (k === 'capo') capoShow(); mutate(s => { s[k] = k === 'title' ? t.value.toUpperCase() : k === 'capo' ? (Number(t.value) || 0) : t.value; }); }
    else if (t.dataset.secname != null) { const si = +t.dataset.secname; mutate(s => { if (s.sections[si]) s.sections[si].name = t.value; }); }
  });
  document.addEventListener('keydown', e => {
    if (e.target.id === 'kpText') {
      const t = e.target;
      if (e.key === 'Enter' || e.key === ' ' && t.value.trim()) { e.preventDefault(); moveBar(1, true); setTimeout(() => { const t = $('#kpText'); if (t) { t.value = ''; t.focus(); } }, 30); }
      else if (e.key === ' ') { e.preventDefault(); kpSkip(); }
      else if (e.key === 'Backspace' && !t.value && !e.repeat) { e.preventDefault(); kpBack(); }
    }
    else if (e.target.matches && e.target.matches('.h1in,.artin,.secin') && e.key === 'Enter') { e.target.blur(); }
  });
  document.addEventListener('beforeinput', e => { const t = e.target; if (t && t.id === 'kpText' && e.inputType === 'deleteContentBackward' && !t.value) { e.preventDefault(); kpBack(); } });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'q') { S.query = t.value; const pos = t.selectionStart; paintLists(); const q = $('#q'); if (q) { q.focus(); q.setSelectionRange(pos, pos); } return; }
    if (t.id === 'kpText' && /\S\s+$/.test(t.value)) { t.value = t.value.replace(/\s+$/, ''); t.dispatchEvent(new Event('input', { bubbles: true })); moveBar(1, true); setTimeout(() => { const x = $('#kpText'); if (x) { x.value = ''; x.focus(); } }, 30); return; }
    if (t.id === 'kpText' && /^\s+$/.test(t.value)) { t.value = ''; kpSkip(); return; }
    if (t.id === 'kpText') { const v = t.value.replace(/[^A-Za-z0-9#♯♭\/()+\-. ]/g, '').replace(/♯/g, '#').replace(/♭/g, 'b'); if (!S.sel) return; const first = !S.typing; let w = v.trim(); if (w && !S.typing) w = w[0].toUpperCase() + w.slice(1); { const sb0 = selBar(); const m0 = sb0 ? splitMods(slotsOf(sb0.bar)[S.slot] || '').mods.replace('.', '') : ''; if (w) w += m0; } S.typingInput = true; setSlotText(S.sel, S.slot, w, !first); S.typing = true; S.typingInput = false; return; }
    if (t.dataset && t.dataset.f) { const k = t.dataset.f; mutate(s => { s[k] = k === 'capo' ? (Number(t.value) || 0) : t.value; }, { noHist: false }); return; }
    return;
  });
  // mouse: press on a bar and drag over others to select a range
  let dragSelAt = 0, msel = null;
  document.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button !== 0 || S.ink.on) return; const b = e.target.closest && e.target.closest('.bar'); if (!b || !canEdit() || !S.cur || e.target.closest('#gig')) return; msel = { bid: b.dataset.bid, moved: false }; });
  document.addEventListener('pointermove', e => {
    if (!msel || e.pointerType !== 'mouse' || !(e.buttons & 1)) return;
    const el = document.elementFromPoint(e.clientX, e.clientY); const b = el && el.closest && el.closest('.bar'); if (!b) return;
    if (!msel.moved) { if (b.dataset.bid === msel.bid) return; msel.moved = true; S.sel = msel.bid; S.anchor = msel.bid; S.selKind = 'bars'; S.rangeMode = false; clearTimeout(lp); lp = null; }
    if (b.dataset.bid !== S.sel) { S.sel = b.dataset.bid; S.slot = 0; render(); }
  });
  document.addEventListener('pointerup', () => { if (msel && msel.moved) dragSelAt = Date.now(); msel = null; });
  // after the keypad handle moves, swallow the click the browser sends to whatever is now under the finger
  let ghostUntil = 0;
  document.addEventListener('click', e => { if (Date.now() < ghostUntil) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  // dock: drag the handle to expand / shrink, tap it to toggle
  (function () {
    const dock = $('#dock'); if (!dock) return; let dg = null;
    dock.addEventListener('pointerdown', e => { const g = e.target.closest('.dgrab'); if (!g) return; dg = { y0: e.clientY, h0: dock.offsetHeight, moved: 0, dy: 0, id: e.pointerId }; try { g.setPointerCapture(e.pointerId); } catch (x) {} dock.classList.add('dragging'); });
    dock.addEventListener('pointermove', e => { if (!dg || e.pointerId !== dg.id) return; const dy = dg.y0 - e.clientY; dg.dy = dy; dg.moved = Math.max(dg.moved, Math.abs(dy)); if (dg.moved < 5) return; const h = Math.max(150, Math.min(innerHeight * .92, dg.h0 + dy)); dock.style.height = h + 'px'; document.documentElement.style.setProperty('--dockh', h + 'px'); });
    const end = e => { if (!dg || e.pointerId !== dg.id) return; const g = dg; dg = null; ghostUntil = Date.now() + 300; dock.classList.remove('dragging'); dock.style.height = '';
      if (g.moved < 6) S.dockFull = !S.dockFull; else if (g.dy > 40) S.dockFull = true; else if (g.dy < -40) { if (S.dockFull) S.dockFull = false; else { closeDock(); return; } }
      try { localStorage.setItem('ccs_dockfull', S.dockFull ? '1' : '0'); } catch (x) {} paintKp(); ensureVisible(); };
    dock.addEventListener('pointerup', end); dock.addEventListener('pointercancel', end);
  })();
  // long-press / right-click: bar actions sheet on the chart, options sheet in the library
  let lp = null, sx = 0, sy = 0;
  let hold = null, holdAt = 0, holdRaf = 0, hpx = 0, hpy = 0;
  const dragPaint = () => { if (!hold) return; const bars = $$('.bar'); const ia = bars.findIndex(x => x.dataset.bid === S.anchor), ib = bars.findIndex(x => x.dataset.bid === S.sel); if (ia < 0 || ib < 0) return; const lo = Math.min(ia, ib), hi = Math.max(ia, ib); bars.forEach((x, i) => { x.classList.toggle('rsel', i >= lo && i <= hi && i !== ib); x.classList.toggle('sel', i === ib); }); };
  // nearest bar to a finger position, looking only at bars (section titles, gaps and other UI are ignored)
  function barNear(x, y) {
    const rows = $$('#v-chart .row'); if (!rows.length) return null; let best = null, bd = 1e9;
    for (const r of rows) { const q = r.getBoundingClientRect(); const d = y < q.top ? q.top - y : y > q.bottom ? y - q.bottom : 0; if (d < bd) { bd = d; best = r; } }
    const bars = [...best.children].filter(c => c.classList && c.classList.contains('bar')); if (!bars.length) return null;
    for (const b of bars) { const q = b.getBoundingClientRect(); if (x >= q.left && x < q.right) return b; }
    return x < bars[0].getBoundingClientRect().left ? bars[0] : bars[bars.length - 1];
  }
  const holdAt2 = () => { if (!hold) return; if (!hold.armed) { if (Math.hypot(hpx - hold.x0, hpy - hold.y0) < 22) return; hold.armed = true; } const b = barNear(hpx, hpy); if (!b || b.dataset.bid === S.sel) return; hold.moved = true; S.anchor = hold.bid; S.sel = b.dataset.bid; S.selKind = 'bars'; S.slot = 0; dragPaint(); buzz(5); };
  // auto-scroll like Photos: near the top or bottom edge the page scrolls (faster the closer to the edge), otherwise the selection just follows the finger
  const holdTick = () => { if (!hold) return; const v = $('#v-chart'); if (v && hold.armed) { const r = v.getBoundingClientRect(); const zone = 90; let d = 0; if (hpy < r.top + zone) d = -Math.min(16, (r.top + zone - hpy) / zone * 16 + 1.5); else if (hpy > r.bottom - zone) d = Math.min(16, (hpy - (r.bottom - zone)) / zone * 16 + 1.5); if (d) v.scrollTop += d; } holdAt2(); holdRaf = requestAnimationFrame(holdTick); };
  document.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; if (e.target.closest('#gig')) return; const b = e.target.closest('.bar'), it = e.target.closest('.item[data-song],.item[data-draft]'); const touch = e.pointerType !== 'mouse'; const pid = e.pointerId;
    if ((b && !e.shiftKey) || it) lp = setTimeout(() => { lp = null; buzz(22);
      if (b && touch && canEdit()) { ghostUntil = Date.now() + 700; hold = { bid: b.dataset.bid, moved: false, armed: false, x0: sx, y0: sy, pid, multi: !!(S.anchor || S.selKind === 'lines'), prev: { anchor: S.anchor, kind: S.selKind } }; holdAt = Date.now(); hpx = sx; hpy = sy; if (S.dock) closeDock(); $$('.bartools').forEach(x => x.remove()); hideLineTools(); S.sel = b.dataset.bid; S.slot = 0; S.typing = false; S.selKind = 'bars'; S.rangeMode = false; S.anchor = b.dataset.bid; $$('.bar.sel,.bar.rsel').forEach(x => x.classList.remove('sel', 'rsel')); dragPaint(); cancelAnimationFrame(holdRaf); holdRaf = requestAnimationFrame(holdTick); return; }
      if (b) { ghostUntil = Date.now() + 700; if (S.anchor || S.selKind === 'lines') { S.sel = b.dataset.bid; render(); openBarSheet(); } else showLineTools(b.dataset.bid); } else if (it.dataset.song) openLibSheet(it.dataset.song); else openDraftSheet(); }, 480); });
  document.addEventListener('pointermove', e => { if (hold && e.pointerId === hold.pid) { hpx = e.clientX; hpy = e.clientY; holdAt2(); return; } if (lp && (Math.abs(e.clientX - sx) > 10 || Math.abs(e.clientY - sy) > 10)) { clearTimeout(lp); lp = null; } });
  document.addEventListener('touchmove', e => { if (hold) { e.preventDefault(); const t = e.touches[0]; if (t) { hpx = t.clientX; hpy = t.clientY; } } }, { passive: false });
  const holdEnd = e => { if (!hold || (e.pointerId != null && e.pointerId !== hold.pid)) return; const h = hold; hold = null; cancelAnimationFrame(holdRaf); ghostUntil = Date.now() + 500;
    if (e.type === 'pointercancel' && !h.moved) { S.anchor = null; render(); return; }
    if (h.moved) { render(); ensureVisible(); return; }
    S.sel = h.bid; if (h.multi) { S.anchor = h.prev.anchor; S.selKind = h.prev.kind; render(); openBarSheet(); } else { S.anchor = null; showLineTools(h.bid); } };
  document.addEventListener('pointerup', holdEnd); document.addEventListener('pointercancel', holdEnd);
  ['pointerup', 'pointercancel'].forEach(n => document.addEventListener(n, () => { clearTimeout(lp); lp = null; }));
  document.addEventListener('contextmenu', e => { if (e.target.closest('#gig')) return; if (hold || Date.now() - holdAt < 1200) { e.preventDefault(); return; } const b = e.target.closest('.bar'), it = e.target.closest('.item[data-song],.item[data-draft]'); if (b) { e.preventDefault(); if (S.anchor && !S.rangeMode) { S.sel = b.dataset.bid; render(); openBarSheet(); } else showLineTools(b.dataset.bid); } else if (it) { e.preventDefault(); if (it.dataset.song) openLibSheet(it.dataset.song); else openDraftSheet(); } });
  document.addEventListener('keydown', e => {
    if (HWK.on) return; const ae = document.activeElement, editing = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable);
    if (e.isTrusted && (!editing || e.ctrlKey || e.metaKey || e.key === 'Tab' || e.key === 'Escape' || /^Arrow/.test(e.key) || /^F\d+$/.test(e.key))) { HWK.on = true; if (keypadAuto() === 'auto' && !S.rtForce) { rightApply(); applyWide(); } }
  }, true);
  document.addEventListener('keydown', onKey);
  window.addEventListener('beforeunload', () => saveDraftNow());
  bindInk();
  window.addEventListener('online', () => { const c = S.cur; if (c && c.dirty) flush(); });

  /* ------------------------------------------------------------ boot */
  function boot() {
    try { S.guest = localStorage.getItem('ccs_guest') === '1'; } catch (e) {}
    try { S.autoKeys = localStorage.getItem('ccs_autokeys') !== '0'; } catch (e) {} rightApply(); document.body.classList.toggle('wide', isWide()); openDraft(); { let was = false; try { was = localStorage.getItem('ccs_wasin') === '1' && !localStorage.getItem('ccs_guest'); } catch (e) {} S.startedOn = was ? 'lib' : 'chart'; showView(was ? 'lib' : 'chart'); } paintAuth();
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
  window.__fl = Object.assign(window.__fl || {}, { rowCols, rowCut, pvStep, transposeSong, openSecSheet, showLineTools, hideLineTools, tsMapOf, tsMark, capoShow, subscribeLibrary, openBarSheet, drawTies, backErase, viewTr, setViewTr, capoMode, capoNum, paintLists, allTags, hasPos, beatsOf, slotFrac, vwNote, barEdges, edgeType, S, C, VERSION, $, $$, esc, toast, openSheet, closeSheets, render, paintLists, paintTools, canEdit, mutate, locate, emptyBar, allBids, setSel, selBar, fmtChord, openCloud, openDraft, showView, createSong, flush, clone, tsMs, ago, slotsOf, buzz, HOOKS, youHTML,  setLineCount, vwChord, fmtView, vwActive, vwSave, saveNow, openInfo, resetDraft, selOp, rangeIds, selSummary, loadDraft, DRAFT_KEY, download });
  /* new version check: if the site has a newer version than this page is running, offer a reload (clears the saved copy first) */
  let updShown = false, updAt = 0;
  async function checkUpdate() {
    if (updShown || Date.now() - updAt < 60000) return; updAt = Date.now();
    try {
      const r = await fetch('index.html?nocache=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return; const t = await r.text();
      const m = /style\.css\?v=([^"'&]+)/.exec(t), l = document.querySelector('link[rel=stylesheet][href*="style.css"]'), c = l && /style\.css\?v=([^"'&]+)/.exec(l.getAttribute('href'));
      if (!m || !c || m[1] === c[1]) return; updShown = true;
      const d = document.createElement('div'); d.id = 'updBar'; d.innerHTML = '<span>A new version is ready.</span><button type="button">Reload</button>'; document.body.appendChild(d);
      d.querySelector('button').addEventListener('click', async () => { try { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } catch (e) {} location.reload(); });
    } catch (e) {}
  }
  window.__fl.checkUpdate = checkUpdate; setTimeout(checkUpdate, 4000); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });
  window.__fl.repaintYou = () => { const v = $('#v-you'); if (v) v.innerHTML = youHTML(); };
  boot();
})();

/* Chord Chart Studio · Facelift  (stages S1 + S2: sign-in, cloud library, real chart view and editing)
   Reads and writes the same Firebase songs as Classic; see ccs-core.js for the shared data code. */
(function () {
  'use strict';
  const C = window.CCS;
  const VERSION = '12.0.0-alpha.4';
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
    cur: null, dark: false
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
      if (snap.metadata && snap.metadata.hasPendingWrites) return;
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

  function setSlotText(bid, slot, text) {
    mutate(s => { const p = locate(s, bid); if (!p) return false; const b = s.sections[p.si].lines[p.li][p.bi]; while (b.slots.length <= slot) b.slots.push(''); b.slots[slot] = text; });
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
  function barHTML(b, si, li, bi) {
    const sel = b.bid === S.sel;
    const l = b.leftBar || '|', r = b.rightBar || '';
    const cls = ['bar']; if (sel) cls.push('sel'); if (/\|\||:/.test(l) && l !== '|') cls.push('dbl-l'); if (r && r !== '|') cls.push('dbl-r');
    const slots = (b.slots && b.slots.length ? b.slots : ['']).map((x, i) => '<span class="slot' + (x ? '' : ' empty') + (sel && i === S.slot ? ' on' : '') + '" data-slot="' + i + '">' + (x ? fmtChord(x) : '·') + '</span>').join('');
    return '<div class="' + cls.join(' ') + '" data-bid="' + esc(b.bid) + '" tabindex="0">' + (b.topText ? '<span class="tt">' + esc(b.topText) + '</span>' : '') +
      (l.includes(':') ? '<span class="dots">:</span>' : '') + '<div class="slots">' + slots + '</div>' + (r.includes(':') ? '<span class="dots" style="align-self:flex-end">:</span>' : '') + '</div>';
  }
  function chartHTML() {
    const c = S.cur; if (!c || !c.song) return '<div class="empty-note">' + (c && c.status === 'loading' ? 'Loading song…' : 'No song open.') + '</div>';
    const s = c.song; let n = 0; let h = '';
    if (c.mode === 'cloud' && !canEdit() && c.role !== 'loading') h += '<div class="ro">View only: you can read this song but not edit it.</div>';
    h += '<div class="paper"><h1>' + esc(s.title || 'Untitled') + '</h1><div class="meta">' + esc((s.artist || '').toUpperCase()) + (s.key ? ' · KEY ' + esc(s.key) : '') + (s.tempo ? ' · TEMPO ' + esc(s.tempo) : '') + (s.timeSignature ? ' · ' + esc(s.timeSignature) : '') + (Number(s.capo) ? ' · CAPO ' + esc(s.capo) : '') + '</div>';
    s.sections.forEach((sec, si) => {
      h += '<div class="sec"><button data-sec="' + si + '">' + esc(sec.name) + ' <span class="ed"><i class="fas fa-pen"></i></span></button></div>';
      sec.lines.forEach((line, li) => {
        h += '<div class="row" style="grid-template-columns:repeat(' + Math.max(1, line.length) + ',1fr)">' + line.map((b, bi) => { n++; return barHTML(b, si, li, bi).replace('</div>', '<span class="n">' + n + '</span></div>'); }).join('') + '</div>';
      });
      if (canEdit()) h += '<button class="addline" data-addline="' + si + '">+ ADD LINE</button>';
    });
    if (canEdit()) h += '<button class="addsec" data-addsec="1">+ Add section</button>';
    return h + '</div>';
  }
  function render() {
    const v = $('#v-chart'), top = v.scrollTop; v.innerHTML = chartHTML(); v.scrollTop = top;
    const c = S.cur, s = c && c.song;
    $('#hTitle').textContent = s ? (s.title || 'Untitled') : 'Chord Chart Studio';
    $('#undoBtn').disabled = !S.hist.length || !canEdit(); $('#redoBtn').disabled = !S.fut.length || !canEdit();
    $('#undoBtn').style.opacity = S.hist.length ? 1 : .35; $('#redoBtn').style.opacity = S.fut.length ? 1 : .35;
    $('#infoChip').textContent = s ? ('Key ' + (s.key || '–') + ' · ♩ ' + (s.tempo || '–')) : '';
    paintStatus(); paintTools(); paintLists();
    $('#kbBtn').style.display = (S.view === 'chart' && s && canEdit()) ? '' : 'none';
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
    const dis = canEdit() ? '' : ' disabled';
    const A = [['copy', 'Copy', '<i class="fas fa-copy"></i>'], ['cut', 'Cut', '<i class="fas fa-scissors"></i>'], ['paste-after', 'Paste after', '<i class="fas fa-paste"></i>'], ['paste-before', 'Paste before', '<i class="fas fa-paste"></i>'], ['insert-after', 'Insert after', '<i class="fas fa-plus"></i>'], ['insert-before', 'Insert before', '<i class="fas fa-plus"></i>'], ['left', 'Move left', '←'], ['right', 'Move right', '→'], ['delete', 'Delete', '<i class="fas fa-trash"></i>']];
    const s = S.cur && S.cur.song;
    r.innerHTML = '<div class="panel-h">Selected bar</div><div class="card" style="padding:8px">' + (sb ? '' : '<div class="legend">Click a bar to edit it.</div>') + '<div class="actions" style="grid-template-columns:repeat(3,1fr)">' +
      A.map(a => '<button data-op="' + a[0] + '"' + (a[0] === 'delete' ? ' class="d"' : '') + (sb ? dis : ' disabled') + '>' + a[2] + '<span>' + a[1] + '</span></button>').join('') + '</div><button class="btn" id="rtKeys" style="margin:10px 0 0"' + (sb ? dis : ' disabled') + '><i class="fas fa-keyboard"></i> Chord keypad</button></div>' +
      '<div class="panel-h">Song</div><div class="card" style="padding:4px 8px">' + (s ? ['Key|' + (s.key || '–'), 'Tempo|' + (s.tempo || '–'), 'Time|' + (s.timeSignature || '–'), 'Capo|' + (s.capo || 0)].map(x => { const [a, b] = x.split('|'); return '<div class="kv"><span>' + a + '</span><b>' + esc(b) + '</b></div>'; }).join('') + '<button class="btn alt" id="rtInfo" style="margin:10px 0 6px"' + dis + '>Edit song details</button>' : '') + '</div>';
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
      '<div class="pill-row">' + [['all', 'All'], ['mine', 'Mine'], ['shared', 'Shared with me']].map(p => '<button class="pill' + (S.filter === p[0] ? ' on' : '') + '" data-filter="' + p[0] + '">' + p[1] + '</button>').join('') + '</div>';
    const q = S.query.trim().toLowerCase();
    const list = S.songs.filter(x => (S.filter === 'all' || (S.filter === 'mine' ? x.ownerUid === S.user.uid : x.ownerUid !== S.user.uid)) && (!q || ((x.title || '') + ' ' + (x.artist || '')).toLowerCase().includes(q)));
    h += '<div class="card"><h3>Songs' + (S.libLoading ? ' · loading' : '') + '</h3>';
    if (S.libErr) h += '<div class="err" style="margin:8px">' + esc(S.libErr) + '</div>';
    h += list.length ? list.map(x => '<button class="item' + (S.cur && S.cur.id === x.id ? ' cur' : '') + '" data-song="' + esc(x.id) + '"><span class="art">' + esc((x.title || '?')[0]) + '</span><span class="t"><b>' + esc(x.title || 'Untitled') + (x.ownerUid !== S.user.uid ? '<span class="badge">' + esc(myRole(x)) + '</span>' : '') + '</b><small>' + esc(x.artist || '') + (x.updatedAt ? ' · ' + ago(x.updatedAt) : '') + '</small></span><span class="k">' + esc(x.key || '') + '</span></button>').join('') : '<div class="list-empty">' + (S.libLoading ? 'Loading your songs…' : 'No songs yet. Tap New song to start.') + '</div>';
    h += '</div>';
    if (S.user) h += '<div class="card"><h3>This device</h3><button class="item' + (S.cur && S.cur.mode === 'draft' ? ' cur' : '') + '" data-draft="1"><span class="art"><i class="fas fa-mobile-screen"></i></span><span class="t"><b>' + esc(loadDraftTitle() || 'Draft') + '</b><small>Draft saved on this device</small></span></button></div><div class="legend">Long-press or right-click a song for more options.</div>';
    return h;
  }
  function loadDraftTitle() { try { const raw = localStorage.getItem(DRAFT_KEY); return raw ? (JSON.parse(raw).title || '') : ''; } catch (e) { return ''; } }
  function paintLists() { $('#v-lib').innerHTML = libHTML(false); const l = $('#left'); l.innerHTML = '<div class="panel-h">Library</div>' + libHTML(true); const q = $('#q'); }
  function subscribeLibrary() {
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
    h += '</div><div class="card"><h3>Display</h3><div class="kv"><span>Gig mode (dark)</span><button class="chip" id="darkBtn2">' + (S.dark ? 'On' : 'Off') + '</button></div></div>';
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

  /* ------------------------------------------------------------ keypad */
  function kpInit() {
    const R = S.flat ? FLAT : SHARP;
    $('#roots').innerHTML = R.map(r => '<button data-r="' + r + '">' + pretty(r) + '</button>').join('');
    $('#quals').innerHTML = QUALS.map(q => '<button class="q" data-q="' + q + '">' + (q || 'maj') + '</button>').join('');
    $('#basses').innerHTML = '<button class="q" data-b="" style="grid-column:span 1">no /</button>' + R.slice(0, 11).map(r => '<button class="q" data-b="' + r + '">/' + pretty(r) + '</button>').join('');
    $('#basses').style.gridTemplateColumns = 'repeat(6,1fr)';
  }
  function kpSync() {
    const sb = selBar(); if (!sb) return;
    const b = sb.bar; const slots = b.slots && b.slots.length ? b.slots : ['']; if (S.slot >= slots.length) S.slot = slots.length - 1;
    S.kp = parseChord(slots[S.slot]);
    $('#skT').textContent = 'Chord keypad · Bar ' + (allBids().indexOf(S.sel) + 1);
    $('#chordnow').innerHTML = slots[S.slot] ? fmtChord(slots[S.slot]) : '<span style="color:var(--ink3)">empty</span>';
    $('#slotrow').innerHTML = slots.map((x, i) => '<button data-sl="' + i + '"' + (i === S.slot ? ' class="on"' : '') + '>Slot ' + (i + 1) + '</button>').join('') + (slots.length < 8 ? '<button data-addslot="1">+ Slot</button>' : '') + (slots.length > 1 ? '<button data-delslot="1" style="color:var(--danger)">− Slot</button>' : '');
    $$('#roots button').forEach(x => x.classList.toggle('on', x.dataset.r === S.kp.root)); $$('#quals button').forEach(x => x.classList.toggle('on', x.dataset.q === S.kp.q && !!S.kp.root)); $$('#basses button').forEach(x => x.classList.toggle('on', x.dataset.b === S.kp.bass && !!S.kp.root));
  }
  const chordStr = k => k.root ? k.root + k.q + (k.bass ? '/' + k.bass : '') : '';
  function applyKp() { if (!S.sel) return; setSlotText(S.sel, S.slot, chordStr(S.kp)); kpSync(); buzz(6); }
  function openKeypad() { if (!canEdit()) { toast('View only: you can’t edit this song.'); return; } if (!S.sel) { const ids = allBids(); if (!ids.length) return; S.sel = ids[0]; S.slot = 0; render(); } kpInit(); kpSync(); openSheet('#sheetKeys'); }

  /* ------------------------------------------------------------ views + events */
  function showView(v) {
    S.view = v; $$('.view').forEach(e => e.classList.toggle('on', e.id === 'v-' + v));
    $$('#tabs button').forEach((b, i) => { const on = b.dataset.v === v; if (on) { b.setAttribute('aria-current', 'page'); $('#tabInd').style.transform = 'translateX(' + (i * 100) + '%)'; } else b.removeAttribute('aria-current'); });
    if (v === 'lib') $('#v-lib').innerHTML = libHTML(false);
    if (v === 'set') $('#v-set').innerHTML = soonHTML('Setlists', 'S4', 'Run a whole gig: reorder songs, jump between them and use your page-turner pedal.');
    if (v === 'read') $('#v-read').innerHTML = soonHTML('PDF reader', 'S5', 'Read your PDF scores in single, two-page or book view.');
    if (v === 'you') $('#v-you').innerHTML = youHTML();
    $('#kbBtn').style.display = (v === 'chart' && S.cur && S.cur.song && canEdit()) ? '' : 'none';
  }
  function selectBar(bid, slot) {
    S.sel = bid; S.slot = slot || 0; render();
    const el = $('.bar[data-bid="' + CSS.escape(bid) + '"]'); if (!el) return;
    $$('.bartools').forEach(x => x.remove());
    if (!canEdit()) return;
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
    $('#infoForm').innerHTML = F('title', 'Title', s.title) + F('artist', 'Artist', s.artist) + F('key', 'Key', s.key) + F('tempo', 'Tempo (BPM)', s.tempo, 'inputmode="numeric"') + F('timeSignature', 'Time signature', s.timeSignature) + F('capo', 'Capo', s.capo || 0, 'inputmode="numeric"') + '<button class="btn" data-k="close" style="margin-top:14px">Done</button>';
    openSheet('#sheetInfo');
  }
  function openSecSheet(si) {
    const sec = S.cur && S.cur.song && S.cur.song.sections[si]; if (!sec) return; if (!canEdit()) { toast('View only: you can’t edit this song.'); return; }
    $('#ssT').textContent = 'Section';
    $('#secForm').innerHTML = '<label>Name</label><input class="fld" data-secname="' + si + '" value="' + esc(sec.name) + '"><button class="btn alt" data-secop="dup" data-si="' + si + '">Duplicate section</button><button class="btn alt" data-secop="up" data-si="' + si + '">Move up</button><button class="btn alt" data-secop="down" data-si="' + si + '">Move down</button><button class="btn" style="background:#fee2e2;color:var(--danger)" data-secop="del" data-si="' + si + '">Delete section</button>';
    openSheet('#sheetSec');
  }
  function openLibSheet(id) {
    const sg = S.songs.find(x => x.id === id); if (!sg) return; $('#slT').textContent = sg.title || 'Song'; const own = sg.ownerUid === S.user.uid;
    $('#libActions').innerHTML = '<button data-lo="open" data-id="' + esc(id) + '"><i class="fas fa-folder-open"></i><span>Open</span></button>' + (own ? '<button class="d" data-lo="del" data-id="' + esc(id) + '"><i class="fas fa-trash"></i><span>Delete</span></button>' : '<button class="d" data-lo="leave" data-id="' + esc(id) + '"><i class="fas fa-right-from-bracket"></i><span>Leave</span></button>');
    openSheet('#sheetLib');
  }
  let confirmFn = null;
  function ask(msg, yes) { const t = $('#toast'); confirmFn = yes; $('#slT').textContent = msg; $('#libActions').innerHTML = '<button data-lo="no"><i class="fas fa-xmark"></i><span>Cancel</span></button><span></span><button class="d" data-lo="yes"><i class="fas fa-check"></i><span>Yes</span></button>'; openSheet('#sheetLib'); }

  document.addEventListener('click', async e => {
    const t = e.target.closest('button,.bar,.scrim,a,[data-sec]'); if (!t) return;
    if (t.id === 'scrim') { closeSheets(); return; }
    if (t.tagName === 'A') return;
    const d = t.dataset;
    if (d.v) { showView(d.v); buzz(6); return; }
    if (t.id === 'undoBtn') { undo(); return; } if (t.id === 'redoBtn') { redo(); return; }
    if (t.id === 'darkBtn' || t.id === 'darkBtn2') { S.dark = !S.dark; document.body.classList.toggle('dark', S.dark); if (S.view === 'you') $('#v-you').innerHTML = youHTML(); toast(S.dark ? 'Gig mode on' : 'Gig mode off'); return; }
    if (t.id === 'kbBtn' || t.id === 'rtKeys') { openKeypad(); return; }
    if (t.id === 'rtInfo') { openInfo(); return; }
    if (t.id === 'hTitle' || t.closest('#hTitle')) return;
    if (d.sec != null) { openSecSheet(+d.sec); return; }
    if (d.addline != null) { addLine(+d.addline); return; }
    if (d.addsec) { addSection(); return; }
    if (t.classList.contains('bar')) { const sl = e.target.closest('.slot'); selectBar(t.dataset.bid, sl ? +sl.dataset.slot : 0); return; }
    if (d.op) { if (d.op === 'more') { openBarSheet(); return; } if (d.op === 'keys') { closeSheets(); setTimeout(openKeypad, 120); return; } const was = $('#sheetBar').classList.contains('on'); barOp(d.op); if (was) closeSheets(); if (S.sel) selectBar(S.sel, S.slot); return; }
    if (d.r != null && t.closest('#sheetKeys')) { S.kp = { root: d.r, q: S.kp.q && S.kp.root ? S.kp.q : '', bass: '' }; if (!S.kp.root) return; applyKp(); return; }
    if (d.q != null && t.classList.contains('q') && t.closest('#sheetKeys')) { if (!S.kp.root) { toast('Pick a root note first.'); return; } S.kp.q = d.q; applyKp(); return; }
    if (d.b != null && t.closest('#sheetKeys')) { if (!S.kp.root) { toast('Pick a root note first.'); return; } S.kp.bass = d.b; applyKp(); return; }
    if (d.sl != null) { S.slot = +d.sl; render(); kpSync(); return; }
    if (d.addslot) { const p = selBar(); if (p) { mutate(s => { const q = locate(s, S.sel); s.sections[q.si].lines[q.li][q.bi].slots.push(''); }); S.slot = (selBar().bar.slots.length - 1); render(); kpSync(); } return; }
    if (d.delslot) { const p = selBar(); if (p && p.bar.slots.length > 1) { mutate(s => { const q = locate(s, S.sel); s.sections[q.si].lines[q.li][q.bi].slots.splice(S.slot, 1); }); S.slot = Math.max(0, Math.min(S.slot, selBar().bar.slots.length - 1)); render(); kpSync(); } return; }
    if (d.k) {
      if (d.k === 'close') closeSheets();
      else if (d.k === 'clear') { if (S.sel) { setSlotText(S.sel, S.slot, ''); kpSync(); } }
      else if (d.k === 'flat') { S.flat = !S.flat; kpInit(); kpSync(); toast(S.flat ? 'Showing flats' : 'Showing sharps'); }
      else if (d.k === 'next' || d.k === 'prev') { const ids = allBids(); const i = ids.indexOf(S.sel); const n = ids[Math.max(0, Math.min(ids.length - 1, i + (d.k === 'next' ? 1 : -1)))]; if (n) { S.sel = n; S.slot = 0; render(); kpSync(); const el = $('.bar[data-bid="' + CSS.escape(n) + '"]'); if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }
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
    if (d.newsong) { try { const id = await createSong(C.getFreshSong()); openCloud(id); toast('New song created'); } catch (x) { toast(C.friendlyError(x)); } return; }
    if (d.draft) { openDraft(); return; }
    if (d.song) { openCloud(d.song); return; }
    if (d.filter) { S.filter = d.filter; paintLists(); return; }
    if (d.accept) { acceptInvite(d.accept); return; }
    if (d.decline) { declineInvite(d.decline); return; }
    if (d.lo) { const id = d.id; if (d.lo === 'open') { closeSheets(); openCloud(id); } else if (d.lo === 'del') ask('Delete this song for everyone?', async () => { try { await deleteSong(id); toast('Song deleted'); } catch (x) { toast(C.friendlyError(x)); } }); else if (d.lo === 'leave') ask('Leave this shared song?', async () => { try { await leaveSong(id); toast('You left the song'); } catch (x) { toast(C.friendlyError(x)); } }); else if (d.lo === 'yes') { const fn = confirmFn; confirmFn = null; closeSheets(); fn && fn(); } else closeSheets(); return; }
  });
  document.addEventListener('submit', e => { if (e.target.id === 'authForm') submitAuth(e); });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'q') { S.query = t.value; const pos = t.selectionStart; paintLists(); const q = $('#q'); if (q) { q.focus(); q.setSelectionRange(pos, pos); } return; }
    if (t.dataset && t.dataset.f) { const k = t.dataset.f; mutate(s => { s[k] = k === 'capo' ? (Number(t.value) || 0) : t.value; }, { noHist: false }); return; }
    if (t.dataset && t.dataset.secname != null) { const si = +t.dataset.secname; mutate(s => { s.sections[si].name = t.value; }); }
  });
  // long-press / right-click: bar actions sheet on the chart, options sheet in the library
  let lp = null, sx = 0, sy = 0;
  document.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; const b = e.target.closest('.bar'), it = e.target.closest('.item[data-song]'); if (b || it) lp = setTimeout(() => { lp = null; buzz(22); if (b) { selectBar(b.dataset.bid, 0); openBarSheet(); } else openLibSheet(it.dataset.song); }, 480); });
  document.addEventListener('pointermove', e => { if (lp && (Math.abs(e.clientX - sx) > 10 || Math.abs(e.clientY - sy) > 10)) { clearTimeout(lp); lp = null; } });
  ['pointerup', 'pointercancel'].forEach(n => document.addEventListener(n, () => { clearTimeout(lp); lp = null; }));
  document.addEventListener('contextmenu', e => { const b = e.target.closest('.bar'), it = e.target.closest('.item[data-song]'); if (b) { e.preventDefault(); selectBar(b.dataset.bid, 0); openBarSheet(); } else if (it) { e.preventDefault(); openLibSheet(it.dataset.song); } });
  document.addEventListener('keydown', e => {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if (e.key === 'Escape') closeSheets();
  });
  window.addEventListener('beforeunload', () => saveDraftNow());
  window.addEventListener('online', () => { const c = S.cur; if (c && c.dirty) flush(); });

  /* ------------------------------------------------------------ boot */
  function boot() {
    try { S.guest = localStorage.getItem('ccs_guest') === '1'; } catch (e) {}
    openDraft(); showView('chart'); paintAuth();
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
  boot();
})();

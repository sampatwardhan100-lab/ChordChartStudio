/* Chord Chart Studio · Facelift extras: library actions, sharing, new song, line + bar options, setlists, Gig mode */
(function () {
  'use strict';
  const F = window.__fl; if (!F) { console.error('extra.js: app.js not ready'); return; }
  const { S, C, $, $$, esc, toast, openSheet, closeSheets, mutate, locate, emptyBar, allBids, tsMs, ago, slotsOf } = F;
  const fb = () => C.fbx();
  const SONGS = C.SONGS, SETLISTS = 'ccs_setlists';
  const uname = () => C.userLabel(S.user);
  const clone = o => JSON.parse(JSON.stringify(o));
  const mkSheet = (id, cls) => { let el = document.getElementById(id); if (!el) { el = document.createElement('div'); el.id = id; el.className = 'sheet' + (cls ? ' ' + cls : ''); el.setAttribute('role', 'dialog'); document.body.appendChild(el); } return el; };
  const err = e => toast(C.friendlyError(e));

  /* ---------------------------------------------------------- confirm */
  let yesFn = null;
  function confirmSheet(msg, yesLabel, fn) {
    const el = mkSheet('sheetAsk'); yesFn = fn;
    el.innerHTML = '<div class="grab"></div><h2>' + esc(msg) + '</h2><div class="actions" style="grid-template-columns:1fr 1fr"><button data-ask="no"><span>Cancel</span></button><button class="d" data-ask="yes"><span>' + esc(yesLabel || 'Yes') + '</span></button></div>';
    openSheet('#sheetAsk');
  }

  /* ---------------------------------------------------------- library actions */
  function libSheet(id) {
    const sg = S.songs.find(x => x.id === id); if (!sg) return; const own = sg.ownerUid === S.user.uid; const role = own ? 'owner' : ((sg.members[S.user.uid] || {}).role || 'viewer');
    const el = mkSheet('sheetLibX'); const A = (k, ic, lab, cls, off) => '<button data-ls="' + k + '" data-id="' + esc(id) + '"' + (cls ? ' class="' + cls + '"' : '') + (off ? ' disabled' : '') + '><i class="fas fa-' + ic + '"></i><span>' + lab + '</span></button>';
    el.innerHTML = '<div class="grab"></div><h2>' + esc(sg.title || 'Song') + '</h2><div class="actions c3">' +
      A('open', 'folder-open', 'Open') + A('rename', 'pen', 'Edit details', '', role === 'viewer') + A('dup', 'clone', 'Duplicate') +
      A('copy', 'copy', 'Copy') + A('share', 'user-group', 'Share') + A('addset', 'list-ol', 'Add to setlist') +
      A('download', 'download', 'Download') + (own ? A('del', 'trash', 'Delete', 'd') : A('leave', 'right-from-bracket', 'Leave', 'd')) + '</div>' +
      '<div class="legend" style="margin-top:8px">Copy keeps the song on the clipboard. Use Paste song at the top of the Library to add it again, even into another account.</div>';
    openSheet('#sheetLibX');
  }
  function renameSheet(id) {
    const sg = S.songs.find(x => x.id === id); if (!sg) return; const el = mkSheet('sheetRename');
    el.innerHTML = '<div class="grab"></div><h2>Edit song details</h2><div class="form"><label>Title</label><input class="fld" id="rnTitle" value="' + esc(sg.title || '') + '" autocapitalize="characters" autocomplete="off"><label>Artist</label><input class="fld" id="rnArtist" value="' + esc(sg.artist || '') + '" autocomplete="off"><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div><label>Key</label><input class="fld" id="rnKey" value="' + esc(sg.key || '') + '" autocomplete="off"></div><div><label>Tempo</label><input class="fld" id="rnTempo" value="" inputmode="numeric" autocomplete="off"></div></div><button class="btn" data-ls="rename-go" data-id="' + esc(id) + '">Save</button><div class="legend">Open the song to change time signature, capo and bars.</div></div>';
    openSheet('#sheetRename'); setTimeout(() => { const t = $('#rnTitle'); if (t) { t.focus(); t.select(); } }, 250);
    (async () => { try { const f = fb(); const sn = await f.getDoc(f.doc(f.db, SONGS, id)); if (sn.exists()) { const c = JSON.parse(sn.data().content); const t = $('#rnTempo'); if (t && !t.value) t.value = c.tempo || ''; } } catch (e) {} })();
  }
  async function renameSong(id, title, artist, key, tempo) {
    const f = fb(); title = (title || '').trim().slice(0, 120) || 'UNTITLED SONG'; artist = (artist || '').trim().slice(0, 120);
    await f.runTransaction(f.db, async tx => {
      const ref = f.doc(f.db, SONGS, id); const snap = await tx.get(ref); if (!snap.exists()) throw Object.assign(new Error('nf'), { code: 'not-found' });
      const d = snap.data(); let c = {}; try { c = JSON.parse(d.content); } catch (e) {} c.title = title; c.artist = artist; if (key != null) c.key = String(key).trim().slice(0, 10); if (tempo != null) c.tempo = String(tempo).trim().slice(0, 6);
      tx.update(ref, { title, artist, key: c.key || '', content: JSON.stringify(c), rev: (d.rev || 0) + 1, updatedAt: f.serverTimestamp(), updatedBy: S.user.uid, updatedByName: uname() });
    });
  }
  async function duplicateSong(id) {
    const f = fb(); const snap = await f.getDoc(f.doc(f.db, SONGS, id)); if (!snap.exists()) throw Object.assign(new Error('nf'), { code: 'not-found' });
    const song = C.sanitizeSong(JSON.parse(snap.data().content), C.getFreshSong); song.title = ((song.title || 'Untitled') + ' (copy)').slice(0, 120);
    return F.createSong(song);
  }
  async function deleteSong(id) {
    const f = fb(); try { if (F.bin) await F.bin.addSong(id); } catch (x) {} if (S.cur && S.cur.id === id) F.openDraft();
    for (const sub of ['comments', 'versions', 'presence', 'private']) { try { const sn = await f.getDocs(f.collection(f.db, SONGS, id, sub)); for (const d of sn.docs) { try { await f.deleteDoc(d.ref); } catch (e) {} } } catch (e) {} }
    await f.deleteDoc(f.doc(f.db, SONGS, id));
  }
  async function leaveSong(id) {
    const f = fb(), uid = S.user.uid; if (S.cur && S.cur.id === id) F.openDraft();
    try { await f.deleteDoc(f.doc(f.db, SONGS, id, 'private', uid)); } catch (e) {} try { await f.deleteDoc(f.doc(f.db, SONGS, id, 'presence', uid)); } catch (e) {}
    await f.updateDoc(f.doc(f.db, SONGS, id), { ['members.' + uid]: f.deleteField(), memberUids: f.arrayRemove(uid) });
  }

  /* ---------------------------------------------------------- copy / paste / download / draft menu */
  const CLIP = 'ccs_song_clip';
  async function loadSongDoc(id) { const f = fb(); const sn = await f.getDoc(f.doc(f.db, SONGS, id)); if (!sn.exists()) throw Object.assign(new Error('nf'), { code: 'not-found' }); return C.sanitizeSong(JSON.parse(sn.data().content), C.getFreshSong); }
  function putClip(song) { try { localStorage.setItem(CLIP, JSON.stringify(C.ccsStrip(song))); toast('Song copied. Use “Paste song” in the Library.'); F.paintLists(); } catch (e) { toast('Could not copy.'); } }
  async function pasteSong() {
    let song = null; try { song = C.sanitizeSong(JSON.parse(localStorage.getItem(CLIP)), null); } catch (e) {}
    if (!song) { toast('Nothing copied yet.'); return; } if (!S.user) { toast('Sign in first.'); return; }
    song = C.ensureIds(song); song.title = ((song.title || 'Untitled') + ' (pasted)').slice(0, 120);
    try { const id = await F.createSong(song); F.openCloud(id); toast('Pasted as a new song'); } catch (e) { err(e); }
  }
  function dlJSON(song) { const clean = C.ccsStrip(song); const name = ((clean.title || 'chart').replace(/[^\w\- ]+/g, '').trim() || 'chart') + '.json'; const blob = new Blob([JSON.stringify(clean, null, 1)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); toast('Downloaded ' + name); }
  const draftSong = () => (S.cur && S.cur.mode === 'draft' && S.cur.song) ? S.cur.song : F.loadDraft();
  function draftSheet() {
    const el = mkSheet('sheetDraft'); let t = ''; try { t = draftSong().title; } catch (e) {} const A = (k, ic, lab, cls, off) => '<button data-ds="' + k + '"' + (cls ? ' class="' + cls + '"' : '') + (off ? ' disabled' : '') + '><i class="fas fa-' + ic + '"></i><span>' + lab + '</span></button>';
    const si = !!S.user;
    el.innerHTML = '<div class="grab"></div><h2>' + esc(t || 'Draft') + '</h2><div class="actions c3">' + A('open', 'folder-open', 'Open') + A('edit', 'pen', 'Edit details') + A('save', 'floppy-disk', 'Save to library', '', !si) + A('dup', 'clone', 'Duplicate', '', !si) + A('copy', 'copy', 'Copy') + A('share', 'user-group', 'Share', '', !si) + A('download', 'download', 'Download') + A('del', 'trash', 'Clear draft', 'd') + '</div>' +
      '<div class="legend" style="margin-top:8px">' + (si ? 'Saving moves this draft into your cloud library so you can share it and add it to setlists.' : 'Sign in to save this draft to your library, share it or duplicate it.') + '</div>';
    openSheet('#sheetDraft');
  }
  async function draftAct(k) {
    try {
      if (k === 'open') { closeSheets(); F.openDraft(); }
      else if (k === 'edit') { closeSheets(); F.openDraft(); setTimeout(F.openInfo, 120); }
      else if (k === 'save') { closeSheets(); F.openDraft(); await F.saveNow(); }
      else if (k === 'dup') { const song = clone(draftSong()); song.title = ((song.title || 'Untitled') + ' (copy)').slice(0, 120); const id = await F.createSong(C.ensureIds(song)); closeSheets(); toast('Copy saved to your library'); }
      else if (k === 'share') { closeSheets(); F.openDraft(); await F.saveNow(); const id = S.cur && S.cur.mode === 'cloud' && S.cur.id; if (id) shareSheet(id); }
      else if (k === 'copy') { closeSheets(); putClip(draftSong()); }
      else if (k === 'download') { closeSheets(); dlJSON(draftSong()); }
      else if (k === 'del') confirmSheet('Clear the draft on this device?', 'Clear', () => { F.resetDraft(); F.showView('lib'); toast('Draft cleared'); });
    } catch (e) { err(e); }
  }

  /* ---------------------------------------------------------- new song */
  const NS = { bars: 4 };
  function newSongSheet() {
    const el = mkSheet('sheetNew');
    el.innerHTML = '<div class="grab"></div><h2>New song</h2><div class="form"><label>Title</label><input class="fld" id="nsTitle" placeholder="Song title" autocapitalize="characters" autocomplete="off"><label>Artist</label><input class="fld" id="nsArtist" placeholder="Artist" autocomplete="off"><label>Key</label><div class="chiprow" id="nsKey">' +
      ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'Bb', 'Eb', 'F#', 'Am', 'Em'].map(k => '<button data-ns="key" data-v="' + k + '"' + (k === (NS.key || 'C') ? ' class="on"' : '') + '>' + k + '</button>').join('') + '</div><label>Bars per line</label><div class="chiprow">' +
      [2, 3, 4, 5, 6, 8].map(n => '<button data-ns="bars" data-v="' + n + '"' + (n === NS.bars ? ' class="on"' : '') + '>' + n + '</button>').join('') + '</div><button class="btn" data-ns="go">Create song</button></div>';
    openSheet('#sheetNew'); setTimeout(() => { const t = $('#nsTitle'); if (t) t.focus(); }, 250);
  }
  async function createNew() {
    const song = C.getFreshSong(); const n = NS.bars; const key = NS.key || 'C';
    song.title = (($('#nsTitle') || {}).value || '').trim().toUpperCase() || 'UNTITLED SONG'; song.artist = (($('#nsArtist') || {}).value || '').trim(); song.key = key; song.barsPerLine = n;
    song.sections = [{ id: Date.now(), name: 'Intro', lines: [Array.from({ length: n }, (_, i) => Object.assign(emptyBar(), i === 0 ? { timeSignature: song.timeSignature || '4/4' } : {}))] }];
    try { const id = await F.createSong(song); closeSheets(); F.openCloud(id); toast('Song created. Tap a bar to start.'); } catch (e) { err(e); }
  }

  /* ---------------------------------------------------------- sharing */
  async function shareSheet(id) {
    const f = fb(); const el = mkSheet('sheetShare', 'tall'); el.innerHTML = '<div class="grab"></div><h2>Share</h2><div class="legend">Loading…</div>'; openSheet('#sheetShare');
    try {
      const snap = await f.getDoc(f.doc(f.db, SONGS, id)); if (!snap.exists()) throw Object.assign(new Error('nf'), { code: 'not-found' });
      const d = snap.data(); const own = d.ownerUid === S.user.uid; let inv = [];
      if (own) { try { const q = await f.getDocs(f.query(f.collection(f.db, 'ccs_invites'), f.where('songId', '==', id))); q.forEach(x => inv.push({ id: x.id, ...x.data() })); } catch (e) {} }
      const link = new URL('../', location.href).href.replace(/\/$/, '/') + '?song=' + id;
      const members = Object.entries(d.members || {});
      el.innerHTML = '<div class="grab"></div><h2>Share “' + esc(d.title || 'Song') + '”</h2>' +
        '<div class="panel-h">People</div>' + members.map(([uid, m]) => '<div class="rowline"><span class="art" style="width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:' + C.colorFor(uid) + ';color:#fff;font-weight:800">' + esc(C.initials(m.name)) + '</span><span class="grow"><b>' + esc(m.name || 'Musician') + (uid === S.user.uid ? ' (you)' : '') + '</b><small>' + esc(m.email || '') + '</small></span>' +
          (m.role === 'owner' || !own ? '<span class="badge">' + esc(m.role) + '</span>' : '<select data-sh="role" data-id="' + esc(id) + '" data-uid="' + esc(uid) + '"><option value="editor"' + (m.role === 'editor' ? ' selected' : '') + '>Editor</option><option value="viewer"' + (m.role === 'viewer' ? ' selected' : '') + '>Viewer</option></select><button class="mini-btn d" data-sh="remove" data-id="' + esc(id) + '" data-uid="' + esc(uid) + '" aria-label="Remove">✕</button>') + '</div>').join('') +
        (own ? '<div class="panel-h" style="margin-top:12px">Invite by email</div><div class="form"><input class="fld" id="shEmail" type="email" placeholder="friend@example.com" autocomplete="off" inputmode="email"><div class="rowline" style="border:0"><select id="shRole"><option value="editor">Can edit</option><option value="viewer">Can view</option></select><span class="grow"></span><button class="btn" style="width:auto;padding:0 22px;margin:0" data-sh="invite" data-id="' + esc(id) + '">Invite</button></div></div>' +
          (inv.length ? '<div class="panel-h">Waiting to accept</div>' + inv.map(i => '<div class="rowline"><span class="grow"><b>' + esc(i.email) + '</b><small>' + esc(i.role) + '</small></span><button class="mini-btn d" data-sh="cancel" data-id="' + esc(id) + '" data-inv="' + esc(i.id) + '">Cancel</button></div>').join('') : '') +
          '<div class="panel-h" style="margin-top:12px">Anyone with the link (signed in)</div><div class="rowline" style="border:0"><select id="shLink" data-sh="linkrole" data-id="' + esc(id) + '"><option value="off"' + (!d.linkRole || d.linkRole === 'off' ? ' selected' : '') + '>Off</option><option value="viewer"' + (d.linkRole === 'viewer' ? ' selected' : '') + '>Can view</option><option value="editor"' + (d.linkRole === 'editor' ? ' selected' : '') + '>Can edit</option></select></div>' : '') +
        '<div class="rowline" style="border:0"><input class="fld" readonly value="' + esc(link) + '" style="margin:0;height:40px;font-size:13px" onfocus="this.select()"><button class="mini-btn" data-sh="copy" data-link="' + esc(link) + '">Copy</button></div><div class="legend">Invitations are not emailed. Send the link as well. People sign in with the invited email to accept.</div>';
    } catch (e) { el.innerHTML = '<div class="grab"></div><h2>Share</h2><div class="err">' + esc(C.friendlyError(e)) + '</div>'; }
  }
  async function shareAct(d) {
    const f = fb(), id = d.id;
    try {
      if (d.sh === 'invite') { const email = C.cleanEmail(($('#shEmail') || {}).value); if (!C.isEmail(email)) { toast('Enter a valid email.'); return; } const role = ($('#shRole') || {}).value || 'editor'; const sg = S.songs.find(x => x.id === id) || {};
        await f.setDoc(f.doc(f.db, 'ccs_invites', email + '__' + id), { email, songId: id, role, inviterUid: S.user.uid, inviterName: uname(), title: sg.title || '', ts: f.serverTimestamp() }); toast('Invitation saved. Send them the link too.'); shareSheet(id); }
      else if (d.sh === 'cancel') { await f.deleteDoc(f.doc(f.db, 'ccs_invites', d.inv)); shareSheet(id); }
      else if (d.sh === 'remove') { await f.updateDoc(f.doc(f.db, SONGS, id), { ['members.' + d.uid]: f.deleteField(), memberUids: f.arrayRemove(d.uid) }); shareSheet(id); }
      else if (d.sh === 'copy') { try { await navigator.clipboard.writeText(d.link); toast('Link copied'); } catch (e) { toast('Select the link and copy it'); } }
    } catch (e) { err(e); }
  }

  /* ---------------------------------------------------------- line + bar options */
  function lineSheet(si, li) {
    const s = S.cur && S.cur.song; const line = s && s.sections[si] && s.sections[si].lines[li]; if (!line) return; const el = mkSheet('sheetLine');
    const a = 'data-si="' + si + '" data-li="' + li + '"';
    el.innerHTML = '<div class="grab"></div><h2>Line options</h2><div class="panel-h">Bars in this line</div><div class="chiprow">' + [1, 2, 3, 4, 5, 6, 7, 8, 10, 12].map(n => '<button data-ln="count" data-v="' + n + '" ' + a + (n === line.length ? ' class="on"' : '') + '>' + n + '</button>').join('') + '</div>' +
      '<div class="actions" style="grid-template-columns:repeat(3,1fr);margin-top:6px"><button data-ln="above" ' + a + '><i class="fas fa-arrow-up"></i><span>Insert line above</span></button><button data-ln="below" ' + a + '><i class="fas fa-arrow-down"></i><span>Insert line below</span></button><button data-ln="dup" ' + a + '><i class="fas fa-copy"></i><span>Duplicate line</span></button><button data-ln="clear" ' + a + '><i class="fas fa-eraser"></i><span>Clear chords</span></button><button data-ln="all" ' + a + '><i class="fas fa-table-cells"></i><span>Same for whole song</span></button><button class="d" data-ln="del" ' + a + '><i class="fas fa-trash"></i><span>Delete line</span></button></div>';
    openSheet('#sheetLine');
  }
  function lineAct(d) {
    const si = +d.si, li = +d.li, n = +d.v;
    if (d.ln === 'count') { const cur = S.cur.song.sections[si].lines[li].length; F.setLineCount(si, li, n - cur); lineSheet(si, li); return; }
    if (d.ln === 'all') { const cnt = S.cur.song.sections[si].lines[li].length; mutate(s => { s.barsPerLine = Math.min(8, cnt); s.sections.forEach(sec => sec.lines.forEach(l => { while (l.length < cnt) l.push(emptyBar()); while (l.length > cnt && l.length > 1) l.pop(); })); }); closeSheets(); toast('Every line now has ' + cnt + ' bars'); return; }
    mutate(s => {
      const sec = s.sections[si]; const line = sec.lines[li]; if (!line) return false;
      if (d.ln === 'above') sec.lines.splice(li, 0, Array.from({ length: line.length }, emptyBar));
      else if (d.ln === 'below') sec.lines.splice(li + 1, 0, Array.from({ length: line.length }, emptyBar));
      else if (d.ln === 'dup') sec.lines.splice(li + 1, 0, clone(line).map(b => { delete b.bid; return b; }));
      else if (d.ln === 'clear') line.forEach(b => { b.slots = b.slots.map(() => ''); });
      else if (d.ln === 'del') { if (s.sections.length === 1 && sec.lines.length === 1) { line.forEach(b => { b.slots = ['']; }); } else { sec.lines.splice(li, 1); if (!sec.lines.length) s.sections.splice(si, 1); } }
    });
    if (S.sel && !allBids().includes(S.sel)) { S.sel = null; F.render(); }
    closeSheets();
  }
  const TS = ['', '4/4', '3/4', '6/8', '2/4', '12/8', '5/4', '7/8'];
  const ENDS = ['1.', '2.', '3.', '1/2.'], NAVS = ['Segno', 'Coda', 'To Coda', 'Fine', 'D.S.', 'D.C.', 'D.S. al Coda', 'D.C. al Coda', 'D.S. al Fine', 'D.C. al Fine'], WORDS = ['Vamp', 'Solo', 'Break', 'Rit.'];
  const KEYS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Am', 'Em', 'Bm', 'F#m', 'C#m', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm'];
  const hasTok = (cur, tok) => new RegExp('(^|\\s)' + tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=\\s|$)', 'i').test(String(cur || ''));
  // toggle one word (Segno, D.S., 1. ...) in the text above a bar; picking an ending replaces any other ending (same rule as Classic)
  function toggleTop(cur, tok) {
    const t0 = String(cur || '').trim(); let t = t0;
    if (hasTok(t0, tok)) return t0.replace(new RegExp('(^|\\s)' + tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=\\s|$)', 'i'), ' ').replace(/\s+/g, ' ').trim();
    if (/^\d(?:\/\d)*\.$/.test(tok)) t = t.replace(/(^|\s)\d(?:\s*[\/,&-]\s*\d)*\.(?=\s|$)/, ' ').trim();
    return (t + ' ' + tok).trim().slice(0, 40);
  }

  /* ---------------------------------------------------------- time signature picker (tap the fraction beside a bar) */
  const TS_PRE = ['4/4', '3/4', '6/8', '2/4', '12/8', '5/4', '7/8', '2/2'];
  function applyTs(bid, val) {
    mutate(s => { const p = locate(s, bid); if (!p) return false; const b = s.sections[p.si].lines[p.li][p.bi]; const first = F.tsMapOf(s) && [...F.tsMapOf(s).keys()][0] === bid;
      if (first) { if (!val) return false; s.timeSignature = val; b.timeSignature = val; return; }
      delete b.timeSignature; const carried = F.tsMapOf(s).get(bid).ts; if (val && val !== carried) b.timeSignature = val; });
  }
  function tsSheet(bid) {
    const S = F.S, ent = S.ts && S.ts.get(bid); if (!ent) return; const first = [...S.ts.keys()][0] === bid; const el = mkSheet('sheetTs'); const [nu, de] = String(ent.ts).split('/'); const n = Array.from(S.ts.keys()).indexOf(bid) + 1;
    const chip = (kind, v, cur, lab) => '<button data-tsp="' + kind + '" data-v="' + v + '"' + (String(cur) === String(v) ? ' class="on"' : '') + '>' + (lab || v) + '</button>';
    el.dataset.bid = bid;
    el.innerHTML = '<div class="grab"></div><h2>Time signature</h2><div class="legend" style="padding:0 2px 8px">' + (first ? 'Where the song starts. It stays the same until you change it at a later bar.' : 'A change at bar ' + n + '. It lasts until the next change.') + '</div>' +
      '<div class="tsbig"><b>' + esc(nu) + '</b><b>' + esc(de) + '</b></div>' +
      '<div class="panel-h sm">Common</div><div class="chiprow">' + TS_PRE.map(t => chip('set', t, ent.ts)).join('') + '</div>' +
      '<div class="panel-h sm">Beats per bar</div><div class="chiprow">' + Array.from({ length: 12 }, (_, i) => chip('num', i + 1, nu)).join('') + '</div>' +
      '<div class="panel-h sm">Note value</div><div class="chiprow">' + [2, 4, 8, 16].map(v => chip('den', v, de)).join('') + '</div>' +
      '<div class="panel-h sm">Your own (any beats, note value 1 to 32)</div><div class="tscustom"><input id="tsCn" type="number" inputmode="numeric" min="1" max="32" value="' + esc(nu) + '" aria-label="Beats per bar"><b>/</b><input id="tsCd" type="number" inputmode="numeric" min="1" max="32" value="' + esc(de) + '" aria-label="Note value"><button data-tsp="custom">Set</button></div>' +
      '<div class="actions tact" style="grid-template-columns:' + (first ? '1fr' : '1fr 1fr') + ';margin-top:10px">' + (first ? '' : '<button data-tsp="remove"><span>Remove this change</span></button>') + '<button class="p" data-tsp="done"><span>Done</span></button></div>';
    openSheet('#sheetTs');
  }
  /* Key: a list you can scroll (a native dropdown list could not be scrolled on iPhone) plus typing any key you like */
  const KEYS_MAJ = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'], KEYS_MIN = ['Cm', 'C#m', 'Dm', 'D#m', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];
  function keySheet() {
    const s = F.S.cur && F.S.cur.song; if (!s || !F.canEdit()) return; const el = mkSheet('sheetKey'), cur = s.key || '';
    const chip = k => '<button data-kp="set" data-v="' + k + '"' + (cur === k ? ' class="on"' : '') + '>' + k + '</button>';
    el.innerHTML = '<div class="grab"></div><h2>Key</h2><div class="legend" style="padding:0 2px 8px">Pick a key, or type your own below (for example F#m7, Dorian, Bb).</div>' +
      '<div class="panel-h sm">Major</div><div class="chiprow">' + KEYS_MAJ.map(chip).join('') + '</div>' +
      '<div class="panel-h sm">Minor</div><div class="chiprow">' + KEYS_MIN.map(chip).join('') + '</div>' +
      '<div class="panel-h sm">Your own</div><div class="tscustom"><input id="kpOwn" value="' + esc(cur) + '" placeholder="Type a key" autocomplete="off" autocapitalize="characters" aria-label="Type a key"><button data-kp="own">Set</button></div>' +
      '<div class="actions tact" style="grid-template-columns:1fr 1fr;margin-top:10px"><button data-kp="none"><span>No key</span></button><button class="p" data-kp="done"><span>Done</span></button></div>';
    openSheet('#sheetKey');
  }
  document.addEventListener('click', e => {
    const o = e.target.closest && e.target.closest('[data-keypick]'); if (o) { e.stopPropagation(); e.preventDefault(); keySheet(); return; }
    const t = e.target.closest && e.target.closest('[data-kp]'); if (!t) return; e.stopPropagation(); const k = t.dataset.kp;
    if (k === 'done') { closeSheets(); return; }
    let v = k === 'set' ? t.dataset.v : k === 'own' ? ((document.getElementById('kpOwn') || {}).value || '').trim().slice(0, 12) : '';
    F.mutate(s => { if (v) s.key = v; else delete s.key; }); closeSheets();
  }, true);
  F.keySheet = keySheet;
  F.tsSheet = tsSheet; F.applyTs = applyTs;
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-tsopen]'); if (!t) return; e.stopPropagation(); const bid = F.S.sel; if (bid) { closeSheets(); setTimeout(() => tsSheet(bid), 200); } }, true);
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-tsp]'); if (!t) return; e.stopPropagation(); const el = document.getElementById('sheetTs'), bid = el && el.dataset.bid, k = t.dataset.tsp, v = t.dataset.v; if (!bid) return;
    if (k === 'done') { closeSheets(); return; }
    const ent = F.S.ts && F.S.ts.get(bid); if (!ent) return; let [nu, de] = String(ent.ts).split('/');
    if (k === 'remove') { applyTs(bid, ''); closeSheets(); return; }
    if (k === 'custom') { const n = parseInt((document.getElementById('tsCn') || {}).value, 10), d = parseInt((document.getElementById('tsCd') || {}).value, 10); if (!(n >= 1 && n <= 32)) { F.toast('Beats per bar: 1 to 32'); return; } if (![1, 2, 4, 8, 16, 32].includes(d)) { F.toast('Note value must be 1, 2, 4, 8, 16 or 32'); return; } applyTs(bid, n + '/' + d); setTimeout(() => tsSheet(bid), 30); return; }
    if (k === 'set') applyTs(bid, v); else if (k === 'num') applyTs(bid, v + '/' + de); else if (k === 'den') applyTs(bid, nu + '/' + v);
    setTimeout(() => tsSheet(bid), 30);
  }, true);
  function barProps() {
    const sb = F.selBar(); if (!sb) return; const b = sb.bar; const el = mkSheet('sheetProps', 'tall'); const n = allBids().indexOf(S.sel) + 1;
    const chips = (kind, vals, cur, lab) => '<div class="chiprow">' + vals.map(v => '<button data-bp="' + kind + '" data-v="' + esc(v) + '"' + ((cur || '') === v ? ' class="on"' : '') + '>' + esc(lab ? lab(v) : (v || 'None')) + '</button>').join('') + '</div>';
    const eff = (F.S.ts && F.S.ts.get(b.bid)) || {}; el.innerHTML = '<div class="grab"></div><h2>Bar ' + n + ' options</h2><div class="panel-h">Time signature from this bar on <button class="mini-btn" data-tsopen="1" style="float:right">Pick any</button></div>' + chips('ts', TS.slice(1), eff.ts) +
      '<div class="panel-h">Text above bar</div><input class="fld" data-bptext="1" value="' + esc(b.topText || '') + '" placeholder="e.g. Vamp, To Coda, D.S." autocomplete="off" style="margin-bottom:6px">' +
      '<div class="panel-h sm">Endings</div><div class="chiprow">' + ENDS.map(t => '<button data-bp="tt" data-v="' + esc(t) + '"' + (hasTok(b.topText, t) ? ' class="on"' : '') + '>' + esc(t === '1/2.' ? '1–2.' : t) + '</button>').join('') + '</div>' +
      '<div class="panel-h sm">Jumps and markers</div><div class="chiprow">' + NAVS.map(t => '<button data-bp="tt" data-v="' + esc(t) + '"' + (hasTok(b.topText, t) ? ' class="on"' : '') + '>' + esc(t) + '</button>').join('') + '</div>' +
      '<div class="panel-h sm">Words</div><div class="chiprow">' + WORDS.map(t => '<button data-bp="tt" data-v="' + esc(t) + '"' + (hasTok(b.topText, t) ? ' class="on"' : '') + '>' + esc(t) + '</button>').join('') + '</div>' +
      '<div class="panel-h">Tempo from this bar</div><div class="rowline" style="border:0;gap:8px"><b style="font-size:20px">♩ =</b><input class="fld" data-bptempo="1" inputmode="numeric" maxlength="3" value="' + esc(b.tempo || '') + '" placeholder="BPM" style="flex:1;margin:0" autocomplete="off"><button class="mini-btn" data-bp="tempo-clear">Clear</button></div>' +
      '<div class="panel-h">Key from this bar</div>' + chips('kc', [''].concat(KEYS), b.keyChange || '', v => v || 'No change') +
      '<div class="panel-h">Left barline</div>' + chips('lb', ['', '|', '||', '|:'], b.leftBar == null ? '|' : b.leftBar, v => ({ '': 'None', '|': '|', '||': '||', '|:': '|:' }[v])) +
      '<div class="panel-h">Right barline</div>' + chips('rb', ['', '|', '||', ':|'], b.rightBar || '', v => ({ '': 'None', '|': '|', '||': '||', ':|': ':|' }[v])) +
      (b.rightBar === ':|' ? '<div class="panel-h">Plays</div>' + chips('rc', ['', 'x2', 'x3', 'x4', 'x8'], b.repeatCount, v => v || 'None') : '') +
      '<div class="panel-h">Chords in this bar</div>' + chips('slots', ['1', '2', '3', '4', '5', '6', '7', '8'], String(slotsOf(b).length), v => v) +
      '<button class="btn" data-bp="done" style="margin-top:6px">Done</button>';
    openSheet('#sheetProps');
  }
  function barPropAct(d) {
    const v = d.v == null ? '' : d.v; const bid = S.sel; if (!bid) return;
    if (d.bp === 'done') { closeSheets(); return; }
    if (d.bp === 'ts') { applyTs(bid, v); barProps(); return; }
    mutate(s => { const p = locate(s, bid); if (!p) return false; const b = s.sections[p.si].lines[p.li][p.bi];
      if (d.bp === 'tt') { const t = toggleTop(b.topText, v); if (t) b.topText = t; else delete b.topText; }
      else if (d.bp === 'kc') { if (v) b.keyChange = v; else delete b.keyChange; }
      else if (d.bp === 'tempo-clear') { delete b.tempo; }
      else if (d.bp === 'lb') b.leftBar = v;
      else if (d.bp === 'rb') { b.rightBar = v; if (v !== ':|') delete b.repeatCount; }
      else if (d.bp === 'rc') { if (v) b.repeatCount = v; else delete b.repeatCount; }
      else if (d.bp === 'slots') { const k = +v; const old = b.slots || ['']; b.slots = Array.from({ length: k }, (_, i) => old[i] || ''); } });
    barProps();
  }


  /* ---------------------------------------------------------- gestures: swipe left on a row to reveal its action; in a setlist, press and hold a song, then drag to reorder */
  let gd = null, sw = null, swOpen = null, swGhost = 0; const SWW = 92;
  const swSet = (row, px, anim) => { const fg = row.querySelector(':scope > .swfg'); if (!fg) return; fg.style.transition = anim ? 'transform .2s ease' : 'none'; fg.style.transform = px ? 'translateX(' + px + 'px)' : ''; };
  const swClose = () => { if (swOpen) { swSet(swOpen, 0, true); swOpen.classList.remove('open', 'openr'); swOpen = null; } };
  function slOver() { if (!gd) return; const el = document.elementFromPoint(gd.x, gd.y); const row = el && el.closest && el.closest('[data-slidx]'); if (!row) return; const o = +row.dataset.slidx; if (o === gd.over) return; gd.over = o; $$('[data-slidx]').forEach(r => { r.classList.toggle('dropat', +r.dataset.slidx === o && o !== gd.from); }); }
  function gdStart(st) {
    const row = st.row; gd = { item: row.dataset.item, from: +row.dataset.slidx, over: +row.dataset.slidx, id: st.id, y: st.y, x: st.x, raf: 0, scroller: row.closest('.view') || row.closest('[id^=v-]') };
    row.classList.add('dragging'); try { navigator.vibrate && navigator.vibrate(14); } catch (e) {}
    const tick = () => { if (!gd) return; const sc = gd.scroller; if (sc) { const r = sc.getBoundingClientRect(); const z = 80; let d = 0; if (gd.y < r.top + z) d = -Math.min(16, (r.top + z - gd.y) / z * 16 + 1.5); else if (gd.y > r.bottom - z) d = Math.min(16, (gd.y - (r.bottom - z)) / z * 16 + 1.5); if (d) sc.scrollTop += d; } slOver(); gd.raf = requestAnimationFrame(tick); }; gd.raf = requestAnimationFrame(tick);
  }
  document.addEventListener('pointerdown', e => {
    const fg = e.target.closest && e.target.closest('.swfg'); const row = fg && fg.closest('.swp');
    if (swOpen && (!row || row !== swOpen) && !(e.target.closest && e.target.closest('.swbg'))) swClose();
    if (!row || (e.pointerType === 'mouse' && e.button !== 0)) return; if (e.target.closest('select,input,textarea,.swbg')) return;
    sw = { row, id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, mode: null, base: row.classList.contains('open') ? -SWW : row.classList.contains('openr') ? SWW : 0, timer: 0 };
    if (row.dataset.slidx != null && S.user) sw.timer = setTimeout(() => { if (sw && !sw.mode) { sw.mode = 'drag'; try { row.setPointerCapture(sw.id); } catch (x) {} gdStart(sw); } }, 380);
  });
  document.addEventListener('pointermove', e => {
    if (gd && e.pointerId === gd.id) { gd.x = e.clientX; gd.y = e.clientY; e.preventDefault(); if (sw) { sw.x = e.clientX; sw.y = e.clientY; } return; }
    if (!sw || e.pointerId !== sw.id) return; const dx = e.clientX - sw.x0, dy = e.clientY - sw.y0; sw.x = e.clientX; sw.y = e.clientY;
    if (!sw.mode) {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.4) { sw.mode = 'swipe'; clearTimeout(sw.timer); try { sw.row.setPointerCapture(sw.id); } catch (x) {} if (swOpen && swOpen !== sw.row) swClose(); }
      else if (Math.abs(dy) > 8 || Math.abs(dx) > 8) { clearTimeout(sw.timer); sw = null; return; }
    }
    if (sw.mode === 'swipe') { e.preventDefault(); const w = sw.row.getBoundingClientRect().width; const tx = Math.max(sw.row.querySelector(':scope > .swbg') ? -w : 0, Math.min(sw.row.querySelector(':scope > .swbgl') ? w : 0, sw.base + dx)); sw.tx = tx; swSet(sw.row, tx, false); }
  }, { passive: false });
  document.addEventListener('touchmove', e => { if (gd || (sw && sw.mode === 'swipe')) e.preventDefault(); }, { passive: false });
  const swEnd = async e => {
    if (e.type === 'pointerup' || e.type === 'pointercancel') { if (sw && e.pointerId === sw.id) clearTimeout(sw.timer); }
    if (gd && e.pointerId === gd.id) { const d = gd; gd = null; sw = null; swGhost = Date.now() + 450; cancelAnimationFrame(d.raf); $$('[data-slidx]').forEach(r => r.classList.remove('dragging', 'dropat'));
      if (e.type === 'pointercancel' || d.over === d.from || !L.open) return;
      try { await slEdit(L.open, items => { const i = items.findIndex(x => x.id === d.item); if (i < 0 || d.over < 0 || d.over >= items.length) return items; const t = items.splice(i, 1)[0]; items.splice(d.over, 0, t); return items; }); } catch (x) { toast(C.friendlyError(x)); } return; }
    if (!sw || e.pointerId !== sw.id) return; const s = sw; sw = null;
    if (s.mode === 'swipe') {
      swGhost = Date.now() + 450; const w = s.row.getBoundingClientRect().width, tx = s.tx == null ? s.base : s.tx; const bg = s.row.querySelector(':scope > .swbg > button');
      if (e.type !== 'pointercancel' && s.row.dataset.swfull && tx < -w * 0.62 && bg) { swSet(s.row, -w, true); setTimeout(() => bg.click(), 120); return; }
      const bgl = s.row.querySelector(':scope > .swbgl > button');
      if (e.type !== 'pointercancel' && s.row.dataset.swfull && tx > w * 0.62 && bgl) { swSet(s.row, w, true); setTimeout(() => bgl.click(), 120); return; }
      if (tx < -SWW * 0.5 && e.type !== 'pointercancel') { swSet(s.row, -SWW, true); s.row.classList.remove('openr'); s.row.classList.add('open'); swOpen = s.row; } else if (tx > SWW * 0.5 && e.type !== 'pointercancel' && bgl) { swSet(s.row, SWW, true); s.row.classList.remove('open'); s.row.classList.add('openr'); swOpen = s.row; } else { swSet(s.row, 0, true); s.row.classList.remove('open', 'openr'); if (swOpen === s.row) swOpen = null; }
    }
  };
  document.addEventListener('pointerup', swEnd); document.addEventListener('pointercancel', swEnd);
  document.addEventListener('click', e => { if (Date.now() < swGhost && e.target.closest && e.target.closest('.swp') && !e.target.closest('.swbg')) { e.stopPropagation(); e.preventDefault(); return; } const r = e.target.closest && e.target.closest('.swp.open,.swp.openr'); if (r && e.target.closest('.swfg')) { e.stopPropagation(); e.preventDefault(); swClose(); } }, true);
  document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('.swp[data-slidx]')) e.preventDefault(); });

  /* ---------------------------------------------------------- practice tools: metronome with count-in, tap tempo, auto-scroll (from Classic) */
  const PR = { bpm: 120, beats: 4, songBpm: 0, metOn: false, scrolling: false, countIn: true, speed: (() => { try { return Math.min(200, Math.max(5, Number(localStorage.getItem('ccs_scroll_speed')) || 40)); } catch (e) { return 40; } })(), ctx: null, timer: null, next: 0, beat: 0, raf: 0, pos: 0, last: 0, taps: [], delay: null };
  const prSong = () => (G.on && G.song) ? G.song : (S.cur && S.cur.song);
  function prSync() { const s = prSong() || {}; const t = Math.min(300, Math.max(30, parseInt(s.tempo, 10) || 120)); if (PR.songBpm !== t) { PR.songBpm = t; PR.bpm = t; } PR.beats = Math.min(12, Math.max(1, parseInt(String(s.timeSignature || '4/4').split('/')[0], 10) || 4)); }
  function prPaint() {
    $$('.prbpm').forEach(el => { el.textContent = PR.bpm; }); $$('[data-pr=met]').forEach(b => { b.classList.toggle('on', PR.metOn); const l = b.querySelector('span'); if (l) l.textContent = PR.metOn ? 'Stop click' : 'Metronome'; });
    $$('[data-pr=scroll]').forEach(b => { b.classList.toggle('on', PR.scrolling); const l = b.querySelector('span'); if (l) l.textContent = PR.scrolling ? 'Stop scroll' : 'Auto-scroll'; });
    const gm = $('#gmet'); if (gm) gm.classList.toggle('on', PR.metOn);
  }
  function prFlash(n) { $$('.pdots').forEach(w => [...w.children].forEach((d, i) => d.classList.toggle('on', n === i + 1 && PR.metOn))); const gm = $('#gmet'); if (gm) { gm.classList.toggle('beat', PR.metOn && n === 1); } }
  function prSetBpm(v) { const n = Math.min(300, Math.max(30, Math.round(v))); PR.bpm = n; if (!G.on && F.canEdit && F.canEdit()) { const t = String(n); mutate(s => { s.tempo = t; }, { noHist: !!PR.tNoHist }); PR.tNoHist = true; setTimeout(() => { PR.tNoHist = false; }, 1500); PR.songBpm = n; } prPaint(); }
  function prStartMet() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    try { if (!PR.ctx) PR.ctx = new AC(); if (PR.ctx.state === 'suspended') PR.ctx.resume(); } catch (e) { return false; }
    PR.beat = 0; PR.next = PR.ctx.currentTime + 0.08; clearInterval(PR.timer);
    PR.timer = setInterval(() => { const c = PR.ctx; while (PR.next < c.currentTime + 0.12) {
      const accent = PR.beat % PR.beats === 0; const o = c.createOscillator(), g = c.createGain(); o.frequency.value = accent ? 1500 : 1000;
      g.gain.setValueAtTime(0.0001, PR.next); g.gain.exponentialRampToValueAtTime(0.6, PR.next + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, PR.next + 0.06);
      o.connect(g); g.connect(c.destination); o.start(PR.next); o.stop(PR.next + 0.07);
      const b = (PR.beat % PR.beats) + 1; setTimeout(() => prFlash(b), Math.max(0, (PR.next - c.currentTime) * 1000)); setTimeout(() => prFlash(0), Math.max(0, (PR.next - c.currentTime) * 1000) + 90);
      PR.next += 60 / PR.bpm; PR.beat++; } }, 25);
    PR.metOn = true; prPaint(); return true;
  }
  function prStopMet() { clearInterval(PR.timer); PR.timer = null; PR.metOn = false; prFlash(0); prPaint(); }
  const prEl = () => $('#v-chart');
  function prStopScroll() { cancelAnimationFrame(PR.raf); PR.raf = 0; clearTimeout(PR.delay); PR.delay = null; PR.scrolling = false; const el = prEl(); if (el) el.style.scrollBehavior = ''; prPaint(); }
  function prBeginScroll() {
    const el = prEl(); if (!el) return; cancelAnimationFrame(PR.raf); PR.pos = el.scrollTop; PR.last = 0; el.style.scrollBehavior = 'auto'; PR.scrolling = true; prPaint();
    const step = t => { const e = prEl(); if (!e || !PR.scrolling) return; if (!PR.last) PR.last = t; const dt = Math.min(0.1, (t - PR.last) / 1000); PR.last = t; if (Math.abs(e.scrollTop - PR.pos) > 3) PR.pos = e.scrollTop; const max = e.scrollHeight - e.clientHeight; PR.pos = Math.min(max, PR.pos + PR.speed * dt); e.scrollTop = PR.pos; if (PR.pos >= max - 1) { prStopScroll(); return; } PR.raf = requestAnimationFrame(step); };
    PR.raf = requestAnimationFrame(step);
  }
  function prToggleScroll() {
    if (PR.scrolling || PR.delay) { prStopScroll(); return; }
    if (S.view !== 'chart') { toast('Open the chart to auto-scroll it.'); return; }
    if (PR.countIn) { if (!PR.metOn && !prStartMet()) { prBeginScroll(); return; } PR.scrolling = true; prPaint(); PR.delay = setTimeout(() => { PR.delay = null; prBeginScroll(); }, PR.beats * 60000 / PR.bpm); } else prBeginScroll();
  }
  function prTap() { const now = performance.now(); PR.taps = PR.taps.filter(t => now - t < 2000); PR.taps.push(now); if (PR.taps.length >= 2) { let s = 0; for (let i = 1; i < PR.taps.length; i++) s += PR.taps[i] - PR.taps[i - 1]; prSetBpm(60000 / (s / (PR.taps.length - 1))); } }
  const prDots = () => '<div class="pdots" aria-hidden="true">' + Array.from({ length: PR.beats }, (_, i) => '<i class="' + (i === 0 ? 'acc' : '') + '"></i>').join('') + '</div>';
  function prBlock(inGig) {
    return '<div class="prrow"><button class="mini-btn" data-pr="slower" aria-label="Slower">−</button><div class="prmid"><b class="prbpm">' + PR.bpm + '</b><small>BPM · ' + PR.beats + ' beats</small></div><button class="mini-btn" data-pr="faster" aria-label="Faster">+</button><button class="mini-btn" data-pr="tap">Tap</button></div>' + prDots() +
      '<div class="prrow2"><button class="btn' + (PR.metOn ? ' on' : '') + '" data-pr="met"><i class="fas fa-stopwatch"></i> <span>' + (PR.metOn ? 'Stop click' : 'Metronome') + '</span></button>' + (inGig ? '' : '<button class="btn' + (PR.scrolling ? ' on' : '') + '" data-pr="scroll"><i class="fas fa-angles-down"></i> <span>' + (PR.scrolling ? 'Stop scroll' : 'Auto-scroll') + '</span></button>') + '</div>';
  }
  function practiceSheet() {
    prSync(); const el = mkSheet('sheetPractice', 'tall');
    el.innerHTML = '<div class="grab"></div><h2>Practice tools</h2>' + prBlock(false) +
      '<button class="btn alt" data-aud="1" style="margin:2px 0 6px"><i class="fas fa-file-audio"></i> Practice audio (backing track)</button><div class="panel-h">Auto-scroll</div><label class="prchk"><input type="checkbox" data-pr="countin"' + (PR.countIn ? ' checked' : '') + '> Count in one bar before scrolling</label><label class="prspd">Speed <b id="prspd">' + PR.speed + '</b> px/s<input type="range" min="5" max="200" step="5" value="' + PR.speed + '" data-pr="speed"></label>' +
      '<div class="legend" style="padding:6px 2px">Scrolling stops when you touch the chart. Changing the tempo here changes the song tempo, so the band sees it too.</div><button class="btn" data-pr="done" style="margin-top:6px">Done</button>';
    openSheet('#sheetPractice'); prPaint();
  }
  function gigPop() {
    const c = $('.gctl'); if (!c) return; let p = $('#gpop'); if (p) { p.remove(); return; } prSync();
    p = document.createElement('div'); p.id = 'gpop'; p.className = 'gpop'; p.innerHTML = prBlock(true); c.appendChild(p);
  }
  function prAct(d, t) {
    const k = d.pr;
    if (k === 'open') { closeSheets(); setTimeout(practiceSheet, 120); return; }
    if (k === 'done') { closeSheets(); return; }
    if (k === 'gigpop') { gigPop(); return; }
    if (k === 'slower') prSetBpm(PR.bpm - 1); else if (k === 'faster') prSetBpm(PR.bpm + 1); else if (k === 'tap') prTap();
    else if (k === 'met') { if (PR.metOn) prStopMet(); else if (!prStartMet()) toast('Sound is not available in this browser.'); }
    else if (k === 'scroll') prToggleScroll();
    else if (k === 'countin') PR.countIn = !!(t && t.checked);
    else if (k === 'speed') { PR.speed = +t.value; const sp = $('#prspd'); if (sp) sp.textContent = PR.speed; try { localStorage.setItem('ccs_scroll_speed', String(PR.speed)); } catch (x) {} }
    if (G.on) { const p = $('#gpop'); if (p) { const dots = p.querySelector('.pdots'); } }
  }
  document.addEventListener('input', e => { const t = e.target; if (t.dataset && t.dataset.pr === 'speed') prAct({ pr: 'speed' }, t); });
  document.addEventListener('change', e => { const t = e.target; if (t.dataset && t.dataset.pr === 'countin') prAct({ pr: 'countin' }, t); });
  // touching the chart stops auto-scroll; leaving the chart or the gig stops the click
  document.addEventListener('pointerdown', e => { if (PR.raf && e.target.closest && e.target.closest('#v-chart')) prStopScroll(); }, true);
  document.addEventListener('wheel', () => { if (PR.raf) prStopScroll(); }, { passive: true });


  /* ---------------------------------------------------------- notes: shared comments + private notes, and version history (from Classic) */
  const N = { id: null, mode: '', uid: '', unC: null, unP: null, comments: [], priv: { notes: {}, general: '' }, tab: 'shared', showRes: false, timer: null };
  const nCloud = () => !!(S.cur && S.cur.mode === 'cloud' && S.cur.id && S.user);
  const nKey = () => (nCloud() ? 'c:' + S.cur.id : 'l:draft');
  function nLoadLocal() { try { const o = JSON.parse(localStorage.getItem('ccs_pn_' + nKey()) || 'null'); if (o && o.notes) return o; } catch (e) {} return { notes: {}, general: '' }; }
  function nSync() {
    const key = (S.cur ? S.cur.mode + ':' + (S.cur.id || '') : '') + '|' + (S.user ? S.user.uid : '');
    if (N.key === key) return; N.key = key;
    try { N.unC && N.unC(); N.unP && N.unP(); } catch (e) {} N.unC = N.unP = null; N.comments = []; N.priv = nLoadLocal();
    if (nCloud()) { const f = fb(), id = S.cur.id;
      try { N.unC = f.onSnapshot(f.collection(f.db, SONGS, id, 'comments'), snap => { const l = []; snap.forEach(d => l.push(Object.assign({ id: d.id }, d.data()))); l.sort((a, b) => (a.ts || 0) - (b.ts || 0)); N.comments = l; nPaintBadges(); nPaintList(); }, () => {}); } catch (e) {}
      try { N.unP = f.onSnapshot(f.doc(f.db, SONGS, id, 'private', S.user.uid), snap => { if (!snap.exists() || (snap.metadata && snap.metadata.hasPendingWrites)) return; try { const o = JSON.parse(snap.data().json); if (o && o.notes) { N.priv = o; nPaintBadges(); } } catch (e) {} }, () => {}); } catch (e) {}
    }
    setTimeout(nPaintBadges, 0);
  }
  F.onRender = nSync;
  F.badges = bid => { const c = N.comments.filter(x => x.bid === bid && !x.resolved).length, p = !!(N.priv.notes && N.priv.notes[bid]); return (c || p) ? '<span class="nbadge">' + (c ? '<i class="c">' + c + '</i>' : '') + (p ? '<i class="p">●</i>' : '') + '</span>' : ''; };
  function nPaintBadges() { $$('.bar[data-bid]').forEach(b => { const old = b.querySelector('.nbadge'); const h = F.badges(b.dataset.bid); if (old) old.remove(); if (h) b.insertAdjacentHTML('afterbegin', h); }); }
  function nBars() { const o = {}; let n = 0; const s = S.cur && S.cur.song; if (!s) return o; s.sections.forEach(sec => sec.lines.forEach(l => l.forEach(b => { n++; o[b.bid] = { sec: sec.name, n }; }))); return o; }
  function nPersist() {
    try { localStorage.setItem('ccs_pn_' + nKey(), JSON.stringify(N.priv)); } catch (e) {}
    if (nCloud()) { const f = fb(), id = S.cur.id, uid = S.user.uid; clearTimeout(N.timer); N.timer = setTimeout(() => { f.setDoc(f.doc(f.db, SONGS, id, 'private', uid), { json: JSON.stringify(N.priv), ts: Date.now() }).catch(() => {}); }, 600); }
    nPaintBadges();
  }
  function notesSheet() {
    if (!S.cur || !S.cur.song) { toast('Open a song first.'); return; } nSync();
    const el = mkSheet('sheetNotes', 'tall'); const cloud = nCloud(); if (!cloud) N.tab = 'private'; const bars = nBars(); const lab = S.sel && bars[S.sel] ? bars[S.sel].sec + ' · bar ' + bars[S.sel].n : '';
    const mine = Object.entries(N.priv.notes || {}).filter(([b]) => bars[b]).sort((a, b) => bars[a[0]].n - bars[b[0]].n);
    let h = '<div class="grab"></div><h2>Notes</h2><div class="seg"><button data-nt="tab" data-v="shared"' + (N.tab === 'shared' ? ' class="on"' : '') + (cloud ? '' : ' disabled') + '>Comments</button><button data-nt="tab" data-v="private"' + (N.tab === 'private' ? ' class="on"' : '') + '>Only me</button></div>' +
      '<div class="legend" style="padding:4px 2px 8px">' + (N.tab === 'shared' ? 'Everyone with access can read these.' : 'Only you can see these. They are never shared.') + (lab ? ' <b>Selected: ' + esc(lab) + '</b>' : ' Select a bar to attach a note to it.') + '</div>';
    if (N.tab === 'shared') {
      if (!cloud) h += '<div class="legend">Save this song to your cloud library to comment together.</div>';
      else h += '<div id="nList"></div><label class="prchk"><input type="checkbox" data-ntf="res"' + (N.showRes ? ' checked' : '') + '> Show resolved</label><textarea id="nTxt" class="fld" rows="2" placeholder="' + esc(lab ? 'Comment on ' + lab + '…' : 'Comment on the song…') + '" style="margin-top:6px"></textarea><button class="btn" data-nt="post" style="margin-top:6px">Post comment</button>';
    } else {
      h += (S.sel && bars[S.sel] ? '<div class="panel-h">My note on ' + esc(lab) + '</div><textarea class="fld" rows="3" data-ntf="bar" placeholder="e.g. watch the drummer here, play softly, capo 2…">' + esc((N.priv.notes || {})[S.sel] || '') + '</textarea>' : '<div class="legend">Select a bar in the chart to write a private note on it.</div>') +
        '<div class="panel-h">My notes for the whole song</div><textarea class="fld" rows="4" data-ntf="gen" placeholder="Cues, reminders, tuning…">' + esc(N.priv.general || '') + '</textarea>' +
        (mine.length ? '<div class="panel-h">All my bar notes</div>' + mine.map(([b, t]) => '<button class="rowline" data-nt="jump" data-bid="' + esc(b) + '" style="text-align:left;width:100%"><span class="grow"><b>' + esc(bars[b].sec) + ' · bar ' + bars[b].n + '</b><small>' + esc(String(t).slice(0, 80)) + '</small></span></button>').join('') : '');
    }
    el.innerHTML = h + '<button class="btn alt" data-nt="done" style="margin-top:8px">Done</button>'; openSheet('#sheetNotes'); nPaintList();
  }
  function nPaintList() {
    const box = $('#nList'); if (!box || !$('#sheetNotes.on')) return; const bars = nBars(); const me = S.user && S.user.uid; const owner = S.cur && S.cur.role === 'owner';
    const l = N.comments.filter(c => N.showRes || !c.resolved);
    box.innerHTML = l.length ? l.map(c => '<div class="swp" data-swfull="1">' + (F.swCmt ? F.swCmt(c) : '<div class="swbg"><button class="ok" data-nt="resolve" data-cid="' + esc(c.id) + '" data-v="' + (c.resolved ? '0' : '1') + '"><i class="fas fa-' + (c.resolved ? 'rotate-left' : 'check') + '"></i> ' + (c.resolved ? 'Reopen' : 'Resolve') + '</button></div>') + '<div class="swfg"><div class="cmt' + (c.resolved ? ' done' : '') + '"><div class="cmh"><span class="art" style="width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:' + C.colorFor(c.uid) + ';color:#fff;font-size:10px;font-weight:800">' + esc(C.initials(c.name)) + '</span><b>' + esc(c.name) + '</b><small>' + esc(F.ago(c.ts)) + '</small></div>' +
      (c.bid && bars[c.bid] ? '<button class="cmj" data-nt="jump" data-bid="' + esc(c.bid) + '">' + esc(bars[c.bid].sec) + ' · bar ' + bars[c.bid].n + '</button>' : '') + '<div class="cmt-t">' + esc(c.text) + '</div><div class="cma"><button data-nt="resolve" data-cid="' + esc(c.id) + '" data-v="' + (c.resolved ? '0' : '1') + '">' + (c.resolved ? 'Reopen' : 'Resolve') + '</button>' + (c.uid === me || owner ? '<button class="d" data-nt="delc" data-cid="' + esc(c.id) + '">Delete</button>' : '') + '</div></div></div></div>').join('') : '<div class="legend" style="text-align:center;padding:14px 0">No comments yet.</div>';
  }
  async function ntAct(d, t) {
    const f = fb(); const k = d.nt;
    try {
      if (k === 'open') { closeSheets(); setTimeout(notesSheet, 120); return; }
      if (k === 'done') { closeSheets(); return; }
      if (k === 'tab') { N.tab = d.v; notesSheet(); return; }
      if (k === 'jump') { closeSheets(); F.selBar && F.setSel && F.setSel(d.bid, 0, true); F.render(); setTimeout(() => { const e = document.querySelector('.bar[data-bid="' + CSS.escape(d.bid) + '"]'); if (e && e.scrollIntoView) e.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 80); return; }
      if (k === 'post') { const ta = $('#nTxt'); const tx = ((ta && ta.value) || '').trim(); if (!tx) return; await f.setDoc(f.doc(f.db, SONGS, S.cur.id, 'comments', C.ccsRid()), { bid: S.sel || '', text: tx.slice(0, 2000), uid: S.user.uid, name: uname(), ts: Date.now(), resolved: false }); ta.value = ''; return; }
      if (k === 'resolve') { await f.updateDoc(f.doc(f.db, SONGS, S.cur.id, 'comments', d.cid), { resolved: d.v === '1' }); return; }
      if (k === 'delc') { await f.deleteDoc(f.doc(f.db, SONGS, S.cur.id, 'comments', d.cid)); return; }
      if (k === 'history') { closeSheets(); setTimeout(historySheet, 120); return; }
      if (k === 'restore') { await restoreVersion(d.vid); return; }
    } catch (e) { err(e); }
  }
  document.addEventListener('input', e => {
    const t = e.target; if (!t.dataset || !t.dataset.ntf) return;
    if (t.dataset.ntf === 'bar' && S.sel) { const n = Object.assign({}, N.priv.notes || {}); if (t.value.trim()) n[S.sel] = t.value; else delete n[S.sel]; N.priv = Object.assign({}, N.priv, { notes: n }); nPersist(); }
    else if (t.dataset.ntf === 'gen') { N.priv = Object.assign({}, N.priv, { general: t.value }); nPersist(); }
  });
  document.addEventListener('change', e => { const t = e.target; if (t.dataset && t.dataset.ntf === 'res') { N.showRes = t.checked; nPaintList(); } });
  async function historySheet() {
    if (!nCloud()) { toast('History is kept for songs in your cloud library.'); return; }
    const f = fb(); const el = mkSheet('sheetHist', 'tall'); el.innerHTML = '<div class="grab"></div><h2>Version history</h2><div class="legend">Loading…</div>'; openSheet('#sheetHist');
    try {
      const snap = await f.getDocs(f.collection(f.db, SONGS, S.cur.id, 'versions')); const l = []; snap.forEach(d => l.push(Object.assign({ id: d.id }, d.data()))); l.sort((a, b) => b.ts - a.ts); N.versions = l.slice(0, 30);
      const can = F.canEdit();
      el.innerHTML = '<div class="grab"></div><h2>Version history</h2><div class="legend" style="padding:0 2px 8px">Restore points are saved automatically about every 10 minutes while the song is edited. Restoring is a normal change, so Undo brings the newer version back. Nothing is deleted.</div>' +
        (N.versions.length ? N.versions.map(v => '<div class="rowline"><span class="grow"><b>' + esc(new Date(v.ts).toLocaleString()) + '</b><small>by ' + esc(v.byName || '') + (v.title ? ' · ' + esc(v.title) : '') + '</small></span>' + (can ? '<button class="mini-btn" data-nt="restore" data-vid="' + esc(v.id) + '">Restore</button>' : '') + '</div>').join('') : '<div class="legend" style="text-align:center;padding:14px 0">No restore points yet.</div>') + '<button class="btn alt" data-nt="done" style="margin-top:8px">Done</button>';
    } catch (e) { el.innerHTML = '<div class="grab"></div><h2>Version history</h2><div class="err">' + esc(C.friendlyError(e)) + '</div>'; }
  }
  async function restoreVersion(vid) {
    const v = (N.versions || []).find(x => x.id === vid); if (!v) return;
    try { const r = C.sanitizeSong(JSON.parse(v.content), C.getFreshSong); if (!r) throw new Error('bad'); const keepId = S.cur.song && S.cur.song.id; mutate(s => { Object.keys(s).forEach(k => delete s[k]); Object.assign(s, r); if (keepId != null) s.id = keepId; }); closeSheets(); toast('Restored. Undo brings back the newer version.'); }
    catch (e) { toast('That restore point is damaged.'); }
  }
  Object.assign(F, { notesSheet, historySheet });

  /* ---------------------------------------------------------- view options (display only) */
  function viewSheet() {
    const M = window.CCSM, v = S.vw; const el = mkSheet('sheetView', 'tall');
    const chips = (k, vals, cur) => '<div class="chiprow">' + vals.map(a => '<button data-vw="' + k + '" data-v="' + esc(a[0]) + '"' + (cur === a[0] ? ' class="on"' : '') + '>' + esc(a[1]) + '</button>').join('') + '</div>';
    el.innerHTML = '<div class="grab"></div><h2>View</h2><div class="legend" style="padding:0 2px 6px">Changes how chords are shown on this device. Your song is never changed.</div>' +
      '<div class="panel-h">Chart style</div><div class="chiprow">' + window.CCSSET.STYLES.map(s => '<button data-st="style:' + s[0] + '"' + (window.CCSSET.get().style === s[0] ? ' class="on"' : '') + '>' + s[1] + '</button>').join('') + '</div>' +
      '<div class="panel-h">Chord notation</div>' + chips('mode', M.CCS_NOTATIONS.map(n => [n[0], n[2] + ' (' + n[1] + ')']), v.mode) +
      '<div class="panel-h">Instrument</div>' + chips('instr', Object.keys(M.CCS_INSTR).map(k => [k, M.CCS_INSTR[k].short]), v.instr) + '<div class="legend" style="padding:2px 2px 0">' + esc(v.mode !== 'standard' ? 'Instrument view works with letter notation.' : M.CCS_INSTR[v.instr].label) + '</div>' +
      '<div class="panel-h">Capo' + (+(S.cur && S.cur.song && S.cur.song.capo) ? ' ' + S.cur.song.capo : '') + '</div>' + F.capoChips(S.cur && S.cur.song) +
      '<div class="panel-h">Transpose (this song, this device only)</div><div class="rowline" style="border:0;gap:8px"><button class="mini-btn" data-vw="tr" data-v="-1" style="flex:1">− semitone</button><b style="min-width:84px;text-align:center">' + (F.viewTr() > 0 ? '+' : '') + F.viewTr() + (S.cur && S.cur.song && S.cur.song.key ? ' → ' + esc(M.ccsTransposeKey(S.cur.song.key, F.viewTr())) : '') + '</b><button class="mini-btn" data-vw="tr" data-v="1" style="flex:1">+ semitone</button></div><div class="legend" style="padding:2px 2px 0">Only changes what you see (and what you print or share from here). To change the song itself, use Song details → Transpose.</div>' +
      '<div class="panel-h">Chord style</div>' + chips('style', [['std', 'Cmaj7 Cm7'], ['jazz', 'CΔ7 C-7'], ['words', 'Cmaj7 Cmin7']], v.style) +
      '<div class="panel-h">Easy mode</div>' + chips('simplify', [['0', 'Off'], ['1', 'Simplify extensions']], v.simplify ? '1' : '0') +
      '<div class="legend" style="padding:6px 2px 0">' + (S.cur && S.cur.song && !(+S.cur.song.capo) ? 'Capo: set the number in the Capo box on the chart page.' : '') + '</div>' +
      '<button class="btn alt" data-vw="reset" style="margin-top:8px">Reset to normal</button><button class="btn" data-vw="done" style="margin-top:6px">Done</button>';
    openSheet('#sheetView');
  }
  /* capo mode: shapes = capo number and chords shown as shapes; label = only the capo number, chords stay as written */
  F.capoChips = function (s) {
    const cur = (s && s.capoMode) || '', def = window.CCSSET.get().capoMode || 'shapes', ed = F.canEdit();
    const b = (v, l) => '<button data-cm="' + v + '"' + (cur === v ? ' class="on"' : '') + (ed ? '' : ' disabled') + '>' + l + '</button>';
    return '<div class="chiprow">' + b('shapes', 'Change chords') + b('label', 'Same chords') + b('', 'App default (' + (def === 'label' ? 'same chords' : 'change chords') + ')') + '</div><div class="legend" style="padding:2px 2px 0">' +
      (((cur || def) === 'label') ? 'Chords stay exactly as written; the capo number is only a reminder (the song sounds higher by the capo).' : 'Chords are shown as capo shapes (the sounding chords moved down by the capo).') + (ed ? '' : ' Only editors can change this for the song.') + '</div>';
  };
  function viewAct(d) {
    const v = S.vw, k = d.vw;
    if (k === 'open') { closeSheets(); setTimeout(viewSheet, 120); return; }
    if (k === 'done') { closeSheets(); return; }
    if (k === 'reset') { S.vw = { mode: 'standard', style: 'std', simplify: false, instr: 'C' }; F.setViewTr(0); }
    else if (k === 'tr') F.setViewTr(F.viewTr() + Number(d.v));
    else if (k === 'simplify') v.simplify = d.v === '1'; else if (k === 'mode') v.mode = d.v; else if (k === 'style') v.style = d.v; else if (k === 'instr') v.instr = d.v;
    F.vwSave(); F.render(); viewSheet();
  }

  /* ---------------------------------------------------------- setlists */
  const L = { lists: [], err: '', open: null, doc: null, unsubs: [], loading: false };
  function slSubscribe() {
    L.unsubs.forEach(u => { try { u(); } catch (e) {} }); L.unsubs = []; L.lists = []; L.err = '';
    const f = fb(); if (!f || !S.user) { paintSet(); return; } L.loading = true;
    L.unsubs.push(f.onSnapshot(f.query(f.collection(f.db, SETLISTS), f.where('memberUids', 'array-contains', S.user.uid)), snap => { const l = []; snap.forEach(d => l.push({ id: d.id, ...d.data() })); l.sort((a, b) => tsMs(b.updatedAt) - tsMs(a.updatedAt)); L.lists = l; syncRecv(); L.loading = false; if (F.smartSchedule) F.smartSchedule(); L.err = ''; if (L.open) L.doc = l.find(x => x.id === L.open) || null; paintSet(); }, e => { L.loading = false; L.err = C.friendlyError(e); paintSet(); }));
  }
  async function slEdit(id, fn, extra) {
    const f = fb(); const ref = f.doc(f.db, SETLISTS, id);
    await f.runTransaction(f.db, async tx => { const sn = await tx.get(ref); if (!sn.exists()) throw Object.assign(new Error('nf'), { code: 'not-found' }); const d = sn.data(); const items = fn((d.items || []).slice(), d); tx.update(ref, Object.assign({}, extra || {}, { items, rev: (d.rev || 0) + 1, updatedAt: f.serverTimestamp(), updatedByName: uname() })); });
  }
  async function slCreate(title, extra, fixedId) {
    const f = fb(); const ref = fixedId ? f.doc(f.db, SETLISTS, fixedId) : f.doc(f.collection(f.db, SETLISTS)); const u = S.user;
    await f.setDoc(ref, Object.assign({}, extra || {}, { title: (title || 'New setlist').slice(0, 120), ownerUid: u.uid, ownerName: uname(), members: { [u.uid]: { role: 'owner', name: uname(), email: C.cleanEmail(u.email) } }, memberUids: [u.uid], linkRole: 'off', items: [], rev: 0, updatedAt: f.serverTimestamp() }));
    return ref.id;
  }
  const slAdd = (id, sg) => { try { markOut(id, sg.id, false); } catch (e) {} return slAdd0(id, sg); };
  const slAdd0 = (id, sg) => slEdit(id, items => items.some(i => i.songId === sg.id) ? items : items.concat([{ id: C.ccsRid(), songId: sg.id, title: String(sg.title || 'Untitled').slice(0, 120), artist: String(sg.artist || '').slice(0, 120), key: String(sg.key || '').slice(0, 10), tempo: '' }]).slice(0, 200));
  const slAddMany = (id, songs) => slEdit(id, items => { const have = new Set(items.map(i => i.songId)); const add = songs.filter(sg => !have.has(sg.id)).map(sg => ({ id: C.ccsRid(), songId: sg.id, title: String(sg.title || 'Untitled').slice(0, 120), artist: String(sg.artist || '').slice(0, 120), key: String(sg.key || '').slice(0, 10), tempo: '' })); F.__added = add.length; return items.concat(add).slice(0, 200); });
  const shownSongs = () => ((S.bulk && S.bulk.size) ? [...S.bulk] : (S.lastList || [])).map(id => S.songs.find(x => x.id === id)).filter(Boolean);
  const tagTitle = () => { const t = (S.tagSel || []); return t.length ? t.map(s => '#' + s).join(' ') : 'New setlist'; };
  function addManySheet() {
    const songs = shownSongs(); if (!songs.length) return; const el = mkSheet('sheetAddMany');
    const mine = L.lists.filter(l => { const r = (l.members && l.members[S.user.uid] || {}).role; return r === 'owner' || r === 'editor'; });
    el.innerHTML = '<div class="grab"></div><h2>Add ' + songs.length + ' song' + (songs.length === 1 ? '' : 's') + ' to…</h2><div class="slist">' + (mine.length ? mine.map(l => '<div class="rowline"><span class="grow"><b>' + esc(l.title) + '</b><small>' + (l.items || []).length + ' songs</small></span><button class="mini-btn" data-sl="addmany" data-id="' + esc(l.id) + '">Add</button></div>').join('') : '<div class="list-empty">No setlists yet.</div>') + '</div><button class="btn alt" data-sl="newmany" style="margin-top:8px">Start a new setlist with them</button><div class="legend" style="padding:6px 2px 0">Songs already in a setlist are skipped. You can reorder afterwards.</div>';
    openSheet('#sheetAddMany');
  }
  function playMany() {
    const songs = shownSongs(); if (!songs.length) return; if (songs.length > 200) songs.length = 200;
    gigOpen({ setlist: { id: null, title: tagTitle(), items: songs.map(sg => ({ id: C.ccsRid(), songId: sg.id, title: sg.title || 'Untitled', artist: sg.artist || '', key: sg.key || '' })) }, idx: 0 });
  }
  /* ---- smart setlists: a setlist that follows a tag (doc field smartTag). ON = created and kept up to date automatically; OFF = nothing automatic, only suggestions. */
  const smartOn = () => !!window.CCSSET.get().smartSets;
  const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const smartId = tag => 'sm_' + S.user.uid + '_' + tag.toLowerCase().replace(/[^a-z0-9]/g, c => '-' + c.charCodeAt(0).toString(16));
  const roleOf = l => (l.members && l.members[S.user.uid] || {}).role;
  const canEditL = l => roleOf(l) === 'owner' || roleOf(l) === 'editor';
  const songsWith = tag => S.songs.filter(x => (x.tags || []).some(y => y.toLowerCase() === tag.toLowerCase()));
  const smartList = tag => L.lists.find(l => l.smartTag && l.smartTag.toLowerCase() === tag.toLowerCase() && canEditL(l));
  const mkItem = sg => ({ id: C.ccsRid(), songId: sg.id, title: String(sg.title || 'Untitled').slice(0, 120), artist: String(sg.artist || '').slice(0, 120), key: String(sg.key || '').slice(0, 10), tempo: '', auto: true });
  /* songs the user removed by hand from a smart list stay out (this device) */
  const outOf = id => (lsGet('ccs_smart_out', {})[id] || []);
  function markOut(id, songId, on) { const m = lsGet('ccs_smart_out', {}); const a = new Set(m[id] || []); on ? a.add(songId) : a.delete(songId); m[id] = [...a]; lsSet('ccs_smart_out', m); }
  async function smartSyncOne(l, tag) {
    const have = new Set((l.items || []).map(i => i.songId)), want = songsWith(tag), wantIds = new Set(want.map(s => s.id)), out = new Set(outOf(l.id)), known = new Set(S.songs.map(s => s.id));
    const add = want.filter(s => !have.has(s.id) && !out.has(s.id)).map(mkItem);
    const drop = new Set((l.items || []).filter(i => i.auto && known.has(i.songId) && !wantIds.has(i.songId)).map(i => i.id));
    if (!add.length && !drop.size) return 0;
    await slEdit(l.id, items => items.filter(i => !drop.has(i.id)).concat(add).slice(0, 200)); return add.length + drop.size;
  }
  async function smartRun() {
    if (!smartOn() || SM.busy || !S.user || S.libLoading || L.loading || !S.songs.length || !fb()) return;
    SM.busy = true;
    try {
      const skip = lsGet('ccs_smart_skip', []);
      for (const o of F.allTags()) {
        const k = o.t.toLowerCase(); const l = smartList(o.t);
        if (l) { await smartSyncOne(l, o.t); continue; }
        if (skip.includes(k) || L.lists.some(x => x.smartTag && x.smartTag.toLowerCase() === k)) continue;
        const songs = songsWith(o.t); if (!songs.length) continue;
        const id = await slCreate('#' + o.t, { smartTag: o.t }, smartId(o.t)); await slEdit(id, items => songs.map(mkItem).slice(0, 200));
      }
    } catch (e) { /* quiet: it will try again on the next change */ }
    SM.busy = false;
  }
  const SM = { busy: false, t: null };
  F.smartSchedule = () => { clearTimeout(SM.t); if (smartOn()) SM.t = setTimeout(smartRun, 1500); };
  function smartSuggest() {
    if (!S.user || smartOn() || L.loading || S.libLoading) return [];
    const hide = lsGet('ccs_sug_hide', []);
    return F.allTags().filter(o => o.n >= 2 && !hide.includes(o.t.toLowerCase()) && !L.lists.some(l => (l.smartTag && l.smartTag.toLowerCase() === o.t.toLowerCase()) || (l.title || '').toLowerCase() === '#' + o.t.toLowerCase())).slice(0, 4);
  }
  function smartSuggestHTML() {
    const s = smartSuggest(); if (!s.length) return '';
    return '<div class="card"><h3>Suggested from your tags</h3>' + s.map(o => '<div class="rowline"><span class="grow"><b>#' + esc(o.t) + '</b><small>' + o.n + ' songs</small></span><button class="mini-btn" data-sl="sugmake" data-tag="' + esc(o.t) + '">Create setlist</button><button class="mini-btn" data-sl="sughide" data-tag="' + esc(o.t) + '" aria-label="Hide suggestion">✕</button></div>').join('') + '<div class="legend" style="padding:4px 2px 0">Smart setlists can do this automatically: turn them on in Settings.</div></div>';
  }
  function setHTML() {
    if (!S.user) return '<div class="empty-note">Sign in to make setlists and share them with your band.<br><button class="btn" data-goauth="1" style="margin-top:12px">Sign in or create account</button></div>';
    if (L.open) {
      const d = L.doc; if (!d) return '<button class="chip" data-sl="back">‹ Setlists</button><div class="empty-note">' + (L.loading ? 'Loading…' : 'This setlist is not available.') + '</div>';
      const items = d.items || []; const own = d.ownerUid === S.user.uid; const role = (d.members && d.members[S.user.uid] && d.members[S.user.uid].role) || 'viewer'; const ed = role === 'owner' || role === 'editor';
      return '<div class="setbar"><button class="chip" data-sl="back">‹ Setlists</button><span class="grow"></span>' + (ed && d.smartTag && !smartOn() ? '<button class="chip" data-sl="smartsync" data-id="' + esc(d.id) + '">Sync #' + esc(d.smartTag) + '</button>' : '') + (ed ? '<button class="chip" data-sl="rename" data-id="' + esc(d.id) + '">Rename</button>' : '') + '</div>' +
        '<h2 class="settitle">' + esc(d.title) + '</h2><div class="legend" style="padding:0 2px 8px">' + items.length + ' song' + (items.length === 1 ? '' : 's') + ' · by ' + esc(d.ownerName || '') + (d.smartTag ? ' · follows #' + esc(d.smartTag) + (smartOn() ? ' automatically' : ' (automatic updates are off)') : '') + '</div>' +
        '<div class="iconbar"><button class="ib pri" data-sl="perform" data-id="' + esc(d.id) + '" data-tip="Perform (Gig mode)" aria-label="Perform (Gig mode)"' + (items.length ? '' : ' disabled') + '><i class="fas fa-guitar"></i></button>' + (ed ? '<button class="ib" data-sl="add" data-id="' + esc(d.id) + '" data-tip="Add songs" aria-label="Add songs"><i class="fas fa-plus"></i></button>' : '') + '<button class="ib" data-sl="share" data-id="' + esc(d.id) + '" data-tip="Share this setlist" aria-label="Share this setlist"><i class="fas fa-user-group"></i></button><button class="ib" data-sl="offline" data-id="' + esc(d.id) + '" data-tip="Save offline" aria-label="Save offline"' + (items.length ? '' : ' disabled') + '><i class="fas fa-cloud-arrow-down"></i><span id="slOffTxt" class="sr">Save offline</span></button>' + (ed ? '<button class="ib" data-sl="titles" data-id="' + esc(d.id) + '" data-tip="Add from a list of titles" aria-label="Add from a list of titles"><i class="fas fa-paste"></i></button>' : '') + '<button class="ib" data-sl="expccs" data-id="' + esc(d.id) + '" data-tip="Export .ccs file" aria-label="Export .ccs file"' + (items.length ? '' : ' disabled') + '><i class="fas fa-file-export"></i></button><button class="ib" data-sl="booklet" data-id="' + esc(d.id) + '" data-tip="Booklet PDF" aria-label="Booklet PDF"' + (items.length ? '' : ' disabled') + '><i class="fas fa-book-open"></i></button></div>' +
        '<div class="legend" style="padding:0 2px 6px">' + (ed && items.length ? 'Hold a song and drag to reorder. Swipe left to remove.' : '') + '</div><div class="card slist" style="padding:4px 8px">' + (items.length ? items.map((it, i) => (it.set ? setHead(items, i) : '') + '<div class="swp slrow" data-slidx="' + i + '" data-item="' + esc(it.id) + '"' + (ed ? ' data-swfull="1"' : '') + '>' + (F.swSl ? F.swSl(it, d, ed) : (ed ? '<div class="swbg"><button class="d" data-sl="rm" data-id="' + esc(d.id) + '" data-item="' + esc(it.id) + '"><i class="fas fa-trash"></i> Remove</button></div>' : '')) + '<div class="swfg"><button class="slmain" data-sl="song" data-sid="' + esc(it.songId) + '"><b class="n">' + (i + 1) + '</b><span class="sltxt"><b>' + esc(it.title) + '</b><small>' + esc(it.artist || '') + (it.key ? ' · ' + esc(it.key) : '') + (+it.mins ? ' · ' + (+it.mins) + ' min' : '') + '</small>' + (it.note ? '<small class="slnote">' + esc(it.note) + '</small>' : '') + '</span><span class="thumb" data-th="' + esc(it.songId) + '"><i class="fas fa-music"></i></span></button>' +
          (ed ? '<button class="slopt" data-sl="opt" data-id="' + esc(d.id) + '" data-item="' + esc(it.id) + '" aria-label="Set marker, note and time" data-tip="Set marker, note and time"><i class="fas fa-ellipsis"></i></button><label class="capochip" data-tip="Capo for this song"><span class="capow">Capo</span><select data-sl="capo" data-id="' + esc(d.id) + '" data-item="' + esc(it.id) + '" aria-label="Capo">' + Array.from({ length: 12 }, (_, c) => '<option value="' + c + '"' + ((+it.capo || 0) === c ? ' selected' : '') + '>' + (c || 'none') + '</option>').join('') + '</select></label>' : (+it.capo ? '<span class="capochip">Capo ' + (+it.capo) + '</span>' : '')) + '</div></div>').join('') : '<div class="list-empty">No songs yet. Tap Add songs.</div>') + '</div>' +
        '<div class="card" style="padding:8px"><button class="btn alt" style="margin:0" data-sl="' + (own ? 'delete' : 'leave') + '" data-id="' + esc(d.id) + '">' + (own ? 'Delete this setlist' : 'Leave this setlist') + '</button></div>';
    }
    return (L.err ? '<div class="err">' + esc(L.err) + '</div>' : '') + smartSuggestHTML() +
      '<div class="card"><h3>Setlists' + (L.loading ? ' · loading' : '') + '</h3>' + (L.lists.length ? L.lists.map(l => '<div class="swp">' + (F.swSets ? F.swSets(l) : '<div class="swbg"><button class="d" data-sl="' + (l.ownerUid === S.user.uid ? 'delete' : 'leave') + '" data-id="' + esc(l.id) + '"><i class="fas fa-trash"></i> ' + (l.ownerUid === S.user.uid ? 'Delete' : 'Leave') + '</button></div>') + '<div class="swfg"><button class="item" data-sl="open" data-id="' + esc(l.id) + '"><span class="art"><i class="fas fa-list-ol"></i></span><span class="t"><b>' + esc(l.title) + '</b><small>' + (l.items || []).length + ' songs' + (l.updatedAt ? ' · ' + ago(l.updatedAt) : '') + '</small></span></button></div></div>').join('') : '<div class="list-empty">' + (L.loading ? 'Loading…' : 'No setlists yet. Make one for your next gig.') + '</div>') + '</div>';
  }

  /* set markers: item.set on the first song of a set ("Set 1", "Encore"); item.note and item.mins per song. Classic keeps these fields untouched. */
  function setHead(items, i) {
    let n = 0, m = 0; for (let k = i; k < items.length; k++) { if (k > i && items[k].set) break; n++; m += +items[k].mins || 0; }
    return '<div class="sethead"><b>' + esc(items[i].set) + '</b><small>' + n + ' song' + (n === 1 ? '' : 's') + (m ? ' · ' + (Math.round(m * 10) / 10) + ' min' : '') + '</small></div>';
  }
  function slOptSheet(id, itemId) {
    const d = L.doc && L.doc.id === id ? L.doc : null; const it = d && (d.items || []).find(i => i.id === itemId); if (!it) return;
    const el = mkSheet('sheetSlOpt', 'tall');
    const names = ['Set 1', 'Set 2', 'Set 3', 'Encore', 'Soundcheck', 'Break'];
    el.innerHTML = '<div class="grab"></div><h2>' + esc(it.title) + '</h2><div class="form"><div class="panel-h">Start a new set here</div><div class="chiprow" id="soNames">' + names.map(n => '<button data-so="name:' + n + '"' + (it.set === n ? ' class="on"' : '') + '>' + n + '</button>').join('') + '</div>' +
      '<input class="fld" id="soSet" maxlength="30" placeholder="Or type a name (e.g. Second half)" value="' + esc(it.set || '') + '" style="font-size:16px;width:100%;box-sizing:border-box"><div class="legend">Leave empty to continue the set above.</div>' +
      '<div class="panel-h">Note for this song</div><input class="fld" id="soNote" maxlength="140" placeholder="e.g. Key change at the end, drums intro" value="' + esc(it.note || '') + '" style="font-size:16px;width:100%;box-sizing:border-box">' +
      '<div class="panel-h">Length (minutes)</div><input class="fld" id="soMins" type="number" inputmode="decimal" min="0" max="60" step="0.5" placeholder="e.g. 4.5" value="' + (+it.mins || '') + '" style="font-size:16px;width:120px">' +
      '<button class="btn" data-so="save" data-id="' + esc(id) + '" data-item="' + esc(itemId) + '" style="margin-top:12px">Save</button></div>';
    openSheet('#sheetSlOpt');
  }
  async function slOptSave(id, itemId) {
    const set = String(($('#soSet') || {}).value || '').trim().slice(0, 30), note = String(($('#soNote') || {}).value || '').trim().slice(0, 140), mins = Math.max(0, Math.min(60, parseFloat(($('#soMins') || {}).value) || 0));
    closeSheets();
    await slEdit(id, items => items.map(i => { if (i.id !== itemId) return i; const o = Object.assign({}, i); if (set) o.set = set; else delete o.set; if (note) o.note = note; else delete o.note; if (mins) o.mins = mins; else delete o.mins; return o; })).catch(err);
  }
  /* setlist booklet: every song of a setlist in one PDF */
  const BK = { toc: true, notes: true, lay: true };
  function bookSheet(id) {
    const el = mkSheet('sheetBook'); const on = (k, l) => '<button data-sl="bookopt" data-k="' + k + '"' + (BK[k] ? ' class="on"' : '') + '>' + l + '</button>';
    el.innerHTML = '<div class="grab"></div><h2>Setlist booklet (PDF)</h2><div class="legend" style="padding:0 2px 8px">Every song in this setlist in one PDF, each starting on its own page, in the chart style and paper size from Settings. Chords follow your View settings (notation, instrument, capo, transpose).</div><div class="chiprow">' + on('toc', 'Contents page') + on('notes', 'Song notes &amp; minutes') + on('lay', 'Layer plan pages') + '</div><button class="btn" data-sl="bookgo" data-id="' + esc(id) + '" style="margin-top:10px"><i class="fas fa-file-pdf"></i> Make the booklet</button>';
    openSheet('#sheetBook');
  }
  async function slBooklet(id) {
    const d = L.doc && L.doc.id === id ? L.doc : L.lists.find(l => l.id === id); if (!d || !window.CCSPDF) return; toast('Building the booklet…'); const items = [], miss = [];
    for (const it of (d.items || [])) { try { const sn = await songForThumb(it.songId); if (sn) { const s = C.ccsStrip(sn); if (it.capo != null) s.capo = it.capo; items.push({ song: s, set: it.set || '', note: BK.notes ? it.note : '', mins: BK.notes ? it.mins : '', plan: BK.lay && s.layers && s.layers.length && F.__lay ? F.__lay.planText(s) : '' }); } else miss.push(it.title); } catch (e) { miss.push(it.title); } }
    if (!items.length) { toast('Nothing to export (offline or no access).'); return; }
    try {
      const pages = window.CCSPDF.booklet(items, Object.assign({}, F.pdfOpts(), { title: d.title || 'Setlist', toc: BK.toc, onSong: s => { F.__ovr = s ? { song: s } : null; } }));
      saveBlob(((d.title || 'Setlist').replace(/[^\w\-]+/g, '_').replace(/^_+|_+$/g, '') || 'Setlist') + '_booklet.pdf', window.CCSPDF.toPDF(pages), 'application/pdf'); closeSheets();
      toast('Booklet saved · ' + items.length + ' songs, ' + pages.length + ' pages' + (miss.length ? ' · ' + miss.length + ' could not be read' : ''));
    } catch (e) { console.error(e); toast('Could not make the booklet.'); }
  }
  async function slExport(id) {
    const d = L.doc && L.doc.id === id ? L.doc : L.lists.find(l => l.id === id); if (!d) return; toast('Collecting songs…'); const songs = [], miss = [];
    for (const it of (d.items || [])) { try { const sn = await songForThumb(it.songId); if (sn) songs.push(C.ccsStrip(sn)); else miss.push(it.title); } catch (e) { miss.push(it.title); } }
    if (!songs.length) { toast('Nothing to export (offline or no access).'); return; }
    const body = JSON.stringify({ ccs: 1, app: 'Chord Chart Studio', version: '12.0', kind: 'setlist', exportedAt: new Date().toISOString(), setlist: { title: d.title }, songs });
    saveBlob(((d.title || 'Setlist').replace(/[^\w\-]+/g, '_').replace(/^_+|_+$/g, '') || 'Setlist') + '.ccs', body, 'application/json'); toast('Exported ' + songs.length + ' song' + (songs.length === 1 ? '' : 's') + (miss.length ? ' · ' + miss.length + ' could not be read' : ''));
  }
  function titlesSheet(id) {
    const el = mkSheet('sheetTitles', 'tall');
    el.innerHTML = '<div class="grab"></div><h2>Add from titles</h2><div class="form"><textarea class="fld" id="tiTxt" rows="8" style="font-size:16px;width:100%;box-sizing:border-box" placeholder="One title per line, in order&#10;1. What’s Going On&#10;2. Superstition"></textarea><button class="btn" data-sl="titlesgo" data-id="' + esc(id) + '">Add matching songs</button><div class="legend" id="tiMiss"></div></div>';
    openSheet('#sheetTitles'); setTimeout(() => { const t = $('#tiTxt'); if (t) t.focus(); }, 250);
  }
  async function titlesGo(id) {
    const lines = String((($('#tiTxt') || {}).value) || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean); if (!lines.length) return;
    const d = L.doc && L.doc.id === id ? L.doc : L.lists.find(l => l.id === id); const seen = new Set(((d && d.items) || []).map(i => i.songId)); const picks = [], miss = [];
    for (const ln of lines) { const m = window.CCSIO.ccsMatchTitle(ln, S.songs); if (!m) { miss.push(ln); continue; } if (seen.has(m.id)) continue; seen.add(m.id); picks.push(m); }
    try { if (picks.length) await slEdit(id, items => { const have = new Set(items.map(i => i.songId)); const add = picks.filter(sg => !have.has(sg.id)).map(sg => ({ id: C.ccsRid(), songId: sg.id, title: String(sg.title || 'Untitled').slice(0, 120), artist: String(sg.artist || '').slice(0, 120), key: String(sg.key || '').slice(0, 10), tempo: '' })); return items.concat(add).slice(0, 200); }); } catch (e) { err(e); return; }
    if (miss.length) { const m = $('#tiMiss'); if (m) m.textContent = picks.length + ' added. No match for: ' + miss.join(' · '); const t = $('#tiTxt'); if (t) t.value = miss.join('\n'); toast(picks.length + ' added, ' + miss.length + ' not found'); } else { closeSheets(); toast(picks.length + ' song' + (picks.length === 1 ? '' : 's') + ' added'); }
  }
  const TH = {}; const THQ = new Set();
  async function songForThumb(id) {
    if (G.cache && G.cache[id]) return G.cache[id];
    const f = fb(); const sn = await f.getDoc(f.doc(f.db, SONGS, id)); if (!sn.exists()) return null;
    const song = C.sanitizeSong(JSON.parse(sn.data().content), C.getFreshSong); if (G.cache) G.cache[id] = song; return song;
  }
  function makeThumb(song) {
    const pages = window.CCSPDF.layout(song, F.pdfOpts()); const cv = window.CCSPDF.toCanvas(pages.slice(0, 1), 1);
    const c = document.createElement('canvas'); c.width = 216; c.height = 156; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 216, 156); g.drawImage(cv, 0, 0, cv.width, Math.round(cv.width * 156 / 216), 0, 0, 216, 156); return c.toDataURL('image/jpeg', 0.82);
  }
  function thumbPut(id) { $$('#v-set [data-th]').forEach(el => { if (el.dataset.th === id && TH[id]) el.innerHTML = '<img alt="" src="' + TH[id] + '">'; }); }
  async function thumbsFill() {
    if (!window.CCSPDF || !L.doc) return;
    for (const it of (L.doc.items || [])) {
      const id = it.songId; if (TH[id]) { thumbPut(id); continue; } if (THQ.has(id)) continue; THQ.add(id);
      try { const song = await songForThumb(id); if (song) { TH[id] = song.pdfRef ? (F.scoreThumb ? await F.scoreThumb(song) : null) : makeThumb(song); if (TH[id]) thumbPut(id); } } catch (e) {} finally { THQ.delete(id); }
    }
  }
  function paintSet() { const v = $('#v-set'); if (v && S.view === 'set') { v.innerHTML = setHTML(); if (L.open) thumbsFill(); } }
  function nameSheet(title, value, go, data) {
    const el = mkSheet('sheetName'); el.innerHTML = '<div class="grab"></div><h2>' + esc(title) + '</h2><div class="form"><input class="fld" id="nmVal" value="' + esc(value || '') + '" autocomplete="off"><button class="btn" data-nm="' + go + '" ' + Object.entries(data || {}).map(([k, v]) => 'data-' + k + '="' + esc(v) + '"').join(' ') + '>Save</button></div>';
    openSheet('#sheetName'); setTimeout(() => { const t = $('#nmVal'); if (t) { t.focus(); t.select(); } }, 250);
  }
  function pickSheet(setId, filter) {
    const el = mkSheet('sheetPick', 'tall'); const d = L.lists.find(x => x.id === setId) || L.doc; const have = new Set(((d && d.items) || []).map(i => i.songId)); const q = (filter || '').toLowerCase();
    const pt = (F.__pkTags || []).map(t => t.toLowerCase()), tq = q[0] === '#' ? q.slice(1) : null;
    const list = S.songs.filter(x => !have.has(x.id) && (!pt.length || pt.every(t => (x.tags || []).some(y => y.toLowerCase() === t))) && (tq !== null ? (x.tags || []).some(y => y.toLowerCase().indexOf(tq) === 0) : (!q || ((x.title || '') + ' ' + (x.artist || '') + ' ' + (x.tags || []).join(' ')).toLowerCase().includes(q))));
    F.__pkList = list.map(x => x.id); const AT = F.allTags ? F.allTags() : [];
    el.innerHTML = '<div class="grab"></div><h2>Add songs</h2><div class="search" style="margin:0 0 6px"><i class="fas fa-search"></i><input id="pkQ" placeholder="Search songs, or #tag" value="' + esc(filter || '') + '"></div>' + (AT.length ? '<div class="tagrow" style="margin:0 0 6px">' + AT.map(o => '<button class="tagchip' + (pt.includes(o.t.toLowerCase()) ? ' on' : '') + '" data-pkt="' + esc(o.t) + '">#' + esc(o.t) + '<small>' + o.n + '</small></button>').join('') + '</div>' : '') + ((pt.length || tq !== null) && list.length ? '<button class="btn" data-sl="pickall" data-id="' + esc(setId) + '" style="margin:0 0 6px">Add all ' + list.length + ' shown</button>' : '') + '<div class="slist">' + (list.length ? list.map(x => '<div class="rowline"><span class="grow"><b>' + esc(x.title || 'Untitled') + '</b><small>' + esc(x.artist || '') + (x.key ? ' · ' + esc(x.key) : '') + '</small></span><button class="mini-btn" data-sl="pick" data-id="' + esc(setId) + '" data-sid="' + esc(x.id) + '">Add</button></div>').join('') : '<div class="list-empty">' + (S.songs.length ? 'Everything is already in this setlist.' : 'Make some songs in your library first.') + '</div>') + '</div><button class="btn alt" data-ask="no" style="margin-top:8px">Done</button>';
    openSheet('#sheetPick');
  }
  function addToSetlistSheet(songId) {
    const el = mkSheet('sheetAddTo'); const sg = S.songs.find(x => x.id === songId); if (!sg) return;
    el.innerHTML = '<div class="grab"></div><h2>Add “' + esc(sg.title || 'song') + '” to…</h2><div class="slist">' + (L.lists.length ? L.lists.filter(l => { const r = (l.members && l.members[S.user.uid] || {}).role; return r === 'owner' || r === 'editor'; }).map(l => '<div class="rowline"><span class="grow"><b>' + esc(l.title) + '</b><small>' + (l.items || []).length + ' songs</small></span><button class="mini-btn" data-sl="addto" data-id="' + esc(l.id) + '" data-sid="' + esc(songId) + '">Add</button></div>').join('') : '<div class="list-empty">No setlists yet.</div>') + '</div><button class="btn alt" data-sl="newwith" data-sid="' + esc(songId) + '" style="margin-top:8px">Start a new setlist with it</button>';
    openSheet('#sheetAddTo');
  }
  /* ---- MIDI program change out (Gig): sends the song's program to a chosen MIDI device. Needs a browser with Web MIDI (Chrome, Edge; not Safari on iPhone). ---- */
  const MIDI = { access: null, outs: [] };
  F.midiSupported = () => !!navigator.requestMIDIAccess;
  F.midiFind = async () => {
    if (!F.midiSupported()) { toast('This browser cannot send MIDI. Chrome on Mac or Android can.'); return []; }
    try { MIDI.access = MIDI.access || await navigator.requestMIDIAccess(); MIDI.outs = [...MIDI.access.outputs.values()].map(o => ({ id: o.id, name: o.name || 'MIDI output' })); } catch (e) { toast('MIDI access was refused.'); MIDI.outs = []; }
    return MIDI.outs;
  };
  F.midiOuts = () => MIDI.outs;
  F.midiSend = async song => {
    const st = window.CCSSET.get(); if (!st.midiPC || !song || !song.midiPC || !F.midiSupported()) return;
    try { await F.midiFind(); const out = MIDI.access && [...MIDI.access.outputs.values()].find(o => o.id === st.midiOut) || (MIDI.access && [...MIDI.access.outputs.values()][0]); if (out) out.send([0xC0 | ((song.midiPC.ch || 1) - 1), song.midiPC.prog]); } catch (e) {}
  };
  async function slAct(d) {
    const f = fb();
    try {
      switch (d.sl) {
        case 'new': nameSheet('New setlist', '', 'sl-new'); break;
        case 'newwith': nameSheet('New setlist', '', 'sl-newwith', { sid: d.sid }); break;
        case 'open': L.open = d.id; L.doc = L.lists.find(x => x.id === d.id) || null; paintSet(); break;
        case 'back': L.open = null; L.doc = null; paintSet(); break;
        case 'rename': nameSheet('Rename setlist', L.doc && L.doc.title, 'sl-rename', { id: d.id }); break;
        case 'add': F.__pkTags = []; pickSheet(d.id); break;
        case 'pick': { const sg = S.songs.find(x => x.id === d.sid); if (sg) { await slAdd(d.id, sg); toast('Added'); setTimeout(() => pickSheet(d.id, ($('#pkQ') || {}).value), 150); } break; }
        case 'sugmake': { const songs = songsWith(d.tag); const sk = lsGet('ccs_smart_skip', []).filter(z => z !== d.tag.toLowerCase()); lsSet('ccs_smart_skip', sk); const id = await slCreate('#' + d.tag, { smartTag: d.tag }, smartId(d.tag)); await slEdit(id, items => songs.map(mkItem).slice(0, 200)); toast('Setlist created with ' + songs.length + ' songs'); break; }
        case 'sughide': { const h = lsGet('ccs_sug_hide', []); h.push(d.tag.toLowerCase()); lsSet('ccs_sug_hide', h); paintSet(); break; }
        case 'smartsync': { const l = L.lists.find(x => x.id === d.id); if (l) { const n = await smartSyncOne(l, l.smartTag); toast(n ? 'Updated from #' + l.smartTag : 'Already up to date'); } break; }
        case 'addmany': { await slAddMany(d.id, shownSongs()); closeSheets(); toast((F.__added || 0) + ' added'); break; }
        case 'pickall': { const ids = new Set(F.__pkList || []); await slAddMany(d.id, S.songs.filter(x => ids.has(x.id))); toast((F.__added || 0) + ' added'); F.__pkTags = []; setTimeout(() => pickSheet(d.id, ''), 150); break; }
        case 'newmany': nameSheet('New setlist', tagTitle(), 'sl-newmany'); break;
        case 'addto': { const sg = S.songs.find(x => x.id === d.sid); if (sg) { await slAdd(d.id, sg); closeSheets(); toast('Added to setlist'); } break; }
        case 'up': case 'down': await slEdit(d.id, items => { const i = items.findIndex(x => x.id === d.item), j = i + (d.sl === 'up' ? -1 : 1); if (i < 0 || j < 0 || j >= items.length) return items; const t = items[i]; items[i] = items[j]; items[j] = t; return items; }); break;
        case 'rm': { const rl = L.lists.find(z => z.id === d.id), ri = rl && (rl.items || []).find(z => z.id === d.item); if (rl && rl.smartTag && ri) markOut(rl.id, ri.songId, true); } await slEdit(d.id, items => items.filter(x => x.id !== d.item)); break;
        case 'song': closeSheets(); (F.openSaved || F.openCloud)(d.sid); break;
        case 'share': slShareSheet(d.id); break;
        case 'offline': await slOffline(d.id); break;
        case 'expccs': await slExport(d.id); break;
        case 'booklet': bookSheet(d.id); break;
        case 'bookopt': BK[d.k] = !BK[d.k]; bookSheet(L.open); break;
        case 'bookgo': await slBooklet(d.id); break;
        case 'titles': titlesSheet(d.id); break;
        case 'opt': slOptSheet(d.id, d.item); break;
        case 'titlesgo': await titlesGo(d.id); break;
        case 'perform': { const sl = L.lists.find(x => x.id === d.id); if (sl) gigOpen({ setlist: sl, idx: 0 }); break; }
        case 'delete': confirmSheet('Delete this setlist for everyone?', 'Delete', async () => { try { const dl = L.lists.find(z => z.id === d.id); if (dl && dl.smartTag) { const sk = lsGet('ccs_smart_skip', []); sk.push(dl.smartTag.toLowerCase()); lsSet('ccs_smart_skip', sk); } await f.deleteDoc(f.doc(f.db, SETLISTS, d.id)); L.open = null; L.doc = null; toast('Setlist deleted'); paintSet(); } catch (e) { err(e); } }); break;
        case 'leave': confirmSheet('Leave this setlist?', 'Leave', async () => { try { await f.updateDoc(f.doc(f.db, SETLISTS, d.id), { ['members.' + S.user.uid]: f.deleteField(), memberUids: f.arrayRemove(S.user.uid) }); L.open = null; L.doc = null; paintSet(); } catch (e) { err(e); } }); break;
      }
    } catch (e) { err(e); }
  }

  /* ---------------------------------------------------------- Gig mode */
  const G = { auto: (() => { try { return localStorage.getItem('ccs_gig_auto') || 'off'; } catch (e) { return 'off'; } })(), aT: null, on: false, theme: 'light', scale: 1, fit: false, page: 0, pages: [], blocks: [], song: null, sl: null, idx: 0, cache: {}, wl: null, ui: true, uiT: null, hold: null, err: '', startBlock: 0 };
  try { G.theme = localStorage.getItem('ccs_gig_theme') === 'dark' ? 'dark' : 'light'; G.scale = +localStorage.getItem('ccs_gig_scale') || 1; G.fit = localStorage.getItem('ccs_gig_fit') === '1'; } catch (e) {}
  const PEDAL = { next: ['PageDown', 'ArrowRight', 'ArrowDown', ' '], prev: ['PageUp', 'ArrowLeft', 'ArrowUp'] };
  const pedalCustom = () => { try { const o = JSON.parse(localStorage.getItem('ccs_pedal') || '{}'); return { next: Array.isArray(o.next) ? o.next : [], prev: Array.isArray(o.prev) ? o.prev : [] }; } catch (e) { return { next: [], prev: [] }; } };
  const keyIs = (dir, k) => PEDAL[dir].includes(k) || pedalCustom()[dir].includes(k);
  const keyName = k => k === ' ' ? 'Space' : k;
  async function gigLoad(idx) {
    G.idx = idx; G.err = ''; const it = G.sl ? G.sl.items[idx] : null;
    if (!it) return;
    let song = G.cache[it.songId];
    if (!song) { try { const f = fb(); const sn = await f.getDoc(f.doc(f.db, SONGS, it.songId)); if (sn.exists()) { song = C.sanitizeSong(JSON.parse(sn.data().content), C.getFreshSong); G.cache[it.songId] = song; } } catch (e) {} }
    if (!G.on || G.idx !== idx) return;
    G.sid = it.songId || ''; G.song = song || null; if (song && F.midiSend) F.midiSend(song); if (F.audioSongChanged) F.audioSongChanged(); if (!song) G.err = 'Can’t open “' + it.title + '”. You may no longer have access, or you are offline.'; G.capo = it.capo != null ? it.capo : (song ? song.capo : 0);
  }
  function gbar(b, bi, line) {
    const l = b.leftBar == null ? '|' : b.leftBar, r = b.rightBar || ''; const EDG = F.barEdges(b, line[bi + 1], bi === 0); const pb = line[bi - 1]; if (pb) { const t = F.edgeType(pb.rightBar || '', l); if (t === 'sr' || t === 'rr') EDG.cls += ' pl'; }
    const cls = ['bar', 'lb' + (l === '||' ? 'd' : l === '|:' ? 'r' : l === '' ? 'n' : 's'), 'rb' + (r === '||' ? 'd' : r === ':|' ? 'r' : r === '|' ? 's' : 'n')];
    const te = G.ts && G.ts.get(b.bid), ts = te ? (te.show ? F.tsMark(te) : '') : (b.timeSignature ? F.tsMark({ ts: b.timeSignature }) : '');
    return '<div class="' + cls.join(' ') + EDG.cls + '" data-bid="' + esc(b.bid || '') + '">' + EDG.html + ts + (b.topText ? '<span class="tt">' + esc(b.topText) + '</span>' : '') + (r === ':|' && b.repeatCount ? '<span class="rc">' + esc(b.repeatCount) + '</span>' : '') + '<div class="slots' + (F.hasPos(b) ? ' abs' : '') + '" style="--nb:' + F.beatsOf(b) + '">' + slotsOf(b).map((x, k, arr) => x ? '<span class="slot"' + (F.hasPos(b) ? ' style="--p:' + F.slotFrac(b, k, arr.length).toFixed(4) + '"' : '') + '>' + F.fmtView(x) + '</span>' : (F.hasPos(b) ? '' : '<span class="slot empty"></span>')).join('') + '</div></div>';
  }
  function gigBlocks(song) {
    const blocks = []; G.ts = F.tsMapOf(song);
    blocks.push('<div class="gh"><div class="gt">' + esc(song.title || 'Untitled') + '</div>' + (song.artist ? '<div class="ga">' + esc(song.artist) + '</div>' : '') + '<div class="gm">' + [song.key ? 'Key ' + esc(song.key) : '', song.tempo ? '♩ ' + esc(song.tempo) : '', esc(song.timeSignature || ''), Number(G.capo) ? 'Capo ' + esc(G.capo) : ''].filter(Boolean).join(' · ') + '</div></div>');
    song.sections.forEach(sec => sec.lines.forEach((line, li) => { const row = '<div class="row" style="grid-template-columns:repeat(' + Math.max(1, line.length) + ',minmax(0,1fr))">' + line.map((b, bi) => gbar(b, bi, line)).join('') + '</div>'; blocks.push((li === 0 ? '<div class="gs">' + esc(sec.name) + '</div>' : '') + row); }));
    return blocks;
  }
  function gigPaginate() {
    const stage = $('#gstage'), host = $('#gmeasure'); if (!stage || !host) return;
    if (!G.song) { G.pages = [[]]; G.blocks = []; return; }
    if (G.song.pdfRef && F.score) { const pgs = F.score.entries(G.song.pdfRef), per = F.score.dual() ? 2 : 1; G.blocks = pgs.map(p => '<div class="gscore" data-sf="' + esc(p.f) + '" data-sp="' + p.p + '"></div>'); G.pages = []; for (let i = 0; i < pgs.length; i += per) G.pages.push(per === 2 && i + 1 < pgs.length ? [i, i + 1] : [i]); G.curScale = 1; G.page = Math.max(0, Math.min(G.page, G.pages.length - 1)); return; }
    const W = stage.clientWidth, H = stage.clientHeight; const blocks = gigBlocks(G.song); G.blocks = blocks;
    const base = Math.max(22, Math.min(54, W / 13));
    const build = sc => { host.style.setProperty('--gfs', (base * sc).toFixed(1) + 'px'); host.style.width = W + 'px'; host.innerHTML = blocks.map(h => '<div class="gb">' + h + '</div>').join(''); const hs = [...host.children].map(n => n.offsetHeight + 4); const pages = []; let cur = [], used = 0; hs.forEach((h, i) => { if (cur.length && used + h > H) { pages.push(cur); cur = []; used = 0; } cur.push(i); used += h; }); if (cur.length) pages.push(cur); return pages; };
    let sc = G.scale, pages = build(sc);
    if (G.fit) { sc = 2.2; pages = build(sc); while (pages.length > 1 && sc > 0.45) { sc -= 0.05; pages = build(sc); } }
    G.curScale = sc; G.pages = pages; stage.style.setProperty('--gfs', (base * sc).toFixed(1) + 'px');
    const k = pages.findIndex(p => p.includes(G.startBlock)); G.page = k >= 0 ? k : Math.min(G.page, pages.length - 1);
  }

  /* ---- band sync: one device leads, the others follow (shared setlists only). Uses a `live` field on the setlist doc; chart position is sent as a bar id, so different screen sizes still land on the right page. ---- */
  const SY = { mode: 'off', t: 0, last: '', failed: false, who: '' };
  const syncOk = () => !!(G.on && G.sl && G.sl.id && S.user);
  function syncLabel() {
    const b = $('#gsync'); if (!b) return; b.style.display = G.sl && G.sl.id && S.user ? '' : 'none';
    b.classList.toggle('on', SY.mode !== 'off'); const t = $('#gsyncT'); if (t) t.textContent = SY.mode === 'lead' ? 'Lead' : SY.mode === 'follow' ? 'Follow' : 'Off';
    const gs = $('#gsong'); if (gs) { const base = G.sl ? 'Song ' + (G.idx + 1) + ' / ' + G.sl.items.length : ''; gs.textContent = base + (SY.mode === 'follow' ? (SY.who ? ' · Following ' + SY.who : ' · Waiting for the leader') : SY.mode === 'lead' ? ' · Leading' : ''); }
  }
  function curBid() { const pg = G.pages[G.page] || []; for (const i of pg) { const m = /data-bid="([^"]+)"/.exec(G.blocks[i] || ''); if (m) return m[1]; } return ''; }
  async function livePut(live) { const f = fb(); await f.updateDoc(f.doc(f.db, SETLISTS, G.sl.id), { live }); }
  function syncPush() {
    if (SY.mode !== 'lead' || !syncOk()) return; clearTimeout(SY.t);
    SY.t = setTimeout(async () => {
      const live = { on: true, idx: G.idx, bid: curBid(), pg: G.page, by: S.user.uid, name: uname(), at: Date.now() }; const key = live.idx + '|' + live.bid + '|' + live.pg; if (key === SY.last) return; SY.last = key;
      try { await livePut(live); } catch (e) { SY.mode = 'off'; syncLabel(); toast(e && e.code === 'permission-denied' ? 'Band sync is not allowed by the database rules yet.' : 'Band sync could not reach the server.'); }
    }, 350);
  }
  async function syncStop() { clearTimeout(SY.t); const was = SY.mode; SY.mode = 'off'; SY.last = ''; SY.who = ''; if (was === 'lead' && G.sl && G.sl.id && S.user) { try { await livePut({ on: false, by: S.user.uid, at: Date.now() }); } catch (e) {} } }
  async function syncCycle() {
    if (!syncOk()) { toast('Band sync works in a shared setlist when you are signed in.'); return; }
    if (SY.mode === 'off') { SY.mode = 'lead'; SY.last = ''; toast('You are leading. Everyone who taps Sync → Follow will follow you.'); syncPush(); }
    else if (SY.mode === 'lead') { await syncStop(); SY.mode = 'follow'; toast('Following the leader'); syncRecv(); }
    else { SY.mode = 'off'; SY.who = ''; toast('Band sync off'); }
    syncLabel();
  }
  async function syncRecv() {
    if (SY.mode !== 'follow' || !syncOk()) return; const d = (L.lists || []).find(x => x.id === G.sl.id), live = d && d.live;
    if (!live || !live.on || live.by === S.user.uid || (live.at && Date.now() - live.at > 6 * 3600 * 1000)) { SY.who = ''; syncLabel(); return; }
    SY.who = live.name || 'the leader';
    if (live.idx !== G.idx && live.idx >= 0 && live.idx < G.sl.items.length) { await gigJump(live.idx); }
    if (G.song && !(G.song.pdfRef)) { if (live.bid && F.gigFollow) F.gigFollow(live.bid); } else if (G.pages && live.pg != null && live.pg !== G.page && live.pg < G.pages.length) { G.page = live.pg; gigPaint(); }
    syncLabel();
  }
  /* the practice audio's playhead asks Gig to show the page that holds the playing bar */
  F.gigSong = () => (G.on ? G.song : null); F.gigCapo = () => G.capo; F.gigSid = () => G.sid;
  F.gigFollow = bid => { if (!G.on || !G.blocks || !G.pages || (G.song && G.song.pdfRef)) return false; const bi = G.blocks.findIndex(h => String(h).indexOf('data-bid="' + bid + '"') >= 0); if (bi < 0) return false; const k = G.pages.findIndex(p => p.includes(bi)); if (k < 0) return false; if (k !== G.page) { G.page = k; gigPaint(); } return true; };
  async function paintGigScore(stage, song) {
    const cells = [...stage.querySelectorAll('.gscore')]; const per = Math.max(1, cells.length); const tok = (G.sTok = (G.sTok || 0) + 1);
    stage.classList.add('scoreon'); const W = stage.clientWidth, H = stage.clientHeight, dpr = Math.min(3, window.devicePixelRatio || 1);
    try {
      await Promise.all(cells.map(async el => { const p = +el.dataset.sp; const d = await F.score.getDoc(el.dataset.sf || song.pdfRef.id); if (!d) throw new Error('missing'); const c = document.createElement('canvas'); el.appendChild(c); await F.score.renderPage(d, p, c, Math.floor(W / per) - 6, H - 4, await F.score.cropOf(d, p), dpr, () => tok === G.sTok); }));
    } catch (e) { if (tok === G.sTok) stage.innerHTML = '<div class="gerr">This score file isn’t on this device. Add it again from Export &amp; import.</div>'; }
  }
  // auto-turn: pages turn by themselves after a time worked out from the song's tempo and the bars on the page, or after a fixed number of seconds
  const AUTO_MODES = ['off', 'tempo', '20', '30', '45', '60'];
  function gigAutoMs() {
    if (G.auto === 'off') return 0; if (/^\d+$/.test(G.auto)) return +G.auto * 1000;
    const s = G.song; if (!s || s.pdfRef) return 30000; const bars = $$('#gstage .bar').length; if (!bars) return 20000;
    const m = /^(\d+)\/(\d+)$/.exec(String(s.timeSignature || '4/4')) || [0, 4, 4]; const beats = (+m[1] || 4) * 4 / (+m[2] || 4); const bpm = Math.min(300, Math.max(30, parseInt(s.tempo, 10) || 120));
    return Math.max(4000, Math.round(bars * beats * 60 / bpm * 1000));
  }
  function gigAutoArm() {
    clearTimeout(G.aT); const bar = $('#gprog i'); if (bar) { bar.style.transition = 'none'; bar.style.width = '0'; }
    const lab = $('#gautoT'); if (lab) lab.textContent = G.auto === 'off' ? '' : G.auto === 'tempo' ? 'tempo' : G.auto + 's';
    const b = $('#gauto'); if (b) b.classList.toggle('on', G.auto !== 'off');
    if (!G.on || G.auto === 'off' || (F.audioFollowing && F.audioFollowing())) return; const atEnd = G.page >= G.pages.length - 1 && !(G.sl && G.idx < G.sl.items.length - 1); if (atEnd) return;
    const ms = gigAutoMs(); if (!ms) return;
    if (bar) { void bar.offsetWidth; bar.style.transition = 'width ' + ms + 'ms linear'; bar.style.width = '100%'; }
    G.aT = setTimeout(() => { if (G.on && G.auto !== 'off') gigGo(1); }, ms);
  }
  function gigPaint() {
    requestAnimationFrame(() => { try { setTimeout(() => F.drawTies && F.drawTies($('#gstage')), 60); } catch (e) {} });
    const el = $('#gig'); if (!el) return; el.className = 'gig ' + G.theme + (G.ui ? ' ui' : '');
    const stage = $('#gstage'); const pg = G.pages[G.page] || []; G.startBlock = pg[0] || 0;
    stage.innerHTML = G.err ? '<div class="gerr">' + esc(G.err) + '</div>' : pg.map(i => '<div class="gb">' + G.blocks[i] + '</div>').join('');
    if (G.song && G.song.pdfRef && F.score && !G.err) paintGigScore(stage, G.song);
    else if (G.song && !G.err) setTimeout(() => { try { if (F.inkOverlay && $('#gstage') === stage) F.inkOverlay(stage, G.song, G.theme === 'dark'); } catch (x) {} }, 90);
    const s = G.song; const total = G.pages.length || 1; const sl = G.sl;
    $('#gtitle').textContent = s ? (s.title || 'Untitled') : (sl && sl.items[G.idx] ? sl.items[G.idx].title : '');
    $('#gpage').textContent = (G.page + 1) + ' / ' + total;
    $('#gsong').textContent = sl ? ('Song ' + (G.idx + 1) + ' / ' + sl.items.length) : '';
    const last = G.page >= total - 1; const nx = sl && sl.items[G.idx + 1];
    $('#gnext').textContent = last && nx ? 'Next: ' + nx.title : (last && sl && sl.id ? 'End of setlist' : '');
    $('#gtheme').textContent = G.theme === 'dark' ? 'Light' : 'Dark';
    $('#gfit').classList.toggle('on', G.fit);
    el.classList.toggle('single', !(sl && sl.items.length > 1));
    const gl = $('#glist'); if (gl) { gl.classList.toggle('on', !!G.list); if (G.list && sl) gl.innerHTML = '<div class="glh">Songs<button id="glclose" class="gbtn">Close</button></div>' + sl.items.map((it, i) => '<button class="gli' + (i === G.idx ? ' cur' : '') + '" data-gi="' + i + '"><b>' + (i + 1) + '</b><span>' + esc(it.title) + '<small>' + esc(it.artist || '') + (it.key ? ' · ' + esc(it.key) : '') + (+it.mins ? ' · ' + (+it.mins) + ' min' : '') + '</small>' + (it.note ? '<small class="slnote">' + esc(it.note) + '</small>' : '') + '</span></button>').join(''); }
    gigAutoArm(); syncPush(); syncLabel();
  }
  async function gigJump(i) { if (!G.on || !G.sl || i < 0 || i >= G.sl.items.length) return; await gigLoad(i); G.page = 0; G.startBlock = 0; gigPaginate(); gigPaint(); }
  async function gigGo(dir) {
    if (!G.on) return;
    if (dir > 0) {
      if (G.page < G.pages.length - 1) { G.page++; gigPaint(); return; }
      if (G.sl && G.idx < G.sl.items.length - 1) { await gigLoad(G.idx + 1); G.page = 0; G.startBlock = 0; gigPaginate(); gigPaint(); return; }
      toast(G.sl ? 'End of setlist' : 'End of song');
    } else {
      if (G.page > 0) { G.page--; gigPaint(); return; }
      if (G.sl && G.idx > 0) { await gigLoad(G.idx - 1); G.startBlock = 0; gigPaginate(); G.page = G.pages.length - 1; gigPaint(); }
    }
  }
  async function wake() { try { if (navigator.wakeLock && G.on && !G.wl) { G.wl = await navigator.wakeLock.request('screen'); G.wl.addEventListener('release', () => { G.wl = null; if (G.on && document.visibilityState === 'visible') setTimeout(wake, 400); }); G.awake = true; } else if (!navigator.wakeLock) G.awake = false; } catch (e) { G.awake = false; } const a = $('#gawake'); if (a) { a.textContent = G.awake === false ? 'Screen may sleep: set Auto-Lock to Never' : 'Screen stays on'; a.classList.toggle('warn', G.awake === false); } }
  function ui(show) { G.ui = show; clearTimeout(G.uiT); if (show) G.uiT = setTimeout(() => { G.ui = false; const el = $('#gig'); if (el) el.classList.remove('ui'); }, 6000); const el = $('#gig'); if (el) el.classList.toggle('ui', show); }
  async function gigOpen(opts) {
    opts = opts || {}; let sl = opts.setlist || null, idx = opts.idx || 0;
    if (!sl) {
      const c = S.cur; if (!c || !c.song) { toast('Open a song first.'); return; }
      F.flush && c.mode === 'cloud' && c.dirty && F.flush();
      G.cache['__cur'] = c.song; sl = { id: null, items: [{ id: 'cur', songId: '__cur', title: c.song.title || 'Untitled', artist: c.song.artist || '', key: c.song.key || '' }] };
    }
    G.on = true; window.__fl.gigOn = true; G.sl = sl; G.cache = Object.assign({}, sl.id ? {} : { __cur: G.cache['__cur'] }); G.page = 0; G.startBlock = 0; G.err = '';
    let root = $('#gig'); if (!root) { root = document.createElement('div'); root.id = 'gig'; document.body.appendChild(root); }
    root.innerHTML = '<div id="gprog"><i></i></div><div id="gstage" class="gstage"></div><div id="gmeasure" class="gstage gmeasure" aria-hidden="true"></div>' +
      '<div class="gtop"><button id="gexit" class="gbtn gtoggle" aria-label="Gig mode is on. Press and hold to switch it off"><span class="ring"></span><span class="sw"><i></i></span><b>GIG</b><small>hold to exit</small></button><span id="gtitle" class="gtitle"></span><span class="grow"></span><button id="gtheme" class="gbtn wide" aria-label="Light or dark">Dark</button></div>' +
      '<div class="gctl"><button id="gprevsong" class="gbtn" aria-label="Previous song">⏮<small>Song</small></button><button id="gsongs" class="gbtn" aria-label="Song list">Songs</button><button id="gnextsong" class="gbtn" aria-label="Next song"><small>Song</small>⏭</button><span class="grow"></span><button id="gsm" class="gbtn" aria-label="Smaller">A−</button><button id="gbig" class="gbtn" aria-label="Larger">A+</button><button id="gfit" class="gbtn" aria-label="Fit to one page">Fit</button><button id="gauto" class="gbtn" aria-label="Auto-turn pages">Auto<small id="gautoT"></small></button><button id="gaud" class="gbtn" aria-label="Practice audio">♪</button><button id="gsync" class="gbtn" aria-label="Band sync">Sync<small id="gsyncT"></small></button><button id="gmet" class="gbtn" data-pr="gigpop" aria-label="Metronome">♩ Click</button></div>' +
      '<div class="gfoot"><span id="gpage"></span><span id="gnext" class="grow"></span><span id="gawake"></span><span id="gsong"></span></div><div class="gzone gzl"></div><div class="gzone gzr"></div><div id="glist" class="glist"></div>';
    G.openedAt = Date.now(); G.list = false; G.multi = 0;
    document.body.classList.add('ginggig'); try { if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {}
    G.song = null; gigPaintLoading(); await gigLoad(idx); if (!G.on) return; wake(); gigPaginate(); gigPaint(); ui(true); bindGig(root);
  }
  function gigStart() {
    const c = S.cur; const el = mkSheet('sheetGig', 'tall'); const here = c && c.song;
    const lists = L.lists.filter(l => (l.items || []).length);
    el.innerHTML = '<div class="grab"></div><h2>Gig mode</h2><div class="legend" style="padding:0 2px 8px">A read-only stage view. Touch only turns pages and changes songs. The screen stays on.</div>' +
      (here ? '<button class="gstart" data-gs="song"><b>This song</b><small>' + esc(c.song.title || 'Untitled') + '</small></button>' : '') +
      (lists.length ? '<div class="panel-h">Play a setlist</div>' + lists.map(l => { const i = c && c.id ? (l.items || []).findIndex(x => x.songId === c.id) : -1; return '<button class="gstart" data-gs="set" data-id="' + esc(l.id) + '" data-i="' + Math.max(0, i) + '"><b>' + esc(l.title) + '</b><small>' + (l.items || []).length + ' songs' + (i > 0 ? ' · starts at “' + esc(l.items[i].title) + '”' : '') + '</small></button>'; }).join('') : (S.user ? '<div class="legend">Make a setlist in the Setlist tab to move between songs.</div>' : '')) +
      '<div class="panel-h">Look</div><div class="chiprow"><button data-gs="theme" data-v="light"' + (G.theme === 'light' ? ' class="on"' : '') + '>Light (normal)</button><button data-gs="theme" data-v="dark"' + (G.theme === 'dark' ? ' class="on"' : '') + '>Dark (stage)</button></div>';
    openSheet('#sheetGig');
  }
  function gigStartAct(d) {
    if (d.gs === 'theme') { G.theme = d.v === 'dark' ? 'dark' : 'light'; try { localStorage.setItem('ccs_gig_theme', G.theme); } catch (x) {} gigStart(); return; }
    closeSheets();
    if (d.gs === 'song') gigOpen();
    else { const sl = L.lists.find(x => x.id === d.id); if (sl) gigOpen({ setlist: sl, idx: +d.i || 0 }); }
  }
  function gigPaintLoading() { const st = $('#gstage'); if (st) st.innerHTML = '<div class="gerr">Opening…</div>'; }
  function gigClose() {
    syncStop(); G.on = false; clearTimeout(G.aT); window.__fl.gigOn = false; clearTimeout(G.uiT); try { if (G.wl) G.wl.release(); } catch (e) {} G.wl = null;
    try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); } catch (e) {}
    const r = $('#gig'); if (r) r.remove(); document.body.classList.remove('ginggig');
  }
  function bindGig(root) {
    const exit = $('#gexit'); let t0 = 0;
    const cancel = () => { clearTimeout(G.hold); exit.classList.remove('holding'); };
    exit.addEventListener('pointerdown', e => { e.preventDefault(); exit.classList.add('holding'); G.hold = setTimeout(() => { cancel(); gigClose(); }, 800); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(n => exit.addEventListener(n, cancel));
    root.addEventListener('click', e => {
      if (Date.now() - (G.openedAt || 0) < 500 || Date.now() - (G.multi || 0) < 500) return;
      const gi = e.target.closest('[data-gi]'); if (gi) { G.list = false; ui(true); gigJump(+gi.dataset.gi); return; }
      const b = e.target.closest('button'); if (b && b.id !== 'gexit') { ui(true);
        if (b.id === 'gsongs') { G.list = !G.list; gigPaint(); return; } if (b.id === 'glclose') { G.list = false; gigPaint(); return; }
        if (b.id === 'gprevsong') { gigJump(G.idx - 1); return; } if (b.id === 'gnextsong') { gigJump(G.idx + 1); return; }
        if (b.id === 'gtheme') { G.theme = G.theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('ccs_gig_theme', G.theme); } catch (x) {} gigPaint(); }
        else if (b.id === 'gsm' || b.id === 'gbig') { G.fit = false; G.scale = Math.max(0.6, Math.min(2.4, G.scale + (b.id === 'gbig' ? 0.15 : -0.15))); try { localStorage.setItem('ccs_gig_scale', G.scale); localStorage.setItem('ccs_gig_fit', '0'); } catch (x) {} gigPaginate(); gigPaint(); }
        else if (b.id === 'gauto') { G.auto = AUTO_MODES[(AUTO_MODES.indexOf(G.auto) + 1) % AUTO_MODES.length]; try { localStorage.setItem('ccs_gig_auto', G.auto); } catch (x) {} gigAutoArm(); toast(G.auto === 'off' ? 'Auto-turn off' : G.auto === 'tempo' ? 'Auto-turn by tempo' : 'Auto-turn every ' + G.auto + ' seconds'); }
        else if (b.id === 'gsync') { syncCycle(); }
        else if (b.id === 'gaud') { if (window.__fl.audio) window.__fl.audio.quick(); }
        else if (b.id === 'gfit') { G.fit = !G.fit; try { localStorage.setItem('ccs_gig_fit', G.fit ? '1' : '0'); } catch (x) {} gigPaginate(); gigPaint(); }
        return; }
      if (b) return;
      const r = root.getBoundingClientRect(); const fx = (e.clientX - r.left) / r.width, fy = e.clientY - r.top;
      if (G.list) return; if (fy < 70 || (fx >= 0.3 && fx <= 0.7)) { ui(!G.ui); return; }
      gigGo(fx < 0.3 ? -1 : 1);
    });
    let sx = 0, sy = 0, st = 0;
    root.addEventListener('pointerdown', e => { if (!e.isPrimary) G.multi = Date.now(); sx = e.clientX; sy = e.clientY; st = Date.now(); });
    root.addEventListener('pointerup', e => { const dx = e.clientX - sx, dy = e.clientY - sy; if (Date.now() - st < 700 && Math.abs(dy) > 120 && Math.abs(dx) < 60 && !G.list && sy > 70 && G.sl && G.sl.items.length > 1) { root.dataset.sw = '1'; gigJump(G.idx + (dy < 0 ? 1 : -1)); setTimeout(() => { delete root.dataset.sw; }, 50); return; } if (Date.now() - st < 700 && Math.abs(dx) > 70 && Math.abs(dy) < 60) { root.dataset.sw = '1'; gigGo(dx < 0 ? 1 : -1); setTimeout(() => { delete root.dataset.sw; }, 50); } });
    root.addEventListener('click', e => { if (root.dataset.sw) e.stopImmediatePropagation(); }, true);
    ['touchmove', 'gesturestart', 'gesturechange', 'contextmenu', 'dblclick', 'wheel'].forEach(n => root.addEventListener(n, e => e.preventDefault(), { passive: false }));
  }
  /* keys: pedal / keyboard (also pedal learning) */
  let learn = null;
  window.addEventListener('keydown', e => {
    if (learn && !/^(Shift|Control|Alt|Meta)$/.test(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); const c = pedalCustom(); const o = learn === 'next' ? 'prev' : 'next'; c[o] = c[o].filter(k => k !== e.key); if (!c[learn].includes(e.key) && !PEDAL[learn].includes(e.key)) c[learn] = c[learn].concat([e.key]); try { localStorage.setItem('ccs_pedal', JSON.stringify(c)); } catch (x) {} learn = null; toast('Pedal key saved: ' + keyName(e.key)); if (S.view === 'you') $('#v-you').innerHTML = F.youHTML(); return; }
    if (!G.on) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
    if (e.key === 'Escape') { if (G.list) { G.list = false; gigPaint(); } return; }
    if (keyIs('next', e.key)) gigGo(1); else if (keyIs('prev', e.key)) gigGo(-1);
  }, true);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && G.on) wake(); });
  window.addEventListener('resize', () => { if (G.on) { gigPaginate(); gigPaint(); } });
  window.addEventListener('orientationchange', () => { if (G.on) setTimeout(() => { gigPaginate(); gigPaint(); }, 250); });

  function youExtra() {
    const c = pedalCustom(); const chip = (k, mine) => '<span class="chip" style="' + (mine ? 'background:var(--accent-soft);color:var(--accent)' : '') + '">' + esc(keyName(k)) + '</span>';
    return '<div class="card"><h3>Page-turner pedal (Gig mode)</h3><div class="kv" style="flex-wrap:wrap;gap:6px"><span>Next page</span><span style="display:flex;gap:4px;flex-wrap:wrap">' + PEDAL.next.map(k => chip(k)).join('') + c.next.map(k => chip(k, 1)).join('') + '</span></div>' +
      '<div class="kv" style="flex-wrap:wrap;gap:6px"><span>Previous page</span><span style="display:flex;gap:4px;flex-wrap:wrap">' + PEDAL.prev.map(k => chip(k)).join('') + c.prev.map(k => chip(k, 1)).join('') + '</span></div>' +
      '<div style="padding:8px;display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn alt" style="margin:0" data-pd="next">' + (learn === 'next' ? 'Press the pedal…' : 'Add next key') + '</button><button class="btn alt" style="margin:0" data-pd="prev">' + (learn === 'prev' ? 'Press the pedal…' : 'Add previous key') + '</button></div>' + ((c.next.length || c.prev.length) ? '<div style="padding:0 8px 8px"><button class="btn alt" style="margin:0" data-pd="reset">Reset my keys</button></div>' : '') +
      '<div class="legend">Grey keys are built in. Blue ones are yours (shared with Classic). Tap Add, then press the pedal.</div></div>';
  }

  /* ---------------------------------------------------------- click hook */

  /* ------------------------------------------------- export / import (7l) */
  const IO = () => window.CCSIO;
  const curSongNow = () => (S.cur && S.cur.song) || null;
  const fileBase = s => ((s.title || 'chord_chart').replace(/[^\w\-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60)) || 'chord_chart';
  function saveBlob(name, body, type) {
    const blob = new Blob([body], { type }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }
  async function copyText(t) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); return true; } } catch (e) {}
    try { const ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0;font-size:16px'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e) { return false; }
  }
  function ioSheet(mode) {
    const imp = mode === 'import';
    const el = mkSheet('sheetIO'); const A = (k, ic, lab, off) => '<button data-io="' + k + '"' + (off ? ' disabled' : '') + '><i class="fas fa-' + ic + '"></i><span>' + lab + '</span></button>';
    const has = !!curSongNow(), canShare = !!navigator.share;
    const dl = '<div class="legend" style="margin:0 0 6px">Save this chart as a file</div><div class="actions c3">' + A('copy', 'copy', 'Copy as text', !has) + A('share', 'share-nodes', 'Share…', !has || !canShare) + A('txt', 'file-lines', 'Text file', !has) + A('cho', 'guitar', 'ChordPro', !has) + A('ccs', 'file-code', '.ccs file', !has) + A('json', 'download', 'JSON', !has) + A('pdf', 'file-pdf', 'PDF', !has) + A('jpg', 'image', 'Picture (JPG)', !has) + A('print', 'print', 'Print', !has) + A('mid', 'music', 'MIDI file', !has) + '</div>' + ((curSongNow() && (curSongNow().strokes || []).length) ? '<div class="kv" style="margin-top:8px"><span>Pencil notes in PDF, picture, print and share<small class="dim" style="display:block;font-weight:500;font-size:11px">Light ink is printed dark on the white page</small></span><button class="chip" data-io="ink">' + (inkOn() ? 'Included' : 'Left out') + '</button></div>' : '');
    const inn = '<div class="actions c3">' + A('file', 'folder-open', 'Open file') + A('paste', 'paste', 'Paste text') + A('file', 'file-pdf', 'PDF or picture') + '</div>' +
      '<div class="legend" style="margin-top:10px">Works with: .ccs, .json, ChordPro, OnSong, Word (.docx), .zip folders of charts, iReal Pro links (paste them, or open the saved file), .txt, MusicXML, MIDI, and PDF or picture scores. A PDF or picture score is kept on this device, and on your Google Drive if you connect it in Settings. Imports become a new song in your library, or your draft if you are signed out.</div>';
    el.innerHTML = '<div class="grab"></div><h2>' + (imp ? 'Import' : 'Download') + '</h2>' + (imp ? inn : dl + '<div class="kv" style="margin-top:10px"><span>Bring a chart in</span><button class="chip" data-io="imp">Import…</button></div>') +
      '<input type="file" id="ioFile" accept=".ccs,.json,.cho,.chordpro,.crd,.chopro,.pro,.onsong,.zip,.docx,.html,.htm,.txt,.mid,.midi,.xml,.musicxml,.mxl,.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*,text/plain,application/json,audio/midi" multiple hidden>';
    openSheet('#sheetIO');
  }
  function pasteSheet() {
    const el = mkSheet('sheetPaste', 'tall');
    el.innerHTML = '<div class="grab"></div><h2>Paste a chart</h2><div class="form"><textarea class="fld" id="ioTxt" rows="9" style="font-size:16px;width:100%;box-sizing:border-box" placeholder="[Verse]&#10;| C G | Am F |&#10;&#10;or chords per line:&#10;Chorus&#10;F C G Am"></textarea><div class="panel-h sm">Chords per bar (when the text has no | bar lines)</div><div class="chiprow" id="ioPB">' + [1, 2, 3, 4].map(v => '<button data-io="pb" data-v="' + v + '"' + ((F.__pb || 1) === v ? ' class="on"' : '') + '>' + v + '</button>').join('') + '</div><button class="btn" data-io="pasteGo">Import</button></div>' +
      '<div class="legend" style="margin-top:8px">Understands CCS text, ChordPro, and plain chord lines (four chords per bar, blank line starts a new section).</div>';
    openSheet('#sheetPaste'); setTimeout(() => { const t = $('#ioTxt'); if (t) t.focus(); }, 250);
  }
  async function importSongs(songs) {
    if (!songs.length) { toast('No chart found in that.'); return; }
    if (S.user) {
      try { let id; const ids = []; for (const s of songs) { id = await F.createSong(C.ensureIds(s)); ids.push(id); }
        const pf = F.__pendingPrefs; F.__pendingPrefs = null; if (pf && confirm('This backup also has your settings and top bar. Use them on this device?')) { try { if (pf.settings) Object.keys(pf.settings).forEach(k => window.CCSSET.set(k, pf.settings[k])); if (Array.isArray(pf.folders)) localStorage.setItem('ccs_folders', JSON.stringify(pf.folders.slice(0, 30))); if (Array.isArray(pf.bar)) localStorage.setItem('ccs_bar', JSON.stringify(pf.bar)); F.barApply(); } catch (e) {} }
        const sets = F.__pendingSets; F.__pendingSets = null; let rebuilt = 0;
        if (sets && sets.length) { const nk = z => String(z || '').toLowerCase().replace(/\s+/g, ' ').trim(); const byTA = {}, byT = {}; songs.forEach((s, i) => { byTA[nk(s.title) + '|' + nk(s.artist)] = ids[i]; if (!byT[nk(s.title)]) byT[nk(s.title)] = ids[i]; });
          for (const sl of sets) { const items = []; for (const it of sl.items) { const sid = byTA[nk(it.title) + '|' + nk(it.artist)] || byT[nk(it.title)]; if (!sid) continue; const sg = songs[ids.indexOf(sid)] || {}; items.push(Object.assign({ id: C.ccsRid(), songId: sid, title: String(it.title || sg.title || 'Untitled').slice(0, 120), artist: String(it.artist || '').slice(0, 120), key: String(it.key || sg.key || '').slice(0, 10), tempo: '' }, it.capo != null ? { capo: it.capo } : {}, it.set ? { set: String(it.set).slice(0, 60) } : {}, it.note ? { note: String(it.note).slice(0, 200) } : {}, it.mins ? { mins: +it.mins || 0 } : {})); }
            if (!items.length) continue; const lid = await slCreate(String(sl.title || 'Setlist').slice(0, 120)); await slEdit(lid, () => items.slice(0, 200)); rebuilt++; } }
        closeSheets(); F.openCloud(id); toast((songs.length > 1 ? songs.length + ' songs imported' : 'Imported “' + (songs[0].title || 'song') + '”') + (rebuilt ? ' · ' + rebuilt + ' setlist' + (rebuilt === 1 ? '' : 's') + ' rebuilt' : '')); } catch (e) { err(e); }
    } else {
      F.__pendingSets = null; const s = songs[0]; let has = false; try { const d = F.loadDraft(); (d.sections || []).forEach(sc => sc.lines.forEach(l => l.forEach(b => (b.slots || []).forEach(x => { if (x) has = true; })))); } catch (e) {}
      if (has && !confirm('Replace the draft on this device with the imported chart?')) return;
      try { localStorage.setItem(F.DRAFT_KEY, JSON.stringify(C.ccsStrip(C.ensureIds(s)))); } catch (e) {}
      closeSheets(); if (S.cur && S.cur.mode === 'draft') { clearTimeout(S.cur.timer); S.cur = null; } F.openDraft(); toast('Imported “' + (s.title || 'song') + '”' + (songs.length > 1 ? ' (first of ' + songs.length + ' only; sign in to import many)' : ''));
    }
  }
  function textToSongs(txt, opt) {
    opt = opt || {}; const io = IO(), I = window.CCSIMP, t = String(txt || ''); const bun = io.ccsParseBundle(t);
    if (bun) {
      const out = bun.songs.map(s => C.sanitizeSong(s, C.getFreshSong)).filter(Boolean);
      if (bun.kind === 'backup' && bun.prefs && typeof bun.prefs === 'object') F.__pendingPrefs = bun.prefs;
      if (bun.kind === 'backup' && Array.isArray(bun.setlists)) F.__pendingSets = (F.__pendingSets || []).concat(bun.setlists.filter(l => l && Array.isArray(l.items)));
      else if (bun.kind === 'setlist' && bun.setlist) F.__pendingSets = (F.__pendingSets || []).concat([{ title: bun.setlist.title || 'Setlist', items: out.map(s => ({ title: s.title, artist: s.artist || '', key: s.key || '' })) }]);
      return out;
    }
    if (I && /irealb(ook)?:\/\//i.test(t)) { const r = I.ccsIrealSongs(t, C.getFreshSong).map(s => C.sanitizeSong(s, C.getFreshSong)).filter(Boolean); if (r.length) return r; }
    let s = null;
    if (/^\s*\{\s*"/.test(t)) { try { s = C.sanitizeSong(JSON.parse(t), C.getFreshSong); } catch (e) {} }
    if (!s) {
      let src = t; if (I && !/^\s*\{\s*(title|t)\s*:/i.test(t) && (opt.sheet || /^\s*(key|tempo):\s*\S/mi.test(t))) src = I.ccsSheetToCho(t, opt.name);
      const raw = io.parseChordPro(src, C.getFreshSong) || io.parsePlainChords(src, C.getFreshSong, opt.perBar); if (raw) s = C.sanitizeSong(raw, C.getFreshSong);
    }
    if (s && opt.name && (!s.title || /^(imported song|untitled song|untitled|imported chart)$/i.test(s.title.trim()))) s.title = (window.CCSIMP ? window.CCSIMP.ccsTitleFromFile(opt.name) : opt.name).toUpperCase();
    return s ? [s] : [];
  }
  /* pencil notes in PDF / JPG / print: on by default, can be left out */
  const inkOn = () => { try { return localStorage.getItem('ccs_exink') !== '0'; } catch (e) { return true; } };
  function withInk(pages, song) {
    /* strokes tied to bars are placed by the layout itself; only notes saved by older versions (plain screen positions) are stretched over the pages here */
    const old = (song && song.strokes || []).filter(s => s && !s.a);
    if (!inkOn() || !old.length || !window.CCSPDF.addInk) return pages;
    let H = 0; try { const p = document.querySelector('#v-chart .paper'); if (p && F.S.cur && F.S.cur.song && (F.S.cur.song.strokes || []).length === (song.strokes || []).length) { const r = p.getBoundingClientRect(); if (r.width) H = r.height / r.width * 800; } } catch (e) {}
    return window.CCSPDF.addInk(pages, old, H);
  }
  F.withInk = withInk; F.exInkOn = inkOn;
  async function ioAct(k) {
    if (k === 'imp') { ioSheet('import'); return; }
    if (k === 'ink') { try { localStorage.setItem('ccs_exink', inkOn() ? '0' : '1'); } catch (e) {} F.ioSheet(); return; }
    const s = curSongNow(), io = IO(); if (!io) { toast('Still loading…'); return; }
    if (k === 'pb') { return; }
    if (k === 'file') { const f = $('#ioFile'); if (f) f.click(); return; }
    if (k === 'paste') { pasteSheet(); return; }
    if (k === 'pasteGo') { const songs = textToSongs(($('#ioTxt') || {}).value, { perBar: F.__pb || 1 }); if (!songs.length) { toast('Couldn’t find any chords in that text.'); return; } if (F.importChoice && F.importChoice(songs)) return; await importSongs(songs); return; }
    if (!s) return;
    const clean = C.ccsStrip(s), base = fileBase(s);
    if (k === 'copy') toast((await copyText(io.songToText(clean))) ? 'Copied as text' : 'Copy failed');
    else if (k === 'share') { try { await navigator.share({ title: s.title || 'Chord chart', text: io.songToText(clean) }); } catch (e) {} }
    else if (k === 'txt') { saveBlob(base + '.txt', io.songToText(clean), 'text/plain'); toast('Saved ' + base + '.txt'); }
    else if (k === 'cho') { saveBlob(base + '.cho', io.songToChordPro(clean), 'text/plain'); toast('Saved ' + base + '.cho'); }
    else if (k === 'ccs') { saveBlob(base + '.ccs', JSON.stringify(clean, null, 1), 'application/json'); toast('Saved ' + base + '.ccs'); }
    else if (k === 'pdf' || k === 'jpg') {
      if (!window.CCSPDF) { toast('Still loading…'); return; }
      try {
        const pages = withInk(window.CCSPDF.layout(clean, F.pdfOpts()), clean);
        if (k === 'pdf') { saveBlob(base + '.pdf', window.CCSPDF.toPDF(pages), 'application/pdf'); toast('Saved ' + base + '.pdf (' + pages.length + (pages.length > 1 ? ' pages)' : ' page)')); }
        else { const cv = window.CCSPDF.toCanvas(pages, 2); const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.92)); saveBlob(base + '.jpg', blob, 'image/jpeg'); toast('Saved ' + base + '.jpg'); }
      } catch (e) { console.error(e); toast('Could not make the file. Try again.'); }
    }
    else if (k === 'print') {
      if (!window.CCSPDF) { toast('Still loading…'); return; }
      try {
        const pages = withInk(window.CCSPDF.layout(clean, F.pdfOpts()), clean); const cv = window.CCSPDF.toCanvas(pages, 3), ph = cv.height / pages.length, imgs = [];
        for (let i = 0; i < pages.length; i++) { const c = document.createElement('canvas'); c.width = cv.width; c.height = ph; c.getContext('2d').drawImage(cv, 0, i * ph, cv.width, ph, 0, 0, cv.width, ph); imgs.push(c.toDataURL('image/jpeg', 0.93)); }
        // printed from the page itself (iOS Safari prints the whole page, not an iframe): everything else is hidden while printing
        let pr = document.getElementById('printRoot'); if (pr) pr.remove(); pr = document.createElement('div'); pr.id = 'printRoot'; pr.innerHTML = imgs.map(u => '<img alt="" src="' + u + '">').join(''); document.body.appendChild(pr);
        const clean2 = () => { const r = document.getElementById('printRoot'); if (r) r.remove(); window.removeEventListener('afterprint', clean2); };
        window.addEventListener('afterprint', clean2); setTimeout(clean2, 120000);
        const imgsEl = [...pr.querySelectorAll('img')]; await Promise.all(imgsEl.map(im => im.decode ? im.decode().catch(() => {}) : Promise.resolve()));
        closeSheets(); setTimeout(() => { try { window.print(); } catch (e) { toast('Printing is not available here. Use PDF instead.'); clean2(); } }, 350);
      } catch (e) { console.error(e); toast('Could not prepare printing.'); }
    }
    else if (k === 'mid') { try { saveBlob(base + '.mid', window.CCSIO.songToMidi(clean), 'audio/midi'); toast('Saved ' + base + '.mid (chords, tempo and sections)'); } catch (e) { console.error(e); toast('Could not make the MIDI file.'); } }
    else if (k === 'json') { saveBlob(base + '.json', JSON.stringify(clean, null, 1), 'application/json'); toast('Saved ' + base + '.json'); }
  }
  document.addEventListener('change', async e => {
    const t = e.target; if (!t || t.id !== 'ioFile') return; let files = Array.from(t.files || []).slice(0, 50); t.value = '';
    const songs = []; let bad = 0;
    /* zip folders (ChordPro / OnSong / text sets) open into their files; backups of .ccs are handled as before */
    { const out = []; for (const f of files) {
        if (/\.(zip|onsongarchive|backup)$/i.test(f.name) && window.CCSIMP) { try { const ents = await window.CCSIMP.ccsZipAll(new Uint8Array(await f.arrayBuffer()), 300); let k = 0; for (const en of ents) { if (!/\.(ccs|json|cho|chordpro|crd|chopro|pro|txt|onsong|docx|mid|midi|musicxml|xml|mxl|html?)$/i.test(en.name)) continue; if (++k > 200) break; const d = en.data; out.push({ name: en.name.split('/').pop(), type: '', text: async () => new TextDecoder().decode(d), arrayBuffer: async () => d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) }); } if (!k) bad++; } catch (x) { bad++; }
        } else out.push(f); }
      files = out; }
    const notes = [];
    for (const f of files) {
      try {
        if (/\.(pdf|jpe?g|png|webp|gif|bmp)$/i.test(f.name) || /^image\//.test(f.type || '') || f.type === 'application/pdf') { if (!F.score) { bad++; continue; } songs.push(await F.score.importScore(f)); notes.push('Score saved on this device. It shows in your library as a song.'); continue; }
        if (/\.(gp\d?|gpx)$/i.test(f.name)) { bad++; continue; }
        if (/\.(mid|midi|xml|musicxml|mxl)$/i.test(f.name)) {
          const I = window.CCSIMP; if (!I) { bad++; continue; } let r;
          if (/\.mxl$/i.test(f.name)) r = I.ccsMusicXmlSong(await I.ccsMxlToXml(new Uint8Array(await f.arrayBuffer())), C.getFreshSong, f.name);
          else if (/\.(musicxml|xml)$/i.test(f.name)) r = I.ccsMusicXmlSong(await f.text(), C.getFreshSong, f.name);
          else r = I.ccsMidiSong(new Uint8Array(await f.arrayBuffer()), C.getFreshSong, f.name);
          const sg = C.sanitizeSong(r.song || r, C.getFreshSong); if (sg) { songs.push(sg); if (r.report && r.report.warnings && r.report.warnings[0]) notes.push(r.report.warnings[0]); } else bad++; continue;
        }
        if (/\.docx$/i.test(f.name) && window.CCSIMP) { let tx = ''; try { tx = await window.CCSIMP.ccsDocxText(new Uint8Array(await f.arrayBuffer())); } catch (x) {} const r = textToSongs(tx, { name: f.name, sheet: true }); if (r.length) songs.push(...r); else bad++; continue; }
        const r = textToSongs(await f.text(), { name: f.name, sheet: /\.(onsong|pro)$/i.test(f.name) }); if (r.length) songs.push(...r); else bad++;
      } catch (x) { bad++; const m = String(x && x.message); notes.push(m === 'nothing-found' ? 'No chords or bars found in ' + f.name : m === 'xml-timewise' ? f.name + ' is a timewise MusicXML file, not supported' : m.indexOf('midi') === 0 ? f.name + ' is not a MIDI file this app can read' : 'Could not read ' + f.name); }
    }
    if (!songs.length) { toast(notes[0] || (bad ? 'Couldn’t read that file here yet (PDF, pictures and Guitar Pro come in a later step).' : 'No file chosen')); return; }
    await importSongs(songs); if (notes[0]) setTimeout(() => toast(notes[0]), 2200); else if (bad) setTimeout(() => toast(bad + ' file(s) skipped'), 2200);
  });
  /* header Share button: invite people, or send the chart out as a link, text, PDF or picture */
  function quickShare() {
    const s = curSongNow(); if (!s) { toast('Open a song first'); return; }
    const el = mkSheet('sheetQS'); const A = (k, ic, lab, off) => '<button data-qs="' + k + '"' + (off ? ' disabled' : '') + '><i class="fas fa-' + ic + '"></i><span>' + lab + '</span></button>';
    const cloud = !!(S.user && S.cur && S.cur.mode !== 'view'); const sh = !!navigator.share;
    el.innerHTML = '<div class="grab"></div><h2>Share “' + esc(s.title || 'Chart') + '”</h2><div class="actions c3">' +
      A('people', 'user-plus', 'Invite people', !S.user) + A('text', 'message', sh ? 'Send as text' : 'Copy as text') + A('pdf', 'file-pdf', sh ? 'Send PDF' : 'Save PDF') + A('jpg', 'image', sh ? 'Send picture' : 'Save picture') + A('ccs', 'file-code', sh ? 'Send .ccs file' : 'Save .ccs') + (sh ? A('copy', 'copy', 'Copy as text') : '') + '</div>' +
      '<div class="legend" style="margin-top:10px">' + (S.user ? 'Invite people to edit or view this song together, or send a copy to anyone.' : 'Sign in to invite people. You can still send a copy.') + '</div>';
    openSheet('#sheetQS');
  }
  async function qsAct(k) {
    const s = curSongNow(), io = IO(); if (!s || !io) return; const clean = C.ccsStrip(s), base = fileBase(s), canShareFiles = f => { try { return navigator.canShare && navigator.canShare({ files: [f] }); } catch (e) { return false; } };
    if (k === 'people') { closeSheets(); if (S.cur.mode === 'draft') { await F.saveNow(); } const id = S.cur && S.cur.mode === 'cloud' && S.cur.id; if (id) shareSheet(id); else toast('Save the song first'); return; }
    if (k === 'copy') { toast((await copyText(io.songToText(clean))) ? 'Copied as text' : 'Copy failed'); return; }
    if (k === 'text') { if (navigator.share) { try { await navigator.share({ title: s.title || 'Chord chart', text: io.songToText(clean) }); closeSheets(); } catch (e) {} } else toast((await copyText(io.songToText(clean))) ? 'Copied as text' : 'Copy failed'); return; }
    let file = null;
    if (k === 'pdf') { const pages = withInk(window.CCSPDF.layout(clean, F.pdfOpts()), clean); file = new File([window.CCSPDF.toPDF(pages)], base + '.pdf', { type: 'application/pdf' }); }
    else if (k === 'jpg') { const cv = window.CCSPDF.toCanvas(withInk(window.CCSPDF.layout(clean, F.pdfOpts()), clean), 2); const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.92)); file = new File([blob], base + '.jpg', { type: 'image/jpeg' }); }
    else if (k === 'ccs') file = new File([JSON.stringify(clean, null, 1)], base + '.ccs', { type: 'application/json' });
    if (!file) return;
    if (canShareFiles(file)) { try { await navigator.share({ files: [file], title: s.title || 'Chord chart' }); closeSheets(); } catch (e) {} }
    else { saveBlob(file.name, file, file.type); toast('Saved ' + file.name); }
  }
  // what exports, print and thumbnails use: the chosen chart style, paper size, bar numbers and the View options in effect
  F.pdfOpts = () => { const st = window.CCSSET.get(); let note = ''; try { const m = /<span>Showing: ([^<]*)<\/span>/.exec(F.vwNote ? F.vwNote() : ''); if (m) note = 'Showing: ' + m[1].replace(/&middot;|&amp;/g, ' ').trim(); } catch (e) {} return { getChord: F.vwChord, style: st.style, paper: st.paper, barNums: st.barNums, notes: note ? [note] : [], ink: inkOn() }; };

  /* ------------------------------------------------- settings page (You tab) */
  function stylePreview(k) {
    const bar = (c, lb) => '<i class="pv-bar">' + (c ? '<b>' + c + '</b>' : '') + '</i>';
    return '<span class="pv pv-' + k + '">' + bar('C') + bar('Am') + bar('F') + bar('G') + '</span>';
  }

  /* ---- customisable top bar ---- */
  const BAR = [['share', 'Share', 'fa-share-nodes'], ['dl', 'Download', 'fa-download'], ['undo', 'Undo', 'fa-rotate-left'], ['redo', 'Redo', 'fa-rotate-right'], ['save', 'Save / sync status', 'fa-cloud'], ['gig', 'Perform (Gig mode)', 'fa-guitar'], ['info', 'Song details', 'fa-circle-info'], ['keys', 'Chords keypad', 'fa-keyboard'], ['view', 'View (transpose, notation)', 'fa-eye'], ['practice', 'Practice', 'fa-stopwatch'], ['notes', 'Notes', 'fa-comment-dots'], ['audio', 'Practice audio', 'fa-file-audio'], ['history', 'History', 'fa-clock-rotate-left'], ['saveas', 'Save as…', 'fa-copy'], ['newsong', 'New song', 'fa-file-circle-plus'], ['positions', 'Chord positions', 'fa-hand-point-up'], ['layers', 'Layering planner', 'fa-layer-group'], ['ink', 'Pencil (draw on chart)', 'fa-pencil']];
  const BAR_DEF = ['share', 'dl', 'undo', 'save'], BAR_MAX = 9;
  const barGet = () => { try { const v = JSON.parse(localStorage.getItem('ccs_bar')); if (Array.isArray(v)) { const seen = new Set(); return v.map(k => (BAR.some(b => b[0] === k) && !seen.has(k) && seen.add(k)) ? k : '').slice(0, BAR_MAX); } } catch (e) {} return BAR_DEF.slice(); };
  const barSet = v => { try { localStorage.setItem('ccs_bar', JSON.stringify(v)); } catch (e) {} F.barApply(); if (S.view === 'you') $('#v-you').innerHTML = F.youHTML(); };
  F.barApply = function () { const on = barGet().filter(Boolean); document.querySelectorAll('header [data-slot]').forEach(b => { const k = b.dataset.slot; if (k === 'more') { b.style.order = 99; return; } const i = on.indexOf(k); b.classList.toggle('on', i >= 0); b.style.order = i >= 0 ? i + 1 : 50; }); const t = document.querySelector('header .ttl'); if (t) t.style.order = 0; };
  F.barHTML = function () { const on = barGet(); const slots = Array.from({ length: BAR_MAX }, (_, i) => on[i] || '');
    return '<div class="card"><h3>Top bar</h3><div class="legend" style="padding:0 12px 6px">Choose up to ' + BAR_MAX + ' icons for the top of the chart screen, in order. The ⋯ button is always there with everything else.</div><div class="barslots">' +
      slots.map((k, i) => '<label class="bslot"><span>' + (i + 1) + '</span><select data-barslot="' + i + '" aria-label="Top bar slot ' + (i + 1) + '"><option value="">Empty</option>' + BAR.map(b => '<option value="' + b[0] + '"' + (k === b[0] ? ' selected' : '') + '>' + esc(b[1]) + '</option>').join('') + '</select></label>').join('') +
      '</div><div class="kv"><span>Back to the default four</span><button class="chip" data-bar="reset">Reset</button></div></div>'; };
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-bar]'); if (!t || t.disabled) return; if (t.dataset.bar === 'reset') barSet(BAR_DEF.slice()); }, true);
  document.addEventListener('change', e => { const t = e.target; if (!t || t.dataset == null || t.dataset.barslot == null) return; const i = +t.dataset.barslot, v = t.value; let on = barGet(); while (on.length < BAR_MAX) on.push(''); if (v) on = on.map(k => k === v ? '' : k); on[i] = v; barSet(on); });
  F.barApply();
  F.settingsHTML = function () {
    const st = window.CCSSET.get(); const chip = (grp, v, lab) => '<button data-st="' + grp + ':' + v + '"' + (String(st[grp]) === String(v) ? ' class="on"' : '') + '>' + lab + '</button>';
    return '<div class="card"><h3>Chart style</h3><div class="stylegrid">' + window.CCSSET.STYLES.map(s => '<button data-st="style:' + s[0] + '" class="stylecard' + (st.style === s[0] ? ' on' : '') + '">' + stylePreview(s[0]) + '<b>' + s[1] + '</b><small>' + s[2] + '</small></button>').join('') + '</div>' +
      '<div class="legend" style="padding:6px 12px 12px">Your chart, Gig mode thumbnails, PDF, picture and Print all follow this style.</div></div>' +
      '<div class="card"><h3>Appearance</h3><div class="kv"><span>App theme</span><span class="chiprow" style="margin:0">' + chip('theme', 'auto', 'Auto') + chip('theme', 'light', 'Light') + chip('theme', 'dark', 'Dark') + '</span></div>' + (F.themeUI ? F.themeUI() : '') + 
      '<div class="kv"><span>Open saved charts in</span><span class="chiprow" style="margin:0">' + chip('openMode', 'preview', 'Preview') + chip('openMode', 'edit', 'Edit') + '</span></div>' +
      '<div class="kv"><span>On launch, open</span><span class="chiprow" style="margin:0">' + chip('launch', 'lib', 'Library') + chip('launch', 'set', 'Setlists') + chip('launch', 'chart', 'My chart') + '</span></div>' +
      '<div class="kv"><span>PDF scores in dark mode</span><span class="chiprow" style="margin:0">' + chip('scInvert', 'auto', 'Auto') + chip('scInvert', '1', 'Inverted') + chip('scInvert', '0', 'Normal') + '</span></div>' +
      '<div class="kv"><span>Chord text <small style="color:var(--ink3);font-weight:500">m, sus, add, dim, aug</small></span><span class="chiprow" style="margin:0">' + chip('tstyle', 'even', 'Even') + chip('tstyle', 'classic', 'Classic') + '</span></div><div class="legend" style="padding:0 12px 6px">Even: everything after the root is one size, raised (G<sup>m7</sup>). Classic: small letters on the line, bigger raised numbers, like the Classic app.</div>' +
      '<div class="kv"><span>Sheet spacing</span><span class="chiprow" style="margin:0">' + chip('spacing', 'tight', 'Tight') + chip('spacing', 'normal', 'Normal') + chip('spacing', 'classic', 'Classic') + chip('spacing', 'roomy', 'Roomy') + '</span></div>' +
      '<div class="kv"><span>Capo default</span><span class="chiprow" style="margin:0">' + chip('capoMode', 'shapes', 'Change chords') + chip('capoMode', 'label', 'Same chords') + '</span></div><div class="legend" style="padding:0 12px 6px">Shapes: the capo number is shown and chords are shown as capo shapes. Number only: chords stay as written. Each song can override this in View.</div>' +
      '<div class="kv"><span>Chord notation, instrument, simplify</span><button class="chip" data-vw="open">Open View</button></div></div>' +
      '<div class="card"><h3>Print &amp; export</h3><div class="kv"><span>Paper size</span><span class="chiprow" style="margin:0">' + chip('paper', 'a4', 'A4') + chip('paper', 'letter', 'Letter') + '</span></div>' +
      '<div class="kv"><span>Bar numbers on printouts</span><button class="chip" data-st="barNums:' + (st.barNums ? 'off' : 'on') + '">' + (st.barNums ? 'On' : 'Off') + '</button></div>' +
      '<div class="legend" style="padding:4px 12px 12px">Applies to Print, PDF, picture and setlist thumbnails. Chords land on the same beat as in the chart.</div></div>' +
      '<div class="card"><h3>Backup</h3><div class="kv"><span>All songs in one file</span><button class="chip" data-bk="make">Back up</button></div><div class="kv"><span>Restore from a backup</span><button class="chip" data-bk="restore">Choose file</button></div><div class="legend" style="padding:4px 12px 12px">Keep a copy somewhere safe (Files, iCloud, email). Restoring adds the songs back as copies; nothing is overwritten.</div></div>' +
      F.barHTML() + '<div class="card"><h3>Smart setlists</h3><div class="kv"><span>Automatic setlists from tags</span><button class="chip" data-st="smartSets:' + (st.smartSets ? 'off' : 'on') + '">' + (st.smartSets ? 'On' : 'Off') + '</button></div><div class="legend" style="padding:0 12px 8px">' + (st.smartSets ? 'Every tag gets a setlist (#Fest2026) that fills itself. A song with two tags appears in both lists. Songs you remove by hand stay out. Turning this off keeps the lists but stops them updating.' : 'Off: nothing is created automatically. The Setlist tab suggests lists from your tags and you decide.') + '</div></div>' +
      '<div class="card"><h3>Audio in Gig</h3><div class="kv"><span>Play the song’s track when it opens</span><button class="chip" data-st="gigAudio:' + (st.gigAudio ? 'off' : 'on') + '">' + (st.gigAudio ? 'On' : 'Off') + '</button></div><div class="legend" style="padding:2px 12px 12px">When a song opens in Gig, its first audio track starts by itself (with the count-in if you use one). Off by default so nothing plays by surprise on stage. If the phone blocks it, tap play once.</div></div>' +
      '<div class="card"><h3>MIDI</h3><div class="kv"><span>Send program change in Gig</span><button class="chip" data-st="midiPC:' + (st.midiPC ? 'off' : 'on') + '">' + (st.midiPC ? 'On' : 'Off') + '</button></div>' + (st.midiPC ? (F.midiSupported() ? '<div class="chiprow" style="padding:0 12px 6px">' + (F.midiOuts().length ? F.midiOuts().map(o => '<button data-st="midiOut:' + encodeURIComponent(o.id) + '"' + (st.midiOut === o.id ? ' class="on"' : '') + '>' + esc(o.name) + '</button>').join('') : '') + '<button data-st="midiFind:x">Find MIDI devices</button></div>' : '<div class="legend" style="padding:0 12px 8px">This browser cannot send MIDI (Safari on iPhone and iPad cannot). Chrome on Mac or Android can.</div>') : '') + '<div class="legend" style="padding:0 12px 8px">Set a program number per song in Song details. When the song opens in Gig, it is sent to your keyboard, pedalboard or rig.</div></div>' +
      '<div class="card"><h3>Chord typing</h3><div class="kv"><span>Tab key</span><span class="chiprow" style="margin:0">' + chip('tabMode', 'note', 'Split bar') + chip('tabMode', 'slot', 'Next chord') + '</span></div><div class="kv"><span>Chord keypad panel<small class="dim" style="display:block;font-weight:500;font-size:11px">Auto hides it when a keyboard is attached</small></span><span class="chiprow" style="margin:0">' + chip('keypadMode', 'auto', 'Auto') + chip('keypadMode', 'show', 'Always') + chip('keypadMode', 'manual', 'On request') + '</span></div><div class="kv"><span>Auto jump to next bar</span><button class="chip" data-st="autoJump:' + (st.autoJump ? 'off' : 'on') + '">' + (st.autoJump ? 'On' : 'Off') + '</button></div>' +
      '<div class="kv"><span>Wait before jumping</span><span class="chiprow" style="margin:0">' + chip('jumpDelay', 1, '1 s') + chip('jumpDelay', 2, '2 s') + chip('jumpDelay', 3, '3 s') + '</span></div>' +
      '<div class="legend" style="padding:4px 12px 12px">After you tap a chord on the keypad, the next bar opens by itself. The wait lets you add a quality, bass note or mark first. Tapping anything else cancels the jump.</div></div>';
  };
  /* backup: every song in your library (and the setlists loaded on this device) in one .ccs file. Restore = import that file. */
  async function backupAll() {
    if (!S.user) { ioAct('ccs'); return; }
    const list = (S.songs || []).filter(s => s && s.id); if (!list.length) { toast('No songs in your library yet.'); return; }
    toast('Collecting ' + list.length + ' songs…'); const songs = [], miss = [];
    for (let i = 0; i < list.length; i++) { try { const sn = await songForThumb(list[i].id); if (sn) songs.push(C.ccsStrip(sn)); else miss.push(list[i].title); } catch (e) { miss.push(list[i].title); } if (i % 10 === 9) toast('Collecting… ' + (i + 1) + ' of ' + list.length); }
    if (!songs.length) { toast('Could not read your songs (offline?).'); return; }
    const sls = (L.lists || []).map(l => ({ title: l.title, items: (l.items || []).map(it => ({ title: it.title, artist: it.artist || '', key: it.key || '', ...(it.capo != null ? { capo: it.capo } : {}), set: it.set || '', note: it.note || '', mins: it.mins || 0 })) }));
    const body = JSON.stringify({ ccs: 1, app: 'Chord Chart Studio', version: '12.0', kind: 'backup', exportedAt: new Date().toISOString(), songs, setlists: sls, prefs: { settings: window.CCSSET.get(), bar: (function () { try { return JSON.parse(localStorage.getItem('ccs_bar')); } catch (e) { return null; } })(), folders: (function () { try { return JSON.parse(localStorage.getItem('ccs_folders')); } catch (e) { return null; } })() } });
    const d = new Date(); saveBlob('CCS_backup_' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.ccs', body, 'application/json');
    toast('Backed up ' + songs.length + ' song' + (songs.length === 1 ? '' : 's') + (miss.length ? ' · ' + miss.length + ' could not be read' : ''));
  }
  /* ---- tags ---- */
  const cleanTag = t => String(t || '').replace(/^#+/, '').replace(/[,;]/g, ' ').trim().replace(/\s+/g, '').slice(0, 24);
  F.tagsHTML = function (s) {
    const cur = s.tags || [], sug = (F.allTags ? F.allTags() : []).filter(o => !cur.some(c => c.toLowerCase() === o.t.toLowerCase())).slice(0, 8);
    return '<label>Tags</label><div class="tagedit" id="tagEdit">' + cur.map(t => '<button class="tagchip on" data-tagrm="' + esc(t) + '">#' + esc(t) + ' ✕</button>').join('') + '</div>' +
      '<input class="fld" id="tagIn" placeholder="Add a tag, e.g. Pop or Fest2026" autocapitalize="off" autocorrect="off" enterkeyhint="done" maxlength="30">' +
      (sug.length ? '<div class="tagedit" style="margin-top:6px">' + sug.map(o => '<button class="tagchip" data-tagadd="' + esc(o.t) + '">+ #' + esc(o.t) + '</button>').join('') + '</div>' : '');
  };
  function tagSet(fn) { if (!F.canEdit()) return; F.mutate(s => { const cur = (s.tags || []).slice(); const nx = fn(cur); const seen = new Set(), out = []; nx.forEach(t => { const k = t.toLowerCase(); if (t && !seen.has(k) && out.length < 12) { seen.add(k); out.push(t); } }); if (out.length) s.tags = out; else delete s.tags; }); const f = $('#infoForm'); if (f && F.S.cur) { const w = $('#tagEdit'); const html = F.tagsHTML(F.S.cur.song); const tmp = document.createElement('div'); tmp.innerHTML = html; const ne = tmp.querySelector('#tagEdit'); if (w && ne) w.replaceWith(ne); const sg = f.querySelector('#tagIn'); if (sg && sg.nextElementSibling) sg.nextElementSibling.remove(); const ns = tmp.querySelector('#tagIn') && tmp.querySelector('#tagIn').nextElementSibling; if (sg && ns) sg.after(ns); } }
  function tagAddFromInput() { const i = $('#tagIn'); if (!i) return; const parts = i.value.split(/[,;\s]+/).map(cleanTag).filter(Boolean); i.value = ''; if (parts.length) tagSet(c => c.concat(parts)); }
  document.addEventListener('keydown', e => { if (e.target && e.target.id === 'tagIn' && (e.key === 'Enter' || e.key === ',')) { e.preventDefault(); tagAddFromInput(); } });
  document.addEventListener('change', e => { if (e.target && e.target.id === 'tagIn') tagAddFromInput(); });
  function stAct(spec) {
    let [k, v] = spec.split(':'); const set = window.CCSSET.set; if (k === 'midiFind') { F.midiFind().then(() => { if (S.view === 'you') $('#v-you').innerHTML = F.youHTML(); }); return; } if (k === 'midiOut') v = decodeURIComponent(v);
    if (k === 'barNums' || k === 'autoJump' || k === 'smartSets' || k === 'midiPC' || k === 'gigAudio') set(k, v === 'on'); else if (k === 'jumpDelay') set(k, Number(v)); else set(k, v);
    for (const id in TH) delete TH[id];
    if (k === 'midiPC' && v === 'on' && F.midiSupported()) F.midiFind().then(() => { if (S.view === 'you') $('#v-you').innerHTML = F.youHTML(); });
    if (k === 'smartSets' && v === 'on') { F.smartSchedule(); toast('Smart setlists on'); }
    F.render(); if (S.view === 'you') $('#v-you').innerHTML = F.youHTML(); if (S.view === 'set') paintSet();
  }
  /* swipe a sheet down (from its handle or title area) to close it */
  { let sh = null, y0 = 0, dy = 0;
    document.addEventListener('touchstart', e => { const s = e.target.closest && e.target.closest('.sheet.on'); sh = null; if (!s || e.touches.length !== 1) return; const r = s.getBoundingClientRect(), y = e.touches[0].clientY; if (y - r.top > 64 || e.target.closest('input,textarea,select')) return; sh = s; y0 = y; dy = 0; }, { passive: true });
    document.addEventListener('touchmove', e => { if (!sh) return; dy = e.touches[0].clientY - y0; if (dy > 0) { if (sh._b === undefined) { const b = getComputedStyle(sh).transform; sh._b = b && b !== 'none' ? b : ''; } sh.style.transition = 'none'; sh.style.transform = 'translateY(' + dy + 'px) ' + sh._b; } }, { passive: true });
    const end = () => { if (!sh) return; const s = sh; sh = null; s.style.transition = ''; s.style.transform = ''; s._b = undefined; if (dy > 90) closeSheets(); dy = 0; };
    document.addEventListener('touchend', end, { passive: true }); document.addEventListener('touchcancel', end, { passive: true }); }
  /* labels for icon buttons: hover on a computer, press and hold on a phone */
  { let bub = null, tm = null, hideT = null, fired = 0;
    const show = el => { hide(); const r = el.getBoundingClientRect(); bub = document.createElement('div'); bub.className = 'tipbubble'; bub.textContent = el.dataset.tip; document.body.appendChild(bub); const w = bub.offsetWidth; bub.style.left = Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2)) + 'px'; bub.style.top = Math.max(6, r.top - bub.offsetHeight - 8) + 'px'; clearTimeout(hideT); hideT = setTimeout(hide, 1800); };
    const hide = () => { if (bub) { bub.remove(); bub = null; } clearTimeout(hideT); };
    document.addEventListener('pointerdown', e => { const el = e.target.closest && e.target.closest('[data-tip]'); clearTimeout(tm); if (!el || e.pointerType === 'mouse') { if (!el) hide(); return; } tm = setTimeout(() => { fired = Date.now(); show(el); try { navigator.vibrate && navigator.vibrate(8); } catch (x) {} }, 420); }, true);
    ['pointerup', 'pointercancel', 'pointermove', 'scroll'].forEach(ev => document.addEventListener(ev, e => { if (ev === 'pointermove' && e.pointerType === 'mouse') return; clearTimeout(tm); }, true));
    document.addEventListener('click', e => { if (fired && Date.now() - fired < 900 && e.target.closest && e.target.closest('[data-tip]')) { e.stopImmediatePropagation(); e.preventDefault(); fired = 0; } }, true);
    document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('[data-tip]')) e.preventDefault(); }, true);
    document.addEventListener('mouseover', e => { const el = e.target.closest && e.target.closest('[data-tip]'); clearTimeout(tm); if (!el) { return; } if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return; tm = setTimeout(() => show(el), 350); });
    document.addEventListener('mouseout', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) { clearTimeout(tm); hide(); } });
  }
  /* pull down at the top of the Library or Setlist tab to refresh */
  { let y0 = 0, dy = 0, view = null, pt = null, busy = false;
    const bar = () => { let b = document.getElementById('ptr'); if (!b) { b = document.createElement('div'); b.id = 'ptr'; b.innerHTML = '<i class="fas fa-arrow-down"></i><span>Pull to refresh</span>'; document.body.appendChild(b); } return b; };
    const hideBar = () => { const b = document.getElementById('ptr'); if (b) { b.style.transform = 'translateY(-60px)'; b.classList.remove('go', 'spin'); } };
    document.addEventListener('touchstart', e => { view = null; if (busy || e.touches.length !== 1) return; const v = e.target.closest && e.target.closest('#v-lib.on, #v-set.on, #v-lib.active, #v-set.active, .view.on'); if (!v || !/^v-(lib|set)$/.test(v.id) || v.scrollTop > 0 || e.target.closest('.sheet,.swp.open,input,select,textarea')) return; view = v; y0 = e.touches[0].clientY; dy = 0; }, { passive: true });
    document.addEventListener('touchmove', e => { if (!view) return; dy = e.touches[0].clientY - y0; if (dy <= 8 || view.scrollTop > 0) { if (dy < 0) view = null; return; } const b = bar(); const p = Math.min(80, dy * .5); b.style.transform = 'translateY(' + (p - 46) + 'px)'; b.classList.toggle('go', dy > 130); b.querySelector('span').textContent = dy > 130 ? 'Release to refresh' : 'Pull to refresh'; }, { passive: true });
    document.addEventListener('touchend', () => { if (!view) return; const go = dy > 130; view = null; const b = document.getElementById('ptr'); if (!b) return; if (!go) { hideBar(); return; } busy = true; b.classList.add('spin'); b.querySelector('span').textContent = 'Refreshing…'; b.style.transform = 'translateY(14px)';
      try { if (F.subscribeLibrary) F.subscribeLibrary(); if (S.user) slSubscribe(); } catch (x) {} setTimeout(() => { busy = false; hideBar(); toast('Refreshed'); }, 900); });
  }
  F.quickShare = quickShare;
  F.ioSheet = ioSheet; F.textToSongs = textToSongs;

  F.HOOKS.push((e, t, d) => {
    if (d.io === 'pb' && t.tagName === 'BUTTON') { F.__pb = +d.v || 1; document.querySelectorAll('#ioPB button').forEach(x => x.classList.toggle('on', x === t)); return true; }
    if (d.io && t.tagName === 'BUTTON') { ioAct(d.io); return true; }
    if (d.qs && t.tagName === 'BUTTON') { qsAct(d.qs); return true; }
    if (d.st && t.tagName === 'BUTTON') { stAct(d.st); return true; }
    if (d.cm != null && t.tagName === 'BUTTON') { if (!F.canEdit()) return true; if (F.capoShow) F.capoShow(); F.mutate(s => { if (d.cm) s.capoMode = d.cm; else delete s.capoMode; }); F.render(); if ($('#sheetView.on')) viewSheet(); else if ($('#sheetInfo.on')) { const h = $('#capoModeBox'); if (h) h.innerHTML = F.capoChips(F.S.cur.song); } return true; }
    if (d.tagrm != null && t.tagName === 'BUTTON') { tagSet(c => c.filter(x => x.toLowerCase() !== d.tagrm.toLowerCase())); return true; }
    if (d.tagadd != null && t.tagName === 'BUTTON') { tagSet(c => c.concat([d.tagadd])); return true; }
    if (d.tg) { if (d.tg === 'addset') addManySheet(); else if (d.tg === 'play') playMany(); return true; }
    if (d.tagany) { F.S.tagAny = !F.S.tagAny; F.paintLists(); return true; }
    if (d.pkt) { const k = d.pkt.toLowerCase(), cur = F.__pkTags || []; F.__pkTags = cur.some(y => y.toLowerCase() === k) ? cur.filter(y => y.toLowerCase() !== k) : cur.concat([d.pkt]); pickSheet(L.open, ($('#pkQ') || {}).value); return true; }
    if (d.tag != null && t.closest('.tagrow')) { if (!d.tag) F.S.tagSel = []; else { const k = d.tag.toLowerCase(), cur = F.S.tagSel || []; F.S.tagSel = cur.some(x => x.toLowerCase() === k) ? cur.filter(x => x.toLowerCase() !== k) : cur.concat([d.tag]); } F.paintLists(); return true; }
    if (d.bk && t.tagName === 'BUTTON') { if (d.bk === 'make') backupAll(); else { if (!$('#ioFile')) F.ioSheet(); ioAct('file'); } return true; }
    if (d.so && t.tagName === 'BUTTON') { if (d.so.startsWith('name:')) { const i = $('#soSet'); if (i) i.value = d.so.slice(5); $$('#soNames button').forEach(b => b.classList.toggle('on', b === t)); } else if (d.so === 'save') slOptSave(d.id, d.item); return true; }
    if (d.vw) { viewAct(d); return true; }
    if (d.nt && t.tagName === 'BUTTON') { ntAct(d, t); return true; }
    if (d.ss && t.tagName === 'BUTTON') { slShareAct(d); return true; }
    if (d.pr) { if (t.tagName === 'INPUT') return true; prAct(d, t); return true; }
    if (e.target.closest && e.target.closest('#gig')) return true;
    if (d.ask) { if (d.ask === 'yes') { const fn = yesFn; yesFn = null; closeSheets(); fn && fn(); } else closeSheets(); return true; }
    if (d.pd) { if (d.pd === 'reset') { try { localStorage.removeItem('ccs_pedal'); } catch (x) {} learn = null; toast('Pedal keys reset'); } else learn = learn === d.pd ? null : d.pd; $('#v-you').innerHTML = F.youHTML(); return true; }
    if (d.ls) {
      const id = d.id;
      (async () => {
        try {
          if (d.ls === 'open') { closeSheets(); (F.openSaved || F.openCloud)(id); }
          else if (d.ls === 'rename') renameSheet(id);
          else if (d.ls === 'rename-go') { await renameSong(id, ($('#rnTitle') || {}).value, ($('#rnArtist') || {}).value, ($('#rnKey') || {}).value, ($('#rnTempo') || {}).value); closeSheets(); toast('Saved'); }
          else if (d.ls === 'dup') { const nid = await duplicateSong(id); closeSheets(); toast('Copy created'); }
          else if (d.ls === 'share') shareSheet(id);
          else if (d.ls === 'copy') { closeSheets(); putClip(await loadSongDoc(id)); }
          else if (d.ls === 'download') { closeSheets(); dlJSON(await loadSongDoc(id)); }
          else if (d.ls === 'addset') addToSetlistSheet(id);
          else if (d.ls === 'del') confirmSheet('Delete this song for everyone? A copy stays in your Bin on this device for 30 days.', 'Delete', async () => { try { await deleteSong(id); toast('Song moved to the Bin (Settings → Bin and offline)'); } catch (x) { err(x); } });
          else if (d.ls === 'leave') confirmSheet('Leave this shared song?', 'Leave', async () => { try { await leaveSong(id); toast('You left the song'); } catch (x) { err(x); } });
        } catch (x) { err(x); }
      })(); return true;
    }
    if (d.sh) { shareAct(d); return true; }
    if (d.ds) { draftAct(d.ds); return true; }
    if (d.pastesong) { pasteSong(); return true; }
    if (d.gs) { gigStartAct(d); return true; }
    if (d.ns) { if (d.ns === 'key') { NS.key = d.v; $$('#nsKey button').forEach(b => b.classList.toggle('on', b.dataset.v === d.v)); } else if (d.ns === 'bars') { NS.bars = +d.v; $$('#sheetNew .chiprow:last-of-type button').forEach(b => b.classList.toggle('on', b.dataset.v === d.v)); } else if (d.ns === 'go') createNew(); return true; }
    if (d.ln) { lineAct(d); return true; }
    if (d.bp) { barPropAct(d); return true; }
    if (d.nm) {
      const v = (($('#nmVal') || {}).value || '').trim();
      (async () => { try {
        if (d.nm === 'sl-new') { const id = await slCreate(v); closeSheets(); L.open = id; L.doc = null; F.showView('set'); toast('Setlist created'); }
        else if (d.nm === 'sl-newmany') { const id = await slCreate(v); await slAddMany(id, shownSongs()); closeSheets(); toast('Setlist created with ' + (F.__added || 0) + ' songs'); }
        else if (d.nm === 'sl-newwith') { const id = await slCreate(v); const sg = S.songs.find(x => x.id === d.sid); if (sg) await slAdd(id, sg); closeSheets(); toast('Setlist created'); }
        else if (d.nm === 'sl-rename') { await slEdit(d.id, items => items, { title: v || 'Setlist' }); closeSheets(); }
      } catch (x) { err(x); } })(); return true;
    }
    if (d.sl) { slAct(d); return true; }
    return false;
  });
  document.addEventListener('change', e => {
    const t = e.target; if (!t.dataset) return;
    if (t.dataset.sh === 'role') { fb().updateDoc(fb().doc(fb().db, SONGS, t.dataset.id), { ['members.' + t.dataset.uid + '.role']: t.value }).then(() => toast('Role changed')).catch(err); }
    else if (t.dataset.sh === 'linkrole') { fb().updateDoc(fb().doc(fb().db, SONGS, t.dataset.id), { linkRole: t.value }).then(() => toast('Link access updated')).catch(err); }
    else if (t.dataset.ss === 'linkrole') { const id = t.dataset.id; f2().updateDoc(f2().doc(f2().db, SETLISTS, id), { linkRole: t.value }).then(() => { const v = t.value; [L.doc].concat(L.lists).forEach(o => { if (o && o.id === id) o.linkRole = v; }); slShareSheet(id); }).catch(err); }
    else if (t.dataset.sl === 'capo') { slEdit(t.dataset.id, items => items.map(i => i.id === t.dataset.item ? Object.assign({}, i, { capo: +t.value }) : i)).catch(err); }
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'pkQ') { const pos = t.selectionStart; pickSheet(L.open, t.value); const q = $('#pkQ'); if (q) { q.focus(); q.setSelectionRange(pos, pos); } }
    else if (t.dataset && t.dataset.bptempo) { const v = t.value.replace(/[^0-9]/g, '').slice(0, 3); if (v !== t.value) t.value = v; const n = +v; if (v && (n < 20 || n > 400)) return; mutate(s => { const p = locate(s, S.sel); if (!p) return false; const b = s.sections[p.si].lines[p.li][p.bi]; if (v) b.tempo = v; else delete b.tempo; }, { noHist: !!F.__bpt2 }); F.__bpt2 = true; }
    else if (t.dataset && t.dataset.bptext) { const v = t.value; mutate(s => { const p = locate(s, S.sel); if (!p) return false; const b = s.sections[p.si].lines[p.li][p.bi]; if (v) b.topText = v.slice(0, 40); else delete b.topText; }, { noHist: !!F.__bpt }); F.__bpt = true; }
  });


  /* ---------------------------------------------------------- setlist sharing + offline (from Classic) */
  const f2 = () => fb();
  const slLink = id => new URL('../', location.href).href.replace(/\/$/, '/') + '?setlist=' + id;
  function slShareSheet(id) {
    const d = (L.doc && L.doc.id === id) ? L.doc : L.lists.find(x => x.id === id); if (!d) { toast('Setlist not found.'); return; }
    const el = mkSheet('sheetSlShare', 'tall'); const own = d.ownerUid === S.user.uid; const members = Object.entries(d.members || {}); const link = slLink(id); const lr = d.linkRole || 'off';
    el.innerHTML = '<div class="grab"></div><h2>Share “' + esc(d.title || 'Setlist') + '”</h2>' +
      '<div class="panel-h">People</div>' + members.map(([uid, m]) => '<div class="rowline"><span class="art" style="width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:' + C.colorFor(uid) + ';color:#fff;font-weight:800">' + esc(C.initials(m.name || m.email || '?')) + '</span><span class="grow"><b>' + esc(m.name || m.email || '') + (uid === S.user.uid ? ' (you)' : '') + '</b><small>' + esc(m.email || '') + '</small></span><span class="badge">' + esc(m.role) + '</span>' + (own && uid !== S.user.uid ? '<button class="mini-btn d" data-ss="remove" data-id="' + esc(id) + '" data-uid="' + esc(uid) + '" aria-label="Remove">✕</button>' : '') + '</div>').join('') +
      (own ? '<div class="panel-h" style="margin-top:12px">Anyone with the link (signed in)</div><div class="rowline" style="border:0"><select data-ss="linkrole" data-id="' + esc(id) + '"><option value="off"' + (lr === 'off' ? ' selected' : '') + '>Cannot open</option><option value="viewer"' + (lr === 'viewer' ? ' selected' : '') + '>Can view</option><option value="editor"' + (lr === 'editor' ? ' selected' : '') + '>Can edit</option></select></div>' : '') +
      (lr !== 'off' ? '<div class="rowline" style="border:0"><input class="fld" readonly value="' + esc(link) + '" style="margin:0;height:40px;font-size:13px" onfocus="this.select()"><button class="mini-btn" data-ss="copy" data-link="' + esc(link) + '">Copy</button></div>' : (own ? '<div class="legend">Turn on link access to get a link you can send to the band.</div>' : '')) +
      (own ? '<button class="btn alt" data-ss="songs" data-id="' + esc(id) + '" style="margin-top:10px"' + (members.length < 2 ? ' disabled' : '') + '>Give everyone access to my songs here</button><div class="legend">Members can only open songs they have access to. This shares the songs you own; ask other owners to share theirs.</div>' : '') +
      '<div class="legend" style="margin-top:6px">The link opens in the main Chord Chart Studio, same as song links.</div><button class="btn" data-ss="done" style="margin-top:6px">Done</button>';
    openSheet('#sheetSlShare');
  }
  async function slShareAct(d) {
    const f = fb(), id = d.id;
    try {
      if (d.ss === 'done') { closeSheets(); return; }
      if (d.ss === 'copy') { try { await navigator.clipboard.writeText(d.link); toast('Link copied'); } catch (e) { toast('Select the link and copy it'); } return; }
      if (d.ss === 'remove') { await f.updateDoc(f.doc(f.db, SETLISTS, id), { ['members.' + d.uid]: f.deleteField(), memberUids: f.arrayRemove(d.uid) }); setTimeout(() => slShareSheet(id), 250); return; }
      if (d.ss === 'songs') {
        const sl = L.lists.find(x => x.id === id); if (!sl) return; let shared = 0, skipped = 0;
        for (const it of sl.items || []) { try {
          const sn = await f.getDoc(f.doc(f.db, SONGS, it.songId)); if (!sn.exists()) { skipped++; continue; } const s = sn.data(); if (s.ownerUid !== S.user.uid) { skipped++; continue; }
          for (const uid of Object.keys(sl.members || {})) { if (s.members && s.members[uid]) continue; const m = sl.members[uid]; await f.updateDoc(f.doc(f.db, SONGS, it.songId), { ['members.' + uid]: { role: m.role === 'viewer' ? 'viewer' : 'editor', name: m.name || '', email: m.email || '' }, memberUids: f.arrayUnion(uid) }); shared++; }
        } catch (e) { skipped++; } }
        toast(shared ? 'Gave access to ' + shared + ' song share(s)' + (skipped ? '; ' + skipped + ' song(s) belong to someone else' : '') : 'Everyone already has access' + (skipped ? '; ' + skipped + ' song(s) belong to someone else' : ''));
      }
    } catch (e) { err(e); }
  }
  // reading each song once puts it in the device's offline store, so the whole setlist opens without internet
  let offBusy = false;
  async function slOffline(id) {
    if (offBusy) return; const sl = L.lists.find(x => x.id === id); if (!sl) return; const f = fb(); const items = sl.items || []; let done = 0, bad = 0; offBusy = true;
    const t = () => $('#slOffTxt'); const set = s => { const e = t(); if (e) e.textContent = s; const bt = document.querySelector('[data-sl=offline]'); if (bt) { bt.dataset.tip = s; bt.setAttribute('aria-label', s); } };
    for (const it of items) { try { const sn = await f.getDoc(f.doc(f.db, SONGS, it.songId)); if (sn.exists()) done++; else bad++; } catch (e) { bad++; } set('Saving ' + (done + bad) + '/' + items.length + '…'); }
    offBusy = false; set('Save offline');
    toast(bad ? done + ' of ' + items.length + ' saved. ' + bad + ' could not be fetched; check your connection and try again.' : 'All ' + items.length + ' songs are saved on this device. They will open without internet.');
  }
  async function handleSetlistLink() {
    const id = new URLSearchParams(location.search).get('setlist'); if (!id || !S.user || handleSetlistLink.done) return; handleSetlistLink.done = true; const f = fb();
    try {
      const sn = await f.getDoc(f.doc(f.db, SETLISTS, id)); if (!sn.exists()) throw Object.assign(new Error('nf'), { code: 'not-found' }); const d = sn.data();
      if (!(d.memberUids || []).includes(S.user.uid)) { if (!d.linkRole || d.linkRole === 'off') throw Object.assign(new Error('pd'), { code: 'permission-denied' }); await f.updateDoc(f.doc(f.db, SETLISTS, id), { ['members.' + S.user.uid]: { role: d.linkRole, name: uname(), email: C.cleanEmail(S.user.email) }, memberUids: f.arrayUnion(S.user.uid) }); }
      history.replaceState(null, '', location.pathname); L.open = id; L.doc = L.lists.find(x => x.id === id) || Object.assign({ id }, d); F.showView('set'); paintSet(); toast('Setlist opened');
    } catch (e) { history.replaceState(null, '', location.pathname); toast(/permission|not-found/.test(String(e.code)) ? 'You don’t have access to that setlist. Ask the owner to turn on link access.' : C.friendlyError(e)); }
  }

  /* ---------------------------------------------------------- link join (?song=) */
  async function handleLink() {
    const id = new URLSearchParams(location.search).get('song'); if (!id || !S.user || handleLink.done) return; handleLink.done = true; const f = fb();
    try {
      const sn = await f.getDoc(f.doc(f.db, SONGS, id)); if (!sn.exists()) throw Object.assign(new Error('nf'), { code: 'not-found' }); const d = sn.data(); let role = d.members && d.members[S.user.uid] ? d.members[S.user.uid].role : null;
      if (!role && d.linkRole && d.linkRole !== 'off') { await f.updateDoc(f.doc(f.db, SONGS, id), { ['members.' + S.user.uid]: { role: d.linkRole, name: uname(), email: C.cleanEmail(S.user.email) }, memberUids: f.arrayUnion(S.user.uid) }); role = d.linkRole; }
      if (!role) { const iv = await f.getDoc(f.doc(f.db, 'ccs_invites', C.cleanEmail(S.user.email) + '__' + id)); if (iv.exists()) { const x = iv.data(); await f.updateDoc(f.doc(f.db, SONGS, id), { ['members.' + S.user.uid]: { role: x.role, name: uname(), email: C.cleanEmail(S.user.email) }, memberUids: f.arrayUnion(S.user.uid) }); try { await f.deleteDoc(iv.ref || f.doc(f.db, 'ccs_invites', iv.id)); } catch (e) {} role = x.role; } }
      if (!role) throw Object.assign(new Error('no access'), { code: 'permission-denied' });
      history.replaceState(null, '', location.pathname); F.openCloud(id);
    } catch (e) { history.replaceState(null, '', location.pathname); toast(/permission/.test(String(e.code)) ? 'You don’t have access to that song yet. Ask the owner to invite ' + (S.user.email || 'you') + '.' : C.friendlyError(e)); }
  }
  window.addEventListener('ccsuser', () => { slSubscribe(); handleLink(); handleSetlistLink(); });

  Object.assign(F, { importSongs, makeThumb, addToSetlistSheet, libSheet, slEdit, slLists: () => L.lists, deleteSong, confirmSheet, mkSheet, addManySheet, gigClose, draftSheet, gigStart, libSheet, newSong: newSongSheet, lineSheet, barProps, onSetlistView: () => { paintSet(); }, gigOpen, youExtra, gigOn: false });
  if (S.user) { slSubscribe(); handleLink(); handleSetlistLink(); }
})();

/* open .ccs (and other chart) files handed to the installed app by the system */
(function () {
  if (!('launchQueue' in window)) return;
  window.launchQueue.setConsumer(async p => {
    if (!p || !p.files || !p.files.length) return;
    try { const files = []; for (const h of p.files) files.push(await h.getFile()); let t = document.getElementById('ioFile'); if (!t) { t = document.createElement('input'); t.type = 'file'; t.id = 'ioFile'; t.hidden = true; t.multiple = true; document.body.appendChild(t); } const dt = new DataTransfer(); files.forEach(f => dt.items.add(f)); t.files = dt.files; t.dispatchEvent(new Event('change', { bubbles: true })); } catch (err) {}
  });
})();

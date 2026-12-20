/* Chord Chart Studio · Facelift: library tools — select many, find duplicates and merge, smart folders */
(function () {
  'use strict';
  const F = window.__fl; if (!F) return; const { S, $, esc, openSheet, toast } = F; const C = F.C;
  const FK = 'ccs_folders';
  const lsGet = () => { try { const a = JSON.parse(localStorage.getItem(FK)); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const lsSet = a => { try { localStorage.setItem(FK, JSON.stringify(a.slice(0, 30))); } catch (e) {} };
  const SONGS = () => C.SONGS || 'ccs_songs';
  const mk = (id, cls) => F.mkSheet(id, cls);
  const mine = x => x.ownerUid === S.user.uid;
  const canEditSong = x => mine(x) || ['owner', 'editor'].includes(((x.members || {})[S.user.uid] || {}).role);
  const norm = s => String(s || '').toLowerCase().replace(/\(copy\)|\bcopy\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  /* ------------------------------------------------------------ rows */
  F.rowCls = x => S.bulk && S.bulk.has(x.id) ? ' sel' : '';
  F.rowArt = x => S.bulk ? '<span class="art chk' + (S.bulk.has(x.id) ? ' on' : '') + '"><i class="fas fa-' + (S.bulk.has(x.id) ? 'check' : 'circle') + '"></i></span>' : thumbArt(x);
  /* recently opened songs (this device) */
  const RK = 'ccs_recent'; const recent = () => { try { const a = JSON.parse(localStorage.getItem(RK)); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  let lastId = null; setInterval(() => { const c = S.cur; if (c && c.mode !== 'draft' && c.id && c.id !== lastId) { lastId = c.id; const a = recent().filter(x => x !== c.id); a.unshift(c.id); try { localStorage.setItem(RK, JSON.stringify(a.slice(0, 8))); } catch (e) {} } }, 1200);
  F.libPills = () => '';
  F.libFolders = () => { if (!S.user) return ''; const IMP = '<button class="pill" data-io="imp"><i class="fas fa-file-import"></i> Import</button>'; if (!S.songs.length) return '<div class="pill-row libtools">' + IMP + '</div>'; const fs = lsGet(); return '<div class="pill-row libtools">' + IMP + '<button class="pill" data-lib="select"' + (S.bulk ? ' style="display:none"' : '') + '><i class="fas fa-square-check"></i> Select</button><button class="pill" data-lib="dups"><i class="fas fa-clone"></i> Duplicates</button><button class="pill" data-lib="folders"><i class="fas fa-folder"></i> Folders</button></div>' + (function () { const r = recent().map(id => S.songs.find(x => x.id === id)).filter(Boolean).slice(0, 5); return r.length ? '<div class="tagrow foldrow recent"><span class="rl">Recent</span>' + r.map(x => '<button class="tagchip" data-song="' + esc(x.id) + '">' + esc((x.title || 'Untitled').slice(0, 22)) + '</button>').join('') + '</div>' : ''; })() + (fs.length ? '<div class="tagrow foldrow">' + fs.map(f => '<button class="tagchip fold' + (sameView(f) ? ' on' : '') + '" data-lib="fapply" data-id="' + esc(f.id) + '"><i class="fas fa-folder"></i> ' + esc(f.name) + '</button>').join('') + '</div>' : ''); };
  const viewOf = () => ({ q: S.query || '', tags: (S.tagSel || []).slice(), any: !!S.tagAny, filter: S.filter || 'all', sort: S.sort || 'recent' });
  const sameView = f => { const v = viewOf(); return f.q === v.q && f.any === v.any && f.filter === v.filter && f.sort === v.sort && (f.tags || []).join('|') === v.tags.join('|'); };
  const isDefault = v => !v.q && !v.tags.length && v.filter === 'all';

  /* ------------------------------------------------------------ select mode */
  function bar() {
    let b = document.getElementById('bulkBar');
    if (!S.bulk) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'bulkBar'; b.setAttribute('role', 'toolbar'); document.body.appendChild(b); }
    const n = S.bulk.size, sel = [...S.bulk].map(id => S.songs.find(x => x.id === id)).filter(Boolean);
    const ownAll = n > 0 && sel.every(mine);
    b.innerHTML = '<b>' + n + ' selected</b><span class="bb"><button data-lib="bsel"' + (n ? '' : ' disabled') + '><i class="fas fa-tag"></i><small>Tag</small></button><button data-lib="bset"' + (n ? '' : ' disabled') + '><i class="fas fa-list-ol"></i><small>Setlist</small></button><button data-lib="bdel"' + (ownAll ? '' : ' disabled') + ' class="dd"><i class="fas fa-trash"></i><small>Delete</small></button><button data-lib="ball"><i class="fas fa-check-double"></i><small>All</small></button><button data-lib="bdone" class="ok"><i class="fas fa-xmark"></i><small>Done</small></button></span>';
  }
  function setBulk(on) { S.bulk = on ? new Set() : null; F.paintLists(); bar(); }
  function toggle(id) { if (!S.bulk) return; S.bulk.has(id) ? S.bulk.delete(id) : S.bulk.add(id); F.paintLists(); bar(); }
  /* tapping a song while selecting must not open it */
  document.addEventListener('click', e => {
    if (!S.bulk) return; const t = e.target.closest && e.target.closest('[data-song]'); if (!t || t.closest('#sheetDup')) return;
    e.stopPropagation(); e.stopImmediatePropagation(); e.preventDefault(); toggle(t.dataset.song);
  }, true);
  setInterval(() => { const b = document.getElementById('bulkBar'); if (b) { const v = document.getElementById('v-lib'), l = document.getElementById('left'); b.style.display = ((v && v.offsetParent) || (l && l.offsetParent)) ? '' : 'none'; } if (S.bulk) { let ch = false; S.bulk.forEach(id => { if (!S.songs.find(x => x.id === id)) { S.bulk.delete(id); ch = true; } }); if (ch) { F.paintLists(); bar(); } } }, 1500);

  /* ------------------------------------------------------------ editing many songs */
  async function editContent(id, fn) {
    const f = C.fbx(); const ref = f.doc(f.db, SONGS(), id);
    await f.runTransaction(f.db, async tx => {
      const snap = await tx.get(ref); if (!snap.exists()) throw Object.assign(new Error('nf'), { code: 'not-found' });
      const d = snap.data(); let c = {}; try { c = JSON.parse(d.content); } catch (e) {}
      if (fn(c) === false) return;
      tx.update(ref, { content: JSON.stringify(c), title: c.title != null ? String(c.title).slice(0, 120) : d.title, artist: c.artist != null ? String(c.artist).slice(0, 120) : d.artist, key: c.key != null ? String(c.key) : d.key, rev: (d.rev || 0) + 1, updatedAt: f.serverTimestamp(), updatedBy: S.user.uid, updatedByName: S.user.displayName || S.user.email || 'Me' });
    });
  }
  let forced = null; const selIds = () => S.bulk ? [...S.bulk] : (forced || []);
  const cleanTag = t => String(t || '').trim().replace(/^#+/, '').replace(/\s+/g, ' ').slice(0, 24);
  function tagSheet() {
    const sel = selIds().map(id => S.songs.find(x => x.id === id)).filter(Boolean), el = mk('sheetBTag');
    const have = {}; sel.forEach(x => (x.tags || []).forEach(t => { const k = t.toLowerCase(); have[k] = have[k] || { t, n: 0 }; have[k].n++; }));
    const all = F.allTags();
    el.innerHTML = '<div class="grab"></div><h2>Tags for ' + sel.length + ' song' + (sel.length === 1 ? '' : 's') + '</h2><div class="form"><label>Add a tag to all of them</label><input class="fld" id="btNew" maxlength="24" placeholder="e.g. wedding" autocomplete="off" autocapitalize="none">' +
      (all.length ? '<div class="tagrow" style="padding:8px 0 0">' + all.slice(0, 20).map(o => '<button class="tagchip" data-lib="btpick" data-t="' + esc(o.t) + '">#' + esc(o.t) + '</button>').join('') + '</div>' : '') +
      (Object.keys(have).length ? '<label style="margin-top:12px">Remove a tag from all of them</label><div class="tagrow" style="padding:4px 0">' + Object.keys(have).map(k => '<button class="tagchip" data-lib="btrm" data-t="' + esc(have[k].t) + '">#' + esc(have[k].t) + '<small>' + have[k].n + '</small> ✕</button>').join('') + '</div>' : '') +
      '</div><div class="actions" style="grid-template-columns:1fr 1fr"><button data-lib="sclose"><span>Cancel</span></button><button class="p" data-lib="btadd"><span>Add tag</span></button></div>';
    openSheet('#sheetBTag');
  }
  async function bulkTag(tag, remove) {
    tag = cleanTag(tag); if (!tag) { toast('Type a tag first'); return; }
    const sel = selIds().map(id => S.songs.find(x => x.id === id)).filter(Boolean); let ok = 0, skip = 0, fail = 0;
    for (const x of sel) {
      if (!canEditSong(x)) { skip++; continue; }
      try { await editContent(x.id, c => { const t = Array.isArray(c.tags) ? c.tags.map(String) : []; const i = t.findIndex(y => y.toLowerCase() === tag.toLowerCase()); if (remove) { if (i < 0) return false; t.splice(i, 1); } else { if (i >= 0) return false; if (t.length >= 12) return false; t.push(tag); } c.tags = t; }); ok++; } catch (e) { fail++; }
    }
    forced = null; F.closeSheets(); toast((remove ? 'Removed from ' : 'Tagged ') + ok + (skip ? ' · ' + skip + ' not yours to edit' : '') + (fail ? ' · ' + fail + ' failed' : ''));
  }
  function bulkDelete() {
    const sel = [...S.bulk].map(id => S.songs.find(x => x.id === id)).filter(Boolean); if (!sel.length || !sel.every(mine)) return;
    F.confirmSheet('Delete ' + sel.length + ' song' + (sel.length === 1 ? '' : 's') + ' for everyone? A copy stays in your Bin on this device for 30 days.', 'Delete', async () => {
      let ok = 0, fail = 0; for (const x of sel) { try { await F.deleteSong(x.id); ok++; } catch (e) { fail++; } }
      S.bulk = new Set(); F.closeSheets(); toast('Deleted ' + ok + (fail ? ' · ' + fail + ' failed' : '')); F.paintLists(); bar();
    });
  }

  /* ------------------------------------------------------------ duplicates */
  function groups() {
    const m = {}; S.songs.forEach(x => { const k = norm(x.title) + '|' + norm(x.artist); if (!norm(x.title)) return; (m[k] = m[k] || []).push(x); });
    return Object.keys(m).map(k => m[k]).filter(g => g.length > 1);
  }
  const keepPick = {}; /* group index -> chosen id */
  function dupSheet() {
    const gs = groups(), el = mk('sheetDup', 'tall');
    el.innerHTML = '<div class="grab"></div><h2>Duplicates</h2>' + (gs.length ? '<div class="legend" style="padding:0 2px 8px">Songs with the same title and artist. Pick the one to keep. Merging adds the tags of the others to it, points your setlists at it, and deletes your extra copies. Songs someone else owns are never deleted.</div>' +
      gs.map((g, gi) => { g.sort((a, b) => (mine(b) - mine(a)) || (F.tsMs(b.updatedAt) - F.tsMs(a.updatedAt))); const pick = keepPick[gi] && g.find(x => x.id === keepPick[gi]) ? keepPick[gi] : g[0].id;
        return '<div class="card dupg"><h3>' + esc(g[0].title || 'Untitled') + (g[0].artist ? ' · ' + esc(g[0].artist) : '') + '</h3>' + g.map(x => '<label class="duprow"><input type="radio" name="dk' + gi + '" data-lib="dkeep" data-g="' + gi + '" data-id="' + esc(x.id) + '"' + (x.id === pick ? ' checked' : '') + '><span class="t"><b>' + (x.id === pick ? 'Keep' : 'Remove') + '</b><small>' + (mine(x) ? 'Yours' : 'Shared by ' + esc(x.ownerName || 'someone')) + ' · ' + esc(x.key || 'no key') + ' · ' + F.ago(x.updatedAt) + ((x.tags || []).length ? ' · #' + esc(x.tags.join(' #')) : '') + '</small></span></label>').join('') + '<button class="btn alt" data-lib="dmerge" data-g="' + gi + '">Merge into the one marked Keep</button></div>'; }).join('') : '<div class="empty-note">No duplicates found. 🎉</div>') + '<button class="btn" data-lib="sclose" style="margin-top:8px">Done</button>';
    el._gs = gs; openSheet('#sheetDup');
  }
  async function merge(gi) {
    const el = document.getElementById('sheetDup'), g = el && el._gs && el._gs[gi]; if (!g) return;
    const keepId = (el.querySelector('input[name="dk' + gi + '"]:checked') || {}).dataset && el.querySelector('input[name="dk' + gi + '"]:checked').dataset.id; const keep = g.find(x => x.id === keepId); if (!keep) return;
    const others = g.filter(x => x.id !== keepId);
    F.confirmSheet('Merge ' + g.length + ' copies into one? Your extra copies will be deleted.', 'Merge', async () => {
      let removed = 0, left = 0;
      try {
        const tags = []; g.forEach(x => (x.tags || []).forEach(t => { if (!tags.some(y => y.toLowerCase() === t.toLowerCase())) tags.push(t); }));
        if (canEditSong(keep) && tags.length > (keep.tags || []).length) await editContent(keepId, c => { const t = Array.isArray(c.tags) ? c.tags.map(String) : []; tags.forEach(x => { if (t.length < 12 && !t.some(y => y.toLowerCase() === x.toLowerCase())) t.push(x); }); c.tags = t; });
        for (const o of others) {
          for (const l of (F.slLists() || [])) { if (!(l.items || []).some(i => i.songId === o.id)) continue; if (!['owner', 'editor'].includes(((l.members || {})[S.user.uid] || {}).role)) continue; try { await F.slEdit(l.id, items => { const seen = new Set(); return items.map(i => i.songId === o.id ? Object.assign({}, i, { songId: keepId, title: keep.title || i.title, artist: keep.artist || i.artist, key: keep.key || i.key }) : i).filter(i => { if (i.songId !== keepId) return true; if (seen.has(i.songId)) return false; seen.add(i.songId); return true; }); }); } catch (e) {} }
          if (mine(o)) { try { await F.deleteSong(o.id); removed++; } catch (e) { left++; } } else left++;
        }
      } catch (e) { toast('Merge stopped: ' + (e.code || e.message || 'error')); return; }
      F.closeSheets(); toast('Merged · ' + removed + ' removed' + (left ? ' · ' + left + ' left (not yours)' : '')); setTimeout(() => { if (groups().length) dupSheet(); }, 600);
    });
  }

  /* ------------------------------------------------------------ smart folders */
  function foldSheet() {
    const fs = lsGet(), v = viewOf(), el = mk('sheetFold');
    el.innerHTML = '<div class="grab"></div><h2>Smart folders</h2><div class="legend" style="padding:0 2px 8px">A folder remembers a search, tags, filter and sort. Set up the library the way you want, then save it here.</div>' +
      (isDefault(v) ? '<div class="empty-note" style="padding:8px 0">Pick a tag, type a search or choose a filter first, then come back to save it.</div>' : '<div class="form"><label>Save the current view as</label><input class="fld" id="fdName" maxlength="30" placeholder="e.g. Wedding set" autocomplete="off" value="' + esc(v.tags.length ? v.tags.join(' + ') : v.q) + '"></div><button class="btn" data-lib="fsave">Save folder</button>') +
      (fs.length ? '<div class="card" style="margin-top:12px"><h3>Your folders</h3>' + fs.map(f => '<div class="rowline"><span class="grow"><b>' + esc(f.name) + '</b><small>' + esc([(f.tags || []).map(t => '#' + t).join(' '), f.q, f.filter !== 'all' ? f.filter : ''].filter(Boolean).join(' · ') || 'everything') + '</small></span><button class="mini-btn" data-lib="fapply" data-id="' + esc(f.id) + '">Open</button><button class="mini-btn" data-lib="fdel" data-id="' + esc(f.id) + '" aria-label="Delete folder ' + esc(f.name) + '">Delete</button></div>').join('') + '</div>' : '') + '<button class="btn alt" data-lib="sclose" style="margin-top:8px">Close</button>';
    openSheet('#sheetFold');
  }
  function applyFolder(id) {
    const f = lsGet().find(x => x.id === id); if (!f) return; if (sameView(f)) { Object.assign(S, { query: '', tagSel: [], tagAny: false, filter: 'all' }); } else Object.assign(S, { query: f.q || '', tagSel: (f.tags || []).slice(), tagAny: !!f.any, filter: f.filter || 'all', sort: f.sort || 'recent' });
    F.closeSheets(); F.paintLists(); if (F.showView) F.showView('lib');
  }

  /* ------------------------------------------------------------ clicks */
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-lib]'); if (!t) return; const k = t.dataset.lib; e.stopPropagation();
    switch (k) {
      case 'sw': runSwipe(t.dataset.a, t.dataset.id); setTimeout(() => F.paintLists(), 250); break;
      case 'swreset': [['swipeL', 'delete'], ['swipeR', 'setlist'], ['slL', 'remove'], ['slR', 'none'], ['stL', 'delete'], ['stR', 'none'], ['cmL', 'resolve'], ['cmR', 'none']].forEach(p => window.CCSSET.set(p[0], p[1])); if (S.view === 'you') $('#v-you').innerHTML = F.youHTML(); F.paintLists(); break;
      case 'syncnow': syncNow(true); break;
      case 'syncoff': { const m = sMeta(); m.off = !m.off; if (!m.off) m.dirty = true; sPut(m); if (S.view === 'you') $('#v-you').innerHTML = F.youHTML(); if (!m.off) syncNow(true); break; }
      case 'select': setBulk(true); toast('Tap songs to select them'); break;
      case 'bdone': setBulk(false); break;
      case 'ball': S.bulk = new Set((S.lastList || []).slice()); F.paintLists(); bar(); break;
      case 'bsel': if (S.bulk && S.bulk.size) tagSheet(); break;
      case 'bset': if (S.bulk && S.bulk.size) F.addManySheet(); break;
      case 'bdel': bulkDelete(); break;
      case 'btpick': { const i = document.getElementById('btNew'); if (i) i.value = t.dataset.t; break; }
      case 'btadd': bulkTag((document.getElementById('btNew') || {}).value, false); break;
      case 'btrm': bulkTag(t.dataset.t, true); break;
      case 'sclose': F.closeSheets(); break;
      case 'dups': dupSheet(); break;
      case 'dkeep': { const el = document.getElementById('sheetDup'); if (el) el.querySelectorAll('input[name="dk' + t.dataset.g + '"]').forEach(r => { const b = r.parentNode.querySelector('b'); if (b) b.textContent = r.checked ? 'Keep' : 'Remove'; keepPick[t.dataset.g] = (el.querySelector('input[name="dk' + t.dataset.g + '"]:checked') || {}).dataset ? el.querySelector('input[name="dk' + t.dataset.g + '"]:checked').dataset.id : null; }); break; }
      case 'dmerge': merge(+t.dataset.g); break;
      case 'folders': foldSheet(); break;
      case 'fsave': { const n = (document.getElementById('fdName') || {}).value || ''; const fs = lsGet(); fs.push(Object.assign({ id: 'f' + Date.now().toString(36), name: n.trim().slice(0, 30) || 'Folder' }, viewOf())); lsSet(fs); F.closeSheets(); F.paintLists(); toast('Folder saved'); break; }
      case 'fapply': applyFolder(t.dataset.id); break;
      case 'fdel': lsSet(lsGet().filter(x => x.id !== t.dataset.id)); F.paintLists(); foldSheet(); break;
    }
  }, true);
  /* ------------------------------------------------------------ diagnostics (for debugging on a real phone) */
  function report() {
    const n = navigator, c = n.connection || {}, q = s => { try { return matchMedia(s).matches; } catch (e) { return '?'; } };
    const L = ['Chord Chart Studio ' + F.VERSION, 'When: ' + new Date().toString(), 'User agent: ' + n.userAgent, 'Screen: ' + screen.width + 'x' + screen.height + ' · window ' + innerWidth + 'x' + innerHeight + ' · visual ' + (window.visualViewport ? Math.round(visualViewport.width) + 'x' + Math.round(visualViewport.height) : '?') + ' · pixel ratio ' + devicePixelRatio,
      'Installed app mode: ' + q('(display-mode: standalone)') + ' · dark: ' + q('(prefers-color-scheme: dark)') + ' · reduced motion: ' + q('(prefers-reduced-motion: reduce)') + ' · landscape: ' + q('(orientation: landscape)'),
      'Online: ' + n.onLine + ' · connection: ' + (c.effectiveType || '?') + ' · saveData: ' + (c.saveData || false), 'Touch points: ' + n.maxTouchPoints + ' · language: ' + n.language,
      'Features: audio ' + !!(window.AudioContext || window.webkitAudioContext) + ' · wake lock ' + ('wakeLock' in n) + ' · vibrate ' + ('vibrate' in n) + ' · clipboard ' + !!(n.clipboard) + ' · share ' + !!n.share + ' · service worker ' + ('serviceWorker' in n) + ' · MIDI ' + ('requestMIDIAccess' in n) + ' · IndexedDB ' + !!window.indexedDB,
      'Signed in: ' + !!S.user + ' · songs: ' + (S.songs || []).length + ' · open: ' + (S.cur ? S.cur.mode + ' ' + (S.cur.id || '') : 'none')];
    try { let used = 0; for (let i = 0; i < localStorage.length; i++) used += (localStorage.getItem(localStorage.key(i)) || '').length; L.push('Local storage: ' + localStorage.length + ' keys, about ' + Math.round(used / 1024) + ' KB'); } catch (e) { L.push('Local storage: blocked (' + e.name + ')'); }
    const log = window.__ccsLog || []; L.push('', 'Recent errors (' + log.length + '):'); (log.length ? log : ['none']).forEach(x => L.push('  ' + x)); return L.join('\n');
  }
  function diagSheet() {
    const el = mk('sheetDiag', 'tall'), r = report();
    el.innerHTML = '<div class="grab"></div><h2>Diagnostics</h2><div class="legend" style="padding:0 2px 8px">If something misbehaves on this phone, tap Copy report and paste it to Claude with a line on what you tapped.</div><pre id="dgPre" style="white-space:pre-wrap;word-break:break-word;font-size:12px;line-height:1.45;background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:10px;max-height:46vh;overflow:auto;user-select:text">' + esc(r) + '</pre>' +
      '<div class="actions" style="grid-template-columns:1fr 1fr;margin-top:8px"><button data-dg="copy"><span>Copy report</span></button><button data-dg="beep"><span>Test sound</span></button><button data-dg="buzz"><span>Test vibrate</span></button><button data-dg="clear"><span>Clear log</span></button></div><button class="btn alt" data-lib="sclose" style="margin-top:8px">Close</button>';
    openSheet('#sheetDiag');
  }
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-dg]'); if (!t) return; e.stopPropagation(); const k = t.dataset.dg;
    if (k === 'open') { F.closeSheets(); setTimeout(diagSheet, 150); }
    else if (k === 'copy') { const txt = report(); (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('Report copied'), () => { const p = document.getElementById('dgPre'); if (p) { const r = document.createRange(); r.selectNodeContents(p); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } toast('Select and copy the text'); }); }
    else if (k === 'beep') { try { const A = window.AudioContext || window.webkitAudioContext, a = new A(), o = a.createOscillator(), g = a.createGain(); o.connect(g); g.connect(a.destination); g.gain.value = .15; o.frequency.value = 440; o.start(); o.stop(a.currentTime + .4); toast('You should hear a tone'); } catch (x) { toast('Audio failed: ' + x.name); } }
    else if (k === 'buzz') { toast('vibrate' in navigator ? (navigator.vibrate(200) ? 'Buzzed' : 'Vibrate refused') : 'No vibrate on this browser'); }
    else if (k === 'clear') { (window.__ccsLog || []).length = 0; const p = document.getElementById('dgPre'); if (p) p.textContent = report(); }
  }, true);
  /* ------------------------------------------------------------ settings: grouped, collapsible */
  const SG = [
    ['play', 'guitar', 'Playing & editing', 'Chord typing, keypad, Tab, audio in Gig', ['Editing', 'Chord typing', 'Audio in Gig']],
    ['look', 'palette', 'Look', 'Chart style, theme, skin', ['Chart style', 'Appearance']],
    ['files', 'cloud', 'Files & storage', 'Google Drive, Bin, offline', ['Cloud files · Google Drive', 'Bin and offline']],
    ['ctl', 'sliders', 'Controls & devices', 'Top bar, swipe actions, MIDI, pedal', ['Top bar', 'Swipe actions', 'MIDI', 'Page-turner pedal (Gig mode)']],
    ['data', 'box-archive', 'Print, backup & setlists', 'Paper size, backup, smart setlists', ['Print & export', 'Backup', 'Smart setlists']],
    ['app', 'circle-info', 'App & help', 'Sync, install, diagnostics, version', ['Sync across devices', 'App & help']]
  ];
  const sgOpen = () => { try { return JSON.parse(localStorage.getItem('ccs_sgopen')) || {}; } catch (e) { return {}; } };
  F.groupSettings = function (h) {
    const box = document.createElement('div'); box.innerHTML = h + swSettingsCard() + syncCard(); const cards = [...box.children], by = {}, used = new Set();
    cards.forEach(c => { const t = (c.querySelector('h3') || {}).textContent; if (t) by[t.replace(/\s+/g, ' ').trim()] = c; });
    const op = sgOpen(); let out = by['Account'] ? by['Account'].outerHTML : ''; if (by['Account']) used.add(by['Account']);
    const grp = (id, ic, name, sub, titles) => { const cs = titles.map(t => by[t]).filter(Boolean); if (!cs.length) return ''; cs.forEach(c => used.add(c)); return '<details class="sg" data-g="' + id + '"' + (op[id] ? ' open' : '') + '><summary><i class="fas fa-' + ic + '"></i><span><b>' + name + '</b><small>' + sub + '</small></span><i class="fas fa-chevron-down chev"></i></summary>' + cs.map(c => c.outerHTML).join('') + '</details>'; };
    out += SG.map(g => grp(g[0], g[1], g[2], g[3], g[4])).join('');
    const rest = cards.filter(c => !used.has(c));
    if (rest.length) out += '<details class="sg" data-g="more"' + (op.more ? ' open' : '') + '><summary><i class="fas fa-ellipsis"></i><span><b>Other</b><small>More settings</small></span><i class="fas fa-chevron-down chev"></i></summary>' + rest.map(c => c.outerHTML).join('') + '</details>';
    return out;
  };
  document.addEventListener('toggle', e => { const d = e.target; if (!d || !d.classList || !d.classList.contains('sg')) return; const o = sgOpen(); if (d.open) o[d.dataset.g] = 1; else delete o[d.dataset.g]; try { localStorage.setItem('ccs_sgopen', JSON.stringify(o)); } catch (x) {} }, true);
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-goview]'); if (!t) return; e.stopPropagation(); F.closeSheets(); if (F.showView) F.showView(t.dataset.goview); }, true);
  /* ------------------------------------------------------------ thumbnails in the library */
  const CCSSET = () => (window.CCSSET && window.CCSSET.get()) || {};
  const TKEY = 'ccs_thumbs', TC = (() => { try { return JSON.parse(localStorage.getItem(TKEY)) || {}; } catch (e) { return {}; } })(); let tSave = 0;
  const tkey = x => (x.rev || 0) + '|' + (x.title || '').length + '|' + (CCSSET().style || '') + '|' + (CCSSET().paper || '');
  function thumbArt(x) { const t = TC[x.id]; return '<span class="art th" data-lth="' + esc(x.id) + '">' + (t && t[0] === tkey(x) ? '<img alt="" src="' + t[1] + '">' : '<span class="ltr">' + esc((x.title || '?')[0]) + '</span>') + '</span>'; }
  let tq = [], tBusy = false;
  function thumbScan() {
    document.querySelectorAll('[data-lth]').forEach(el => { if (el.querySelector('img') || el.dataset.tq) return; const id = el.dataset.lth, x = S.songs.find(s => s.id === id); if (!x || !x.content) return; const r = el.getBoundingClientRect(); if (r.bottom < -400 || r.top > innerHeight + 600 || !el.offsetParent) return; const t = TC[id]; if (t && t[0] === tkey(x)) { el.innerHTML = '<img alt="" src="' + t[1] + '">'; return; } el.dataset.tq = '1'; tq.push(id); });
    if (!tBusy) thumbRun();
  }
  async function thumbRun() {
    tBusy = true;
    while (tq.length) {
      const id = tq.shift(), x = S.songs.find(s => s.id === id); if (!x || !x.content || !window.CCSPDF) continue;
      try { const song = C.sanitizeSong(JSON.parse(x.content), C.getFreshSong); const url = song.pdfRef ? (F.scoreThumb ? await F.scoreThumb(song) : null) : F.makeThumb(song); if (url) { TC[id] = [tkey(x), url]; document.querySelectorAll('[data-lth="' + id + '"]').forEach(el => { el.innerHTML = '<img alt="" src="' + url + '">'; }); clearTimeout(tSave); tSave = setTimeout(() => { const ids = Object.keys(TC); if (ids.length > 70) ids.slice(0, ids.length - 70).forEach(k => delete TC[k]); try { localStorage.setItem(TKEY, JSON.stringify(TC)); } catch (e) { try { localStorage.removeItem(TKEY); } catch (z) {} } }, 1500); } } catch (e) {}
      document.querySelectorAll('[data-lth="' + id + '"]').forEach(el => { delete el.dataset.tq; });
      await new Promise(r => setTimeout(r, 25));
    }
    tBusy = false;
  }
  let tDeb = 0; const thumbSoon = () => { clearTimeout(tDeb); tDeb = setTimeout(thumbScan, 120); };
  new MutationObserver(thumbSoon).observe(document.querySelector('main') || document.body, { childList: true, subtree: true });
  document.addEventListener('scroll', thumbSoon, true);

  /* ------------------------------------------------------------ swipe actions on library songs (editable in Settings) */
  const ACT = { delete: ['Delete', 'trash', 'd'], options: ['Options', 'ellipsis', ''], setlist: ['Setlist', 'list-ol', 'g'], tag: ['Tag', 'tag', ''], duplicate: ['Duplicate', 'clone', ''], select: ['Select', 'square-check', 'n'], none: ['Nothing', 'ban', 'n'] };
  const ACT_LONG = { delete: 'Delete the song (asks first)', options: 'Open the options menu', setlist: 'Add to a setlist', tag: 'Add a tag', duplicate: 'Make a copy', select: 'Start selecting several', none: 'Nothing' };
  const actFor = (side, x) => { let a = CCSSET()[side === 'L' ? 'swipeL' : 'swipeR']; if (!ACT[a]) a = side === 'L' ? 'delete' : 'setlist'; if (a === 'delete' && !mine(x)) a = 'options'; return a; };
  const swBtn = (a, x) => a === 'none' ? '' : '<button class="' + ACT[a][2] + '" data-lib="sw" data-a="' + a + '" data-id="' + esc(x.id) + '"><i class="fas fa-' + ACT[a][1] + '"></i> ' + ACT[a][0] + '</button>';
  F.swBg = x => { const l = actFor('L', x), r = actFor('R', x); return (r !== 'none' ? '<div class="swbgl">' + swBtn(r, x) + '</div>' : '') + (l !== 'none' ? '<div class="swbg">' + swBtn(l, x) + '</div>' : ''); };
  async function runSwipe(a, id) {
    const x = S.songs.find(s => s.id === id); if (!x) return;
    if (a === 'delete') { if (!mine(x)) { F.libSheet(id); return; } F.confirmSheet('Delete “' + (x.title || 'Untitled') + '” for everyone? A copy stays in your Bin on this device for 30 days.', 'Delete', async () => { try { await F.deleteSong(id); F.closeSheets(); toast('Deleted'); } catch (e) { toast('Could not delete: ' + (e.code || e.message || 'error')); } }); }
    else if (a === 'options') F.libSheet(id);
    else if (a === 'setlist') F.addToSetlistSheet(id);
    else if (a === 'tag') { if (!canEditSong(x)) { toast('You cannot edit this song'); return; } forced = [id]; tagSheet(); }
    else if (a === 'duplicate') { try { const song = C.sanitizeSong(JSON.parse(x.content), C.getFreshSong); song.title = String(song.title || x.title || 'Untitled').slice(0, 110) + ' (copy)'; await F.createSong(song); toast('Copy made'); } catch (e) { toast('Could not copy: ' + (e.code || e.message || 'error')); } }
    else if (a === 'select') { setBulk(true); S.bulk.add(id); F.paintLists(); bar(); }
  }
  /* swipe actions for songs inside a setlist, the list of setlists, and comments */
  const btn = (cls, attrs, ic, label) => '<button class="' + cls + '" ' + attrs + '><i class="fas fa-' + ic + '"></i> ' + label + '</button>';
  const both = (l, r) => (r ? '<div class="swbgl">' + r + '</div>' : '') + (l ? '<div class="swbg">' + l + '</div>' : '');
  const CTX = {
    sl: { title: 'Songs inside a setlist', acts: { remove: 'Remove from the setlist', up: 'Move up', down: 'Move down', song: 'Open the song', none: 'Nothing' }, L: 'slL', R: 'slR' },
    st: { title: 'Your list of setlists', acts: { delete: 'Delete (or leave, if shared)', song: 'Open the setlist', rename: 'Rename', share: 'Share', none: 'Nothing' }, L: 'stL', R: 'stR' },
    cm: { title: 'Comments on a song', acts: { resolve: 'Resolve / reopen', jump: 'Jump to the bar', none: 'Nothing' }, L: 'cmL', R: 'cmR' }
  };
  const pick = (ctx, side) => { const k = CTX[ctx][side], v = CCSSET()[k]; return CTX[ctx].acts[v] ? v : { slL: 'remove', slR: 'none', stL: 'delete', stR: 'none', cmL: 'resolve', cmR: 'none' }[k]; };
  F.swSl = (it, d, ed) => { const mkb = a => a === 'none' || (!ed && a !== 'song') ? '' : a === 'remove' ? btn('d', 'data-sl="rm" data-id="' + esc(d.id) + '" data-item="' + esc(it.id) + '"', 'trash', 'Remove') : a === 'up' || a === 'down' ? btn('', 'data-sl="' + a + '" data-id="' + esc(d.id) + '" data-item="' + esc(it.id) + '"', 'arrow-' + a, a === 'up' ? 'Up' : 'Down') : btn('g', 'data-sl="song" data-sid="' + esc(it.songId) + '"', 'music', 'Open'); return both(mkb(pick('sl', 'L')), mkb(pick('sl', 'R'))); };
  F.swSets = l => { const own = l.ownerUid === S.user.uid, mkb = a => a === 'none' ? '' : a === 'delete' ? btn('d', 'data-sl="' + (own ? 'delete' : 'leave') + '" data-id="' + esc(l.id) + '"', 'trash', own ? 'Delete' : 'Leave') : a === 'song' ? btn('g', 'data-sl="open" data-id="' + esc(l.id) + '"', 'folder-open', 'Open') : a === 'rename' ? (own ? btn('', 'data-sl="rename" data-id="' + esc(l.id) + '"', 'pen', 'Rename') : '') : btn('', 'data-sl="share" data-id="' + esc(l.id) + '"', 'share-nodes', 'Share'); return both(mkb(pick('st', 'L')), mkb(pick('st', 'R'))); };
  F.swCmt = c => { const mkb = a => a === 'none' ? '' : a === 'resolve' ? btn('ok', 'data-nt="resolve" data-cid="' + esc(c.id) + '" data-v="' + (c.resolved ? '0' : '1') + '"', c.resolved ? 'rotate-left' : 'check', c.resolved ? 'Reopen' : 'Resolve') : (c.bid ? btn('', 'data-nt="jump" data-bid="' + esc(c.bid) + '"', 'location-dot', 'Jump') : ''); return both(mkb(pick('cm', 'L')), mkb(pick('cm', 'R'))); };
  function swSettingsCard() {
    const st = CCSSET(), opt = side => Object.keys(ACT).map(k => '<option value="' + k + '"' + ((side === 'L' ? st.swipeL : st.swipeR) === k ? ' selected' : '') + '>' + esc(ACT_LONG[k]) + '</option>').join('');
    return '<div class="card"><h3>Swipe actions</h3><div class="legend" style="padding:0 12px 6px">Choose what a swipe does. First, the songs in your Library. A long swipe runs the action straight away. Delete always asks first, and only works on your own songs (on others it opens the options).</div>' +
      '<div class="kv" style="align-items:flex-start;flex-direction:column;gap:6px"><span>Swipe left</span><select class="mi" data-swsel="swipeL" style="width:100%" aria-label="Swipe left action">' + opt('L') + '</select></div>' +
      '<div class="kv" style="align-items:flex-start;flex-direction:column;gap:6px"><span>Swipe right</span><select class="mi" data-swsel="swipeR" style="width:100%" aria-label="Swipe right action">' + opt('R') + '</select></div>' +
      Object.keys(CTX).map(k => { const cx = CTX[k], o = side => Object.keys(cx.acts).map(a => '<option value="' + a + '"' + (pick(k, side) === a ? ' selected' : '') + '>' + esc(cx.acts[a]) + '</option>').join(''); return '<div class="legend" style="padding:10px 12px 0;font-weight:700">' + cx.title + '</div><div class="kv" style="align-items:center;gap:8px"><span style="min-width:44px">Left</span><select class="mi" data-swsel="' + cx.L + '" style="flex:1" aria-label="' + cx.title + ' swipe left">' + o('L') + '</select></div><div class="kv" style="align-items:center;gap:8px"><span style="min-width:44px">Right</span><select class="mi" data-swsel="' + cx.R + '" style="flex:1" aria-label="' + cx.title + ' swipe right">' + o('R') + '</select></div>'; }).join('') +
      '<div class="kv"><span>Back to the defaults</span><button class="chip" data-lib="swreset">Reset</button></div></div>';
  }
  document.addEventListener('change', e => { const t = e.target; if (!t || !t.dataset || !t.dataset.swsel) return; window.CCSSET.set(t.dataset.swsel, t.value); if (S.view === 'you') $('#v-you').innerHTML = F.youHTML(); F.paintLists(); if (F.repaintSet) F.repaintSet(); });
  /* ------------------------------------------------------------ settings sync across devices
     Stores one small document per user, ccs_users/<uid>. It needs ONE Firestore rule (see FIRESTORE_RULES_NOTE.md).
     Until that rule exists the write is refused, the app says so in Settings, and everything keeps working locally. */
  const SYNCED = ['ccs_set', 'ccs_bar', 'ccs_folders', 'ccs_tuning', 'ccs_posjazz'], MK = 'ccs_sync';
  const sMeta = () => { try { return Object.assign({ ms: 0, dirty: false, off: false, st: '', at: 0 }, JSON.parse(localStorage.getItem(MK)) || {}); } catch (e) { return { ms: 0, dirty: false, off: false, st: '', at: 0 }; } };
  const sPut = m => { try { localStorage.setItem(MK, JSON.stringify(m)); } catch (e) {} };
  let applying = false, pushT = 0, busy = false;
  const rawSet = Storage.prototype.setItem, rawRem = Storage.prototype.removeItem;
  const touched = k => { if (applying || SYNCED.indexOf(k) < 0) return; const m = sMeta(); if (m.off) return; m.dirty = true; sPut(m); clearTimeout(pushT); pushT = setTimeout(syncNow, 3000); };
  Storage.prototype.setItem = function (k, v) { rawSet.call(this, k, v); if (this === window.localStorage) touched(k); };
  Storage.prototype.removeItem = function (k) { rawRem.call(this, k); if (this === window.localStorage) touched(k); };
  const snap = () => { const o = {}; SYNCED.forEach(k => { const v = localStorage.getItem(k); if (v != null) o[k] = v; }); return o; };
  async function syncNow(manual) {
    if (busy || !S.user) return; const m = sMeta(); if (m.off) return; busy = true;
    try {
      const f = C.fbx(), ref = f.doc(f.db, 'ccs_users', S.user.uid), s = await f.getDoc(ref), rd = s.exists() ? s.data() : null, rms = rd ? +rd.ms || 0 : 0;
      if (rd && rms > m.ms && !m.dirty) { /* another device changed things: take them */
        let o = {}; try { o = JSON.parse(rd.prefs || '{}'); } catch (e) {} applying = true; SYNCED.forEach(k => { if (o[k] != null) rawSet.call(localStorage, k, String(o[k])); else rawRem.call(localStorage, k); }); applying = false;
        const n = sMeta(); n.ms = rms; n.dirty = false; n.st = 'ok'; n.at = Date.now(); sPut(n);
        if (!sessionStorage.getItem('ccs_sync_reload')) { sessionStorage.setItem('ccs_sync_reload', '1'); location.reload(); return; }
      } else if (m.dirty || !rd) { /* we have newer settings, or nothing is stored yet */
        const ms = Date.now(); await f.setDoc(ref, { prefs: JSON.stringify(snap()), ms, updatedAt: f.serverTimestamp(), device: String(navigator.userAgent).slice(0, 80) }, { merge: true }); /* merge: the main app keeps its own mainPrefs in the same document */
        const n = sMeta(); n.ms = ms; n.dirty = false; n.st = 'ok'; n.at = Date.now(); sPut(n);
      } else { const n = sMeta(); n.st = 'ok'; n.at = Date.now(); sPut(n); }
      if (manual) toast('Settings are in sync');
    } catch (e) { const n = sMeta(); n.st = (e && e.code === 'permission-denied') ? 'rule' : 'err'; n.at = Date.now(); sPut(n); if (manual) toast(n.st === 'rule' ? 'The database rule for settings sync is not added yet' : 'Could not sync: ' + ((e && (e.code || e.message)) || 'error')); }
    busy = false; if (S.view === 'you') { const v = document.getElementById('v-you'); if (v && !document.activeElement.closest('#v-you select')) v.innerHTML = F.youHTML(); }
  }
  let lastU = null; setInterval(() => { const u = S.user && S.user.uid; if (u !== lastU) { lastU = u; if (u) setTimeout(syncNow, 1500); } }, 1500);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });
  window.addEventListener('online', () => syncNow());
  sessionStorage.removeItem('ccs_sync_reload_done');
  function syncCard() {
    const m = sMeta(), who = !!S.user; const ago = m.at ? F.ago(m.at) : '';
    const line = !who ? 'Sign in to sync your settings.' : m.off ? 'Off. This device keeps its own settings.' : m.st === 'rule' ? 'Waiting for one database rule. See FIRESTORE_RULES_NOTE.md. Your settings are kept on this device meanwhile.' : m.st === 'err' ? 'Could not reach the cloud. It will try again.' : m.st === 'ok' ? 'In sync · ' + ago : 'Not synced yet.';
    return '<div class="card"><h3>Sync across devices</h3><div class="kv"><span>Sync my settings</span><button class="chip" data-lib="syncoff">' + (m.off ? 'Off' : 'On') + '</button></div><div class="legend" style="padding:0 12px 6px">Theme, skin, top bar, folders, swipe actions, tuning and the other settings follow you to your other phones and iPads. Not synced: the panel position, thumbnails and drafts.</div><div class="kv"><span>' + esc(line) + '</span>' + (who && !m.off ? '<button class="chip" data-lib="syncnow">Sync now</button>' : '') + '</div></div>';
  }
  /* ------------------------------------------------------------ colour themes UI: presets + own accent + own background */
  const ACC = ['#2563eb', '#1e40af', '#7c3aed', '#c026d3', '#e11d48', '#ea580c', '#d97706', '#a8791c', '#16a34a', '#047857', '#0d9488', '#0891b2', '#475569', '#111827'];
  const BGS = [['#e1e9f7', 'Sky'], ['#e7defa', 'Lavender'], ['#efdcf3', 'Orchid'], ['#fbdfe6', 'Blush'], ['#f4e0d3', 'Clay'], ['#f6e8c8', 'Sand'], ['#f1e6c4', 'Ivory'], ['#dbebdc', 'Sage'], ['#d2ebe8', 'Mist'], ['#dfe3e9', 'Cloud'], ['#eef0f4', 'Light'], ['#ffffff', 'White']];
  F.themeUI = function () {
    const st = window.CCSSET.get(), r = window.CCSSET.resolve(st);
    const sw = (kind, h, lab) => '<button data-cc="' + kind + ':' + h + '" style="--sw:' + h + '" class="' + (r[kind === 'accent' ? 'accent' : 'bg'] === h ? 'on' : '') + '" aria-label="' + esc(lab) + '" aria-pressed="' + (r[kind === 'accent' ? 'accent' : 'bg'] === h) + '"></button>';
    const wheel = (kind, val) => '<label class="wheel" aria-label="Pick any colour"><input type="color" data-cw="' + kind + '" value="' + val + '"><span>Wheel</span></label>';
    const nm = r.custom ? 'Your own colours' : r.preset[1], open = LS_open();
    return '<details class="cdrop" data-cdrop="1"' + (open ? ' open' : '') + '><summary><i class="cdot" style="background:linear-gradient(135deg,' + r.accent + ' 0 50%,' + r.bg + ' 50% 100%)"></i><span>Colours</span><b>' + esc(nm) + '</b></summary>' +
      '<div class="kv skinrow"><span>Presets <small class="dim">one tap sets accent and background</small></span><span class="presets" role="group" aria-label="Colour presets">' +
      window.CCSSET.PRESETS.map(p => '<button data-cc="preset:' + p[0] + '" class="' + (!r.custom && r.preset[0] === p[0] ? 'on' : '') + '" aria-pressed="' + (!r.custom && r.preset[0] === p[0]) + '"><i style="background:linear-gradient(135deg,' + p[2] + ' 0 50%,' + p[3] + ' 50% 100%)"></i><b>' + p[1] + '</b></button>').join('') + '</span></div>' +
      '<div class="kv skinrow"><span>Accent colour <small class="dim">buttons, highlights, selected items</small></span><span class="skins" role="group" aria-label="Accent colour">' + ACC.map(h => sw('accent', h, 'Accent ' + h)).join('') + wheel('accent', r.accent) + '</span></div>' +
      '<div class="kv skinrow"><span>Background colour <small class="dim">dark mode uses a deep shade of it</small></span><span class="skins" role="group" aria-label="Background colour">' + BGS.map(b => sw('bg', b[0], b[1])).join('') + wheel('bg', r.bg) + '</span></div>' +
      '<div class="kv"><span>' + (r.custom ? 'Using your own colours' : 'Using the ' + esc(r.preset[1]) + ' preset') + '</span>' + (r.custom ? '<button class="chip" data-cc="reset:1">Back to preset</button>' : '') + '</div></details>';
  };
  const LS_open = () => { try { return localStorage.getItem('ccs_cdrop') === '1'; } catch (e) { return false; } };
  document.addEventListener('toggle', e => { const d = e.target; if (d && d.dataset && d.dataset.cdrop) { try { localStorage.setItem('ccs_cdrop', d.open ? '1' : '0'); } catch (x) {} } }, true);
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-cc]'); if (!b) return; const [k, v] = b.dataset.cc.split(':'), set = window.CCSSET.set;
    if (k === 'preset') { set('accent', ''); set('bgc', ''); set('skin', v); }
    else if (k === 'accent') set('accent', v); else if (k === 'bg') set('bgc', v);
    else if (k === 'reset') { set('accent', ''); set('bgc', ''); }
    if (S.view === 'you') $('#v-you').innerHTML = F.youHTML();
  });
  document.addEventListener('input', e => { const t = e.target; if (t && t.dataset && t.dataset.cw && window.CCSSET.HEX.test(t.value)) window.CCSSET.set(t.dataset.cw === 'accent' ? 'accent' : 'bgc', t.value.toLowerCase()); });
  document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.cw && S.view === 'you') $('#v-you').innerHTML = F.youHTML(); });
  F.__lib = { groups, norm, lsGet, lsSet, FK };
})();

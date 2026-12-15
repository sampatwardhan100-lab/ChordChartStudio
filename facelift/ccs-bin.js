/* Chord Chart Studio · Facelift: the app's Bin (deleted songs and score files stay here for 30 days) and the Offline card in Settings.
   Songs: a copy of the chart is kept on this device. Score files: the file moves to a "bin_" record in the same on-device store. */
(function () {
  'use strict';
  const F = window.__fl; if (!F || !F.score || !F.score.DB) return;
  const { S, toast, esc } = F; const DB = F.score.DB; const DAYS = 30, MS = DAYS * 864e5, SK = 'ccs_bin_songs';
  const getS = () => { try { const a = JSON.parse(localStorage.getItem(SK)); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const putS = a => { try { localStorage.setItem(SK, JSON.stringify(a.slice(0, 60))); } catch (e) { toast('The Bin is full on this device. Empty it to keep new items.'); } };
  const ago = t => { const d = Math.max(0, Math.round((Date.now() - t) / 864e5)); return d === 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago'; };
  const left = t => Math.max(0, DAYS - Math.floor((Date.now() - t) / 864e5));

  /* ---- songs ---- */
  async function addSong(id) {
    try {
      const f = window.ccsFb; if (!f || !id) return; const sn = await f.getDoc(f.doc(f.db, 'ccs_songs', id)); if (!sn.exists()) return; const d = sn.data();
      if (d.ownerUid && S.user && d.ownerUid !== S.user.uid) return; /* only your own songs go to the Bin */
      const a = getS().filter(x => x.id !== id); a.unshift({ id, title: d.title || 'Untitled', artist: d.artist || '', at: Date.now(), content: d.content }); putS(a);
    } catch (e) {}
  }
  async function restoreSong(id) {
    const x = getS().find(y => y.id === id); if (!x) return;
    try { const song = JSON.parse(x.content); await F.createSong(song); putS(getS().filter(y => y.id !== id)); toast('Restored “' + (x.title || 'song') + '” to your library (as a new copy; sharing is not restored)'); } catch (e) { toast('Could not restore: ' + (e && e.message || '')); }
  }

  /* ---- score files ---- */
  async function addScore(rec) {
    const id = rec.id, b = await DB.get('blobs', id), an = await DB.get('ann', 'fl_' + id); if (!b || !b.blob) return false;
    await DB.put('files', Object.assign({}, rec, { id: 'bin_' + id, origId: id, binnedAt: Date.now() })); await DB.put('blobs', { id: 'bin_' + id, blob: b.blob });
    if (an) await DB.put('ann', { id: 'bin_fl_' + id, pages: an.pages }); return true;
  }
  const binScores = async () => ((await DB.run('files', 'readonly', o => o.getAll())) || []).filter(r => r && /^bin_/.test(r.id)).sort((a, b) => b.binnedAt - a.binnedAt);
  async function dropScore(bid) { for (const [s, k] of [['files', bid], ['blobs', bid], ['ann', 'bin_fl_' + bid.slice(4)]]) { try { await DB.run(s, 'readwrite', o => o.delete(k)); } catch (e) {} } }
  async function restoreScore(bid) {
    const r = await DB.get('files', bid), b = await DB.get('blobs', bid), an = await DB.get('ann', 'bin_fl_' + bid.slice(4)); if (!r || !b) return;
    const rec = Object.assign({}, r, { id: r.origId }); delete rec.origId; delete rec.binnedAt; delete rec.syncAt;
    await DB.put('files', rec); await DB.put('blobs', { id: rec.id, blob: b.blob }); if (an) await DB.put('ann', { id: 'fl_' + rec.id, pages: an.pages });
    await dropScore(bid); try { if (F.drive && F.drive.state.on) await F.drive.afterAdd(rec); } catch (e) {} toast('File restored');
  }
  async function purgeScore(r) { try { if (F.drive && F.drive.state.on && r.drive) await F.drive.removeRemote(Object.assign({}, r, { id: r.origId })); } catch (e) {} await dropScore(r.id); }

  /* ---- 30-day clean-up ---- */
  async function sweep() {
    putS(getS().filter(x => Date.now() - x.at < MS));
    try { for (const r of await binScores()) if (Date.now() - r.binnedAt >= MS) await purgeScore(r); } catch (e) {}
  }
  setTimeout(sweep, 4000);

  /* ---- the Bin sheet ---- */
  async function sheet() {
    const sc = await binScores(), so = getS(); let el = document.getElementById('sheetBin'); if (!el) { el = F.mkSheet('sheetBin', 'tall'); }
    const row = (kind, id, title, sub) => '<div class="kv"><span>' + esc(title) + '<small class="dim" style="display:block;font-weight:500;font-size:11px">' + esc(sub) + '</small></span><span><button class="chip" data-bin="restore" data-k="' + kind + '" data-id="' + esc(id) + '">Restore</button> <button class="chip" data-bin="purge" data-k="' + kind + '" data-id="' + esc(id) + '" style="color:#d92d20">Delete</button></span></div>';
    el.innerHTML = '<div class="grab"></div><h2>Bin</h2><div class="legend" style="padding:0 2px 8px">Deleted songs and score files stay here for ' + DAYS + ' days, then go for good. The Bin lives on this device.</div>' +
      (so.length || sc.length ? so.map(x => row('s', x.id, x.title, 'Song · deleted ' + ago(x.at) + ' · ' + left(x.at) + ' days left')).join('') + sc.map(r => row('f', r.id, r.name || 'Score file', 'Score file · deleted ' + ago(r.binnedAt) + ' · ' + left(r.binnedAt) + ' days left' + (r.drive ? ' · Drive copy kept until deleted here' : ''))).join('') + '<button class="btn alt" data-bin="empty" style="margin-top:10px;color:#d92d20">Empty the Bin</button>' : '<div class="sc-msg" style="padding:24px;text-align:center;color:var(--ink2)">The Bin is empty.</div>') +
      '<button class="btn" data-bin="done" style="margin-top:8px">Done</button>';
    F.openSheet('#sheetBin');
  }

  /* ---- Offline card ---- */
  async function offState() {
    let sw = false, cached = 0; try { sw = !!(navigator.serviceWorker && navigator.serviceWorker.controller); const ks = await caches.keys(); for (const k of ks) cached += (await (await caches.open(k)).keys()).length; } catch (e) {}
    let files = 0; try { files = ((await DB.run('files', 'readonly', o => o.getAll())) || []).filter(r => r && !/^bin_/.test(r.id) && !r.fromShare).length; } catch (e) {}
    return { sw, cached, files, songs: (S.songs || []).length };
  }
  let OFF = null; const paintOff = async () => { OFF = await offState(); try { F.repaintYou && F.repaintYou(); } catch (e) {} };
  function card() {
    const nb = getS().length; const o = OFF;
    return '<div class="card" id="offCard"><h3>Bin and offline</h3>' +
      '<div class="kv"><span>Bin<small class="dim" style="display:block;font-weight:500;font-size:11px">Deleted songs and files, kept ' + DAYS + ' days</small></span><button class="chip" data-bin="open">Open' + (nb ? ' (' + nb + '+)' : '') + '</button></div>' +
      '<div class="kv"><span>Works offline<small class="dim" style="display:block;font-weight:500;font-size:11px">' + (o ? (o.sw ? 'App is saved on this device' : 'App copy not saved yet (reload once while online)') + ' · ' + o.songs + ' songs in your library · ' + o.files + ' score files on this device' : 'Checking…') + '</small></span><button class="chip" data-bin="check">Refresh</button></div>' +
      '<div class="kv"><span>Save everything for offline<small class="dim" style="display:block;font-weight:500;font-size:11px">Downloads every score file from Google Drive to this device and updates the app copy</small></span><button class="chip" data-bin="offline">Save now</button></div></div>';
  }
  const prevSet = F.settingsHTML; F.settingsHTML = function () { if (!OFF) paintOff(); return (prevSet ? prevSet() : '') + card(); };
  async function saveOffline() {
    toast('Saving for offline…'); let got = 0, fails = 0;
    try { for (const n of ['vendor/pdf.min.mjs', 'vendor/pdf.worker.min.mjs', 'index.html']) { try { await fetch(n, { cache: 'reload' }); } catch (e) {} } } catch (e) {}
    try {
      const f = window.ccsFb, u = f && f.auth && f.auth.currentUser;
      if (u && F.drive && F.drive.state.on) {
        const snap = await f.getDocs(f.query(f.collection(f.db, 'ccs_scoremeta'), f.where('ownerUid', '==', u.uid)));
        const ids = []; snap.forEach(d => { const x = d.data(); if (x && x.fileId && x.drive) ids.push(x.fileId); });
        for (const id of ids) { const had = await DB.get('blobs', id); if (had && had.blob) continue; try { if (await F.drive.restore(id)) got++; else fails++; } catch (e) { fails++; } }
      }
    } catch (e) { fails++; }
    toast('Saved for offline' + (got ? ' · ' + got + ' file' + (got === 1 ? '' : 's') + ' downloaded' : '') + (fails ? ' · ' + fails + ' not available' : '')); paintOff();
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('[data-bin]'); if (!b) return; e.stopPropagation(); const k = b.dataset.bin;
    if (k === 'open') sheet(); else if (k === 'done') F.closeSheets(); else if (k === 'check') paintOff(); else if (k === 'offline') saveOffline();
    else if (k === 'restore') { if (b.dataset.k === 's') await restoreSong(b.dataset.id); else await restoreScore(b.dataset.id); sheet(); }
    else if (k === 'purge') { if (!confirm('Delete this for good?')) return; if (b.dataset.k === 's') putS(getS().filter(x => x.id !== b.dataset.id)); else { const r = await DB.get('files', b.dataset.id); if (r) await purgeScore(r); } sheet(); }
    else if (k === 'empty') { if (!confirm('Empty the Bin? This cannot be undone.')) return; putS([]); for (const r of await binScores()) await purgeScore(r); sheet(); }
  }, true);
  F.bin = { addSong, addScore, sheet, restoreSong, restoreScore };
})();

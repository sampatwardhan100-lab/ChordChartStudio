/* Chord Chart Studio facelift: Google Drive storage for PDF and picture scores.
   - Your own devices: the file goes into a hidden app folder in YOUR Drive (drive.appdata); the score's details and pencil marks
     go to Firebase (collection ccs_scoremeta), so a second device can rebuild the score.
   - Band: "Share file with band" puts a copy in a "Chord Chart Studio" folder (drive.file) with link access and stores its id on
     the song (pdfRef.share). Anyone who opens that song downloads the file with the public API key, no Google login needed.
   Everything stays behind a small provider (token, upload, fetchBlob) so another store can be added later. */
(function () {
  'use strict';
  const F = window.__fl; if (!F || !F.score || !F.score.DB) return;
  const { S, toast, esc } = F; const DB = F.score.DB;
  const CFG = {
    clientId: '392215082817-n6j0i66mmm2u62ot95ve9tqkjlqoanjc.apps.googleusercontent.com',
    apiKey: 'AIzaSyAHFgLZJ6WWrH1Tw5-o7XegZSe991BQszI',
    scope: 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.appdata'
  };
  const API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files', MET = 'ccs_scoremeta';
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const D = { on: ls.get('ccs_drive') === '1', tok: '', exp: 0, busy: false, msg: '', needs: false, folder: '', last: +ls.get('ccs_drive_last') || 0, warned: false };
  const shareMap = {};
  const fb = () => window.ccsFb;
  const uid = () => { const f = fb(); return f && f.auth && f.auth.currentUser ? f.auth.currentUser.uid : null; };
  const ready = () => !!(D.on && uid() && fb() && fb().setDoc);
  const repaint = () => { try { F.repaintYou && F.repaintYou(); } catch (e) {} };

  /* ---------- Google sign-in (token only, no server) ---------- */
  let gis = null;
  const loadGis = () => gis || (gis = new Promise((res, rej) => {
    if (window.google && window.google.accounts && window.google.accounts.oauth2) return res();
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => (window.google && window.google.accounts ? res() : (gis = null, rej(new Error('Google sign-in did not load'))));
    s.onerror = () => { gis = null; rej(new Error('Can’t reach Google right now')); }; document.head.appendChild(s);
  }));
  async function token(interactive) {
    if (D.tok && Date.now() < D.exp - 60000) return D.tok;
    await loadGis();
    return new Promise((res, rej) => {
      const tc = window.google.accounts.oauth2.initTokenClient({
        client_id: CFG.clientId, scope: CFG.scope,
        callback: r => { if (r && r.access_token) { D.tok = r.access_token; D.exp = Date.now() + (r.expires_in || 3600) * 1000; D.needs = false; D.warned = false; D.silentFail = 0; { const x = document.getElementById('drvBar'); if (x) x.remove(); } res(D.tok); } else { D.needs = true; rej(new Error((r && (r.error_description || r.error)) || 'Google said no')); } },
        error_callback: e => { D.needs = true; rej(new Error((e && (e.message || e.type)) || 'Google sign-in was closed')); }
      });
      tc.requestAccessToken({ prompt: interactive ? '' : 'none' });
    });
  }
  async function gfetch(url, opt, interactive) {
    const t = await token(interactive); opt = opt || {};
    const r = await fetch(url, Object.assign({}, opt, { headers: Object.assign({ Authorization: 'Bearer ' + t }, opt.headers || {}) }));
    if (r.status === 401) { D.tok = ''; D.needs = true; throw new Error('Google sign-in expired'); }
    if (!r.ok) throw new Error('Drive said ' + r.status);
    return r;
  }

  /* ---------- Drive provider ---------- */
  async function upload(blob, name, parent, interactive) {
    const meta = { name, parents: [parent] }, type = blob.type || 'application/octet-stream';
    if (blob.size <= 4 * 1024 * 1024) {
      const b = 'ccsb' + Date.now().toString(36);
      const body = new Blob(['--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n', JSON.stringify(meta), '\r\n--' + b + '\r\nContent-Type: ' + type + '\r\n\r\n', blob, '\r\n--' + b + '--']);
      const r = await gfetch(UP + '?uploadType=multipart&fields=id', { method: 'POST', body, headers: { 'Content-Type': 'multipart/related; boundary=' + b } }, interactive);
      return (await r.json()).id;
    }
    const s = await gfetch(UP + '?uploadType=resumable&fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': type }, body: JSON.stringify(meta) }, interactive);
    const loc = s.headers.get('Location'); if (!loc) throw new Error('Drive gave no upload address');
    const r = await fetch(loc, { method: 'PUT', headers: { 'Content-Type': type }, body: blob }); if (!r.ok) throw new Error('Drive said ' + r.status);
    return (await r.json()).id;
  }
  async function bandFolder(interactive) {
    if (D.folder) return D.folder;
    const q = encodeURIComponent("name='Chord Chart Studio' and mimeType='application/vnd.google-apps.folder' and trashed=false");
    const r = await (await gfetch(API + '?q=' + q + '&fields=files(id)&spaces=drive', {}, interactive)).json();
    if (r.files && r.files[0]) return (D.folder = r.files[0].id);
    const c = await (await gfetch(API + '?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Chord Chart Studio', mimeType: 'application/vnd.google-apps.folder' }) }, interactive)).json();
    return (D.folder = c.id);
  }
  async function fetchBlob(id, pub, type) {
    const r = pub ? await fetch(API + '/' + id + '?alt=media&key=' + CFG.apiKey) : await gfetch(API + '/' + id + '?alt=media', {}, false);
    if (!r.ok) throw new Error('Drive said ' + r.status);
    const b = await r.blob(); return type && !b.type ? new Blob([b], { type }) : b;
  }

  /* ---------- keeping scores in step ---------- */
  const mid = id => uid() + '_' + id, aid = id => uid() + '_' + id + '_a';
  const plain = rec => { const o = Object.assign({}, rec); delete o.dirty; return o; };
  async function pushMeta(rec) { const f = fb(); await f.setDoc(f.doc(f.db, MET, mid(rec.id)), { ownerUid: uid(), fileId: rec.id, drive: rec.drive, updatedAt: Date.now(), rec: JSON.stringify(plain(rec)) }); }
  async function pushAnn(id) {
    const f = fb(), a = await DB.get('ann', 'fl_' + id), json = JSON.stringify((a && a.pages) || {});
    if (json.length > 900000) { toast('The pencil marks on one score are too big to sync'); return; }
    await f.setDoc(f.doc(f.db, MET, aid(id)), { ownerUid: uid(), fileId: id, ann: json, updatedAt: Date.now() });
  }
  async function pushFile(rec, interactive) {
    if (!rec.drive) { const b = await DB.get('blobs', rec.id); if (!b || !b.blob) return; rec.drive = await upload(b.blob, rec.name || 'score', 'appDataFolder', interactive); }
    await pushMeta(rec); await pushAnn(rec.id); rec.syncAt = Date.now(); delete rec.dirty; await DB.put('files', rec);
  }
  const fail = (e, rec) => {
    D.msg = 'Not synced: ' + (e && e.message ? e.message : 'unknown error'); if (rec) { rec.dirty = Date.now(); DB.put('files', rec).catch(() => {}); }
    if (!D.warned) { D.warned = true; toast(D.needs ? 'Google Drive needs you to reconnect (Settings, Cloud files)' : D.msg); } repaint();
  };
  const timers = {};
  const later = (k, fn, ms) => { clearTimeout(timers[k]); timers[k] = setTimeout(fn, ms); };
  async function recOf(id) { return DB.get('files', id); }
  async function afterAdd(rec) { if (!ready()) return; try { await pushFile(rec, true); D.msg = 'Saved to Google Drive'; repaint(); } catch (e) { fail(e, rec); } }
  async function recChanged(rec) { if (!rec || rec.fromShare) return; rec.dirty = Date.now(); later('r' + rec.id, async () => { if (!ready()) return; try { await pushFile(rec, false); } catch (e) { fail(e, rec); } }, 1500); }
  async function annChanged(id) { later('a' + id, async () => { if (!ready()) return; try { const rec = await recOf(id); if (!rec || rec.fromShare) return; if (!rec.drive) await pushFile(rec, false); else await pushAnn(id); } catch (e) { fail(e); } }, 1500); }

  async function syncAll(manual) {
    if (D.busy) return;
    if (!ready()) { if (manual) toast(uid() ? 'Connect Google Drive first' : 'Sign in to Chord Chart Studio first'); return; }
    D.busy = true; D.msg = 'Syncing…'; repaint(); let up = 0, down = 0;
    try {
      await token(!!manual);
      const f = fb(), snap = await f.getDocs(f.query(f.collection(f.db, MET), f.where('ownerUid', '==', uid()))), remote = {}; snap.forEach(d => { remote[d.id] = d.data(); });
      const local = ((await DB.run('files', 'readonly', o => o.getAll())) || []).filter(r => r && r.id && !r.fromShare && !/^bin_/.test(r.id));
      for (const rec of local) {
        const m = remote[mid(rec.id)];
        if (!rec.drive || !m) { await pushFile(rec, !!manual); up++; }
        else if (rec.dirty && rec.dirty > (rec.syncAt || 0)) { await pushFile(rec, !!manual); up++; }
        else if (m.updatedAt > (rec.syncAt || 0) + 1000) {
          const r = JSON.parse(m.rec); r.syncAt = Date.now(); await DB.put('files', r);
          const am = remote[aid(rec.id)]; if (am && am.ann) await DB.put('ann', { id: 'fl_' + rec.id, pages: JSON.parse(am.ann) }); down++;
        }
      }
      const known = new Set(local.map(r => mid(r.id))); const waiting = Object.keys(remote).filter(k => !/_a$/.test(k) && !known.has(k)).length;
      D.last = Date.now(); ls.set('ccs_drive_last', String(D.last)); D.warned = false;
      D.msg = 'Up to date' + (up ? ' · sent ' + up : '') + (down ? ' · updated ' + down : '') + (waiting ? ' · ' + waiting + ' more on Drive (they download when you open them)' : '');
    } catch (e) { fail(e); } finally { D.busy = false; repaint(); }
  }

  /* a score that is not on this device: get it from Drive (own copy) or from the band's shared link */
  async function restore(id) {
    const sh = shareMap[id];
    if (sh) {
      const kind = /\.(jpe?g|png|webp|gif|bmp)$/i.test(sh.name || '') ? 'image' : 'pdf', blob = await fetchBlob(sh.drive, true, kind === 'pdf' ? 'application/pdf' : '');
      const rec = { id, name: sh.name || 'score', kind, pages: sh.pages || 1, size: blob.size, added: Date.now(), meta: { title: String(sh.name || 'Score').replace(/\.[^.]+$/, ''), composer: '', key: '', tags: '' }, bookmarks: [], fromShare: true, shareDrive: sh.drive };
      await DB.put('blobs', { id, blob }); await DB.put('files', rec); return true;
    }
    if (!ready()) return false;
    const f = fb(), m = await f.getDoc(f.doc(f.db, MET, mid(id))); if (!m.exists()) return false;
    const md = m.data(), rec = JSON.parse(md.rec); await token(false);
    const blob = await fetchBlob(md.drive, false, rec.kind === 'pdf' ? 'application/pdf' : '');
    await DB.put('blobs', { id, blob }); rec.syncAt = Date.now(); await DB.put('files', rec);
    const a = await f.getDoc(f.doc(f.db, MET, aid(id))); if (a.exists() && a.data().ann) await DB.put('ann', { id: 'fl_' + id, pages: JSON.parse(a.data().ann) });
    return true;
  }
  function noteShare(ref) { if (ref && ref.share && ref.share.id) shareMap[ref.id] = { drive: ref.share.id, name: ref.name, pages: ref.pages }; }
  const hint = () => (D.on ? (D.needs ? ' Reconnect Google Drive in Settings, then open it again.' : '') : ' Turn on Google Drive in Settings, Cloud files, to get your scores on every device.');

  /* ---------- band sharing ---------- */
  async function shareFile() {
    const s = S.cur && S.cur.song, ref = s && s.pdfRef; if (!ref) return;
    try {
      toast('Uploading to Google Drive…'); const b = await DB.get('blobs', ref.id); if (!b || !b.blob) { toast('This file is not on this device'); return; }
      const folder = await bandFolder(true), id = await upload(b.blob, ref.name || 'score', folder, true);
      await gfetch(API + '/' + id + '/permissions?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'reader', type: 'anyone' }) }, true);
      F.mutate(x => { if (x.pdfRef) x.pdfRef.share = { id, at: Date.now() }; });
      toast('Shared. Bandmates who open this song get the file.');
    } catch (e) { toast('Could not share: ' + (e && e.message || 'try again')); }
  }
  async function unshareFile() {
    const s = S.cur && S.cur.song, sh = s && s.pdfRef && s.pdfRef.share; if (!sh) return;
    try { await gfetch(API + '/' + sh.id + '/permissions/anyoneWithLink', { method: 'DELETE' }, true); } catch (e) { toast('Link not removed in Drive: ' + (e && e.message || '')); }
    F.mutate(x => { if (x.pdfRef) delete x.pdfRef.share; }); toast('Sharing stopped');
  }
  const shareHTML = ref => {
    if (!F.canEdit || !F.canEdit() || !ref) return '';
    return '<div class="legend" style="padding:10px 2px 2px"><b>Band access</b><br>' + (ref.share
      ? 'The file is shared. Anyone who opens this song gets it on their device. <button data-dr="unshare" style="font-weight:800;color:var(--accent)">Stop sharing</button>'
      : 'Put the file on Google Drive so bandmates who open this song get it too. Anyone holding the song’s link data can open the file. <button data-dr="share" style="font-weight:800;color:var(--accent)">Share file with band</button>') + '</div>';
  };

  /* ---------- Settings card ---------- */
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
  function card() {
    let h = '<div class="card" id="driveCard"><h3>Cloud files · Google Drive</h3>';
    if (!D.on) h += '<div class="legend" style="padding:0 12px 6px">Keep PDF and picture scores on your own Google Drive so they show up on all your devices. Charts and pencil marks sync through your account as usual. Nothing is shared with anyone unless you press Share on a score.</div><div class="kv"><span>Not connected</span><button class="chip" data-dr="connect">Connect Google Drive</button></div>';
    else h += '<div class="kv"><span>' + (D.needs ? 'Needs reconnecting' : 'Connected') + '</span><span>' + (D.needs ? '<button class="chip" data-dr="connect">Reconnect</button>' : '<button class="chip" data-dr="sync"' + (D.busy ? ' disabled' : '') + '>' + (D.busy ? 'Syncing…' : 'Sync now') + '</button>') + ' <button class="chip" data-dr="off">Disconnect</button></span></div>' +
      '<div class="legend" style="padding:0 12px 8px">' + esc(D.msg || (D.last ? 'Last synced ' + ago(D.last) : 'Nothing synced yet')) + (uid() ? '' : ' · Sign in to Chord Chart Studio to sync') + '</div>';
    return h + '</div>';
  }
  const prevSet = F.settingsHTML; F.settingsHTML = function () { return (prevSet ? prevSet() : '') + card(); };
  async function connect() {
    try { await token(true); D.on = true; ls.set('ccs_drive', '1'); D.msg = ''; D.warned = false; repaint(); toast('Google Drive connected'); syncAll(true); }
    catch (e) { toast('Not connected: ' + (e && e.message || 'try again')); repaint(); }
  }
  function disconnect() {
    try { if (D.tok && window.google && window.google.accounts) window.google.accounts.oauth2.revoke(D.tok, () => {}); } catch (e) {}
    D.on = false; D.tok = ''; D.exp = 0; D.needs = false; D.msg = ''; ls.set('ccs_drive', '0'); repaint(); toast('Disconnected. Files already on Drive stay there.');
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-dr]'); if (!b) return; e.stopPropagation(); const k = b.dataset.dr;
    if (k === 'connect') connect(); else if (k === 'off') disconnect(); else if (k === 'sync') syncAll(true); else if (k === 'share') shareFile(); else if (k === 'unshare') unshareFile();
  }, true);

  /* automatic sync: once signed in, and when the app comes back to the front */
  let tries = 0; const iv = setInterval(() => { if (ready()) { clearInterval(iv); setTimeout(() => syncAll(false), 1500); } else if (++tries > 40) clearInterval(iv); }, 1500);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ready() && Date.now() - D.last > 5 * 60000) syncAll(false); });

  /* keep the Google sign-in alive: refresh quietly before it runs out, and when that is not possible show a one-tap reconnect bar */
  async function reconnect() {
    try { await token(true); D.needs = false; D.warned = false; repaint(); toast('Google Drive reconnected'); syncAll(true); } catch (e) { toast('Could not reconnect: ' + (e && e.message || 'cancelled')); }
  }
  function drvBar() {
    let el = document.getElementById('drvBar'); const live = !!D.tok && Date.now() < D.exp - 30000; if (live) D.needs = false; const show = !!(D.on && D.needs && !live && uid());
    if (!show) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'drvBar'; el.innerHTML = '<span>Google Drive paused, sign-in expired.</span><button type="button">Reconnect</button>'; el.querySelector('button').addEventListener('click', reconnect); document.body.appendChild(el); }
  }
  setInterval(() => {
    drvBar();
    if (document.visibilityState === 'visible' && ready() && !D.busy && D.tok && Date.now() > D.exp - 8 * 60000 && Date.now() - (D.silentAt || 0) > 120000) { D.silentAt = Date.now(); token(false).catch(() => { if (Date.now() >= D.exp - 30000) D.needs = true; }); }
  }, 20000);
  /* delete a file's copy on Drive (to the Drive bin) and its sync records */
  async function removeRemote(rec) {
    if (!ready() || !rec || rec.fromShare) return;
    try { if (rec.drive) await gfetch(API + '/' + rec.drive, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) }, true); } catch (e) { toast('Drive copy not removed: ' + (e && e.message || '')); }
    try { const f = fb(); await f.deleteDoc(f.doc(f.db, MET, mid(rec.id))); await f.deleteDoc(f.doc(f.db, MET, aid(rec.id))); } catch (e) {}
  }
  async function removeMeta(rec) { try { const f = fb(); await f.deleteDoc(f.doc(f.db, MET, mid(rec.id))); await f.deleteDoc(f.doc(f.db, MET, aid(rec.id))); } catch (e) {} }
  F.drive = { removeMeta, removeRemote, reconnect, afterAdd, recChanged, annChanged, restore, noteShare, hint, shareHTML, shareFile, unshareFile, syncAll, connect, state: D, upload, fetchBlob, token };
})();

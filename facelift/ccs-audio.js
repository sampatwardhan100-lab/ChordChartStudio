/* Chord Chart Studio facelift: practice audio (backing track / recording) with speed, A-B loop and pitch.
   Files live on this device (IndexedDB ccs_audio_v1, same as Classic); the track list travels with the song (song.audio). */
(function () {
  'use strict';
  const F = window.__fl; if (!F) return;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], esc = F.esc;
  const MAX = 120 * 1024 * 1024;
  /* ---- storage ---- */
  const db = () => new Promise((res, rej) => { try { const r = indexedDB.open('ccs_audio_v1', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } });
  const put = async (id, blob) => { const d = await db(); return new Promise((res, rej) => { const tx = d.transaction('files', 'readwrite'); tx.objectStore('files').put(blob, id); tx.oncomplete = () => res(true); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error || new Error('quota')); }); };
  const get = async id => { try { const d = await db(); return await new Promise((res, rej) => { const q = d.transaction('files').objectStore('files').get(id); q.onsuccess = () => res(q.result || null); q.onerror = () => rej(q.error); }); } catch (e) { return null; } };
  const del = async id => { try { const d = await db(); await new Promise(res => { const tx = d.transaction('files', 'readwrite'); tx.objectStore('files').delete(id); tx.oncomplete = res; tx.onerror = res; }); } catch (e) {} };
  const fmt = s => { if (!isFinite(s) || s < 0) s = 0; return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); };
  /* ---- pitch: resample offline, player restores the tempo with its pitch-preserving stretch ---- */
  function encWav(ab) {
    const ch = ab.numberOfChannels, n = ab.length, out = new Uint8Array(44 + n * ch * 2), o = new DataView(out.buffer), w = (a, s) => { for (let i = 0; i < 4; i++) out[a + i] = s.charCodeAt(i); };
    w(0, 'RIFF'); o.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVE'); w(12, 'fmt '); o.setUint32(16, 16, true); o.setUint16(20, 1, true); o.setUint16(22, ch, true); o.setUint32(24, ab.sampleRate, true); o.setUint32(28, ab.sampleRate * ch * 2, true); o.setUint16(32, ch * 2, true); o.setUint16(34, 16, true); w(36, 'data'); o.setUint32(40, n * ch * 2, true);
    const d = []; for (let c = 0; c < ch; c++) d.push(ab.getChannelData(c)); let p = 44;
    for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, d[c][i])); o.setInt16(p, v < 0 ? v * 32768 : v * 32767, true); p += 2; }
    return new Blob([out], { type: 'audio/wav' });
  }
  async function pitchRender(blob, semis) {
    const AC = window.AudioContext || window.webkitAudioContext, ctx = new AC(); let ab;
    try { ab = await ctx.decodeAudioData(await blob.arrayBuffer()); } finally { try { ctx.close(); } catch (e) {} }
    if (ab.duration > 20 * 60) throw new Error('too-long');
    const pr = Math.pow(2, semis / 12), OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, off = new OAC(ab.numberOfChannels, Math.max(1, Math.ceil(ab.length / pr)), ab.sampleRate), src = off.createBufferSource();
    src.buffer = ab; src.playbackRate.value = pr; src.connect(off.destination); src.start(0); return encWav(await off.startRendering());
  }
  /* ---- state ---- */
  const A = { sel: null, el: null, url: null, speed: 1, busy: '', msg: '', missing: false, loopOn: true, tick: 0 };
  const song = () => F.S && F.S.cur && F.S.cur.song;
  const tracks = () => (song() && Array.isArray(song().audio)) ? song().audio : [];
  const track = () => tracks().find(t => t.id === A.sel) || null;
  const canEd = () => F.canEdit && F.canEdit();
  function patch(id, p) { if (!canEd()) return; F.mutate(s => { const t = (s.audio || []).find(x => x.id === id); if (!t) return false; Object.keys(p).forEach(k => { if (p[k] == null || p[k] === 0 || p[k] === false) delete t[k]; else t[k] = p[k]; }); }, { noHist: true }); }
  function stopEl() { if (A.el) { try { A.el.pause(); } catch (e) {} A.el.removeAttribute('src'); try { A.el.load(); } catch (e) {} A.el = null; } if (A.url) { try { URL.revokeObjectURL(A.url); } catch (e) {} A.url = null; } }
  async function load() {
    stopEl(); A.missing = false; const t = track(); if (!t) return;
    const el = new Audio(); el.preload = 'auto'; el.preservesPitch = true; el.webkitPreservesPitch = true; el.setAttribute('playsinline', '');
    if (t.kind === 'link') el.src = t.url;
    else {
      let blob = await get(t.id); if (!blob) { A.missing = true; paint(); return; }
      if (t.pitch) { A.busy = 'Shifting pitch…'; paint(); try { blob = await pitchRender(blob, t.pitch); } catch (e) { A.msg = 'Could not shift the pitch of this file.'; } A.busy = ''; }
      A.url = URL.createObjectURL(blob); el.src = A.url;
    }
    A.el = el; applyRate(); el.addEventListener('timeupdate', onTime); el.addEventListener('ended', () => { A.playing = false; paint(); }); el.addEventListener('loadedmetadata', paint); el.addEventListener('pause', paint); el.addEventListener('play', paint);
    el.addEventListener('error', () => { A.msg = t.kind === 'link' ? 'This link cannot be played here. Use a direct audio link, or attach the file.' : 'This file cannot be played on this device.'; paint(); });
    paint();
  }
  /* a pitch-shifted file is shorter/longer than the original; sc() converts original seconds to the rendered file's seconds */
  const sc = () => { const t = track(); return t && t.kind === 'file' && t.pitch ? Math.pow(2, -t.pitch / 12) : 1; };
  const applyRate = () => { if (A.el) A.el.playbackRate = A.speed * sc(); };
  function onTime() {
    const t = track(), e = A.el; if (!t || !e) return;
    const k = sc(); if (A.loopOn && t.end > 0 && e.currentTime >= t.end * k) e.currentTime = (t.start || 0) * k;
    const sl = $('#auSeek'); if (sl && !A.drag) { sl.max = (e.duration || 0) / k; sl.value = e.currentTime / k; } const c = $('#auCur'); if (c) c.textContent = fmt(e.currentTime / k);
  }
  /* ---- sheet ---- */
  function paint() {
    const el = document.getElementById('sheetAudio'); if (!el || !el.classList.contains('on')) return; const t = track(), e = A.el, ts = tracks();
    let h = '<div class="grab"></div><h2>Practice audio</h2>';
    h += '<div class="aulist">' + ts.map(x => '<button data-au="sel:' + esc(x.id) + '" class="' + (x.id === A.sel ? 'on' : '') + '"><i class="fas fa-' + (x.kind === 'link' ? 'link' : 'music') + '"></i><span>' + esc(x.name) + '</span></button>').join('') + '</div>';
    h += '<div class="actions c3"><button data-au="file"><i class="fas fa-file-audio"></i><span>Add file</span></button><button data-au="link"><i class="fas fa-link"></i><span>Add link</span></button>' + (t && canEd() ? '<button data-au="rm" style="color:var(--danger)"><i class="fas fa-trash"></i><span>Remove</span></button>' : '<button disabled><i class="fas fa-trash"></i><span>Remove</span></button>') + '</div>';
    if (A.busy) h += '<div class="legend">' + esc(A.busy) + '</div>';
    if (A.msg) h += '<div class="legend" style="color:var(--danger)">' + esc(A.msg) + '</div>';
    if (!t) h += '<div class="legend" style="padding:10px 2px">Add a backing track or a recording of this song to play along. Files stay on this device. Links are shared with the song.</div>';
    else if (A.missing) h += '<div class="legend" style="padding:10px 2px">This file is not on this device. Attach it again to play it here.</div><button class="btn" data-au="reattach">Attach the file again</button>';
    else {
      const K = sc(), dur = e && isFinite(e.duration) ? e.duration / K : 0, playing = e && !e.paused;
      h += '<div class="auplayer"><div class="autime"><b id="auCur">' + fmt(e ? e.currentTime / K : 0) + '</b><input id="auSeek" type="range" min="0" max="' + dur + '" step="0.1" value="' + (e ? e.currentTime / K : 0) + '"><span>' + fmt(dur) + '</span></div>' +
        '<div class="aubtns"><button data-au="back" aria-label="Back 5 seconds"><i class="fas fa-backward"></i><small>5s</small></button><button data-au="play" class="big' + (playing ? ' on' : '') + '"><i class="fas fa-' + (playing ? 'pause' : 'play') + '"></i></button><button data-au="fwd" aria-label="Forward 5 seconds"><i class="fas fa-forward"></i><small>5s</small></button><button data-au="stop" aria-label="Stop"><i class="fas fa-stop"></i></button></div>' +
        '<div class="panel-h">Speed</div><div class="chiprow">' + [50, 60, 70, 80, 90, 100, 110].map(v => '<button data-au="sp:' + v + '"' + (Math.round(A.speed * 100) === v ? ' class="on"' : '') + '>' + v + '%</button>').join('') + '</div>' +
        '<div class="panel-h">Loop a section</div><div class="auloop"><button data-au="ls">Start here</button><button data-au="le">End here</button><button data-au="lc">Clear</button></div><div class="legend" style="margin-top:4px">' + (t.end > 0 ? 'Looping ' + fmt(t.start || 0) + ' – ' + fmt(t.end) + (A.loopOn ? '' : ' (paused)') : 'Start point ' + fmt(t.start || 0) + ' · no end set') + (t.end > 0 ? ' · <a href="#" data-au="lt">' + (A.loopOn ? 'turn off' : 'turn on') + '</a>' : '') + '</div>' +
        (t.kind === 'file' ? '<div class="panel-h">Pitch</div><div class="aupitch"><button data-au="p:-1">−</button><b>' + ((t.pitch || 0) > 0 ? '+' : '') + (t.pitch || 0) + ' semitones</b><button data-au="p:1">+</button></div>' : '') + '</div>';
    }
    h += '<input type="file" id="auFile" accept="audio/*,.mp3,.m4a,.wav,.aif,.aiff,.aac,.flac,.ogg,.opus,.caf" multiple hidden><button class="btn alt" data-au="close" style="margin-top:10px">Done</button>';
    el.innerHTML = h; const sl = $('#auSeek');
    if (sl) { sl.oninput = () => { A.drag = true; const c = $('#auCur'); if (c) c.textContent = fmt(+sl.value); }; sl.onchange = () => { A.drag = false; if (A.el) A.el.currentTime = +sl.value * sc(); }; }
  }
  const mkSheet = () => { let el = document.getElementById('sheetAudio'); if (!el) { el = document.createElement('div'); el.id = 'sheetAudio'; el.className = 'sheet tall'; el.setAttribute('role', 'dialog'); document.body.appendChild(el); } return el; };
  function open() { mkSheet(); if (!A.sel || !track()) A.sel = tracks()[0] ? tracks()[0].id : null; F.openSheet('#sheetAudio'); A.msg = ''; paint(); if (A.sel && !A.el) load(); }
  async function addFiles(files) {
    const list = [...files]; if (!list.length) return; const added = [];
    for (const f of list) {
      if (!/\.(wav|wave|mp3|aiff?|aifc|aac|m4a|mp4|ogg|oga|opus|flac|caf)$/i.test(f.name) && !/^audio\//.test(f.type)) { A.msg = f.name + ' is not an audio file.'; continue; }
      if (f.size > MAX) { A.msg = f.name + ' is too large (over 120 MB).'; continue; }
      const id = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      try { await put(id, f); } catch (e) { A.msg = 'Not enough space on this device for ' + f.name + '.'; continue; }
      added.push({ id, kind: 'file', name: f.name.slice(0, 120), size: f.size, type: f.type || '' });
    }
    if (!added.length) { paint(); return; }
    if (!canEd()) { A.msg = 'Open or create a song you can edit to attach audio.'; paint(); return; }
    F.mutate(s => { s.audio = [...(Array.isArray(s.audio) ? s.audio : []), ...added].slice(0, 8); }, { noHist: true }); A.sel = added[0].id; A.msg = ''; await load();
  }
  function linkOf(raw) { let u = String(raw || '').trim(); if (!/^https?:\/\/\S+$/i.test(u)) return null; if (/youtu\.?be|spotify\.com|music\.apple\.com|soundcloud\.com|deezer\.com|tidal\.com|bandcamp\.com/i.test(u)) return { bad: 'Streaming sites do not allow playing their audio here. Use a direct audio link, or attach the file.' }; if (/dropbox\.com/i.test(u)) u = u.replace(/^https?:\/\/(www\.)?dropbox\.com/i, 'https://dl.dropboxusercontent.com').replace(/([?&])dl=\d&?/i, '$1').replace(/[?&]$/, ''); const m = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/i); if (m) u = 'https://drive.google.com/uc?export=download&id=' + m[1]; return { url: u }; }
  async function act(k) {
    const t = track(), e = A.el;
    if (k === 'file') { const i = $('#auFile'); if (i) { A.mode = 'add'; i.click(); } return; }
    if (k === 'link') { const v = prompt('Paste a direct link to an audio file (https://…)'); if (!v) return; const L = linkOf(v); if (!L || L.bad) { A.msg = L ? L.bad : 'Paste a full link that starts with https://'; paint(); return; } if (!canEd()) { A.msg = 'Open or create a song you can edit first.'; paint(); return; } const id = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); F.mutate(s => { s.audio = [...(Array.isArray(s.audio) ? s.audio : []), { id, kind: 'link', name: (decodeURIComponent((L.url.split('?')[0].split('/').pop() || '')) || 'Linked audio').slice(0, 80), url: L.url }].slice(0, 8); }, { noHist: true }); A.sel = id; A.msg = ''; load(); return; }
    if (k.startsWith('sel:')) { A.sel = k.slice(4); A.msg = ''; await load(); return; }
    if (k === 'close') { if (e) e.pause(); F.closeSheets(); return; }
    if (k === 'rm') { if (!t || !confirm('Remove "' + t.name + '" from this song?')) return; stopEl(); if (t.kind === 'file') await del(t.id); F.mutate(s => { s.audio = (s.audio || []).filter(x => x.id !== t.id); if (!s.audio.length) delete s.audio; }, { noHist: true }); A.sel = tracks()[0] ? tracks()[0].id : null; await load(); paint(); return; }
    if (k === 'reattach') { const i = $('#auFile'); if (i) { A.mode = 'reattach'; i.click(); } return; }
    if (!t || !e) return;
    if (k === 'play') { if (e.paused) { if (t.end > 0 && e.currentTime >= (t.end - 0.05) * sc()) e.currentTime = (t.start || 0) * sc(); try { await e.play(); } catch (x) { A.msg = 'Tap play again to start the sound.'; } } else e.pause(); paint(); }
    else if (k === 'stop') { e.pause(); e.currentTime = (t.start || 0) * sc(); paint(); }
    else if (k === 'back') e.currentTime = Math.max(0, e.currentTime - 5 * sc());
    else if (k === 'fwd') e.currentTime = Math.min(e.duration || 1e9, e.currentTime + 5 * sc());
    else if (k.startsWith('sp:')) { A.speed = +k.slice(3) / 100; applyRate(); paint(); }
    else if (k === 'ls') { patch(t.id, { start: +(e.currentTime / sc()).toFixed(2) }); paint(); }
    else if (k === 'le') { const o = +(e.currentTime / sc()).toFixed(2); patch(t.id, { end: o }); if ((t.start || 0) >= o) patch(t.id, { start: 0 }); paint(); }
    else if (k === 'lc') { patch(t.id, { start: 0, end: 0 }); paint(); }
    else if (k === 'lt') { A.loopOn = !A.loopOn; paint(); }
    else if (k.startsWith('p:')) { const v = Math.max(-6, Math.min(6, (t.pitch || 0) + Number(k.slice(2)))); if (v === (t.pitch || 0)) return; const was = !e.paused, at = e.currentTime / sc(), tempo = A.speed; patch(t.id, { pitch: v }); A.speed = tempo; await load(); if (A.el) { A.el.currentTime = at * sc(); if (was) try { await A.el.play(); } catch (x) {} } }
  }
  document.addEventListener('click', ev => { const b = ev.target.closest('[data-au]'); if (b && b.closest('#sheetAudio')) { ev.preventDefault(); act(b.dataset.au); return; } const o = ev.target.closest('[data-aud]'); if (o) { ev.preventDefault(); F.closeSheets(); setTimeout(open, 150); } });
  document.addEventListener('change', async ev => { const i = ev.target; if (!i || i.id !== 'auFile') return; const f = i.files[0], t = track(); if (A.mode === 'reattach' && f && t) { try { await put(t.id, f); await load(); } catch (x) { A.msg = 'Could not keep that file.'; paint(); } } else addFiles(i.files); i.value = ''; A.mode = 'add'; });
  F.audio = { open };
})();
/* crowded bars: shrink a chord so it never runs into the next chord or the bar line (chart and Gig) */
(function () {
  const F = window.__fl; if (!F) return; const prev = F.onRender;
  function fit() {
    document.querySelectorAll('.bar .slots').forEach(sl => {
      const sp = [...sl.children].filter(x => x.classList.contains('slot')); if (sp.length < 2 && !sl.classList.contains('abs')) return;
      const W = sl.getBoundingClientRect().width; if (!W) return; const n = sp.length, abs = sl.classList.contains('abs');
      const st = sp.map((x, i) => abs ? parseFloat(x.style.getPropertyValue('--p')) : i / n);
      sp.forEach((x, i) => {
        x.style.fontSize = ''; if (!x.textContent.trim() || x.classList.contains('empty')) return;
        let nx = 1; sp.forEach((y, j) => { if (j !== i && !y.classList.contains('empty') && st[j] > st[i] + 1e-4) nx = Math.min(nx, st[j]); });
        const room = W * (nx - st[i]) - 2, w = x.scrollWidth; if (w > room && room > 8) x.style.fontSize = Math.max(0.55, room / w).toFixed(2) + 'em';
      });
    });
  }
  F.onRender = function () { if (prev) prev(); try { fit(); } catch (e) {} };
  F.fitSlots = fit; window.addEventListener('resize', () => { try { fit(); } catch (e) {} });
})();

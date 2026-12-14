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
  /* ---- analysis: waveform, tempo and first beat, worked out on this device from the file ---- */
  const AN = {};
  async function analyseBlob(blob) {
    const AC = window.AudioContext || window.webkitAudioContext, ctx = new AC(); let ab;
    try { ab = await ctx.decodeAudioData(await blob.arrayBuffer()); } finally { try { ctx.close(); } catch (e) {} }
    if (ab.duration > 25 * 60) throw new Error('too-long');
    const sr = ab.sampleRate, n = ab.length, ch = Math.min(2, ab.numberOfChannels), d0 = ab.getChannelData(0), d1 = ch > 1 ? ab.getChannelData(1) : null;
    const NP = 900, peaks = new Float32Array(NP), per = Math.max(1, Math.floor(n / NP)); const hop = Math.max(1, Math.round(sr * 0.005)), nf = Math.floor(n / hop), env = new Float32Array(nf);
    for (let i = 0; i < nf; i++) { let s = 0, m = 0; const a = i * hop; for (let k = 0; k < hop; k++) { const v = d1 ? (d0[a + k] + d1[a + k]) * 0.5 : d0[a + k]; s += v * v; const av = Math.abs(v); if (av > m) m = av; } env[i] = Math.sqrt(s / hop); const pi = Math.min(NP - 1, Math.floor(a / per)); if (m > peaks[pi]) peaks[pi] = m; }
    for (let i = 0; i < NP; i++) { const a = i * per; if (!peaks[i]) { let m = 0; for (let k = 0; k < per && a + k < n; k += 8) { const v = Math.abs(d0[a + k]); if (v > m) m = v; } peaks[i] = m; } }
    let pk = 0; for (let i = 0; i < NP; i++) if (peaks[i] > pk) pk = peaks[i]; if (pk > 0) for (let i = 0; i < NP; i++) peaks[i] /= pk;
    /* onset strength: rise of the log energy */
    const lg = new Float32Array(nf); for (let i = 0; i < nf; i++) lg[i] = Math.log1p(200 * env[i]); const fx = new Float32Array(nf); let mx = 0; for (let i = 1; i < nf; i++) { const v = lg[i] - lg[i - 1]; fx[i] = v > 0 ? v : 0; if (fx[i] > mx) mx = fx[i]; } if (mx > 0) for (let i = 0; i < nf; i++) fx[i] /= mx;
    const res = { peaks, dur: ab.duration, bpm: 0, first: 0 }; const fps = sr / hop;
    if (nf > fps * 8) {
      const lo = Math.round(fps * 60 / 200), hi = Math.round(fps * 60 / 60), ac = new Float64Array(hi * 2 + 2), top = Math.min(nf, Math.round(fps * 240));
      for (let lag = lo; lag <= Math.min(hi * 2, top - 1); lag++) { let s = 0; for (let i = 0; i + lag < top; i++) s += fx[i] * fx[i + lag]; ac[lag] = s / (top - lag); }
      let bl = lo, bs = -1; for (let lag = lo; lag <= hi; lag++) { const sc2 = ac[lag] + 0.5 * (ac[lag * 2] || 0) + 0.25 * (ac[Math.round(lag / 2)] || 0); if (sc2 > bs) { bs = sc2; bl = lag; } }
      /* refine with a comb over fractional periods */
      let bestP = bl, bestS = -1, bestPh = 0; const K = 64;
      for (let P = bl - 2; P <= bl + 2; P += 0.04) { for (let ph = 0; ph < P; ph += 1) { let s = 0; for (let k = 0; k < K; k++) { const x = Math.round(ph + k * P); if (x >= top) break; s += fx[x]; } if (s > bestS) { bestS = s; bestP = P; bestPh = ph; } } }
      let bpm = fps * 60 / bestP; while (bpm < 70) bpm *= 2; while (bpm > 190) bpm /= 2; res.bpm = Math.round(bpm * 10) / 10;
      /* first beat: first real onset, snapped to the beat grid */
      let first = 0; for (let i = 1; i < Math.min(nf, fps * 30); i++) if (fx[i] > 0.45) { first = i; break; }
      const Pf = fps * 60 / res.bpm; let g = bestPh; while (g - Pf > first - Pf / 2) g -= Pf; while (g < first - Pf / 2) g += Pf; res.first = Math.max(0, +(((Math.abs(g - first) < Pf * 0.2 ? g : first)) / fps).toFixed(2));
    }
    return res;
  }
  /* ---- state ---- */
  const A = { follow: (function () { try { return localStorage.getItem('ccs_aufollow') === '1'; } catch (e) { return false; } })(), ci: (function () { try { return localStorage.getItem('ccs_auci') === '1'; } catch (e) { return false; } })(), form: true, taps: null, tapMode: false, sel: null, el: null, url: null, speed: 1, busy: '', msg: '', missing: false, loopOn: true, tick: 0 };
  const song = () => { const g = F.gigOn && F.gigSong && F.gigSong(); return g || (F.S && F.S.cur && F.S.cur.song); };
  const tracks = () => (song() && Array.isArray(song().audio)) ? song().audio : [];
  const track = () => tracks().find(t => t.id === A.sel) || null;
  const canEd = () => F.canEdit && F.canEdit();
  function patch(id, p) { if (!canEd()) return; F.mutate(s => { const t = (s.audio || []).find(x => x.id === id); if (!t) return false; Object.keys(p).forEach(k => { if (p[k] == null || p[k] === 0 || p[k] === false) delete t[k]; else t[k] = p[k]; }); }, { noHist: true }); }
  function stopEl() { if (A.el) { try { A.el.pause(); } catch (e) {} A.el.removeAttribute('src'); try { A.el.load(); } catch (e) {} A.el = null; } if (A.url) { try { URL.revokeObjectURL(A.url); } catch (e) {} A.url = null; } }
  async function load() {
    stopEl(); A.missing = false; const t = track(); if (!t) return;
    const ol = t.kind === 'link' && window.CCSOL ? window.CCSOL.detect(t.url) : null; A.online = ol;
    const el = ol ? window.CCSOL.create(ol, t.name) : new Audio(); if (!ol) { el.preload = 'auto'; el.preservesPitch = true; el.webkitPreservesPitch = true; el.setAttribute('playsinline', ''); }
    if (ol) { /* online player: nothing to attach */ } else if (t.kind === 'link') el.src = t.url;
    else {
      let blob = await get(t.id); if (!blob) { A.missing = true; paint(); return; }
      if (t.pitch) { A.busy = 'Shifting pitch…'; paint(); try { blob = await pitchRender(blob, t.pitch); } catch (e) { A.msg = 'Could not shift the pitch of this file.'; } A.busy = ''; }
      A.url = URL.createObjectURL(blob); el.src = A.url;
    }
    { const sv = spGet(t.id); A.speed = sv >= .4 && sv <= 1.5 ? sv : 1; }
    A.el = el; applyRate(); el.addEventListener('timeupdate', onTime); el.addEventListener('ended', () => { A.playing = false; paint(); }); el.addEventListener('loadedmetadata', paint); el.addEventListener('pause', () => { paint(); mini(); }); el.addEventListener('play', () => { paint(); mini(); followKick(); });
    el.addEventListener('error', () => { A.msg = el.errMsg ? el.errMsg : t.kind === 'link' ? 'This link cannot be played here. Use a direct audio link, or attach the file.' : 'This file cannot be played on this device.'; paint(); });
    paint();
  }
  /* a pitch-shifted file is shorter/longer than the original; sc() converts original seconds to the rendered file's seconds */
  const sc = () => { const t = track(); return t && t.kind === 'file' && t.pitch ? Math.pow(2, -t.pitch / 12) : 1; };
  const SPK = 'ccs_auspeed'; const spGet = id => { try { return (JSON.parse(localStorage.getItem(SPK) || '{}') || {})[id]; } catch (e) { return null; } };
  const spSave = () => { const t = track(); if (!t) return; try { const o = JSON.parse(localStorage.getItem(SPK) || '{}') || {}; if (Math.abs(A.speed - 1) < .001) delete o[t.id]; else o[t.id] = A.speed; const ks = Object.keys(o); if (ks.length > 60) delete o[ks[0]]; localStorage.setItem(SPK, JSON.stringify(o)); } catch (e) {} };
  const applyRate = () => { if (A.el) A.el.playbackRate = A.speed * sc(); };
  function onTime() {
    const t = track(), e = A.el; if (!t || !e) return;
    const k = sc(); if (A.loopOn && t.end > 0 && e.currentTime >= t.end * k) e.currentTime = (t.start || 0) * k;
    const sl = $('#auSeek'); if (sl && !A.drag) { sl.max = (e.duration || 0) / k; sl.value = e.currentTime / k; } const c = $('#auCur'); if (c) c.textContent = fmt(e.currentTime / k); drawWave();
  }
  function drawWave() {
    const cv = $('#auWave'), t = track(), a = t && AN[t.id]; if (!cv || !a) return; const W = cv.clientWidth || 300, H = 64, dpr = Math.min(2, window.devicePixelRatio || 1); if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = H * dpr; } const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); const css = getComputedStyle(document.documentElement), ink = (css.getPropertyValue('--accent') || '#2563eb').trim() || '#2563eb';
    const x = s => s / a.dur * W; if (t.end > 0) { g.fillStyle = 'rgba(37,99,235,.14)'; g.fillRect(x(t.start || 0), 0, x(t.end) - x(t.start || 0), H); }
    g.fillStyle = '#8b97ab'; const n = a.peaks.length; for (let i = 0; i < n; i++) { const h = Math.max(1, a.peaks[i] * (H - 6)); g.fillRect(i / n * W, (H - h) / 2, Math.max(1, W / n - 0.5), h); }
    const tl = tlGet(); if (tl) { g.fillStyle = 'rgba(217,45,32,.55)'; tl.st.forEach(s => g.fillRect(x(s), 0, 1, H)); }
    const e = A.el; if (e) { const cur = e.currentTime / sc(); g.fillStyle = ink; g.fillRect(x(cur) - 1, 0, 2, H); }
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
        '<div class="aubtns"><button data-au="back" aria-label="Back 5 seconds"><i class="fas fa-backward"></i><small>5s</small></button><button data-au="play" class="big' + (playing ? ' on' : '') + '"><i class="fas fa-' + (playing ? 'pause' : 'play') + '"></i></button><button data-au="fwd" aria-label="Forward 5 seconds"><i class="fas fa-forward"></i><small>5s</small></button><button data-au="stop" aria-label="Back to start" data-tip="Back to start"><i class="fas fa-backward-step"></i></button></div>' +
        (t.kind === 'file' ? waveHTML(t) : '') + '<div class="panel-h">Speed</div><div class="chiprow">' + [50, 60, 70, 80, 90, 100, 110].map(v => '<button data-au="sp:' + v + '"' + (Math.round(A.speed * 100) === v ? ' class="on"' : '') + '>' + v + '%</button>').join('') + '</div>' + (A.online ? '<div class="legend" style="padding:2px 2px 4px">' + (A.online.type === 'yt' ? 'Speed works with YouTube. The video box sits at the top right; tap its eye to hide it.' : A.online.type === 'sp' ? 'Spotify plays 30-second previews unless you are signed in to Spotify in this browser. Speed cannot be changed for Spotify.' : 'Speed cannot be changed for SoundCloud.') + '</div>' : '') +
        '<div class="panel-h">Sync with the chart</div>' + syncHTML(t) + '<div class="panel-h">Loop a section</div><div class="auloop"><button data-au="ls">Start here</button><button data-au="le">End here</button><button data-au="lc">Clear</button></div><div class="legend" style="margin-top:4px">' + (t.end > 0 ? 'Looping ' + fmt(t.start || 0) + ' – ' + fmt(t.end) + (A.loopOn ? '' : ' (paused)') : 'Start point ' + fmt(t.start || 0) + ' · no end set') + (t.end > 0 ? ' · <a href="#" data-au="lt">' + (A.loopOn ? 'turn off' : 'turn on') + '</a>' : '') + '</div>' +
        (t.kind === 'file' ? '<div class="panel-h">Pitch</div><div class="aupitch"><button data-au="p:-1">−</button><b>' + ((t.pitch || 0) > 0 ? '+' : '') + (t.pitch || 0) + ' semitones</b><button data-au="p:1">+</button></div>' : '') + '</div>';
    }
    h += '<input type="file" id="auFile" accept="audio/*,.mp3,.m4a,.wav,.aif,.aiff,.aac,.flac,.ogg,.opus,.caf" multiple hidden><button class="btn alt" data-au="close" style="margin-top:10px">Done</button>';
    el.innerHTML = h; const sl = $('#auSeek'); mini(); setTimeout(drawWave, 0); { const wv = $('#auWave'); if (wv) wv.onclick = ev => { const a = AN[track().id]; if (!a || !A.el) return; const r = wv.getBoundingClientRect(); A.el.currentTime = (ev.clientX - r.left) / r.width * a.dur * sc(); drawWave(); if (A.follow) followKick(); }; }
    if (sl) { sl.oninput = () => { A.drag = true; const c = $('#auCur'); if (c) c.textContent = fmt(+sl.value); }; sl.onchange = () => { A.drag = false; if (A.el) { A.el.currentTime = +sl.value * sc(); if (A.follow) followKick(); } }; }
  }
  function waveHTML(t) {
    const a = AN[t.id]; let h = '<div class="panel-h">Waveform and tempo</div>';
    if (A.analysing) return h + '<div class="legend">Listening to the track…</div>';
    if (!a) return h + '<button class="btn alt" data-au="analyse" style="margin:0"><i class="fas fa-wave-square"></i> Show waveform and detect tempo</button>';
    h += '<canvas id="auWave" class="auwave" aria-label="Waveform. Tap to jump"></canvas>';
    h += '<div class="legend" style="padding:4px 2px">' + (a.bpm ? 'Detected about <b>' + a.bpm + ' BPM</b>, first beat near ' + fmt(a.first) + ' (' + a.first + 's).' : 'Could not find a steady tempo in this track.') + ' Tap the waveform to jump. Red lines are your synced bars.</div>';
    if (a.bpm && canEd()) h += '<div class="auloop"><button data-au="usebpm">Use ' + a.bpm + ' BPM</button><button data-au="usefirst">Use first beat ' + a.first + 's</button><button data-au="usebpm2">Use both</button></div>';
    return h;
  }
  function syncHTML(t) {
    const tl = tlGet(), rm = ccsRoadmap(song()); let h = '<div class="auloop"><button data-au="fol" class="' + (A.follow ? 'on' : '') + '">' + (A.follow ? 'Following ✓' : 'Follow chart') + '</button><button data-au="ci" class="' + (A.ci ? 'on' : '') + '">' + (A.ci ? 'Count-in ✓' : 'Count-in') + '</button><button data-au="form" class="' + (A.form !== false ? 'on' : '') + '">' + (A.form !== false ? 'Repeats ✓' : 'Repeats off') + '</button></div>';
    if (A.tapMode) return h + '<div class="autap"><button data-au="tapbar" class="tapbig">TAP<small id="auTapInfo">Bar 1 of ' + rm.seq.length + '</small></button><div class="auloop"><button data-au="tundo">Undo</button><button data-au="treset">Restart</button><button data-au="tdone">Done</button></div><div class="legend">Play the track and tap at the start of every bar. Use this when the tempo drifts or has a rubato intro.</div></div>';
    h += '<div class="aubpm"><label>BPM <input id="auBpm" type="number" inputmode="decimal" min="30" max="300" step="0.1" value="' + (t.bpm || '') + '" placeholder="—"></label><button data-au="tapbpm">Tap tempo</button><button data-au="first">First bar here</button></div>';
    if (tl && tl.mode === 'marks' && t.marks.length < tl.seq.length && t.marks.length >= 3 && canEd()) h += '<div class="auloop" style="margin-top:6px"><button data-au="fillrest">Fill the other ' + (tl.seq.length - t.marks.length) + ' bars from my taps</button></div>';
    h += '<div class="auloop" style="margin-top:6px"><button data-au="tapmode">Tap the bars</button><button data-au="jump">Jump to selected bar</button><button data-au="loopsel">Loop selected bars</button></div>';
    h += '<div class="legend" style="margin-top:4px">' + (tl ? (tl.mode === 'marks' ? 'Synced by tapping: ' + tl.st.length + ' bars.' + ' <a href="#" data-au="clrmarks">use tempo instead</a>' : 'Synced by tempo: ' + tl.seq.length + ' bars from ' + fmt(t.start || 0) + '.') : 'Enter the BPM and press “First bar here” at the first downbeat, or tap the bars.') + (rm.changed && A.form !== false ? ' Repeats and endings are followed (' + rm.seq.length + ' bars from ' + rm.written + ' written).' : '') + '</div>';
    return h;
  }
  const mkSheet = () => { let el = document.getElementById('sheetAudio'); if (!el) { el = document.createElement('div'); el.id = 'sheetAudio'; el.className = 'sheet tall'; el.setAttribute('role', 'dialog'); document.body.appendChild(el); try { new MutationObserver(() => setTimeout(mini, 320)).observe(el, { attributes: true, attributeFilter: ['class'] }); } catch (e) {} } return el; };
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
  function linkOf(raw) { let u = String(raw || '').trim(); if (!/^https?:\/\/\S+$/i.test(u)) return null; { const ol = window.CCSOL && window.CCSOL.detect(u); if (ol) return { url: ol.url, online: ol }; } if (/youtu\.?be|spotify\.com|music\.apple\.com|soundcloud\.com|deezer\.com|tidal\.com|bandcamp\.com/i.test(u)) return { bad: 'That link is not supported (for YouTube, Spotify and SoundCloud, paste the song or video link itself). Apple Music, Deezer, Tidal and Bandcamp do not allow playing their audio here. Use a direct audio link, or attach the file.' }; if (/dropbox\.com/i.test(u)) u = u.replace(/^https?:\/\/(www\.)?dropbox\.com/i, 'https://dl.dropboxusercontent.com').replace(/([?&])dl=\d&?/i, '$1').replace(/[?&]$/, ''); const m = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/i); if (m) u = 'https://drive.google.com/uc?export=download&id=' + m[1]; return { url: u }; }
  async function act(k) {
    const t = track(), e = A.el;
    if (k === 'file') { const i = $('#auFile'); if (i) { A.mode = 'add'; i.click(); } return; }
    if (k === 'link') { const v = prompt('Paste a YouTube, YouTube Music, Spotify or SoundCloud link, or a direct audio link (https://…)'); if (!v) return; const L = linkOf(v); if (!L || L.bad) { A.msg = L ? L.bad : 'Paste a full link that starts with https://'; paint(); return; } if (!canEd()) { A.msg = 'Open or create a song you can edit first.'; paint(); return; } const id = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); F.mutate(s => { s.audio = [...(Array.isArray(s.audio) ? s.audio : []), { id, kind: 'link', name: (L.online ? L.online.label : (decodeURIComponent((L.url.split('?')[0].split('/').pop() || '')) || 'Linked audio')).slice(0, 80), url: L.url }].slice(0, 8); }, { noHist: true }); A.sel = id; A.msg = ''; load(); if (L.online) window.CCSOL.title(L.online).then(nm => { if (nm) patch(id, { name: nm }); paint(); }); return; }
    if (k.startsWith('sel:')) { A.sel = k.slice(4); A.msg = ''; await load(); return; }
    if (k === 'close') { F.closeSheets(); setTimeout(mini, 350); return; }
    if (k === 'rm') { if (!t || !confirm('Remove "' + t.name + '" from this song?')) return; stopEl(); if (t.kind === 'file') await del(t.id); F.mutate(s => { s.audio = (s.audio || []).filter(x => x.id !== t.id); if (!s.audio.length) delete s.audio; }, { noHist: true }); A.sel = tracks()[0] ? tracks()[0].id : null; await load(); paint(); return; }
    if (k === 'reattach') { const i = $('#auFile'); if (i) { A.mode = 'reattach'; i.click(); } return; }
    if (!t || !e) return;
    if (k === 'play') { if (e.paused) await startPlay(); else e.pause(); paint(); }
    else if (k === 'stop') { e.pause(); e.currentTime = (t.start || 0) * sc(); paint(); }
    else if (k === 'back') e.currentTime = Math.max(0, e.currentTime - 5 * sc());
    else if (k === 'fwd') e.currentTime = Math.min(e.duration || 1e9, e.currentTime + 5 * sc());
    if (A.follow && (k === 'back' || k === 'fwd' || k === 'stop')) followKick();
    else if (k.startsWith('sp:')) { A.speed = +k.slice(3) / 100; applyRate(); spSave(); paint(); }
    else if (k === 'ls') { patch(t.id, { start: +(e.currentTime / sc()).toFixed(2) }); paint(); }
    else if (k === 'le') { const o = +(e.currentTime / sc()).toFixed(2); patch(t.id, { end: o }); if ((t.start || 0) >= o) patch(t.id, { start: 0 }); paint(); }
    else if (k === 'lc') { patch(t.id, { start: 0, end: 0 }); paint(); }
    else if (k === 'lt') { A.loopOn = !A.loopOn; paint(); }
    else if (k === 'fol') { toggleFollow(); }
    else if (k === 'ci') { A.ci = !A.ci; try { localStorage.setItem('ccs_auci', A.ci ? '1' : '0'); } catch (x) {} paint(); }
    else if (k === 'form') { A.form = A.form === false; A.tlKey = ''; paint(); }
    else if (k === 'analyse') { const b = await get(t.id); if (!b) return; A.analysing = true; paint(); try { AN[t.id] = await analyseBlob(b); } catch (x) { A.msg = x.message === 'too-long' ? 'That track is too long to analyse here.' : 'Could not read this track to analyse it.'; } A.analysing = false; paint(); setTimeout(drawWave, 30); }
    else if (k === 'usebpm' || k === 'usebpm2') { const a = AN[t.id]; if (a && a.bpm) { patch(t.id, k === 'usebpm2' ? { bpm: a.bpm, start: a.first } : { bpm: a.bpm }); A.tlKey = ''; paint(); } }
    else if (k === 'usefirst') { const a = AN[t.id]; if (a) { patch(t.id, { start: a.first }); A.tlKey = ''; paint(); } }
    else if (k === 'fillrest') { const tl = tlGet(), m = (t.marks || []).slice(); if (tl && m.length >= 3) { const iv = []; for (let i = Math.max(1, m.length - 6); i < m.length; i++) iv.push(m[i] - m[i - 1]); iv.sort((x, y) => x - y); const L = iv[Math.floor(iv.length / 2)]; while (m.length < tl.seq.length && m.length < 2000) m.push(+(m[m.length - 1] + L).toFixed(2)); patch(t.id, { marks: m }); A.tlKey = ''; A.msg = ''; paint(); } }
    else if (k === 'tapbpm') tapBpm();
    else if (k === 'first') { patch(t.id, { start: +(e.currentTime / sc()).toFixed(2) }); A.tlKey = ''; paint(); }
    else if (k === 'tapmode') { A.tapMode = true; A.taps = []; paint(); }
    else if (k === 'tapbar') tapBar();
    else if (k === 'tundo') { (A.taps || []).pop(); paintTap(); }
    else if (k === 'treset') { A.taps = []; paintTap(); }
    else if (k === 'tdone') { A.tapMode = false; if (A.taps && A.taps.length > 1) { patch(t.id, { marks: A.taps, start: A.taps[0] }); A.tlKey = ''; A.msg = ''; } A.taps = null; paint(); }
    else if (k === 'clrmarks') { patch(t.id, { marks: null }); A.tlKey = ''; paint(); }
    else if (k === 'jump') { const b = F.S.sel; if (!b || !seekBar(b)) { A.msg = 'Pick a bar in the chart first (and set up the sync).'; paint(); } }
    else if (k === 'loopsel') { const ids = F.rangeIds ? F.rangeIds(song()) : []; const tl = tlGet(); if (!tl || !ids.length) { A.msg = 'Select the bars to loop in the chart first (and set up the sync).'; paint(); return; } const qs = ids.map(i => tl.seq.indexOf(tl.bids.indexOf(i))).filter(q => q >= 0 && q < tl.st.length); if (!qs.length) return; const a = Math.min(...qs), z = Math.max(...qs); patch(t.id, { start: +tl.st[a].toFixed(2), end: +(tl.st[z] + tl.len[z]).toFixed(2) }); A.loopOn = true; A.tlKey = ''; e.currentTime = tl.st[a] * sc(); paint(); }
    else if (k.startsWith('p:')) { const v = Math.max(-6, Math.min(6, (t.pitch || 0) + Number(k.slice(2)))); if (v === (t.pitch || 0)) return; const was = !e.paused, at = e.currentTime / sc(), tempo = A.speed; patch(t.id, { pitch: v }); A.speed = tempo; await load(); if (A.el) { A.el.currentTime = at * sc(); if (was) try { await A.el.play(); } catch (x) {} } }
  }
  /* ---- sync with the chart (ported from Classic: repeats, endings and jumps are followed) ---- */
    function ccsParseTop(t) {
      const s = String(t || ''); const o = { volta: [], jump: '', tocoda: false, coda: false, segno: false, fine: false };
      if (!s) return o;
      const v = s.match(/(?:^|\s)(\d(?:\s*[\/,&-]\s*\d)*)\.(?=\s|$)/); if (v) { v[1].split(/[^\d]+/).filter(Boolean).forEach(n => o.volta.push(+n)); if (/-/.test(v[1]) && o.volta.length === 2) { const a = o.volta[0], b = o.volta[1]; o.volta = []; for (let k = a; k <= b; k++) o.volta.push(k); } }
      const j = s.match(/\bd\.?\s?([sc])\.?(?:\s*al\s*(coda|fine))?/i);
      if (j) o.jump = 'd' + j[1].toLowerCase() + (j[2] ? 'al' + j[2].toLowerCase() : '');
      const r = j ? s.replace(j[0], ' ') : s;
      if (/\bto\s+coda\b/i.test(r)) o.tocoda = true; else if (/\bcoda\b/i.test(r)) o.coda = true;
      if (/\bsegno\b|𝄋/i.test(r)) o.segno = true;
      if (/\bfine\b/i.test(r)) o.fine = true;
      return o;
    }
    function ccsRoadmap(song) {
      const B = []; ((song && song.sections) || []).forEach(s => (s.lines || []).forEach(l => (l || []).forEach(b => B.push(b))));
      const n = B.length; if (!n) return { seq: [], written: 0, changed: false };
      const P = B.map(b => ccsParseTop(b.topText)); const hasFine = P.some(p => p.fine); const seg = P.findIndex(p => p.segno);
      const cnt = b => { const m = String(b.repeatCount || '').match(/\d+/); return m ? Math.max(2, +m[0]) : 2; };
      let i = 0, pass = 1, rs = 0, jumped = false, mode = 'none', norep = false, guard = 0; const seq = [];
      while (i < n && guard++ < 6000 && seq.length < 5000) {
        const b = B[i], p = P[i];
        if (b.leftBar === '|:' && !norep && !(i === rs && pass > 1)) { rs = i; pass = 1; }
        if (p.volta.length) { if (norep ? Math.max.apply(null, p.volta) <= 1 : !p.volta.includes(pass)) { i++; continue; } }
        seq.push(i);
        if (jumped && p.tocoda && mode === 'alcoda') { let c = P.findIndex((q, k) => k > i && q.coda); if (c < 0) c = P.findIndex((q, k) => k !== i && q.coda); if (c >= 0) { mode = 'landed'; i = c; continue; } }
        if (jumped && p.fine && mode === 'alfine') break;
        if (!norep && b.rightBar === ':|') { const c = cnt(b); if (pass < c) { pass++; i = rs; continue; } pass = 1; rs = i + 1; }
        else if (!norep && p.volta.length && pass > 1) { const nx = P[i + 1]; if (!nx || !nx.volta.length) { pass = 1; rs = i + 1; } }
        if (!jumped && p.jump) { jumped = true; norep = true; pass = 1; mode = /alcoda/.test(p.jump) ? 'alcoda' : (/alfine/.test(p.jump) || (hasFine && p.jump.length === 2)) ? 'alfine' : 'none'; i = p.jump.charAt(1) === 's' ? (seg >= 0 ? seg : 0) : 0; continue; }
        i++;
      }
      let changed = seq.length !== n; if (!changed) for (let k = 0; k < n; k++) if (seq[k] !== k) { changed = true; break; }
      return { seq, written: n, changed };
    }
  const ccsBeatsOf = ts => { const m = String(ts || '4/4').match(/(\d+)\s*\/\s*(\d+)/); if (!m) return 4; const n = +m[1], d = +m[2]; return (d === 8 && n % 3 === 0 && n >= 6) ? n / 3 : n; };
  const flatB = () => { const o = []; const sg = song(); ((sg && sg.sections) || []).forEach(sc => (sc.lines || []).forEach(l => (l || []).forEach(b => o.push(b)))); return o; };
  /* where each played bar starts in the recording, in original seconds. marks (tapped) win over tempo (bpm + first bar). */
  function timeline() {
    const sg = song(), t = track(); if (!sg || !t) return null; const B = flatB(); if (!B.length) return null;
    const rm = ccsRoadmap(sg), seq = (A.form !== false && rm.seq.length) ? rm.seq : B.map((_, i) => i), st = [], len = [];
    if (Array.isArray(t.marks) && t.marks.length > 1) {
      for (let q = 0; q < seq.length && q < t.marks.length; q++) { st.push(t.marks[q]); len.push(q + 1 < t.marks.length ? t.marks[q + 1] - t.marks[q] : (q ? t.marks[q] - t.marks[q - 1] : 2)); }
    } else if (t.bpm > 0) {
      let tsm = null; let acc = t.start || 0; seq.forEach(i => { const L = 60 / t.bpm * ccsBeatsOf(((window.__fl.tsMapOf && B[i].bid && (tsm || (tsm = window.__fl.tsMapOf(sg))).get(B[i].bid)) || {}).ts || B[i].timeSignature || sg.timeSignature); st.push(acc); len.push(L); acc += L; });
    } else return null;
    return { seq, st, len, bids: B.map(b => b.bid), mode: Array.isArray(t.marks) && t.marks.length > 1 ? 'marks' : 'tempo' };
  }
  const tlGet = () => { const t = track(); const key = t ? [t.id, t.bpm, t.start, (t.marks || []).length, A.form, JSON.stringify(((song() || {}).sections || []).map(s => s.lines.map(l => l.map(b => b.leftBar + b.rightBar + (b.topText || '') + (b.repeatCount || ''))))).length].join('|') : ''; if (A.tlKey !== key) { A.tlKey = key; A.tl = timeline(); } return A.tl; };
  function findQ(tl, time) { let lo = 0, hi = tl.st.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (tl.st[m] <= time) { r = m; lo = m + 1; } else hi = m - 1; } return r; }
  const barEl = bid => { const l = document.querySelectorAll((F.gigOn ? '#gstage ' : '') + '[data-bid="' + bid + '"]'); for (let i = l.length - 1; i >= 0; i--) if (l[i].offsetParent !== null) return l[i]; return null; };
  function scrollTo(el) {
    try {
      const gig = el.closest('#gig'); const r = el.getBoundingClientRect(); const vis = window.innerHeight - (gig ? 0 : 150);
      if (r.top > 90 && r.bottom < vis - 30) return;
      let sc = el.parentElement; while (sc && sc !== document.body) { const o = getComputedStyle(sc).overflowY; if ((o === 'auto' || o === 'scroll') && sc.scrollHeight > sc.clientHeight + 4) break; sc = sc.parentElement; }
      const dy = r.top - vis * 0.32; if (sc && sc !== document.body) sc.scrollBy({ top: dy, behavior: 'smooth' }); else window.scrollBy({ top: dy, behavior: 'smooth' });
    } catch (e) {}
  }
  let raf = 0, lastQ = -2, lastEl = null;
  function clearHead() { if (lastEl) { lastEl.classList.remove('playhead'); lastEl.style.removeProperty('--pp'); lastEl = null; } document.querySelectorAll('.playhead').forEach(n => { n.classList.remove('playhead'); n.style.removeProperty('--pp'); }); }
  function followTick() {
    raf = 0; A.ticks = (A.ticks || 0) + 1; const e = A.el, t = track(); if (!e || !t || !A.follow) { clearHead(); lastQ = -2; return; }
    const tl = tlGet(); if (!tl) { clearHead(); return; }
    const time = e.currentTime / sc(), q = findQ(tl, time);
    if (q < 0 || time > tl.st[q] + tl.len[q] + 0.5) clearHead();
    else { const bidQ = tl.bids[tl.seq[q]]; let el = barEl(bidQ); if (!el && F.gigOn && F.gigFollow && F.gigFollow(bidQ)) el = barEl(bidQ); if (el) { if (el !== lastEl) { clearHead(); el.classList.add('playhead'); lastEl = el; } el.style.setProperty('--pp', Math.max(0, Math.min(1, (time - tl.st[q]) / tl.len[q])).toFixed(3)); if (q !== lastQ) scrollTo(el); lastQ = q; } }
    if (!e.paused) raf = requestAnimationFrame(followTick);
  }
  const followKick = () => { if (!raf) raf = requestAnimationFrame(followTick); };
  function seekBar(bid) { const tl = tlGet(), e = A.el; if (!tl || !e) return false; const i = tl.bids.indexOf(bid), q = i < 0 ? -1 : tl.seq.indexOf(i); if (q < 0 || q >= tl.st.length) return false; e.currentTime = Math.max(0, tl.st[q]) * sc(); followKick(); return true; }
  /* ---- count-in click ---- */
  let ac = null;
  function countIn() {
    return new Promise(res => {
      const t = track(), sg = song(); const beats = ccsBeatsOf(sg && sg.timeSignature); let mk = 0; if (t && Array.isArray(t.marks) && t.marks.length > 3) { const iv = []; for (let i = 1; i < Math.min(t.marks.length, 12); i++) iv.push(t.marks[i] - t.marks[i - 1]); iv.sort((x, y) => x - y); const L = iv[Math.floor(iv.length / 2)]; if (L > 0.3) mk = 60 * beats / L; } const bpm = (t && t.bpm) || mk || parseFloat(sg && sg.tempo) || 100, dt = 60 / (bpm * A.speed);
      try { const AC = window.AudioContext || window.webkitAudioContext; if (!ac) ac = new AC(); if (ac.resume) ac.resume(); const t0 = ac.currentTime + 0.08;
        for (let i = 0; i < beats; i++) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = i === 0 ? 1600 : 1100; o.connect(g); g.connect(ac.destination); const tt = t0 + i * dt; g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.6, tt + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.07); o.start(tt); o.stop(tt + 0.09); }
        setTimeout(res, (0.08 + beats * dt) * 1000 - 30); } catch (e) { res(); }
    });
  }
  /* ---- tap sync ---- */
  const tapNow = () => (A.el ? A.el.currentTime / sc() : 0);
  function tapBar() { if (!A.el || A.el.paused) { A.msg = 'Start the track, then tap at the start of every bar.'; paint(); return; } const t = track(); const tl = (() => { const sg = song(); const rm = ccsRoadmap(sg); return rm.seq.length; })(); A.taps = A.taps || []; if (A.taps.length >= tl) return; A.taps.push(+tapNow().toFixed(2)); F.buzz && F.buzz(8); paintTap(); }
  function paintTap() { const el = $('#auTapInfo'); if (el) { const n = ccsRoadmap(song()).seq.length; el.textContent = 'Bar ' + Math.min((A.taps || []).length + 1, n) + ' of ' + n; } }
  let bpmTaps = [];
  function tapBpm() { const now = performance.now(); if (bpmTaps.length && now - bpmTaps[bpmTaps.length - 1] > 2000) bpmTaps = []; bpmTaps.push(now); bpmTaps = bpmTaps.slice(-9); if (bpmTaps.length >= 3) { const d = (bpmTaps[bpmTaps.length - 1] - bpmTaps[0]) / (bpmTaps.length - 1); const bpm = Math.round(60000 / d * 10) / 10; if (bpm >= 30 && bpm <= 300) { patch(track().id, { bpm }); const i = $('#auBpm'); if (i) i.value = bpm; } } }
  /* ---- mini player ---- */
  function mini() {
    let el = document.getElementById('aumini'); const e = A.el, t = track();
    const sheetOn = document.getElementById('sheetAudio') && document.getElementById('sheetAudio').classList.contains('on');
    if (!e || !t || sheetOn) { if (el) el.hidden = true; document.body.classList.remove('hasmini'); return; }
    document.body.classList.add('hasmini');
    if (!el) { el = document.createElement('div'); el.id = 'aumini'; document.body.appendChild(el); }
    el.className = F.gigOn ? 'ingig' : ''; el.hidden = false;
    el.innerHTML = '<button data-aum="play" aria-label="Play or pause"><i class="fas fa-' + (e.paused ? 'play' : 'pause') + '"></i></button><span class="aut">' + fmt(e.currentTime / sc()) + '</span><span class="aun">' + esc(t.name) + '</span>' +
      '<button data-aum="follow" class="' + (A.follow ? 'on' : '') + '" aria-label="Follow the chart"><i class="fas fa-location-crosshairs"></i></button><button data-aum="la" aria-label="Loop start here" data-tip="Loop start here">A</button><button data-aum="lb" aria-label="Loop end here" data-tip="Loop end here" class="' + (t.end > 0 ? 'on' : '') + '">B</button>' + (t.end > 0 ? '<button data-aum="lx" aria-label="Clear the loop" data-tip="Clear the loop"><i class="fas fa-xmark"></i></button>' : '') + '<button data-aum="sp">' + Math.round(A.speed * 100) + '%</button><button data-aum="open" aria-label="Audio panel"><i class="fas fa-sliders"></i></button><button data-aum="x" aria-label="Close player"><i class="fas fa-xmark"></i></button>';
  }
  setInterval(() => { const m = document.getElementById('aumini'); if (m && !m.hidden && A.el) { const s = m.querySelector('.aut'); if (s) s.textContent = fmt(A.el.currentTime / sc()); } }, 400);
  document.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-aum]'); if (!b) return; ev.preventDefault(); const e = A.el; if (!e) return; const k = b.dataset.aum;
    if (k === 'play') { if (e.paused) { await startPlay(); } else e.pause(); mini(); }
    else if (k === 'follow') { toggleFollow(); }
    else if (k === 'la' || k === 'lb' || k === 'lx') { const t = track(); if (!t) return; if (!canEd()) { F.toast('Only editors can set a loop.'); return; } const now = +(e.currentTime / sc()).toFixed(2); if (k === 'la') { patch(t.id, { start: now }); if (t.end > 0 && t.end <= now) patch(t.id, { end: 0 }); F.toast('Loop starts at ' + fmt(now)); } else if (k === 'lb') { patch(t.id, { end: now }); if ((t.start || 0) >= now) patch(t.id, { start: 0 }); F.toast('Loop ends at ' + fmt(now)); } else { patch(t.id, { end: 0 }); F.toast('Loop cleared'); } A.loopOn = true; mini(); }
    else if (k === 'sp') { const L = [50, 60, 70, 80, 90, 100, 110], i = L.indexOf(Math.round(A.speed * 100)); A.speed = L[(i + 1) % L.length] / 100; applyRate(); spSave(); mini(); }
    else if (k === 'open') { open(); }
    else if (k === 'x') { stopEl(); clearHead(); mini(); }
  });
  function toggleFollow() { const t = track(); A.follow = !A.follow; if (A.follow && !tlGet()) { A.follow = false; A.msg = 'To follow the chart, set the BPM and the first bar (or tap the bars) in Sync with the chart.'; open(); return; } try { localStorage.setItem('ccs_aufollow', A.follow ? '1' : '0'); } catch (x) {} if (A.follow) followKick(); else clearHead(); mini(); paint(); }
  async function startPlay() { const t = track(), e = A.el; if (!t || !e) return; if (t.end > 0 && e.currentTime >= (t.end - 0.05) * sc()) e.currentTime = (t.start || 0) * sc(); if (A.ci && e.currentTime / sc() < (t.start || 0) + 0.2) { A.msg = ''; await countIn(); } try { await e.play(); } catch (x) { A.msg = 'Tap play again to start the sound.'; } followKick(); }
  document.addEventListener('click', ev => { const b = ev.target.closest('[data-au]'); if (b && b.closest('#sheetAudio')) { ev.preventDefault(); act(b.dataset.au); return; } const o = ev.target.closest('[data-aud]'); if (o) { ev.preventDefault(); F.closeSheets(); setTimeout(open, 150); } });
  document.addEventListener('change', async ev => { const i = ev.target; if (!i || i.id !== 'auFile') return; const f = i.files[0], t = track(); if (A.mode === 'reattach' && f && t) { try { await put(t.id, f); await load(); } catch (x) { A.msg = 'Could not keep that file.'; paint(); } } else addFiles(i.files); i.value = ''; A.mode = 'add'; });
  document.addEventListener('change', ev => { const i = ev.target; if (i && i.id === 'auBpm') { const v = Math.max(0, Math.min(400, +i.value || 0)); patch(track().id, { bpm: v }); A.tlKey = ''; paint(); } });
  /* a different song: stop the old track; keep the playhead alive across re-draws */
  (function () { const prev = F.onRender; let key = null; F.onRender = function () { if (prev) prev(); const c = F.S.cur, k = c ? (c.id || c.mode || '') + ':' + ((c.song && c.song.title) || '') : ''; if (key !== null && k !== key && A.el) { stopEl(); clearHead(); A.sel = null; } key = k; if (A.el && A.follow) followKick(); mini(); }; })();
  F.audioFollowing = () => !!(A.el && !A.el.paused && A.follow && tlGet());
  F.audioSongChanged = () => { const sg = song(), k = sg ? (sg.title || '') + '|' + (sg.artist || '') : ''; const changed = A.songKey !== k; if (A.songKey != null && changed && A.el) { stopEl(); clearHead(); A.sel = null; mini(); } A.songKey = k;
    if ((changed || !A.el) && F.gigOn && window.CCSSET.get().gigAudio && sg && Array.isArray(sg.audio) && sg.audio.length) { A.sel = sg.audio[0].id; A.msg = ''; load().then(() => { if (A.el && F.gigOn) startPlay(); }).catch(() => {}); } };
  /* Gig: load the song's first track straight into the mini player (no sheet) */
  async function quick() { const ts = tracks(); if (!ts.length) { F.toast && F.toast('No practice audio on this song yet. Add it from the chart (More → Practice audio).'); return; } if (!A.el) { A.sel = (ts.find(x => x.id === A.sel) || ts[0]).id; await load(); } if (!A.follow && tlGet()) { A.follow = true; try { localStorage.setItem('ccs_aufollow', '1'); } catch (x) {} } mini(); if (A.el && A.el.paused) await startPlay(); mini(); }
  F.audio = { open, quick, _A: A, _tl: () => tlGet() };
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

/* Chord Chart Studio facelift: PDF and picture scores.
   Files live on this device only, in the same IndexedDB Classic uses ('ccs_pdfscores'), so scores added in either version show in both.
   A score "song" is a normal song with pdfRef {id, name, from, to, pages}, so it can sit in setlists. */
(function () {
  'use strict';
  const F = window.__fl; if (!F) return;
  const { S, C, $, $$, esc, toast, openSheet, closeSheets } = F;
  const DB = {
    db: null,
    open() { if (this.db) return Promise.resolve(this.db); return new Promise((res, rej) => { let r; try { r = indexedDB.open('ccs_pdfscores', 1); } catch (e) { rej(e); return; } r.onupgradeneeded = () => { const d = r.result; ['files', 'blobs', 'ann'].forEach(n => { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, { keyPath: 'id' }); }); }; r.onsuccess = () => { this.db = r.result; this.db.onclose = () => { this.db = null; }; res(this.db); }; r.onerror = () => rej(r.error); }); },
    async run(store, mode, fn) { const d = await this.open(); return new Promise((res, rej) => { const t = d.transaction(store, mode); const rq = fn(t.objectStore(store)); t.oncomplete = () => res(rq ? rq.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); },
    put(s, v) { return this.run(s, 'readwrite', o => o.put(v)); }, get(s, id) { return this.run(s, 'readonly', o => o.get(id)); }
  };
  /* ---- pdf.js, loaded from vendor/ as blob URLs (same approach as Classic) ---- */
  const dynImport = u => (new Function('u', 'return import(u)'))(u);
  let pjs = null;
  function loadPdfJs() {
    if (pjs) return pjs;
    pjs = (async () => {
      const get = async n => { const r = await fetch(new URL('vendor/' + n, document.baseURI).href); if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); };
      const [m, w] = await Promise.all([get('pdf.min.mjs'), get('pdf.worker.min.mjs')]);
      const mUrl = URL.createObjectURL(new Blob([m], { type: 'text/javascript' })), wUrl = URL.createObjectURL(new Blob([w], { type: 'text/javascript' }));
      const mod = await dynImport(mUrl); const lib = mod.getDocument ? mod : (mod.default || mod); lib.GlobalWorkerOptions.workerSrc = wUrl; return lib;
    })().catch(e => { pjs = null; throw e; });
    return pjs;
  }
  const isImg = f => /^image\//.test(f.type || '') || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name || '');
  const docs = {};
  async function addFile(file) {
    const img = isImg(file); const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); let pages = 1, title = String(file.name || 'Score').replace(/\.[^.]+$/, '');
    if (!img) { const lib = await loadPdfJs(); const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise; pages = doc.numPages; try { const m = await doc.getMetadata(); const t = m && m.info && m.info.Title; if (t && String(t).trim().length > 1) title = String(t).trim().slice(0, 120); } catch (e) {} try { doc.destroy(); } catch (e) {} }
    const rec = { id, name: file.name || 'score', kind: img ? 'image' : 'pdf', pages, size: file.size, added: Date.now(), meta: { title, composer: '', key: '', tags: '' }, bookmarks: [] };
    await DB.put('blobs', { id, blob: file }); await DB.put('files', rec); delete docs[id];
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
    return rec;
  }
  async function getDoc(id) {
    if (docs[id]) return docs[id]; const rec = await DB.get('files', id), b = await DB.get('blobs', id); if (!rec || !b || !b.blob) return null; let d;
    if (rec.kind === 'image') { const url = URL.createObjectURL(b.blob); const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('image')); i.src = url; }); d = { rec, kind: 'image', img, n: 1, crops: {}, pages: {} }; }
    else { const lib = await loadPdfJs(); const doc = await lib.getDocument({ data: new Uint8Array(await b.blob.arrayBuffer()), isEvalSupported: false }).promise; d = { rec, kind: 'pdf', doc, n: doc.numPages, pages: {}, crops: {} }; }
    docs[id] = d; return d;
  }
  async function info(d, i) { if (d.kind === 'image') return { w: d.img.naturalWidth, h: d.img.naturalHeight }; if (!d.pages[i]) { const page = await d.doc.getPage(i + 1); const vp = page.getViewport({ scale: 1 }); d.pages[i] = { page, w: vp.width, h: vp.height }; } return d.pages[i]; }
  const FULL = { x0: 0, y0: 0, x1: 1, y1: 1 };
  async function cropOf(d, i) { // trims white margins so the music fills the screen
    if (d.crops[i]) return d.crops[i]; const inf = await info(d, i); const W = 360, sc = W / inf.w, H = Math.max(1, Math.round(inf.h * sc));
    const c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    if (d.kind === 'pdf') await inf.page.render({ canvasContext: ctx, viewport: inf.page.getViewport({ scale: sc }), canvas: c }).promise; else ctx.drawImage(d.img, 0, 0, W, H);
    const dat = ctx.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 4; if (dat[k] < 225 || dat[k + 1] < 225 || dat[k + 2] < 225) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    let r = FULL; if (x1 > x0 && y1 > y0) { const m = 0.014; r = { x0: Math.max(0, x0 / W - m), y0: Math.max(0, y0 / H - m), x1: Math.min(1, (x1 + 1) / W + m), y1: Math.min(1, (y1 + 1) / H + m) }; if ((r.x1 - r.x0) * (r.y1 - r.y0) < 0.2) r = FULL; }
    d.crops[i] = r; return r;
  }
  // draws page i into canvas, fitted inside maxW x maxH css pixels
  async function renderPage(d, i, canvas, maxW, maxH, crop, dpr, alive) {
    const inf = await info(d, i); const cw = crop.x1 - crop.x0, ch = crop.y1 - crop.y0; const fit = Math.min(maxW / (inf.w * cw), maxH / (inf.h * ch)); let sc = fit * dpr; const px = inf.w * cw * sc * inf.h * ch * sc; if (px > 11e6) sc *= Math.sqrt(11e6 / px);
    const W = Math.max(1, Math.round(inf.w * cw * sc)), H = Math.max(1, Math.round(inf.h * ch * sc)); const off = document.createElement('canvas'); off.width = W; off.height = H; const ctx = off.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    if (d.kind === 'pdf') { const vp = inf.page.getViewport({ scale: sc, offsetX: -crop.x0 * inf.w * sc, offsetY: -crop.y0 * inf.h * sc }); await inf.page.render({ canvasContext: ctx, viewport: vp, canvas: off }).promise; } else ctx.drawImage(d.img, crop.x0 * inf.w, crop.y0 * inf.h, cw * inf.w, ch * inf.h, 0, 0, W, H);
    if (alive && !alive()) return; canvas.width = W; canvas.height = H; canvas.style.width = (W / dpr) + 'px'; canvas.style.height = (H / dpr) + 'px'; canvas.getContext('2d').drawImage(off, 0, 0);
  }
  const range = ref => { const n = Math.max(1, ref.pages || 1); const from = Math.max(1, +ref.from || 1), to = Math.min(n, +ref.to || n); const a = []; for (let p = from; p <= to; p++) a.push(p - 1); return a; };
  /* ---- reader overlay ---- */
  const R = { on: false, ref: null, doc: null, pages: [], at: 0, crop: true, ui: true, tok: 0, title: '', nav: null };
  const dual = () => window.innerWidth >= 900 && window.innerWidth > window.innerHeight;
  function readerEl() { let el = $('#score'); if (!el) { el = document.createElement('div'); el.id = 'score'; document.body.appendChild(el); } return el; }
  async function openReader(song, nav) {
    const ref = song && song.pdfRef; if (!ref) return; const el = readerEl(); R.on = true; R.ref = ref; R.title = song.title || 'Score'; R.at = 0; R.nav = nav || null; R.tok++; R.ui = true;
    el.className = 'score on'; el.innerHTML = '<div class="sc-top"><button data-sc="close">‹ Close</button><b>' + esc(R.title) + '</b><span id="scPg"></span><button data-sc="crop" id="scCrop">Trim</button></div><div class="sc-stage" id="scStage"><div class="sc-msg">Opening score…</div></div><div class="sc-hint">Swipe or tap the sides to turn the page</div>';
    try { R.doc = await getDoc(ref.id); if (!R.doc) throw new Error('missing'); } catch (e) { $('#scStage').innerHTML = '<div class="sc-msg">This score file isn’t on this device.<br><small>PDF and picture scores are stored on the device where they were added. Add the file again here from Export &amp; import.</small></div>'; return; }
    R.pages = range(ref).filter(p => p < R.doc.n); paintReader();
  }
  async function paintReader() {
    const st = $('#scStage'); if (!st || !R.doc) return; const my = ++R.tok; const two = dual() && R.pages.length > 1; const idxs = [R.at]; if (two && R.at + 1 < R.pages.length) idxs.push(R.at + 1);
    const W = st.clientWidth, H = st.clientHeight, dpr = Math.min(3, window.devicePixelRatio || 1), each = two ? Math.floor(W / 2) - 6 : W - 4;
    st.innerHTML = idxs.map(() => '<canvas></canvas>').join(''); const cvs = [...st.children];
    $('#scPg').textContent = (R.at + 1) + (idxs.length > 1 ? '–' + (R.at + 2) : '') + ' / ' + R.pages.length;
    const cb = $('#scCrop'); if (cb) cb.classList.toggle('on', R.crop);
    try { await Promise.all(idxs.map(async (k, j) => { const p = R.pages[k]; const crop = R.crop ? await cropOf(R.doc, p) : FULL; await renderPage(R.doc, p, cvs[j], each, H - 4, crop, dpr, () => my === R.tok); })); } catch (e) { if (my === R.tok) st.innerHTML = '<div class="sc-msg">Could not draw this page.</div>'; }
    // warm the next page
    const nx = R.pages[R.at + idxs.length]; if (nx != null) { try { cropOf(R.doc, nx); } catch (e) {} }
  }
  function turn(dir) {
    const step = dual() ? 2 : 1; const n = R.at + dir * step;
    if (n < 0) { if (R.nav && R.nav.prev) { closeReader(); R.nav.prev(); } return; }
    if (n >= R.pages.length) { if (R.nav && R.nav.next) { closeReader(); R.nav.next(); } else toast('Last page'); return; }
    R.at = n; paintReader();
  }
  function closeReader() { R.on = false; R.tok++; const el = $('#score'); if (el) { el.className = 'score'; el.innerHTML = ''; } }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-sc]'); if (b) { const k = b.dataset.sc; if (k === 'close') closeReader(); else if (k === 'crop') { R.crop = !R.crop; paintReader(); } else if (k === 'open') { const s = S.cur && S.cur.song; if (s) openReader(s); } return; }
    if (R.on && e.target.closest('.sc-stage')) { const r = e.target.closest('.sc-stage').getBoundingClientRect(), x = (e.clientX - r.left) / r.width; if (x < 0.3) turn(-1); else if (x > 0.7) turn(1); else { R.ui = !R.ui; $('#score').classList.toggle('bare', !R.ui); } }
  });
  let sx = null; document.addEventListener('touchstart', e => { if (R.on && e.target.closest && e.target.closest('.sc-stage') && e.touches.length === 1) sx = { x: e.touches[0].clientX, y: e.touches[0].clientY }; else sx = null; }, { passive: true });
  document.addEventListener('touchend', e => { if (!sx || !R.on) return; const t = e.changedTouches[0], dx = t.clientX - sx.x, dy = t.clientY - sx.y; sx = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { turn(dx < 0 ? 1 : -1); window.__scSwallow = Date.now() + 400; } }, { passive: true });
  document.addEventListener('click', e => { if (window.__scSwallow && Date.now() < window.__scSwallow && e.target.closest && e.target.closest('.sc-stage')) { e.stopPropagation(); e.preventDefault(); } }, true);
  document.addEventListener('keydown', e => { if (!R.on) return; if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); turn(1); } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); turn(-1); } else if (e.key === 'Escape') closeReader(); });
  window.addEventListener('resize', () => { if (R.on) paintReader(); });
  /* ---- making a score song, and the chart page for one ---- */
  function scoreSong(rec) {
    const s = C.getFreshSong(); s.title = String((rec.meta && rec.meta.title) || rec.name).toUpperCase().slice(0, 200); s.artist = (rec.meta && rec.meta.composer) || ''; s.key = (rec.meta && rec.meta.key) || s.key; s.sections = [];
    s.pdfRef = { id: rec.id, name: rec.name, from: 1, to: rec.pages, pages: rec.pages }; return s;
  }
  async function importScore(file) {
    toast('Reading ' + file.name + '…'); const rec = await addFile(file); return scoreSong(rec);
  }
  F.scoreCard = s => '<div class="scorecard"><i class="fas fa-file-pdf"></i><h3>' + esc(s.title || 'Score') + '</h3><p>PDF score · ' + range(s.pdfRef).length + ' page' + (range(s.pdfRef).length === 1 ? '' : 's') + '<br>' + esc(s.pdfRef.name || '') + '</p><button class="btn" data-sc="open">Open score</button><div class="legend" style="margin-top:10px">Score files stay on the device where you added them. The song itself, its title and its place in setlists sync as usual.</div></div>';
  // thumbnail of page 1 for setlists and lists
  F.scoreThumb = async song => { try { const ref = song.pdfRef; const d = await getDoc(ref.id); if (!d) return null; const p = range(ref)[0]; const c = document.createElement('canvas'); await renderPage(d, p, c, 216, 156, await cropOf(d, p), 1); const o = document.createElement('canvas'); o.width = 216; o.height = 156; const g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 216, 156); const k = Math.min(216 / c.width, 156 / c.height); g.drawImage(c, 0, 0, c.width * k, c.height * k); return o.toDataURL('image/jpeg', 0.82); } catch (e) { return null; } };
  let lastKey = null; const prevR = F.onRender;
  F.onRender = function () { if (prevR) prevR(); const c = S.cur, s = c && c.song; if (!s || !s.pdfRef) { lastKey = null; return; } const key = (c.id || c.mode) + ':' + s.pdfRef.id; if (key !== lastKey && S.view === 'chart' && !R.on) { lastKey = key; openReader(s); } };
  F.score = { openReader, closeReader, importScore, getDoc, range, renderPage, cropOf, info, isOn: () => R.on, turn, FULL, dual };
})();

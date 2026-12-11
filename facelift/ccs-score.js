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
  const R = { on: false, ref: null, doc: null, pages: [], at: 0, crop: true, ui: true, tok: 0, title: '', nav: null, half: false, hs: 0, pen: false, tool: 'pen', col: '#111111', ann: {}, views: [], panel: '' };
  const dual = () => window.innerWidth >= 900 && window.innerWidth > window.innerHeight;
  function readerEl() { let el = $('#score'); if (!el) { el = document.createElement('div'); el.id = 'score'; document.body.appendChild(el); } return el; }
  async function openReader(song, nav) {
    const ref = song && song.pdfRef; if (!ref) return; const el = readerEl(); R.on = true; R.ref = ref; R.title = song.title || 'Score'; R.at = 0; R.nav = nav || null; R.tok++; R.ui = true; R.half = false; R.hs = 0; R.pen = false; R.panel = ''; R.ann = {}; R.views = [];
    el.className = 'score on'; el.innerHTML = '<div class="sc-top"><button data-sc="close">‹ Close</button><b>' + esc(R.title) + '</b><span id="scPg"></span><button data-sc="crop" id="scCrop">Trim</button></div><div class="sc-stage" id="scStage"><div class="sc-msg">Opening score…</div></div><div class="sc-bar" id="scBar"></div><div class="sc-hint">Swipe or tap the sides to turn the page</div><div class="sc-panel" id="scPanel"></div>';
    try { R.doc = await getDoc(ref.id); if (!R.doc) throw new Error('missing'); } catch (e) { $('#scStage').innerHTML = '<div class="sc-msg">This score file isn’t on this device.<br><small>PDF and picture scores are stored on the device where they were added. Add the file again here from Export &amp; import.</small></div>'; return; }
    R.pages = range(ref).filter(p => p < R.doc.n); try { const a = await DB.get('ann', 'fl_' + ref.id); R.ann = (a && a.pages) || {}; } catch (e) { R.ann = {}; } paintReader();
  }
  const halfOf = (c, top) => { const m = (c.y0 + c.y1) / 2; return top ? { x0: c.x0, x1: c.x1, y0: c.y0, y1: m } : { x0: c.x0, x1: c.x1, y0: m, y1: c.y1 }; };
  async function paintReader() {
    const st = $('#scStage'); if (!st || !R.doc) return; const my = ++R.tok; const half = R.half && !dual(); const two = !half && dual() && R.pages.length > 1;
    const W = st.clientWidth, H = st.clientHeight, dpr = Math.min(3, window.devicePixelRatio || 1);
    /* slots: what each canvas shows. Full page(s), or half-page turn: next page's top half over this page's bottom half */
    let slots = [];
    if (half) { const k = Math.floor(R.hs / 2); slots = R.hs % 2 === 0 ? [{ k, part: 'full' }] : [{ k: k + 1, part: 'top' }, { k, part: 'bot' }]; if (R.hs % 2 === 1 && k + 1 >= R.pages.length) slots = [{ k, part: 'full' }]; }
    else { slots = [{ k: R.at, part: 'full' }]; if (two && R.at + 1 < R.pages.length) slots.push({ k: R.at + 1, part: 'full' }); }
    const each = two ? Math.floor(W / 2) - 6 : W - 4, hh = slots.length === 2 && half ? Math.floor((H - 10) / 2) : H - 4;
    st.innerHTML = slots.map(() => '<div class="sc-pg"><canvas></canvas><canvas class="sc-ov"></canvas></div>').join(''); const wraps = [...st.children]; R.views = [];
    const shown = half ? Math.floor(R.hs / 2) : R.at; $('#scPg').textContent = (shown + 1) + (!half && slots.length > 1 ? '–' + (shown + 2) : '') + ' / ' + R.pages.length;
    const cb = $('#scCrop'); if (cb) cb.classList.toggle('on', R.crop); scBar();
    try { await Promise.all(slots.map(async (sl, j) => { const p = R.pages[sl.k]; let crop = R.crop ? await cropOf(R.doc, p) : FULL; if (sl.part !== 'full') crop = halfOf(crop, sl.part === 'top'); const cv = wraps[j].children[0], ov = wraps[j].children[1]; await renderPage(R.doc, p, cv, each, hh, crop, dpr, () => my === R.tok); if (my !== R.tok) return; ov.width = cv.width; ov.height = cv.height; ov.style.width = cv.style.width; ov.style.height = cv.style.height; R.views[j] = { p, crop, cv, ov }; drawAnn(R.views[j]); })); } catch (e) { if (my === R.tok) st.innerHTML = '<div class="sc-msg">Could not draw this page.</div>'; }
    const nx = R.pages[(half ? Math.floor(R.hs / 2) + 1 : R.at + slots.length)]; if (nx != null) { try { cropOf(R.doc, nx); } catch (e) {} }
  }
  /* ---- markings (pen, highlighter), saved per score file on this device ---- */
  function drawAnn(v) {
    if (!v || !v.ov) return; const g = v.ov.getContext('2d'); g.clearRect(0, 0, v.ov.width, v.ov.height); const cw = v.crop.x1 - v.crop.x0, ch = v.crop.y1 - v.crop.y0;
    (R.ann[v.p] || []).forEach(s => strokePath(g, v, s, cw, ch));
  }
  function strokePath(g, v, s, cw, ch) {
    const pts = s.pts; if (!pts || pts.length < 2) return; g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = s.c; g.globalAlpha = s.a || 1; g.lineWidth = Math.max(1, s.w * v.ov.width); g.beginPath();
    for (let i = 0; i < pts.length; i += 2) { const x = (pts[i] - v.crop.x0) / cw * v.ov.width, y = (pts[i + 1] - v.crop.y0) / ch * v.ov.height; if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    if (pts.length === 2) g.lineTo((pts[0] - v.crop.x0) / cw * v.ov.width + 0.1, (pts[1] - v.crop.y0) / ch * v.ov.height); g.stroke(); g.restore();
  }
  let annT = null; const annSave = () => { clearTimeout(annT); annT = setTimeout(() => { try { DB.put('ann', { id: 'fl_' + R.ref.id, pages: R.ann }); } catch (e) {} }, 400); };
  const TOOLS = { pen: { w: 0.0045, a: 1 }, hi: { w: 0.02, a: 0.35 } };
  let drawing = null;
  document.addEventListener('pointerdown', e => {
    if (!R.on || !R.pen) return; const ov = e.target.closest && e.target.closest('.sc-ov'); if (!ov) return; const v = R.views.find(x => x && x.ov === ov); if (!v) return; if (e.pointerType === 'touch' && R.penSeen) return; if (e.pointerType === 'pen') R.penSeen = true;
    e.preventDefault(); ov.setPointerCapture && ov.setPointerCapture(e.pointerId); const t = TOOLS[R.tool] || TOOLS.pen; drawing = { v, s: { c: R.tool === 'hi' ? (R.col === '#111111' ? '#ffd400' : R.col) : R.col, w: t.w * (e.pressure > 0 && e.pointerType === 'pen' ? 0.6 + e.pressure : 1), a: t.a, pts: [] } }; addPt(e);
  }, true);
  function addPt(e) { const d = drawing; if (!d) return; const r = d.v.ov.getBoundingClientRect(), cw = d.v.crop.x1 - d.v.crop.x0, ch = d.v.crop.y1 - d.v.crop.y0; const nx = d.v.crop.x0 + Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * cw, ny = d.v.crop.y0 + Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) * ch; d.s.pts.push(+nx.toFixed(4), +ny.toFixed(4)); const g = d.v.ov.getContext('2d'); drawAnn(d.v); strokePath(g, d.v, d.s, cw, ch); }
  document.addEventListener('pointermove', e => { if (drawing) { e.preventDefault(); addPt(e); } }, { passive: false });
  const endDraw = () => { if (!drawing) return; const d = drawing; drawing = null; if (d.s.pts.length >= 2) { (R.ann[d.v.p] = R.ann[d.v.p] || []).push(d.s); annSave(); } drawAnn(d.v); };
  document.addEventListener('pointerup', endDraw); document.addEventListener('pointercancel', endDraw);
  function undoAnn() { const v = R.views.filter(Boolean).slice(-1)[0] || R.views[0]; if (!v) return; const arr = (R.ann[v.p] || []); if (arr.length) { arr.pop(); annSave(); drawAnn(v); } else toast('Nothing to undo on this page'); }
  function clearAnn() { R.views.filter(Boolean).forEach(v => { delete R.ann[v.p]; drawAnn(v); }); annSave(); }
  /* ---- bottom bar, bookmarks, details ---- */
  const curPage = () => (R.half && !dual() ? Math.floor(R.hs / 2) : R.at);
  function scBar() {
    const b = $('#scBar'); if (!b) return; const pg = R.pages[curPage()] + 1, bm = (R.doc.rec.bookmarks || []).some(x => x.page === pg);
    if (R.pen) { const C2 = ['#111111', '#d92d20', '#1d4ed8', '#16a34a']; b.innerHTML = '<button data-sc="pen"' + (R.tool === 'pen' ? ' class="on"' : '') + '>Pen</button><button data-sc="hi"' + (R.tool === 'hi' ? ' class="on"' : '') + '>Highlight</button>' + C2.map(c => '<button data-sc="col" data-c="' + c + '" class="dot' + (R.col === c ? ' on' : '') + '" style="--c:' + c + '" aria-label="Colour"></button>').join('') + '<button data-sc="undo">Undo</button><button data-sc="clr">Clear page</button><button data-sc="penoff" class="on">Done</button>'; return; }
    b.innerHTML = '<button data-sc="bm" class="' + (bm ? 'on' : '') + '">' + (bm ? '★ Marked' : '☆ Mark page') + '</button><button data-sc="marks">Bookmarks</button><button data-sc="penon">Mark up</button><button data-sc="half" class="' + (R.half ? 'on' : '') + '"' + (dual() ? ' disabled' : '') + '>Half-page turn</button><button data-sc="det">Details</button>';
  }
  const saveRec = () => DB.put('files', R.doc.rec);
  function panel(html) { const el = $('#scPanel'); if (!el) return; if (!html) { el.className = 'sc-panel'; el.innerHTML = ''; R.panel = ''; return; } el.innerHTML = html; el.className = 'sc-panel on'; }
  function marksPanel() {
    const bm = (R.doc.rec.bookmarks || []).slice().sort((a, b) => a.page - b.page);
    panel('<div class="sc-ph"><b>Bookmarks</b><button data-sc="pclose">Close</button></div>' + (bm.length ? bm.map(x => '<div class="sc-row"><button data-sc="goto" data-p="' + x.page + '" class="grow">p. ' + x.page + ' · ' + esc(x.label || 'Page ' + x.page) + '</button><button data-sc="bmdel" data-p="' + x.page + '" aria-label="Remove">✕</button></div>').join('') : '<div class="sc-msg">No bookmarks yet. Use “Mark page” on a page you want to jump back to.</div>'));
  }
  function detailsPanel() {
    const s = (S.cur && S.cur.song) || {}, m = R.doc.rec.meta || {}, ed = F.canEdit(), ref = R.ref;
    panel('<div class="sc-ph"><b>Score details</b><button data-sc="pclose">Close</button></div><div class="sc-form"><label>Title<input id="scT" value="' + esc(s.title || m.title || '') + '"></label><label>Composer / artist<input id="scA" value="' + esc(s.artist || m.composer || '') + '"></label><label>Key<input id="scK" value="' + esc(s.key || m.key || '') + '"></label><label>Tags (comma separated)<input id="scG" value="' + esc((s.tags || []).join(', ')) + '" placeholder="Pop, Fest2026"></label>' +
      '<label>Pages to use: from <input id="scF" inputmode="numeric" style="width:64px" value="' + (+ref.from || 1) + '"> to <input id="scTo" inputmode="numeric" style="width:64px" value="' + (+ref.to || ref.pages || R.doc.n) + '"> of ' + R.doc.n + '</label><button class="btn" data-sc="detsave"' + (ed ? '' : ' disabled') + '>Save</button></div>');
  }
  async function detSave() {
    const g = id => (($('#' + id) || {}).value || '').trim(); const from = Math.max(1, Math.min(R.doc.n, parseInt(g('scF'), 10) || 1)), to = Math.max(from, Math.min(R.doc.n, parseInt(g('scTo'), 10) || R.doc.n));
    const tags = []; g('scG').split(/[,;\s]+/).forEach(t => { t = t.replace(/^#+/, '').slice(0, 24); if (t && !tags.some(x => x.toLowerCase() === t.toLowerCase()) && tags.length < 12) tags.push(t); });
    F.mutate(s => { s.title = g('scT').toUpperCase().slice(0, 200) || s.title; s.artist = g('scA').slice(0, 120); s.key = g('scK').slice(0, 10); if (tags.length) s.tags = tags; else delete s.tags; if (s.pdfRef) { s.pdfRef.from = from; s.pdfRef.to = to; } });
    const cs = S.cur && S.cur.song; R.doc.rec.meta = Object.assign({}, R.doc.rec.meta, { title: g('scT'), composer: g('scA'), key: g('scK'), tags: tags.join(', ') }); await saveRec();
    if (cs) { R.ref = cs.pdfRef || R.ref; R.title = cs.title || R.title; const tb = document.querySelector('#score .sc-top b'); if (tb) tb.textContent = R.title; }
    R.pages = range(R.ref).filter(q => q < R.doc.n); R.at = Math.min(R.at, Math.max(0, R.pages.length - 1)); R.hs = Math.min(R.hs, Math.max(0, 2 * (R.pages.length - 1))); panel(''); paintReader(); toast('Saved');
  }
  function turn(dir) {
    if (R.half && !dual()) { const n = R.hs + dir, max = 2 * (R.pages.length - 1); if (n < 0) { if (R.nav && R.nav.prev) { closeReader(); R.nav.prev(); } return; } if (n > max) { if (R.nav && R.nav.next) { closeReader(); R.nav.next(); } else toast('Last page'); return; } R.hs = n; R.at = Math.floor(n / 2); paintReader(); return; }
    const step = dual() ? 2 : 1; const n = R.at + dir * step;
    if (n < 0) { if (R.nav && R.nav.prev) { closeReader(); R.nav.prev(); } return; }
    if (n >= R.pages.length) { if (R.nav && R.nav.next) { closeReader(); R.nav.next(); } else toast('Last page'); return; }
    R.at = n; paintReader();
  }
  function closeReader() { R.on = false; R.pen = false; R.tok++; const el = $('#score'); if (el) { el.className = 'score'; el.innerHTML = ''; } }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-sc]'); if (b) { const k = b.dataset.sc; if (k === 'close') closeReader(); else if (k === 'crop') { R.crop = !R.crop; paintReader(); } else if (k === 'open') { const s = S.cur && S.cur.song; if (s) openReader(s); }
      else if (!R.on) return;
      else if (k === 'bm') { const pg = R.pages[curPage()] + 1, a = R.doc.rec.bookmarks = R.doc.rec.bookmarks || [], i = a.findIndex(x => x.page === pg); if (i >= 0) a.splice(i, 1); else a.push({ page: pg, label: 'Page ' + pg }); saveRec(); scBar(); toast(i >= 0 ? 'Bookmark removed' : 'Page marked'); }
      else if (k === 'marks') marksPanel(); else if (k === 'det') detailsPanel(); else if (k === 'pclose') panel('');
      else if (k === 'goto') { const pg = +b.dataset.p - 1, ix = R.pages.indexOf(pg); if (ix >= 0) { R.at = ix; R.hs = ix * 2; panel(''); paintReader(); } else toast('That page is outside the pages in use'); }
      else if (k === 'bmdel') { const a = R.doc.rec.bookmarks || []; const i = a.findIndex(x => x.page === +b.dataset.p); if (i >= 0) a.splice(i, 1); saveRec(); marksPanel(); scBar(); }
      else if (k === 'half') { if (dual()) return; R.half = !R.half; if (R.half) R.hs = R.at * 2; else R.at = Math.floor(R.hs / 2); paintReader(); toast(R.half ? 'Half-page turn: the next page’s top appears while you finish this one' : 'Whole pages'); }
      else if (k === 'penon') { R.pen = true; R.half = R.half; const s = $('#score'); s.classList.add('pen'); scBar(); toast('Mark up: draw on the page. Turning pages is paused.'); }
      else if (k === 'penoff') { R.pen = false; $('#score').classList.remove('pen'); scBar(); }
      else if (k === 'pen' || k === 'hi') { R.tool = k; scBar(); } else if (k === 'col') { R.col = b.dataset.c; scBar(); }
      else if (k === 'undo') undoAnn(); else if (k === 'clr') clearAnn(); else if (k === 'detsave') detSave();
      return; }
    if (R.on && !R.pen && e.target.closest('.sc-stage')) { const r = e.target.closest('.sc-stage').getBoundingClientRect(), x = (e.clientX - r.left) / r.width; if (x < 0.3) turn(-1); else if (x > 0.7) turn(1); else { R.ui = !R.ui; $('#score').classList.toggle('bare', !R.ui); } }
  });
  let sx = null; document.addEventListener('touchstart', e => { if (R.on && !R.pen && e.target.closest && e.target.closest('.sc-stage') && e.touches.length === 1) sx = { x: e.touches[0].clientX, y: e.touches[0].clientY }; else sx = null; }, { passive: true });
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

/* Chord Chart Studio facelift: PDF and JPG export with no libraries.
   One layout routine makes a list of drawing ops per page; one backend writes a vector PDF, the other paints canvases. */
(function () {
  'use strict';
  const MX = 40, MT = 44, MB = 46, ROW = 38;
  const mctx = (() => { const c = document.createElement('canvas'); return c.getContext('2d'); })();
  /* Real Book style draws with Petaluma Script (one weight, so no bold) */
  const FAM0 = 'Helvetica, Arial, sans-serif', FAMB = '"Petaluma Script", Helvetica, Arial, sans-serif'; let BOOK = false;
  const fontCss = (sz, bold, ital) => BOOK ? sz + 'px ' + FAMB : (ital ? 'italic ' : '') + (bold ? 'bold ' : '') + sz + 'px ' + FAM0;
  const mw = (s, sz, bold, ital) => { mctx.font = fontCss(sz, bold, ital); return mctx.measureText(String(s)).width; };
  const MODS = ['_H', '_S', '_T', '_P'];
  function splitChord(raw) {
    let b = String(raw || ''), mods = ''; MODS.forEach(m => { if (b.indexOf(m) >= 0) { b = b.replace(m, ''); mods += m; } }); if (b.indexOf('.') >= 0) { b = b.replace('.', ''); mods += '.'; }
    return { base: b, mods };
  }
  /* one handwritten stroke as drawing ops; strokes recorded with Apple Pencil pressure become short segments of varying width */
  function pushInk(ops, st, map, wpx) {
    const src = st.points, pts = src.map(map), col = darken(st.color), vary = src.length > 2 && src.some(q => q.p != null);
    if (vary) { const f = q => 0.3 + 1.4 * (q.p == null ? 0.5 : q.p); for (let i = 1; i < pts.length; i++) ops.push({ t: 'stroke', pts: [pts[i - 1], pts[i]], w: Math.max(0.5, wpx * (f(src[i - 1]) + f(src[i])) / 2), col }); }
    else ops.push({ t: 'stroke', pts, w: Math.max(0.6, wpx), col });
  }
  // opts: { getChord(raw) -> display string, meta: string[] }
  function layout(song, opts) {
    opts = opts || {}; const gc = opts.getChord || (x => x); const pages = []; let ops, y; const style = opts.style || 'open'; BOOK = style === 'book'; const letter = opts.paper === 'letter', PW = 595 + (letter ? 17 : 0), PH = letter ? 792 : 842; pages.pw = PW; pages.ph = PH; pages.book = BOOK; let barNo = 0;
    let tieCarry = false; let lastBot = MT - 20; const newPage = () => { ops = []; pages.push(ops); y = MT; tieCarry = false; lastBot = MT - 20; };
    const T = (x, yy, s, sz, o) => ops.push(Object.assign({ t: 'text', x, y: yy, s: String(s), sz }, o || {}));
    const L = (x1, y1, x2, y2, w) => ops.push({ t: 'line', x1, y1, x2, y2, w: w || 1 });
    const D = (x, yy, r) => ops.push({ t: 'dot', x, y: yy, r: r || 1.6 });
    const RR = (x, yy, w, h, r, fill) => ops.push({ t: 'rrect', x, y: yy, w, h, r, fill });
    const W = PW - 2 * MX;
    /* handwriting that is tied to a bar or a line (see the pencil in app.js): drawn here so it follows the music on every page size */
    const anch = opts.ink === false ? [] : (song.strokes || []).filter(s => s && s.a && s.points && s.points.length), byBar = new Map(), byLine = new Map();
    if (anch.length) { const barLine = new Map(); (song.sections || []).forEach(sc => (sc.lines || []).forEach(l => l.forEach(b => barLine.set(b.bid, l)))); const add = (m, k, s) => { if (!m.has(k)) m.set(k, []); m.get(k).push(s); }; anch.forEach(s => { if (s.a.k === 'b') { if (barLine.has(s.a.b)) add(byBar, s.a.b, s); } else { const l = barLine.get(s.a.b); if (l) add(byLine, l, s); } }); }
    const MAXHH = (PH - MB - MT) / 2 - 30;
    const inkLine = (line, bw) => {
      const r = { hh: ROW / 2 - 6, upN: 0, dnN: 0, bars: [], free: [] }; if (!anch.length) return r; let mn = 0, mx = 0;
      line.forEach((b, i) => (byBar.get(b.bid) || []).forEach(s => { r.bars.push({ s, i }); const hw = (s.size || 3) * bw / s.a.w / 2; s.points.forEach(q => { mn = Math.min(mn, q.y * bw - hw); mx = Math.max(mx, q.y * bw + hw); }); }));
      r.hh = Math.min(MAXHH, Math.max(r.hh, -mn + 2, mx + 2));
      (byLine.get(line) || []).forEach(s => { r.free.push(s); const hw = (s.size || 3) * W / s.a.w / 2; s.points.forEach(q => { const yy = q.y * W; if (s.a.e === 't') r.upN = Math.max(r.upN, hw - yy); else r.dnN = Math.max(r.dnN, yy + hw); }); });
      r.dnN = Math.min(r.dnN, MAXHH);
      return r;
    };
    newPage();
    T(PW / 2, y + 18, String(song.title || 'Untitled'), 22, { bold: 1, align: 'c' }); y += 30;
    if (song.artist) { T(PW / 2, y + 10, String(song.artist), 12, { align: 'c', gray: 1 }); y += 18; }
    const meta = [song.key && ('Key ' + song.key), song.tempo && (song.tempo + ' BPM'), song.timeSignature, Number(song.capo) ? 'Capo ' + song.capo : ''].filter(Boolean).join('   ·   ');
    if (meta) { T(PW / 2, y + 10, meta, 10, { align: 'c', gray: 1 }); y += 16; }
    (opts.notes || []).forEach(n => { T(PW / 2, y + 9, n, 9, { align: 'c', gray: 1, ital: 1 }); y += 13; });
    y += 14; lastBot = y - 10;
    const bpl = Math.max(2, Math.min(8, Number(song.barsPerLine) || 4));
    /* time signature markers: shown on the first bar and wherever the meter changes (same rule as the screen) */
    const tsShow = new Map(); { let cur = String(song.timeSignature || '4/4'), first = true; (song.sections || []).forEach(sc => (sc.lines || []).forEach(l => l.forEach(b => { let show = false; if (b.timeSignature && b.timeSignature !== cur) { cur = String(b.timeSignature); show = true; } if (first) { show = true; first = false; } if (show) tsShow.set(b, cur); }))); }
    (song.sections || []).forEach(sec => {
      const sb = sec.lines && sec.lines[0] && sec.lines[0][0] && sec.lines[0][0].pageBreak;
      if ((sb && y > MT + 20) || y + 16 + ROW > PH - MB) newPage();
      if (BOOK) { const nm = String(sec.name || 'Section'), w = mw(nm, 15) + 10; T(MX + 5, y + 13, nm, 15); L(MX, y - 1, MX + w, y - 1, 1.6); L(MX, y + 18, MX + w, y + 18, 1.6); L(MX, y - 1, MX, y + 18, 1.6); L(MX + w, y - 1, MX + w, y + 18, 1.6); y += 26; lastBot = y - 7; }
      else { T(MX, y + 11, String(sec.name || 'Section').toUpperCase(), 10, { bold: 1 }); y += 20; lastBot = y - 7; }
      (sec.lines || []).forEach((line, li) => {
        if (!line.length) return;
        const brk = li > 0 && line[0] && line[0].pageBreak;
        const n = Math.max(line.length, bpl), bw = W / n, WS = line.map(b => b.w > 0 ? b.w : 1), LEAD = (line[0] && line[0].lead > 0) ? line[0].lead : 0, TAIL = (line[line.length - 1] && line[line.length - 1].tail > 0) ? line[line.length - 1].tail : 0, CUST = LEAD > 0 || TAIL > 0 || WS.some(w => w !== 1), UW = CUST ? W / Math.max(WS.reduce((a, c) => a + c, 0) + LEAD + TAIL, bpl) : bw, BWS = WS.map(w => CUST ? w * UW : bw), XS = BWS.map((_, i) => MX + (CUST ? (LEAD + WS.slice(0, i).reduce((a, c) => a + c, 0)) * UW : i * bw)), ik = inkLine(line, bw), rowH = 2 * ik.hh + 12; let up = Math.max(0, lastBot + ik.upN - (y + 6)), dn = Math.max(0, ik.dnN - 12);
        if ((brk && y > MT + 20) || y + up + rowH + dn > PH - MB) { newPage(); up = Math.max(0, lastBot + ik.upN - (y + 6)); if (li > 0 || brk) { T(MX, y + 9, String(sec.name || '').toUpperCase() + ' (cont.)', 8, { gray: 1 }); y += 14; lastBot = y - 4; up = Math.max(0, lastBot + ik.upN - (y + 6)); } }
        y += up; const top = y + 6, bot = y + rowH - 6; let tie = null; const arc = (x1, x2, yy) => { const d = Math.max(3, Math.min(7, (x2 - x1) / 5)); let px = x1, py = yy; for (let s = 1; s <= 12; s++) { const t = s / 12, nx2 = x1 + (x2 - x1) * t, ny = yy + d * Math.sin(Math.PI * t); L(px, py, nx2, ny, 0.9); px = nx2; py = ny; } };
        if (style === 'table') { const tx0 = XS[0], tx1 = XS[line.length - 1] + BWS[line.length - 1]; L(tx0, top, tx1, top, 1.4); L(tx0, bot, tx1, bot, 1.4); }
        if (style === 'cards') line.forEach((bar, i) => RR(XS[i] + 1.5, top, BWS[i] - 3, bot - top, 7, 0.945));
        line.forEach((bar, i) => {
          const bw = BWS[i], x0 = XS[i], x1 = x0 + bw;
          const mid = (top + bot) / 2;
          const draw = (x, t) => {
            if (!t) return; const th = 2.6, tn = 1.1;
            if (t === 's') { if (style !== 'cards') L(x, top, x, bot, style === 'table' ? 1.3 : tn); }
            else if (t === 'd') { L(x - 2.4, top, x - 2.4, bot, tn); L(x + 2.4, top, x + 2.4, bot, tn); }
            else if (t === 'er') { L(x, top, x, bot, th); L(x - 4.6, top, x - 4.6, bot, tn); D(x - 9, mid - 4.5); D(x - 9, mid + 4.5); }
            else if (t === 'sr') { L(x, top, x, bot, th); L(x + 4.6, top, x + 4.6, bot, tn); D(x + 9, mid - 4.5); D(x + 9, mid + 4.5); }
            else if (t === 'rr') { L(x - 2.4, top, x - 2.4, bot, tn); L(x + 2.4, top, x + 2.4, bot, tn); D(x - 7, mid - 4.5); D(x - 7, mid + 4.5); D(x + 7, mid - 4.5); D(x + 7, mid + 4.5); }
          };
          const lbv = bar.leftBar == null ? '|' : bar.leftBar, rbv = bar.rightBar || '', nx = line[i + 1];
          const et = (R, Lf) => { const re = R === ':|', rs = Lf === '|:'; return re && rs ? 'rr' : re ? 'er' : rs ? 'sr' : (R === '||' || Lf === '||') ? 'd' : (R === '|' || Lf === '|') ? 's' : ''; };
          if (i === 0) draw(x0, lbv === '|:' ? 'sr' : lbv === '||' ? 'd' : lbv === '|' ? 's' : '');
          draw(x1, nx ? et(rbv, nx.leftBar == null ? '|' : nx.leftBar) : (rbv === ':|' ? 'er' : rbv === '||' ? 'd' : 's'));
          barNo++; if (opts.barNums) T(x0 + 4, bot - 2, String(barNo), 6, { gray: 1 });
          if (bar.topText) T(x0 + 5, top - 1, String(bar.topText).slice(0, 18), 7, { ital: 1, gray: 1 });
          const tsv = tsShow.get(bar); if (tsv) { const tp = String(tsv).split('/'); T(x0 + 4, top + 11, tp[0] || '4', 9, { bold: 1 }); T(x0 + 4, top + 21, tp[1] || '4', 9, { bold: 1 }); } const slots = (bar.slots && bar.slots.length ? bar.slots : ['']); const PADX = tsv ? 16 : 7, sw = (bw - PADX * 2) / slots.length;
          slots.forEach((raw, k) => {
            if (!raw) return; const pv = bar.pos && bar.pos[k], nb = (parseInt(bar.timeSignature || song.timeSignature, 10) > 0 && parseInt(bar.timeSignature || song.timeSignature, 10) <= 16) ? parseInt(bar.timeSignature || song.timeSignature, 10) : 4; const fr = pv != null ? Math.max(0, Math.min(0.97, pv / nb)) : k / slots.length; const sx = x0 + PADX + (bw - PADX * 2) * fr, { base, mods } = splitChord(raw);
            const disp = gc(base), m = /^([A-G])([#b♯♭]?)(.*)$/.exec(disp); const parts = [];
            if (m) { parts.push([m[1], BOOK ? 18 : 15, 0]); if (m[2]) parts.push([m[2] === '#' ? '♯' : m[2] === 'b' ? '♭' : m[2], BOOK ? 11 : 10, BOOK ? -8 : -5]); if (m[3]) parts.push([m[3], BOOK ? 11 : 10, BOOK ? 1 : -5]); } else parts.push([disp, BOOK ? 18 : 15, 0]);
            let tot = parts.reduce((a, p) => a + mw(p[0], p[1], 1), 0); const nxt = slots.reduce((m, r2, k2) => { if (!r2 || k2 === k) return m; const pv2 = bar.pos && bar.pos[k2], f2 = pv2 != null ? Math.max(0, Math.min(0.97, pv2 / nb)) : k2 / slots.length; return f2 > fr ? Math.min(m, f2) : m; }, 1.0); const room = (bw - PADX * 2) * (nxt - fr); const fit = slots.length > 1 && tot > room - 3 ? Math.max(0.6, (room - 3) / tot) : 1; if (fit < 1) { parts.forEach(p => { p[1] = Math.round(p[1] * fit * 10) / 10; }); tot = parts.reduce((a, p) => a + mw(p[0], p[1], 1), 0); } let x = sx; const base0 = (top + bot) / 2 + 5;
            if (mods.indexOf('_P') >= 0) T(x - 2, base0 - 13, '^', 9, { bold: 1, align: 'r' });
            if (mods.indexOf('_H') >= 0 || mods.indexOf('_S') >= 0) { T(x - 1, base0 - 11, mods.indexOf('_H') >= 0 ? 'H' : 'S', 7, { bold: 1, align: 'r' }); }
            if (tie) { arc(tie.x, Math.max(tie.x + 8, sx - 1), tie.y); tie = null; } else if (tieCarry) { arc(Math.max(MX, sx - 18), sx - 1, base0 + 3); } tieCarry = false;
            parts.forEach(p => { T(x, base0 + p[2], p[0], p[1], { bold: 1, acc: /^[♯♭]$/.test(p[0]) ? 1 : 0 }); x += mw(p[0], p[1], 1); });
            if (mods.indexOf('.') >= 0) D(x + 3, base0 - 2, 1.4);
            if (mods.indexOf('_T') >= 0) tie = { x: x + 2, y: base0 + 3 };
          });
        });
        if (tie) { arc(tie.x, tie.x + 22, tie.y); tieCarry = true; } else tieCarry = false;
        ik.bars.forEach(o => { const bx = XS[o.i], my = (top + bot) / 2; pushInk(ops, o.s, q => ({ x: bx + q.x * bw, y: my + q.y * bw }), (o.s.size || 3) * bw / o.s.a.w); });
        ik.free.forEach(s => { const ey = s.a.e === 't' ? top : bot; pushInk(ops, s, q => ({ x: MX + q.x * W, y: ey + q.y * W }), (s.size || 3) * W / s.a.w); });
        y += rowH + dn; lastBot = y - 6;
      });
      y += 10;
    });
    if (!opts.noFooter) { const N = pages.length; pages.forEach((p, i) => { ops = p; T(PW / 2, PH - 22, 'Chord Chart Studio  ·  ' + (i + 1) + ' / ' + N, 7, { align: 'c', gray: 1 }); }); }
    return pages;
  }
  /* A booklet: cover + contents, then every song starting on its own page, footer "title · page / total".
     items: [{ song, set?, note?, mins? }] */
  function booklet(items, opts) {
    opts = opts || {}; const letter = opts.paper === 'letter', PW = 595 + (letter ? 17 : 0), PH = letter ? 792 : 842;
    const text0 = (ops, x, y, s, sz, o) => ops.push(Object.assign({ t: 'text', x, y, s: String(s), sz }, o || {}));
    const bodies = items.map(it => { if (opts.onSong) opts.onSong(it.song); return layout(it.song, Object.assign({}, opts, { noFooter: true, notes: [it.note ? String(it.note).slice(0, 110) : '', it.mins ? it.mins + ' min' : ''].filter(Boolean) })); });
    if (opts.onSong) opts.onSong(null);
    items.forEach((it, i) => { if (!it.plan) return; const ops = []; let y = 70; text0(ops, 48, y, 'Layer plan · ' + String(it.song.title || 'Untitled'), 16, { bold: 1 }); y += 28; String(it.plan).split('\n').forEach(ln => { const ind = /^\s/.test(ln); if (ln === '') { y += 6; return; } if (y > PH - 60) return; text0(ops, ind ? 64 : 48, y, ln.trim().slice(0, 95), ind ? 10.5 : 12, ind ? {} : { bold: 1 }); y += ind ? 15 : 19; }); bodies[i].push(ops); });
    const rows = []; items.forEach((it, i) => { if (it.set) rows.push({ set: it.set }); rows.push({ i, it }); });
    const perPage = 34, tocPages = opts.toc ? Math.max(1, Math.ceil(rows.length / perPage)) : 0;
    const out = []; out.pw = PW; out.ph = PH; const text = (ops, x, y, s, sz, o) => ops.push(Object.assign({ t: 'text', x, y, s: String(s), sz }, o || {}));
    let page = 1 + tocPages; const startAt = bodies.map(b => { const s = page; page += b.length; return s; });
    for (let tp = 0; tp < tocPages; tp++) {
      const ops = []; out.push(ops); let y = 70;
      if (tp === 0) { text(ops, PW / 2, y, String(opts.title || 'Setlist'), 26, { bold: 1, align: 'c' }); y += 24; text(ops, PW / 2, y, items.length + ' song' + (items.length === 1 ? '' : 's') + (items.some(x => x.mins) ? '  ·  about ' + items.reduce((a, x) => a + (+x.mins || 0), 0) + ' min' : ''), 11, { align: 'c', gray: 1 }); y += 34; }
      rows.slice(tp * perPage, (tp + 1) * perPage).forEach(r => {
        if (r.set) { y += 6; text(ops, 48, y, String(r.set).toUpperCase(), 10, { bold: 1 }); y += 18; return; }
        const s = r.it.song; text(ops, 48, y, (r.i + 1) + '.', 11, { gray: 1 }); text(ops, 74, y, String(s.title || 'Untitled'), 12, { bold: 1 });
        const sub = [s.artist, s.key && 'Key ' + s.key, Number(s.capo) ? 'Capo ' + s.capo : ''].filter(Boolean).join('  ·  '); if (sub) text(ops, 74, y + 12, sub, 8.5, { gray: 1 });
        text(ops, PW - 48, y, String(startAt[r.i]), 11, { align: 'r' }); y += sub ? 26 : 18;
      });
    }
    out.book = BOOK; bodies.forEach(b => b.forEach(pg => out.push(pg)));
    const N = out.length; out.forEach((ops, i) => text(ops, PW / 2, PH - 22, (opts.title ? opts.title + '  ·  ' : '') + (i + 1) + ' / ' + N, 7, { align: 'c', gray: 1 }));
    return out;
  }
  /* ---------- PDF backend (Helvetica, vector) ---------- */
  const WIN = { '♯': '#', '♭': 'b', '⌒': '~', '’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-', '·': '\xB7', '°': '\xB0', 'ø': '\xF8', '…': '...' };
  const enc = s => { let o = ''; for (const ch of String(s)) { const c = WIN[ch] !== undefined ? WIN[ch] : ch; for (const cc of c) { const k = cc.charCodeAt(0); o += (k < 256 ? cc : '?'); } } return o.replace(/([\\()])/g, '\\$1'); };
  function toPDF(pages) {
    if (pages.book) return toPDFImages(pages);
    const PW = pages.pw || 595, PH = pages.ph || 842;
    const f2 = n => (Math.round(n * 100) / 100).toString();
    const objs = []; const add = s => { objs.push(s); return objs.length; };
    add('<< /Type /Catalog /Pages 2 0 R >>'); add(''); // 2 = pages, filled later
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>');
    const kids = [];
    pages.forEach(ops => {
      let c = '';
      ops.forEach(o => {
        if (o.t === 'text') {
          const bold = o.bold, f = o.ital ? 'F3' : bold ? 'F2' : 'F1'; const w = mw(o.s, o.sz, bold, o.ital); const x = o.align === 'c' ? o.x - w / 2 : o.align === 'r' ? o.x - w : o.x;
          c += (o.gray ? '0.4 g ' : '0 g ') + 'BT /' + f + ' ' + f2(o.sz) + ' Tf ' + f2(x) + ' ' + f2(PH - o.y) + ' Td (' + enc(o.s) + ') Tj ET\n';
        } else if (o.t === 'line') c += '0 G ' + f2(o.w) + ' w ' + f2(o.x1) + ' ' + f2(PH - o.y1) + ' m ' + f2(o.x2) + ' ' + f2(PH - o.y2) + ' l S\n';
        else if (o.t === 'rrect') { const x = o.x, yb = PH - o.y - o.h, w = o.w, h = o.h, r = Math.min(o.r, w / 2, h / 2), k = r * 0.5523; c += f2(o.fill) + ' ' + f2(o.fill + 0.015) + ' ' + f2(o.fill + 0.03) + ' rg ' + f2(x + r) + ' ' + f2(yb) + ' m ' + f2(x + w - r) + ' ' + f2(yb) + ' l ' + f2(x + w - r + k) + ' ' + f2(yb) + ' ' + f2(x + w) + ' ' + f2(yb + r - k) + ' ' + f2(x + w) + ' ' + f2(yb + r) + ' c ' + f2(x + w) + ' ' + f2(yb + h - r) + ' l ' + f2(x + w) + ' ' + f2(yb + h - r + k) + ' ' + f2(x + w - r + k) + ' ' + f2(yb + h) + ' ' + f2(x + w - r) + ' ' + f2(yb + h) + ' c ' + f2(x + r) + ' ' + f2(yb + h) + ' l ' + f2(x + r - k) + ' ' + f2(yb + h) + ' ' + f2(x) + ' ' + f2(yb + h - r + k) + ' ' + f2(x) + ' ' + f2(yb + h - r) + ' c ' + f2(x) + ' ' + f2(yb + r) + ' l ' + f2(x) + ' ' + f2(yb + r - k) + ' ' + f2(x + r - k) + ' ' + f2(yb) + ' ' + f2(x + r) + ' ' + f2(yb) + ' c f\n'; }
        else if (o.t === 'stroke') { const hx = /^#([0-9a-f]{6})$/i.exec(o.col || '#000000') || [0, '000000']; const r = parseInt(hx[1].slice(0, 2), 16) / 255, g2 = parseInt(hx[1].slice(2, 4), 16) / 255, b2 = parseInt(hx[1].slice(4), 16) / 255; c += '1 J 1 j ' + f2(r) + ' ' + f2(g2) + ' ' + f2(b2) + ' RG ' + f2(o.w) + ' w ' + o.pts.map((q, i) => f2(q.x) + ' ' + f2(PH - q.y) + (i ? ' l' : ' m')).join(' ') + ' S 0 J 0 j\n'; }
        else if (o.t === 'dot') c += '0 g ' + f2(o.x - o.r) + ' ' + f2(PH - o.y - o.r) + ' ' + f2(o.r * 2) + ' ' + f2(o.r * 2) + ' re f\n';
      });
      const cid = add('<< /Length ' + c.length + ' >>\nstream\n' + c + 'endstream');
      kids.push(add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ' + cid + ' 0 R >>'));
    });
    objs[1] = '<< /Type /Pages /Count ' + kids.length + ' /Kids [' + kids.map(k => k + ' 0 R').join(' ') + '] >>';
    let out = '%PDF-1.4\n', offs = [];
    objs.forEach((o, i) => { offs.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    const xr = out.length; out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xr + '\n%%EOF';
    const u = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) u[i] = out.charCodeAt(i) & 255; return u;
  }
  function toPDFImages(pages) {
    const PW = pages.pw || 595, PH = pages.ph || 842; const objs = []; const add = s => { objs.push(s); return objs.length; };
    add('<< /Type /Catalog /Pages 2 0 R >>'); add(''); const kids = [];
    pages.forEach(ops => {
      const one = [ops]; one.pw = PW; one.ph = PH; one.book = true; const cv = toCanvas(one, 2.5);
      const bin = atob(cv.toDataURL('image/jpeg', 0.9).split(',')[1]);
      const img = add('<< /Type /XObject /Subtype /Image /Width ' + cv.width + ' /Height ' + cv.height + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + bin.length + ' >>\nstream\n' + bin + '\nendstream');
      const c = 'q ' + PW + ' 0 0 ' + PH + ' 0 0 cm /Im0 Do Q\n'; const cid = add('<< /Length ' + c.length + ' >>\nstream\n' + c + 'endstream');
      kids.push(add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH + '] /Resources << /XObject << /Im0 ' + img + ' 0 R >> >> /Contents ' + cid + ' 0 R >>'));
    });
    objs[1] = '<< /Type /Pages /Count ' + kids.length + ' /Kids [' + kids.map(k => k + ' 0 R').join(' ') + '] >>';
    let out = '%PDF-1.4\n', offs = []; objs.forEach((o, i) => { offs.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    const xr = out.length; out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xr + '\n%%EOF';
    const u = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) u[i] = out.charCodeAt(i) & 255; return u;
  }
  /* ---------- canvas backend (JPG) ---------- */
  function toCanvas(pages, scale) {
    BOOK = !!pages.book; const PW = pages.pw || 595, PH = pages.ph || 842; scale = scale || 2; const cv = document.createElement('canvas'); cv.width = PW * scale; cv.height = PH * scale * pages.length; const g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.scale(scale, scale);
    pages.forEach((ops, pi) => {
      g.save(); g.translate(0, PH * pi);
      ops.forEach(o => {
        if (o.t === 'text') { g.font = fontCss(o.sz, o.bold, o.ital); g.fillStyle = o.gray ? '#666' : '#000'; g.textAlign = o.align === 'c' ? 'center' : o.align === 'r' ? 'right' : 'left'; g.textBaseline = 'alphabetic'; g.fillText(o.s, o.x, o.y); }
        else if (o.t === 'line') { g.strokeStyle = '#000'; g.lineWidth = o.w; g.beginPath(); g.moveTo(o.x1, o.y1); g.lineTo(o.x2, o.y2); g.stroke(); }
        else if (o.t === 'rrect') { const v = Math.round(o.fill * 255); g.fillStyle = 'rgb(' + v + ',' + (v + 4) + ',' + (v + 8) + ')'; g.beginPath(); const r = Math.min(o.r, o.w / 2, o.h / 2); g.moveTo(o.x + r, o.y); g.arcTo(o.x + o.w, o.y, o.x + o.w, o.y + o.h, r); g.arcTo(o.x + o.w, o.y + o.h, o.x, o.y + o.h, r); g.arcTo(o.x, o.y + o.h, o.x, o.y, r); g.arcTo(o.x, o.y, o.x + o.w, o.y, r); g.closePath(); g.fill(); }
        else if (o.t === 'stroke') { g.strokeStyle = o.col || '#000'; g.lineWidth = o.w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); o.pts.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); if (o.pts.length === 1) g.lineTo(o.pts[0].x + 0.1, o.pts[0].y); g.stroke(); }
        else if (o.t === 'dot') { g.fillStyle = '#000'; g.beginPath(); g.arc(o.x, o.y, o.r, 0, 6.2832); g.fill(); }
      });
      g.restore();
    });
    return cv;
  }
  /* Handwriting on the page. Strokes are saved in paper units (800 wide). On white paper every light ink turns dark, so ink drawn
     as white on a dark theme prints black. Placement is proportional: the saved paper height (paperH, in the same units) is stretched
     over the chart content of the exported pages. */
  const darken = c => { const m = /^#([0-9a-f]{6})$/i.exec(c || ''); if (!m) return '#000000'; const r = parseInt(m[1].slice(0, 2), 16), g = parseInt(m[1].slice(2, 4), 16), b = parseInt(m[1].slice(4), 16); const l = (0.299 * r + 0.587 * g + 0.114 * b) / 255; if (l > 0.72) return '#000000'; if (r < 40 && g < 50 && b < 70) return '#000000'; return c; };
  function addInk(pages, strokes, paperH) {
    strokes = (strokes || []).filter(s => s && s.points && s.points.length); if (!strokes.length || !pages.length) return pages;
    const PW = pages.pw || 595, ext = pages.map(ops => { let m = MT; ops.forEach(o => { m = Math.max(m, o.y || 0, o.y2 || 0, (o.y || 0) + (o.h || 0)); }); return m; });
    const span = ext.map(m => Math.max(1, m - MT)), tot = span.reduce((a, b) => a + b, 0); let maxY = 0; strokes.forEach(s => s.points.forEach(q => { if (q.y > maxY) maxY = q.y; })); const H = Math.max(paperH || 0, maxY + 20, 100);
    const k = PW / 800;
    strokes.forEach(s => {
      let cur = null, curPage = -1; const col = darken(s.color), w = Math.max(0.6, (s.size || 3) * k), vary = s.points.some(q => q.p != null) && s.points.length > 2; let prev = null, prevP = -1;
      s.points.forEach(q => { let d = Math.max(0, Math.min(1, q.y / H)) * tot, pi = 0; while (pi < pages.length - 1 && d > span[pi]) { d -= span[pi]; pi++; }
        const pt = { x: q.x * k, y: MT + d };
        if (vary) { /* pressure: short segments with their own width */ const f = 0.3 + 1.4 * (q.p == null ? 0.5 : q.p); if (prev && prevP === pi) pages[pi].push({ t: 'stroke', pts: [prev.pt, pt], w: Math.max(0.5, w * (prev.f + f) / 2), col }); prev = { pt, f }; prevP = pi; return; }
        if (pi !== curPage) { cur = { t: 'stroke', pts: [], w, col }; pages[pi].push(cur); curPage = pi; } cur.pts.push(pt); });
    });
    return pages;
  }
  window.CCSPDF = { layout, toPDF, toCanvas, booklet, addInk };
})();

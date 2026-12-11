/* Chord Chart Studio · Facelift: chord positions (CAGED shapes up the neck) */
(function () {
  'use strict';
  const F = window.__fl; if (!F) return; const { S, $, esc, openSheet } = F;
  const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  /* open shapes, strings low E to high e; -1 = not played; root = pitch class of the shape's own chord */
  const SH = {
    maj: [['C', 0, [-1, 3, 2, 0, 1, 0]], ['A', 9, [-1, 0, 2, 2, 2, 0]], ['G', 7, [3, 2, 0, 0, 0, 3]], ['E', 4, [0, 2, 2, 1, 0, 0]], ['D', 2, [-1, -1, 0, 2, 3, 2]]],
    min: [['Am', 9, [-1, 0, 2, 2, 1, 0]], ['Em', 4, [0, 2, 2, 0, 0, 0]], ['Dm', 2, [-1, -1, 0, 2, 3, 1]], ['Gm', 7, [3, 5, 5, 3, 3, 3]], ['Cm', 0, [-1, 3, 5, 5, 4, 3]]],
    dom7: [['C7', 0, [-1, 3, 2, 3, 1, 0]], ['A7', 9, [-1, 0, 2, 0, 2, 0]], ['G7', 7, [3, 2, 0, 0, 0, 1]], ['E7', 4, [0, 2, 0, 1, 0, 0]], ['D7', 2, [-1, -1, 0, 2, 1, 2]]],
    m7: [['Am7', 9, [-1, 0, 2, 0, 1, 0]], ['Em7', 4, [0, 2, 0, 0, 0, 0]], ['Dm7', 2, [-1, -1, 0, 2, 1, 1]], ['Gm7', 7, [3, 5, 3, 3, 3, 3]], ['Cm7', 0, [-1, 3, 5, 3, 4, 3]]],
    maj7: [['Cmaj7', 0, [-1, 3, 2, 0, 0, 0]], ['Amaj7', 9, [-1, 0, 2, 1, 2, 0]], ['Gmaj7', 7, [3, 2, 0, 0, 0, 2]], ['Emaj7', 4, [0, 2, 1, 1, 0, 0]], ['Dmaj7', 2, [-1, -1, 0, 2, 2, 2]]]
  };
  const QL = [['maj', 'Major', ''], ['min', 'Minor', 'm'], ['dom7', '7', '7'], ['m7', 'm7', 'm7'], ['maj7', 'maj7', 'maj7']];
  const P = { root: 0, q: 'maj', note: '' };
  function parse(ch) {
    const m = /^([A-G])([#b♯♭]?)([^/_.]*)/.exec(String(ch || '').trim()); if (!m) return null;
    let r = PC[m[1]]; if (m[2] === '#' || m[2] === '♯') r++; else if (m[2]) r--; r = (r + 12) % 12; const t = m[3]; let q = 'maj', exact = true;
    if (t === '' || t === 'maj') q = 'maj'; else if (t === 'm' || t === 'min' || t === '-') q = 'min'; else if (t === '7') q = 'dom7'; else if (/^(m7|min7|-7)$/.test(t)) q = 'm7'; else if (/^(maj7|M7|Δ|Δ7|ma7)$/.test(t)) q = 'maj7';
    else { exact = false; q = /^(m|min|-)(?!aj)/.test(t) ? (/7/.test(t) ? 'm7' : 'min') : (/maj7|M7|Δ/.test(t) ? 'maj7' : (/^7|^9|^11|^13/.test(t) ? 'dom7' : 'maj')); }
    return { root: r, q, exact, text: m[0] };
  }
  function shapesFor(root, q) {
    const out = [], seen = new Set();
    SH[q].forEach(([nm, sr, f]) => {
      const k = (root - sr + 12) % 12, fr = f.map(x => x < 0 ? -1 : x + k), key = fr.join(',');
      if (seen.has(key)) return; seen.add(key);
      const used = fr.filter(x => x > 0), open = fr.includes(0), min = used.length ? Math.min.apply(null, used) : 0;
      out.push({ name: nm, k, fr, open, pos: open ? 0 : min, shape: nm.replace(/maj7|m7|7|m/, '') });
    });
    return out.sort((a, b) => a.pos - b.pos);
  }
  function svg(sh) {
    const fr = sh.fr, start = sh.open || sh.pos <= 2 ? 1 : sh.pos, W = 112, H = 128, x0 = 20, dx = 15, y0 = 28, dy = 20; let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="112" height="128" role="img" aria-label="' + esc(sh.name) + ' shape">';
    for (let i = 0; i < 6; i++) s += '<line x1="' + (x0 + i * dx) + '" y1="' + y0 + '" x2="' + (x0 + i * dx) + '" y2="' + (y0 + 5 * dy) + '" stroke="currentColor" stroke-width="1" opacity=".55"/>';
    for (let j = 0; j <= 5; j++) s += '<line x1="' + x0 + '" y1="' + (y0 + j * dy) + '" x2="' + (x0 + 5 * dx) + '" y2="' + (y0 + j * dy) + '" stroke="currentColor" stroke-width="' + (j === 0 && start === 1 ? 3 : 1) + '" opacity="' + (j === 0 && start === 1 ? 1 : .55) + '"/>';
    let barIdx = []; const bf = sh.k > 0 ? Math.min.apply(null, fr.filter(x => x > 0)) : 0;
    if (bf) { const idx = fr.map((x, i) => x === bf ? i : -1).filter(i => i >= 0); if (idx.length >= 2) barIdx = idx; if (idx.length >= 2) s += '<rect x="' + (x0 + idx[0] * dx - 5) + '" y="' + (y0 + (bf - start + .5) * dy - 5) + '" width="' + ((idx[idx.length - 1] - idx[0]) * dx + 10) + '" height="10" rx="5" fill="currentColor"/>'; }
    fr.forEach((x, i) => { const cx = x0 + i * dx; if (x < 0) s += '<text x="' + cx + '" y="' + (y0 - 9) + '" font-size="11" text-anchor="middle" fill="currentColor" opacity=".7">×</text>'; else if (x === 0) s += '<circle cx="' + cx + '" cy="' + (y0 - 11) + '" r="3.6" fill="none" stroke="currentColor" stroke-width="1.3"/>'; else if (!(barIdx.includes(i) && x === bf)) s += '<circle cx="' + cx + '" cy="' + (y0 + (x - start + .5) * dy) + '" r="6" fill="currentColor"/>'; });
    if (start > 1) s += '<text x="' + (x0 - 6) + '" y="' + (y0 + dy * .5 + 4) + '" font-size="12" font-weight="800" text-anchor="end" fill="currentColor">' + start + '</text>';
    return s + '</svg>';
  }
  const ord = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
  function html() {
    const rn = NAMES[P.root], ql = QL.find(x => x[0] === P.q), shapes = shapesFor(P.root, P.q);
    const chips = (arr, cur, key) => '<div class="chiprow">' + arr.map(a => '<button data-pos="' + key + '" data-v="' + esc(a[0]) + '"' + (cur === a[0] ? ' class="on"' : '') + '>' + esc(a[1]) + '</button>').join('') + '</div>';
    return '<div class="grab"></div><h2>Positions of ' + esc(rn + ql[2]) + '</h2><div class="legend" style="padding:0 2px 6px">The same chord played in different places on the neck (the CAGED shapes). Tap a picture to hear it. Guitar, standard tuning.</div>' +
      (P.note ? '<div class="legend" style="padding:0 2px 6px;color:var(--accent)">' + esc(P.note) + '</div>' : '') +
      chips(NAMES.map((n, i) => [i, n]), P.root, 'root') + chips(QL.map(x => [x[0], x[1]]), P.q, 'q') +
      '<div class="posgrid">' + shapes.map(s => '<button class="poscard" data-pos="play" data-f="' + s.fr.join(',') + '">' + svg(s) + '<b>' + esc(s.shape) + ' shape</b><small>' + (s.open ? 'Open position' : 'Fret ' + s.pos + (s.pos <= 9 ? ' · capo ' + s.pos + ' + ' + esc(s.name) + ' open' : '') + '</small>' + (s.pos > 0 && s.pos <= 11 && F.canEdit && F.canEdit() ? '<span class="mini-btn" role="button" data-pos="capo" data-n="' + s.pos + '">Use capo ' + s.pos + ' in this song</span>' : '') + '<small style="display:none">') + '</small></button>').join('') + '</div>' +
      '<button class="btn" data-pos="done" style="margin-top:8px">Done</button>';
  }
  function show() { let el = document.getElementById('sheetPos'); if (!el) { el = document.createElement('div'); el.id = 'sheetPos'; el.className = 'sheet tall'; el.setAttribute('role', 'dialog'); document.body.appendChild(el); } el.innerHTML = html(); openSheet('#sheetPos'); }
  F.positions = function () {
    P.note = ''; let ch = '';
    try { const c = S.cur; if (c && c.song && S.sel) { const p = F.locate(c.song, S.sel); const b = p && c.song.sections[p.si].lines[p.li][p.bi]; ch = b && (b.slots || [])[S.slot] || ''; if (!ch && b) ch = (b.slots || []).find(Boolean) || ''; } } catch (e) {}
    const q = parse(ch); if (q) { P.root = q.root; P.q = q.q; if (!q.exact) P.note = 'Showing the closest simple chord for ' + q.text + '.'; } else if (ch === '') P.note = 'Tip: tap a bar first to open its chord here.';
    F.closeSheets(); setTimeout(show, 120);
  };
  let ac = null; const MID = [40, 45, 50, 55, 59, 64];
  function play(fr) { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); let t = ac.currentTime + .02; fr.forEach((f, i) => { if (f < 0) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = 440 * Math.pow(2, (MID[i] + f - 69) / 12); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + 1.8); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 1.9); t += .045; }); } catch (e) {} }
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-pos]'); if (!t) return; const k = t.dataset.pos; e.stopPropagation();
    if (k === 'open') { F.positions(); return; }
    if (k === 'done') { F.closeSheets(); return; }
    if (k === 'root') { P.root = +t.dataset.v; P.note = ''; show(); return; }
    if (k === 'q') { P.q = t.dataset.v; P.note = ''; show(); return; }
    if (k === 'capo') { e.preventDefault(); const n = +t.dataset.n; F.mutate(s => { s.capo = n; s.capoMode = 'shapes'; }); F.toast('Capo ' + n + ' set. The chart now shows the shapes for it.'); return; }
    if (k === 'play') play(t.dataset.f.split(',').map(Number));
  }, true);
  F.__pos = { parse, shapesFor };
})();

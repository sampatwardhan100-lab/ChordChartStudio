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
  const TUN = [['std', 'Guitar · standard (EADGBE)', [40, 45, 50, 55, 59, 64]], ['dropd', 'Guitar · drop D', [38, 45, 50, 55, 59, 64]], ['dadgad', 'Guitar · DADGAD', [38, 45, 50, 55, 57, 62]], ['openg', 'Guitar · open G (DGDGBD)', [38, 43, 50, 55, 59, 62]], ['opend', 'Guitar · open D (DADF#AD)', [38, 45, 50, 54, 57, 62]], ['half', 'Guitar · half step down', [39, 44, 49, 54, 58, 63]], ['uke', 'Ukulele · GCEA', [67, 60, 64, 69]], ['bari', 'Baritone ukulele · DGBE', [50, 55, 59, 64]], ['bass4', 'Bass · 4 string (EADG)', [28, 33, 38, 43], 'bass'], ['bass5', 'Bass · 5 string (BEADG)', [23, 28, 33, 38, 43], 'bass']];
  const TL = () => { try { return localStorage.getItem('ccs_tuning') || 'std'; } catch (e) { return 'std'; } };
  const tun = () => TUN.find(t => t[0] === TL()) || TUN[0];
  const jazzOn = () => { try { return localStorage.getItem('ccs_posjazz') === '1'; } catch (e) { return false; } };
  const P = { root: 0, q: 'maj', note: '' };
  const IV = { maj: { need: [0, 4, 7], opt: [] }, min: { need: [0, 3, 7], opt: [] }, dom7: { need: [0, 4, 10], opt: [7] }, m7: { need: [0, 3, 10], opt: [7] }, maj7: { need: [0, 4, 11], opt: [7] } };
  /* any tuning: search the neck window by window for the best playable voicing that holds every chord tone */
  const JZ = { maj: 'maj7', min: 'm7', dom7: 'dom7', m7: 'm7', maj7: 'maj7' };
  const JIV = { maj7: { need: [0, 4, 11], opt: [7, 2, 9] }, m7: { need: [0, 3, 10], opt: [7, 2, 5] }, dom7: { need: [0, 4, 10], opt: [7, 2, 9] } };
  function generate(open, root, q, mode) {
    let spec = IV[q]; if (mode === 'jazz') spec = JIV[JZ[q]]; if (mode === 'bass') spec = { need: [0, 7], opt: IV[q].need.concat(IV[q].opt).filter(i => i !== 0 && i !== 7) };
    const n = open.length, need = spec.need.map(i => (root + i) % 12), opt = spec.opt.map(i => (root + i) % 12), allowed = new Set(need.concat(opt)), fifth = (root + 7) % 12, minPlayed = mode === 'bass' ? 2 : n >= 6 ? 4 : 3, out = [];
    for (let w = 0; w <= 12; w++) {
      let best = null; const fr = new Array(n).fill(-1);
      const rec = i => {
        if (i === n) { const idx = fr.map((f, k) => f >= 0 ? k : -1).filter(k => k >= 0); if (idx.length < minPlayed) return; for (let k = idx[0]; k <= idx[idx.length - 1]; k++) if (fr[k] < 0) return;
          const pcs = new Set(idx.map(k => (open[k] + fr[k]) % 12)); if (!need.every(x => pcs.has(x))) return; const fretted = idx.filter(k => fr[k] > 0); if (w > 0 && !(fretted.length && Math.min.apply(null, fretted.map(k => fr[k])) === w)) return;
          const mn = fretted.length ? Math.min.apply(null, fretted.map(k => fr[k])) : 0, atMin = fretted.filter(k => fr[k] === mn).length; const fingers = (atMin >= 2 ? 1 : atMin) + fretted.filter(k => fr[k] !== mn).length; if (fingers > 4) return;
          const bass = (open[idx[0]] + fr[idx[0]]) % 12; let dpc = new Set(idx.map(k => (open[k] + fr[k]) % 12)).size; if (mode === 'jazz' && (idx.length > 5 || dpc < 3)) return; let sc = (mode === 'jazz' ? dpc * 3 + (idx.length > dpc ? -2 : 0) : mode === 'bass' ? Math.min(idx.length, 3) * 3 : idx.length * 3) + (bass === root ? 5 : bass === fifth ? 1 : -5) - fingers * .6 + idx.filter(k => fr[k] === 0).length * .4; if (!best || sc > best.sc) best = { sc, fr: fr.slice() }; return; }
        fr[i] = -1; rec(i + 1);
        for (let f = (w === 0 ? 0 : w); f <= w + 3; f++) { if (!allowed.has((open[i] + f) % 12)) continue; fr[i] = f; rec(i + 1); } fr[i] = -1;
      };
      rec(0); if (best) { const used = best.fr.filter(x => x > 0), open0 = best.fr.includes(0); out.push({ fr: best.fr, open: open0, pos: open0 ? 0 : Math.min.apply(null, used), k: open0 ? 0 : 1, name: '', shape: '' }); }
    }
    const seen = new Set(), keep = []; out.sort((a, b) => a.pos - b.pos).forEach(s => { const key = s.fr.join(','); if (seen.has(key)) return; const l = keep[keep.length - 1]; if (l && s.pos - l.pos < 2 && s.open === l.open) return; seen.add(key); keep.push(s); });
    keep.forEach((s, i) => { s.shape = 'Voicing ' + (i + 1); }); return keep.slice(0, 7);
  }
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
    const fr = sh.fr, start = sh.open || sh.pos <= 2 ? 1 : sh.pos, W = 112, H = 128, x0 = 20, dx = 72 / (fr.length - 1), y0 = 28, dy = 20; let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="112" height="128" role="img" aria-label="' + esc(sh.name) + ' shape">';
    for (let i = 0; i < fr.length; i++) s += '<line x1="' + (x0 + i * dx) + '" y1="' + y0 + '" x2="' + (x0 + i * dx) + '" y2="' + (y0 + 5 * dy) + '" stroke="currentColor" stroke-width="1" opacity=".55"/>';
    for (let j = 0; j <= 5; j++) s += '<line x1="' + x0 + '" y1="' + (y0 + j * dy) + '" x2="' + (x0 + 72) + '" y2="' + (y0 + j * dy) + '" stroke="currentColor" stroke-width="' + (j === 0 && start === 1 ? 3 : 1) + '" opacity="' + (j === 0 && start === 1 ? 1 : .55) + '"/>';
    let barIdx = []; const bf = sh.k > 0 ? Math.min.apply(null, fr.filter(x => x > 0)) : 0;
    if (bf) { const idx = fr.map((x, i) => x === bf ? i : -1).filter(i => i >= 0); if (idx.length >= 2) barIdx = idx; if (idx.length >= 2) s += '<rect x="' + (x0 + idx[0] * dx - 5) + '" y="' + (y0 + (bf - start + .5) * dy - 5) + '" width="' + ((idx[idx.length - 1] - idx[0]) * dx + 10) + '" height="10" rx="5" fill="currentColor"/>'; }
    fr.forEach((x, i) => { const cx = x0 + i * dx; if (x < 0) s += '<text x="' + cx + '" y="' + (y0 - 9) + '" font-size="11" text-anchor="middle" fill="currentColor" opacity=".7">×</text>'; else if (x === 0) s += '<circle cx="' + cx + '" cy="' + (y0 - 11) + '" r="3.6" fill="none" stroke="currentColor" stroke-width="1.3"/>'; else if (!(barIdx.includes(i) && x === bf)) s += '<circle cx="' + cx + '" cy="' + (y0 + (x - start + .5) * dy) + '" r="6" fill="currentColor"/>'; });
    if (start > 1) s += '<text x="' + (x0 - 6) + '" y="' + (y0 + dy * .5 + 4) + '" font-size="12" font-weight="800" text-anchor="end" fill="currentColor">' + start + '</text>';
    return s + '</svg>';
  }
  const ord = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
  function html() {
    const rn = NAMES[P.root], ql = QL.find(x => x[0] === P.q), T = tun(), jz = jazzOn() && T[3] !== 'bass' && T[0] !== 'uke' && T[0] !== 'bari', shapes = T[0] === 'std' && !jz ? shapesFor(P.root, P.q) : generate(T[2], P.root, P.q, T[3] === 'bass' ? 'bass' : jz ? 'jazz' : '');
    const chips = (arr, cur, key) => '<div class="chiprow">' + arr.map(a => '<button data-pos="' + key + '" data-v="' + esc(a[0]) + '"' + (cur === a[0] ? ' class="on"' : '') + '>' + esc(a[1]) + '</button>').join('') + '</div>';
    return '<div class="grab"></div><h2>Positions of ' + esc(rn + ql[2]) + '</h2><div class="legend" style="padding:0 2px 6px">The same chord in different places on the neck' + (jz ? ' (jazz voicings with the 7th, built on the 3rd and 7th; the chord is played as ' + esc(NAMES[P.root] + (JZ[P.q] === 'maj7' ? 'maj7' : JZ[P.q] === 'm7' ? 'm7' : '7')) + ')' : T[3] === 'bass' ? ' (root and fifth first, then the other chord tones)' : T[0] === 'std' ? ' (the CAGED shapes)' : ' (voicings worked out for this tuning)') + '. Tap a picture to hear it.</div><select class="tunsel" data-pos="tun" aria-label="Instrument and tuning">' + TUN.map(t => '<option value="' + t[0] + '"' + (t[0] === T[0] ? ' selected' : '') + '>' + esc(t[1]) + '</option>').join('') + '</select>' + (T[3] === 'bass' || T[0] === 'uke' || T[0] === 'bari' ? '' : '<div class="chiprow"><button data-pos="jazz" data-v="0"' + (jz ? '' : ' class="on"') + '>Standard</button><button data-pos="jazz" data-v="1"' + (jz ? ' class="on"' : '') + '>Jazz voicings</button></div>') +
      (P.note ? '<div class="legend" style="padding:0 2px 6px;color:var(--accent)">' + esc(P.note) + '</div>' : '') +
      chips(NAMES.map((n, i) => [i, n]), P.root, 'root') + chips(QL.map(x => [x[0], x[1]]), P.q, 'q') +
      '<div class="posgrid">' + shapes.map(s => '<button class="poscard" data-pos="play" data-f="' + s.fr.join(',') + '" data-t="' + T[0] + '">' + svg(s) + '<b>' + esc(s.shape) + ' shape</b><small>' + (s.open ? 'Open position' : 'Fret ' + s.pos + (T[0] === 'std' && s.pos <= 9 ? ' · capo ' + s.pos + ' + ' + esc(s.name) + ' open' : '') + '</small>' + (s.pos > 0 && s.pos <= 11 && F.canEdit && F.canEdit() ? '<span class="mini-btn" role="button" data-pos="capo" data-n="' + s.pos + '">Use capo ' + s.pos + ' in this song</span>' : '') + '<small style="display:none">') + '</small></button>').join('') + '</div>' +
      '<button class="btn" data-pos="done" style="margin-top:8px">Done</button>';
  }
  function show() { let el = document.getElementById('sheetPos'); if (!el) { el = document.createElement('div'); el.id = 'sheetPos'; el.className = 'sheet tall'; el.setAttribute('role', 'dialog'); document.body.appendChild(el); } el.innerHTML = html(); openSheet('#sheetPos'); }
  F.positions = function () {
    P.note = ''; let ch = '';
    try { const c = S.cur; if (c && c.song && S.sel) { const p = F.locate(c.song, S.sel); const b = p && c.song.sections[p.si].lines[p.li][p.bi]; ch = b && (b.slots || [])[S.slot] || ''; if (!ch && b) ch = (b.slots || []).find(Boolean) || ''; } } catch (e) {}
    const q = parse(ch); if (q) { P.root = q.root; P.q = q.q; if (!q.exact) P.note = 'Showing the closest simple chord for ' + q.text + '.'; } else if (ch === '') P.note = 'Tip: tap a bar first to open its chord here.';
    F.closeSheets(); setTimeout(show, 120);
  };
  let ac = null;
  function play(fr, tid) { const MID = (TUN.find(t => t[0] === tid) || TUN[0])[2]; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); let t = ac.currentTime + .02; fr.forEach((f, i) => { if (f < 0) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = 440 * Math.pow(2, (MID[i] + f - 69) / 12); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + 1.8); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 1.9); t += .045; }); } catch (e) {} }
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-pos]'); if (!t) return; const k = t.dataset.pos; e.stopPropagation();
    if (k === 'open') { F.positions(); return; }
    if (k === 'done') { F.closeSheets(); return; }
    if (k === 'jazz') { try { localStorage.setItem('ccs_posjazz', t.dataset.v); } catch (x) {} show(); return; }
    if (k === 'root') { P.root = +t.dataset.v; P.note = ''; show(); return; }
    if (k === 'q') { P.q = t.dataset.v; P.note = ''; show(); return; }
    if (k === 'capo') { e.preventDefault(); const n = +t.dataset.n; F.mutate(s => { s.capo = n; s.capoMode = 'shapes'; }); F.toast('Capo ' + n + ' set. The chart now shows the shapes for it.'); return; }
    if (k === 'play') play(t.dataset.f.split(',').map(Number), t.dataset.t);
  }, true);
  document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.pos === 'tun') { try { localStorage.setItem('ccs_tuning', t.value); } catch (x) {} show(); } });
  F.__pos = { parse, shapesFor, generate, TUN };
})();

/* Chord Chart Studio · Facelift 8: layering planner.
   Same song, several guitar passes: for each capo position, which shapes you play so it still sounds in the song's key,
   how easy those shapes are, and a saved list of layers (capo, label, notes) that can be copied or printed as a session sheet. */
(function () {
  'use strict';
  const F = window.__fl; if (!F) return; const { S, $, esc, openSheet, toast } = F; const M = window.CCSM;
  const EASY = { maj: ['C', 'A', 'G', 'E', 'D'], min: ['A', 'E', 'D'], dom7: ['C', 'A', 'G', 'E', 'D', 'B'], m7: ['A', 'E', 'D'], maj7: ['C', 'A', 'G', 'E', 'D', 'F'] };
  const song = () => S.cur && S.cur.song;
  const base = ch => String(ch || '').split(/[_.]/)[0].trim();
  function chordsOf(s) { const seen = new Set(), out = []; (s.sections || []).forEach(sec => sec.lines.forEach(l => l.forEach(b => (b.slots || []).forEach(c => { const v = base(c); if (v && !seen.has(v) && !/^(N\.?C\.?|%|-)$/i.test(v)) { seen.add(v); out.push(v); } })))); return out; }
  function keyOf(s) { const k = String(s.key || '').trim(); if (/^[A-G][#b]?m?/.test(k)) return k; const c = chordsOf(s)[0]; return c ? (/^[A-G][#b]?m(?!aj)/.test(c) ? c.match(/^[A-G][#b]?m/)[0] : c.match(/^[A-G][#b]?/)[0]) : 'C'; }
  const tr = (c, n) => M.transposeChordString(c, n);
  function easy(chs, capo) { if (!chs.length) return { n: 0, of: 0, pct: 0 }; let n = 0; chs.forEach(c => { const p = F.__pos && F.__pos.parse(tr(c, -capo)); if (p && p.exact !== false) { const nm = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][p.root]; if ((EASY[p.q] || []).includes(nm)) n++; } }); return { n, of: chs.length, pct: n / chs.length }; }
  const DEG = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7'];
  function nash(ch, key) { const a = /^([A-G])([#b]?)(.*)$/.exec(ch), k = /^([A-G])([#b]?)/.exec(key); if (!a || !k) return ch; const pc = (m) => ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12; return DEG[(pc(a) - pc(k) + 12) % 12] + a[3]; }
  const L = () => (song() && Array.isArray(song().layers)) ? song().layers : [];
  const canEd = () => F.canEdit && F.canEdit();
  const ed = fn => { if (!canEd()) { toast('Only editors can change layers.'); return; } F.mutate(s => { s.layers = Array.isArray(s.layers) ? s.layers : []; fn(s.layers); if (!s.layers.length) delete s.layers; }); };
  function rowFor(capo, chs, key) {
    const sk = M.ccsTransposeKey(key, -capo), e = easy(chs, capo), cls = e.pct >= .8 ? 'g' : e.pct >= .5 ? 'o' : 'r', lab = e.pct >= .8 ? 'Easy shapes' : e.pct >= .5 ? 'Some barres' : 'Barre-heavy';
    const caged = ['C', 'A', 'G', 'E', 'D'].includes(sk.replace(/m$/, ''));
    return '<div class="layrow' + (capo === 0 ? ' z' : '') + '"><div class="lh"><b>' + (capo ? 'Capo ' + capo : 'No capo') + '</b><span class="lk">' + esc(sk) + ' shapes' + (caged ? ' · CAGED' : '') + '</span><span class="ls ' + cls + '">' + lab + (chs.length ? ' ' + e.n + '/' + e.of : '') + '</span></div><div class="lc">' + chs.slice(0, 12).map(c => esc(tr(c, -capo))).join(' · ') + (chs.length > 12 ? ' …' : '') + '</div>' + (canEd() ? '<button class="mini-btn" data-lay="add:' + capo + '">+ Add as a layer</button>' : '') + '</div>';
  }
  function takeSel(l, i) {
    const au = (song() && song().audio) || []; if (!au.length) return '';
    const cur = au.find(a => a.id === l.take);
    return '<div class="laytake"><label>Take<select class="mi" data-layf="take:' + i + '"' + (canEd() ? '' : ' disabled') + '><option value="">None</option>' + au.map(a => '<option value="' + esc(a.id) + '"' + (a.id === l.take ? ' selected' : '') + '>' + esc((a.name || 'Audio').slice(0, 40)) + '</option>').join('') + '</select></label>' + (cur ? '<button class="mini-btn" data-lay="play:' + i + '"><i class="fas fa-play"></i> Hear this take</button>' : '') + '</div>';
  }
  function html() {
    const s = song(); if (!s) return '<div class="grab"></div><h2>Layering planner</h2><div class="legend">Open a song first.</div>';
    const key = keyOf(s), chs = chordsOf(s), ls = L();
    let h = '<div class="grab"></div><h2>Layering planner</h2><div class="legend" style="padding:0 2px 6px">One song, several guitar passes. Each row is a capo position and the shapes you play there so it still sounds in <b>' + esc(key) + '</b>' + (chs.length ? ' (' + chs.length + ' different chords in this song)' : '') + '. Shapes you know well are marked easy.</div>';
    if (chs.length) h += '<div class="legend" style="padding:0 2px 6px">In numbers (Nashville): <b>' + chs.slice(0, 16).map(c => esc(nash(c, key))).join(' · ') + '</b></div>';
    h += '<div class="panel-h">My layers</div>';
    if (!ls.length) h += '<div class="legend" style="padding:2px 2px 8px">No layers yet. Add one from the list below, then name it (rhythm, high strums, arpeggio…).</div>';
    h += ls.map((l, i) => '<div class="laycard"><div class="lh"><b>Layer ' + (i + 1) + '</b><span class="lk">' + (l.capo ? 'Capo ' + l.capo : 'No capo') + ' · ' + esc(M.ccsTransposeKey(key, -l.capo)) + ' shapes</span>' + (canEd() ? '<button class="mv" data-lay="up:' + i + '"' + (i ? '' : ' disabled') + ' aria-label="Move up"><i class="fas fa-arrow-up"></i></button><button class="mv" data-lay="rm:' + i + '" aria-label="Remove layer"><i class="fas fa-trash"></i></button>' : '') + '</div>' +
      '<div class="lc">' + chs.slice(0, 12).map(c => esc(tr(c, -l.capo))).join(' · ') + '</div>' +
      '<div class="layf"><label>Capo<select class="mi" data-layf="capo:' + i + '"' + (canEd() ? '' : ' disabled') + '>' + Array.from({ length: 12 }, (_, c) => '<option value="' + c + '"' + (c === l.capo ? ' selected' : '') + '>' + (c || '–') + '</option>').join('') + '</select></label>' +
      '<input class="fld" data-layf="label:' + i + '" placeholder="Name, e.g. Rhythm" value="' + esc(l.label || '') + '"' + (canEd() ? '' : ' disabled') + '><input class="fld" data-layf="note:' + i + '" placeholder="Notes: guitar, tuning, voicing, pan…" value="' + esc(l.note || '') + '"' + (canEd() ? '' : ' disabled') + '>' + takeSel(l, i) + '</div></div>').join('');
    if (ls.length) h += '<div class="auloop" style="margin-top:6px"><button data-lay="copy">Copy session sheet</button><button data-lay="print">Print</button></div>';
    h += '<div class="panel-h">Every capo position</div>' + Array.from({ length: 12 }, (_, c) => rowFor(c, chs, key)).join('') + '<button class="btn" data-lay="done" style="margin-top:10px">Done</button>';
    return h;
  }
  function show() { let el = document.getElementById('sheetLay'); if (!el) { el = document.createElement('div'); el.id = 'sheetLay'; el.className = 'sheet tall'; el.setAttribute('role', 'dialog'); document.body.appendChild(el); } const sc = el.scrollTop; el.innerHTML = html(); openSheet('#sheetLay'); el.scrollTop = sc; }
  function sheetText(s0) {
    const s = s0 || song(), key = keyOf(s), chs = chordsOf(s); const lines = [(s.title || 'Untitled') + (s.artist ? ' · ' + s.artist : '') + ' · key ' + key + ' · layering plan', ''];
    (s0 ? (Array.isArray(s0.layers) ? s0.layers : []) : L()).forEach((l, i) => lines.push('Layer ' + (i + 1) + (l.label ? ': ' + l.label : '') + '\n  ' + (l.capo ? 'Capo ' + l.capo : 'No capo') + ', ' + M.ccsTransposeKey(key, -l.capo) + ' shapes: ' + chs.map(c => tr(c, -l.capo)).join(' ') + (l.note ? '\n  ' + l.note : '') + (l.take && (s.audio || []).find(a => a.id === l.take) ? '\n  Take: ' + (s.audio.find(a => a.id === l.take).name || 'audio') : '')));
    return lines.join('\n');
  }
  F.layers = function () { F.closeSheets(); setTimeout(show, 120); };
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-lay]'); if (!t || t.disabled) return; e.stopPropagation(); const [k, v] = t.dataset.lay.split(':'), i = +v;
    if (k === 'open') { F.layers(); return; } if (k === 'done') { F.closeSheets(); return; }
    if (k === 'play') { const l = L()[i]; if (l && l.take && F.audio) { try { F.audio._A.sel = l.take; } catch (x) {} F.closeSheets(); setTimeout(() => F.audio.open(), 150); } return; }
    if (k === 'add') { ed(a => { if (a.length < 12) a.push({ id: 'l' + Date.now().toString(36), capo: i }); }); setTimeout(show, 30); return; }
    if (k === 'rm') { ed(a => { a.splice(i, 1); }); setTimeout(show, 30); return; }
    if (k === 'up') { ed(a => { if (i > 0) { const x = a.splice(i, 1)[0]; a.splice(i - 1, 0, x); } }); setTimeout(show, 30); return; }
    if (k === 'copy') { const tx = sheetText(); (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(tx) : Promise.reject()).then(() => toast('Session sheet copied'), () => { try { const ta = document.createElement('textarea'); ta.value = tx; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('Session sheet copied'); } catch (x) { toast('Could not copy'); } }); return; }
    if (k === 'print') { let pr = document.getElementById('printRoot'); if (pr) pr.remove(); pr = document.createElement('div'); pr.id = 'printRoot'; pr.innerHTML = '<pre class="layprint">' + esc(sheetText()) + '</pre>'; document.body.appendChild(pr); const clean = () => { const r = document.getElementById('printRoot'); if (r) r.remove(); window.removeEventListener('afterprint', clean); }; window.addEventListener('afterprint', clean); setTimeout(() => window.print(), 100); }
  }, true);
  document.addEventListener('change', e => { const t = e.target; if (!t || !t.dataset || !t.dataset.layf) return; const [k, v] = t.dataset.layf.split(':'), i = +v; ed(a => { if (!a[i]) return; if (k === 'capo') a[i].capo = +t.value; else if (t.value.trim()) a[i][k] = t.value.trim().slice(0, k === 'label' ? 60 : 200); else delete a[i][k]; }); if (k === 'capo') setTimeout(show, 30); });
  F.__lay = { chordsOf, keyOf, easy, nash, planText: sheetText };
})();

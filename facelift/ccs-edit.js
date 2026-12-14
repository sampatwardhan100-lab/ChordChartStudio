/* ccs-edit.js — splitting bars (chords per bar), "Split here" bar lines, and the paste destination prompt */
(function () {
  'use strict';
  const F = window.__fl; if (!F) return;
  const $ = F.$, esc = F.esc, toast = F.toast, S = F.S;
  const per = s => Math.max(2, Math.min(8, parseInt(s.barsPerLine, 10) || 4));

  /* break a line into rows of `n` bars, keeping order */
  const rows = (bars, n) => { const out = []; for (let i = 0; i < bars.length; i += n) out.push(bars.slice(i, i + n)); return out; };

  /* split every bar in `ids` (or all bars when ids is null) that holds more than n chords into bars of n chords */
  function splitAll(s, n, ids) {
    let changed = 0;
    s.sections.forEach(sec => {
      const lines = [];
      sec.lines.forEach(line => {
        const out = [];
        line.forEach(b => {
          const sl = b.slots || [''];
          if ((ids && !ids.has(b.bid)) || sl.length <= n) { out.push(b); return; }
          const chunks = []; for (let i = 0; i < sl.length; i += n) chunks.push(sl.slice(i, i + n));
          chunks.forEach((c, i) => {
            const last = i === chunks.length - 1;
            if (i === 0) { const nb = Object.assign({}, b, { slots: c, rightBar: '' }); delete nb.pos; delete nb.repeatCount; out.push(nb); }
            else { const nb = { leftBar: '|', rightBar: last ? (b.rightBar || '') : '', slots: c }; if (last && b.repeatCount) nb.repeatCount = b.repeatCount; out.push(nb); }
          });
          changed++;
        });
        rows(out, Math.max(per(s), line.length)).forEach(r => lines.push(r));
      });
      sec.lines = lines;
    });
    return changed;
  }

  /* put a bar line before the chord at slot k: the chords from k on move into a new bar */
  function splitHere(s, bid, k) {
    const p = F.locate(s, bid); if (!p) return false; const line = s.sections[p.si].lines[p.li], b = line[p.bi], sl = b.slots || [''];
    if (!(k > 0 && k < sl.length)) return false;
    const nb = { leftBar: '|', rightBar: b.rightBar || '', slots: sl.slice(k) }; if (b.repeatCount) nb.repeatCount = b.repeatCount;
    b.slots = sl.slice(0, k); b.rightBar = ''; delete b.repeatCount; delete b.pos;
    line.splice(p.bi + 1, 0, nb);
    if (line.length > per(s)) { const rs = rows(line, per(s)); s.sections[p.si].lines.splice(p.li, 1, ...rs); }
    return true;
  }
  const doSplitHere = () => { const bid = S.sel; if (!bid) { toast('Select a bar and a chord first.'); return; } const k = S.slot || 0; let ok = false; F.mutate(s => { ok = splitHere(s, bid, k); if (!ok) return false; }); if (!ok) toast(k ? 'Nothing to split here.' : 'Select the chord where the new bar should start (not the first one).'); };

  let nPer = 1, scope = 'sel';
  function splitSheet() {
    const el = F.mkSheet('sheetSplit'); const ids = S.sel ? F.rangeIds() : []; const hasSel = ids.length > 0; if (!hasSel) scope = 'all';
    const chip = (k, v, cur, lab) => '<button data-sp="' + k + '" data-v="' + v + '"' + (String(cur) === String(v) ? ' class="on"' : '') + '>' + (lab || v) + '</button>';
    el.innerHTML = '<div class="grab"></div><h2>Split bars</h2><div class="legend" style="padding:0 2px 8px">Bars that hold more chords than this are split into several bars.</div>' +
      '<div class="panel-h sm">Chords per bar</div><div class="chiprow">' + [1, 2, 3, 4].map(v => chip('n', v, nPer)).join('') + '</div>' +
      '<div class="panel-h sm">Which bars</div><div class="chiprow">' + (hasSel ? chip('scope', 'sel', scope, ids.length === 1 ? 'Selected bar' : 'Selected ' + ids.length + ' bars') : '') + chip('scope', 'all', scope, 'Whole song') + '</div>' +
      '<div class="actions tact" style="grid-template-columns:1fr 1fr;margin-top:12px"><button data-sp="cancel"><span>Cancel</span></button><button class="p" data-sp="go"><span>Split</span></button></div>' +
      (S.sel ? '<div class="panel-h sm" style="margin-top:14px">Or split one bar by hand</div><button class="btn" data-sp="here" style="width:100%">Bar line before the selected chord</button><div class="legend" style="margin-top:6px">Tip: with a keyboard, press | to do the same.</div>' : '');
    F.openSheet('#sheetSplit');
  }
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-sp]'); if (!t) return; e.stopPropagation(); const k = t.dataset.sp, v = t.dataset.v;
    if (k === 'cancel') { F.closeSheets(); return; }
    if (k === 'n') { nPer = +v; splitSheet(); return; }
    if (k === 'scope') { scope = v; splitSheet(); return; }
    if (k === 'here') { F.closeSheets(); doSplitHere(); return; }
    if (k === 'go') { const ids = scope === 'sel' && S.sel ? new Set(F.rangeIds()) : null; let n = 0; F.mutate(s => { n = splitAll(s, nPer, ids); if (!n) return false; }); F.closeSheets(); toast(n ? 'Split ' + n + ' bar' + (n === 1 ? '' : 's') : 'Nothing to split: no bar has more than ' + nPer + ' chord' + (nPer === 1 ? '' : 's') + '.'); }
  }, true);
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-split]'); if (!t) return; e.stopPropagation(); F.closeSheets(); setTimeout(splitSheet, 180); }, true);
  /* physical keyboard: | puts a bar line before the selected chord */
  document.addEventListener('keydown', e => {
    if (e.key !== '|' || S.view !== 'chart' || !S.sel || e.metaKey || e.ctrlKey || !F.canEdit()) return; const a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return; if (document.querySelector('.sheet.on')) return;
    e.preventDefault(); doSplitHere();
  });

  /* ---- paste: where should the chart go? ---- */
  const hasChords = song => (song.sections || []).some(sc => (sc.lines || []).some(l => l.some(b => (b.slots || []).some(Boolean))));
  F.importChoice = function (songs) {
    if (songs.length !== 1 || !F.canEdit() || !S.cur || !S.cur.song || !hasChords(S.cur.song)) return false;
    F.__impPending = songs;
    const el = F.mkSheet('sheetImpDest');
    el.innerHTML = '<div class="grab"></div><h2>Where should it go?</h2><div class="legend" style="padding:0 2px 10px">You already have a chart open: “' + esc(S.cur.song.title || 'Untitled') + '”.</div>' +
      '<div class="stackbtns"><button class="btn" data-ic="append"><i class="fas fa-plus"></i> Add to the end of this chart</button><button class="btn" data-ic="new"><i class="fas fa-file-circle-plus"></i> Create a new song</button><button class="btn d" data-ic="replace"><i class="fas fa-arrows-rotate"></i> Replace this chart</button><button class="lnk" data-ic="cancel" style="margin-top:6px">Cancel</button></div>';
    F.openSheet('#sheetImpDest'); return true;
  };
  function clean(imp, secs) { const d = imp.timeSignature; secs.forEach(sc => sc.lines.forEach(l => l.forEach(b => { if (b.timeSignature && b.timeSignature === d) delete b.timeSignature; }))); return secs; }
  document.addEventListener('click', async e => {
    const t = e.target.closest && e.target.closest('[data-ic]'); if (!t) return; e.stopPropagation(); const k = t.dataset.ic, songs = F.__impPending || [];
    if (k === 'cancel' || !songs.length) { F.closeSheets(); return; }
    if (k === 'new') { F.closeSheets(); if (F.importSongs) await F.importSongs(songs); return; }
    const imp = F.C.ensureIds(F.clone(songs[0])); const secs = clean(imp, imp.sections || []);
    F.mutate(s => { if (k === 'append') s.sections = s.sections.concat(secs); else s.sections = secs; });
    F.__impPending = null; F.closeSheets(); toast(k === 'append' ? 'Added to the end of this chart' : 'Chart replaced. Undo brings the old one back.');
  }, true);
})();

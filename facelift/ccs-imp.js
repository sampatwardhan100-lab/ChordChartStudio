/* Chord Chart Studio facelift: MusicXML (.musicxml .xml .mxl) and MIDI (.mid) import.
   Ported unchanged from Classic so both versions read these files the same way. */
(function () {
    function ccsGuessKey(song) {
      const names = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
      const idx = n => { const m = String(n).match(/^([A-G])([#b]?)/); if (!m) return -1; return ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12; };
      const chords = []; song.sections.forEach(s => s.lines.forEach(l => l.forEach(b => b.slots.forEach(c => { if (c && c !== '%') chords.push(c); }))));
      if (!chords.length) return 'C';
      const score = Array(12).fill(0); const major = [0, 2, 4, 5, 7, 9, 11];
      chords.forEach(c => { const r = idx(c); if (r < 0) return; const minor = /^[A-G][#b]?m(?!aj)/.test(c); for (let k = 0; k < 12; k++) { const deg = (r - k + 12) % 12; const ok = minor ? [2, 4, 9].includes(deg) : [0, 5, 7].includes(deg); const in7 = major.includes(deg); score[k] += ok ? 2 : in7 ? 1 : -1; } });
      const f = idx(chords[0]), l = idx(chords[chords.length - 1]);
      let bestK = 0; score.forEach((v, k) => { const bonus = (k === f ? 1.5 : 0) + (k === l ? 1 : 0); if (v + bonus > score[bestK] + (bestK === f ? 1.5 : 0) + (bestK === l ? 1 : 0)) bestK = k; });
      const fc = chords[0]; const tonicMinorRel = (bestK + 9) % 12 === idx(fc) && /m(?!aj)/.test(fc);
      return tonicMinorRel ? names[(bestK + 9) % 12] + 'm' : names[bestK];
    }
    function ccsTitleFromFile(name) {
      return String(name || 'Imported chart').replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').replace(/\s*[-–—]\s*(chord\s*chart|lead\s*sheet|chart)\s*$/i, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Imported chart';
    }
    async function ccsUnzipEntry(buf, pick) {
      const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength); let eocd = -1;
      for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
      if (eocd < 0) throw new Error('bad zip');
      const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true); const ents = [];
      for (let k = 0; k < n; k++) {
        if (dv.getUint32(p, true) !== 0x02014b50) break;
        const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
        ents.push({ name: new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nl)), method, csize, off }); p += 46 + nl + el + cl;
      }
      const e = pick(ents); if (!e) throw new Error('entry not found');
      const nl = dv.getUint16(e.off + 26, true), el = dv.getUint16(e.off + 28, true); const data = buf.subarray(e.off + 30 + nl + el, e.off + 30 + nl + el + e.csize);
      if (e.method === 0) return data;
      const ds = new DecompressionStream('deflate-raw'); const w = ds.writable.getWriter(); w.write(data); w.close();
      return new Uint8Array(await new Response(ds.readable).arrayBuffer());
    }
    async function ccsMxlToXml(buf) {
      const cont = await ccsUnzipEntry(buf, es => es.find(e => /META-INF\/container\.xml$/i.test(e.name)));
      const m = new TextDecoder().decode(cont).match(/full-path="([^"]+)"/);
      const inner = await ccsUnzipEntry(buf, es => es.find(e => m && e.name === m[1]) || es.find(e => /\.(xml|musicxml)$/i.test(e.name) && !/META-INF/i.test(e.name)));
      return new TextDecoder().decode(inner);
    }
    const CCS_XML_KIND = { 'major': '', 'minor': 'm', 'dominant': '7', 'major-seventh': 'maj7', 'minor-seventh': 'm7', 'diminished': 'dim', 'augmented': 'aug', 'half-diminished': 'm7b5', 'diminished-seventh': 'dim7', 'suspended-fourth': 'sus4', 'suspended-second': 'sus2', 'major-sixth': '6', 'minor-sixth': 'm6', 'dominant-ninth': '9', 'major-ninth': 'maj9', 'minor-ninth': 'm9', 'dominant-11th': '11', 'major-11th': 'maj11', 'minor-11th': 'm11', 'dominant-13th': '13', 'major-13th': 'maj13', 'minor-13th': 'm13', 'major-minor': 'm(maj7)', 'augmented-seventh': '7#5', 'power': '5', 'Tristan': '' };
    function ccsXmlKeyName(fifths, mode) {
      const maj = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'], min = ['Abm', 'Ebm', 'Bbm', 'Fm', 'Cm', 'Gm', 'Dm', 'Am', 'Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m', 'A#m'];
      const i = Math.max(-7, Math.min(7, fifths)) + 7; return /min/i.test(mode || '') ? min[i] : maj[i];
    }
    function ccsXmlChordText(h) {
      const q = (el, t) => { const x = el.getElementsByTagName(t)[0]; return x ? x.textContent.trim() : ''; };
      const rootEl = h.getElementsByTagName('root')[0]; if (!rootEl) return null;
      const acc = a => { const v = Math.round(+a || 0); return v > 0 ? '#'.repeat(v) : v < 0 ? 'b'.repeat(-v) : ''; };
      const name = (el, step, alter) => q(el, step) + acc(q(el, alter));
      const kindEl = h.getElementsByTagName('kind')[0]; const kind = kindEl ? kindEl.textContent.trim() : 'major';
      if (kind === 'none') return 'N.C.';
      let ext = Object.prototype.hasOwnProperty.call(CCS_XML_KIND, kind) ? CCS_XML_KIND[kind] : null;
      const kt = kindEl && kindEl.getAttribute('text');
      if (ext === null) ext = kt || '';
      let mods = [];
      Array.from(h.getElementsByTagName('degree')).forEach(d => {
        const v = q(d, 'degree-value'), al = Math.round(+q(d, 'degree-alter') || 0), ty = q(d, 'degree-type');
        const sym = (al > 0 ? '#' : al < 0 ? 'b' : '') + v;
        if (ty === 'subtract') mods.push('no' + v); else if (ty === 'add' && !al) mods.push('add' + v); else mods.push(sym);
      });
      let t = name(rootEl, 'root-step', 'root-alter') + ext + (mods.length ? '(' + mods.join(',') + ')' : '');
      const bassEl = h.getElementsByTagName('bass')[0]; if (bassEl) t += '/' + name(bassEl, 'bass-step', 'bass-alter');
      return t;
    }
    function ccsMusicXmlSong(xml, fresh, fileName) {
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      if (doc.getElementsByTagName('parsererror').length) throw new Error('xml-invalid');
      const root = doc.documentElement; const rn = root && root.nodeName;
      if (rn === 'score-timewise') throw new Error('xml-timewise');
      if (rn !== 'score-partwise') throw new Error('xml-not-music');
      const warnings = []; const report = { mode: 'musicxml', warnings, sections: [], credits: [] };
      const tx = (el, t) => { const x = el && el.getElementsByTagName(t)[0]; return x ? x.textContent.replace(/\s+/g, ' ').trim() : ''; };
      const song = fresh(); song.sections = [];
      let title = tx(root.getElementsByTagName('work')[0], 'work-title') || tx(root, 'movement-title');
      if (!title) { const cw = Array.from(root.getElementsByTagName('credit-words')).map(e => e.textContent.trim()).filter(Boolean); title = cw[0] || ''; }
      song.title = (title || ccsTitleFromFile(fileName)).slice(0, 80);
      const ident = root.getElementsByTagName('identification')[0]; const cred = [];
      if (ident) Array.from(ident.getElementsByTagName('creator')).forEach(c => { const ty = (c.getAttribute('type') || '').toLowerCase(), v = c.textContent.replace(/\s+/g, ' ').trim(); if (!v) return; cred.push(ty === 'arranger' ? 'Arr. ' + v : ty === 'lyricist' ? 'Lyrics ' + v : v); });
      report.credits = cred; if (cred.length) song.artist = cred.join('  •  ').slice(0, 120);
      const parts = Array.from(root.getElementsByTagName('part'));
      if (!parts.length) throw new Error('xml-not-music');
      const part = parts.find(p => p.getElementsByTagName('harmony').length) || parts[0];
      const hasHarm = part.getElementsByTagName('harmony').length > 0;
      const xnotes = hasHarm ? null : ccsXmlNotesByMeasure(root);
      if (!hasHarm) warnings.push('This file has no chord symbols. Chords were worked out from the notes where possible: good for simple harmony, so check each bar.');
      let divisions = 1, beats = 4, beatType = 4, tempo = null, key = null; let first = true;
      let sec = null, nsec = 0; const secs = [];
      const newSec = name => { nsec++; sec = { id: Date.now() + nsec, name: (name || 'Section ' + nsec).slice(0, 40), bars: [] }; secs.push(sec); };
      const LABEL = /^(intro|verse|chorus|bridge|outro|pre[\s-]?chorus|solo|interlude|tag|coda|turnaround|instrumental|vamp|break|refrain|ending|head|hook|v\d|c\d|ch\s?\d|pc\s?\d|a|b|c|d)\b/i;
      let pendingLeft = null, pendingEnding = null, bars = 0, chordCount = 0, collisions = 0;
      Array.from(part.getElementsByTagName('measure')).forEach((m, mi) => {
        let pos = 0, maxPos = 0; const hs = []; let label = null, topText = null, repeatCount = null, tsChange = null;
        let leftBar = pendingLeft || '|', rightBar = ''; pendingLeft = null;
        Array.from(m.children).forEach(ch => {
          const nm = ch.nodeName;
          if (nm === 'attributes') {
            const d = tx(ch, 'divisions'); if (d) divisions = +d || divisions;
            const tm = ch.getElementsByTagName('time')[0]; if (tm) { const b = tx(tm, 'beats'), bt = tx(tm, 'beat-type'); if (b && bt) { const nb = parseInt(b, 10) || beats, nbt = parseInt(bt, 10) || beatType; if (nb !== beats || nbt !== beatType || first) tsChange = nb + '/' + nbt; beats = nb; beatType = nbt; } }
            const ke = ch.getElementsByTagName('key')[0]; if (ke && !key) key = ccsXmlKeyName(+tx(ke, 'fifths') || 0, tx(ke, 'mode'));
          } else if (nm === 'note') {
            const isChord = ch.getElementsByTagName('chord').length > 0, isGrace = ch.getElementsByTagName('grace').length > 0;
            if (!isChord && !isGrace) { pos += +tx(ch, 'duration') || 0; maxPos = Math.max(maxPos, pos); }
          } else if (nm === 'backup') { pos -= +tx(ch, 'duration') || 0; if (pos < 0) pos = 0; }
          else if (nm === 'forward') { pos += +tx(ch, 'duration') || 0; maxPos = Math.max(maxPos, pos); }
          else if (nm === 'harmony') { const t = ccsXmlChordText(ch); if (t) hs.push({ pos, text: t }); }
          else if (nm === 'direction') {
            const snd = ch.getElementsByTagName('sound')[0]; if (snd && snd.getAttribute('tempo') && !tempo) tempo = Math.round(+snd.getAttribute('tempo'));
            const pm = ch.getElementsByTagName('per-minute')[0]; if (pm && !tempo) tempo = Math.round(+pm.textContent) || null;
            Array.from(ch.getElementsByTagName('rehearsal')).forEach(r => { label = r.textContent.trim(); });
            Array.from(ch.getElementsByTagName('words')).forEach(w => {
              const t = w.textContent.replace(/\s+/g, ' ').trim(); if (!t || /^(=|♩|\d+$)/.test(t)) return;
              if (!label && LABEL.test(t) && t.length <= 24) label = t; else topText = topText ? topText + ' ' + t : t;
              const rp = t.match(/^x\s*(\d+)$/i); if (rp) { repeatCount = +rp[1]; topText = null; }
            });
          } else if (nm === 'barline') {
            const loc = ch.getAttribute('location') || 'right'; const rp = ch.getElementsByTagName('repeat')[0]; const style = tx(ch, 'bar-style');
            const en = ch.getElementsByTagName('ending')[0];
            if (en && en.getAttribute('type') === 'start') pendingEnding = en.getAttribute('number');
            if (loc === 'left') { if (rp && rp.getAttribute('direction') === 'forward') leftBar = '|:'; else if (/light-light|heavy/.test(style)) leftBar = '||'; }
            else {
              if (rp && rp.getAttribute('direction') === 'backward') { rightBar = ':|'; const t = +rp.getAttribute('times'); if (t > 2) repeatCount = t; }
              else if (/light-light|heavy-light/.test(style)) pendingLeft = '||';
              else if (/light-heavy/.test(style)) rightBar = '|';
            }
          } else if (nm === 'sound') { if (ch.getAttribute('tempo') && !tempo) tempo = Math.round(+ch.getAttribute('tempo')); }
        });
        if (xnotes && xnotes[mi]) { const bq = beats * 4 / beatType; ccsBarChords(xnotes[mi], bq, beatType, beats).forEach(h => hs.push({ pos: Math.round(h.q * divisions), text: h.text })); }
        if (pendingEnding) { topText = (pendingEnding.replace(/[,\s]+/g, '/') + '.') + (topText ? ' ' + topText : ''); pendingEnding = null; }
        const len = Math.max(1, Math.round(beats * divisions * 4 / beatType));
        let N = 1;
        if (hs.length) {
          const fits = n => { const used = new Set(); for (const h of hs) { const f = h.pos / len * n, k = Math.round(f); if (Math.abs(f - k) > 0.12 || k >= n || used.has(k)) return false; used.add(k); } return true; };
          N = [1, 2, 4, 8].find(fits) || 8;
        }
        const slots = new Array(N).fill('');
        hs.forEach(h => { let k = Math.max(0, Math.min(N - 1, Math.round(h.pos / len * N))); if (slots[k]) { let j = k + 1; while (j < N && slots[j]) j++; if (j < N) k = j; else { collisions++; return; } } slots[k] = h.text; chordCount++; });
        const bar = { leftBar, rightBar, slots };
        if (tsChange && (first || tsChange !== song.timeSignature)) { if (first) song.timeSignature = tsChange; else bar.timeSignature = tsChange; }
        if (topText) bar.topText = topText.slice(0, 40); if (repeatCount) bar.repeatCount = repeatCount;
        first = false; bars++;
        if (label || !sec) newSec(label || null);
        sec.bars.push(bar);
      });
      if (!bars) throw new Error('xml-not-music');
      if (collisions) warnings.push(collisions + ' chord(s) fell on the same beat as another and were skipped.');
      secs.forEach(s => {
        const n = s.bars.length, per = n <= 4 ? n : (n % 4 === 0 ? 4 : (n % 3 === 0 ? 3 : 4)); const lines = [];
        for (let i = 0; i < n; i += per) { const ch = s.bars.slice(i, i + per); if (!ch[ch.length - 1].rightBar) ch[ch.length - 1].rightBar = '|'; lines.push(ch); }
        song.sections.push({ id: s.id, name: s.name, lines });
      });
      if (!secs[0].name || /^Section 1$/.test(secs[0].name)) song.sections[0].name = 'Chart';
      if (!song.timeSignature) song.timeSignature = beats + '/' + beatType;
      song.sections[0].lines[0][0].timeSignature = song.timeSignature;
      song.barsPerLine = 4; if (tempo) song.tempo = String(Math.max(30, Math.min(300, tempo)));
      song.key = key || ((hasHarm || chordCount) ? ccsGuessKey(song) : song.key);
      if (!key && (hasHarm || chordCount)) warnings.push('Key is a guess from the chords.');
      report.title = song.title; report.tempo = tempo; report.key = song.key; report.barCount = bars; report.chordCount = chordCount;
      report.sections = song.sections.map(s => ({ name: s.name, bars: s.lines.reduce((a, l) => a + l.length, 0) }));
      if (parts.length > 1) warnings.push('The file has ' + parts.length + ' parts. I used the one that carries the chord symbols.');
      return { song, report };
    }

    const CCS_PC = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
    const CCS_TPL = [['', [0, 4, 7]], ['m', [0, 3, 7]], ['7', [0, 4, 7, 10]], ['maj7', [0, 4, 7, 11]], ['m7', [0, 3, 7, 10]], ['m7b5', [0, 3, 6, 10]], ['dim', [0, 3, 6]], ['dim7', [0, 3, 6, 9]], ['aug', [0, 4, 8]], ['sus4', [0, 5, 7]], ['sus2', [0, 2, 7]], ['6', [0, 4, 7, 9]], ['m6', [0, 3, 7, 9]], ['madd9', [0, 2, 3, 7]], ['add9', [0, 2, 4, 7]]];
    // w: 12 pitch-class weights, bass: pitch class of the lowest note. Returns a chord name or ''.
    function ccsDetectChord(w, bass) {
      const tot = w.reduce((a, b) => a + b, 0); if (tot <= 0) return '';
      const present = w.filter(x => x > tot * 0.04).length; if (present < 2) return '';
      let best = null;
      for (let r = 0; r < 12; r++) for (const [q, T] of CCS_TPL) {
        let cover = 0, miss = 0; T.forEach(i => { const v = w[(r + i) % 12]; cover += v; if (v < tot * 0.04) miss++; });
        const extra = tot - cover; if (w[r] < tot * 0.04) continue; if (miss > 1 || (miss === 1 && T.length < 4)) continue;
        const third = T.includes(3) || T.includes(4) || T.includes(5) || T.includes(2); if (!third) continue;
        let sc = cover / tot - 1.3 * extra / tot - 0.12 * miss - 0.02 * T.length + (r === bass ? 0.12 : 0);
        if (!best || sc > best.sc) best = { sc, r, q, T };
      }
      if (!best || best.sc < 0.45) return '';
      let name = CCS_PC[best.r] + best.q;
      if (bass != null && bass !== best.r && best.T.some(i => (best.r + i) % 12 === bass) && w[bass] > tot * 0.2) name += '/' + CCS_PC[bass];
      return name;
    }
    // notes: [{t0, t1, midi}] in quarter beats from the start of the bar. Returns [{q, text}] chord changes.
    function ccsBarChords(notes, barQ, den, num) {
      const win = (den === 8 && num % 3 === 0) ? 1.5 : 1; const W = Math.max(1, Math.round(barQ / win)); const names = [];
      for (let k = 0; k < W; k++) {
        const a = k * win, b = a + win; const w = new Array(12).fill(0); let low = null;
        notes.forEach(n => { const ov = Math.min(b, n.t1) - Math.max(a, n.t0); if (ov > 0.05) { w[((n.midi % 12) + 12) % 12] += ov; if (low === null || n.midi < low) low = n.midi; } });
        names.push(ccsDetectChord(w, low === null ? null : ((low % 12) + 12) % 12) || null);
      }
      let prev = null; for (let k = 0; k < W; k++) { if (names[k]) prev = names[k]; else names[k] = prev; }
      let nxt = null; for (let k = W - 1; k >= 0; k--) { if (names[k]) nxt = names[k]; else names[k] = nxt; }
      const out = []; names.forEach((c, k) => { if (c && (!out.length || out[out.length - 1].text !== c)) out.push({ q: k * win, text: c }); });
      return out;
    }
    function ccsXmlNotesByMeasure(root) {
      const out = []; const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
      Array.from(root.getElementsByTagName('part')).forEach(part => {
        let div = 1;
        Array.from(part.getElementsByTagName('measure')).forEach((m, mi) => {
          let pos = 0, last = 0; const arr = out[mi] || (out[mi] = []);
          Array.from(m.children).forEach(ch => {
            const nm = ch.nodeName;
            if (nm === 'attributes') { const d = ch.getElementsByTagName('divisions')[0]; if (d && +d.textContent) div = +d.textContent; }
            else if (nm === 'backup') { pos = Math.max(0, pos - (+(ch.getElementsByTagName('duration')[0] || {}).textContent || 0)); }
            else if (nm === 'forward') { pos += +(ch.getElementsByTagName('duration')[0] || {}).textContent || 0; }
            else if (nm === 'note') {
              if (ch.getElementsByTagName('grace').length) return;
              const dur = +(ch.getElementsByTagName('duration')[0] || {}).textContent || 0; const isCh = ch.getElementsByTagName('chord').length > 0;
              const start = isCh ? last : pos; if (!isCh) { last = pos; pos += dur; }
              const p = ch.getElementsByTagName('pitch')[0]; if (!p || ch.getElementsByTagName('rest').length) return;
              const st = (p.getElementsByTagName('step')[0] || {}).textContent, oc = +(p.getElementsByTagName('octave')[0] || {}).textContent, al = +(p.getElementsByTagName('alter')[0] || {}).textContent || 0;
              if (st in STEP) arr.push({ t0: start / div, t1: (start + dur) / div, midi: 12 * (oc + 1) + STEP[st] + al });
            }
          });
        });
      });
      return out;
    }
    // ---------- MIDI ----------
    function ccsMidiParse(u8) {
      let p = 0; const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
      const tag = () => { const s = String.fromCharCode(u8[p], u8[p + 1], u8[p + 2], u8[p + 3]); p += 4; return s; };
      const r32 = () => { const v = dv.getUint32(p); p += 4; return v; }, r16 = () => { const v = dv.getUint16(p); p += 2; return v; };
      if (u8.length < 14 || tag() !== 'MThd') throw new Error('midi-invalid'); const hl = r32(); const fmt = r16(), nt = r16(), div = r16(); p = 8 + hl;
      if (div & 0x8000) throw new Error('midi-smpte');
      const res = { ppq: div, tempos: [], tsigs: [], keys: [], marks: [], notes: [], cchords: [] };
      for (let t = 0; t < nt && p + 8 <= u8.length; t++) {
        const id = tag(), len = r32(); const end = Math.min(u8.length, p + len);
        if (id !== 'MTrk') { p = end; continue; }
        let tick = 0, run = 0; const on = {};
        const vl = () => { let v = 0, b; do { b = u8[p++]; v = (v << 7) | (b & 0x7f); } while ((b & 0x80) && p < end); return v; };
        while (p < end) {
          tick += vl(); let st = u8[p];
          if (st < 0x80) st = run; else { p++; if (st < 0xf0) run = st; }
          if (st === 0xff) { const ty = u8[p++]; const l = vl(); const d = u8.subarray(p, p + l); p += l;
            if (ty === 0x51 && l === 3) res.tempos.push({ tick, mpq: (d[0] << 16) | (d[1] << 8) | d[2] });
            else if (ty === 0x58 && l >= 2) res.tsigs.push({ tick, num: d[0], den: Math.pow(2, d[1]) });
            else if (ty === 0x59 && l >= 2) res.keys.push({ tick, sf: (d[0] << 24) >> 24, mi: d[1] });
            else if (ty === 0x7f && l >= 6 && d[0] === 0x43 && d[1] === 0x7b && d[2] === 1) res.cchords.push({ tick, root: d[3], qual: d[4], bass: d[5] });
            else if ((ty === 0x06 || ty === 0x01) && l) { try { res.marks.push({ tick, text: new TextDecoder('utf-8').decode(d).trim(), ty }); } catch (e) {} }
          } else if (st === 0xf0 || st === 0xf7) { const l = vl(); p += l; }
          else { const hi = st & 0xf0, ch = st & 0x0f; const a = u8[p++]; const b = (hi === 0xc0 || hi === 0xd0) ? 0 : u8[p++];
            if (hi === 0x90 && b > 0) { (on[ch + ':' + a] || (on[ch + ':' + a] = [])).push(tick); }
            else if (hi === 0x80 || (hi === 0x90 && b === 0)) { const q = on[ch + ':' + a]; if (q && q.length) { const t0 = q.shift(); if (ch !== 9) res.notes.push({ t0: t0 / div, t1: tick / div, midi: a }); } } }
        }
        p = end;
      }
      return res;
    }
    function ccsMidiSong(u8, fresh, fileName) {
      const m = ccsMidiParse(u8); if (m.cchords.length) return ccsMidiCubaseSong(m, fresh, fileName); if (!m.notes.length) throw new Error('nothing-found');
      const ts = m.tsigs.length ? m.tsigs.slice().sort((a, b) => a.tick - b.tick) : [{ tick: 0, num: 4, den: 4 }];
      const tsAt = q => { let c = ts[0]; ts.forEach(t => { if (t.tick / m.ppq <= q + 1e-6) c = t; }); return c; };
      const endQ = Math.max.apply(null, m.notes.map(n => n.t1)); const bars = []; let q = 0, guard = 0;
      while (q < endQ - 0.01 && guard++ < 600) { const t = tsAt(q); const bq = t.num * 4 / t.den; bars.push({ q0: q, bq, ts: t }); q += bq; }
      const markAt = {}; m.marks.forEach(mk => { if (mk.ty !== 6 && !/^(intro|verse|chorus|bridge|outro|solo|pre|coda|tag|interlude|v\d|c\d)/i.test(mk.text)) return; const qq = mk.tick / m.ppq; const bi = bars.findIndex(b => qq >= b.q0 - 1e-6 && qq < b.q0 + b.bq - 1e-6); if (bi >= 0 && mk.text && mk.text.length <= 30 && !markAt[bi]) markAt[bi] = mk.text; });
      const song = fresh(); song.sections = []; song.title = ccsTitleFromFile(fileName).slice(0, 80);
      const secs = []; let sec = null, nsec = 0, chordCount = 0, prevTs = null; let lastChord = '';
      bars.forEach((b, bi) => {
        const notes = m.notes.filter(n => n.t1 > b.q0 && n.t0 < b.q0 + b.bq).map(n => ({ t0: n.t0 - b.q0, t1: n.t1 - b.q0, midi: n.midi }));
        const hs = ccsBarChords(notes, b.bq, b.ts.den, b.ts.num); const fits = n => { const used = new Set(); for (const h of hs) { const f = h.q / b.bq * n, k = Math.round(f); if (Math.abs(f - k) > 0.12 || k >= n || used.has(k)) return false; used.add(k); } return true; };
        const N = hs.length ? ([1, 2, 4, 8].find(fits) || 8) : 1; const slots = new Array(N).fill('');
        hs.forEach(h => { let k = Math.max(0, Math.min(N - 1, Math.round(h.q / b.bq * N))); while (k < N && slots[k]) k++; if (k < N) { slots[k] = h.text; chordCount++; } });
        const bar = { leftBar: '|', rightBar: '', slots }; const tsStr = b.ts.num + '/' + b.ts.den;
        if (bi === 0) song.timeSignature = tsStr; else if (prevTs !== tsStr) bar.timeSignature = tsStr; prevTs = tsStr;
        if (markAt[bi] || !sec) { nsec++; sec = { id: Date.now() + nsec, name: (markAt[bi] || 'Chart').slice(0, 40), bars: [] }; secs.push(sec); }
        sec.bars.push(bar);
      });
      secs.forEach(s => { const n = s.bars.length, per = n <= 4 ? n : (n % 4 === 0 ? 4 : (n % 3 === 0 ? 3 : 4)); const lines = []; for (let i = 0; i < n; i += per) { const ch = s.bars.slice(i, i + per); ch[ch.length - 1].rightBar = '|'; lines.push(ch); } song.sections.push({ id: s.id, name: s.name, lines }); });
      song.sections[0].lines[0][0].timeSignature = song.timeSignature; song.barsPerLine = 4;
      if (m.tempos.length) song.tempo = String(Math.max(30, Math.min(300, Math.round(60000000 / m.tempos[0].mpq))));
      const KEYS = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'], KM = ['Abm', 'Ebm', 'Bbm', 'Fm', 'Cm', 'Gm', 'Dm', 'Am', 'Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m', 'A#m'];
      const k0 = m.keys[0]; let keyGuessed = false;
      if (k0 && k0.sf >= -7 && k0.sf <= 7) song.key = (k0.mi ? KM : KEYS)[k0.sf + 7]; else { song.key = ccsGuessKey(song) || song.key; keyGuessed = true; }
      const warnings = ['MIDI files hold notes, not chord symbols. The chords were worked out from the notes: good for simple harmony, so check each bar.'];
      if (keyGuessed) warnings.push('Key is a guess from the chords.');
      const report = { mode: 'midi', warnings, credits: [], title: song.title, barCount: bars.length, chordCount, tempo: song.tempo, key: song.key, sections: song.sections.map(s => ({ name: s.name, bars: s.lines.reduce((a, l) => a + l.length, 0) })) };
      if (!chordCount) throw new Error('nothing-found');
      return { song, report };
    }
    // ---------- v9.11: shared bar builder, Cubase MIDI chord track, Guitar Pro (.gp) ----------
    function ccsBuildFromBars(B) {
      const song = B.fresh(); song.sections = []; song.title = (B.title || 'Chart').slice(0, 80); if (B.artist) song.artist = String(B.artist).slice(0, 120);
      const secs = []; let sec = null, nsec = 0, chordCount = 0, prevTs = null, collisions = 0;
      B.bars.forEach((b, bi) => {
        const hs = b.hs || [];
        const fits = n => { const used = new Set(); for (const h of hs) { const f = h.q / b.bq * n, k = Math.round(f); if (Math.abs(f - k) > 0.12 || k >= n || used.has(k)) return false; used.add(k); } return true; };
        const N = hs.length ? ([1, 2, 4, 8].find(fits) || 8) : 1; const slots = new Array(N).fill('');
        hs.forEach(h => { let k = Math.max(0, Math.min(N - 1, Math.round(h.q / b.bq * N))); while (k < N && slots[k]) k++; if (k < N) { slots[k] = h.text; chordCount++; } else collisions++; });
        const bar = { leftBar: b.leftBar || '|', rightBar: b.rightBar || '', slots }; const tsStr = b.num + '/' + b.den;
        if (bi === 0) song.timeSignature = tsStr; else if (prevTs !== tsStr) bar.timeSignature = tsStr; prevTs = tsStr;
        if (b.topText) bar.topText = String(b.topText).slice(0, 40); if (b.repeatCount) bar.repeatCount = b.repeatCount;
        if (b.label || !sec) { nsec++; sec = { id: Date.now() + nsec, name: (b.label || 'Chart').slice(0, 40), bars: [] }; secs.push(sec); }
        sec.bars.push(bar);
      });
      secs.forEach(s => { const n = s.bars.length, per = n <= 4 ? n : (n % 4 === 0 ? 4 : (n % 3 === 0 ? 3 : 4)); const lines = []; for (let i = 0; i < n; i += per) { const ch = s.bars.slice(i, i + per); if (!ch[ch.length - 1].rightBar) ch[ch.length - 1].rightBar = '|'; lines.push(ch); } song.sections.push({ id: s.id, name: s.name, lines }); });
      if (!song.sections.length) throw new Error('nothing-found');
      song.sections[0].lines[0][0].timeSignature = song.timeSignature; song.barsPerLine = 4;
      if (B.tempo) song.tempo = String(Math.max(30, Math.min(300, Math.round(B.tempo))));
      song.key = B.key || (chordCount ? ccsGuessKey(song) : song.key); const keyGuessed = !B.key;
      const warnings = (B.warnings || []).slice(); if (keyGuessed && chordCount) warnings.push('Key is a guess from the chords.');
      if (collisions) warnings.push(collisions + ' chord(s) were too close together to fit and were left out.');
      const report = { mode: B.mode, warnings, credits: B.artist ? [B.artist] : [], title: song.title, barCount: B.bars.length, chordCount, tempo: song.tempo, key: song.key, sections: song.sections.map(s => ({ name: s.name, bars: s.lines.reduce((a, l) => a + l.length, 0) })) };
      if (!chordCount) throw new Error('nothing-found');
      return { song, report };
    }
    const CCS_PC_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
    function ccsCubaseRoot(byte) {
      const hi = byte >> 4, lo = byte & 15; if (lo < 1 || lo > 7 || hi < 2 || hi > 4) return null;
      let pc = [0, 2, 4, 5, 7, 9, 11][lo - 1] + (hi === 4 ? 1 : hi === 2 ? -1 : 0); pc = (pc + 12) % 12;
      return { pc, name: (hi === 4 && (pc === 1 || pc === 6)) ? (pc === 1 ? 'C#' : 'F#') : CCS_PC_NAMES[pc] };
    }
    function ccsCubaseChord(root, qual, bass, stat) {
      const r = ccsCubaseRoot(root); if (!r) { stat.bad++; return null; }
      let ext = '';
      if (qual === 0) ext = ''; else if (qual === 0x0a) ext = 'm7'; else if (qual === 0x13) ext = '7';
      else if (qual === 0xff) { const dia = new Set([0, 2, 4, 5, 7, 9, 11]); const s2 = [0, 2, 7].map(x => (r.pc + x) % 12).every(x => dia.has(x)), s4 = [0, 5, 7].map(x => (r.pc + x) % 12).every(x => dia.has(x)); ext = (s2 && !s4) ? 'sus2' : 'sus4'; }
      else { stat.unknown++; }
      let t = r.name + ext; if (bass !== 0x7f) { const b = ccsCubaseRoot(bass); if (b && b.pc !== r.pc) t += '/' + b.name; }
      return t;
    }
    function ccsMidiCubaseSong(m, fresh, fileName) {
      const ts = m.tsigs.length ? m.tsigs.slice().sort((a, b) => a.tick - b.tick) : [{ tick: 0, num: 4, den: 4 }];
      const tsAt = q => { let c = ts[0]; ts.forEach(t => { if (t.tick / m.ppq <= q + 1e-6) c = t; }); return c; };
      const stat = { bad: 0, unknown: 0 };
      const ev = m.cchords.map(c => ({ q: c.tick / m.ppq, text: ccsCubaseChord(c.root, c.qual, c.bass, stat) })).filter(e => e.text).sort((a, b) => a.q - b.q);
      if (!ev.length) throw new Error('nothing-found');
      const marks = m.marks.filter(mk => mk.text && (mk.ty === 6 || /^(intro|verse|chorus|bridge|outro|solo|pre|coda|tag|interlude|v\d|c\d)/i.test(mk.text)) && mk.text.length <= 30).map(mk => ({ q: mk.tick / m.ppq, text: mk.text }));
      const endMk = marks.find(mk => /^end\.?$/i.test(mk.text)); const labels = marks.filter(mk => !/^end\.?$/i.test(mk.text));
      const startQ0 = Math.min(ev[0].q, labels.length ? labels[0].q : 1e9);
      const bars = []; let q = 0, guard = 0, startQ = 0;
      { let qq = 0, g = 0; while (g++ < 2000) { const t = tsAt(qq), bq = t.num * 4 / t.den; if (qq + bq > startQ0 + 1e-6) { startQ = qq; break; } qq += bq; } }
      const lastQ = ev[ev.length - 1].q; const endQ = endMk ? Math.max(endMk.q, lastQ + 0.01) : lastQ + 0.01;
      q = startQ; while (q < endQ - 0.01 && guard++ < 1000) { const t = tsAt(q); const bq = t.num * 4 / t.den; bars.push({ q0: q, bq, num: t.num, den: t.den }); q += bq; }
      bars.forEach(b => { b.hs = ev.filter(e => e.q >= b.q0 - 1e-6 && e.q < b.q0 + b.bq - 1e-6).map(e => ({ q: Math.max(0, e.q - b.q0), text: e.text })); const lb = labels.find(l => l.q >= b.q0 - 1e-6 && l.q < b.q0 + b.bq - 1e-6); if (lb) b.label = lb.text; });
      const warnings = ['This MIDI file contains a Cubase chord track (no notes). I read the chords from it; Cubase’s chord codes were decoded from sample files, so please check unusual chord types.'];
      if (stat.unknown) warnings.push(stat.unknown + ' chord(s) use a Cubase chord type I do not recognise yet; they were written as plain major chords: check them.');
      if (stat.bad) warnings.push(stat.bad + ' chord(s) could not be decoded and were skipped.');
      const KEYS = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'], KM = ['Abm', 'Ebm', 'Bbm', 'Fm', 'Cm', 'Gm', 'Dm', 'Am', 'Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m', 'A#m'];
      const k0 = m.keys[0]; const key = (k0 && k0.sf >= -7 && k0.sf <= 7 && k0.sf !== 0) ? (k0.mi ? KM : KEYS)[k0.sf + 7] : null;
      return ccsBuildFromBars({ fresh, title: ccsTitleFromFile(fileName), bars, tempo: m.tempos.length ? 60000000 / m.tempos[0].mpq : null, key, warnings, mode: 'midi' });
    }

    /* ---------- more import formats: zip folders, Word (.docx), OnSong / plain chord sheets, iReal Pro ---------- */
    async function ccsZipAll(buf, max) {
      const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength); let eocd = -1;
      for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
      if (eocd < 0) throw new Error('bad zip');
      const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true); const out = [];
      for (let k = 0; k < n && out.length < (max || 400); k++) {
        if (dv.getUint32(p, true) !== 0x02014b50) break;
        const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
        const name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nl)); p += 46 + nl + el + cl;
        if (/\/$/.test(name) || /(^|\/)(__MACOSX|\.)/.test(name) || csize > 30e6) continue;
        const l2 = dv.getUint16(off + 26, true), e2 = dv.getUint16(off + 28, true); let data = buf.subarray(off + 30 + l2 + e2, off + 30 + l2 + e2 + csize);
        if (method !== 0) { try { const ds = new DecompressionStream('deflate-raw'); const w = ds.writable.getWriter(); w.write(data); w.close(); data = new Uint8Array(await new Response(ds.readable).arrayBuffer()); } catch (e) { continue; } }
        out.push({ name, data });
      }
      return out;
    }
    async function ccsDocxText(buf) {
      const e = (await ccsZipAll(buf, 200)).find(x => x.name === 'word/document.xml'); if (!e) throw new Error('not a docx');
      const x = new TextDecoder().decode(e.data), ent = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
      return x.split(/<\/w:p>/).map(par => ent(par.replace(/<w:tab\s*\/>/g, '    ').replace(/<w:br[^>]*\/>/g, '\n').replace(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g, '$1\u0001').replace(/<[^>]+>/g, '').replace(/\u0001/g, ''))).join('\n');
    }
    /* chord sheets in the OnSong / "chords above lyrics" style become ChordPro text the existing reader understands */
    function ccsSheetToCho(text, fileName) {
      const CH = /^[A-G][#b♯♭]?(?:m|maj|min|dim|aug|sus|add|M|\+|°|ø|\d|\(|\)|b|#|\/|-|[A-G])*$/, L = String(text || '').replace(/\r/g, '').split('\n'); const out = []; let i = 0, title = '', artist = '';
      while (i < L.length && !L[i].trim()) i++;
      const isMeta = s => /^(key|tempo|time|capo|artist|title|subtitle|copyright|flow|ccli[^:]*|duration|book|keywords|topic|number|bpm):\s*/i.test(s), isChordLine = s => { const t = s.trim().split(/\s+/); return t.length && t.every(w => CH.test(w)) && !/^[A]$/.test(s.trim()); };
      if (i < L.length && !/^[{\[.|]/.test(L[i].trim()) && !isMeta(L[i].trim()) && !isChordLine(L[i])) { title = L[i++].trim(); if (i < L.length && L[i].trim() && !/^[{\[.|]/.test(L[i].trim()) && !isMeta(L[i].trim()) && !isChordLine(L[i]) && !/^[A-Za-z][A-Za-z0-9 \-']{0,28}:\s*$/.test(L[i].trim())) artist = L[i++].trim(); }
      if (!title) title = ccsTitleFromFile(fileName || '');
      out.push('{title: ' + title + '}'); if (artist) out.push('{artist: ' + artist + '}');
      for (; i < L.length; i++) {
        const raw = L[i], s = raw.trim(); if (!s) { out.push(''); continue; }
        let m = s.match(/^(key|tempo|time|capo|bpm):\s*(.*)$/i);
        if (m) { const k = m[1].toLowerCase(); if (k === 'key') out.push('{key: ' + m[2].trim().split(/\s/)[0] + '}'); else if (k === 'tempo' || k === 'bpm') out.push('{tempo: ' + m[2].replace(/[^\d.]/g, '') + '}'); else if (k === 'time') out.push('{time: ' + m[2].trim() + '}'); continue; }
        if (isMeta(s)) continue;
        if (/^[A-Za-z][A-Za-z0-9 \-']{0,28}:\s*$/.test(s)) { out.push('{comment: ' + s.replace(/:\s*$/, '') + '}'); continue; }
        if (/^\[[^\]]+\]\s*$/.test(s) && !CH.test(s.slice(1, -1).trim())) { out.push('{comment: ' + s.slice(1, -1).trim() + '}'); continue; }
        if (s[0] === '.' && /^\.\s*\S/.test(s)) { out.push('| ' + s.slice(1).trim().split(/\s+/).join(' | ') + ' |'); continue; }
        if (s[0] === '!' || s[0] === '#') continue;
        if (!/\[[^\]]+\]/.test(s) && !/\|/.test(s) && isChordLine(s)) { out.push('| ' + s.split(/\s+/).join(' | ') + ' |'); continue; }
        out.push(raw);
      }
      return out.join('\n');
    }
    const IR_PRE = '1r34LbKcu7';
    function ccsIrealScramble(o) { const a = o.split(''); for (let i = 0; i < 5; i++) { const j = 49 - i; const t = a[i]; a[i] = a[j]; a[j] = t; } for (let i = 10; i < 24; i++) { const j = 49 - i; const t = a[i]; a[i] = a[j]; a[j] = t; } return a.join(''); }
    function ccsIrealUnscramble(s) { let r = ''; while (s.length > 50) { const p = s.slice(0, 50); s = s.slice(50); r += s.length < 2 ? p : ccsIrealScramble(p); } return r + s; }
    function ccsIrealChord(c) {
      const m = /^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/.exec(c); if (!m) return c;
      let q = m[2].replace(/-\^/g, 'mMaj').replace(/\^(\d)/g, 'maj$1').replace(/\^/g, 'maj7').replace(/-/g, 'm').replace(/h\d*/g, 'm7b5').replace(/o(\d*)/g, 'dim$1').replace(/\+/g, 'aug').replace(/[()]/g, '');
      return m[1] + q + (m[3] ? '/' + m[3] : '');
    }
    function ccsIrealChart(music, song) {
      const s = String(music).replace(/XyQ/g, '   ').replace(/Kcl/g, ' | x ').replace(/LZ/g, ' |'); const secs = []; let sec = null, bars = [], cur = null, i = 0;
      const nb = left => ({ leftBar: left || '|', rightBar: '', slots: [] });
      const endSec = () => { if (sec && bars.length) { sec.lines = []; for (let k = 0; k < bars.length; k += 4) sec.lines.push(bars.slice(k, k + 4)); secs.push(sec); } bars = []; };
      const flush = () => { if (cur && (cur.slots.length || cur.topText)) bars.push(cur); cur = nb(); };
      const close = r => { if (cur.slots.length || cur.topText) { cur.rightBar = r; flush(); } else if (bars.length) bars[bars.length - 1].rightBar = r; };
      const newSec = nm => { flush(); endSec(); sec = { id: Date.now() + secs.length, name: nm, lines: [] }; };
      cur = nb(); sec = { id: Date.now(), name: 'Song', lines: [] };
      const SEP = ' ,|[]{}Z<';
      while (i < s.length) {
        const ch = s[i];
        if (ch === '{') { flush(); cur.leftBar = '|:'; i++; }
        else if (ch === '[') { flush(); cur.leftBar = '||'; i++; }
        else if (ch === '}') { close(':|'); i++; }
        else if (ch === ']' || ch === 'Z') { close('||'); i++; }
        else if (ch === '|') { flush(); i++; }
        else if (ch === 'T' && /\d/.test(s[i + 1] || '')) { const m = /^T(\d{2,3})/.exec(s.slice(i)); if (m) { const d = m[1], ts = d.length === 2 ? d[0] + '/' + d[1] : d.slice(0, 2) + '/' + d[2]; if (!song.timeSignature) song.timeSignature = ts; else if (ts !== song.timeSignature) cur.timeSignature = ts; i += m[0].length; } else i++; }
        else if (ch === '*' && s[i + 1]) { const c = s[i + 1]; newSec(c === 'i' ? 'Intro' : c === 'V' ? 'Verse' : c === 'C' ? 'Chorus' : c === 'B' ? 'B' : c.toUpperCase()); i += 2; }
        else if (ch === 'N' && /\d/.test(s[i + 1] || '')) { flush(); cur.topText = s[i + 1] + '.'; i += 2; }
        else if (ch === 'Q') { cur.topText = 'Coda'; i++; }
        else if (ch === 'S') { cur.topText = 'Segno'; i++; }
        else if (ch === '<') { const e = s.indexOf('>', i); const t = s.slice(i + 1, e < 0 ? s.length : e).trim(); if (t && t.length <= 18 && !cur.topText) cur.topText = t; i = e < 0 ? s.length : e + 1; }
        else if (ch === 'x' || ch === 'r') { const pb = bars[bars.length - 1]; if (pb && !cur.slots.length) cur.slots = pb.slots.slice(); i++; }
        else if (ch === 'n' && (i + 1 >= s.length || SEP.includes(s[i + 1]) || /[\sA-Z]/.test(s[i + 1]))) { cur.slots.push('N.C.'); i++; }
        else if ((ch === 's' || ch === 'l') && /[A-Gn]/.test(s[i + 1] || '')) i++;
        else if (/[A-G]/.test(ch)) { let j = i + 1; while (j < s.length && !SEP.includes(s[j])) j++; const tok = s.slice(i, j); if (cur.slots.length < 8) cur.slots.push(ccsIrealChord(tok)); i = j; }
        else i++;
      }
      flush(); endSec(); return secs.length ? secs : [];
    }
    function ccsIrealSongs(text, fresh) {
      const urls = String(text).match(/irealb(?:ook)?:\/\/[^\s"'<>]+/gi) || []; const songs = [];
      for (const u of urls) {
        let body = u.replace(/^irealb(?:ook)?:\/\//i, ''); try { body = decodeURIComponent(body); } catch (e) {}
        const parts = body.split('===').filter(Boolean); const list = parts.length > 1 ? parts.slice(0, -1) : parts;
        for (const sp of list) {
          const f = sp.split('='); let mi = f.findIndex(x => x.startsWith(IR_PRE)); let music;
          if (mi >= 0) music = ccsIrealUnscramble(f[mi].slice(IR_PRE.length)); else { mi = f.reduce((b, x, k) => (x.length > (f[b] || '').length ? k : b), 0); music = f[mi]; }
          const song = fresh(); song.title = (f[0] || 'iReal chart').trim().slice(0, 80); song.artist = (f[1] || '').trim().slice(0, 80);
          const key = (f[3] || '').trim().replace(/-$/, 'm'); if (/^[A-G][#b]?m?$/.test(key)) song.key = key;
          const bpm = f.slice(mi + 1).find(x => /^\d{2,3}$/.test(x.trim())); if (bpm && +bpm >= 40 && +bpm <= 300) song.tempo = bpm.trim();
          song.sections = ccsIrealChart(music, song); if (!song.sections.length) continue; if (f[2]) song.notes = ('Style: ' + f[2]).slice(0, 100); songs.push(song);
        }
      }
      return songs;
    }
  window.CCSIMP = { ccsMusicXmlSong, ccsMidiSong, ccsMxlToXml, ccsTitleFromFile, ccsZipAll, ccsDocxText, ccsSheetToCho, ccsIrealSongs, ccsIrealScramble, ccsIrealUnscramble };
})();

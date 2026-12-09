/* Chord Chart Studio facelift: text / ChordPro / bundle import and export.
   The functions below are copied from Classic so both versions read and write the same files. */
(function () {
    const ccsSlotText = (s) => { const t = String(s || '').trim(); if (!t) return ''; return t.replace(/_H/g, '').replace(/_S/g, '').replace(/_T/g, '~').replace(/\./g, ''); };
    function songToText(song) {
      const out = [];
      out.push(String(song.title || 'Untitled'));
      if (song.artist) out.push(String(song.artist));
      out.push([song.key && ('Key: ' + song.key), song.tempo && ('Tempo: ' + song.tempo), song.timeSignature && ('Time: ' + song.timeSignature)].filter(Boolean).join('   '));
      (song.sections || []).forEach(sec => {
        out.push(''); out.push('[' + (sec.name || 'Section') + ']');
        (sec.lines || []).forEach(line => {
          let row = '';
          line.forEach((bar, i) => {
            const slots = (bar.slots || ['']).map(ccsSlotText); const body = slots.some(Boolean) ? slots.map(x => x || '.').join(' ') : '%';
            row += (i === 0 ? (bar.leftBar || '|') : '') + ' ' + body + ' ' + (bar.rightBar || '|');
          });
          out.push(row);
        });
      });
      return out.join('\n') + '\n';
    }
    function songToChordPro(song) {
      const out = ['{title: ' + (song.title || 'Untitled') + '}'];
      if (song.artist) out.push('{artist: ' + song.artist + '}');
      if (song.key) out.push('{key: ' + song.key + '}');
      if (song.tempo) out.push('{tempo: ' + song.tempo + '}');
      if (song.timeSignature) out.push('{time: ' + song.timeSignature + '}');
      out.push('{comment: Written with Chord Chart Studio}');
      (song.sections || []).forEach(sec => {
        out.push(''); out.push('{start_of_grid label="' + String(sec.name || 'Section').replace(/"/g, "'") + '"}');
        (sec.lines || []).forEach(line => {
          let row = '';
          line.forEach((bar, i) => {
            const slots = (bar.slots || ['']).map(ccsSlotText); const body = slots.some(Boolean) ? slots.map(x => x || '.').join(' ') : '.';
            row += (i === 0 ? (bar.leftBar || '|') : '') + ' ' + body + ' ' + (bar.rightBar || '|');
          });
          out.push(row);
        });
        out.push('{end_of_grid}');
      });
      return out.join('\n') + '\n';
    }
    // Reads ChordPro (grid sections, or [C]-style chords in lyrics). Lyrics are not kept. Returns a song or null.
    function parseChordPro(text, fresh) {
      const song = fresh(); song.sections = [];
      let cur = null, mode = null, pending = null, n = 0, any = false, tsig = null;
      const newSec = (name) => { cur = { id: Date.now() + (n++), name: (name || pending || 'Section').slice(0, 60), lines: [] }; pending = null; song.sections.push(cur); return cur; };
      const mkBar = (slots, l, r) => ({ leftBar: l || '|', rightBar: r || '', slots: slots.length ? slots.slice(0, 16) : [''] });
      const push = (bars) => { for (let i = 0; i < bars.length; i += 8) { if (!cur) newSec(); cur.lines.push(bars.slice(i, i + 8)); any = true; } };
      const lines = String(text || '').replace(/\r/g, '').split('\n');
      for (const raw of lines) {
        const line = raw.trim(); if (!line || line[0] === '#') continue;
        const d = line.match(/^\{\s*([A-Za-z_]+)\s*(?:[:\s]\s*(.*?))?\s*\}$/);
        if (d) {
          const name = d[1].toLowerCase(); let val = (d[2] || '').trim();
          const lab = val.match(/label\s*=\s*"([^"]*)"/); const plain = lab ? lab[1] : val.replace(/^label\s*=\s*/, '');
          if (name === 'title' || name === 't') song.title = val;
          else if (name === 'artist' || name === 'a' || name === 'subtitle' || name === 'st') { if (name === 'artist' || name === 'a' || !song.artist || song.artist === 'ARTIST NAME') song.artist = val; }
          else if (name === 'key') song.key = val; else if (name === 'tempo') song.tempo = val.replace(/[^\d.]/g, '');
          else if (name === 'time') { song.timeSignature = val; tsig = val; }
          else if (name === 'start_of_grid' || name === 'sog') { newSec(plain || 'Section'); mode = 'grid'; }
          else if (/^(start_of_|so[vcb]$)/.test(name)) { const base = name === 'sov' ? 'Verse' : name === 'soc' ? 'Chorus' : name === 'sob' ? 'Bridge' : name.replace('start_of_', '').replace(/^./, c => c.toUpperCase()); newSec(plain || base); mode = 'text'; }
          else if (/^(end_of_|eo[gvcb]$)/.test(name)) { mode = null; }
          else if (name === 'comment' || name === 'c' || name === 'ci' || name === 'cb') { pending = val.slice(0, 60); if (mode === null) cur = null; }
          continue;
        }
        if (mode === 'grid' || (!/\[[^\]]+\]/.test(line) && /\|/.test(line))) {
          const parts = line.split(/(\|\||\|:|:\||\|)/); const bars = []; let left = null;
          for (let i = 0; i < parts.length; i++) {
            const p = parts[i]; if (/^(\|\||\|:|:\||\|)$/.test(p)) { if (bars.length && !bars[bars.length - 1].closed) { bars[bars.length - 1].rightBar = p === '|' ? '' : p; bars[bars.length - 1].closed = true; } left = p; continue; }
            const toks = p.trim().split(/\s+/).filter(Boolean); if (!toks.length) continue;
            bars.push({ leftBar: left || '|', rightBar: '', slots: toks.slice(0, 16).map(t => (t === '.' ? '' : t)), closed: false }); left = null;
          }
          if (bars.length) push(bars.map(b => mkBar(b.slots, b.leftBar, b.rightBar)));
          continue;
        }
        const ch = [...line.matchAll(/\[([^\]]+)\]/g)].map(m => m[1].trim()).filter(c => c && !/^\*/.test(c));
        if (ch.length) { if (!cur) newSec(); push(ch.map(c => mkBar([c], '|', ''))); }
      }
      if (!any) return null;
      song.sections.forEach(s => { s.lines = s.lines.filter(l => l.length); });
      song.sections = song.sections.filter(s => s.lines.length);
      if (!song.sections.length) return null;
      if (!song.title || song.title === 'UNTITLED SONG') song.title = 'IMPORTED SONG';
      const f = song.sections[0].lines[0][0]; if (f && !f.timeSignature) f.timeSignature = tsig || song.timeSignature || '4/4';
      return song;
    }
    function ccsParseBundle(txt) { try { const o = JSON.parse(txt); if (o && o.ccs && Array.isArray(o.songs) && o.songs.length) return o; } catch (e) {} return null; }
    function ccsCountSong(song) { let bars = 0, chords = 0; (song.sections || []).forEach(s => s.lines.forEach(l => l.forEach(b => { bars++; (b.slots || []).forEach(x => { if (x) chords++; }); }))); return { bars, chords }; }
  // chords-over-lyrics fallback (Classic's "Import text"): lines with chords become bars of 4 chords
  function parsePlainChords(text, fresh) {
    const blocks = String(text || '').split(/\n\s*\n+/); const secs = []; const CH = /(?:^|\s)([A-G][#b♯♭]?(?:m|maj|min|aug|dim|sus|add|m7|7|maj7|9|11|13)?(?:\/[A-G][#b♯♭]?)?)(?=\s|$)/g;
    blocks.forEach((block, bi) => {
      const lines = block.split('\n').map(l => l.trim()).filter(Boolean); if (!lines.length) return; let name = 'Section ' + (bi + 1), rows = lines; const first = lines[0];
      if (/^\[(.*)\]$/.test(first) || /^(?:\[?(intro|verse|chorus|bridge|outro|pre-chorus|hook|solo|interlude|instrumental|tag|vamp)[\s\d:]*\]?)/i.test(first) || (first.split(/\s+/).length <= 3 && !first.match(CH))) { name = first.replace(/^\[|\]$/g, '').replace(/:$/, '').trim(); rows = lines.slice(1); }
      const parsed = [];
      rows.forEach(line => { const m = line.match(CH); if (m && m.length) { const cs = m.map(c => c.trim()); const bars = []; for (let i = 0; i < cs.length; i += 4) { const chunk = cs.slice(i, i + 4); bars.push({ leftBar: '|', rightBar: '', slots: chunk }); } bars[bars.length - 1].rightBar = '|'; parsed.push(bars); } });
      if (parsed.length) secs.push({ id: Date.now() + bi, name: name.slice(0, 60), lines: parsed });
    });
    if (!secs.length) return null; const song = fresh(); song.sections = secs; if (!song.title || song.title === 'UNTITLED SONG') song.title = 'IMPORTED SONG'; return song;
  }
  // Classic reads a lone "[Verse]" line as a chord called Verse, so its own text export does not read back cleanly.
  // Here a lone [Name] that is not a chord becomes a section name first.
  const CHORDISH = /^[A-G][#b♯♭]?(?:m|maj|min|dim|aug|sus|add|M|\+|°|ø|\d|\(|\)|b|#|\/|-|[A-G])*$/;
  // the header written by "Copy as text" (title, artist, Key / Tempo / Time) is read back too
  function headerToDirectives(text) {
    const L = String(text || '').replace(/\r/g, '').split('\n'); let i = 0; while (i < L.length && !L[i].trim()) i++; const head = []; let j = i;
    while (j < L.length && L[j].trim() && !/^[\[|{]/.test(L[j].trim()) && head.length < 4) { head.push(L[j].trim()); j++; }
    const meta = head.find(h => /^Key:/i.test(h)); if (!meta) return text; const d = [];
    const idx = head.indexOf(meta); if (idx >= 1) d.push('{title: ' + head[0] + '}'); if (idx >= 2) d.push('{artist: ' + head[1] + '}');
    const k = meta.match(/Key:\s*(\S+)/i), t = meta.match(/Tempo:\s*(\d+)/i), ts = meta.match(/Time:\s*(\d+\/\d+)/i); if (k) d.push('{key: ' + k[1] + '}'); if (t) d.push('{tempo: ' + t[1] + '}'); if (ts) d.push('{time: ' + ts[1] + '}');
    return d.join('\n') + '\n' + L.slice(j).join('\n');
  }
  const parseChordProSafe = (text, fresh) => parseChordPro(headerToDirectives(text).replace(/\r/g, '').split('\n').map(l => { const m = l.trim().match(/^\[([^\]]+)\]$/); return (m && !CHORDISH.test(m[1].trim())) ? '{comment: ' + m[1].trim() + '}' : l; }).join('\n'), fresh);
  function ccsNorm(s) { return String(s || '').toLowerCase().replace(/['\u2019\u2018`]/g, '').replace(/^\s*\d+\s*[.)\-:]\s*/, '').replace(/&/g, 'and').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function ccsMatchTitle(line, songs) {
    const q = ccsNorm(line); if (!q) return null; let best = null, bs = 0; const qt = new Set(q.split(' '));
    songs.forEach(s => { const t = ccsNorm(s.title); if (!t) return; let sc = 0;
      if (t === q) sc = 1; else if (t.startsWith(q) || q.startsWith(t)) sc = 0.85; else if (t.includes(q) || q.includes(t)) sc = 0.75;
      else { const tt = new Set(t.split(' ')); let inter = 0; qt.forEach(x => { if (tt.has(x)) inter++; }); sc = inter / (qt.size + tt.size - inter); }
      if (sc > bs) { bs = sc; best = s; } });
    return bs >= 0.6 ? best : null;
  }
  window.CCSIO = { ccsMatchTitle, ccsSlotText, songToText, songToChordPro, parseChordPro: parseChordProSafe, rawParseChordPro: parseChordPro, parsePlainChords, ccsParseBundle, ccsCountSong };
})();

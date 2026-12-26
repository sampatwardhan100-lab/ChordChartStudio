    const { useState, useEffect, useRef, useCallback, useMemo } = React;
    const { createRoot } = ReactDOM;
    
    const FAIcon = (iconClass) => ({ size = 14, className = '', title }) => (
      <i className={`${iconClass} ${className}`} style={{ fontSize: size, width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }} title={title}></i>
    );

    const Icons = {
      Settings: FAIcon('fas fa-cog'), Plus: FAIcon('fas fa-plus'), Minus: FAIcon('fas fa-minus'),
      Download: FAIcon('fas fa-download'), Upload: FAIcon('fas fa-upload'), Image: FAIcon('fas fa-image'),
      FileText: FAIcon('fas fa-file-pdf'), Split: FAIcon('fas fa-columns'), ArrowUpFromLine: FAIcon('fas fa-arrow-up'),
      Menu: FAIcon('fas fa-bars'), Trash: FAIcon('fas fa-trash-alt'), Undo: FAIcon('fas fa-undo'), Redo: FAIcon('fas fa-redo'),
      FilePlus: FAIcon('fas fa-file-medical'), ArrowUp: FAIcon('fas fa-arrow-up'), ArrowDown: FAIcon('fas fa-arrow-down'),
      ArrowLeft: FAIcon('fas fa-arrow-left'), ArrowRight: FAIcon('fas fa-arrow-right'),
      Scissors: FAIcon('fas fa-cut'), X: FAIcon('fas fa-times'), Maximize: FAIcon('fas fa-expand'),
      Layout: FAIcon('fas fa-chalkboard'), SearchPlus: FAIcon('fas fa-search-plus'), SearchMinus: FAIcon('fas fa-search-minus'),
      Share: FAIcon('fas fa-share-alt'), Pencil: FAIcon('fas fa-pencil-alt'), PenNib: FAIcon('fas fa-pen-nib'),
      Music: FAIcon('fas fa-music'), Cloud: FAIcon('fas fa-cloud'), CloudUpload: FAIcon('fas fa-cloud-upload-alt'),
      Save: FAIcon('fas fa-save'), Copy: FAIcon('fas fa-copy'), Play: FAIcon('fas fa-play'), Keyboard: FAIcon('fas fa-keyboard'),
      Link: FAIcon('fas fa-link'), List: FAIcon('fas fa-list-ul'),
      Microphone: FAIcon('fas fa-microphone'), Info: FAIcon('fas fa-info-circle'), FolderOpen: FAIcon('fas fa-folder-open'),
      Sun: FAIcon('fas fa-sun'), Moon: FAIcon('fas fa-moon'),
      Paste: FAIcon('fas fa-paste'), Cut: FAIcon('fas fa-cut'), Clipboard: FAIcon('fas fa-clipboard'),
      Check: FAIcon('fas fa-check'), Sync: FAIcon('fas fa-sync-alt'), PowerOff: FAIcon('fas fa-power-off'),
      History: FAIcon('fas fa-history'), Users: FAIcon('fas fa-users'), File: FAIcon('fas fa-file'),
      FileAlt: FAIcon('fas fa-file-alt'), Eye: FAIcon('fas fa-eye'), EyeSlash: FAIcon('fas fa-eye-slash'),
      Compress: FAIcon('fas fa-compress'), Lock: FAIcon('fas fa-lock'), Unlock: FAIcon('fas fa-unlock'),
      BookOpen: FAIcon('fas fa-book-open')
    };

    const NoteIcons = {
      Whole: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><ellipse cx="12" cy="12" rx="6" ry="4" transform="rotate(-15 12 12)" /></svg>,
      Half: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><ellipse cx="9" cy="17" rx="5" ry="3.5" transform="rotate(-15 9 17)" /><path d="M13.5 17 V5" /></svg>,
      Quarter: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><ellipse cx="9" cy="17" rx="5" ry="3.5" transform="rotate(-15 9 17)" /><path d="M13.5 17 V5" stroke="currentColor" strokeWidth="2" /></svg>,
      Eighth: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><ellipse cx="9" cy="17" rx="5" ry="3.5" transform="rotate(-15 9 17)" /><path d="M13.5 17 V5" stroke="currentColor" strokeWidth="2" /><path d="M13.5 5 Q 18 8 16 15 C 15 12 14.5 10 13.5 9 Z" /></svg>,
      Sixteenth: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><ellipse cx="9" cy="17" rx="5" ry="3.5" transform="rotate(-15 9 17)" /><path d="M13.5 17 V5" stroke="currentColor" strokeWidth="2" /><path d="M13.5 5 Q 17 8 16 13 C 15 11 14.5 10 13.5 9 Z" /><path d="M13.5 9 Q 17 12 16 17 C 15 15 14.5 14 13.5 13 Z" /></svg>
    };

    const sharpKeys = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const flatKeys = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
    const nnsMap = { 0:'1', 1:'b2', 2:'2', 3:'b3', 4:'3', 5:'4', 6:'#4', 7:'5', 8:'b6', 9:'6', 10:'b7', 11:'7' };

    const getNoteIndex = (note) => {
        if (!note) return -1;
        let normalized = note.replace(/♯/g, '#').replace(/♭/g, 'b');
        let i = sharpKeys.indexOf(normalized.toUpperCase());
        if (i === -1) i = flatKeys.findIndex(n => n.toLowerCase() === normalized.toLowerCase());
        return i;
    };

    const transposeChordString = (chordRaw, steps, flatPref) => {
      if (!chordRaw) return '';
      let cleanText = chordRaw;
      const mods = ['_H', '_S', '_T', '_P', '.'];
      let foundMods = '';
      mods.forEach(mod => { if (cleanText.includes(mod)) { foundMods += mod; cleanText = cleanText.replace(mod, ''); } });
      
      const parts = cleanText.split('/');
      const transposedParts = parts.map(part => {
          const match = part.match(/^([a-gA-G][#b♯♭]?)(.*)$/);
          if (!match) return part; 
          let note = match[1]; const rest = match[2];
          note = note.replace(/♯/g, '#').replace(/♭/g, 'b');
          note = note.charAt(0).toUpperCase() + note.slice(1);
          let idx = getNoteIndex(note);
          if (idx === -1) return part; 
          let useFlats = typeof flatPref === 'boolean' ? flatPref : (flatKeys.includes(note) && !sharpKeys.includes(note));
          let newIdx = (idx + steps) % 12; if (newIdx < 0) newIdx += 12;
          return (useFlats ? flatKeys[newIdx] : sharpKeys[newIdx]) + rest;
      });
      return transposedParts.join('/') + foundMods;
    };

    const detectChord = (midiNotes) => {
        if (midiNotes.length === 0) return null;
        const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
        const sortedNotes = [...midiNotes].sort((a, b) => a - b);
        const lowestNote = sortedNotes[0];
        const bassName = NOTE_NAMES[lowestNote % 12];
        const pitchClasses = Array.from(new Set(sortedNotes.map(n => n % 12))).sort((a, b) => a - b);
        
        const chordMap = {
            '0,4,7': '', '0,3,7': 'm', '0,4,7,11': 'ma7', '0,3,7,10': 'm7', '0,4,7,10': '7', '0,3,6': 'dim', '0,4,8': 'aug',
            '0,5,7': 'sus4', '0,2,7': 'sus2', '0,3,6,9': 'dim7', '0,3,6,10': 'm7b5', '0,4,7,9': '6', '0,3,7,9': 'm6',
            '0,2,4,7,10': '9', '0,2,3,7,10': 'm9', '0,2,4,7,11': 'ma9',
            '0,4,10': '7', '0,3,10': 'm7', '0,4,11': 'ma7', '0,2,4,7': 'add9', '0,5,7,10': '7sus4',
            '0,4': '', '0,3': 'm'
        };

        for (let i = 0; i < pitchClasses.length; i++) {
            const root = pitchClasses[i]; const rootName = NOTE_NAMES[root];
            const intervals = pitchClasses.map(pc => (pc - root + 12) % 12).sort((a,b) => a-b);
            const intervalStr = intervals.join(',');
            if (chordMap[intervalStr] !== undefined) {
                const suffix = chordMap[intervalStr];
                if (root === (lowestNote % 12)) return rootName + suffix;
                else return rootName + suffix + '/' + bassName; 
            }
        }
        if (pitchClasses.length === 1) return bassName;
        if (pitchClasses.length === 2) {
            const interval = (pitchClasses[1] - pitchClasses[0] + 12) % 12;
            if (interval === 7) return NOTE_NAMES[pitchClasses[0]] + '5';
            if (interval === 5) return NOTE_NAMES[pitchClasses[1]] + '5';
            if (interval === 4) return NOTE_NAMES[pitchClasses[0]];
            if (interval === 3) return NOTE_NAMES[pitchClasses[0]] + 'm';
        }
        return null;
    };

    const parseSpokenChord = (transcript) => {
        let t = transcript.toLowerCase().trim();
        if (t === 'next' || t === 'skip' || t === 'advance' || t === 'pass' || t === 'space') return 'NEXT';
        
        t = t.replace(/\b(one|1)\b/g, '1').replace(/\b(two|too|to|2)\b/g, '2').replace(/\b(three|tree|3)\b/g, '3')
             .replace(/\b(four|for|4)\b/g, '4').replace(/\b(five|5)\b/g, '5').replace(/\b(six|6)\b/g, '6')
             .replace(/\b(seven|7)\b/g, '7').replace(/\b(eight|8)\b/g, '8').replace(/\b(nine|9)\b/g, '9');
        t = t.replace(/\bsharp\b/g, '#').replace(/\bflat\b/g, 'b');
        t = t.replace(/\bsee\b/g, 'c').replace(/\bsea\b/g, 'c').replace(/\bsi\b/g, 'c').replace(/\bee\b/g, 'e')
             .replace(/\bhe\b/g, 'e').replace(/\bbee\b/g, 'b').replace(/\bbe\b/g, 'b').replace(/\bgee\b/g, 'g')
             .replace(/\baye\b/g, 'a').replace(/\bhey\b/g, 'a').replace(/\bthe\b/g, 'd'); 
        t = t.replace(/\bminor\b/g, 'm').replace(/\bmajor\b/g, 'ma').replace(/\bdiminished\b/g, 'dim')
             .replace(/\baugmented\b/g, 'aug').replace(/\bsus\b/g, 'sus').replace(/\bsuspended\b/g, 'sus').replace(/\badd\b/g, 'add');
        t = t.replace(/\bover\b/g, '/').replace(/\bslash\b/g, '/').replace(/\s+/g, '');

        const match = t.match(/^([a-g][#b]?)(.*)/);
        if (!match) return null;
        let root = match[1].charAt(0).toUpperCase() + match[1].slice(1);
        let rest = match[2];
        if (rest.includes('/')) {
            const parts = rest.split('/');
            if (parts[1] && parts[1].length > 0) rest = parts[0] + '/' + (parts[1].charAt(0).toUpperCase() + parts[1].slice(1));
        }
        return root + rest;
    };

    const getFreshSong = () => ({
      title: 'UNTITLED SONG', titleSize: 52, artist: 'ARTIST NAME', artistSize: 18, sectionTitleSize: 30,
      tempo: '120', timeSignature: '4/4', key: 'C', linesPerPage: 8, barsPerLine: 4, strokes: [],
      sections: [{ id: Date.now(), name: 'Intro', lines: [[
        { leftBar: '|', rightBar: '', slots: [''], timeSignature: '4/4' },
        { leftBar: '|', rightBar: '', slots: [''] },
        { leftBar: '|', rightBar: '', slots: [''] },
        { leftBar: '|', rightBar: '|', slots: [''] }
      ]] }]
    });

    // next 5: templates for New chart
    const CCS_TEMPLATES = [
      ['blank', 'Blank', 'One empty line', 'file'],
      ['pop', 'Song form', 'Intro, Verse, Pre-chorus, Chorus, Bridge, Outro', 'music'],
      ['blues', '12-bar blues', 'I7 · IV7 · V7 in the song key', 'guitar'],
      ['aaba', '32-bar AABA', 'Standard jazz form, 8 bars each', 'book-open'],
      ['ii-v', 'ii–V–I practice', 'Four keys of ii–V–I', 'rotate'],
    ];
    function ccsTemplateSong(kind) {
      const base = { ...getFreshSong(), id: Date.now(), title: 'Untitled song', artist: '' };
      let sid = Date.now();
      const bars = (n, chords) => { const out = []; for (let i = 0; i < n; i++) out.push({ leftBar: '|', rightBar: i === n - 1 ? '|' : '', slots: [chords && chords[i] ? chords[i] : ''] }); return out; };
      const lines = (n, chords) => { const L = []; for (let i = 0; i < n; i += 4) L.push(bars(Math.min(4, n - i), chords ? chords.slice(i, i + 4) : null)); return L; };
      const sec = (name, n, chords) => ({ id: ++sid, name, lines: lines(n, chords) });
      if (kind === 'pop') base.sections = [sec('Intro', 4), sec('Verse', 8), sec('Pre-chorus', 4), sec('Chorus', 8), sec('Bridge', 4), sec('Outro', 4)];
      else if (kind === 'blues') { base.title = '12-bar blues'; base.sections = [sec('Blues', 12, ['C7', 'C7', 'C7', 'C7', 'F7', 'F7', 'C7', 'C7', 'G7', 'F7', 'C7', 'G7'])]; base.sections[0].lines[2][3].rightBar = ':|'; base.sections[0].lines[0][0].leftBar = '|:'; }
      else if (kind === 'aaba') base.sections = [sec('A', 8), sec('A', 8), sec('B', 8), sec('A', 8)];
      else if (kind === 'ii-v') { base.title = 'ii–V–I in four keys'; base.sections = [sec('C', 4, ['Dm7', 'G7', 'Cmaj7', 'Cmaj7']), sec('F', 4, ['Gm7', 'C7', 'Fmaj7', 'Fmaj7']), sec('Bb', 4, ['Cm7', 'F7', 'Bbmaj7', 'Bbmaj7']), sec('Eb', 4, ['Fm7', 'Bb7', 'Ebmaj7', 'Ebmaj7'])]; }
      else base.sections = [sec('Intro', 4)];
      if (base.sections[0] && base.sections[0].lines[0] && base.sections[0].lines[0][0]) base.sections[0].lines[0][0].timeSignature = base.timeSignature;
      return base;
    }

    const getDemoSong = () => ({
      title: 'STAND BY ME (DEMO)', titleSize: 52, artist: 'BEN E. KING', artistSize: 18, sectionTitleSize: 30,
      tempo: '118', timeSignature: '4/4', key: 'A', linesPerPage: 8, barsPerLine: 4, strokes: [],
      sections: [{ id: Date.now(), name: 'Verse', lines: [
        [
          { leftBar: '|:', rightBar: '', slots: ['A'], timeSignature: '4/4' },
          { leftBar: '|', rightBar: '', slots: ['A'] },
          { leftBar: '|', rightBar: '', slots: ['F#m'] },
          { leftBar: '|', rightBar: '', slots: ['F#m'] }
        ],
        [
          { leftBar: '|', rightBar: '', slots: ['D'] },
          { leftBar: '|', rightBar: '', slots: ['E'] },
          { leftBar: '|', rightBar: '', slots: ['A'] },
          { leftBar: '|', rightBar: ':|', slots: ['A'], topText: 'x2' }
        ]
      ] }]
    });

    const PAGE_HEIGHT = 1131;

    // Saves a Blob: native share sheet inside the Android app, normal download in a browser.
    const ccsSaveFile = async (filename, blob) => {
      if (window.CCSNative) { await window.CCSNative.saveFile(filename, blob); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    };

    // ============================================================================
    // CCS v8 core: data safety + three-way merge (spreadsheet-style live editing)
    // ============================================================================
    const CCS_APP_VERSION = "12.2.1";
    const ccsRid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    const ccsEq = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
    const ccsClamp = (n, lo, hi, d) => (Number.isFinite(Number(n)) ? Math.min(hi, Math.max(lo, Number(n))) : d);

    // Every bar gets a stable id (bid) so notes, comments, cursors and merges can find it after edits.
    function ensureIds(song) {
      const seenBars = new Set(), seenSecs = new Set();
      let changed = false;
      const sections = song.sections.map((sec, si) => {
        let sid = sec.id, secCh = false;
        if (sid == null || seenSecs.has(sid)) { sid = Date.now() * 1000 + si * 7 + Math.floor(Math.random() * 7); secCh = true; }
        seenSecs.add(sid);
        const lines = sec.lines.map(line => {
          let lch = false;
          const nl = line.map(bar => {
            if (bar && bar.bid && !seenBars.has(bar.bid)) { seenBars.add(bar.bid); return bar; }
            lch = true; const b = ccsRid(); seenBars.add(b); return { ...bar, bid: b };
          });
          if (lch) secCh = true;
          return lch ? nl : line;
        });
        if (secCh) changed = true;
        return secCh ? { ...sec, id: sid, lines } : sec;
      });
      return changed ? { ...song, sections } : song;
    }

    // Repairs anything odd (old files, hand-edited JSON, corrupt cloud data). Returns null if it is not a song at all.
    function sanitizeSong(raw, fresh) {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
      const base = fresh ? fresh() : { title: 'UNTITLED SONG', sections: [] };
      if (!Array.isArray(raw.sections) && !raw.title) return null;
      const s = { ...base, ...raw };
      s.title = String(raw.title ?? base.title).slice(0, 200);
      s.artist = String(raw.artist ?? base.artist ?? '').slice(0, 200);
      s.titleSize = ccsClamp(raw.titleSize, 10, 120, base.titleSize);
      s.artistSize = ccsClamp(raw.artistSize, 8, 80, base.artistSize);
      s.sectionTitleSize = ccsClamp(raw.sectionTitleSize, 8, 80, base.sectionTitleSize);
      s.linesPerPage = [8, 12, 16].includes(Number(raw.linesPerPage)) ? Number(raw.linesPerPage) : (base.linesPerPage || 8);
      s.barsPerLine = ccsClamp(raw.barsPerLine, 1, 8, base.barsPerLine || 4);
      s.tempo = String(raw.tempo ?? base.tempo ?? ''); s.key = String(raw.key ?? base.key ?? ''); s.timeSignature = String(raw.timeSignature ?? base.timeSignature ?? '4/4');
      s.strokes = Array.isArray(raw.strokes) ? raw.strokes : [];
      { const au = (Array.isArray(raw.audio) ? raw.audio : []).filter(a => a && typeof a === 'object' && typeof a.id === 'string' && (a.kind === 'file' || (a.kind === 'link' && /^https?:\/\//i.test(String(a.url || ''))))).slice(0, 8).map(a => ({ id: a.id.slice(0, 40), kind: a.kind, name: String(a.name || 'Audio').slice(0, 120), ...(a.kind === 'link' ? { url: String(a.url).slice(0, 600) } : { size: +a.size || 0, type: String(a.type || '').slice(0, 60) }), ...(a.bpm >= 20 && a.bpm <= 400 ? { bpm: +a.bpm } : {}), ...(a.start > 0 && a.start < 36000 ? { start: +a.start } : {}), ...(a.end > 0 && a.end < 36000 ? { end: +a.end } : {}), ...(Number.isInteger(a.pitch) && a.pitch >= -12 && a.pitch <= 12 && a.pitch !== 0 ? { pitch: a.pitch } : {}), ...(a.follow === true ? { follow: true } : {}), ...(Array.isArray(a.marks) && a.marks.length ? { marks: a.marks.slice(0, 2000).map(Number).filter(n => isFinite(n) && n >= 0) } : {}) })); if (au.length) s.audio = au; else delete s.audio; }
      const emptyBar = () => ({ leftBar: '|', rightBar: '', slots: [''] });
      let secs = (Array.isArray(raw.sections) ? raw.sections : []).filter(x => x && typeof x === 'object').map((sec, i) => {
        let lines = (Array.isArray(sec.lines) ? sec.lines : []).map(line => (Array.isArray(line) ? line : [])
          .filter(b => b && typeof b === 'object')
          .map(b => ({ ...b, leftBar: typeof b.leftBar === 'string' ? b.leftBar : '|', rightBar: typeof b.rightBar === 'string' ? b.rightBar : '',
            slots: Array.isArray(b.slots) && b.slots.length ? b.slots.slice(0, 16).map(x => String(x ?? '')) : [''] })))
          .filter(l => l.length > 0);
        if (!lines.length) lines = [[emptyBar(), emptyBar(), emptyBar(), emptyBar()]];
        return { ...sec, id: sec.id ?? Date.now() + i, name: String(sec.name ?? 'Section').slice(0, 100), lines };
      });
      if (!secs.length) secs = base.sections && base.sections.length ? base.sections : [{ id: Date.now(), name: 'Intro', lines: [[emptyBar(), emptyBar(), emptyBar(), emptyBar()]] }];
      s.sections = secs;
      delete s.cloudId; delete s.updatedAt;
      return ensureIds(s);
    }

    // ---- three-way merge -------------------------------------------------------
    function mergeScalars(B, L, R, skip) {
      const out = {}; const keys = new Set([...Object.keys(B || {}), ...Object.keys(L || {}), ...Object.keys(R || {})]);
      keys.forEach(k => {
        if (skip && skip[k]) return;
        const b = B ? B[k] : undefined, l = L ? L[k] : undefined, r = R ? R[k] : undefined;
        const v = ccsEq(l, b) ? r : ccsEq(r, b) ? l : l;   // I changed it? keep mine. Only they changed it? take theirs.
        if (v !== undefined) out[k] = v;
      });
      return out;
    }
    const ccsSig = lines => lines.map(l => l.map(b => b.bid).join(',')).join('|');
    const ccsBarMap = lines => { const m = {}; lines.forEach(l => l.forEach(b => { m[b.bid] = b; })); return m; };

    function mergeLines(B, L, R) {
      const sB = ccsSig(B), sL = ccsSig(L), sR = ccsSig(R);
      const mB = ccsBarMap(B), mL = ccsBarMap(L), mR = ccsBarMap(R);
      const localMoved = sL !== sB, remoteMoved = sR !== sB;
      const skeleton = !localMoved ? R : (!remoteMoved ? L : R);
      const conflict = localMoved && remoteMoved;
      const used = new Set();
      const lines = skeleton.map(line => line.map(bar => {
        const id = bar.bid, inL = mL[id], inR = mR[id], inB = mB[id];
        if (inL && inR) { used.add(id); return mergeScalars(inB || inR, inL, inR); }
        if (skeleton === R && !inL) {                       // not in my version
          if (inB && ccsEq(inR, inB)) return null;           // I deleted it and nobody touched it -> gone
          used.add(id); return inR;                          // new from them, or they edited what I deleted -> keep
        }
        used.add(id); return inL || inR;
      }).filter(Boolean)).filter(l => l.length);
      if (skeleton === L) {                                  // I deleted a bar they edited meanwhile -> their edit survives
        R.forEach(line => line.forEach((bar, i) => {
          if (used.has(bar.bid) || mL[bar.bid] || !mB[bar.bid] || ccsEq(bar, mB[bar.bid])) return;
          const prev = i > 0 ? line[i - 1].bid : null; let placed = false;
          if (prev) lines.forEach(l => { const at = l.findIndex(b => b.bid === prev); if (at >= 0 && !placed) { l.splice(at + 1, 0, bar); placed = true; } });
          if (!placed) (lines[0] || (lines.push([]), lines[0])).unshift(bar);
          used.add(bar.bid);
        }));
      }
      if (conflict) {                                        // bars I added while they restructured: re-insert after my predecessor
        L.forEach(line => line.forEach((bar, i) => {
          if (used.has(bar.bid) || mB[bar.bid] || mR[bar.bid]) return;
          const prev = i > 0 ? line[i - 1].bid : null;
          let placed = false;
          if (prev) lines.forEach(l => { const at = l.findIndex(b => b.bid === prev); if (at >= 0 && !placed) { l.splice(at + 1, 0, bar); placed = true; } });
          if (!placed) (lines[lines.length - 1] || (lines.push([]), lines[0])).push(bar);
          used.add(bar.bid);
        }));
      }
      return lines.length ? lines : R;
    }
    function mergeSection(B, L, R) {
      const out = mergeScalars(B, L, R, { lines: 1 });
      out.lines = mergeLines(B.lines, L.lines, R.lines);
      return out;
    }
    function mergeSong(B, L, R) {
      if (!B) B = R;
      const out = mergeScalars(B, L, R, { sections: 1 });
      const mB = {}, mL = {}, mR = {};
      B.sections.forEach(s => { mB[s.id] = s; }); L.sections.forEach(s => { mL[s.id] = s; }); R.sections.forEach(s => { mR[s.id] = s; });
      const idsB = B.sections.map(s => s.id), idsL = L.sections.map(s => s.id), idsR = R.sections.map(s => s.id);
      const same = (a, b) => a.join() === b.join();
      let ids;
      if (same(idsL, idsB)) ids = idsR.slice();
      else if (same(idsR, idsB)) ids = idsL.slice();
      else {
        ids = idsR.filter(id => !(mB[id] && !mL[id] && ccsEq(mR[id], mB[id])));   // I deleted it and they did not touch it
        idsL.forEach((id, i) => {                                                   // my new sections go after my predecessor
          if (ids.includes(id) || mB[id] || mR[id]) return;
          const at = i > 0 ? ids.indexOf(idsL[i - 1]) : -1;
          ids.splice(at + 1, 0, id);
        });
      }
      out.sections = ids.map(id => {
        const l = mL[id], r = mR[id];
        if (l && r) return mergeSection(mB[id] || r, l, r);
        return l || r;
      });
      return out;
    }
    // what actually gets stored in the cloud (no local-only fields)
    const ccsStrip = s => { const c = { ...s }; delete c.cloudId; delete c.updatedAt; return c; };

    // ---- device library + automatic backups (so a draft is never lost) ----
    const CCS_LL_KEY = 'ccs_local_library';
    function ccsReadLocalLib() {
      try {
        let l = JSON.parse(localStorage.getItem(CCS_LL_KEY) || 'null');
        if (!Array.isArray(l)) {
          l = [];
          const old = JSON.parse(localStorage.getItem('ccs_cloud_library') || '[]');
          if (Array.isArray(old)) old.forEach(o => { const s = sanitizeSong(o, getFreshSong); if (s) l.push({ localId: String(o.id || s.id || ccsRid()), title: s.title, artist: s.artist, key: s.key, song: s, savedAt: o.updatedAt || Date.now() }); });
        }
        return l.filter(x => x && x.song && x.localId);
      } catch (e) { return []; }
    }
    function ccsWriteLocalLib(list) { try { localStorage.setItem(CCS_LL_KEY, JSON.stringify(list)); return true; } catch (e) { return false; } }
    function ccsReadBackups() { try { const l = JSON.parse(localStorage.getItem('ccs_backups') || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
    function ccsPushBackup(song) {
      const entry = { t: Date.now(), title: song.title, json: JSON.stringify(song) };
      let list = [entry, ...ccsReadBackups()].slice(0, 5);
      for (let i = 0; i < 4; i++) { try { localStorage.setItem('ccs_backups', JSON.stringify(list)); return true; } catch (e) { list = list.slice(0, Math.max(1, list.length - 1)); } }
      return false;
    }
    const ccsIsPristine = s => { const f = getFreshSong(); return s.title === f.title && s.artist === f.artist && s.sections.every(sec => sec.lines.every(l => l.every(b => b.slots.every(x => !x)))) && !(s.strokes && s.strokes.length); };
    const ccsLoadDraft = () => {
      try {
        const saved = localStorage.getItem('chordChartV8') || localStorage.getItem('chordChartV7_2') || sessionStorage.getItem('chordChartV7_2');
        if (saved) { const s = sanitizeSong(JSON.parse(saved), getFreshSong); if (s) return s; }
      } catch (e) {}
      return null;
    };

    // ============================================================================
    // CCS v8 cloud layer: accounts, library, live sync, comments, private notes
    // ============================================================================
    const CCSCtx = React.createContext(null);
    const fbx = () => window.ccsFb || null;
    const SONGS = 'ccs_songs';
    const cleanEmail = e => String(e || '').trim().toLowerCase();
    const isEmail = e => /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(String(e || '').trim());
    const CCS_COLORS = ['#2563eb', '#db2777', '#059669', '#d97706', '#7c3aed', '#0891b2', '#dc2626', '#4d7c0f'];
    const colorFor = uid => { let h = 0; for (const c of String(uid)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return CCS_COLORS[h % CCS_COLORS.length]; };
    const initials = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
    const friendlyError = (e) => {
      const c = (e && (e.code || e.message)) ? String(e.code || e.message) : String(e);
      if (/ccs\/timeout/.test(c)) return 'Sign-in is taking too long. Check your connection, then tap \u201CRefresh the app\u201D below and try again.';
      if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return 'Wrong email or password.';
      if (/email-already-in-use/.test(c)) return 'An account with this email already exists. Try signing in instead.';
      if (/weak-password/.test(c)) return 'Password is too weak. Use at least 6 characters.';
      if (/invalid-email/.test(c)) return 'That email address does not look right.';
      if (/too-many-requests/.test(c)) return 'Too many attempts. Wait a minute and try again, or reset your password.';
      if (/requires-recent-login/.test(c)) return 'For security, please sign out, sign in again, then retry.';
      if (/requests-from-referer|referer|api-key-not-valid|API key|app-not-authorized|invalid-api-key/i.test(c + ' ' + (e && e.message || ''))) return 'This app is not allowed to reach the sign-in service yet (the Firebase API key blocks this app\u2019s address). Ask the developer to allow it, or use the website. Details: ' + c;
      if (/network-request-failed|unavailable|offline/.test(c)) return 'No connection. Check your internet and try again.';
      if (/popup-closed|cancelled-popup|popup-blocked/.test(c)) return 'Google sign-in was cancelled or blocked by the browser.';
      if (/operation-not-allowed|configuration-not-found/.test(c)) return 'This sign-in method is not switched on in Firebase yet (Authentication > Sign-in method).';
      if (/permission-denied/.test(c)) return 'You do not have permission to do that. Ask the owner to change your access.';
      if (/not-found/.test(c)) return 'That song no longer exists.';
      return 'Something went wrong. ' + (e && e.message ? e.message : c);
    };
    const userLabel = u => (u && (u.displayName || (u.email || '').split('@')[0])) || 'Musician';

    // ---------------------------------------------------------------- auth
    function useAuth() {
      const [state, setState] = React.useState(() => ({
        status: fbx() ? 'loading' : 'guest', user: null,
        guest: (() => { try { const g = localStorage.getItem('ccs_guest'); if (g === '1') return true; return g === null && !sessionStorage.getItem('ccs_want_signin') && !new URLSearchParams(window.location.search).get('song'); } catch (e) { return false; } })()
      }));
      React.useEffect(() => {
        const f = fbx(); if (!f) return;
        const timer = setTimeout(() => setState(s => s.status === 'loading' ? { ...s, status: 'out' } : s), 6000);
        const unsub = f.onAuthStateChanged(f.auth, u => { clearTimeout(timer); setState(s => ({ ...s, status: u ? 'in' : 'out', user: u || null })); });
        return () => { clearTimeout(timer); unsub && unsub(); };
      }, []);
      const api = React.useMemo(() => ({
        async signIn(email, pw, remember) { const f = fbx(); await ccsSetRemember(f, remember); await f.signInWithEmailAndPassword(f.auth, cleanEmail(email), pw); ccsStoreCred(email, pw, remember); },
        async signUp(name, email, pw, remember) {
          const f = fbx(); await ccsSetRemember(f, remember); const cred = await f.createUserWithEmailAndPassword(f.auth, cleanEmail(email), pw);
          try { await f.updateProfile(cred.user, { displayName: name.trim() }); } catch (e) {}
          try { await f.sendEmailVerification(cred.user); } catch (e) {}
          ccsStoreCred(email, pw, remember, name); setState(s => ({ ...s, user: { ...cred.user, displayName: name.trim() } }));
        },
        async google(remember) { const f = fbx(); await ccsSetRemember(f, remember); await f.signInWithPopup(f.auth, new f.GoogleAuthProvider()); },
        async reset(email) { const f = fbx(); await f.sendPasswordResetEmail(f.auth, cleanEmail(email)); },
        async resendVerification() { const f = fbx(); if (f.auth.currentUser) await f.sendEmailVerification(f.auth.currentUser); },
        async signOut() { const f = fbx(); try { localStorage.removeItem('ccs_guest'); localStorage.removeItem('ccs_last_cloud'); } catch (e) {} await f.signOut(f.auth); setState(s => ({ ...s, guest: false })); },
        async rename(name) { const f = fbx(); await f.updateProfile(f.auth.currentUser, { displayName: name.trim() }); setState(s => ({ ...s, user: { ...f.auth.currentUser, displayName: name.trim() } })); },
        async deleteAccount(password) {
          const f = fbx(); const u = f.auth.currentUser; if (!u) throw new Error('Not signed in');
          const viaGoogle = (u.providerData || []).some(p => p.providerId === 'google.com');
          if (viaGoogle) await f.reauthenticateWithPopup(u, new f.GoogleAuthProvider());
          else await f.reauthenticateWithCredential(u, f.EmailAuthProvider.credential(u.email, password || ''));
          const snap = await f.getDocs(f.query(f.collection(f.db, SONGS), f.where('memberUids', 'array-contains', u.uid)));
          for (const d of snap.docs) {
            const x = d.data();
            if (x.ownerUid === u.uid) await ccsOps.remove(d.id); else await ccsOps.leave(d.id, u.uid);
          }
          try {
            const sls = await f.getDocs(f.query(f.collection(f.db, 'ccs_setlists'), f.where('memberUids', 'array-contains', u.uid)));
            for (const d of sls.docs) { try { if (d.data().ownerUid === u.uid) await slOps.remove(d.id); else await slOps.leave(d.id, u.uid); } catch (e) {} }
          } catch (e) {}
          try { const inv = await f.getDocs(f.query(f.collection(f.db, 'ccs_invites'), f.where('inviterUid', '==', u.uid))); for (const d of inv.docs) { try { await f.deleteDoc(d.ref); } catch (e) {} } } catch (e) {}
          await f.deleteUser(u);
          try { ['ccs_guest', 'ccs_last_cloud'].forEach(k => localStorage.removeItem(k)); } catch (e) {}
          setState(s => ({ ...s, guest: false, user: null, status: 'out' }));
        },
        continueAsGuest() { try { localStorage.setItem('ccs_guest', '1'); } catch (e) {} setState(s => ({ ...s, guest: true })); },
        leaveGuest() { try { localStorage.removeItem('ccs_guest'); sessionStorage.setItem('ccs_want_signin', '1'); } catch (e) {} setState(s => ({ ...s, guest: false })); }
      }), []);
      return { ...state, ...api };
    }

    // ------------------------------------------------------------ library
    function useLibrary(user) {
      const [songs, setSongs] = React.useState([]);
      const [invites, setInvites] = React.useState([]);
      const [loading, setLoading] = React.useState(false);
      const [error, setError] = React.useState(null);
      const uid = user && user.uid; const email = cleanEmail(user && user.email);
      React.useEffect(() => {
        const f = fbx(); if (!f || !uid) { setSongs([]); setInvites([]); return; }
        setLoading(true);
        const q = f.query(f.collection(f.db, SONGS), f.where('memberUids', 'array-contains', uid));
        const u1 = f.onSnapshot(q, snap => {
          const list = [];
          snap.forEach(d => { const x = d.data(); list.push({ id: d.id, title: x.title, artist: x.artist, key: x.key, ownerUid: x.ownerUid, ownerName: x.ownerName, members: x.members || {}, linkRole: x.linkRole || 'off', rev: x.rev || 0, updatedAt: x.updatedAt, updatedByName: x.updatedByName, role: (x.members && x.members[uid] && x.members[uid].role) || 'viewer' }); });
          list.sort((a, b) => (tsMs(b.updatedAt) - tsMs(a.updatedAt)));
          setSongs(list); setLoading(false); setError(null);
        }, e => { setLoading(false); setError(friendlyError(e)); });
        let u2 = () => {};
        if (email) {
          const q2 = f.query(f.collection(f.db, 'ccs_invites'), f.where('email', '==', email));
          u2 = f.onSnapshot(q2, snap => { const l = []; snap.forEach(d => l.push({ id: d.id, ...d.data() })); setInvites(l); }, () => {});
        }
        return () => { u1 && u1(); u2 && u2(); };
      }, [uid, email]);
      return { songs, invites, loading, error };
    }
    const tsMs = t => !t ? 0 : (typeof t === 'number' ? t : (t.toMillis ? t.toMillis() : (t.seconds ? t.seconds * 1000 : 0)));
    const ago = t => { const ms = tsMs(t); if (!ms) return ''; const s = Math.max(0, (Date.now() - ms) / 1000);
      if (s < 45) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; if (s < 86400) return Math.round(s / 3600) + ' h ago';
      if (s < 7 * 86400) return Math.round(s / 86400) + ' d ago'; return new Date(ms).toLocaleDateString(); };

    // ------------------------------------------------------ song operations
    const ccsOps = {
      async create(user, song) {
        const f = fbx(); const ref = f.doc(f.collection(f.db, SONGS));
        const clean = ccsStrip(ensureIds(song));
        await f.setDoc(ref, {
          title: clean.title || 'UNTITLED SONG', artist: clean.artist || '', key: clean.key || '', content: JSON.stringify(clean), rev: 1,
          ownerUid: user.uid, ownerName: userLabel(user), members: { [user.uid]: { role: 'owner', name: userLabel(user), email: cleanEmail(user.email) } },
          memberUids: [user.uid], linkRole: 'off', createdAt: f.serverTimestamp(), updatedAt: f.serverTimestamp(), updatedBy: user.uid, updatedByName: userLabel(user)
        });
        return ref.id;
      },
      async remove(id) {
        const f = fbx();
        for (const sub of ['comments', 'versions', 'presence', 'private']) {
          try { const snap = await f.getDocs(f.collection(f.db, SONGS, id, sub)); for (const d of snap.docs) { try { await f.deleteDoc(d.ref); } catch (e) {} } } catch (e) {}
        }
        await f.deleteDoc(f.doc(f.db, SONGS, id));
      },
      async leave(id, uid) { const f = fbx(); try { await f.deleteDoc(f.doc(f.db, SONGS, id, 'private', uid)); } catch (e) {} try { await f.deleteDoc(f.doc(f.db, SONGS, id, 'presence', uid)); } catch (e) {} await f.updateDoc(f.doc(f.db, SONGS, id), { ['members.' + uid]: f.deleteField(), memberUids: f.arrayRemove(uid) }); },
      async setLinkRole(id, role) { const f = fbx(); await f.updateDoc(f.doc(f.db, SONGS, id), { linkRole: role }); },
      async setMemberRole(id, uid, role) { const f = fbx(); await f.updateDoc(f.doc(f.db, SONGS, id), { ['members.' + uid + '.role']: role }); },
      async removeMember(id, uid) { return ccsOps.leave(id, uid); },
      async join(id, user, role) {
        const f = fbx();
        await f.updateDoc(f.doc(f.db, SONGS, id), { ['members.' + user.uid]: { role, name: userLabel(user), email: cleanEmail(user.email) }, memberUids: f.arrayUnion(user.uid) });
      },
      async invite(song, owner, email, role) {
        const f = fbx(); const e = cleanEmail(email);
        await f.setDoc(f.doc(f.db, 'ccs_invites', e + '__' + song.id), { email: e, songId: song.id, role, inviterUid: owner.uid, inviterName: userLabel(owner), title: song.title || '', ts: f.serverTimestamp() });
      },
      async cancelInvite(id) { const f = fbx(); await f.deleteDoc(f.doc(f.db, 'ccs_invites', id)); },
      async acceptInvite(inv, user) { await ccsOps.join(inv.songId, user, inv.role); try { await ccsOps.cancelInvite(inv.id); } catch (e) {} },
      async getInvite(email, id) { const f = fbx(); const s = await f.getDoc(f.doc(f.db, 'ccs_invites', cleanEmail(email) + '__' + id)); return s.exists() ? { id: s.id, ...s.data() } : null; },
      async getSong(id) {
        const f = fbx(); const snap = await f.getDoc(f.doc(f.db, SONGS, id));
        if (!snap.exists()) return null; return { id: snap.id, ...snap.data() };
      }
    };

    // Live-synced song. Edits merge field-by-field with other people's edits (like cells in a spreadsheet).
    function useCloudSong({ cloudId, user, song, applyRemote, onLost, onMerged }) {
      const [meta, setMeta] = React.useState(null);
      const [status, setStatus] = React.useState(cloudId ? 'loading' : 'local');
      const [online, setOnline] = React.useState(typeof navigator === 'undefined' ? true : navigator.onLine !== false);
      const R = React.useRef({ base: null, rev: 0, dirty: false, timer: null, flushing: false, lastApplied: null, lastVersionAt: 0, song });
      R.current.song = song;
      const uid = user && user.uid; const uname = userLabel(user);
      const role = !cloudId ? 'owner' : (meta && meta.members ? ((uid && meta.members[uid] && meta.members[uid].role) || 'viewer') : 'loading');
      const roleRef = React.useRef(role); roleRef.current = role;

      React.useEffect(() => {
        const on = () => { setOnline(true); if (R.current.dirty) flush(); }, off = () => setOnline(false);
        window.addEventListener('online', on); window.addEventListener('offline', off);
        return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
      }, [cloudId]);

      const flush = React.useCallback(async () => {
        const r = R.current; const f = fbx();
        if (!cloudId || !f || !uid || r.flushing || !r.dirty) return;
        const rl = roleRef.current;
        if (rl === 'loading') { r.timer = setTimeout(flush, 500); return; }
        if (!(rl === 'owner' || rl === 'editor')) { r.dirty = false; return; }
        if (typeof navigator !== 'undefined' && navigator.onLine === false) { setStatus('offline'); return; }
        r.flushing = true; clearTimeout(r.timer); setStatus('saving');
        const sent = r.song;
        try {
          const ref = f.doc(f.db, SONGS, cloudId);
          const out = await f.runTransaction(f.db, async tx => {
            const snap = await tx.get(ref);
            if (!snap.exists()) { const e = new Error('deleted'); e.code = 'not-found'; throw e; }
            const d = snap.data();
            let remote = null; try { remote = sanitizeSong(JSON.parse(d.content), null); } catch (e) {}
            const local = ensureIds(sent);
            let merged = local;
            if (remote && !(d.rev === r.rev && ccsEq(remote, r.base))) merged = mergeSong(r.base, local, remote);
            const clean = ccsStrip(merged);
            tx.update(ref, { content: JSON.stringify(clean), title: clean.title || '', artist: clean.artist || '', key: clean.key || '', rev: (d.rev || 0) + 1, updatedAt: f.serverTimestamp(), updatedBy: uid, updatedByName: uname });
            return { merged: clean, rev: (d.rev || 0) + 1 };
          });
          r.base = out.merged; r.rev = out.rev;
          if (r.song === sent) {
            r.dirty = false;
            if (!ccsEq(ccsStrip(out.merged), ccsStrip(sent))) { r.lastApplied = out.merged; applyRemote(out.merged); onMerged && onMerged(); }
            setStatus('saved');
          } else { r.dirty = true; r.timer = setTimeout(flush, 500); }
          if (Date.now() - r.lastVersionAt > 10 * 60 * 1000) {      // keep a restore point every ~10 minutes
            r.lastVersionAt = Date.now();
            try { await f.setDoc(f.doc(f.db, SONGS, cloudId, 'versions', ccsRid()), { content: JSON.stringify(out.merged), ts: Date.now(), byUid: uid, byName: uname, title: out.merged.title || '' }); } catch (e) {}
          }
        } catch (e) {
          if (e && e.code === 'not-found') { onLost && onLost('deleted'); }
          else if (e && /permission/.test(String(e.code || e.message))) { setStatus('error'); onLost && onLost('denied'); }
          else { setStatus(navigator.onLine === false ? 'offline' : 'error'); R.current.timer = setTimeout(flush, 5000); }
        } finally { R.current.flushing = false; }
      }, [cloudId, uid, role]);

      // listen to the server copy
      React.useEffect(() => {
        const f = fbx(); const r = R.current;
        r.base = null; r.rev = 0; r.dirty = false; r.lastApplied = null; r.flushing = false; clearTimeout(r.timer);
        setMeta(null);
        if (!cloudId || !f) { setStatus('local'); return; }
        setStatus('loading');
        const unsub = f.onSnapshot(f.doc(f.db, SONGS, cloudId), snap => {
          if (!snap.exists()) { onLost && onLost('deleted'); return; }
          const d = snap.data();
          const { content, ...m } = d; setMeta({ id: snap.id, ...m });
          if (snap.metadata && snap.metadata.hasPendingWrites) return;
          let remote = null; try { remote = sanitizeSong(JSON.parse(content), null); } catch (e) {}
          if (!remote) { setStatus('error'); return; }
          if (r.base && d.rev === r.rev) { setStatus(r.dirty ? 'saving' : (snap.metadata && snap.metadata.fromCache && navigator.onLine === false ? 'offline' : 'saved')); return; }
          const first = !r.base;
          const merged = (!first && r.dirty) ? mergeSong(r.base, ensureIds(r.song), remote) : remote;
          r.base = remote; r.rev = d.rev || 0;
          if (first || !ccsEq(ccsStrip(merged), ccsStrip(r.song))) { r.lastApplied = merged; applyRemote(merged, first); if (!first) onMerged && onMerged(d.updatedByName); }
          setStatus(r.dirty ? 'saving' : 'saved');
          if (r.dirty && !ccsEq(ccsStrip(merged), ccsStrip(remote))) { clearTimeout(r.timer); r.timer = setTimeout(flush, 300); }
        }, e => { if (/permission/.test(String(e.code))) onLost && onLost('denied'); else setStatus('offline'); });
        return () => { unsub && unsub(); };
      }, [cloudId, uid]);

      // local edits -> schedule a save
      React.useEffect(() => {
        const r = R.current;
        if (!cloudId || !r.base) return;
        if (song === r.lastApplied) { r.lastApplied = null; return; }   // that change came from the server, not from me
        if (roleRef.current === 'viewer') return;
        r.dirty = true;
        setStatus(online ? 'saving' : 'offline');
        clearTimeout(r.timer); r.timer = setTimeout(flush, 700);
      }, [song, cloudId]);

      React.useEffect(() => {
        const h = e => { if (R.current.dirty && cloudId) { e.preventDefault(); e.returnValue = ''; } };
        window.addEventListener('beforeunload', h); return () => window.removeEventListener('beforeunload', h);
      }, [cloudId]);
      React.useEffect(() => () => { if (R.current.dirty) flush(); }, [cloudId]);

      return { meta, status, online, role, flushNow: flush, dirty: () => R.current.dirty };
    }

    // ---------------------------------------------------- shared comments
    function useComments(cloudId, user) {
      const [items, setItems] = React.useState([]);
      React.useEffect(() => {
        const f = fbx(); if (!cloudId || !f) { setItems([]); return; }
        const unsub = f.onSnapshot(f.collection(f.db, SONGS, cloudId, 'comments'), snap => {
          const l = []; snap.forEach(d => l.push({ id: d.id, ...d.data() })); l.sort((a, b) => (a.ts || 0) - (b.ts || 0)); setItems(l);
        }, () => {});
        return () => unsub && unsub();
      }, [cloudId]);
      const api = React.useMemo(() => ({
        async add(bid, text) { const f = fbx(); const id = ccsRid(); await f.setDoc(f.doc(f.db, SONGS, cloudId, 'comments', id), { bid: bid || '', text: String(text).slice(0, 2000), uid: user.uid, name: userLabel(user), ts: Date.now(), resolved: false }); },
        async resolve(id, v) { const f = fbx(); await f.updateDoc(f.doc(f.db, SONGS, cloudId, 'comments', id), { resolved: !!v }); },
        async remove(id) { const f = fbx(); await f.deleteDoc(f.doc(f.db, SONGS, cloudId, 'comments', id)); }
      }), [cloudId, user && user.uid]);
      return { items, ...api };
    }

    // -------------------------------------------- private notes (only me)
    function usePrivateNotes(cloudId, localKey, user) {
      const key = cloudId ? 'c:' + cloudId : 'l:' + localKey;
      const [data, setData] = React.useState({ notes: {}, general: '' });
      const timer = React.useRef(null); const ref = React.useRef(data); ref.current = data;
      const lsKey = 'ccs_pn_' + key;
      React.useEffect(() => {
        const f = fbx(); let unsub = null;
        const readLocal = () => { try { const x = JSON.parse(localStorage.getItem(lsKey) || 'null'); if (x && x.notes) return x; } catch (e) {} return { notes: {}, general: '' }; };
        setData(readLocal());
        if (cloudId && f && user) {
          unsub = f.onSnapshot(f.doc(f.db, SONGS, cloudId, 'private', user.uid), snap => {
            if (!snap.exists()) return; if (snap.metadata && snap.metadata.hasPendingWrites) return;
            try { const x = JSON.parse(snap.data().json); if (x && x.notes) setData(x); } catch (e) {}
          }, () => {});
        }
        return () => { unsub && unsub(); clearTimeout(timer.current); };
      }, [key, user && user.uid]);
      const persist = React.useCallback(next => {
        setData(next); ref.current = next;
        try { localStorage.setItem(lsKey, JSON.stringify(next)); } catch (e) {}
        const f = fbx();
        if (cloudId && f && user) { clearTimeout(timer.current); timer.current = setTimeout(() => { f.setDoc(f.doc(f.db, SONGS, cloudId, 'private', user.uid), { json: JSON.stringify(ref.current), ts: Date.now() }).catch(() => {}); }, 600); }
      }, [key, user && user.uid]);
      return {
        notes: data.notes || {}, general: data.general || '',
        setNote(bid, text) { const n = { ...(ref.current.notes || {}) }; if (text && text.trim()) n[bid] = text; else delete n[bid]; persist({ ...ref.current, notes: n }); },
        setGeneral(text) { persist({ ...ref.current, general: text }); }
      };
    }

    // ------------------------------------------------------------ presence
    function usePresence(cloudId, user, activeBid) {
      const [others, setOthers] = React.useState([]);
      const uid = user && user.uid; const bidRef = React.useRef(activeBid); bidRef.current = activeBid;
      React.useEffect(() => {
        const f = fbx(); if (!cloudId || !f || !uid) { setOthers([]); return; }
        const ref = f.doc(f.db, SONGS, cloudId, 'presence', uid);
        const beat = () => f.setDoc(ref, { name: userLabel(user), color: colorFor(uid), bid: bidRef.current || '', ts: Date.now() }).catch(() => {});
        beat(); const iv = setInterval(beat, 20000);
        const unsub = f.onSnapshot(f.collection(f.db, SONGS, cloudId, 'presence'), snap => {
          const l = []; snap.forEach(d => { if (d.id !== uid) l.push({ uid: d.id, ...d.data() }); }); setOthers(l);
        }, () => {});
        return () => { clearInterval(iv); unsub && unsub(); f.deleteDoc(ref).catch(() => {}); };
      }, [cloudId, uid]);
      React.useEffect(() => {
        const f = fbx(); if (!cloudId || !f || !uid) return;
        const t = setTimeout(() => f.setDoc(f.doc(f.db, SONGS, cloudId, 'presence', uid), { name: userLabel(user), color: colorFor(uid), bid: activeBid || '', ts: Date.now() }).catch(() => {}), 400);
        return () => clearTimeout(t);
      }, [activeBid]);
      const [tick, setTick] = React.useState(0);
      React.useEffect(() => { const i = setInterval(() => setTick(x => x + 1), 15000); return () => clearInterval(i); }, []);
      return others.filter(o => Date.now() - (o.ts || 0) < 70000);
    }

    // ------------------------------------------------------------- history
    function useVersions(cloudId, enabled) {
      const [list, setList] = React.useState([]);
      React.useEffect(() => {
        const f = fbx(); if (!cloudId || !f || !enabled) return;
        const unsub = f.onSnapshot(f.collection(f.db, SONGS, cloudId, 'versions'), snap => {
          const l = []; snap.forEach(d => l.push({ id: d.id, ...d.data() })); l.sort((a, b) => b.ts - a.ts); setList(l.slice(0, 30));
        }, () => {});
        return () => unsub && unsub();
      }, [cloudId, enabled]);
      return list;
    }

    // ============================================================================
    // CCS v8 UI: sign-in, library, sharing, notes, history, safety net
    // ============================================================================
    const Ic = ({ n, className = '', style }) => <i className={`fas fa-${n} ${className}`} style={style}></i>;
    const Avatar = ({ name, color, size = 24, title }) => (
      <span title={title || name} className="inline-flex items-center justify-center rounded-full text-white font-black shrink-0 border-2 border-white shadow-sm" style={{ width: size, height: size, background: color || '#374151', fontSize: size * 0.4 }}>{initials(name)}</span>
    );
    const ROLE_LABEL = { owner: 'Owner', editor: 'Can edit', viewer: 'View only' };
    const isNativeApp = () => !!window.CCSNative;
    const ccsResetApp = async () => {
      try { const rs = await (navigator.serviceWorker && navigator.serviceWorker.getRegistrations ? navigator.serviceWorker.getRegistrations() : []); await Promise.all(rs.map(r => r.unregister())); } catch (e) {}
      try { if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } } catch (e) {}
      location.reload();
    };
    const PwInput = ({ className, style, ...rest }) => {
      const [show, setShow] = React.useState(false);
      return (
        <div style={{ position: 'relative', width: '100%' }}>
          <input {...rest} type={show ? 'text' : 'password'} className={className} style={Object.assign({}, style, { paddingRight: 40 })} />
          <button type="button" data-testid="pw-toggle" onClick={() => setShow(v => !v)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} title={show ? 'Hide password' : 'Show password'}
            style={{ position: 'absolute', right: 2, top: 0, bottom: 0, width: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', border: 0, color: '#6b7280', cursor: 'pointer' }}>
            <i className={'fas ' + (show ? 'fa-eye-slash' : 'fa-eye')} aria-hidden="true"></i>
          </button>
        </div>
      );
    };
    // Links must point at the hosted web app, never at file:// or the Android app's internal https://localhost.
    const CCS_SHARE_BASE = 'https://sampatwardhan100-lab.github.io/ChordChartStudio/';
    const ccsShareBase = () => {
      const { protocol, hostname, origin, pathname } = window.location;
      if (!isNativeApp() && /^https?:$/.test(protocol) && hostname !== 'localhost' && hostname !== '127.0.0.1') return origin + pathname;
      return CCS_SHARE_BASE;
    };
    // next: read-only view links that need no account. The chart travels inside the link (#view=...), compressed.
    let ccsViewSnap = null;
    const ccsB64u = u8 => { let b = ''; for (let i = 0; i < u8.length; i += 0x8000) b += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
    const ccsUnB64u = s => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
    async function ccsEncodeView(song) {
      const s = JSON.parse(JSON.stringify(song)); ['cloudId', 'updatedAt', 'strokes', 'audio', 'pdfRef', 'midiPC'].forEach(k => delete s[k]);
      (s.sections || []).forEach(sec => (sec.lines || []).forEach(l => (l || []).forEach(b => { delete b.bid; })));
      const bytes = new TextEncoder().encode(JSON.stringify(s));
      if (window.CompressionStream) { try { const z = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); return 'z' + ccsB64u(z); } catch (e) {} }
      return 'j' + ccsB64u(bytes);
    }
    async function ccsDecodeView(str) {
      const kind = str[0]; let bytes = ccsUnB64u(str.slice(1));
      if (kind === 'z') bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      const song = sanitizeSong(JSON.parse(new TextDecoder().decode(bytes)), getFreshSong); if (!song) throw new Error('bad-song'); return ensureIds(song);
    }
    async function ccsViewLink(song) { let base = ccsShareBase(); return base.replace(/index\.html$/, '') + '#view=' + await ccsEncodeView(song); }
    function CcsViewLinkBox({ getSong, showToast }) {
      const [busy, setBusy] = useState(false);
      const go = async (mode) => { setBusy(true); try { const s = getSong(); const url = await ccsViewLink(s); if (mode === 'share' && navigator.share) { try { await navigator.share({ title: s.title || 'Chord chart', url }); } catch (e) {} } else { try { await navigator.clipboard.writeText(url); showToast('View link copied'); } catch (e) { window.prompt('Copy this link:', url); } } } catch (e) { showToast('Could not make the link'); } setBusy(false); };
      return <div data-testid="viewlink-box" className="mb-4 p-3 rounded-lg border border-blue-200 bg-blue-50">
        <div className="text-xs font-black uppercase text-blue-900 mb-1"><i className="fas fa-eye mr-1"></i>View link · no sign-in needed</div>
        <p className="text-[12px] text-blue-900/80 mb-2">Anyone with the link can see and print this chart, without an account. It is a snapshot: send a new link after you make changes. Pen drawings and practice audio are not included.</p>
        <div className="flex gap-2"><button data-testid="viewlink-copy" disabled={busy} onClick={() => go('copy')} className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs uppercase rounded disabled:opacity-50"><i className="fas fa-link mr-1"></i>Copy view link</button>
          {typeof navigator !== 'undefined' && navigator.share && <button disabled={busy} onClick={() => go('share')} className="px-3 py-2 bg-white border border-blue-300 text-blue-800 font-black text-xs uppercase rounded"><i className="fas fa-share-nodes mr-1"></i>Send</button>}</div>
      </div>;
    }

    class CCSErrorBoundary extends React.Component {
      constructor(p) { super(p); this.state = { err: null }; }
      static getDerivedStateFromError(err) { return { err }; }
      componentDidCatch(err, info) { console.error('CCS crashed:', err, info); }
      render() {
        if (!this.state.err) return this.props.children;
        const dump = () => {
          try {
            const raw = localStorage.getItem('chordChartV8') || localStorage.getItem('chordChartV7_2') || '{}';
            const blob = new Blob([raw], { type: 'application/json' });
            ccsSaveFile('CCS_recovered_backup.json', blob);
          } catch (e) { alert('Could not read the backup: ' + e.message); }
        };
        return (
          <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
            <div className="bg-white border-4 border-black max-w-md w-full p-6 shadow-2xl">
              <h2 className="text-lg font-black uppercase mb-2 flex items-center gap-2"><Ic n="triangle-exclamation" className="text-amber-500" /> Something went wrong</h2>
              <p className="text-sm text-gray-700 mb-3">Chord Chart Studio hit an unexpected problem. Your work is saved automatically on this device and in your cloud library, so nothing is lost.</p>
              <pre className="text-[10px] bg-gray-50 border border-gray-200 p-2 rounded mb-4 max-h-24 overflow-auto whitespace-pre-wrap">{String(this.state.err && (this.state.err.message || this.state.err))}</pre>
              <div className="flex flex-col gap-2">
                <button onClick={() => window.location.reload()} className="py-2 bg-black text-white font-black text-xs uppercase rounded">Reload the app</button>
                <button onClick={dump} className="py-2 bg-gray-100 hover:bg-gray-200 font-bold text-xs uppercase rounded border border-gray-300">Download a backup of my last chart</button>
              </div>
            </div>
          </div>
        );
      }
    }

    function Splash({ text }) {
      return <div className="min-h-screen bg-gray-100 flex flex-col items-center justify-center gap-3">
        <img src="chordchartstudio_logo_concept_1790526518580.jpg" alt="" className="h-16 w-16 object-contain rounded shadow" />
        <div className="text-xs font-black uppercase tracking-widest text-gray-500">{text || 'Loading…'}</div>
      </div>;
    }

    function AuthScreen({ auth, notice }) {
      const [mode, setMode] = useState('signin');
      const [remember, setRemember] = useState(() => { try { return localStorage.getItem('ccs_remember') !== '0'; } catch (e) { return true; } });
      const [name, setName] = useState(''); const [email, setEmail] = useState(() => { try { return localStorage.getItem('ccs_remember') === '0' ? '' : (localStorage.getItem('ccs_last_email') || ''); } catch (e) { return ''; } }); const [pw, setPw] = useState('');
      const canSaved = !!(typeof window !== 'undefined' && window.PasswordCredential && navigator.credentials && navigator.credentials.get);
      const useSaved = () => { try { navigator.credentials.get({ password: true, mediation: 'optional' }).then(c => { if (c && c.id) { setEmail(c.id); if (c.password) setPw(c.password); } }).catch(() => {}); } catch (e) {} };
      const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [info, setInfo] = useState('');
      const run = async (fn) => { setErr(''); setInfo(''); setBusy(true); try { await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej({ code: 'ccs/timeout' }), 25000))]); } catch (e) { setErr(friendlyError(e)); } finally { setBusy(false); } };
      const submit = (e) => {
        e.preventDefault();
        if (!isEmail(email)) return setErr('Enter a valid email address.');
        if (mode === 'reset') return run(async () => { await auth.reset(email); setInfo('If an account exists for that email, a reset link is on its way.'); });
        if (pw.length < 6) return setErr('Password must be at least 6 characters.');
        if (mode === 'signup') { if (!name.trim()) return setErr('Please enter your name so bandmates recognise you.'); return run(() => auth.signUp(name, email, pw, remember)); }
        return run(() => auth.signIn(email, pw, remember));
      };
      const inp = "w-full border-2 border-gray-300 focus:border-black outline-none p-3 text-base sm:text-sm font-semibold bg-gray-50 rounded";
      return (
        <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
          <div className="bg-white border-4 border-black w-full max-w-sm shadow-2xl">
            <div className="p-6 pb-3 text-center border-b-2 border-black">
              <img src="chordchartstudio_logo_concept_1790526518580.jpg" alt="Chord Chart Studio" className="h-20 w-20 object-contain mx-auto mb-2" />
              <h1 className="text-lg font-black uppercase tracking-wider">Chord Chart Studio</h1>
              <p className="text-xs text-gray-500 mt-1">Write charts together. Everyone sees changes live.</p>
            </div>
            <form onSubmit={submit} className="p-6 space-y-3" noValidate>
              <div className="flex text-[11px] font-black uppercase border-2 border-black rounded overflow-hidden">
                {[['signin', 'Sign in'], ['signup', 'Create account']].map(([m, l]) => (
                  <button type="button" key={m} onClick={() => { setMode(m); setErr(''); setInfo(''); }} className={`flex-1 py-2 ${mode === m || (mode === 'reset' && m === 'signin') ? 'bg-black text-white' : 'bg-white hover:bg-gray-100'}`}>{l}</button>
                ))}
              </div>
              {notice && <div className="text-xs bg-blue-50 border border-blue-200 text-blue-900 p-2 rounded">{notice}</div>}
              {mode === 'signup' && <input className={inp} placeholder="Your name" value={name} onChange={e => setName(e.target.value)} autoComplete="name" />}
              <input className={inp} type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} name="email" id="ccs-email" autoComplete={mode === 'signup' ? 'email' : 'username'} inputMode="email" />
              {mode !== 'reset' && <PwInput className={inp} placeholder="Password (6+ characters)" value={pw} onChange={e => setPw(e.target.value)} name="password" id="ccs-pw" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} />}
              {mode !== 'reset' && <label className="flex items-center gap-2 text-[11px] font-semibold text-gray-700 cursor-pointer select-none"><input data-testid="remember-me" type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} className="w-4 h-4" /> Remember me on this device</label>}
              {mode === 'signin' && canSaved && <button type="button" data-testid="use-saved" onClick={useSaved} className="block mx-auto text-[11px] text-blue-700 hover:underline font-semibold">Use a saved login from this browser</button>}
              {err && <div role="alert" className="text-xs bg-red-50 border border-red-300 text-red-800 p-2 rounded font-semibold">{err}</div>}
              {info && <div role="status" className="text-xs bg-green-50 border border-green-300 text-green-800 p-2 rounded font-semibold">{info}</div>}
              <button disabled={busy} className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-black text-xs uppercase rounded">{busy ? 'Please wait…' : mode === 'signup' ? 'Create my account' : mode === 'reset' ? 'Send reset link' : 'Sign in'}</button>
              {mode === 'signin' && <button type="button" onClick={() => { setMode('reset'); setErr(''); }} className="block mx-auto text-[11px] text-blue-700 hover:underline font-semibold">Forgot password?</button>}
              {mode === 'reset' && <button type="button" onClick={() => setMode('signin')} className="block mx-auto text-[11px] text-blue-700 hover:underline font-semibold">Back to sign in</button>}
              {!isNativeApp() && mode !== 'reset' && (<>
                <div className="flex items-center gap-2 text-[10px] text-gray-400 uppercase font-bold"><span className="flex-1 h-px bg-gray-200"></span>or<span className="flex-1 h-px bg-gray-200"></span></div>
                <button type="button" disabled={busy} onClick={() => run(() => auth.google(remember))} className="w-full py-2.5 border-2 border-gray-300 hover:border-black bg-white font-bold text-xs rounded flex items-center justify-center gap-2"><i className="fab fa-google"></i> Continue with Google</button>
              </>)}
              {isNativeApp() && mode !== 'reset' && <p data-testid="native-google-note" className="text-[10px] text-gray-500 text-center leading-snug">Google sign-in isn\u2019t available in this Android test app. Use your email and password (the same account as the website).</p>}
              <button type="button" data-testid="auth-refresh" onClick={ccsResetApp} className="block mx-auto py-1 text-[11px] text-gray-500 hover:text-black underline">Trouble signing in? Refresh the app</button>
              <button type="button" onClick={auth.continueAsGuest} className="w-full py-2 text-[11px] font-bold text-gray-600 hover:text-black underline">Continue without an account (this device only)</button>
              <p className="text-[10px] text-gray-400 text-center leading-snug">Without an account you can write and export charts, but you can’t share them or sync between devices.</p>
            <p className="text-[10px] text-gray-400 text-center leading-snug">By continuing you agree to the <a className="underline" href={ccsShareBase() + 'terms.html'} target="_blank" rel="noopener noreferrer">Terms</a> and <a className="underline" href={ccsShareBase() + 'privacy.html'} target="_blank" rel="noopener noreferrer">Privacy Policy</a>.</p>
            </form>
          </div>
        </div>
      );
    }

    // ================= v9.11: account menu + "More" sheet (phone-first) =================
    try { window.__ccsErrs = []; window.addEventListener('error', e => window.__ccsErrs.push(String(e.message || e).slice(0, 200))); window.addEventListener('unhandledrejection', e => window.__ccsErrs.push('promise: ' + String((e.reason && e.reason.message) || e.reason).slice(0, 200))); } catch (e) {}
    function AccountMenu({ auth, signedIn, onSignIn, wrapClass }) {
      const [open, setOpen] = useState(false); const [delOpen, setDelOpen] = useState(false);
      const u = auth.user;
      useEffect(() => { if (!open) return; const h = e => { if (e.key === 'Escape') setOpen(false); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [open]);
      if (!signedIn) return <button onClick={onSignIn} aria-label="Sign in" title="Sign in" className={`px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-[11px] uppercase rounded-md shrink-0 ${wrapClass || ''}`}><i className="fas fa-user lg:hidden"></i><span className="hidden lg:inline">Sign in</span></button>;
      const item = "w-full text-left px-3 py-3 sm:py-2 hover:bg-gray-100 rounded-md font-bold text-sm sm:text-xs flex items-center gap-3";
      const portal = n => ReactDOM.createPortal(n, document.body);
      return (
        <div className={`${wrapClass || ''} shrink-0`}>
          <button onClick={() => setOpen(o => !o)} aria-label="Account menu" aria-expanded={open} className="rounded-full ring-2 ring-transparent hover:ring-gray-300 block"><Avatar name={userLabel(u)} color={colorFor(u.uid)} size={30} /></button>
          {open && portal(<>
            <div className="fixed inset-0 z-[110] bg-black/40 sm:bg-transparent" onClick={() => setOpen(false)}></div>
            <div role="dialog" aria-label="Account" className="fixed z-[111] inset-x-0 bottom-0 sm:inset-x-auto sm:bottom-auto sm:top-14 sm:right-3 sm:w-72 bg-white border-t-4 sm:border border-black sm:border-gray-200 sm:rounded-lg shadow-2xl p-4 sm:p-3 pb-6 sm:pb-3 rounded-t-2xl text-left max-h-[85vh] overflow-y-auto">
              <div className="flex items-center gap-3 mb-3">
                <Avatar name={userLabel(u)} color={colorFor(u.uid)} size={44} />
                <div className="min-w-0 flex-1"><div className="font-black text-base sm:text-sm truncate">{userLabel(u)}</div><div className="text-xs sm:text-[11px] text-gray-500 truncate">{u.email}</div></div>
                <button onClick={() => setOpen(false)} aria-label="Close" className="p-2 -mr-1 text-gray-500 hover:text-black sm:hidden"><i className="fas fa-xmark"></i></button>
              </div>
              {u.email && u.emailVerified === false && <div className="text-xs bg-amber-50 border border-amber-300 rounded-md p-2.5 mb-2">Email not verified. Verify it to accept invitations. <button className="text-blue-700 underline font-bold" onClick={() => auth.resendVerification().then(() => alert('Verification email sent.')).catch(e => alert(friendlyError(e)))}>Resend</button></div>}
              <button onClick={() => { const n = prompt('Your display name', userLabel(u)); if (n && n.trim()) auth.rename(n).catch(e => alert(friendlyError(e))); setOpen(false); }} className={item}><i className="fas fa-pen w-4 text-gray-500"></i>Change display name</button>
              <button onClick={async () => { try { const f = fbx(); const snap = await f.getDocs(f.query(f.collection(f.db, SONGS), f.where('memberUids', 'array-contains', u.uid))); const songs = []; snap.forEach(d => songs.push({ id: d.id, ...d.data() })); const blob = new Blob([JSON.stringify({ app: 'Chord Chart Studio', version: '9.11', exportedAt: new Date().toISOString(), songs }, null, 2)], { type: 'application/json' }); await ccsSaveFile('CCS_all_songs_' + new Date().toISOString().slice(0, 10) + '.json', blob); } catch (e) { alert('Could not back up: ' + friendlyError(e)); } setOpen(false); }} className={item}><i className="fas fa-box-archive w-4 text-gray-500"></i>Back up all my songs</button>
              <button onClick={async () => { const r = ['Chord Chart Studio 11.1.4', navigator.userAgent, new Date().toString(), 'Online: ' + navigator.onLine, 'Recent errors:'].concat((window.__ccsErrs || []).slice(-8)).join('\n'); try { await navigator.clipboard.writeText(r); alert('Problem details copied. Paste them into a message to the developer.'); } catch (e) { prompt('Copy these details:', r); } setOpen(false); }} className={item}><i className="fas fa-bug w-4 text-gray-500"></i>Copy problem report</button>
              <button data-testid="tour-open-menu" onClick={() => { setOpen(false); ccsOpenTour(); }} className={item + ' text-gray-700'}><i className="fas fa-circle-question w-4 text-gray-500"></i>Quick tour</button>
              <a href={ccsShareBase() + 'privacy.html'} target="_blank" rel="noopener noreferrer" className={item + ' text-gray-700'}><i className="fas fa-shield-halved w-4 text-gray-500"></i>Privacy policy</a>
              <a href={ccsShareBase() + 'terms.html'} target="_blank" rel="noopener noreferrer" className={item + ' text-gray-700'}><i className="fas fa-file-lines w-4 text-gray-500"></i>Terms of use</a>
              <button onClick={() => { setOpen(false); setDelOpen(true); }} className={item + ' text-gray-700 hover:bg-red-50'}><i className="fas fa-user-slash w-4 text-gray-500"></i>Delete account…</button>
              <button onClick={() => { setOpen(false); auth.signOut(); }} className={item + ' text-red-700 hover:bg-red-50 border-t border-gray-100 mt-1'}><i className="fas fa-right-from-bracket w-4"></i>Sign out</button>
            </div>
          </>)}
          {delOpen && portal(<DeleteAccountModal auth={auth} user={u} onClose={() => setDelOpen(false)} />)}
        </div>
      );
    }

    function MoreSheet({ onClose, signedIn, hasCloud, notesCount, items }) {
      useEffect(() => { const h = e => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onClose]);
      const Tile = ({ icon, label, onClick, hot, off }) => off ? null : (
        <button onClick={() => { onClose(); setTimeout(onClick, 30); }} className={`flex flex-col items-center justify-center gap-1 py-2.5 px-0.5 min-h-[62px] rounded-xl border text-[10.5px] font-bold leading-tight text-center active:scale-95 transition ${hot ? 'bg-amber-400 border-amber-500 text-black' : 'bg-gray-50 border-gray-200 text-gray-800 hover:bg-gray-100'}`}>
          <i className={`fas fa-${icon} text-base`}></i><span>{label}</span>
        </button>);
      const Group = ({ title, children }) => <div className="mb-3"><div className="text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1.5 px-1">{title}</div><div className="grid grid-cols-4 gap-1.5">{children}</div></div>;
      return ReactDOM.createPortal(
        <div className="no-print lg:hidden fixed inset-0 z-[110]" role="dialog" aria-label="More tools">
          <div className="absolute inset-0 bg-black/40" onClick={onClose}></div>
          <div className="absolute inset-x-0 bottom-0 bg-white rounded-t-2xl border-t-4 border-black shadow-2xl max-h-[82vh] overflow-y-auto p-4 pb-8">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-black uppercase tracking-wider">Menu</h3>
              <button onClick={onClose} aria-label="Close menu" className="p-2 -mr-2 text-gray-500 hover:text-black"><i className="fas fa-xmark"></i></button>
            </div>
            <Group title="New chart">
              {CCS_TEMPLATES.map(([k, t, , ic]) => <Tile key={k} icon={ic} label={t} onClick={() => items.newTpl(k)} />)}
            </Group>
            <Group title="Song">
              <Tile icon="house" label="Home" onClick={items.home} />
              <Tile icon="folder-open" label="Open file" onClick={items.openFile} />
              <Tile icon="file-lines" label="Pages" onClick={items.pages} />
              <Tile icon="music" label="Demo" onClick={items.demo} />
            </Group>
            <Group title="Import & export">
              <Tile icon="file-import" label="Import text" onClick={items.importText} />
              <Tile icon="layer-group" label="Import many" onClick={items.bulk} />
              <Tile icon="file-pdf" label="PDF" onClick={items.pdf} />
              <Tile icon="image" label="JPG" onClick={items.jpg} />
              <Tile icon="file-export" label="Export text" onClick={items.exportText} />
            </Group>
            <Group title="Play & practise">
              <Tile icon="guitar" label="Gig mode" onClick={items.gig} hot />
              <Tile icon="keyboard" label="Chord keypad" onClick={items.keys} />
              <Tile icon="plug" label="MIDI" onClick={items.midi} />
              <Tile icon="headphones" label="Practice audio" onClick={items.audio} />
            </Group>
            <Group title="Library & band">
              <Tile icon="folder-tree" label="My songs" onClick={items.library} />
              <Tile icon="user-plus" label="Share" onClick={items.share} />
              <Tile icon="list-ol" label="Setlists" onClick={items.setlists} off={!signedIn} />
              <Tile icon="clock-rotate-left" label="History" onClick={items.history} off={!hasCloud} />
            </Group>
            <Group title="App">
              {items.signIn && <Tile icon="right-to-bracket" label="Sign in" hot onClick={items.signIn} />}
              <Tile icon="table-cells-large" label="All tools" onClick={items.tools} />
              <Tile icon="gear" label="Settings" onClick={items.settings} />
              <Tile icon="chevron-up" label="Hide ribbon" onClick={items.focus} />
              <Tile icon="keyboard" label="Keyboard shortcuts" onClick={items.shortcuts} />
              <Tile icon="circle-info" label="About" onClick={items.about} />
            </Group>
          </div>
        </div>, document.body);
    }

    function DeleteAccountModal({ auth, user, onClose }) {
      const [pw, setPw] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
      const google = (user.providerData || []).some(p => p.providerId === 'google.com');
      const go = async (e) => {
        e.preventDefault(); setErr(''); setBusy(true);
        try { await auth.deleteAccount(pw); onClose(); }
        catch (x) { setErr(/requires-recent-login/.test(String(x && x.code)) ? 'For security, please sign out, sign in again, then retry.' : friendlyError(x)); }
        finally { setBusy(false); }
      };
      return (
        <ModalShell title="Delete account" icon="user-slash" onClose={onClose}>
          <form onSubmit={go} className="space-y-3 text-sm" noValidate>
            <p>This permanently deletes your account, <b>every song you own</b> (including their comments and history), your private notes and your invitations. Songs shared with you stay with their owners and you are removed from them.</p>
            <p className="text-xs text-gray-600">Songs saved only on this device are not touched.</p>
            {!google && <PwInput value={pw} onChange={e => setPw(e.target.value)} placeholder="Confirm your password" autoComplete="current-password" className="w-full border-2 border-gray-300 focus:border-black outline-none rounded px-3 py-2 text-sm" />}
            {err && <div role="alert" className="text-xs bg-red-50 border border-red-300 text-red-800 p-2 rounded font-semibold">{err}</div>}
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={onClose} className="px-3 py-2 border border-gray-300 rounded font-bold text-xs">Cancel</button>
              <button disabled={busy || (!google && !pw)} className="px-3 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded font-black text-xs uppercase">{busy ? 'Deleting…' : 'Delete everything'}</button>
            </div>
          </form>
        </ModalShell>
      );
    }

    function ModalShell({ title, icon, onClose, children, wide }) {
      useEffect(() => { const h = e => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onClose]);
      return (
        <div className="no-print fixed inset-0 bg-black/60 z-[70] flex items-center justify-center p-3" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
          <div role="dialog" aria-label={title} className={`bg-white w-full ${wide ? 'max-w-3xl' : 'max-w-md'} shadow-2xl border-4 border-black flex flex-col max-h-[88vh]`}>
            <div className="flex justify-between items-center px-4 py-2.5 border-b-2 border-black shrink-0">
              <h3 className="text-sm font-black uppercase flex items-center gap-2"><i className={`fas fa-${icon}`}></i>{title}</h3>
              <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded" aria-label="Close"><i className="fas fa-xmark"></i></button>
            </div>
            <div className="overflow-y-auto p-4">{children}</div>
          </div>
        </div>
      );
    }

    function LibraryModal({ onClose, lib, user, localSongs, currentCloudId, onOpenCloud, onOpenLocal, onNew, onImport, onSaveCurrent, canSaveCurrent, onDeleteCloud, onLeave, onDuplicate, onShare, onAcceptInvite, onDeclineInvite, onGig, onDeleteLocal, onUploadLocal }) {
      const [tab, setTab] = useState('all'); const [q, setQ] = useState('');
      const mine = lib.songs.filter(s => s.ownerUid === (user && user.uid));
      const shared = lib.songs.filter(s => s.ownerUid !== (user && user.uid));
      const rows = (tab === 'mine' ? mine : tab === 'shared' ? shared : tab === 'device' ? [] : lib.songs).filter(s => !q || ((s.title || '') + ' ' + (s.artist || '')).toLowerCase().includes(q.toLowerCase()));
      const lrows = localSongs.filter(s => !q || ((s.title || '') + ' ' + (s.artist || '')).toLowerCase().includes(q.toLowerCase()));
      const Tab = ({ id, label, n }) => <button onClick={() => setTab(id)} className={`px-3 py-1.5 text-[11px] font-black uppercase rounded-full border ${tab === id ? 'bg-black text-white border-black' : 'bg-white border-gray-300 hover:bg-gray-100'}`}>{label}{n > 0 ? ` (${n})` : ''}</button>;
      return (
        <ModalShell title="My songs" icon="folder-open" onClose={onClose} wide>
          {lib.invites.length > 0 && <div className="mb-3 space-y-1.5">{lib.invites.map(inv => (
            <div key={inv.id} className="bg-blue-50 border-2 border-blue-300 rounded p-2 flex items-center gap-2 text-xs">
              <i className="fas fa-envelope-open-text text-blue-700"></i>
              <div className="flex-1 min-w-0"><b>{inv.inviterName}</b> invited you to <b className="truncate">{inv.title || 'a song'}</b> ({ROLE_LABEL[inv.role]})</div>
              <button onClick={() => onAcceptInvite(inv)} className="px-2 py-1 bg-blue-600 text-white font-black uppercase rounded">Accept</button>
              <button onClick={() => onDeclineInvite(inv)} className="px-2 py-1 bg-white border border-gray-300 font-bold uppercase rounded">Decline</button>
            </div>))}</div>}
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <button onClick={onNew} className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-[11px] uppercase rounded flex items-center gap-1"><i className="fas fa-plus"></i> New song</button>
            <button onClick={onImport} className="px-3 py-1.5 bg-white border border-gray-300 hover:bg-gray-100 font-bold text-[11px] uppercase rounded flex items-center gap-1"><i className="fas fa-file-import"></i> Import file</button>
            {canSaveCurrent && user && <button onClick={onSaveCurrent} className="px-3 py-1.5 bg-white border border-blue-400 text-blue-700 hover:bg-blue-50 font-bold text-[11px] uppercase rounded flex items-center gap-1"><i className="fas fa-cloud-arrow-up"></i> Save current to cloud</button>}
            <button onClick={onGig} className="ml-auto px-3 py-1.5 bg-amber-400 hover:bg-amber-500 font-black text-[11px] uppercase rounded flex items-center gap-1"><i className="fas fa-guitar"></i> Gig mode</button>
          </div>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search songs or artists" className="w-full border-2 border-gray-300 focus:border-black outline-none p-2 text-sm rounded mb-2" aria-label="Search songs" />
          <div className="flex gap-1.5 mb-3 flex-wrap">
            {user && <><Tab id="all" label="All" n={lib.songs.length} /><Tab id="mine" label="Mine" n={mine.length} /><Tab id="shared" label="Shared with me" n={shared.length} /></>}
            <Tab id="device" label="On this device" n={localSongs.length} />
          </div>
          {!user && <div className="text-xs bg-gray-50 border border-gray-200 rounded p-3 mb-3">Sign in to keep songs in the cloud and share them with your band.</div>}
          {lib.error && <div className="text-xs bg-red-50 border border-red-300 text-red-800 rounded p-2 mb-2">{lib.error}</div>}
          {lib.loading && tab !== 'device' && <div className="text-xs text-gray-500 p-3">Loading your songs…</div>}
          {tab !== 'device' && user && !lib.loading && rows.length === 0 && <div className="text-center text-xs text-gray-500 p-8"><i className="fas fa-music text-2xl text-gray-300 block mb-2"></i>{q ? 'No songs match your search.' : tab === 'shared' ? 'Nothing has been shared with you yet.' : 'No songs yet. Create one or save the current chart.'}</div>}
          <div className="divide-y divide-gray-100">
            {tab !== 'device' && user && rows.map(s => {
              const names = Object.values(s.members || {}).filter(m => m.name).slice(0, 4);
              const isOwner = s.ownerUid === user.uid;
              return (
                <div key={s.id} className={`flex items-center gap-2 py-2 px-1 hover:bg-gray-50 ${s.id === currentCloudId ? 'bg-blue-50/50' : ''}`}>
                  <button onClick={() => onOpenCloud(s.id)} className="flex-1 min-w-0 text-left">
                    <div className="font-black text-sm truncate">{s.title || 'Untitled'} {s.id === currentCloudId && <span className="text-[9px] bg-blue-600 text-white px-1.5 py-0.5 rounded ml-1 align-middle">OPEN</span>}</div>
                    <div className="text-[11px] text-gray-500 truncate">{[s.artist, s.key && ('Key ' + s.key)].filter(Boolean).join(' · ')} {isOwner ? '' : `· from ${s.ownerName}`} · {ago(s.updatedAt)}{s.updatedByName && !isOwner ? ` by ${s.updatedByName}` : ''}</div>
                  </button>
                  <span className="hidden sm:inline-flex -space-x-1.5">{names.length > 1 && names.map((m, i) => <Avatar key={i} name={m.name} color={colorFor(m.email || m.name)} size={20} />)}</span>
                  <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-gray-100 border border-gray-200">{ROLE_LABEL[s.role]}</span>
                  <button onClick={() => onShare(s.id)} className="p-1.5 hover:bg-gray-200 rounded" title="Share"><i className="fas fa-user-plus"></i></button>
                  <button onClick={() => onDuplicate(s.id)} className="p-1.5 hover:bg-gray-200 rounded" title="Make a copy"><i className="fas fa-copy"></i></button>
                  <button onClick={() => isOwner ? onDeleteCloud(s) : onLeave(s)} className="p-1.5 hover:bg-red-100 text-red-700 rounded" title={isOwner ? 'Delete' : 'Remove from my list'}><i className={`fas fa-${isOwner ? 'trash' : 'right-from-bracket'}`}></i></button>
                </div>
              );
            })}
            {tab === 'device' && lrows.length === 0 && <div className="text-center text-xs text-gray-500 p-8">No songs saved on this device.</div>}
            {tab === 'device' && lrows.map(s => (
              <div key={s.localId} className="flex items-center gap-2 py-2 px-1 hover:bg-gray-50">
                <button onClick={() => onOpenLocal(s)} className="flex-1 min-w-0 text-left"><div className="font-black text-sm truncate">{s.title || 'Untitled'}</div><div className="text-[11px] text-gray-500 truncate">{[s.artist, s.key && ('Key ' + s.key)].filter(Boolean).join(' · ')} · saved on this device</div></button>
                {user && <button onClick={() => onUploadLocal(s)} className="px-2 py-1 text-[10px] font-black uppercase bg-blue-50 border border-blue-300 text-blue-800 rounded hover:bg-blue-100">Move to cloud</button>}
                <button onClick={() => onDeleteLocal(s)} className="p-1.5 hover:bg-red-100 text-red-700 rounded" title="Delete from this device"><i className="fas fa-trash"></i></button>
              </div>
            ))}
          </div>
        </ModalShell>
      );
    }

    function ShareModal({ onClose, user, cloudId, meta, songTitle, hasCloud, onMakeCloud, showToast, getSong }) {
      const quick = getSong ? <CcsViewLinkBox getSong={getSong} showToast={showToast} /> : null;
      const [email, setEmail] = useState(''); const [role, setRole] = useState('editor'); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
      const [pending, setPending] = useState([]);
      const members = meta && meta.members ? Object.entries(meta.members).map(([uid, m]) => ({ uid, ...m })) : [];
      const isOwner = !!(meta && user && meta.ownerUid === user.uid);
      const link = `${ccsShareBase()}?song=${cloudId}`;
      useEffect(() => {
        const f = fbx(); if (!f || !cloudId || !isOwner) { setPending([]); return; }
        const q = f.query(f.collection(f.db, 'ccs_invites'), f.where('songId', '==', cloudId));
        const unsub = f.onSnapshot(q, snap => { const l = []; snap.forEach(d => l.push({ id: d.id, ...d.data() })); setPending(l); }, () => {});
        return () => unsub && unsub();
      }, [cloudId, isOwner]);
      const wrap = async (fn, okMsg) => { setErr(''); setBusy(true); try { await fn(); okMsg && showToast(okMsg); } catch (e) { setErr(friendlyError(e)); } finally { setBusy(false); } };
      const copy = async () => { try { await navigator.clipboard.writeText(link); showToast('Link copied'); } catch (e) { window.prompt('Copy this link:', link); } };
      if (!user) return <ModalShell title="Share" icon="user-plus" onClose={onClose}>{quick}<p className="text-sm">To let bandmates <b>edit together live</b> and keep private notes, sign in and save the song to your cloud library.</p></ModalShell>;
      if (!hasCloud) return (
        <ModalShell title="Share" icon="user-plus" onClose={onClose}>
          {quick}
          <p className="text-sm mb-3">This chart lives only on this device. Save it to your cloud library to share it and edit together live.</p>
          <button disabled={busy} onClick={() => wrap(onMakeCloud)} className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs uppercase rounded">{busy ? 'Saving…' : 'Save to my library and share'}</button>
          {err && <div className="text-xs bg-red-50 border border-red-300 text-red-800 rounded p-2 mt-2">{err}</div>}
        </ModalShell>
      );
      const add = (e) => {
        e.preventDefault();
        if (!isEmail(email)) return setErr('Enter a valid email address.');
        if (cleanEmail(email) === cleanEmail(user.email)) return setErr('That is your own email.');
        if (members.some(m => cleanEmail(m.email) === cleanEmail(email))) return setErr('That person already has access.');
        wrap(async () => { await ccsOps.invite({ id: cloudId, title: songTitle }, user, email, role); setEmail(''); }, 'Invitation saved. Send them the link below too.');
      };
      return (
        <ModalShell title={`Share “${songTitle || 'Untitled'}”`} icon="user-plus" onClose={onClose}>
          {quick}
          {isOwner && <form onSubmit={add} className="flex gap-1.5 mb-3" noValidate>
            <input value={email} onChange={e => setEmail(e.target.value)} placeholder="Add people by email" type="email" className="flex-1 min-w-0 border-2 border-gray-300 focus:border-black outline-none p-2 text-sm rounded" aria-label="Email to invite" />
            <select value={role} onChange={e => setRole(e.target.value)} className="border-2 border-gray-300 rounded text-xs font-bold p-1" aria-label="Access level"><option value="editor">Can edit</option><option value="viewer">View only</option></select>
            <button disabled={busy} className="px-3 bg-black text-white font-black text-xs uppercase rounded disabled:opacity-50">Invite</button>
          </form>}
          {err && <div role="alert" className="text-xs bg-red-50 border border-red-300 text-red-800 rounded p-2 mb-2">{err}</div>}
          <div className="text-[10px] font-black uppercase text-gray-500 tracking-widest mb-1">People with access</div>
          <div className="divide-y divide-gray-100 mb-3">
            {members.map(m => (
              <div key={m.uid} className="flex items-center gap-2 py-1.5">
                <Avatar name={m.name} color={colorFor(m.uid)} size={28} />
                <div className="flex-1 min-w-0"><div className="text-sm font-bold truncate">{m.name}{m.uid === user.uid ? ' (you)' : ''}</div><div className="text-[11px] text-gray-500 truncate">{m.email}</div></div>
                {m.role === 'owner' || !isOwner ? <span className="text-[10px] font-black uppercase text-gray-500">{ROLE_LABEL[m.role]}</span> : (<>
                  <select value={m.role} onChange={e => wrap(() => ccsOps.setMemberRole(cloudId, m.uid, e.target.value))} className="border border-gray-300 rounded text-xs font-bold p-1" aria-label={`Access for ${m.name}`}><option value="editor">Can edit</option><option value="viewer">View only</option></select>
                  <button onClick={() => wrap(() => ccsOps.removeMember(cloudId, m.uid), `${m.name} removed`)} className="p-1.5 hover:bg-red-100 text-red-700 rounded" title="Remove"><i className="fas fa-xmark"></i></button>
                </>)}
              </div>
            ))}
            {pending.map(p => (
              <div key={p.id} className="flex items-center gap-2 py-1.5 opacity-80">
                <span className="w-7 h-7 rounded-full border-2 border-dashed border-gray-400 flex items-center justify-center text-gray-400"><i className="fas fa-envelope text-[10px]"></i></span>
                <div className="flex-1 min-w-0"><div className="text-sm font-bold truncate">{p.email}</div><div className="text-[11px] text-gray-500">Invited · waiting to accept · {ROLE_LABEL[p.role]}</div></div>
                <button onClick={() => wrap(() => ccsOps.cancelInvite(p.id))} className="p-1.5 hover:bg-red-100 text-red-700 rounded" title="Cancel invitation"><i className="fas fa-xmark"></i></button>
              </div>
            ))}
          </div>
          <div className="text-[10px] font-black uppercase text-gray-500 tracking-widest mb-1">Anyone with the link</div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <select disabled={!isOwner} value={(meta && meta.linkRole) || 'off'} onChange={e => wrap(() => ccsOps.setLinkRole(cloudId, e.target.value))} className="border-2 border-gray-300 rounded text-xs font-bold p-1.5 disabled:opacity-60" aria-label="Link access"><option value="off">Off — only people above</option><option value="viewer">Signed-in users can view</option><option value="editor">Signed-in users can edit</option></select>
            <button onClick={copy} className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 border border-gray-300 font-bold text-xs rounded flex items-center gap-1"><i className="fas fa-link"></i> Copy link</button>
          </div>
          <p className="text-[10px] text-gray-500 leading-snug">People you invite by email will see the invitation under “My songs” after they sign in with that email. Invitations are not emailed automatically, so send them the link too. {isOwner ? '' : 'Only the owner can change sharing.'}</p>
          {!isOwner && <button onClick={() => wrap(async () => { await ccsOps.leave(cloudId, user.uid); onClose(); }, 'You left this song')} className="mt-3 text-xs font-black uppercase text-red-700 underline">Leave this song</button>}
        </ModalShell>
      );
    }

    function HistoryModal({ onClose, list, canRestore, onRestore }) {
      return (
        <ModalShell title="Version history" icon="clock-rotate-left" onClose={onClose}>
          <p className="text-xs text-gray-500 mb-3">Restore points are saved automatically about every 10 minutes while the song is edited. Restoring creates a new change; nothing is deleted.</p>
          {list.length === 0 && <div className="text-xs text-gray-500 text-center p-6">No restore points yet.</div>}
          <div className="divide-y divide-gray-100">{list.map(v => (
            <div key={v.id} className="flex items-center gap-2 py-2">
              <div className="flex-1 min-w-0"><div className="text-sm font-bold">{new Date(v.ts).toLocaleString()}</div><div className="text-[11px] text-gray-500">by {v.byName} · {v.title}</div></div>
              {canRestore && <button onClick={() => onRestore(v)} className="px-2 py-1 text-[10px] font-black uppercase bg-gray-100 hover:bg-black hover:text-white border border-gray-300 rounded">Restore</button>}
            </div>))}</div>
        </ModalShell>
      );
    }

    function NotesPanel({ onClose, bars, activeBid, comments, priv, user, hasCloud, role, onJump, signedIn }) {
      const [tab, setTab] = useState(hasCloud ? 'shared' : 'private');
      const [text, setText] = useState(''); const [showResolved, setShowResolved] = useState(false);
      const label = bars[activeBid] ? `${bars[activeBid].sec} · bar ${bars[activeBid].n}` : null;
      const [top, setTop] = useState(0);
      useEffect(() => { const m = () => { const h = document.querySelector('header'); setTop(h ? Math.max(0, Math.round(h.getBoundingClientRect().bottom)) : 0); }; m(); const iv = setInterval(m, 400); window.addEventListener('resize', m); return () => { clearInterval(iv); window.removeEventListener('resize', m); }; }, []);
      useEffect(() => { if (!hasCloud && tab === 'shared') setTab('private'); }, [hasCloud]);
      const list = comments.items.filter(c => showResolved || !c.resolved);
      const mine = Object.entries(priv.notes).filter(([b]) => bars[b]).sort((a, b) => bars[a[0]].n - bars[b[0]].n);
      const send = async () => { const t = text.trim(); if (!t) return; try { await comments.add(activeBid || '', t); setText(''); } catch (e) { alert(friendlyError(e)); } };
      return (
        <aside style={{ top }} className="no-print fixed right-0 bottom-0 w-full sm:w-80 bg-white border-l-4 border-black z-20 flex flex-col shadow-2xl" aria-label="Notes panel">
          <div className="flex items-center justify-between px-3 py-2 border-b-2 border-black"><h3 className="text-sm font-black uppercase flex items-center gap-2"><i className="fas fa-comment-dots"></i>Notes</h3><button onClick={onClose} className="p-1 hover:bg-gray-100 rounded" aria-label="Close notes"><i className="fas fa-xmark"></i></button></div>
          <div className="flex gap-1.5 p-2 border-b border-gray-200">
            <button disabled={!hasCloud} onClick={() => setTab('shared')} className={`flex-1 py-1.5 text-[11px] font-black uppercase rounded border ${tab === 'shared' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white border-gray-300'} disabled:opacity-40`}><i className="fas fa-users mr-1"></i>Shared</button>
            <button onClick={() => setTab('private')} className={`flex-1 py-1.5 text-[11px] font-black uppercase rounded border ${tab === 'private' ? 'bg-amber-500 text-white border-amber-500' : 'bg-white border-gray-300'}`}><i className="fas fa-lock mr-1"></i>Only me</button>
          </div>
          <div className="px-3 py-1.5 text-[11px] bg-gray-50 border-b border-gray-200 font-semibold text-gray-600">{tab === 'shared' ? 'Everyone with access can read these.' : 'Only you can see these — never shared.'} {label ? <span className="text-black">Selected: {label}</span> : <span>Tap a bar to attach a note to it.</span>}</div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {tab === 'shared' && !hasCloud && <div className="text-xs text-gray-500">Save this song to your cloud library to comment together.</div>}
            {tab === 'shared' && hasCloud && (<>
              {list.length === 0 && <div className="text-xs text-gray-500 text-center py-6">No comments yet.</div>}
              {list.map(c => (
                <div key={c.id} className={`border rounded p-2 text-xs ${c.resolved ? 'bg-gray-50 opacity-70' : 'bg-white border-blue-200'}`}>
                  <div className="flex items-center gap-1.5 mb-0.5"><Avatar name={c.name} color={colorFor(c.uid)} size={18} /><b className="truncate">{c.name}</b><span className="text-gray-400">{ago(c.ts)}</span></div>
                  {c.bid && bars[c.bid] && <button onClick={() => onJump(c.bid)} className="text-[10px] font-black uppercase text-blue-700 underline mb-0.5">{bars[c.bid].sec} · bar {bars[c.bid].n}</button>}
                  <div className="whitespace-pre-wrap break-words">{c.text}</div>
                  <div className="flex gap-2 mt-1 text-[10px] font-black uppercase">
                    <button onClick={() => comments.resolve(c.id, !c.resolved).catch(() => {})} className="text-green-700">{c.resolved ? 'Reopen' : 'Resolve'}</button>
                    {(c.uid === user.uid || role === 'owner') && <button onClick={() => comments.remove(c.id).catch(() => {})} className="text-red-700">Delete</button>}
                  </div>
                </div>))}
              <label className="flex items-center gap-1.5 text-[11px] text-gray-500"><input type="checkbox" checked={showResolved} onChange={e => setShowResolved(e.target.checked)} /> Show resolved</label>
            </>)}
            {tab === 'private' && (<>
              {activeBid ? <div><div className="text-[10px] font-black uppercase text-gray-500 mb-1">My note on {label}</div>
                <textarea value={priv.notes[activeBid] || ''} onChange={e => priv.setNote(activeBid, e.target.value)} rows={3} placeholder="e.g. watch the drummer here, play softly, capo 2…" className="w-full border-2 border-amber-300 focus:border-amber-500 outline-none p-2 text-sm rounded bg-amber-50" aria-label="Private note for selected bar" /></div>
                : <div className="text-xs text-gray-500">Select a bar in the chart to write a private note on it.</div>}
              <div><div className="text-[10px] font-black uppercase text-gray-500 mb-1 mt-2">My notes for the whole song</div>
                <textarea value={priv.general} onChange={e => priv.setGeneral(e.target.value)} rows={4} placeholder="Cues, reminders, tuning…" className="w-full border-2 border-amber-300 focus:border-amber-500 outline-none p-2 text-sm rounded bg-amber-50" aria-label="Private notes for the whole song" /></div>
              {mine.length > 0 && <div className="pt-1"><div className="text-[10px] font-black uppercase text-gray-500 mb-1">All my bar notes</div>{mine.map(([b, t]) => (
                <button key={b} onClick={() => onJump(b)} className="block w-full text-left text-xs p-1.5 border-b border-gray-100 hover:bg-amber-50"><b className="text-amber-700">{bars[b].sec} · bar {bars[b].n}</b><div className="truncate">{t}</div></button>))}</div>}
            </>)}
          </div>
          {tab === 'shared' && hasCloud && <div className="p-2 border-t border-gray-200">
            <textarea value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(); } }} rows={2} placeholder={label ? `Comment on ${label}…` : 'Comment on the song…'} className="w-full border-2 border-gray-300 focus:border-blue-600 outline-none p-2 text-sm rounded" aria-label="Write a shared comment" />
            <button onClick={send} disabled={!text.trim()} className="mt-1 w-full py-1.5 bg-blue-600 disabled:opacity-40 text-white font-black text-xs uppercase rounded">Post comment</button>
          </div>}
        </aside>
      );
    }

    // small overlay drawn inside each bar: other people's cursors + note badges
    function BarOverlay({ bid, others, nComments, hasPrivate }) {
      const here = others.filter(o => o.bid && o.bid === bid);
      if (!here.length && !nComments && !hasPrivate) return null;
      const c = here[0] && here[0].color;
      return (
        <div className="absolute inset-0 pointer-events-none no-print export-hide z-20" style={here.length ? { boxShadow: `inset 0 0 0 2px ${c}`, background: c + '14' } : undefined}>
          {here.length > 0 && <span className="absolute -top-2.5 left-1 text-[9px] font-black text-white px-1 rounded-sm whitespace-nowrap" style={{ background: c }}>{here.map(h => h.name.split(' ')[0]).join(', ')}</span>}
          {(nComments > 0 || hasPrivate) && <span className="absolute -top-2 right-0.5 flex gap-0.5">
            {nComments > 0 && <span className="bg-blue-600 text-white rounded-full text-[8px] font-black px-1 leading-4 shadow"><i className="fas fa-comment"></i> {nComments}</span>}
            {hasPrivate && <span className="bg-amber-500 text-white rounded-full text-[8px] px-1 leading-4 shadow" title="Private note"><i className="fas fa-lock"></i></span>}
          </span>}
        </div>
      );
    }

    // ---- v8.2 chord notation styles: letters, Nashville, Roman numerals, Solfege, Sargam ----
    const CCS_NOTATIONS = [
      ['standard', 'C G Am', 'Letters'],
      ['nns', '1 5 6m', 'Nashville numbers'],
      ['roman', 'I V vi', 'Roman numerals'],
      ['solfege', 'Do Sol La', 'Solfège (fixed Do)'],
      ['sargam', 'Sa Pa Dha', 'Sargam (Sa = key)']
    ];
    const CCS_ROMAN = ['I', '♭II', 'II', '♭III', 'III', 'IV', '♯IV', 'V', '♭VI', 'VI', '♭VII', 'VII'];
    const CCS_SARGAM = ['Sa', 're', 'Re', 'ga', 'Ga', 'Ma', 'Ma♯', 'Pa', 'dha', 'Dha', 'ni', 'Ni'];
    const CCS_SOLF = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
    const chordToStyle = (chordRaw, songKey, style) => {
      if (!chordRaw || !style || style === 'standard') return chordRaw;
      let text = chordRaw; let mods = '';
      ['_H', '_S', '_T', '_P', '.'].forEach(m => { if (text.includes(m)) { mods += m; text = text.replace(m, ''); } });
      const km = String(songKey || '').match(/^[A-Ga-g][#b♯♭]?/);
      const keyIdx = km ? getNoteIndex(km[0]) : -1;
      if (style !== 'solfege' && keyIdx === -1) return chordRaw;
      const acc = a => (a || '').replace('#', '♯').replace('b', '♭');
      const out = text.split('/').map((part, pi) => {
        const m = part.match(/^([a-gA-G])([#b♯♭]?)(.*)$/);
        if (!m) return part;
        const letter = m[1].toUpperCase(); const accidental = m[2]; let rest = m[3];
        if (style === 'solfege') return CCS_SOLF[letter] + acc(accidental) + rest;
        const idx = getNoteIndex(letter + accidental.replace('♯', '#').replace('♭', 'b'));
        if (idx === -1) return part;
        const iv = (idx - keyIdx + 12) % 12;
        if (style === 'nns') return nnsMap[iv] + rest;
        if (style === 'sargam') return CCS_SARGAM[iv] + rest;
        const minor = /^(m(?!aj)|min|dim)/.test(rest);
        let num = CCS_ROMAN[iv]; if (minor) num = num.toLowerCase();
        if (minor) rest = rest.replace(/^(min|m(?!aj))/, '');
        return num + rest;
      }).join('/');
      return out + mods;
    };
    const CCS_WORD_RE = {
      roman: /^([♭♯]?(?:VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i))(.*)$/,
      solfege: /^((?:Do|Re|Mi|Fa|Sol|La|Si)[♯♭]?)(.*)$/,
      sargam: /^((?:Sa|Re|Ga|Ma|Pa|Dha|Ni|re|ga|dha|ni)♯?)(.*)$/
    };

    // ---- v8.2 export / import: plain text, ChordPro (grid), file download ----
    const ccsSlotText = (s) => { const t = String(s || '').trim(); if (!t) return ''; return t.replace(/_H/g, '').replace(/_S/g, '').replace(/_P/g, '^').replace(/_T/g, '~').replace(/\./g, ''); };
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
    const ccsCopyText = async (text) => {
      try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; } } catch (e) {}
      try { const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); document.body.removeChild(t); return ok; } catch (e) { return false; }
    };

    function ExportModal({ song, onClose, onJSON, onToast, onError }) {
      const text = React.useMemo(() => songToText(song), [song]);
      const base = (song.title || 'chord_chart').replace(/[^\w\-]+/g, '_').slice(0, 60) || 'chord_chart';
      const dl = async (name, body, type) => { try { await ccsSaveFile(name, new Blob([body], { type })); } catch (e) { onError('Could not save the file. Please try again.'); } };
      const share = async () => { try { await navigator.share({ title: song.title || 'Chord chart', text }); } catch (e) {} };
      const Btn = ({ icon, label, onClick, hint }) => <button onClick={onClick} className="text-left p-2.5 rounded-lg border-2 border-gray-200 hover:border-black bg-white"><div className="font-black text-xs flex items-center gap-1.5"><i className={`fas fa-${icon}`}></i>{label}</div><div className="text-[10px] text-gray-500 mt-0.5">{hint}</div></button>;
      return (
        <ModalShell title="Export and share as text" icon="file-export" onClose={onClose} wide>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
            <Btn icon="copy" label="Copy as text" hint="Paste into WhatsApp, email, notes" onClick={async () => { onToast((await ccsCopyText(text)) ? 'Chart copied as text' : 'Copy failed. Select the text below instead.'); }} />
            {typeof navigator !== 'undefined' && navigator.share && <Btn icon="share-nodes" label="Share…" hint="Send with another app" onClick={share} />}
            <Btn icon="file-lines" label="Download .txt" hint="Plain text chart" onClick={() => dl(base + '.txt', text, 'text/plain')} />
            <Btn icon="file-audio" label="Download ChordPro" hint="Opens in other chord apps (.cho)" onClick={() => dl(base + '.cho', songToChordPro(song), 'text/plain')} />
            <Btn icon="file-code" label="Download .ccs" hint="Full Chord Chart Studio file" onClick={onJSON} />
          </div>
          <label className="text-[11px] font-black uppercase text-gray-500">Preview</label>
          <textarea readOnly value={text} rows={12} className="w-full mt-1 border-2 border-gray-200 rounded p-2 font-mono text-xs bg-gray-50" aria-label="Chart as text" onFocus={e => e.target.select()} />
          <p className="text-[10px] text-gray-500 mt-2">Charts are exported bar by bar, e.g. <code>| C G | Am F |</code>. Handwriting is only kept in the .ccs file and PDF/JPG exports.</p>
        </ModalShell>
      );
    }

    // ---- v8.2 practice tools: metronome with count-in, tap tempo, auto-scroll ----
    function StageTools({ tempo, onTempo, canEdit, timeSig, getScrollEl, gig, dark }) {
      const [open, setOpen] = useState(false);
      const [metOn, setMetOn] = useState(false);
      const [scrolling, setScrolling] = useState(false);
      const [countIn, setCountIn] = useState(true);
      const [flash, setFlash] = useState(0);
      const [speed, setSpeed] = useState(() => { try { return Math.min(200, Math.max(5, Number(localStorage.getItem('ccs_scroll_speed')) || 40)); } catch (e) { return 40; } });
      const songBpm = Math.min(300, Math.max(30, parseInt(tempo, 10) || 120));
      const [bpm, setBpm] = useState(songBpm);
      useEffect(() => { setBpm(songBpm); }, [songBpm]);
      const beats = Math.min(12, Math.max(1, parseInt(String(timeSig || '4/4').split('/')[0], 10) || 4));
      const R = useRef({ ctx: null, timer: null, next: 0, beat: 0, raf: 0, pos: 0, last: 0, taps: [], bpm, beats, speed, delay: null });
      R.current.bpm = bpm; R.current.beats = beats; R.current.speed = speed;
      const setTempoBoth = (v) => { const n = Math.min(300, Math.max(30, Math.round(v))); setBpm(n); if (canEdit && onTempo) onTempo(String(n)); };

      const stopMet = () => { const r = R.current; clearInterval(r.timer); r.timer = null; setMetOn(false); setFlash(0); };
      const startMet = () => {
        const r = R.current; const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        try { if (!r.ctx) r.ctx = new AC(); if (r.ctx.state === 'suspended') r.ctx.resume(); } catch (e) { return false; }
        r.beat = 0; r.next = r.ctx.currentTime + 0.08; clearInterval(r.timer);
        r.timer = setInterval(() => {
          const c = r.ctx;
          while (r.next < c.currentTime + 0.12) {
            const accent = r.beat % r.beats === 0;
            const o = c.createOscillator(), g = c.createGain();
            o.frequency.value = accent ? 1500 : 1000;
            g.gain.setValueAtTime(0.0001, r.next); g.gain.exponentialRampToValueAtTime(0.6, r.next + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, r.next + 0.06);
            o.connect(g); g.connect(c.destination); o.start(r.next); o.stop(r.next + 0.07);
            const b = (r.beat % r.beats) + 1; setTimeout(() => setFlash(b), Math.max(0, (r.next - c.currentTime) * 1000));
            r.next += 60 / r.bpm; r.beat++;
          }
        }, 25);
        setMetOn(true); return true;
      };
      const stopScroll = () => {
        const r = R.current; cancelAnimationFrame(r.raf); r.raf = 0; clearTimeout(r.delay); r.delay = null; setScrolling(false);
        const el = getScrollEl && getScrollEl(); if (el) el.style.scrollBehavior = '';
      };
      const beginScroll = () => {
        const r = R.current; const el = getScrollEl && getScrollEl(); if (!el) return;
        cancelAnimationFrame(r.raf); r.pos = el.scrollTop; r.last = 0; el.style.scrollBehavior = 'auto'; setScrolling(true);
        const step = (t) => {
          const e = getScrollEl && getScrollEl(); if (!e) return;
          if (!r.last) r.last = t; const dt = Math.min(0.1, (t - r.last) / 1000); r.last = t;
          if (Math.abs(e.scrollTop - r.pos) > 3) r.pos = e.scrollTop;
          const max = e.scrollHeight - e.clientHeight;
          r.pos = Math.min(max, r.pos + r.speed * dt); e.scrollTop = r.pos;
          if (r.pos >= max - 1) { stopScroll(); return; }
          r.raf = requestAnimationFrame(step);
        };
        r.raf = requestAnimationFrame(step);
      };
      const toggleScroll = () => {
        if (scrolling || R.current.delay) { stopScroll(); return; }
        if (countIn) {
          if (!metOn && !startMet()) { beginScroll(); return; }
          setScrolling(true); const r = R.current;
          r.delay = setTimeout(() => { r.delay = null; beginScroll(); }, (R.current.beats * 60000) / R.current.bpm);
        } else beginScroll();
      };
      const toggleMet = () => { if (metOn) stopMet(); else if (!startMet()) alert('Sound is not available in this browser.'); };
      const tap = () => {
        const r = R.current; const now = performance.now();
        r.taps = r.taps.filter(t => now - t < 2000); r.taps.push(now);
        if (r.taps.length >= 2) { let s = 0; for (let i = 1; i < r.taps.length; i++) s += r.taps[i] - r.taps[i - 1]; setTempoBoth(60000 / (s / (r.taps.length - 1))); }
      };
      useEffect(() => () => { const r = R.current; clearInterval(r.timer); cancelAnimationFrame(r.raf); clearTimeout(r.delay); try { r.ctx && r.ctx.close(); } catch (e) {} }, []);
      useEffect(() => { try { localStorage.setItem('ccs_scroll_speed', String(speed)); } catch (e) {} }, [speed]);
      useEffect(() => { const el = getScrollEl && getScrollEl(); if (!el) return; const h = () => { if (R.current.raf) stopScroll(); }; el.addEventListener('wheel', h, { passive: true }); return () => el.removeEventListener('wheel', h); }, [scrolling]);

      const panel = dark ? 'bg-neutral-900 text-white border-neutral-600' : 'bg-white text-black border-black';
      const btn = (on) => `px-3 py-2 rounded font-black uppercase text-[11px] flex items-center gap-1.5 border-2 ${on ? 'bg-green-600 border-green-700 text-white' : (dark ? 'bg-neutral-800 border-neutral-600 hover:bg-neutral-700' : 'bg-white border-gray-300 hover:border-black')}`;
      const small = `w-8 h-8 rounded border-2 font-black ${dark ? 'border-neutral-600 hover:bg-neutral-700' : 'border-gray-300 hover:border-black'}`;
      return (
        <div data-ui="fab-left" className={`no-print fixed left-3 ${gig ? 'bottom-20' : 'bottom-3 md:left-[4.5rem]'} z-40`}>
          {open && <div role="group" aria-label="Practice tools" className={`mb-2 w-[min(19rem,calc(100vw-1.5rem))] rounded-xl border-2 shadow-2xl p-3 text-xs space-y-3 ${panel}`}>
            <div className="flex items-center justify-between"><b className="uppercase tracking-wide text-[11px]">Practice tools</b><button onClick={() => setOpen(false)} aria-label="Close practice tools" className="px-1"><i className="fas fa-xmark"></i></button></div>
            <div>
              <div className="flex items-center gap-1.5">
                <button aria-label="Slower" className={small} onClick={() => setTempoBoth(bpm - 1)}>−</button>
                <div className="flex-1 text-center"><div className="text-2xl font-black leading-none" aria-live="polite">{bpm}</div><div className="text-[10px] opacity-60 uppercase">BPM · {beats} beats</div></div>
                <button aria-label="Faster" className={small} onClick={() => setTempoBoth(bpm + 1)}>+</button>
                <button onClick={tap} className="px-2 h-8 rounded border-2 font-black uppercase text-[10px] border-gray-300 hover:border-black" title="Tap the tempo">Tap</button>
              </div>
              <div className="flex gap-1 justify-center mt-2" aria-hidden="true">{Array.from({ length: beats }).map((_, i) => <span key={i} className={`w-3 h-3 rounded-full border ${flash === i + 1 && metOn ? (i === 0 ? 'bg-red-500 border-red-600' : 'bg-green-500 border-green-600') : 'border-gray-400 opacity-50'}`}></span>)}</div>
            </div>
            <div className="flex gap-2">
              <button onClick={toggleMet} className={btn(metOn)} aria-pressed={metOn}><i className="fas fa-stopwatch"></i>{metOn ? 'Stop click' : 'Metronome'}</button>
              <button onClick={toggleScroll} className={btn(scrolling)} aria-pressed={scrolling}><i className={`fas fa-${scrolling ? 'pause' : 'angles-down'}`}></i>{scrolling ? 'Stop scroll' : 'Auto-scroll'}</button>
            </div>
            <label className="flex items-center gap-2"><input type="checkbox" checked={countIn} onChange={e => setCountIn(e.target.checked)} /> Count in one bar before scrolling</label>
            <label className="block">Scroll speed <b>{speed}</b> px/s
              <input type="range" min="5" max="200" step="5" value={speed} onChange={e => setSpeed(Number(e.target.value))} className="w-full" aria-label="Auto-scroll speed" /></label>
          </div>}
          <button onClick={() => setOpen(o => !o)} aria-label="Practice tools: metronome and auto-scroll" aria-expanded={open} title="Metronome and auto-scroll" className={`relative h-11 w-11 rounded-full shadow-xl flex items-center justify-center border-2 ${dark ? 'bg-neutral-800 text-white border-neutral-500' : 'bg-black text-white border-white'}`}>
            <i className="fas fa-stopwatch"></i>
            {(metOn || scrolling) && <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-green-500 border-2 border-white"></span>}
          </button>
        </div>
      );
    }

    // ---- v8.2 setlists: ordered song lists for a gig, shareable with the band ----
    const SETLISTS = 'ccs_setlists';
    const slOps = {
      async create(user, title) {
        const f = fbx(); const ref = f.doc(f.collection(f.db, SETLISTS));
        await f.setDoc(ref, { title: (title || 'New setlist').slice(0, 120), ownerUid: user.uid, ownerName: userLabel(user), members: { [user.uid]: { role: 'owner', name: userLabel(user), email: cleanEmail(user.email) } }, memberUids: [user.uid], linkRole: 'off', items: [], rev: 0, updatedAt: f.serverTimestamp() });
        return ref.id;
      },
      async get(id) { const f = fbx(); const s = await f.getDoc(f.doc(f.db, SETLISTS, id)); return s.exists() ? { id: s.id, ...s.data() } : null; },
      async edit(id, user, fn, extra) {
        const f = fbx(); const ref = f.doc(f.db, SETLISTS, id);
        await f.runTransaction(f.db, async tx => {
          const s = await tx.get(ref); if (!s.exists()) throw Object.assign(new Error('not-found'), { code: 'not-found' });
          const d = s.data(); const items = fn((d.items || []).slice(), d);
          tx.update(ref, { ...(extra || {}), items, rev: (d.rev || 0) + 1, updatedAt: f.serverTimestamp(), updatedByName: userLabel(user) });
        });
      },
      addSong(id, user, song) { return slOps.edit(id, user, items => items.some(i => i.songId === song.id) ? items : items.concat([{ id: ccsRid(), songId: song.id, title: String(song.title || 'Untitled').slice(0, 120), artist: String(song.artist || '').slice(0, 120), key: String(song.key || '').slice(0, 10), tempo: String(song.tempo || '').slice(0, 5) }]).slice(0, 200)); },
      setCapo(id, user, itemId, capo) { return slOps.edit(id, user, items => items.map(i => i.id === itemId ? { ...i, capo: Math.max(0, Math.min(11, +capo || 0)) } : i)); },
      removeItem(id, user, itemId) { return slOps.edit(id, user, items => items.filter(i => i.id !== itemId)); },
      moveItem(id, user, itemId, dir) { return slOps.edit(id, user, items => { const i = items.findIndex(x => x.id === itemId), j = i + dir; if (i < 0 || j < 0 || j >= items.length) return items; const t = items[i]; items[i] = items[j]; items[j] = t; return items; }); },
      reorder(id, user, from, to) { return slOps.edit(id, user, items => { if (from < 0 || to < 0 || from >= items.length || to >= items.length || from === to) return items; const t = items.splice(from, 1)[0]; items.splice(to, 0, t); return items; }); },
      rename(id, user, title) { return slOps.edit(id, user, items => items, { title: String(title || 'Setlist').slice(0, 120) }); },
      async setLinkRole(id, role) { const f = fbx(); await f.updateDoc(f.doc(f.db, SETLISTS, id), { linkRole: role }); },
      async join(id, user, role) { const f = fbx(); await f.updateDoc(f.doc(f.db, SETLISTS, id), { ['members.' + user.uid]: { role, name: userLabel(user), email: cleanEmail(user.email) }, memberUids: f.arrayUnion(user.uid) }); },
      async leave(id, uid) { const f = fbx(); await f.updateDoc(f.doc(f.db, SETLISTS, id), { ['members.' + uid]: f.deleteField(), memberUids: f.arrayRemove(uid) }); },
      async remove(id) { const f = fbx(); await f.deleteDoc(f.doc(f.db, SETLISTS, id)); },
      // owner only: give everyone in the setlist access to the songs I own in it (viewer, or editor if they edit the setlist)
      async shareSongs(setlist, user) {
        const f = fbx(); let shared = 0, skipped = 0;
        for (const it of setlist.items || []) {
          try {
            const s = await ccsOps.getSong(it.songId); if (!s || s.ownerUid !== user.uid) { skipped++; continue; }
            for (const uid of Object.keys(setlist.members || {})) {
              if (s.members && s.members[uid]) continue; const m = setlist.members[uid];
              await f.updateDoc(f.doc(f.db, 'ccs_songs', it.songId), { ['members.' + uid]: { role: m.role === 'viewer' ? 'viewer' : 'editor', name: m.name || '', email: m.email || '' }, memberUids: f.arrayUnion(uid) }); shared++;
            }
          } catch (e) { skipped++; }
        }
        return { shared, skipped };
      }
    };
    function useSetlists(user) {
      const [lists, setLists] = useState([]); const [error, setError] = useState(null);
      const uid = user && user.uid;
      useEffect(() => {
        const f = fbx(); if (!f || !uid) { setLists([]); return; }
        const q = f.query(f.collection(f.db, SETLISTS), f.where('memberUids', 'array-contains', uid));
        return f.onSnapshot(q, snap => { const l = []; snap.forEach(d => l.push({ id: d.id, ...d.data() })); l.sort((a, b) => tsMs(b.updatedAt) - tsMs(a.updatedAt)); setLists(l); setError(null); }, e => setError(friendlyError(e)));
      }, [uid]);
      return { lists, error };
    }
    function useSetlist(user, id) {
      const [st, setSt] = useState({ data: null, status: id ? 'loading' : 'none' });
      const uid = user && user.uid;
      useEffect(() => {
        const f = fbx(); if (!f || !uid || !id) { setSt({ data: null, status: 'none' }); return; }
        setSt({ data: null, status: 'loading' });
        return f.onSnapshot(f.doc(f.db, SETLISTS, id), s => setSt(s.exists() ? { data: { id: s.id, ...s.data() }, status: 'ok' } : { data: null, status: 'missing' }), () => setSt({ data: null, status: 'denied' }));
      }, [uid, id]);
      return st;
    }

    // thin bar under the toolbar while a setlist is active
    // ================= v9.11 setlist performance =================
    // ================= v9.11 pedal key mapping + offline setlist =================
    const CCS_PEDAL_DEF = { next: ['PageDown', 'ArrowRight', 'ArrowDown', ' '], prev: ['PageUp', 'ArrowLeft', 'ArrowUp'] };
    function ccsPedalCustom() { try { const o = JSON.parse(localStorage.getItem('ccs_pedal') || '{}'); return { next: Array.isArray(o.next) ? o.next : [], prev: Array.isArray(o.prev) ? o.prev : [] }; } catch (e) { return { next: [], prev: [] }; } }
    function ccsKeyIs(dir, key) { return CCS_PEDAL_DEF[dir].includes(key) || ccsPedalCustom()[dir].includes(key); }
    function ccsKeyLabel(k) { return k === ' ' ? 'Space' : k.length === 1 ? k.toUpperCase() : k; }
    function PedalOffline({ sl }) {
      const [learn, setLearn] = React.useState(null); const [, bump] = React.useState(0); const [off, setOff] = React.useState(null);
      React.useEffect(() => {
        if (!learn) return;
        const h = e => { e.preventDefault(); e.stopImmediatePropagation(); if (e.key === 'Escape' || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) { if (e.key === 'Escape') setLearn(null); return; }
          const c = ccsPedalCustom(); const o = learn === 'next' ? 'prev' : 'next'; c[o] = c[o].filter(k => k !== e.key); if (!c[learn].includes(e.key)) c[learn] = [...c[learn], e.key];
          try { localStorage.setItem('ccs_pedal', JSON.stringify(c)); } catch (x) {} setLearn(null); bump(n => n + 1); };
        window.addEventListener('keydown', h, true); return () => window.removeEventListener('keydown', h, true);
      }, [learn]);
      const c = ccsPedalCustom();
      const saveOffline = async () => {
        const items = (sl && sl.items) || []; let done = 0, bad = 0; setOff({ done, bad, total: items.length, run: true });
        for (const it of items) { try { await ccsOps.getSong(it.songId); done++; } catch (e) { bad++; } setOff({ done, bad, total: items.length, run: true }); }
        setOff({ done, bad, total: items.length, run: false });
      };
      const Row = ({ dir, label }) => <div className="flex items-center gap-2 text-[11px]">
        <span className="w-24 font-black uppercase text-gray-500">{label}</span>
        <span className="flex-1 min-w-0 flex flex-wrap gap-1">{CCS_PEDAL_DEF[dir].map(k => <kbd key={k} className="px-1.5 py-0.5 rounded bg-gray-100 border text-gray-500">{ccsKeyLabel(k)}</kbd>)}{c[dir].map(k => <kbd key={'c' + k} className="px-1.5 py-0.5 rounded bg-indigo-100 border border-indigo-300 text-indigo-800 font-black">{ccsKeyLabel(k)}</kbd>)}</span>
        <button onClick={() => setLearn(learn === dir ? null : dir)} className={`px-2 py-1.5 rounded border font-bold ${learn === dir ? 'bg-amber-400 border-amber-500' : 'bg-white hover:bg-gray-100'}`}>{learn === dir ? 'Press pedal…' : 'Add key'}</button></div>;
      return <div className="border-t border-gray-200 px-4 py-3 space-y-2 bg-gray-50 rounded-b-2xl">
        <div className="text-[10px] font-black uppercase tracking-wider text-gray-500"><i className="fas fa-shoe-prints mr-1"></i>Page-turn pedal</div>
        <Row dir="next" label="Forward" /><Row dir="prev" label="Back" />
        <div className="flex items-center justify-between text-[10px] text-gray-500"><span>Grey = built in. Blue = yours. Tap Add key, then press the pedal.</span>{(c.next.length || c.prev.length) ? <button className="underline font-bold" onClick={() => { try { localStorage.removeItem('ccs_pedal'); } catch (e) {} bump(n => n + 1); }}>Reset</button> : null}</div>
        <HalfPageToggle />
        <button onClick={saveOffline} disabled={off && off.run} className="w-full py-2 rounded-lg bg-black text-white text-[11px] font-black uppercase disabled:opacity-60"><i className="fas fa-cloud-arrow-down mr-1.5"></i>{off && off.run ? `Saving ${off.done}/${off.total}…` : 'Save this setlist for offline use'}</button>
        {off && !off.run && <div className={`text-[11px] font-bold ${off.bad ? 'text-red-700' : 'text-green-700'}`}>{off.bad ? `${off.done} of ${off.total} saved. ${off.bad} could not be fetched; check your connection and try again.` : `All ${off.total} songs are saved on this device. They will open without internet.`}</div>}
      </div>;
    }
    function SetlistJump({ sl, cloudId, onPick, onClose }) {
      const items = (sl && sl.items) || [];
      return ReactDOM.createPortal(
        <div className="no-print fixed inset-0 z-[120]" role="dialog" aria-label="Jump to song">
          <div className="absolute inset-0 bg-black/50" onClick={onClose}></div>
          <div className="absolute inset-x-0 bottom-0 sm:inset-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-[28rem] bg-white rounded-t-2xl sm:rounded-2xl border-t-4 border-black shadow-2xl max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-gray-200">
              <h3 className="text-sm font-black tracking-wider truncate"><i className="fas fa-list-ol mr-1.5"></i>{sl.title}</h3>
              <button onClick={onClose} aria-label="Close list" className="p-2 -mr-2 text-gray-500 hover:text-black"><i className="fas fa-xmark"></i></button>
            </div>
            <ol className="overflow-y-auto p-2 pb-6">{items.map((it, i) => {
              const cur = it.songId === cloudId;
              return <li key={it.id}><button onClick={() => { onPick(it); onClose(); }} className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-left active:scale-[.99] ${cur ? 'bg-indigo-700 text-white' : 'hover:bg-gray-100'}`}>
                <span className={`w-7 text-center text-sm font-black ${cur ? 'text-white' : 'text-gray-400'}`}>{i + 1}</span>
                <span className="flex-1 min-w-0"><span className="block font-black text-sm truncate">{it.title}</span><span className={`block text-[11px] truncate ${cur ? 'text-indigo-100' : 'text-gray-500'}`}>{[it.artist, it.key && ('Key ' + it.key), it.tempo && (it.tempo + ' BPM')].filter(Boolean).join(' · ')}</span></span>
                {cur && <i className="fas fa-play text-xs"></i>}
              </button></li>; })}
              {items.length === 0 && <li className="p-6 text-center text-xs text-gray-500">This setlist is empty.</li>}
            </ol>
            <PedalOffline sl={sl} />
          </div>
        </div>, document.body);
    }

    function SetlistBar({ sl, cloudId, onPrev, onNext, onOpenList, onJump, onPerform, onFullscreen, onClose }) {
      const items = (sl && sl.items) || []; const idx = items.findIndex(i => i.songId === cloudId);
      const prev = idx > 0 ? items[idx - 1] : null; const next = idx >= 0 && idx < items.length - 1 ? items[idx + 1] : (idx < 0 && items.length ? items[0] : null);
      const B = 'h-9 min-w-[2.25rem] px-2 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 active:scale-95 disabled:opacity-40';
      return (
        <div className="no-print bg-indigo-50 border-b border-indigo-200 w-full px-2 py-1.5 flex items-center gap-1.5 text-[11px]" role="navigation" aria-label="Setlist navigation">
          <button onClick={onJump} className={B + ' bg-white border-indigo-300 flex-1 min-w-0 justify-start'} title="Jump to any song in this setlist" aria-label="Jump to song">
            <i className="fas fa-list-ol text-indigo-700"></i><span className="font-black truncate">{sl.title}</span><span className="text-indigo-900 font-black shrink-0">{idx >= 0 ? `${idx + 1}/${items.length}` : items.length}</span><i className="fas fa-chevron-down text-[9px] text-indigo-500"></i>
          </button>
          <button disabled={!prev} onClick={() => onPrev(prev)} className={B + ' bg-white border-indigo-300 hover:bg-indigo-100'} title={prev ? 'Previous: ' + prev.title : 'Start of setlist'} aria-label="Previous song"><i className="fas fa-backward-step"></i><span className="hidden sm:inline">Prev</span></button>
          <button disabled={!next} onClick={() => onNext(next)} className={B + ' bg-indigo-700 border-indigo-700 text-white font-black hover:bg-indigo-800'} title={next ? 'Next: ' + next.title : 'End of setlist'} aria-label="Next song"><span className="hidden sm:inline">Next</span><i className="fas fa-forward-step"></i></button>
          <button onClick={onPerform} className={B + ' bg-black border-black text-white'} title="Perform: full-screen gig view for this setlist" aria-label="Perform full screen"><i className="fas fa-expand"></i><span className="hidden sm:inline">Perform</span></button>
          <button onClick={onOpenList} className={B + ' bg-white border-indigo-300 hover:bg-indigo-100'} title="Open setlist" aria-label="Edit setlist and order"><i className="fas fa-pen-to-square"></i></button>
          <button onClick={onClose} className={B + ' bg-white border-indigo-300 hover:bg-indigo-100'} aria-label="Close setlist"><i className="fas fa-xmark"></i></button>
        </div>
      );
    }

    function SetlistsModal({ onClose, user, setlists, activeId, onActivate, onOpenSong, onPerform, librarySongs, currentSong, onToast, onError, startId }) {
      const [openId, setOpenId] = useState(startId || null);
      const [newTitle, setNewTitle] = useState(''); const [busy, setBusy] = useState(false);
      const st = useSetlist(user, openId); const sl = st.data;
      const myRole = sl && sl.members && sl.members[user.uid] ? sl.members[user.uid].role : null;
      const canEdit = myRole === 'owner' || myRole === 'editor'; const isOwner = myRole === 'owner';
      const run = async (fn, ok) => { setBusy(true); try { const r = await fn(); if (ok) onToast(typeof ok === 'function' ? ok(r) : ok); } catch (e) { onError(friendlyError(e)); } finally { setBusy(false); } };
      const [pick, setPick] = useState(''); const [title, setTitle] = useState(''); const [drag, setDrag] = useState(null); const [paste, setPaste] = useState(''); const [pasteMiss, setPasteMiss] = useState([]);
      useEffect(() => { setTitle(sl ? sl.title : ''); }, [sl && sl.id, sl && sl.title]);
      const inList = new Set(((sl && sl.items) || []).map(i => i.songId));
      const addable = (librarySongs || []).filter(s => !inList.has(s.id));
      const link = ccsShareBase() + '?setlist=' + openId;
      if (!openId) {
        return (
          <ModalShell title="Setlists" icon="list-ol" onClose={onClose} wide>
            <form onSubmit={e => { e.preventDefault(); if (!newTitle.trim()) return; run(async () => { const id = await slOps.create(user, newTitle.trim()); setNewTitle(''); setOpenId(id); }); }} className="flex gap-2 mb-3">
              <input value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="New setlist name, e.g. Saturday wedding" aria-label="New setlist name" className="flex-1 border-2 border-gray-300 focus:border-black outline-none p-2 text-sm rounded" maxLength={120} />
              <button disabled={busy || !newTitle.trim()} className="px-3 py-2 bg-indigo-700 hover:bg-indigo-800 disabled:opacity-50 text-white font-black text-[11px] uppercase rounded">Create</button>
            </form>
            {setlists.error && <div className="text-xs bg-red-50 border border-red-300 text-red-800 rounded p-2 mb-2">{setlists.error}</div>}
            {setlists.lists.length === 0 && <div className="text-center text-xs text-gray-500 p-8"><i className="fas fa-list-ol text-2xl text-gray-300 block mb-2"></i>No setlists yet. Create one, add songs, play them in order, and share it with your band.</div>}
            <div className="divide-y divide-gray-100">{setlists.lists.map(l => (
              <button key={l.id} onClick={() => setOpenId(l.id)} className={`w-full text-left flex items-center gap-2 py-2 px-1 hover:bg-gray-50 ${l.id === activeId ? 'bg-indigo-50/60' : ''}`}>
                <i className="fas fa-list-ol text-indigo-700"></i>
                <div className="flex-1 min-w-0"><div className="font-black text-sm truncate">{l.title}{l.id === activeId && <span className="text-[9px] bg-indigo-700 text-white px-1.5 py-0.5 rounded ml-1 align-middle">ACTIVE</span>}</div><div className="text-[11px] text-gray-500">{(l.items || []).length} songs{l.ownerUid !== user.uid ? ' · from ' + l.ownerName : ''} · {ago(l.updatedAt)}</div></div>
                <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-gray-100 border border-gray-200">{ROLE_LABEL[(l.members[user.uid] || {}).role] || ''}</span>
              </button>))}</div>
          </ModalShell>
        );
      }
      if (st.status === 'loading') return <ModalShell title="Setlist" icon="list-ol" onClose={onClose}><div className="p-6 text-xs text-gray-500 text-center">Opening…</div></ModalShell>;
      if (!sl) return <ModalShell title="Setlist" icon="list-ol" onClose={onClose}><div className="p-6 text-sm text-center">{st.status === 'denied' ? 'You do not have access to this setlist.' : 'This setlist no longer exists.'}<div className="mt-3"><button onClick={() => setOpenId(null)} className="px-3 py-1.5 border border-gray-300 rounded font-bold text-xs">Back to my setlists</button></div></div></ModalShell>;
      const items = sl.items || [];
      return (
        <ModalShell title="Setlist" icon="list-ol" onClose={onClose} wide>
          <div className="flex items-center gap-2 mb-3">
            <button onClick={() => setOpenId(null)} className="px-2 py-1.5 hover:bg-gray-100 rounded font-bold text-xs" aria-label="Back to all setlists"><i className="fas fa-arrow-left"></i></button>
            {canEdit ? <input value={title} onChange={e => setTitle(e.target.value)} onBlur={() => { const t = title.trim(); if (t && t !== sl.title) run(() => slOps.rename(sl.id, user, t)); }} aria-label="Setlist name" className="flex-1 min-w-0 border-b-2 border-gray-300 focus:border-black outline-none text-base font-black py-1" maxLength={120} /> : <div className="flex-1 font-black text-base truncate">{sl.title}</div>}
            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-gray-100 border border-gray-200">{ROLE_LABEL[myRole]}</span>
          </div>
          <div className="flex flex-wrap gap-2 mb-3">
            <button disabled={!items.length} onClick={() => { onActivate(sl.id); onOpenSong(items[0].songId); }} className="px-3 py-1.5 bg-indigo-700 hover:bg-indigo-800 disabled:opacity-50 text-white font-black text-[11px] uppercase rounded flex items-center gap-1"><i className="fas fa-play"></i> Play from the top</button>
            <button disabled={!items.length || !onPerform} onClick={() => onPerform(sl.id, items[0].songId)} className="px-3 py-1.5 bg-black hover:bg-gray-800 disabled:opacity-50 text-white font-black text-[11px] uppercase rounded flex items-center gap-1" title="Open the first song in full-screen gig mode"><i className="fas fa-guitar"></i> Perform</button>
            <button onClick={() => { onActivate(activeId === sl.id ? null : sl.id); onToast(activeId === sl.id ? 'Setlist closed' : 'Setlist active: use Prev / Next under the toolbar'); }} className="px-3 py-1.5 bg-white border border-gray-300 hover:bg-gray-100 font-bold text-[11px] uppercase rounded">{activeId === sl.id ? 'Close setlist' : 'Make active'}</button>
          </div>
          {items.length === 0 && <div className="text-xs text-gray-500 bg-gray-50 border border-dashed border-gray-300 rounded p-4 mb-3 text-center">Empty. Add songs from your library below.</div>}
          <ol className="divide-y divide-gray-100 mb-3">{items.map((it, i) => (
            <li key={it.id} data-slidx={i} className={`flex items-center gap-1 sm:gap-2 py-1.5 ${drag && drag.over === i && drag.from !== i ? 'bg-indigo-100 ring-2 ring-indigo-400 rounded' : ''} ${drag && drag.from === i ? 'opacity-50' : ''}`}>
              {canEdit && items.length > 1 ? <span role="button" aria-label={'Drag to reorder ' + it.title} title="Hold and drag to reorder" className="p-2 -ml-1 cursor-grab touch-none text-gray-400 hover:text-black select-none"
                onPointerDown={e => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) {} setDrag({ from: i, over: i }); }}
                onPointerMove={e => { if (!drag || drag.from !== i) return; const el = document.elementFromPoint(e.clientX, e.clientY); const li = el && el.closest ? el.closest('[data-slidx]') : null; if (li) { const o = +li.getAttribute('data-slidx'); if (o !== drag.over) setDrag({ from: i, over: o }); } }}
                onPointerUp={() => { const d = drag; setDrag(null); if (d && d.from === i && d.over !== d.from) run(() => slOps.reorder(sl.id, user, d.from, d.over)); }}
                onPointerCancel={() => setDrag(null)}><i className="fas fa-grip-vertical"></i></span> : null}
              <span className="w-6 text-center text-xs font-black text-gray-400">{i + 1}</span>
              <button onClick={() => { onActivate(sl.id); onOpenSong(it.songId); }} className="flex-1 min-w-0 text-left"><div className="font-black text-sm truncate">{it.title}</div><div className="text-[11px] text-gray-500 truncate">{[it.artist, it.key && ('Key ' + it.key), it.tempo && (it.tempo + ' bpm')].filter(Boolean).join(' · ')}</div></button>
              {canEdit && <><button disabled={busy || i === 0} onClick={() => run(() => slOps.moveItem(sl.id, user, it.id, -1))} className="p-1.5 hover:bg-gray-200 rounded disabled:opacity-30" aria-label={'Move ' + it.title + ' up'}><i className="fas fa-arrow-up"></i></button>
                <button disabled={busy || i === items.length - 1} onClick={() => run(() => slOps.moveItem(sl.id, user, it.id, 1))} className="p-1.5 hover:bg-gray-200 rounded disabled:opacity-30" aria-label={'Move ' + it.title + ' down'}><i className="fas fa-arrow-down"></i></button>
                <select disabled={busy} aria-label={'Capo for ' + it.title} title="Capo for this song in this setlist" value={it.capo || 0} onChange={e => run(() => slOps.setCapo(sl.id, user, it.id, e.target.value))} className="border border-gray-300 rounded p-1 text-[11px] font-bold bg-white w-14"><option value={0}>No capo</option>{[1,2,3,4,5,6,7,8,9,10,11].map(n => <option key={n} value={n}>Capo {n}</option>)}</select>
                <button disabled={busy} onClick={() => run(() => slOps.removeItem(sl.id, user, it.id))} className="p-1.5 hover:bg-red-100 text-red-700 rounded" aria-label={'Remove ' + it.title}><i className="fas fa-xmark"></i></button></>}
            </li>))}</ol>
          {canEdit && <div className="flex flex-wrap gap-2 items-center mb-4">
            <select value={pick} onChange={e => setPick(e.target.value)} aria-label="Song to add" className="flex-1 min-w-[10rem] border-2 border-gray-300 rounded p-2 text-sm">
              <option value="">Add a song from my library…</option>{addable.map(s => <option key={s.id} value={s.id}>{s.title || 'Untitled'}{s.artist ? ' – ' + s.artist : ''}</option>)}
            </select>
            <button disabled={busy || !pick} onClick={() => { const s = addable.find(x => x.id === pick); if (s) run(() => slOps.addSong(sl.id, user, s), 'Added'); setPick(''); }} className="px-3 py-2 bg-black text-white font-black text-[11px] uppercase rounded disabled:opacity-50">Add</button>
            {currentSong && !inList.has(currentSong.id) && <button disabled={busy} onClick={() => run(() => slOps.addSong(sl.id, user, currentSong), 'Added the open song')} className="px-3 py-2 border border-gray-300 hover:bg-gray-100 font-bold text-[11px] uppercase rounded">+ Open song</button>}
          </div>}
          {canEdit && <details className="mb-4 text-xs border border-gray-200 rounded p-2"><summary className="font-black uppercase text-[11px] text-gray-600 cursor-pointer">Build from a list of titles</summary>
            <textarea value={paste} onChange={e => setPaste(e.target.value)} aria-label="Paste song titles" rows={5} placeholder={'One title per line, in order, e.g.\n1. What\'s Going On\n2. Superstition'} className="w-full mt-2 border border-gray-300 rounded p-2 text-xs"></textarea>
            <button disabled={busy || !paste.trim()} onClick={() => run(async () => { const lines = paste.split(/\r?\n/).map(x => x.trim()).filter(Boolean); const miss = []; let added = 0; const seen = new Set(inList); for (const ln of lines) { const m = ccsMatchTitle(ln, librarySongs || []); if (!m) { miss.push(ln); continue; } if (seen.has(m.id)) continue; seen.add(m.id); await slOps.addSong(sl.id, user, m); added++; } setPaste(''); setPasteMiss(miss); return added; }, n => n + ' song' + (n === 1 ? '' : 's') + ' added')} className="mt-2 px-3 py-2 bg-black text-white font-black text-[11px] uppercase rounded disabled:opacity-50" data-testid="paste-go">Add matching songs</button>
            {pasteMiss.length > 0 && <div className="mt-2 text-amber-900 bg-amber-50 border border-amber-200 rounded p-2" role="status">Not found in your library: {pasteMiss.join('; ')}. Import those songs first, then paste again.</div>}
          </details>}
          <button disabled={busy || !((sl.items || []).length)} onClick={() => run(async () => { const songs = []; for (const it of sl.items) { const d = await ccsOps.getSong(it.songId); if (d && d.content) { try { songs.push(JSON.parse(d.content)); } catch (e) {} } } if (!songs.length) throw new Error('Nothing to export'); await ccsSaveFile((sl.title || 'Setlist').replace(/\s+/g, '_') + '.ccs', new Blob([ccsWrap('setlist', songs, { setlist: { title: sl.title } })], { type: 'application/json' })); return songs.length; }, n => 'Exported ' + n + ' songs')} className="mb-4 px-3 py-2 border border-gray-300 hover:bg-gray-100 font-bold text-[11px] uppercase rounded"><i className="fas fa-file-export mr-1"></i>Export setlist as .ccs</button>
          <div className="border-t-2 border-gray-100 pt-3 text-xs space-y-2">
            <div className="font-black uppercase text-[11px] text-gray-500">People</div>
            {Object.entries(sl.members || {}).map(([uid, m]) => (
              <div key={uid} className="flex items-center gap-2"><Avatar name={m.name || m.email || '?'} color={colorFor(uid)} size={22} /><span className="flex-1 truncate font-semibold">{m.name || m.email}{uid === user.uid ? ' (you)' : ''}</span><span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-gray-100 border border-gray-200">{ROLE_LABEL[m.role]}</span>
                {isOwner && uid !== user.uid && <button onClick={() => run(() => slOps.leave(sl.id, uid), 'Removed')} className="p-1 hover:bg-red-100 text-red-700 rounded" aria-label={'Remove ' + (m.name || 'member')}><i className="fas fa-xmark"></i></button>}</div>))}
            {isOwner && <>
              <label className="flex items-center gap-2">Anyone with the link (signed in):
                <select aria-label="Setlist link access" value={sl.linkRole || 'off'} onChange={e => run(() => slOps.setLinkRole(sl.id, e.target.value))} className="border-2 border-gray-300 rounded p-1 text-xs">
                  <option value="off">Cannot open</option><option value="viewer">Can view</option><option value="editor">Can edit</option></select></label>
              {(sl.linkRole && sl.linkRole !== 'off') && <div className="flex gap-2"><input readOnly value={link} aria-label="Setlist link" className="flex-1 border border-gray-300 rounded p-1.5 bg-gray-50 text-[11px]" onFocus={e => e.target.select()} /><button onClick={async () => onToast((await ccsCopyText(link)) ? 'Link copied' : 'Select the link and copy it')} className="px-3 bg-black text-white rounded font-black uppercase text-[11px]">Copy</button></div>}
              <button disabled={busy || Object.keys(sl.members || {}).length < 2} onClick={() => run(() => slOps.shareSongs(sl, user), r => r.shared ? `Gave access to ${r.shared} song share(s)` + (r.skipped ? `; ${r.skipped} song(s) belong to someone else` : '') : 'Everyone already has access' + (r.skipped ? `; ${r.skipped} song(s) belong to someone else` : ''))} className="px-3 py-1.5 border border-gray-300 hover:bg-gray-100 font-bold text-[11px] uppercase rounded">Give members access to my songs in this setlist</button>
              <p className="text-[10px] text-gray-500">Setlist members can only open songs they have access to. This button shares the songs you own; ask other owners to share theirs.</p>
              <button onClick={() => { if (confirm('Delete this setlist for everyone? The songs are not deleted.')) run(async () => { await slOps.remove(sl.id); if (activeId === sl.id) onActivate(null); setOpenId(null); }, 'Setlist deleted'); }} className="text-red-700 font-bold text-[11px] underline">Delete setlist</button></>}
            {!isOwner && <button onClick={() => run(async () => { await slOps.leave(sl.id, user.uid); if (activeId === sl.id) onActivate(null); setOpenId(null); }, 'Left the setlist')} className="text-red-700 font-bold text-[11px] underline">Leave this setlist</button>}
          </div>
        </ModalShell>
      );
    }

    // ======================================================================
    // v9.0 PDF chart import engine
    //  1. ccsPdfExtract  - reads text, rules and bar lines out of a PDF with pdf.js
    //  2. ccsPdfBuildSong - turns that into a chart (vector charts, text charts)
    //  3. ccsScanAnalyse  - finds systems and bars in scanned / handwritten pages
    // ======================================================================
    const CCS_PDFJS_VERSION = '6.2.108';
    const CCS_CDN = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@' + CCS_PDFJS_VERSION + '/build/';
    // Built with the Function constructor on purpose: the in-page Babel compiler rewrites a literal import() into require(), which does not exist in a browser.
    const ccsDynImport = u => (new Function('u', 'return import(u)'))(u);
    let ccsPdfJsPromise = null;
    const ccsB64Bytes = id => { const el = document.getElementById(id); if (!el) return null; const bin = atob(el.textContent.trim()); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
    // pdf.js and its worker are loaded as Blob URLs, so it works from a plain file, any host, and with a CDN (a cross-origin worker is not allowed directly).
    async function ccsPdfJsFrom(getMain, getWorker) {
      const main = await getMain(), worker = await getWorker();
      const mUrl = URL.createObjectURL(new Blob([main], { type: 'text/javascript' })), wUrl = URL.createObjectURL(new Blob([worker], { type: 'text/javascript' }));
      const mod = await ccsDynImport(mUrl);
      const lib = mod.getDocument ? mod : (mod.default || mod);
      lib.GlobalWorkerOptions.workerSrc = wUrl; return lib;
    }
    function ccsLoadPdfJs() {
      if (ccsPdfJsPromise) return ccsPdfJsPromise;
      ccsPdfJsPromise = (async () => {
        const errs = [];
        const fetchBuf = async u => { const r = await fetch(u); if (!r.ok) throw new Error('HTTP ' + r.status + ' for ' + u); return r.arrayBuffer(); };
        const tries = [
          () => ccsPdfJsFrom(() => { const m = ccsB64Bytes('ccs-pdfjs-main'); if (!m) throw new Error('no inline copy'); return m; }, () => ccsB64Bytes('ccs-pdfjs-worker')),
          () => ccsPdfJsFrom(() => fetchBuf(new URL('vendor/pdf.min.mjs', document.baseURI).href), () => fetchBuf(new URL('vendor/pdf.worker.min.mjs', document.baseURI).href)),
          () => ccsPdfJsFrom(() => fetchBuf(CCS_CDN + 'pdf.min.mjs'), () => fetchBuf(CCS_CDN + 'pdf.worker.min.mjs')),
          () => ccsPdfJsFrom(() => fetchBuf(CCS_CDN + '../legacy/build/pdf.min.mjs'), () => fetchBuf(CCS_CDN + '../legacy/build/pdf.worker.min.mjs')),
        ];
        for (const t of tries) { try { return await t(); } catch (e) { errs.push(String(e && e.message || e)); } }
        ccsPdfJsPromise = null; const e = new Error('pdfjs-load'); e.detail = errs.join(' | '); throw e;
      })();
      return ccsPdfJsPromise;
    }
    const ccsMul = (m, c) => [m[0] * c[0] + m[1] * c[2], m[0] * c[1] + m[1] * c[3], m[2] * c[0] + m[3] * c[2], m[2] * c[1] + m[3] * c[3], m[4] * c[0] + m[5] * c[2] + c[4], m[4] * c[1] + m[5] * c[3] + c[5]];

    // Notation programs (Cubase, Dorico, MuseScore...) draw flats/sharps as separate font glyphs and write the slash of slash chords as a space.
    function ccsFixEngraved(texts) {
      const ACC = { 0xe260: 'b', 0xed60: 'b', 0xe262: '#', 0xed62: '#', 0xe261: '', 0xed61: '' };
      const isAcc = t => t.s.length === 1 && ACC[t.s.charCodeAt(0)] !== undefined;
      if (!texts.some(t => /[-]/.test(t.s))) return;
      const drop = new Set();
      texts.forEach(a => { if (!isAcc(a)) return; drop.add(a); const sym = ACC[a.s.charCodeAt(0)]; if (!sym) return;
        let best = null, bd = 99; texts.forEach(t => { if (t === a || drop.has(t) || isAcc(t) || /[-]/.test(t.s) || t.font !== (best ? best.font : t.font) && false) return; const dx = Math.abs(t.x + t.w - a.x), dy = Math.abs(t.y - a.y); if (dx < 3.5 && dy < 12 && dx + dy < bd) { bd = dx + dy; best = t; } });
        if (best) { best.s += sym; best.w += a.w; return; }
        // accidental in the middle of a run such as "A C Bm7 G": put it after the token whose end is nearest
        let host = null, hd = 99; texts.forEach(t => { if (t === a || drop.has(t) || isAcc(t) || !/ /.test(t.s) || t.w <= 0) return; const r = (a.x - t.x) / t.w; if (r > 0 && r < 1 && Math.abs(t.y - a.y) < 12) { const d = Math.abs(t.y - a.y); if (d < hd) { hd = d; host = t; } } });
        if (host) { const r = (a.x - host.x) / host.w, n = host.s.length; let bi = -1, bd = 9; for (let i = 0; i < n; i++) { if (host.s[i] !== ' ' && (i + 1 >= n || host.s[i + 1] === ' ')) { const dd = Math.abs((i + 1) / n - r); if (dd < bd) { bd = dd; bi = i + 1; } } } if (bi > 0) host.s = host.s.slice(0, bi) + sym + host.s.slice(bi); } });
      for (let i = texts.length - 1; i >= 0; i--) if (drop.has(texts[i])) texts.splice(i, 1);
      const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }; const pc = n => ((PC[n[0]] + (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0)) + 12) % 12;
      const TONES = { '': [0, 4, 7], m: [0, 3, 7], min: [0, 3, 7], maj: [0, 4, 7], sus2: [0, 2, 7], sus4: [0, 5, 7], sus: [0, 5, 7], dim: [0, 3, 6], aug: [0, 4, 8] };
      const extra = [];
      texts.forEach(t => { if (!/^\S+( \S+)+$/.test(t.s)) return; const tok = t.s.split(' '); if (!tok.every(x => /^[A-G][#b]?(?:maj|min|dim|aug|sus|add|alt|m|M|b|#|\d|\(|\)|\+|-)*$/.test(x))) return; const out = [];
        for (let i = 0; i < tok.length; i++) { const m = tok[i].match(/^([A-G][#b]?)([A-Za-z0-9]*)$/); const nx = tok[i + 1];
          if (m && nx && /^[A-G][#b]?$/.test(nx) && TONES[m[2]] && TONES[m[2]].indexOf(((pc(nx) - pc(m[1])) + 12) % 12) >= 0) { out.push(tok[i] + '/' + nx); i++; } else out.push(tok[i]); }
        t.s = out.join(' '); if (out.length > 1) { const tot = t.s.length; let pos = 0; const base = { x: t.x, w: t.w }; out.forEach((tk, k) => { const part = { s: tk, x: base.x + base.w * pos / tot, y: t.y, w: base.w * tk.length / tot, h: t.h, font: t.font }; pos += tk.length + 1; if (k === 0) { t.s = part.s; t.w = part.w; } else extra.push(part); }); } });
      extra.forEach(e => texts.push(e));
    }
    async function ccsPdfExtractPage(pdfjs, page) {
      const vp = page.getViewport({ scale: 1 }); const W = vp.width, H = vp.height;
      const tc = await page.getTextContent();
      const texts = [];
      for (const it of tc.items) {
        if (!it.str || !it.str.trim()) continue;
        const p = vp.convertToViewportPoint(it.transform[4], it.transform[5]);
        const h = it.height || Math.hypot(it.transform[2], it.transform[3]);
        texts.push({ s: it.str, x: p[0], y: p[1], w: Math.abs(it.width || 0), h: Math.abs(h), font: it.fontName });
      }
      ccsFixEngraved(texts);
      const OPS = pdfjs.OPS; const ol = await page.getOperatorList();
      const view = vp.transform; // user space -> viewport
      let ctm = [1, 0, 0, 1, 0, 0]; const stack = []; let lw = 1; let pending = null;
      const hl = [], vl = [], blobs = []; let images = 0;
      const toV = (x, y) => { const u = [ctm[0] * x + ctm[2] * y + ctm[4], ctm[1] * x + ctm[3] * y + ctm[5]]; return [view[0] * u[0] + view[2] * u[1] + view[4], view[1] * u[0] + view[3] * u[1] + view[5]]; };
      const scale = () => Math.sqrt(Math.abs(ctm[0] * ctm[3] - ctm[1] * ctm[2])) * Math.sqrt(Math.abs(view[0] * view[3] - view[1] * view[2]));
      const decode = (args) => {
        const subs = []; let cur = null;
        if (typeof args[0] === 'number') {            // pdf.js 5+/6: [paintOp, flatData, minMax]
          const d = (Array.isArray(args[1]) && args[1].length === 1 && args[1][0] && typeof args[1][0] === 'object') ? args[1][0] : args[1]; let i = 0;
          while (i < d.length) {
            const op = d[i++];
            if (op === 0) { cur = [toV(d[i], d[i + 1])]; subs.push(cur); i += 2; }
            else if (op === 1) { if (!cur) { cur = []; subs.push(cur); } cur.push(toV(d[i], d[i + 1])); i += 2; }
            else if (op === 2) { if (cur) cur.push(toV(d[i + 4], d[i + 5])); i += 6; if (cur) cur.curve = true; }
            else if (op === 3) { if (cur) cur.push(toV(d[i + 2], d[i + 3])); i += 4; if (cur) cur.curve = true; }
            else if (op === 4) { if (cur && cur.length) cur.closed = true; }
            else break;
          }
          return { subs, paint: args[0] };
        }
        const ops = args[0], d = args[1]; let j = 0;
        for (const op of ops) {
          if (op === OPS.moveTo) { cur = [toV(d[j], d[j + 1])]; subs.push(cur); j += 2; }
          else if (op === OPS.lineTo) { if (!cur) { cur = []; subs.push(cur); } cur.push(toV(d[j], d[j + 1])); j += 2; }
          else if (op === OPS.curveTo) { if (cur) { cur.push(toV(d[j + 4], d[j + 5])); cur.curve = true; } j += 6; }
          else if (op === OPS.curveTo2 || op === OPS.curveTo3) { if (cur) { cur.push(toV(d[j + 2], d[j + 3])); cur.curve = true; } j += 4; }
          else if (op === OPS.rectangle) { const x = d[j], y = d[j + 1], w = d[j + 2], h = d[j + 3]; j += 4; cur = [toV(x, y), toV(x + w, y), toV(x + w, y + h), toV(x, y + h)]; cur.closed = true; subs.push(cur); }
          else if (op === OPS.closePath) { if (cur && cur.length) cur.closed = true; }
        }
        return { subs, paint: null };
      };
      const paintKind = (p) => (p === OPS.fill || p === OPS.eoFill) ? 'fill' : (p === OPS.stroke || p === OPS.closeStroke) ? 'stroke' : (p === OPS.fillStroke || p === OPS.eoFillStroke || p === OPS.closeFillStroke || p === OPS.closeEOFillStroke) ? 'both' : null;
      const emit = (path, kind) => {
        if (!kind) return; const sc = scale();
        for (const sp of path.subs) {
          if (sp.length < 2) continue;
          let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; sp.forEach(p => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); });
          const w = x1 - x0, h = y1 - y0;
          const isRect = !sp.curve && (sp.length === 4 || sp.length === 5) && sp.every((p, i, a) => { const q = a[(i + 1) % a.length]; return Math.abs(p[0] - q[0]) < 0.05 || Math.abs(p[1] - q[1]) < 0.05; });
          if (kind === 'fill' || kind === 'both') {
            if (isRect && h <= 2.8 && w >= 12) hl.push({ x0, x1, y: (y0 + y1) / 2, t: h });
            else if (isRect && w <= 5 && h >= 5) vl.push({ x: (x0 + x1) / 2, x0, x1, y0, y1, t: w });
            else if (w <= 5.5 && h <= 5.5 && w > 0.6 && h > 0.6) blobs.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, w, h });
          }
          if (kind === 'stroke' || kind === 'both') {
            const t = Math.max(0.3, lw * sc);
            for (let k = 0; k + 1 < sp.length + (sp.closed ? 1 : 0); k++) {
              const a = sp[k], b = sp[(k + 1) % sp.length];
              if (Math.abs(a[1] - b[1]) < 0.4 && Math.abs(a[0] - b[0]) >= 8) hl.push({ x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y: (a[1] + b[1]) / 2, t, stroke: true });
              else if (Math.abs(a[0] - b[0]) < 0.4 && Math.abs(a[1] - b[1]) >= 5) vl.push({ x: (a[0] + b[0]) / 2, x0: (a[0] + b[0]) / 2 - t / 2, x1: (a[0] + b[0]) / 2 + t / 2, y0: Math.min(a[1], b[1]), y1: Math.max(a[1], b[1]), t, stroke: true });
            }
          }
        }
      };
      for (let i = 0; i < ol.fnArray.length; i++) {
        const fn = ol.fnArray[i], a = ol.argsArray[i];
        if (fn === OPS.save) stack.push(ctm.slice());
        else if (fn === OPS.restore) { if (stack.length) ctm = stack.pop(); }
        else if (fn === OPS.transform) ctm = ccsMul(a, ctm);
        else if (fn === OPS.setLineWidth) lw = a[0];
        else if (fn === OPS.constructPath) {
          const path = decode(a);
          if (typeof a[0] === 'number') emit(path, paintKind(a[0])); else pending = path;
        } else if (pending && paintKind(fn)) { emit(pending, paintKind(fn)); pending = null; }
        else if (pending && fn === OPS.endPath) pending = null;
        else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject || fn === OPS.paintImageMaskXObject) images++;
      }
      return { w: W, h: H, texts, hl, vl, blobs, images };
    }
    async function ccsPdfExtract(data, onProgress) {
      const pdfjs = await ccsLoadPdfJs();
      const doc = await pdfjs.getDocument({ data: data instanceof Uint8Array ? data : new Uint8Array(data), useSystemFonts: false, isEvalSupported: false }).promise;
      const pages = []; const n = Math.min(doc.numPages, 40);
      for (let i = 1; i <= n; i++) {
        const page = await doc.getPage(i);
        const ex = await ccsPdfExtractPage(pdfjs, page); ex.index = i; ex.page = page; pages.push(ex);
        if (onProgress) onProgress(i, n);
      }
      return { pages, numPages: doc.numPages, doc };
    }

    // ---------------------------------------------------------------- chord text
    const CCS_ROOT_RE = /^([A-G])([#b♯♭]?)$/;
    const CCS_ACC = s => String(s).replace(/♯/g, '#').replace(/♭/g, 'b');
    function ccsCleanChord(raw) {
      let c = CCS_ACC(raw).replace(/\s+/g, '');
      c = c.replace(/m[△Δ∆]7?/g, 'mMaj7').replace(/[△Δ∆]7?/g, 'maj7').replace(/°7?/g, 'dim').replace(/ø7?/g, 'm7b5').replace(/−/g, '-');
      c = c.replace(/(\d)\/(\d{1,2})(?!\d)/g, '$1($2)');           // 7/11 is an extension, not a bass note
      c = c.replace(/[^A-Za-z0-9#()+\-\/.,%]/g, '');
      return c.slice(0, 16);
    }
    function ccsFindChords(texts, chordH) {
      const used = new Set(); const chords = [];
      const roots = texts.map((t, i) => ({ t, i })).filter(o => o.t.h >= chordH * 0.78 && /^[A-G][#b♯♭]?[A-Za-z0-9#♯♭△Δ∆°ø+\-\/()]*$/.test(o.t.s.trim()) && o.t.s.trim().length <= 10 && !/^(?:Coda|Bridge|Break|Fine|Add|Chorus|Bass|Drums|Gtr|Guitar|Dal|Da)$/i.test(o.t.s.trim()) || (o.t.h >= chordH * 0.78 && /^N\.?\s?C\.?$/i.test(o.t.s.trim())));
      roots.sort((a, b) => a.t.x - b.t.x);
      for (const r of roots) {
        let text = r.t.s.trim(); let end = r.t.x + r.t.w; used.add(r.i);
        const cand = texts.map((t, i) => ({ t, i })).filter(o => !used.has(o.i) && o.t.h < chordH * 0.78 + 0.01 && Math.abs(o.t.y - r.t.y) <= chordH * 0.75 && o.t.x >= end - 2.5 && o.t.x <= end + 7).sort((a, b) => a.t.x - b.t.x);
        let cur = cand[0], guard = 0;
        while (cur && guard++ < 6) {
          // a small piece that begins another chord root never belongs to this chord
          if (cur.t.h >= chordH * 0.78) break;
          text += cur.t.s.trim(); used.add(cur.i); end = cur.t.x + cur.t.w;
          cur = texts.map((t, i) => ({ t, i })).filter(o => !used.has(o.i) && o.t.h < chordH * 0.78 + 0.01 && Math.abs(o.t.y - r.t.y) <= chordH * 0.75 && o.t.x >= end - 2.5 && o.t.x <= end + 7).sort((a, b) => a.t.x - b.t.x)[0];
        }
        chords.push({ x: r.t.x, y: r.t.y, raw: text, text: ccsCleanChord(text), h: r.t.h });
      }
      return { chords, used };
    }

    // ---------------------------------------------------------------- page model
    const CCS_LABEL_WORDS = /^(intro|verse|chorus|bridge|outro|pre[\s-]?chorus|solo|interlude|tag|coda|turnaround|instrumental|vamp|break|refrain|ending|head|hook|v\d|c\d|ch\s?\d|pc\s?\d|pre\s?\d|horns?|gtr|guitar|keys|sax|bass|drums|music|living|that way)/i;
    const CCS_META_RE = /^(page\s*\d+|pg\.?\s*\d+|\d+\s*\/\s*\d+)$/i;
    const CCS_SUBTITLE_RE = /^(chord\s*chart|lead\s*sheet|rhythm\s*chart|chart|rhythm\s*section|score)$/i;
    function ccsFindStaves(pg) {
      const minW = Math.max(120, pg.w * 0.35);
      const lines = pg.hl.filter(l => l.x1 - l.x0 >= minW && l.t <= 2.8).sort((a, b) => a.y - b.y);
      const merged = [];
      for (const l of lines) { const last = merged[merged.length - 1]; if (last && Math.abs(last.y - l.y) < 0.6) { last.x0 = Math.min(last.x0, l.x0); last.x1 = Math.max(last.x1, l.x1); } else merged.push({ ...l }); }
      const staves = []; let i = 0;
      while (i + 4 < merged.length) {
        const g = merged.slice(i, i + 5); const sp = []; for (let k = 0; k < 4; k++) sp.push(g[k + 1].y - g[k].y);
        const avg = sp.reduce((a, b) => a + b, 0) / 4;
        if (avg > 2.5 && avg < 14 && Math.max(...sp) - Math.min(...sp) < 1.2 && Math.abs(g[0].x0 - g[4].x0) < 3) { staves.push({ top: g[0].y, bottom: g[4].y, x0: Math.min(...g.map(q => q.x0)), x1: Math.max(...g.map(q => q.x1)), space: avg }); i += 5; }
        else i++;
      }
      return staves;
    }
    function ccsBarlinesFor(pg, st) {
      const H = st.bottom - st.top; const tol = Math.max(2.5, st.space * 0.6);
      const bl = pg.vl.filter(v => v.y0 <= st.top + tol && v.y1 >= st.bottom - tol && (v.y1 - v.y0) <= H + st.space * 2.2 && v.x >= st.x0 - 3 && v.x <= st.x1 + 3 && v.y0 >= st.top - st.space * 2.2).sort((a, b) => a.x - b.x);
      const clusters = [];
      for (const v of bl) {
        const last = clusters[clusters.length - 1];
        if (last && v.x0 - last.x1 <= 8) { last.x1 = Math.max(last.x1, v.x1); last.n++; last.thick = last.thick || v.t >= 2.7; last.xs.push(v.x); }
        else clusters.push({ x0: v.x0, x1: v.x1, n: 1, thick: v.t >= 2.7, xs: [v.x] });
      }
      // engraved scores often have no barline at the left edge of a system: the first bar then starts at the staff edge
      if (clusters.length && clusters[0].x0 - st.x0 > st.space * 8) clusters.unshift({ x0: st.x0, x1: st.x0, n: 0, thick: false, xs: [st.x0], implicit: true });
      // repeat dots: small blobs (or dot glyphs) sitting beside a barline at staff-space heights
      const dots = pg.blobs.filter(b => b.y > st.top && b.y < st.bottom).concat(pg.texts.filter(t => /^[·•:.]$/.test(t.s.trim()) && t.y > st.top - 4 && t.y < st.bottom + 12).map(t => ({ x: t.x + t.w / 2, y: t.y - t.h * 0.3 })));
      clusters.forEach(c => {
        const left = dots.filter(d => d.x < c.x0 && c.x0 - d.x < st.space * 2.6);
        const right = dots.filter(d => d.x > c.x1 && d.x - c.x1 < st.space * 2.6);
        c.repeatEnd = left.length >= 2; c.repeatStart = right.length >= 2;
      });
      return clusters;
    }
    function ccsMedian(a) { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; }

    function ccsPdfBuildSong(pages, opts) {
      opts = opts || {}; const fresh = opts.fresh; const warnings = []; const report = { mode: 'vector', warnings, sections: [], credits: [] };
      // ---- which text is a chord? learn the chord size from lone roots such as "A", "F#"
      const allTexts = [];
      pages.forEach(pg => pg.texts.forEach(t => allTexts.push(t)));
      const hist = {}; allTexts.filter(t => CCS_ROOT_RE.test(t.s.trim())).forEach(t => { const k = Math.round(t.h); hist[k] = (hist[k] || 0) + 1; });
      let chordH = 0, best = 0; Object.keys(hist).forEach(k => { if (hist[k] > best || (hist[k] === best && +k > chordH)) { best = hist[k]; chordH = +k; } });
      pages.forEach(pg => { pg.staves = ccsFindStaves(pg); });
      const nStaves = pages.reduce((n, pg) => n + pg.staves.length, 0);
      if (best < 3 && nStaves === 0) return null;
      if (!chordH) { const hs = {}; allTexts.filter(t => /^[A-G][#b♯♭]?[a-z0-9]*$/.test(t.s.trim())).forEach(t => { const k = Math.round(t.h); hs[k] = (hs[k] || 0) + 1; }); chordH = +(Object.keys(hs).sort((a, b) => hs[b] - hs[a])[0] || 0); }
      if (!chordH) return null;
      const hasStaves = nStaves > 0;
      const song = fresh(); song.sections = [];
      // ---- header: title, tempo, credits
      const first = pages[0]; const firstTop = hasStaves ? Math.min(...first.staves.map(s => s.top)) : 9e9;
      const head = first.texts.filter(t => t.y < Math.min(firstTop - 20, first.h * 0.22)).filter(t => !CCS_META_RE.test(t.s.trim()));
      const heads = head.filter(t => t.h < chordH * 0.78 || !CCS_ROOT_RE.test(t.s.trim()));
      let tempo = null, key = null; const credits = []; let title = null;
      const tit = heads.slice().sort((a, b) => b.h - a.h)[0];
      heads.forEach(t => {
        const s = t.s.trim();
        let m;
        if ((m = s.match(/(?:tempo|bpm|♩\s*=|q\s*=|=)\s*[:=]?\s*(\d{2,3})/i)) || (m = s.match(/^(\d{2,3})\s*bpm$/i))) { tempo = tempo || m[1]; return; }
        if ((m = s.match(/^key\s*(?:of)?\s*[:=]?\s*([A-G][#b♯♭]?m?)\b/i))) { key = key || CCS_ACC(m[1]); return; }
        if (t === tit) { title = s; return; }
        if (CCS_SUBTITLE_RE.test(s)) return;
        if (/^(arr|arranged|arranger|composer|comp\.?|music|words|lyrics|written|by|transcri|lead sheet by)/i.test(s) || /^[A-Za-z .'\-]{3,40}$/.test(s) && t.y < (tit ? tit.y + 40 : 999) && t !== tit) credits.push(s);
      });
      if (title) song.title = title.replace(/\s+/g, ' ').slice(0, 80);
      else if (opts.fileName) song.title = ccsTitleFromFile(opts.fileName);
      report.credits = credits; if (credits.length) song.artist = credits.join('  •  ').slice(0, 120);
      if (tempo) song.tempo = String(Math.max(30, Math.min(300, +tempo)));
      report.tempo = tempo;
      if (!hasStaves) return ccsTextChartSong(pages, song, chordH, report, opts, key);

      // ---- systems, bars and chords
      const allIntervals = [];
      const systems = [];
      pages.forEach((pg, pi) => {
        const { chords, used } = ccsFindChords(pg.texts, chordH);
        pg.chords = chords; pg.used = used;
        pg.staves.forEach((st, si) => { st.clusters = ccsBarlinesFor(pg, st); for (let k = 0; k + 1 < st.clusters.length; k++) allIntervals.push(st.clusters[k + 1].x0 - st.clusters[k].x1); });
      });
      const medW = ccsMedian(allIntervals.filter(w => w > 40));
      // repeat-bar glyph: music-font glyph that appears alone in a bar (no chord text) - learnt from the document
      const glyphCount = {};
      pages.forEach(pg => pg.texts.forEach(t => { if (/^[-]+$/.test(t.s.replace(/\s/g, '')) && t.h >= 30) { const k = t.s.replace(/\s/g, ''); glyphCount[k] = (glyphCount[k] || 0) + 1; } }));
      pages.forEach((pg, pi) => {
        pg.staves.forEach((st, si) => {
          const cl = st.clusters; const bars = [];
          for (let k = 0; k + 1 < cl.length; k++) {
            const L = cl[k], R = cl[k + 1]; const w = R.x0 - L.x1;
            const inside = pg.chords.filter(c => c.x >= (L.x0 + L.x1) / 2 - 1 && c.x < (R.x0 + R.x1) / 2 - 1 && c.y < st.top + 6 && c.y > st.top - chordH * 3);
            if (w < medW * 0.35 && !inside.length) continue;
            if (w < 14) continue;
            bars.push({ L, R, cs: L.x1, ce: R.x0, chords: inside, page: pi, sys: si, st });
          }
          // music-font glyphs inside the bar: noteheads, rests, slashes, repeat signs. Their x positions are the real beat grid.
          bars.forEach(b => {
            const items = pg.texts.filter(t => /^[\uE000-\uF8FF\s]+$/.test(t.s) && t.s.trim() && t.h >= 30 && t.x >= b.cs - 1 && t.x < b.ce && t.y > st.top - 8 && t.y < st.bottom + 28);
            b.glyphs = items.map(t => t.s.replace(/\s/g, ''));
            const ons = [];
            items.forEach(t => { const ch = [...t.s].filter(c => c.trim()); if (ch.length >= 2 && ch.every(c => c === ch[0])) { const span = (t.w > 5 ? t.w : (b.ce - 6 - t.x)); for (let k = 0; k < ch.length; k++) ons.push(t.x + k * span / ch.length); } else ons.push(t.x); });
            ons.sort((a, c) => a - c); b.onsets = []; ons.forEach(x => { const l = b.onsets[b.onsets.length - 1]; if (l === undefined || x - l >= 2) b.onsets.push(x); });
          });
          systems.push({ page: pi, st, bars, num: null });
        });
      });
      // bar numbers (small italic numbers at the start of a system)
      systems.forEach(sy => {
        const pg = pages[sy.page]; const st = sy.st;
        const nums = pg.texts.filter(t => /^\d{1,4}$/.test(t.s.trim()) && t.h < chordH * 0.78 && t.x < st.x0 + (sy.bars[0] ? sy.bars[0].cs - st.x0 : 60) + 5 && t.y > st.top - 14 && t.y < st.bottom + 14 && t.x > st.x0 - 45);
        if (nums.length) sy.num = +nums.sort((a, b) => a.x - b.x)[0].s.trim();
      });
      // slot grid: offset between a bar line and a chord that starts on beat one
      const offs = []; systems.forEach(sy => sy.bars.forEach(b => { if (b.chords.length) offs.push(Math.min(...b.chords.map(c => c.x)) - b.cs); }));
      const pad = Math.min(14, ccsMedian(offs.filter(o => o < 16 && o > 0)) || 10);
      // ---- labels, annotations
      const labelItems = [];
      pages.forEach((pg, pi) => {
        const usedChord = pg.used;
        pg.texts.forEach((t, ti) => {
          if (usedChord.has(ti) || t === tit && pi === 0) return;
          const s = t.s.trim(); if (!s || CCS_META_RE.test(s)) return;
          if (pi === 0 && head.includes(t)) return;
          if (/^\d{1,4}$/.test(s) && t.h < chordH * 0.78) return;
          if (/^[-\s]+$/.test(s)) return;
          if (pg.chords.includes && 0) return;
          // placed above a staff?
          const below = pg.staves.filter(st => st.top > t.y - 4).sort((a, b) => a.top - b.top)[0];
          if (!below || below.top - t.y > 110) return;
          const underlined = pg.hl.some(l => l.y > t.y && l.y < t.y + 7 && l.x0 <= t.x + 3 && l.x1 >= t.x + Math.max(8, t.w) - 3 && l.x1 - l.x0 < t.w + 14);
          const boxed = pg.vl.some(v => v.x < t.x && t.x - v.x < 9 && v.y0 < t.y && v.y1 > t.y - t.h && v.y1 - v.y0 < 40) && pg.vl.some(v => v.x > t.x + t.w - 1 && v.x - (t.x + t.w) < 9 && v.y0 < t.y && v.y1 > t.y - t.h && v.y1 - v.y0 < 40);
          labelItems.push({ t, s, page: pi, staff: below, underlined, boxed, kind: null });
        });
      });
      // merge neighbouring words of the same label (e.g. "Pc" + "1")
      labelItems.sort((a, b) => a.page - b.page || a.t.y - b.t.y || a.t.x - b.t.x);
      const merged = [];
      labelItems.forEach(li => { const p = merged[merged.length - 1]; if (p && p.page === li.page && Math.abs(p.t.y - li.t.y) < 2 && li.t.x - (p.t.x + p.t.w) < 8 && li.t.x >= p.t.x && !(p.boxed !== li.boxed)) { p.s += ' ' + li.s; p.t = { ...p.t, w: li.t.x + li.t.w - p.t.x }; } else merged.push(li); });
      merged.forEach(li => {
        const s = li.s;
        if (/^(x\s?\d+|\d+\s?x|repeat\s+\d+)/i.test(s) || /^(\d+\.|\d(st|nd|rd))(\s|$)/.test(s) || /^(d\.?\s?[sc]\.?|al\s|to\s|coda|segno|fine|rit|accel|a tempo|fermata|stop|sustain|hits?|break|tacet|loop)/i.test(s)) li.kind = 'note';
        else if (li.underlined || li.boxed || CCS_LABEL_WORDS.test(s)) li.kind = 'label';
        else li.kind = (li.t.h >= 11 && li.t.x < li.staff.x0 + 70) ? 'label' : 'note';
      });
      // ---- build bars -> slots
      const eighthsOf = ts => { const [n, d] = String(ts || '4/4').split('/').map(Number); return d === 8 ? n : n * 2; };
      const eighths = eighthsOf(song.timeSignature);
      const repeatGlyph = Object.keys(glyphCount).filter(k => k.length === 1).sort((a, b) => glyphCount[a] - glyphCount[b])[0];
      const built = []; // flat {bar, page, sys, idx}
      let lowConf = 0;
      systems.forEach(sy => {
        sy.bars.forEach((b, bi) => {
          const first = b.onsets.length ? b.onsets[0] : b.cs + pad;
          const span = Math.max(10, b.ce - first - 5);
          const slotsRaw = b.chords.slice().sort((a, c) => a.x - c.x).map(c => {
            let xo = c.x;
            if (b.onsets.length) { let bd = 1e9; b.onsets.forEach(o => { const d = Math.abs(c.x + 3 - o); if (d < bd) { bd = d; xo = o; } }); }
            const g = Math.max(0, Math.min(eighths - 1, Math.round(((xo - first) / span) * eighths)));
            return { g, text: c.text };
          });
          let slots;
          if (!slotsRaw.length) slots = [(b.glyphs.some(g => g.includes('') || (repeatGlyph && g === repeatGlyph && b.chords.length === 0 && !b.glyphs.some(q => q.length > 1))) ? '%' : '')];
          else {
            // two chords landing on the same eighth: push the later one forward
            for (let i = 1; i < slotsRaw.length; i++) if (slotsRaw[i].g <= slotsRaw[i - 1].g) { slotsRaw[i].g = Math.min(eighths - 1, slotsRaw[i - 1].g + 1); }
            const gs = slotsRaw.map(s => s.g); let N = 8;
            if (eighths === 8) { if (gs.every(g => g === 0)) N = 1; else if (gs.every(g => g % 4 === 0)) N = 2; else if (gs.every(g => g % 2 === 0)) N = 4; }
            slots = Array(N).fill('');
            slotsRaw.forEach(s => { const idx = Math.min(N - 1, Math.round(s.g * N / 8 * (8 / eighths))); if (!slots[idx]) slots[idx] = s.text; else { let j = idx + 1; while (j < N && slots[j]) j++; if (j < N) slots[j] = s.text; } });
          }
          const L = b.L, R = b.R;
          const last = bi === sy.bars.length - 1;
          const bar = { leftBar: L.repeatStart ? '|:' : ((L.n >= 2 || L.thick) && bi >= 0 ? '||' : '|'), rightBar: R.repeatEnd ? ':|' : (last ? '|' : ''), slots };
          built.push({ bar, page: sy.page, sys: sy, bi, b });
        });
      });
      if (!built.length) return null;
      // ---- sections from labels
      const starts = new Map(); // built index -> name
      merged.filter(li => li.kind === 'label').forEach(li => {
        const sy = systems.find(s => s.page === li.page && s.st === li.staff); if (!sy || !sy.bars.length) return;
        const idxInSys = sy.bars.reduce((acc, b, i) => (b.cs <= li.t.x + 8 ? i : acc), 0);
        const gi = built.findIndex(x => x.sys === sy && x.bi === idxInSys); if (gi >= 0) starts.set(gi, li.s.replace(/\s+/g, ' ').slice(0, 40));
      });
      // notes -> top text of the bar below them; "x2"/"repeat N" become repeat counts
      merged.filter(li => li.kind === 'note').forEach(li => {
        const sy = systems.find(s => s.page === li.page && s.st === li.staff); if (!sy || !sy.bars.length) return;
        const idxInSys = sy.bars.reduce((acc, b, i) => (b.cs <= li.t.x + 6 ? i : acc), 0);
        const gi = built.findIndex(x => x.sys === sy && x.bi === idxInSys); if (gi < 0) return;
        const bar = built[gi].bar; const s = li.s.replace(/\s+/g, ' ').trim();
        bar.topText = bar.topText ? (bar.topText + ' ' + s).slice(0, 40) : s.slice(0, 40);
        const m = s.match(/^x\s?(\d+)$|^(\d+)\s?x$|^repeat\s+(\d+)/i);
        if (m) { const nrep = +(m[1] || m[2] || m[3]); if (nrep >= 2 && nrep <= 99) { bar.repeatCount = nrep; } }
      });
      // ---- sections & lines
      let secs = []; let curSec = null; let secNo = 0;
      built.forEach((x, gi) => {
        if (starts.has(gi) || !curSec) { secNo++; curSec = { id: Date.now() + secNo, name: starts.get(gi) || (gi === 0 ? 'Intro' : 'Section ' + secNo), bars: [], sysList: [] }; secs.push(curSec); }
        curSec.bars.push(x);
      });
      secs.forEach(sec => {
        const bySys = []; sec.bars.forEach(x => { const l = bySys[bySys.length - 1]; if (l && l.sys === x.sys) l.bars.push(x.bar); else bySys.push({ sys: x.sys, bars: [x.bar] }); });
        sec.lines = [];
        bySys.forEach(g => { const n = g.bars.length; const lines = Math.ceil(n / 4); const per = Math.ceil(n / lines); for (let i = 0; i < n; i += per) sec.lines.push(g.bars.slice(i, i + per).map((bar, j, arr) => ({ ...bar, rightBar: (j === arr.length - 1) ? (bar.rightBar === ':|' ? ':|' : '|') : (bar.rightBar === ':|' ? ':|' : '') }))); });
      });
      song.sections = secs.map(s => ({ id: s.id, name: s.name, lines: s.lines }));
      // an end-repeat with a repeat count: only the bar that has the :| keeps repeatCount
      song.sections.forEach(s => s.lines.forEach(l => l.forEach(b => { if (b.repeatCount && b.rightBar !== ':|') { b.topText = b.topText || ('x' + b.repeatCount); delete b.repeatCount; } })));
      const firstBar = song.sections[0].lines[0][0]; firstBar.timeSignature = song.timeSignature = '4/4';
      song.barsPerLine = 4;
      // ---- key guess
      song.key = key || ccsGuessKey(song);
      // ---- report
      report.title = song.title; report.key = song.key; report.barCount = built.length;
      report.sections = song.sections.map(s => ({ name: s.name, bars: s.lines.reduce((n, l) => n + l.length, 0) }));
      report.chordCount = built.reduce((n, x) => n + x.bar.slots.filter(Boolean).length, 0);
      // bar-number cross check
      let counted = 0, mism = 0;
      systems.forEach(sy => { if (sy.num != null && sy.bars.length) { if (sy.num !== counted + 1) { mism++; if (mism <= 3) warnings.push(`PDF bar number ${sy.num} (page ${sy.page + 1}) does not match my count ${counted + 1}; check around there.`); } } counted += sy.bars.length; });
      if (mism > 3) warnings.push(`${mism - 3} more bar-number mismatches.`);
      if (!tempo) warnings.push('No tempo found. Set it in the header.');
      if (!credits.length) warnings.push('No arranger / composer line found.');
      if (!key) warnings.push('Key is a guess from the chords.');
      warnings.push('Time signature assumed 4/4 (not readable from the PDF).');
      report.mode = 'vector';
      return { song, report };
    }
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
    // charts that are only text (no staves): chords on lines, optional | bar lines, section words
    function ccsTextChartSong(pages, song, chordH, report, opts, key) {
      report.mode = 'text'; const warnings = report.warnings;
      const lines = [];
      pages.forEach((pg, pi) => {
        const { chords } = ccsFindChords(pg.texts, chordH);
        const rows = [];
        chords.sort((a, b) => a.y - b.y || a.x - b.x).forEach(c => { const r = rows[rows.length - 1]; if (r && Math.abs(r.y - c.y) < chordH * 0.6) r.items.push(c); else rows.push({ y: c.y, items: [c], page: pi }); });
        pg.texts.forEach(t => { const s = t.s.trim(); if (CCS_LABEL_WORDS.test(s) && s.length < 30 && t.h < chordH * 0.9 + 6 && !CCS_ROOT_RE.test(s)) rows.push({ y: t.y, label: s, page: pi, items: [] }); });
        rows.sort((a, b) => a.y - b.y).forEach(r => lines.push(r));
      });
      if (!lines.some(l => l.items.length)) return null;
      let sec = null, n = 0; song.sections = [];
      const newSec = name => { n++; sec = { id: Date.now() + n, name: (name || 'Section ' + n).slice(0, 40), lines: [] }; song.sections.push(sec); };
      lines.forEach(r => {
        if (r.label) { newSec(r.label.replace(/[\[\]:]/g, '')); return; }
        if (!sec) newSec('Intro');
        const bars = r.items.map(c => ({ leftBar: '|', rightBar: '', slots: [c.text] }));
        for (let i = 0; i < bars.length; i += 4) { const chunk = bars.slice(i, i + 4); chunk.forEach((b, j) => { b.rightBar = j === chunk.length - 1 ? '|' : ''; }); sec.lines.push(chunk); }
      });
      song.sections = song.sections.filter(s => s.lines.length);
      if (!song.sections.length) return null;
      song.sections[0].lines[0][0].timeSignature = '4/4'; song.barsPerLine = 4; song.key = key || ccsGuessKey(song);
      report.title = song.title; report.key = song.key; report.barCount = song.sections.reduce((a, s) => a + s.lines.reduce((x, l) => x + l.length, 0), 0);
      report.sections = song.sections.map(s => ({ name: s.name, bars: s.lines.reduce((x, l) => x + l.length, 0) }));
      report.chordCount = report.barCount;
      warnings.push('This PDF has no staff lines, so each chord became one bar. Adjust bar lengths where needed.');
      return { song, report };
    }

    // ---------------------------------------------------------------- scanned / handwritten pages
    // img = { data: RGBA bytes, width, height }. Finds 5-line staves and the bar lines across them.
    function ccsScanAnalyse(img) {
      const { data, width: W, height: H } = img;
      const gray = new Uint8Array(W * H); for (let i = 0, j = 0; i < data.length; i += 4, j++) gray[j] = (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) | 0;
      const rowFrac = new Float32Array(H); const x0 = Math.floor(W * 0.05), x1 = Math.floor(W * 0.95);
      for (let y = 0; y < H; y++) { let c = 0; for (let x = x0; x < x1; x++) if (gray[y * W + x] < 235) c++; rowFrac[y] = c / (x1 - x0); }
      const groups = []; for (let y = 0; y < H; y++) if (rowFrac[y] > 0.55) { const g = groups[groups.length - 1]; if (g && y - g[g.length - 1] <= 2) g.push(y); else groups.push([y]); }
      const ys = groups.map(g => g.reduce((a, b) => a + b, 0) / g.length);
      const staves = []; let i = 0;
      while (i + 4 < ys.length) { const sp = [1, 2, 3, 4].map(k => ys[i + k] - ys[i + k - 1]); const avg = sp.reduce((a, b) => a + b, 0) / 4; if (avg > H * 0.006 && Math.max(...sp) - Math.min(...sp) < avg * 0.45 && avg < H * 0.05) { staves.push({ top: ys[i], bottom: ys[i + 4], space: avg }); i += 5; } else i++; }
      const systems = staves.map(st => {
        const t = Math.round(st.top + st.space * 0.5), b = Math.round(st.bottom - st.space * 0.5); const hgt = Math.max(1, b - t);
        const col = new Float32Array(W);
        for (let x = 0; x < W; x++) { let c = 0; for (let y = t; y < b; y++) if (gray[y * W + x] < 120) c++; col[x] = c / hgt; }
        const cand = []; for (let x = 0; x < W; x++) if (col[x] > 0.8) cand.push(x);
        const cl = []; cand.forEach(x => { const l = cl[cl.length - 1]; if (l && x - l[l.length - 1] <= 3) l.push(x); else cl.push([x]); });
        let lines = cl.filter(c => c.length >= Math.max(3, W * 0.0025)).map(c => ({ x: c.reduce((a, q) => a + q, 0) / c.length, w: c.length }));
        // margin ink = a hand-written label sits left of the first bar line
        const firstX = lines.length ? lines[0].x : W * 0.1; let ink = 0;
        for (let y = Math.max(0, t - st.space); y < Math.min(H, b + st.space); y++) for (let x = Math.floor(W * 0.01); x < firstX - 6; x++) if (gray[y * W + x] < 110) ink++;
        // ruled lines at the margin do not count: remove 5 staff-line rows worth of dark pixels
        return { top: st.top, bottom: st.bottom, space: st.space, lines, margin: ink };
      });
      return { width: W, height: H, systems };
    }
    function ccsScanSong(pagesScan, song, opts) {
      const report = { mode: 'scan', warnings: [], sections: [], credits: [] };
      const marginVals = []; pagesScan.forEach(p => p.systems.forEach(s => marginVals.push(s.margin)));
      const medMargin = ccsMedian(marginVals);
      const thr = Math.max(250, Math.min(...marginVals.filter(v => v > 0).concat([1e9])) * 0 + (Math.max(...marginVals, 1) * 0.12));
      const secs = []; let sec = null, n = 0;
      pagesScan.forEach((p, pi) => p.systems.forEach((s, si) => {
        // bars between neighbouring bar lines (double lines at the ends count once)
        const xs = []; s.lines.forEach(l => { const last = xs[xs.length - 1]; if (last && l.x - last.x < p.width * 0.03) last.merged = true, last.x2 = l.x; else xs.push({ x: l.x, x2: l.x }); });
        const nb = Math.max(0, xs.length - 1); if (!nb) return;
        const label = s.margin > thr;
        if (label || !sec) { n++; sec = { id: Date.now() + n, name: 'Section ' + n, lines: [], page: pi + 1 }; secs.push(sec); }
        const bars = []; for (let k = 0; k < nb; k++) bars.push({ leftBar: (k === 0 && xs[0].merged) ? '||' : '|', rightBar: '', slots: [''] });
        const lines = Math.ceil(nb / 4), per = Math.ceil(nb / lines);
        for (let i = 0; i < nb; i += per) { const ch = bars.slice(i, i + per).map(b => ({ ...b })); ch[ch.length - 1].rightBar = '|'; sec.lines.push(ch); }
      }));
      song.sections = secs.map(s => ({ id: s.id, name: s.name, lines: s.lines })).filter(s => s.lines.length);
      if (!song.sections.length) return null;
      song.sections[0].lines[0][0].timeSignature = '4/4'; song.barsPerLine = 4;
      report.barCount = song.sections.reduce((a, s) => a + s.lines.reduce((x, l) => x + l.length, 0), 0);
      report.sections = song.sections.map(s => ({ name: s.name, bars: s.lines.reduce((x, l) => x + l.length, 0) }));
      report.title = song.title; report.chordCount = 0;
      report.warnings.push('This PDF is a scan or handwriting, so chords cannot be read from it. I built the bars and sections; the original pages stay open next to the chart so you can type the chords in.');
      report.warnings.push('Section names are placeholders. Rename them from the pages shown.');
      return { song, report };
    }

    // ======================================================================
    // v9.11 MusicXML import (.musicxml / .xml / compressed .mxl)
    // ======================================================================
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

    // ================= v9.0 PDF import: orchestration + UI =================
    async function ccsRenderPdfPage(page, maxW, quality) {
      const vp0 = page.getViewport({ scale: 1 }); const scale = Math.min(3, maxW / vp0.width);
      const vp = page.getViewport({ scale }); const cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
      const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      return { cv, ctx, url: quality ? cv.toDataURL('image/jpeg', quality) : null };
    }
    async function ccsImportPdfFile(file, fresh, onProgress) {
      const buf = new Uint8Array(await file.arrayBuffer());
      const head = String.fromCharCode.apply(null, buf.slice(0, 5)); if (head !== '%PDF-') throw new Error('not-pdf');
      onProgress && onProgress('Reading PDF…', 0);
      const ex = await ccsPdfExtract(buf, (i, n) => onProgress && onProgress('Reading page ' + i + ' of ' + n, i / n * 0.6));
      let res = null;
      try { res = ccsPdfBuildSong(ex.pages, { fresh, fileName: file.name }); } catch (e) { console.warn('vector import failed', e); res = null; }
      const n = Math.min(ex.pages.length, 12); const refs = []; const canv = [];
      const needScan = !res;
      for (let i = 0; i < n; i++) {
        onProgress && onProgress(needScan ? 'Analysing page ' + (i + 1) : 'Preparing page ' + (i + 1), 0.6 + 0.4 * (i / n));
        const r = await ccsRenderPdfPage(ex.pages[i].page, needScan ? 1800 : 900, 0.72);
        refs.push(r.url);
        if (needScan) { const id = r.ctx.getImageData(0, 0, r.cv.width, r.cv.height); ex.pages[i].scan = ccsScanAnalyse({ data: id.data, width: id.width, height: id.height }); canv.push({ w: r.cv.width, h: r.cv.height, cv: r.cv }); }
      }
      if (needScan) {
        const song = fresh(); song.sections = []; song.title = ccsTitleFromFile(file.name);
        const scans = ex.pages.slice(0, n).map(p => p.scan);
        if (scans.some(s => s.systems.length)) { try { res = await ccsOcrBuild(scans, canv, file.name, fresh, (l, p) => onProgress && onProgress(l, p)); } catch (e) { console.warn('pdf ocr', e); res = null; } }
        if (!res) res = ccsScanSong(scans, song, {});
      }
      if (!res) throw new Error('nothing-found');
      res.refPages = refs; res.fileName = file.name; res.pageCount = ex.numPages;
      return res;
    }

    // ================= v9.11 AI scan reading (optional, uses the person's own Anthropic API key) =================
    const CCS_AI_MODELS = { sonnet: 'claude-sonnet-5-5', haiku: 'claude-haiku-5-5' };
    function ccsAiGet() { try { return { key: localStorage.getItem('ccs_ai_key') || '', model: localStorage.getItem('ccs_ai_model') || 'sonnet' }; } catch (e) { return { key: '', model: 'sonnet' }; } }
    function ccsAiSet(key, model) { try { if (key !== null) { if (key) localStorage.setItem('ccs_ai_key', key.trim()); else localStorage.removeItem('ccs_ai_key'); } if (model) localStorage.setItem('ccs_ai_model', model); } catch (e) {} }
    const CCS_AI_PROMPT = 'You are reading a scanned or photographed chord chart (a lead sheet with chord symbols above bars, possibly handwritten). Return ONLY one JSON object, no commentary, with this shape: {"title":string,"composer":string|null,"arranger":string|null,"tempo":number|null,"timeSignature":string|null,"key":string|null,"sections":[{"name":string,"bars":[{"chords":[string],"repeatStart":boolean,"repeatEnd":boolean,"ending":string|null}]}]}. Rules: keep every bar in reading order across all pages and systems, one entry per bar, including empty bars (chords: []). A bar with two chords lists both in order. Write chords in plain ASCII exactly as written: C, Am7, F#m7b5, Bb, Cmaj7, B7(b9), Esus4, G/B, Dm9, A7alt (use maj7 for the triangle, m for minus, dim for the circle). If a bar says % or sim. repeat the previous bar chords. Section names are the labels such as Intro, Verse, Chorus, Bridge, Solo, Outro (use "Section 1" etc. only if none is shown; start a new section at each label). repeatStart/repeatEnd are true where repeat signs are drawn; ending is "1" or "2" for first/second endings. Never invent chords that are not on the page; if a chord is unreadable write "?" for it.';
    function ccsAiToSong(j, fresh, fileName) {
      const song = fresh(); const secsIn = Array.isArray(j.sections) ? j.sections : [];
      song.title = String(j.title || '').trim() || ccsTitleFromFile(fileName);
      song.artist = [j.composer && String(j.composer), j.arranger && ('Arr. ' + j.arranger)].filter(Boolean).join(' / ');
      if (j.tempo && +j.tempo >= 30 && +j.tempo <= 320) song.tempo = Math.round(+j.tempo);
      if (j.key) song.key = String(j.key).trim().slice(0, 8);
      const ts = /^\d{1,2}\/\d{1,2}$/.test(String(j.timeSignature || '')) ? j.timeSignature : '4/4';
      let n = 0, chordCount = 0, barCount = 0, unclear = 0; const out = []; const rep = [];
      secsIn.forEach((s, si) => {
        const bars = (Array.isArray(s.bars) ? s.bars : []).slice(0, 400).map(b => {
          let ch = (Array.isArray(b && b.chords) ? b.chords : []).map(c => String(c).trim().slice(0, 14));
          ch.forEach(c => { if (c) { chordCount++; if (c.includes('?')) unclear++; } });
          const len = ch.length <= 1 ? 1 : ch.length === 2 ? 2 : ch.length <= 4 ? 4 : 8; while (ch.length < len) ch.push(''); ch = ch.slice(0, 8);
          const bar = { leftBar: b && b.repeatStart ? '|:' : '|', rightBar: b && b.repeatEnd ? ':|' : '', slots: ch.length ? ch : [''] };
          if (b && b.ending) bar.topText = String(b.ending).slice(0, 3) + '.'; return bar;
        });
        if (!bars.length) return; n++;
        const lines = []; const nl = Math.ceil(bars.length / 4), per = Math.ceil(bars.length / nl);
        for (let i = 0; i < bars.length; i += per) { const l = bars.slice(i, i + per); if (!l[l.length - 1].rightBar) l[l.length - 1].rightBar = '|'; lines.push(l); }
        out.push({ id: Date.now() + n, name: String(s.name || ('Section ' + (si + 1))).slice(0, 40), lines }); rep.push({ name: out[out.length - 1].name, bars: bars.length }); barCount += bars.length;
      });
      if (!out.length) return null;
      out[0].lines[0][0].timeSignature = ts; song.sections = out; song.barsPerLine = 4;
      const warnings = ['These chords were read by Claude from the picture of the page. It is usually very good, but always check each chord against the original page shown beside the chart.'];
      if (unclear) warnings.push(unclear + ' chord(s) could not be read and are marked "?". Fix them from the original.');
      return { song, report: { mode: 'ai', warnings, sections: rep, credits: [], barCount, chordCount, title: song.title } };
    }
    async function ccsAiBuild(refPages, fresh, fileName, onProgress) {
      const cfg = ccsAiGet(); if (!cfg.key) throw new Error('no-key');
      const content = []; refPages.slice(0, 6).forEach(u => { const m = /^data:(image\/[a-z]+);base64,(.+)$/.exec(u); if (m) content.push({ type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } }); });
      if (!content.length) throw new Error('no-image'); content.push({ type: 'text', text: CCS_AI_PROMPT });
      onProgress && onProgress('Asking Claude to read the chart…', 0.3);
      let r; try { r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': cfg.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify({ model: CCS_AI_MODELS[cfg.model] || CCS_AI_MODELS.sonnet, max_tokens: 12000, messages: [{ role: 'user', content }] }) }); }
      catch (e) { throw new Error('network'); }
      if (r.status === 401 || r.status === 403) throw new Error('key'); if (r.status === 429) throw new Error('rate'); if (!r.ok) throw new Error('http' + r.status);
      const data = await r.json(); const txt = (data.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
      const a = txt.indexOf('{'), b = txt.lastIndexOf('}'); if (a < 0 || b < a) throw new Error('parse');
      let j; try { j = JSON.parse(txt.slice(a, b + 1)); } catch (e) { throw new Error('parse'); }
      const res = ccsAiToSong(j, fresh, fileName); if (!res) throw new Error('empty'); return res;
    }
    function ccsAiErrText(e) { const m = (e && e.message) || ''; return m === 'key' ? 'Anthropic rejected the key. Check that you pasted the whole key and that the account has credit.' : m === 'network' ? 'Could not reach Anthropic. Check your internet connection.' : m === 'rate' ? 'Too many requests right now. Wait a minute and try again.' : m === 'parse' || m === 'empty' ? 'Claude replied, but the answer could not be turned into a chart. Try again.' : 'The AI reading failed (' + m + '). Nothing was changed.'; }
    function AiReadPanel({ res, aiError, onAi }) {
      const [cfg, setCfg] = useState(ccsAiGet()); const [keyIn, setKeyIn] = useState(''); const [edit, setEdit] = useState(!ccsAiGet().key);
      const pages = (res && res.refPages) ? res.refPages.length : 0;
      return <div className="mt-3 p-3 border-2 border-indigo-200 bg-indigo-50 rounded text-[12px]" data-testid="ai-panel">
        <div className="font-black text-indigo-900 mb-1"><i className="fas fa-wand-magic-sparkles mr-1"></i>Read again with AI (Claude)</div>
        <p className="text-indigo-900/80 mb-2">Fills the chords and section names, including from handwriting. This sends the page picture{pages > 1 ? 's' : ''} to Anthropic using your own API key. Typical cost is a few cents per chart.</p>
        {aiError && <div className="mb-2 text-red-700 font-bold" role="alert">{aiError}</div>}
        {edit ? <div className="space-y-2">
          <PwInput autoComplete="off" value={keyIn} onChange={e => setKeyIn(e.target.value)} placeholder="Paste your Anthropic API key (sk-ant-…)" aria-label="Anthropic API key" className="w-full border border-indigo-300 rounded p-2 text-xs" />
          <div className="text-[10px] text-indigo-900/70">The key stays in this browser only and is sent to Anthropic only when you press the button. Use a key with a spending limit. Get one at console.anthropic.com.</div>
        </div> : <div className="flex items-center gap-2 text-[11px]"><span className="font-bold">Key saved on this device.</span><button className="underline" onClick={() => setEdit(true)}>Change</button><button className="underline text-red-700" onClick={() => { ccsAiSet('', null); setCfg(ccsAiGet()); setEdit(true); }}>Remove</button></div>}
        <div className="flex items-center gap-2 mt-2">
          <select aria-label="AI model" value={cfg.model} onChange={e => { ccsAiSet(null, e.target.value); setCfg(ccsAiGet()); }} className="border border-indigo-300 rounded p-1.5 text-[11px] bg-white"><option value="sonnet">Sonnet 5.5 · best (about 5¢)</option><option value="haiku">Haiku 5.5 · cheapest (under 1¢)</option></select>
          <button onClick={() => { if (edit && keyIn.trim()) { ccsAiSet(keyIn.trim(), null); setKeyIn(''); setEdit(false); } if (!ccsAiGet().key) return; onAi(res); }} disabled={edit && !keyIn.trim() && !ccsAiGet().key} className="ml-auto px-3 py-2 bg-indigo-700 text-white font-black uppercase text-[11px] rounded disabled:opacity-50" data-testid="ai-go">Read with AI</button>
        </div>
      </div>;
    }

    // ================= v9.11 chords from notes, MIDI import, .ccs format, bulk import =================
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
    // Guitar Pro 7/8 (.gp = zip with Content/score.gpif)
    async function ccsGpToXml(buf) {
      if (buf.length > 4 && buf[0] === 0x50 && buf[1] === 0x4b) { const d = await ccsUnzipEntry(buf, es => es.find(e => /(^|\/)score\.gpif$/i.test(e.name))); return new TextDecoder().decode(d); }
      const head = new TextDecoder('latin1').decode(buf.subarray(0, 24));
      if (/^BCFZ|^BCFS/.test(head)) throw new Error('gp-old');
      if (/FICHIER GUITAR PRO|FICHIER GUITAR/i.test(head)) throw new Error('gp-old');
      if (/^\s*</.test(head)) return new TextDecoder().decode(buf);
      throw new Error('gp-old');
    }
    function ccsGpSong(xml, fresh, fileName) {
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      if (doc.getElementsByTagName('parsererror').length || !doc.getElementsByTagName('GPIF').length) throw new Error('gp-invalid');
      const tx = (el, t) => { const x = el && Array.from(el.children).find(c => c.nodeName === t); return x ? x.textContent.replace(/\s+/g, ' ').trim() : ''; };
      const byId = (tag, withId) => { const o = {}; Array.from(doc.getElementsByTagName(tag)).forEach(e => { const id = e.getAttribute('id'); if (id !== null) o[id] = e; }); return o; };
      const barsById = byId('Bar'), voicesById = byId('Voice'), beatsById = byId('Beat'), rhythmsById = byId('Rhythm'), notesById = byId('Note');
      const score = doc.getElementsByTagName('Score')[0]; const title = tx(score, 'Title'); const artist = tx(score, 'Artist') || tx(score, 'Music') || tx(score, 'WordsAndMusic') || tx(score, 'Words');
      const tracks = Array.from(doc.getElementsByTagName('Track')).filter(t => t.getAttribute('id') !== null);
      const chordNames = tracks.map(tr => { const map = {}; Array.from(tr.getElementsByTagName('Item')).forEach(it => { const prop = it.parentNode && it.parentNode.parentNode; const pn = prop && prop.getAttribute && prop.getAttribute('name'); if (pn !== 'DiagramCollection' && pn !== 'ChordCollection') return; const id = it.getAttribute('id'); let nm = (it.getAttribute('name') || '').trim(); if (!nm) nm = ccsGpChordFromDef(it.getElementsByTagName('Chord')[0]); if (nm && !map[id]) map[id] = nm; }); return map; });
      const NV = { Whole: 4, Half: 2, Quarter: 1, Eighth: 0.5, '16th': 0.25, '32nd': 0.125, '64th': 0.0625, '128th': 0.03125 };
      const rhyQ = id => { const r = rhythmsById[id]; if (!r) return 1; let d = NV[tx(r, 'NoteValue')] || 1; const dot = r.getElementsByTagName('AugmentationDot')[0]; if (dot) { const c = +dot.getAttribute('count') || 1; d *= 2 - Math.pow(0.5, c); } const tu = r.getElementsByTagName('PrimaryTuplet')[0]; if (tu) { const n = +tu.getAttribute('num'), dn = +tu.getAttribute('den'); if (n && dn) d *= dn / n; } return d; };
      const mbs = Array.from(doc.getElementsByTagName('MasterBar')); if (!mbs.length) throw new Error('nothing-found');
      let overflowBars = 0; const bqs = []; { let cn = 4, cd = 4; mbs.forEach(mb => { const tm = tx(mb, 'Time').match(/(\d+)\s*\/\s*(\d+)/); if (tm) { cn = +tm[1]; cd = +tm[2]; } bqs.push(cn * 4 / cd); }); }
      // bar content per track
      const info = tracks.map((tr, ti) => { let chordBeats = 0; const per = mbs.map((mb, bi) => {
        const ids = tx(mb, 'Bars').split(' '); const bar = barsById[ids[ti]]; const out = { chords: [], notes: [], labels: [] }; if (!bar) return out;
        const bqb = bqs[bi]; tx(bar, 'Voices').split(' ').forEach(vid => { const v = voicesById[vid]; if (!v) return; let pos = 0; const vch = [];
          tx(v, 'Beats').split(' ').forEach(bid => { const bt = beatsById[bid]; if (!bt) return; const dur = rhyQ((bt.getElementsByTagName('Rhythm')[0] || { getAttribute: () => null }).getAttribute('ref'));
            const cref = tx(bt, 'Chord'); if (cref !== '' && chordNames[ti][cref]) { vch.push({ q: pos, text: chordNames[ti][cref] }); chordBeats++; }
            const ft = tx(bt, 'FreeText'); if (ft) out.labels.push(ft);
            const nids = tx(bt, 'Notes'); if (nids) nids.split(' ').forEach(nid => { const n = notesById[nid]; if (!n) return; if (n.getElementsByTagName('Tie')[0] && n.getElementsByTagName('Tie')[0].getAttribute('destination') === 'true') return; const mp = Array.from(n.getElementsByTagName('Property')).find(p => p.getAttribute('name') === 'Midi'); const num = mp && +tx(mp, 'Number'); if (num) out.notes.push({ t0: pos, t1: pos + dur, midi: num }); });
            pos += dur; });
          if (vch.length && pos > bqb + 1e-6) { const n = vch.length; let step = bqb / n; if (step >= 1) step = Math.floor(step); vch.forEach((c, i) => { c.q = i * step; }); overflowBars++; }
          vch.forEach(c => out.chords.push(c)); });
        return out; }); return { per, chordBeats, drum: /drum|percussion/i.test(tx(tr.getElementsByTagName('InstrumentSet')[0], 'Type') || tx(tr, 'Name')) }; });
      let main = -1, best = 0; info.forEach((t, i) => { if (t.chordBeats > best) { best = t.chordBeats; main = i; } });
      const warnings = []; const fromNotes = main < 0;
      if (fromNotes) warnings.push('This Guitar Pro file has no chord names. Chords were worked out from the notes: good for simple harmony, so check each bar.');
      let curNum = 4, curDen = 4; const bars = []; let pendingLeft = null; let labelBars = 0;
      mbs.forEach((mb, bi) => {
        const tm = tx(mb, 'Time').match(/(\d+)\s*\/\s*(\d+)/); if (tm) { curNum = +tm[1]; curDen = +tm[2]; }
        const bq = curNum * 4 / curDen; const b = { bq, num: curNum, den: curDen, hs: [] };
        const rep = mb.getElementsByTagName('Repeat')[0]; b.leftBar = pendingLeft || '|'; pendingLeft = null;
        if (rep) { if (rep.getAttribute('start') === 'true') b.leftBar = '|:'; if (rep.getAttribute('end') === 'true') { b.rightBar = ':|'; const c = +rep.getAttribute('count'); if (c > 2) b.repeatCount = c; } }
        if (mb.getElementsByTagName('DoubleBar')[0] && !b.rightBar) pendingLeft = '||';
        const ae = tx(mb, 'AlternateEndings'); if (ae) b.topText = ae.split(/\s+/).join('/') + '.';
        const sc = mb.getElementsByTagName('Section')[0]; if (sc) { const t = tx(sc, 'Text') || tx(sc, 'Letter'); if (t) b.label = t.slice(0, 30); }
        if (!fromNotes) { const c = info[main].per[bi]; b.hs = c.chords.filter(x => x.q < bq - 1e-6).sort((x, y) => x.q - y.q); if (!b.label) { const lb = c.labels.find(l => l.length <= 30 && /[A-Za-z]/.test(l)); if (lb) b.label = lb; } }
        else { const notes = []; info.forEach(t => { if (!t.drum) t.per[bi].notes.forEach(n => notes.push(n)); }); b.hs = ccsBarChords(notes, bq, curDen, curNum).map(h => ({ q: h.q, text: h.text })); if (!b.label) { for (const t of info) { const lb = t.per[bi].labels.find(l => l.length <= 30 && /[A-Za-z]/.test(l)); if (lb) { b.label = lb; break; } } } }
        if (b.label) labelBars++; bars.push(b);
      });
      if (overflowBars) warnings.push('In ' + overflowBars + ' bar(s) the note lengths in the file do not add up to the bar, so I spread the chords evenly across those bars. Check where each chord falls.');
      if (!labelBars) warnings.push('No section names (Intro, Verse…) were found in this file, so everything is in one section. You can add section names in the editor.');
      // trim leading empty bars (count-in) but keep a labelled pickup
      let first = 0; while (first < bars.length - 1 && !bars[first].hs.length && !bars[first].label) first++;
      if (first >= 2) bars.splice(0, first - 1);
      const tp = Array.from(doc.getElementsByTagName('Automation')).find(a => tx(a, 'Type') === 'Tempo'); const tempo = tp ? parseFloat(tx(tp, 'Value')) : null;
      const k = mbs[0].getElementsByTagName('Key')[0]; const ac = k ? +tx(k, 'AccidentalCount') : 0; const key = (k && ac) ? ccsXmlKeyName(ac, tx(k, 'Mode')) : null;
      const r = ccsBuildFromBars({ fresh, title: title || ccsTitleFromFile(fileName), artist, bars, tempo, key, warnings, mode: 'gp' });
      return r;
    }
    function ccsGpChordFromDef(c) {
      if (!c) return ''; const q = (el, t) => Array.from(el.children).find(x => x.nodeName === t);
      const nm = el => { if (!el) return ''; const a = el.getAttribute('accidental'); return el.getAttribute('step') + (a === 'Flat' ? 'b' : a === 'Sharp' ? '#' : ''); };
      const deg = {}; Array.from(c.children).forEach(d => { if (d.nodeName === 'Degree') deg[d.getAttribute('interval')] = d.getAttribute('alteration'); });
      let ext = ''; if (deg.Third === 'Minor') ext += 'm'; if (!deg.Third) { if (deg.Second) ext += 'sus2'; else if (deg.Fourth) ext += 'sus4'; }
      if (deg.Seventh === 'Minor') ext += '7'; else if (deg.Seventh === 'Major') ext += 'maj7';
      const root = nm(q(c, 'KeyNote')), bass = nm(q(c, 'BassNote')); return root + ext + (bass && bass !== root ? '/' + bass : '');
    }
    // ---------- v9.11: practice audio (files kept on this device, links synced with the song) ----------
    const CCS_AUDIO_MAX = 120 * 1024 * 1024;
    function ccsAudioDb() { return new Promise((res, rej) => { try { const r = indexedDB.open('ccs_audio_v1', 1); r.onupgradeneeded = () => { r.result.createObjectStore('files'); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }); }
    async function ccsAudioPut(id, blob) { const db = await ccsAudioDb(); return new Promise((res, rej) => { const tx = db.transaction('files', 'readwrite'); tx.objectStore('files').put(blob, id); tx.oncomplete = () => res(true); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error || new Error('quota')); }); }
    async function ccsAudioGet(id) { try { const db = await ccsAudioDb(); return await new Promise((res, rej) => { const q = db.transaction('files').objectStore('files').get(id); q.onsuccess = () => res(q.result || null); q.onerror = () => rej(q.error); }); } catch (e) { return null; } }
    async function ccsAudioDel(id) { try { const db = await ccsAudioDb(); await new Promise(res => { const tx = db.transaction('files', 'readwrite'); tx.objectStore('files').delete(id); tx.oncomplete = res; tx.onerror = res; }); } catch (e) {} }
    function ccsFmtTime(s) { if (!isFinite(s) || s < 0) s = 0; const m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + String(r).padStart(2, '0'); }
    // Uncompressed AIFF / AIFC(sowt) -> WAV so browsers that cannot play AIFF (Chrome, Firefox, Android) still can.
    function ccsAiffToWav(buf) {
      const dv = new DataView(buf); const tag = o => String.fromCharCode(dv.getUint8(o), dv.getUint8(o + 1), dv.getUint8(o + 2), dv.getUint8(o + 3));
      if (buf.byteLength < 54 || tag(0) !== 'FORM') throw new Error('aiff-invalid'); const form = tag(8);
      let p = 12, ch = 0, frames = 0, bits = 0, rate = 44100, comp = 'NONE', ss = null;
      while (p + 8 <= dv.byteLength) { const id = tag(p), sz = dv.getUint32(p + 4), d = p + 8;
        if (id === 'COMM') { ch = dv.getInt16(d); frames = dv.getUint32(d + 2); bits = dv.getInt16(d + 6); const exp = dv.getUint16(d + 8) & 0x7fff, hi = dv.getUint32(d + 10), lo = dv.getUint32(d + 14); rate = Math.round((hi * 4294967296 + lo) * Math.pow(2, exp - 16383 - 63)); if (form === 'AIFC' && sz >= 22) comp = tag(d + 18); }
        else if (id === 'SSND') { const off = dv.getUint32(d); ss = { start: d + 8 + off, len: Math.max(0, Math.min(sz - 8 - off, dv.byteLength - (d + 8 + off))) }; }
        p = d + sz + (sz & 1); }
      if (!ch || !ss || !rate) throw new Error('aiff-invalid'); if (comp !== 'NONE' && comp !== 'sowt') throw new Error('aiff-compressed');
      if ([8, 16, 24, 32].indexOf(bits) < 0) throw new Error('aiff-bits'); const bps = bits / 8, little = comp === 'sowt'; const n = Math.floor(ss.len / bps);
      const out = new Uint8Array(44 + n * bps); const o = new DataView(out.buffer); const w = (a, s) => { for (let i = 0; i < 4; i++) out[a + i] = s.charCodeAt(i); };
      w(0, 'RIFF'); o.setUint32(4, 36 + n * bps, true); w(8, 'WAVE'); w(12, 'fmt '); o.setUint32(16, 16, true); o.setUint16(20, 1, true); o.setUint16(22, ch, true); o.setUint32(24, rate, true); o.setUint32(28, rate * ch * bps, true); o.setUint16(32, ch * bps, true); o.setUint16(34, bits, true); w(36, 'data'); o.setUint32(40, n * bps, true);
      const src = new Uint8Array(buf, ss.start, n * bps);
      if (bps === 1) { for (let i = 0; i < n; i++) out[44 + i] = (src[i] + 128) & 255; }
      else if (little) out.set(src, 44);
      else { for (let i = 0; i < n; i++) for (let b = 0; b < bps; b++) out[44 + i * bps + b] = src[i * bps + bps - 1 - b]; }
      return new Blob([out], { type: 'audio/wav' });
    }
    function ccsAudioLink(raw) {
      let u = String(raw || '').trim(); if (!/^https?:\/\/\S+$/i.test(u)) return null; let m;
      if ((m = u.match(/(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/i))) return { kind: 'yt', id: m[1], url: u };
      if (/(spotify\.com|music\.apple\.com|soundcloud\.com|deezer\.com|tidal\.com|amazon\.[a-z.]+\/music|bandcamp\.com)/i.test(u)) return { kind: 'blocked' };
      if (/dropbox\.com/i.test(u)) { u = u.replace(/^https?:\/\/(www\.)?dropbox\.com/i, 'https://dl.dropboxusercontent.com').replace(/([?&])dl=\d&?/i, '$1').replace(/[?&]$/, ''); }
      else if ((m = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/i)) || (m = u.match(/drive\.google\.com\/open\?id=([\w-]+)/i))) u = 'https://drive.google.com/uc?export=download&id=' + m[1];
      return { kind: 'direct', url: u };
    }
    function ccsLoadYt() {
      if (window.__ccsYt) return window.__ccsYt;
      window.__ccsYt = new Promise((res, rej) => {
        if (window.YT && window.YT.Player) return res(window.YT);
        const prev = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { try { prev && prev(); } catch (e) {} res(window.YT); };
        const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { window.__ccsYt = null; rej(new Error('yt-load')); }; document.head.appendChild(s);
        setTimeout(() => { if (!(window.YT && window.YT.Player)) { window.__ccsYt = null; rej(new Error('yt-timeout')); } }, 12000);
      }); return window.__ccsYt;
    }
    function ccsAudioOn() { try { return localStorage.getItem('ccs_audio_on') !== '0'; } catch (e) { return true; } }
    // ---------- v9.11: pitch, BPM, downbeat, count-in, follow-the-chart ----------
    function ccsEncodeWav(ab) {
      const ch = ab.numberOfChannels, n = ab.length, bps = 2; const out = new Uint8Array(44 + n * ch * bps); const o = new DataView(out.buffer); const w = (a, s) => { for (let i = 0; i < 4; i++) out[a + i] = s.charCodeAt(i); };
      w(0, 'RIFF'); o.setUint32(4, 36 + n * ch * bps, true); w(8, 'WAVE'); w(12, 'fmt '); o.setUint32(16, 16, true); o.setUint16(20, 1, true); o.setUint16(22, ch, true); o.setUint32(24, ab.sampleRate, true); o.setUint32(28, ab.sampleRate * ch * bps, true); o.setUint16(32, ch * bps, true); o.setUint16(34, 16, true); w(36, 'data'); o.setUint32(40, n * ch * bps, true);
      const data = []; for (let c = 0; c < ch; c++) data.push(ab.getChannelData(c)); let p = 44;
      for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, data[c][i])); o.setInt16(p, v < 0 ? v * 32768 : v * 32767, true); p += 2; }
      return new Blob([out], { type: 'audio/wav' });
    }
    // Pitch shift by resampling (pitch and speed move together); the player then plays it back with native pitch-preserving time-stretch to put the tempo back.
    async function ccsPitchRender(blob, semis) {
      const AC = window.AudioContext || window.webkitAudioContext; const ctx = new AC(); let ab;
      try { ab = await ctx.decodeAudioData(await blob.arrayBuffer()); } finally { try { ctx.close(); } catch (e) {} }
      if (ab.duration > 20 * 60) throw new Error('too-long');
      const pr = Math.pow(2, semis / 12); const len = Math.max(1, Math.ceil(ab.length / pr)); const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const off = new OAC(ab.numberOfChannels, len, ab.sampleRate); const src = off.createBufferSource(); src.buffer = ab; src.playbackRate.value = pr; src.connect(off.destination); src.start(0);
      const out = await off.startRendering(); return ccsEncodeWav(out);
    }
    function ccsCountCfg() { try { const o = JSON.parse(localStorage.getItem('ccs_countin') || 'null'); if (o && typeof o === 'object') return { on: !!o.on, beats: o.beats === 'auto' ? 'auto' : Math.max(1, Math.min(8, +o.beats || 4)), when: o.when === 'always' ? 'always' : 'start' }; } catch (e) {} return { on: false, beats: 'auto', when: 'start' }; }
    function ccsBeatsOf(ts) { const m = String(ts || '4/4').match(/(\d+)\s*\/\s*(\d+)/); if (!m) return 4; const n = +m[1], d = +m[2]; return (d === 8 && n % 3 === 0 && n >= 6) ? n / 3 : n; }
    // ---------- v9.11: waveform edit mode ----------
    function ccsAnalyseBuffer(ab) {
      const sr = ab.sampleRate, n = ab.length, ch = ab.numberOfChannels; const mono = new Float32Array(n); for (let c = 0; c < ch; c++) { const d = ab.getChannelData(c); for (let i = 0; i < n; i++) mono[i] += d[i] / ch; }
      const colDur = 0.005, spc = Math.max(1, Math.round(sr * colDur)); const cols = Math.ceil(n / spc); const mn = new Float32Array(cols), mx = new Float32Array(cols);
      for (let c = 0; c < cols; c++) { let lo = 1, hi = -1; const e = Math.min(n, (c + 1) * spc); for (let i = c * spc; i < e; i++) { const v = mono[i]; if (v < lo) lo = v; if (v > hi) hi = v; } mn[c] = lo > hi ? 0 : lo; mx[c] = hi < lo ? 0 : hi; }
      // onsets: energy of the high-passed signal, positive flux, peak picking
      const hop = Math.max(64, Math.round(sr * 0.0058)); const fr = Math.floor(n / hop); const env = new Float32Array(fr);
      for (let f = 0; f < fr; f++) { let s = 0; const a = f * hop; for (let i = a + 1; i < a + hop; i++) { const d = mono[i] - mono[i - 1]; s += d * d; } env[f] = Math.log(1 + 1000 * Math.sqrt(s / hop)); }
      const flux = new Float32Array(fr); let mean = 0; for (let f = 1; f < fr; f++) { flux[f] = Math.max(0, env[f] - Math.max(env[f - 1], f > 1 ? env[f - 2] : 0)); mean += flux[f]; } mean /= Math.max(1, fr);
      let sd = 0; for (let f = 1; f < fr; f++) sd += (flux[f] - mean) * (flux[f] - mean); sd = Math.sqrt(sd / Math.max(1, fr)); const thr = mean + 1.2 * sd;
      const picks = []; const minGap = Math.round(0.07 / (hop / sr));
      for (let f = 2; f < fr - 2; f++) { if (flux[f] < thr || flux[f] < 0.05) continue; let isMax = true; for (let k = -3; k <= 3; k++) { const g = f + k; if (g >= 0 && g < fr && flux[g] > flux[f]) { isMax = false; break; } } if (!isMax) continue; if (picks.length && f - picks[picks.length - 1].f < minGap) { if (flux[f] > picks[picks.length - 1].v) picks[picks.length - 1] = { f, v: flux[f] }; continue; } picks.push({ f, v: flux[f] }); }
      const top = picks.reduce((m, p) => Math.max(m, p.v), 0) || 1;
      // refine each onset to the first clear rise in the raw signal inside the frame before it
      const onsets = picks.map(p => { const a = Math.max(1, (p.f - 1) * hop), b = Math.min(n - 1, (p.f + 1) * hop); let pk = 0; for (let i = a; i < b; i++) pk = Math.max(pk, Math.abs(mono[i])); let t = p.f * hop; for (let i = a; i < b; i++) if (Math.abs(mono[i]) > pk * 0.25) { t = i; break; } return { t: t / sr, s: p.v / top }; });
      return { colDur, mn, mx, dur: ab.duration, onsets };
    }
    function ccsEstimateBpm(onsets) {
      const strong = onsets.filter(o => o.s > 0.25); if (strong.length < 4) return null; const bins = new Float32Array(2400); // 0.1 bpm bins from 60 to 300
      for (let i = 0; i < strong.length; i++) for (let j = i + 1; j < strong.length && strong[j].t - strong[i].t < 2.5; j++) { let b = 60 / (strong[j].t - strong[i].t); const w = strong[i].s * strong[j].s; while (b < 70) b *= 2; while (b > 180) b /= 2; const k = Math.round((b - 60) * 10); for (let d = -4; d <= 4; d++) if (k + d >= 0 && k + d < bins.length) bins[k + d] += w * (1 - Math.abs(d) / 5); }
      let bi = 0; for (let k = 1; k < bins.length; k++) if (bins[k] > bins[bi]) bi = k; if (bins[bi] <= 0) return null; return Math.round(((bi / 10) + 60) * 10) / 10;
    }
    async function ccsDecodeForEdit(track) {
      let blob = null;
      if (track.kind === 'file') { blob = await ccsAudioGet(track.id); if (!blob) throw new Error('missing'); const aiff = /\.(aiff?|aifc)$/i.test(track.name || '') || /aiff/i.test(blob.type || ''); if (aiff) { let can = ''; try { can = new Audio().canPlayType('audio/aiff') || new Audio().canPlayType('audio/x-aiff'); } catch (e) {} if (!can) blob = ccsAiffToWav(await blob.arrayBuffer()); } }
      else { const L = ccsAudioLink(track.url); if (!L || L.kind !== 'direct') throw new Error('nolink'); const r = await fetch(L.url); blob = await r.blob(); }
      const AC = window.AudioContext || window.webkitAudioContext; const ctx = new AC(); try { const ab = await ctx.decodeAudioData(await blob.arrayBuffer()); if (ab.duration > 20 * 60) throw new Error('too-long'); return ccsAnalyseBuffer(ab); } finally { try { ctx.close(); } catch (e) {} }
    }
    function WaveEditor({ track, tBpm, start, endT, beats, effRate, playing, getCur, seek, onPlay, onStop, patchTrack, readOnly, onClose }) {
      const [an, setAn] = useState(null); const [err, setErr] = useState(''); const [pps, setPps] = useState(120); const [view0, setView0] = useState(-1);
      const [snap, setSnap] = useState(true); const [click, setClick] = useState(false); const [live, setLive] = useState(null); const [est, setEst] = useState(null); const [w, setW] = useState(600);
      const cv = useRef(null); const box = useRef(null); const drag = useRef(null); const acRef = useRef(null); const sched = useRef({ k: -1e9, last: 0 });
      const st = live != null ? live : start; const bl = tBpm ? 60 / tBpm : 0; const H = 230;
      useEffect(() => { let dead = false; ccsDecodeForEdit(track).then(a => { if (!dead) setAn(a); }).catch(e => { if (!dead) setErr(e.message === 'missing' ? 'This audio file is not stored on this device. Add the same file here first.' : e.message === 'nolink' ? 'The waveform needs the audio as a file, or a direct link that allows it. YouTube links cannot be shown as a waveform.' : e.message === 'too-long' ? 'This recording is too long to show (over 20 minutes).' : 'This audio could not be read for the waveform. Try adding it as WAV or MP3.'); }); return () => { dead = true; }; }, [track.id]);
      useEffect(() => { const el = box.current; if (!el) return; const f = () => setW(Math.max(280, Math.floor(el.clientWidth))); f(); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, [an]);
      const draw = useCallback(() => {
        const c = cv.current; if (!c || !an) return; const dpr = window.devicePixelRatio || 1; if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(H * dpr); } const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.fillStyle = '#111827'; g.fillRect(0, 0, w, H); const top = 22, mid = top + (H - top) / 2, hh = (H - top) / 2 - 4;
        // waveform (display time d = audio time - start)
        for (let x = 0; x < w; x++) { const d = view0 + x / pps, a = d + st; if (a < 0 || a > an.dur) continue; const c0 = Math.floor(a / an.colDur), c1 = Math.max(c0 + 1, Math.floor((a + 1 / pps) / an.colDur)); let lo = 1, hi = -1; for (let k = c0; k < c1 && k < an.mn.length; k++) { if (an.mn[k] < lo) lo = an.mn[k]; if (an.mx[k] > hi) hi = an.mx[k]; } if (lo > hi) continue; g.fillStyle = d < 0 ? '#6b7280' : '#38bdf8'; g.fillRect(x, mid - hi * hh, 1, Math.max(1, (hi - lo) * hh)); }
        // beat grid
        g.font = '10px sans-serif'; if (bl) { const k0 = Math.floor(view0 / bl), k1 = Math.ceil((view0 + w / pps) / bl); const dense = bl * pps < 14; for (let k = k0; k <= k1; k++) { const x = (k * bl - view0) * pps; const bar = k % beats === 0; if (dense && !bar) continue; g.strokeStyle = bar ? (k === 0 ? '#f59e0b' : 'rgba(255,255,255,.55)') : 'rgba(255,255,255,.18)'; g.lineWidth = k === 0 ? 2 : bar ? 1.5 : 1; g.beginPath(); g.moveTo(x, bar ? 0 : top); g.lineTo(x, H); g.stroke(); if (bar && k >= 0) { g.fillStyle = k === 0 ? '#f59e0b' : '#e5e7eb'; g.fillText(String(Math.round(k / beats) + 1), x + 3, 12); } } }
        else { g.strokeStyle = '#f59e0b'; g.lineWidth = 2; const x = -view0 * pps; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
        // transients
        an.onsets.forEach(o => { const x = (o.t - st - view0) * pps; if (x < -4 || x > w + 4) return; g.strokeStyle = o.s > 0.55 ? '#fbbf24' : 'rgba(251,191,36,.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, top); g.lineTo(x, o.s > 0.55 ? H : top + 34); g.stroke(); g.fillStyle = '#fbbf24'; g.beginPath(); g.moveTo(x - 3, top); g.lineTo(x + 3, top); g.lineTo(x, top + 6); g.fill(); });
        if (endT) { const x = (endT - st - view0) * pps; g.strokeStyle = '#ef4444'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); g.fillStyle = '#ef4444'; g.fillText('end', x + 3, 24); }
        const cur = getCur(); const px = (cur - st - view0) * pps; g.strokeStyle = '#f87171'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px, 0); g.lineTo(px, H); g.stroke();
      }, [an, w, pps, view0, st, bl, beats, endT]);
      useEffect(() => { let raf = 0; const loop = () => { draw(); raf = requestAnimationFrame(loop); }; if (playing) loop(); else draw(); return () => cancelAnimationFrame(raf); }, [draw, playing]);
      useEffect(() => { if (!playing) return; const iv = setInterval(() => { const px = (getCur() - st - view0) * pps; if (px > w * 0.92 || px < 0) setView0(getCur() - st - (w * 0.08) / pps); }, 200); return () => clearInterval(iv); }, [playing, st, view0, pps, w]);
      // click on every beat while playing, so the grid can be checked by ear
      useEffect(() => { if (!playing || !click || !bl) return; sched.current = { k: -1e9, last: getCur() }; const iv = setInterval(() => { try { const AC = window.AudioContext || window.webkitAudioContext; if (!acRef.current) acRef.current = new AC(); const ac = acRef.current; if (ac.resume) ac.resume(); const cur = getCur(); if (cur < sched.current.last - 0.05) sched.current.k = -1e9; sched.current.last = cur;
          let k = Math.ceil((cur - st) / bl - 1e-6); if (sched.current.k >= k) k = sched.current.k + 1; for (; ; k++) { const bt = st + k * bl; if (bt - cur > 0.14) break; if (bt < cur - 0.01) continue; const at = ac.currentTime + Math.max(0, (bt - cur) / (effRate || 1)); const o = ac.createOscillator(), gn = ac.createGain(); o.frequency.value = (k % beats === 0) ? 1700 : 1150; o.connect(gn); gn.connect(ac.destination); gn.gain.setValueAtTime(0.0001, at); gn.gain.exponentialRampToValueAtTime(0.5, at + 0.003); gn.gain.exponentialRampToValueAtTime(0.0001, at + 0.05); o.start(at); o.stop(at + 0.07); sched.current.k = k; } } catch (e) {} }, 25); return () => clearInterval(iv); }, [playing, click, bl, st, beats, effRate]);
      useEffect(() => () => { try { acRef.current && acRef.current.close(); } catch (e) {} }, []);
      useEffect(() => { if (an && view0 === -1) setView0(-Math.min(1, 80 / pps)); }, [an]);
      const snapStart = (ns) => {
        if (!snap || !an) return ns; const win = Math.max(0.03, 14 / pps); let best = null;
        an.onsets.forEach(o => { if (o.s < 0.3) return; const d = o.t - ns; const g = bl ? Math.round(d / bl) * bl : 0; const dist = Math.abs(d - g); if (Math.abs(o.t - ns - view0) > w / pps * 1.5 + 4 && Math.abs(d) > 4) return; if (dist < win && (!best || dist < best.dist)) best = { dist, t: o.t, g }; });
        return best ? best.t - best.g : ns;
      };
      const down = e => { if (readOnly) return; const r = cv.current.getBoundingClientRect(); const x = e.clientX - r.left; const ex = endT ? (endT - st - view0) * pps : null; drag.current = { x0: e.clientX, st0: st, moved: false, end: ex != null && Math.abs(x - ex) < 10, endT0: endT, rx: x }; try { cv.current.setPointerCapture(e.pointerId); } catch (x2) {} };
      const move = e => { const d = drag.current; if (!d) return; const dx = e.clientX - d.x0; if (Math.abs(dx) > 3) d.moved = true; if (!d.moved) return; if (d.end) { patchTrack(track.id, { end: Math.max(0.1, +(d.endT0 + dx / pps).toFixed(3)) }); return; } const ns = Math.max(0, d.st0 - dx / pps); setLive(+snapStart(ns).toFixed(4)); };
      const up = e => { const d = drag.current; drag.current = null; if (!d) return; if (!d.moved) { const r = cv.current.getBoundingClientRect(); const dt = view0 + (e.clientX - r.left) / pps; seek(Math.max(0, dt + st)); return; } if (!d.end && live != null) { patchTrack(track.id, { start: live }); } setLive(null); };
      const nudge = dt => { const ns = Math.max(0, +(st + dt).toFixed(4)); patchTrack(track.id, { start: ns }); };
      const detect = () => { const b = ccsEstimateBpm(an.onsets); if (!b) { setEst(0); return; } setEst(b); };
      const first = an ? an.onsets.find(o => o.s >= 0.4) : null; const fmt = t => { const m = Math.floor(t / 60), s = (t % 60).toFixed(2); return m + ':' + (s < 10 ? '0' : '') + s; };
      const sm = "px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/25 text-[11px] font-bold disabled:opacity-30";
      return ReactDOM.createPortal(
        <div data-testid="wave-editor" role="dialog" aria-label="Edit waveform" className="fixed inset-0 z-[150] bg-gray-950 text-white flex flex-col">
          <div className="flex items-center gap-2 px-3 py-2 border-b border-white/15 text-[11px]">
            <i className="fas fa-wave-square text-amber-300"></i><span className="font-black uppercase">Edit waveform</span><span className="truncate text-gray-400">{track.name}</span>
            <button data-testid="wave-close" onClick={onClose} className="ml-auto px-3 py-1.5 rounded bg-amber-400 text-black font-black">Done</button>
          </div>
          {err && <div className="m-3 p-3 rounded bg-red-500/20 border border-red-400/50 text-xs">{err}</div>}
          {!err && !an && <div className="m-6 text-sm text-amber-300 font-bold"><i className="fas fa-spinner fa-spin mr-2"></i>Reading the audio…</div>}
          {an && (<div className="flex-1 overflow-y-auto p-3 space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              <button data-testid="wave-play" onClick={onPlay} className="w-10 h-10 rounded-full bg-amber-400 text-black flex items-center justify-center"><i className={`fas ${playing ? 'fa-pause' : 'fa-play'}`}></i></button>
              <button onClick={onStop} aria-label="Stop" className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/25 flex items-center justify-center"><i className="fas fa-stop"></i></button>
              <button aria-label="Zoom out" onClick={() => setPps(p => Math.max(15, Math.round(p / 1.5)))} className={sm}><i className="fas fa-magnifying-glass-minus"></i></button>
              <button aria-label="Zoom in" data-testid="wave-zoom-in" onClick={() => setPps(p => Math.min(1500, Math.round(p * 1.5)))} className={sm}><i className="fas fa-magnifying-glass-plus"></i></button>
              <label className="flex items-center gap-1.5 text-[11px] cursor-pointer"><input data-testid="wave-snap" type="checkbox" checked={snap} onChange={e => setSnap(e.target.checked)} className="accent-amber-400 w-4 h-4" />Snap hits to the beat</label>
              <label className="flex items-center gap-1.5 text-[11px] cursor-pointer"><input data-testid="wave-click" type="checkbox" checked={click} disabled={!tBpm} onChange={e => setClick(e.target.checked)} className="accent-amber-400 w-4 h-4" />Click on the beat</label>
            </div>
            <div ref={box} className="w-full rounded overflow-hidden border border-white/15 touch-none select-none">
              <canvas data-testid="wave-canvas" ref={cv} style={{ width: w + 'px', height: H + 'px', display: 'block', cursor: readOnly ? 'default' : 'grab', touchAction: 'none' }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}></canvas>
            </div>
            <input data-testid="wave-scroll" type="range" aria-label="Scroll the waveform" min={-2} max={Math.max(1, an.dur)} step="0.05" value={Math.min(Math.max(view0, -2), an.dur)} onChange={e => setView0(+e.target.value - 0)} className="w-full accent-amber-400" />
            <div data-testid="wave-info" className="text-[11px] text-gray-200 font-semibold">{an.onsets.length} hits found · audio starts at beat 1 from {fmt(st)} · {tBpm ? tBpm + ' BPM' : 'no BPM yet'}</div>
            <div className="text-[11px] text-gray-400">Drag the waveform left or right to slide the audio against the beat grid (the orange line is beat 1 of bar 1). Tap anywhere to move the playhead. Drag the red “end” line to set where playback stops. Yellow ticks are detected hits (transients).</div>
            {!readOnly && (<div className="space-y-2.5">
              <div className="flex items-center gap-2 flex-wrap"><span className="font-black uppercase text-[11px] w-16">Move</span>
                <button onClick={() => nudge(bl || 0.5)} className={sm}>◀ 1 beat</button><button data-testid="wave-nudge-minus" onClick={() => nudge(0.01)} className={sm}>◀ 10 ms</button><button data-testid="wave-nudge-plus" onClick={() => nudge(-0.01)} className={sm}>10 ms ▶</button><button onClick={() => nudge(-(bl || 0.5))} className={sm}>1 beat ▶</button>
                <span className="text-[11px] text-gray-400">Slides the waveform left or right against the grid.</span></div>
              <div className="flex items-center gap-2 flex-wrap"><span className="font-black uppercase text-[11px] w-16">Align</span>
                <button data-testid="wave-align" onClick={() => first && patchTrack(track.id, { start: +first.t.toFixed(4) })} disabled={!first} className={sm}>First strong hit = beat 1{first ? ' (' + fmt(first.t) + ')' : ''}</button>
                <button data-testid="wave-start-zero" onClick={() => patchTrack(track.id, { start: 0 })} disabled={!start} className={sm}>Start of file = beat 1</button></div>
              <div className="flex items-center gap-2 flex-wrap"><span className="font-black uppercase text-[11px] w-16">Tempo</span>
                <label className="flex items-center gap-1 text-[11px]">Track BPM <input data-testid="wave-bpm" type="number" step="any" min="20" max="400" value={tBpm || ''} onChange={e => patchTrack(track.id, { bpm: Math.max(0, Math.min(400, +e.target.value || 0)) })} className="w-20 bg-gray-800 border border-white/20 rounded px-1.5 py-1 text-xs text-center" /></label>
                <button onClick={() => patchTrack(track.id, { bpm: Math.round(((tBpm || 100) - 0.1) * 100) / 100 })} className={sm}>−0.1</button><button onClick={() => patchTrack(track.id, { bpm: Math.round(((tBpm || 100) + 0.1) * 100) / 100 })} className={sm}>+0.1</button>
                <button data-testid="wave-detect" onClick={detect} className={sm}>Detect BPM from the hits</button>
                {est ? <span className="text-[11px]">Looks like <b data-testid="wave-est">{est}</b> BPM <button data-testid="wave-use-est" onClick={() => { patchTrack(track.id, { bpm: est }); setEst(null); }} className={sm}>Use it</button></span> : est === 0 ? <span className="text-[11px] text-gray-400">Not enough clear hits to tell.</span> : null}</div>
              <div className="text-[11px] text-gray-400 pl-[4.5rem]">Nothing in your audio file is changed. This sets where the song’s first beat falls inside the recording.</div>
            </div>)}
          </div>)}
        </div>, document.body);
    }
    // ================= v10.1: key-aware spelling, instrument views, chord styles, form roadmap =================
    const CCS_INSTR = { C: { label: 'Concert pitch (C)', short: 'Concert', st: 0 }, Bb: { label: 'Bb instruments (trumpet, clarinet, tenor sax)', short: 'Bb', st: 2 }, Eb: { label: 'Eb instruments (alto / bari sax)', short: 'Eb', st: 9 }, F: { label: 'F instruments (horn)', short: 'F', st: 7 } };
    function ccsKeyFlats(key) {
      const m = String(key || '').trim().match(/^([A-Ga-g])([#b♯♭]?)\s*(.*)$/); if (!m) return undefined;
      const idx = getNoteIndex(m[1].toUpperCase() + m[2].replace('♯', '#').replace('♭', 'b')); if (idx < 0) return undefined;
      const minor = /^(m(?!aj)|min|-)/i.test(m[3] || '');
      const flatMaj = [0, 1, 3, 5, 8, 10], flatMin = [0, 2, 3, 5, 7, 9, 10];
      if (idx === 6) return /b/.test(m[2]) ? true : false;
      return (minor ? flatMin : flatMaj).includes(idx);
    }
    function ccsTransposeKey(key, steps) {
      const m = String(key || '').trim().match(/^([A-Ga-g])([#b♯♭]?)(.*)$/);
      if (!m) return transposeChordString(key, steps);
      const idx = getNoteIndex(m[1].toUpperCase() + m[2].replace('♯', '#').replace('♭', 'b')); if (idx < 0) return transposeChordString(key, steps);
      const minor = /^(m(?!aj)|min|-)/i.test(m[3] || ''); const n = (((idx + steps) % 12) + 12) % 12; const gb = /b/.test(m[2]);
      const maj = ['C', 'Db', 'D', 'Eb', 'E', 'F', gb ? 'Gb' : 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], mnr = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
      return (minor ? mnr : maj)[n] + m[3];
    }
    function ccsShiftChord(chord, steps, key) {
      if (!steps) return chord;
      const k = String(key || '').trim(); const fl = k ? ccsKeyFlats(ccsTransposeKey(k, steps)) : undefined;
      return transposeChordString(chord, steps, fl);
    }
    function ccsChordStyle(chord, style) {
      if (!chord || !style || style === 'std') return chord;
      const mods = ['_H', '_S', '_T', '_P', '.']; let found = '', c = chord; mods.forEach(m => { if (c.includes(m)) { found += m; c = c.replace(m, ''); } });
      const parts = c.split('/'); const mm = parts[0].match(/^([A-Ga-g][#b♯♭]?)(.*)$/); if (!mm) return chord;
      let r = mm[2];
      r = r.replace(/^(?:Δ|△|M(?=7|9|11|13|$))/, 'maj').replace(/^ø/, 'm7b5').replace(/^°/, 'dim').replace(/^min/i, 'm').replace(/^-/, 'm').replace(/^\+/, 'aug');
      if (style === 'clean' || style === 'book') {
        r = r.replace(/^m7b5/, 'ø7').replace(/^maj/, '\u25B3').replace(/^dim/, '°');
        if (style === 'book') r = r.replace(/^m(?!aj)/, '\u2212');
      } else if (style === 'jazz') {
        r = r.replace(/^m7b5/, 'ø7').replace(/^maj/, 'Δ').replace(/^dim/, '°').replace(/^aug/, '+').replace(/^m(?!aj)/, '-');
      } else if (style === 'words') {
        r = r.replace(/^m(?!aj|in)/, 'min');
      }
      parts[0] = mm[1] + r; return parts.join('/') + found;
    }
    function ccsPageFrac() { try { return localStorage.getItem('ccs_halfpage') === '1' ? 0.5 : 0.85; } catch (e) { return 0.85; } }
    function HalfPageToggle() {
      const [v, setV] = useState(() => { try { return localStorage.getItem('ccs_halfpage') === '1'; } catch (e) { return false; } });
      return <label className="flex items-center gap-2 text-[11px] text-gray-600 cursor-pointer"><input data-testid="half-page" type="checkbox" checked={v} onChange={e => { setV(e.target.checked); try { localStorage.setItem('ccs_halfpage', e.target.checked ? '1' : '0'); } catch (x) {} }} className="accent-amber-500" /><span><b>Half-page turns.</b> Each press scrolls half a screen, so you always see the line you are on.</span></label>;
    }
    // ---- form navigation parsed from the text above a bar (works for imported charts too)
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
    function ccsToggleTop(cur, tok) {
      const s = String(cur || '').trim(); const esc = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); const re = new RegExp('(^|\\s)' + esc + '(?=\\s|$)', 'i');
      let t = s;
      if (/^\d(?:\/\d)*\.$/.test(tok)) t = t.replace(/(^|\s)\d(?:\s*[\/,&-]\s*\d)*\.(?=\s|$)/, ' ').trim();
      if (re.test(s)) return s.replace(re, ' ').replace(/\s+/g, ' ').trim();
      return (t + ' ' + tok).trim().slice(0, 40);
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
    function ccsScrollVisible(el) {
      try {
        const dock = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ccs-dock')) || 0; const r = el.getBoundingClientRect(); const vis = window.innerHeight - dock;
        if (r.top > 70 && r.bottom < vis - 10) return;
        let sc = el.parentElement; while (sc && sc !== document.body) { const o = getComputedStyle(sc).overflowY; if ((o === 'auto' || o === 'scroll') && sc.scrollHeight > sc.clientHeight + 4) break; sc = sc.parentElement; }
        const dy = r.top - (vis / 2 - r.height / 2); if (sc && sc !== document.body) sc.scrollBy({ top: dy, behavior: 'smooth' }); else window.scrollBy({ top: dy, behavior: 'smooth' });
      } catch (e) {}
    }
    function ccsApplyLayout(v) { try { document.documentElement.classList.toggle('ccs-v2', v !== 'classic'); } catch (e) {} }
    ccsApplyLayout((() => { try { return localStorage.getItem('ccs_layout') || 'tidy'; } catch (e) { return 'tidy'; } })());
    // ================= v11.0: PDF scores (library, full-screen reader, annotations) =================
    // Files live on this device only (IndexedDB). A "song entry" is a normal CCS song whose pdfRef points at the file, so it can go in setlists.
    const CCS_PDF_DB = {
      db: null,
      open() { if (this.db) return Promise.resolve(this.db); return new Promise((res, rej) => { let r; try { r = indexedDB.open('ccs_pdfscores', 1); } catch (e) { rej(e); return; } r.onupgradeneeded = () => { const d = r.result; ['files', 'blobs', 'ann'].forEach(n => { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, { keyPath: 'id' }); }); }; r.onsuccess = () => { this.db = r.result; this.db.onclose = () => { this.db = null; }; res(this.db); }; r.onerror = () => rej(r.error); }); },
      async run(store, mode, fn) { const d = await this.open(); return new Promise((res, rej) => { const t = d.transaction(store, mode); const rq = fn(t.objectStore(store)); t.oncomplete = () => res(rq ? rq.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); },
      put(s, v) { return this.run(s, 'readwrite', o => o.put(v)); }, get(s, id) { return this.run(s, 'readonly', o => o.get(id)); },
      del(s, id) { return this.run(s, 'readwrite', o => o.delete(id)); }, all(s) { return this.run(s, 'readonly', o => o.getAll()); }
    };
    const ccsPdfDocs = {};
    const ccsIsImgFile = f => /^image\//.test(f.type || '') || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name || '');
    async function ccsPdfAddFile(file, forcedId) {
      const isImg = ccsIsImgFile(file);
      const id = forcedId || ('p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
      let pages = 1, title = String(file.name || 'Score').replace(/\.[^.]+$/, '');
      if (!isImg) {
        const lib = await ccsLoadPdfJs();
        const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
        pages = doc.numPages;
        try { const m = await doc.getMetadata(); const t = m && m.info && m.info.Title; if (t && String(t).trim().length > 1) title = String(t).trim().slice(0, 120); } catch (e) {}
        try { doc.destroy(); } catch (e) {}
      }
      const old = forcedId ? await CCS_PDF_DB.get('files', id) : null;
      const rec = old ? { ...old, pages: old.pages || pages } : { id, name: file.name || 'score', kind: isImg ? 'image' : 'pdf', pages, size: file.size, added: Date.now(), meta: { title, composer: '', key: '', tags: '' }, bookmarks: [] };
      await CCS_PDF_DB.put('blobs', { id, blob: file }); await CCS_PDF_DB.put('files', rec);
      delete ccsPdfDocs[id];
      try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
      return rec;
    }
    async function ccsPdfDoc(id) {
      if (ccsPdfDocs[id]) return ccsPdfDocs[id];
      const rec = await CCS_PDF_DB.get('files', id); const b = await CCS_PDF_DB.get('blobs', id);
      if (!rec || !b || !b.blob) return null;
      let d;
      if (rec.kind === 'image') {
        const url = URL.createObjectURL(b.blob);
        const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('image')); i.src = url; });
        d = { rec, kind: 'image', img, n: 1, crops: {} };
      } else {
        const lib = await ccsLoadPdfJs(); const data = new Uint8Array(await b.blob.arrayBuffer());
        const doc = await lib.getDocument({ data, isEvalSupported: false }).promise;
        d = { rec, kind: 'pdf', lib, doc, n: doc.numPages, pages: {}, crops: {} };
      }
      ccsPdfDocs[id] = d; return d;
    }
    async function ccsPdfInfo(d, i) {
      if (d.kind === 'image') return { w: d.img.naturalWidth, h: d.img.naturalHeight };
      if (!d.pages[i]) { const page = await d.doc.getPage(i + 1); const vp = page.getViewport({ scale: 1 }); d.pages[i] = { page, w: vp.width, h: vp.height }; }
      return d.pages[i];
    }
    const CCS_FULLBOX = { x0: 0, y0: 0, x1: 1, y1: 1 };
    async function ccsPdfCrop(d, i) {
      if (d.crops[i]) return d.crops[i];
      const info = await ccsPdfInfo(d, i); const W = 360, sc = W / info.w, H = Math.max(1, Math.round(info.h * sc));
      const c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
      if (d.kind === 'pdf') await info.page.render({ canvasContext: ctx, viewport: info.page.getViewport({ scale: sc }), canvas: c }).promise; else ctx.drawImage(d.img, 0, 0, W, H);
      const dat = ctx.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = -1, y1 = -1;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 4; if (dat[k] < 225 || dat[k + 1] < 225 || dat[k + 2] < 225) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
      let r = CCS_FULLBOX;
      if (x1 > x0 && y1 > y0) { const m = 0.014; r = { x0: Math.max(0, x0 / W - m), y0: Math.max(0, y0 / H - m), x1: Math.min(1, (x1 + 1) / W + m), y1: Math.min(1, (y1 + 1) / H + m) }; if ((r.x1 - r.x0) * (r.y1 - r.y0) < 0.2) r = CCS_FULLBOX; }
      d.crops[i] = r; return r;
    }
    async function ccsPdfRender(d, i, canvas, wCss, dpr, crop, cancelled) {
      const info = await ccsPdfInfo(d, i); const cw = crop.x1 - crop.x0, ch = crop.y1 - crop.y0;
      let sc = (wCss * dpr) / (info.w * cw); const px = info.w * cw * sc * info.h * ch * sc; if (px > 11e6) sc *= Math.sqrt(11e6 / px);
      const W = Math.max(1, Math.round(info.w * cw * sc)), H = Math.max(1, Math.round(info.h * ch * sc));
      const off = document.createElement('canvas'); off.width = W; off.height = H; const ctx = off.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
      if (d.kind === 'pdf') { const vp = info.page.getViewport({ scale: sc, offsetX: -crop.x0 * info.w * sc, offsetY: -crop.y0 * info.h * sc }); await info.page.render({ canvasContext: ctx, viewport: vp, canvas: off }).promise; }
      else ctx.drawImage(d.img, crop.x0 * info.w, crop.y0 * info.h, cw * info.w, ch * info.h, 0, 0, W, H);
      if (cancelled()) return;
      canvas.width = W; canvas.height = H; canvas.getContext('2d').drawImage(off, 0, 0);
    }
    function ccsPdfSpreads(pages, dual, mode) {
      // null = an empty half, so every spread keeps two equal slots (like a real book)
      if (!dual || pages.length < 2) return pages.map(p => [p]);
      const out = [];
      if (mode === 'slide') { for (let i = 0; i < pages.length - 1; i++) out.push([pages[i], pages[i + 1]]); return out; }
      let i = 0; if (mode === 'book') { out.push([null, pages[0]]); i = 1; }
      for (; i < pages.length; i += 2) out.push([pages[i], i + 1 < pages.length ? pages[i + 1] : null]); return out;
    }
    async function ccsPdfOutline(d) {
      if (!d || d.kind !== 'pdf') return [];
      try {
        const o = await d.doc.getOutline(); if (!o) return []; const res = [];
        const walk = async (items, depth) => { for (const it of items) { try { let dest = it.dest; if (typeof dest === 'string') dest = await d.doc.getDestination(dest); if (Array.isArray(dest) && dest[0]) { const idx = typeof dest[0] === 'object' ? await d.doc.getPageIndex(dest[0]) : +dest[0]; res.push({ page: idx, label: String(it.title || '').trim() || ('Page ' + (idx + 1)), depth }); } } catch (e) {} if (it.items && it.items.length && depth < 2) await walk(it.items, depth + 1); } };
        await walk(o, 0); return res.slice(0, 300);
      } catch (e) { return []; }
    }
    function PdfReader({ recId, from, to, title, onClose, onPrev, onNext }) {
      const [d, setD] = useState(null); const [missing, setMissing] = useState(false); const [err, setErr] = useState('');
      const pref0 = (() => { try { return JSON.parse(localStorage.getItem('ccs_pdfprefs') || '{}'); } catch (e) { return {}; } })();
      const [dual, setDual] = useState(pref0.dual != null ? !!pref0.dual : (window.innerWidth >= 1000 && window.innerWidth > window.innerHeight));
      const [spreadMode, setSpreadMode] = useState(['pairs', 'book', 'slide'].includes(pref0.spread) ? pref0.spread : 'pairs'); const pendPage = useRef(null); const turnDir = useRef(1);
      const [fit, setFit] = useState(pref0.fit === 'width' ? 'width' : 'page');
      const [night, setNight] = useState(!!pref0.night); const [crop, setCrop] = useState(!!pref0.crop);
      const [zoom, setZoom] = useState(1); const [sp, setSp] = useState(0); const [ui, setUi] = useState(true);
      const [tool, setTool] = useState('none'); const [color, setColor] = useState('#dc2626');
      const [box, setBox] = useState({ w: window.innerWidth, h: window.innerHeight });
      const [infos, setInfos] = useState({}); const [crops, setCrops] = useState({}); const [annV, setAnnV] = useState(0);
      const [showBm, setShowBm] = useState(false); const [bms, setBms] = useState([]); const [outline, setOutline] = useState([]); const [jump, setJump] = useState('');
      const wrapRef = useRef(null), canv = useRef({}), over = useRef({}), annRef = useRef({}), undo = useRef([]), penSeen = useRef(false), drawing = useRef(null), saveT = useRef(null), gen = useRef(0), tap = useRef(null);
      const dpr = Math.min(2.5, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
      useEffect(() => { try { localStorage.setItem('ccs_pdfprefs', JSON.stringify({ dual, spread: spreadMode, fit, night, crop })); } catch (e) {} }, [dual, spreadMode, fit, night, crop]);
      useEffect(() => {
        let dead = false;
        (async () => {
          const dd = await ccsPdfDoc(recId); if (dead) return; if (!dd) { setMissing(true); return; }
          setD(dd); setBms((dd.rec.bookmarks || []).slice());
          try { const a = await CCS_PDF_DB.get('ann', recId); if (!dead) { annRef.current = (a && a.pages) || {}; setAnnV(v => v + 1); } } catch (e) {}
          ccsPdfOutline(dd).then(o => { if (!dead) setOutline(o); });
        })().catch(e => { if (!dead) setErr(String(e && e.message || e)); });
        return () => { dead = true; };
      }, [recId]);
      useEffect(() => { let wl = null; try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(l => { wl = l; }).catch(() => {}); } catch (e) {} return () => { try { if (wl) wl.release(); } catch (e) {} }; }, []);
      useEffect(() => { const el = wrapRef.current; if (!el || !window.ResizeObserver) return; const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight })); ro.observe(el); setBox({ w: el.clientWidth, h: el.clientHeight }); return () => ro.disconnect(); }, [d, missing]);
      const first = d ? Math.max(0, (from || 1) - 1) : 0; const last = d ? Math.min(d.n - 1, (to || d.n) - 1) : 0;
      const pageList = useMemo(() => { const a = []; for (let i = first; i <= last; i++) a.push(i); return a; }, [first, last]);
      const spreads = useMemo(() => ccsPdfSpreads(pageList, dual, spreadMode), [pageList, dual, spreadMode]);
      useEffect(() => { if (pendPage.current != null) { const k = spreads.findIndex(x => x.includes(pendPage.current)); if (k >= 0) setSp(k); pendPage.current = null; } }, [spreads]);
      useEffect(() => { if (sp > spreads.length - 1) setSp(Math.max(0, spreads.length - 1)); }, [spreads.length]);
      useEffect(() => { if (wrapRef.current) { try { wrapRef.current.scrollTo(0, 0); } catch (e) {} } }, [sp, dual, fit]);
      useEffect(() => {
        if (!d) return; let dead = false;
        (async () => { const need = [].concat(spreads[sp] || [], spreads[sp + 1] || []).filter(p => p != null); const ni = {}, nc = {}; for (const p of need) { const inf = await ccsPdfInfo(d, p); ni[p] = { w: inf.w, h: inf.h }; if (crop) nc[p] = await ccsPdfCrop(d, p); } if (!dead) { setInfos(o => ({ ...o, ...ni })); if (crop) setCrops(o => ({ ...o, ...nc })); } })().catch(e => { if (!dead) setErr(String(e && e.message || e)); });
        return () => { dead = true; };
      }, [d, sp, crop, dual, spreadMode]);
      const cur = spreads[sp] || [];
      const layout = useMemo(() => {
        const items = cur.map((p, gi) => { if (p == null) return { ghost: true, p: 'g' + gi }; const inf = infos[p]; if (!inf) return null; const c = (crop && crops[p]) || CCS_FULLBOX; return { p, c, dw: inf.w * (c.x1 - c.x0), dh: inf.h * (c.y1 - c.y0), pw: inf.w, ph: inf.h }; });
        if (!items.length || items.some(x => !x)) return null;
        const realIt = items.filter(x => !x.ghost); if (!realIt.length) return null;
        items.forEach(x => { if (x.ghost) { const r = realIt[0]; x.c = CCS_FULLBOX; x.dw = r.dw; x.dh = r.dh; x.pw = r.pw; x.ph = r.ph; } });
        const sumW = items.reduce((a, x) => a + x.dw, 0), maxH = Math.max.apply(null, items.map(x => x.dh));
        let s = fit === 'page' ? Math.min(box.w / sumW, box.h / maxH) : box.w / sumW; s *= zoom;
        const out = items.map(x => ({ ...x, w: Math.floor(x.dw * s), h: Math.floor(x.dh * s) }));
        return { items: out, sig: out.map(x => [x.p, x.w, x.h, x.c.x0.toFixed(3), x.c.y0.toFixed(3), x.c.x1.toFixed(3), x.c.y1.toFixed(3)].join(',')).join('|') + '|' + dpr };
      }, [cur.join(','), infos, crops, crop, fit, zoom, box.w, box.h]);
      useEffect(() => {
        if (!d || !layout) return; const g = ++gen.current;
        (async () => { for (const L of layout.items) { const cv = canv.current[L.p]; if (!cv) continue; await ccsPdfRender(d, L.p, cv, L.w, dpr, L.c, () => g !== gen.current); } })().catch(e => setErr(String(e && e.message || e)));
      }, [d, layout && layout.sig]);
      const paint = p => {
        const cv = over.current[p]; if (!cv || !layout) return; const L = layout.items.find(x => x.p === p); if (!L) return;
        const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, cv.width, cv.height); const cw = L.c.x1 - L.c.x0, ch = L.c.y1 - L.c.y0; const fullW = (cv.width / cw);
        (annRef.current[p] || []).forEach(s => {
          const pts = s.pts; if (!pts || pts.length < 2) return; ctx.beginPath(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1, s.w * fullW); ctx.strokeStyle = s.c; ctx.globalAlpha = s.t === 'h' ? 0.35 : 1;
          for (let k = 0; k < pts.length; k += 2) { const x = ((pts[k] - L.c.x0) / cw) * cv.width, y = ((pts[k + 1] - L.c.y0) / ch) * cv.height; if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
          if (pts.length === 2) ctx.lineTo(((pts[0] - L.c.x0) / cw) * cv.width + 0.1, ((pts[1] - L.c.y0) / ch) * cv.height); ctx.stroke(); ctx.globalAlpha = 1;
        });
      };
      useEffect(() => { if (layout) layout.items.forEach(L => paint(L.p)); }, [layout && layout.sig, annV]);
      const saveAnn = () => { clearTimeout(saveT.current); saveT.current = setTimeout(() => { CCS_PDF_DB.put('ann', { id: recId, pages: annRef.current }).catch(() => {}); }, 500); };
      useEffect(() => () => { clearTimeout(saveT.current); }, []);
      const ptOf = (e, L) => { const cv = over.current[L.p]; const r = cv.getBoundingClientRect(); const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height; return [L.c.x0 + fx * (L.c.x1 - L.c.x0), L.c.y0 + fy * (L.c.y1 - L.c.y0)]; };
      const eraseAt = (L, pt) => {
        const list = annRef.current[L.p] || []; const th = 0.025; const keep = [], gone = [];
        list.forEach(s => { let hit = false; for (let k = 0; k < s.pts.length; k += 2) { const dx = (s.pts[k] - pt[0]) * L.pw, dy = (s.pts[k + 1] - pt[1]) * L.ph; if (Math.hypot(dx, dy) < th * L.pw) { hit = true; break; } } (hit ? gone : keep).push(s); });
        if (gone.length) { annRef.current[L.p] = keep; undo.current.push({ p: L.p, restore: gone }); paint(L.p); }
      };
      const onDown = (e, L) => {
        if (tool === 'none') return; if (e.pointerType === 'pen') penSeen.current = true; if (e.pointerType === 'touch' && penSeen.current) return;
        e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) {}
        const pt = ptOf(e, L);
        if (tool === 'eraser') { drawing.current = { L, erase: true }; eraseAt(L, pt); return; }
        const s = { t: tool === 'hi' ? 'h' : 'p', c: tool === 'hi' ? '#facc15' : color, w: tool === 'hi' ? 0.018 : 0.0028, pts: [+pt[0].toFixed(5), +pt[1].toFixed(5)] };
        (annRef.current[L.p] = annRef.current[L.p] || []).push(s); drawing.current = { L, s }; paint(L.p);
      };
      const onMove = (e) => { const dr = drawing.current; if (!dr) return; const pt = ptOf(e, dr.L); if (dr.erase) { eraseAt(dr.L, pt); return; } dr.s.pts.push(+pt[0].toFixed(5), +pt[1].toFixed(5)); paint(dr.L.p); };
      const onUp = () => { const dr = drawing.current; drawing.current = null; if (!dr) return; if (dr.s) undo.current.push({ p: dr.L.p, s: dr.s }); saveAnn(); setAnnV(v => v + 1); };
      const doUndo = () => { const u = undo.current.pop(); if (!u) return; if (u.s) annRef.current[u.p] = (annRef.current[u.p] || []).filter(x => x !== u.s); else if (u.restore) annRef.current[u.p] = (annRef.current[u.p] || []).concat(u.restore); saveAnn(); setAnnV(v => v + 1); };
      const clearPage = () => { (cur || []).filter(p => p != null).forEach(p => { if ((annRef.current[p] || []).length) { undo.current.push({ p, restore: annRef.current[p] }); annRef.current[p] = []; } }); saveAnn(); setAnnV(v => v + 1); };
      const go = dir => { turnDir.current = dir; if (dir > 0) { if (sp < spreads.length - 1) setSp(sp + 1); else if (onNext) onNext(); } else { if (sp > 0) setSp(sp - 1); else if (onPrev) onPrev(); } };
      const goRef = useRef(go); goRef.current = go;
      useEffect(() => {
        const k = e => {
          const t = e.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
          if (e.key === 'Escape') { onClose(); return; }
          if (['ArrowRight', 'PageDown', ' ', 'ArrowDown'].includes(e.key)) { e.preventDefault(); goRef.current(1); } else if (['ArrowLeft', 'PageUp', 'ArrowUp'].includes(e.key)) { e.preventDefault(); goRef.current(-1); }
        };
        window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
      }, []);
      const onTapDown = e => { if (tool !== 'none') return; tap.current = { x: e.clientX, y: e.clientY, t: Date.now() }; };
      const onTapUp = e => {
        const s = tap.current; tap.current = null; if (!s || tool !== 'none') return; const dx = e.clientX - s.x, dy = e.clientY - s.y, dt = Date.now() - s.t;
        if (Math.abs(dx) < 12 && Math.abs(dy) < 12 && dt < 500) { const r = wrapRef.current.getBoundingClientRect(); const f = (e.clientX - r.left) / r.width; if (f < 0.3) go(-1); else if (f > 0.7) go(1); else setUi(u => !u); }
        else if (zoom <= 1 && Math.abs(dx) > 60 && Math.abs(dy) < 60 && dt < 800) go(dx < 0 ? 1 : -1);
      };
      const saveBms = nb => { setBms(nb); if (d) { d.rec.bookmarks = nb; CCS_PDF_DB.put('files', d.rec).catch(() => {}); } };
      const toPage = idx => { const k = spreads.findIndex(s => s.includes(idx)); if (k >= 0) { setSp(k); setShowBm(false); } };
      const curReal = cur.filter(p => p != null); const label = curReal.length ? (curReal.map(p => p - first + 1).join('–') + ' / ' + pageList.length) : '';
      const keepPage = fn => { const x = cur.find(p => p != null); pendPage.current = x == null ? null : x; fn(); };
      const btn = "h-9 min-w-[2.25rem] px-2 rounded-lg text-[12px] font-bold flex items-center justify-center gap-1 shrink-0";
      const on = "bg-amber-400 text-black", off = "bg-white/10 text-white hover:bg-white/20";
      const shell = ch => ReactDOM.createPortal(<div data-testid="pdf-reader" role="dialog" aria-modal="true" aria-label="PDF reader" className="fixed inset-0" style={{ zIndex: 99990, background: night ? '#000' : '#6b7280' }}>{ch}</div>, document.body);
      if (missing) return shell(<div className="absolute inset-0 flex items-center justify-center p-6"><div className="bg-white rounded-2xl p-5 max-w-sm text-center space-y-3">
        <div className="font-black text-base">This score is not on this device</div>
        <div className="text-sm text-gray-600">{title || 'This song'} points to a PDF or image that has not been added here. Pick the same file to attach it. It stays on this device only.</div>
        <label className="inline-block px-4 py-2 rounded-lg bg-black text-white font-black text-xs uppercase cursor-pointer">Choose file<input data-testid="pdf-attach" type="file" accept=".pdf,image/*" className="hidden" onChange={async e => { const f = e.target.files && e.target.files[0]; if (!f) return; try { await ccsPdfAddFile(f, recId); setMissing(false); setErr(''); const dd = await ccsPdfDoc(recId); setD(dd); } catch (x) { setErr(String(x && x.message || x)); } }} /></label>
        <div><button onClick={onClose} className="px-3 py-1.5 text-xs font-bold text-gray-500 hover:text-black">Close</button></div>{err && <div className="text-xs text-red-600">{err}</div>}</div></div>);
      return shell(<>
        <div ref={wrapRef} data-testid="pdf-stage" className="absolute inset-0 overflow-auto" style={{ touchAction: tool === 'none' ? 'pan-x pan-y' : 'none' }} onPointerDown={onTapDown} onPointerUp={onTapUp}>
          <style>{'@keyframes ccsTurnF{from{opacity:.3;transform:translateX(6%)}to{opacity:1;transform:none}}@keyframes ccsTurnB{from{opacity:.3;transform:translateX(-6%)}to{opacity:1;transform:none}}@media (prefers-reduced-motion: reduce){.ccs-turn{animation:none!important}}'}</style>
          <div style={{ minWidth: '100%', minHeight: '100%', display: 'flex', alignItems: (fit === 'page' && zoom <= 1) ? 'center' : 'flex-start', justifyContent: 'center', width: 'max-content' }}>
            <div key={sp + ':' + dual + ':' + spreadMode} className="ccs-turn" style={{ display: 'flex', flex: 'none', animation: (turnDir.current > 0 ? 'ccsTurnF' : 'ccsTurnB') + ' .2s ease-out' }}>
            {layout && layout.items.map(L => L.ghost ? <div key={L.p} data-testid="pdf-ghost" style={{ width: L.w, height: L.h, flex: 'none' }}></div> : <div key={L.p} data-testid={'pdf-page-' + L.p} style={{ position: 'relative', width: L.w, height: L.h, flex: 'none', background: '#fff' }}>
              <canvas ref={el => { if (el) canv.current[L.p] = el; }} style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', filter: night ? 'invert(1) hue-rotate(180deg)' : 'none' }} />
              <canvas ref={el => { if (el) over.current[L.p] = el; }} width={Math.max(1, Math.round(L.w * dpr))} height={Math.max(1, Math.round(L.h * dpr))} data-testid={'pdf-ink-' + L.p}
                onPointerDown={e => onDown(e, L)} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
                style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', pointerEvents: tool === 'none' ? 'none' : 'auto', touchAction: 'none' }} />
            </div>)}
            </div>
          </div>
        </div>
        {!layout && !err && <div className="absolute inset-0 flex items-center justify-center text-white/80 text-sm pointer-events-none">Loading…</div>}
        {err && <div className="absolute inset-x-4 top-20 bg-red-50 text-red-700 text-xs p-3 rounded-lg">Could not show this file: {err}</div>}
        <div className="absolute top-0 inset-x-0 transition-transform duration-200" style={{ transform: ui ? 'none' : 'translateY(-110%)', paddingTop: 'env(safe-area-inset-top)' }}>
          <div className="text-white px-2 py-1.5 flex flex-wrap items-center gap-1.5" style={{ background: 'rgba(0,0,0,.9)' }}>
            <button data-testid="pdf-close" aria-label="Close reader" onClick={onClose} className={btn + ' ' + off}><i className="fas fa-xmark"></i></button>
            <div className="min-w-[8rem] flex-1 px-1"><div className="text-[12px] font-black truncate">{title || (d && d.rec.meta && d.rec.meta.title) || 'Score'}</div>
              <div className="text-[10px] text-gray-300 flex items-center gap-1"><span data-testid="pdf-page-label" className="whitespace-nowrap">{label}</span>
                <input aria-label="Go to page" value={jump} onChange={e => setJump(e.target.value.replace(/\D/g, ''))} onKeyDown={e => { if (e.key === 'Enter' && jump) { toPage(first + Math.min(pageList.length, Math.max(1, +jump)) - 1); setJump(''); } }} placeholder="go to" className="w-12 bg-white/10 rounded px-1 text-[10px] text-white placeholder-gray-400" /></div></div>
            <button data-testid="pdf-bookmarks" aria-label="Bookmarks" onClick={() => setShowBm(s => !s)} className={btn + ' ' + (showBm ? on : off)}><i className="fas fa-bookmark"></i></button>
            <button data-testid="pdf-dual" aria-label="Single or two pages" onClick={() => keepPage(() => setDual(v => !v))} className={btn + ' ' + (dual ? on : off)}><i className={`fas ${dual ? 'fa-book-open' : 'fa-file'}`}></i><span className="hidden sm:inline">{dual ? '2 pages' : '1 page'}</span></button>
            <button data-testid="pdf-fit" aria-label="Fit page or width" onClick={() => setFit(f => f === 'page' ? 'width' : 'page')} className={btn + ' ' + off}><i className={`fas ${fit === 'page' ? 'fa-expand' : 'fa-arrows-left-right'}`}></i><span className="hidden sm:inline">{fit === 'page' ? 'Fit page' : 'Fit width'}</span></button>
            <button data-testid="pdf-crop" aria-label="Crop margins" onClick={() => setCrop(v => !v)} className={btn + ' ' + (crop ? on : off)}><i className="fas fa-crop-simple"></i><span className="hidden sm:inline">Crop</span></button>
            <button data-testid="pdf-night" aria-label="Night mode" onClick={() => setNight(v => !v)} className={btn + ' ' + (night ? on : off)}><i className="fas fa-moon"></i></button>
            <button data-testid="pdf-zoom-out" aria-label="Zoom out" onClick={() => setZoom(z => Math.max(1, +(z - 0.25).toFixed(2)))} className={btn + ' ' + off}><i className="fas fa-magnifying-glass-minus"></i></button>
            <button data-testid="pdf-zoom-in" aria-label="Zoom in" onClick={() => setZoom(z => Math.min(3, +(z + 0.25).toFixed(2)))} className={btn + ' ' + off}><i className="fas fa-magnifying-glass-plus"></i></button>
            <button data-testid="pdf-annotate" aria-label="Write on the page" onClick={() => setTool(t => t === 'none' ? 'pen' : 'none')} className={btn + ' ' + (tool !== 'none' ? on : off)}><i className="fas fa-pen"></i></button>
          </div>
          {dual && <div data-testid="pdf-spreadbar" className="text-white text-[10px] px-3 py-1.5 flex flex-wrap items-center gap-1.5" style={{ background: 'rgba(0,0,0,.7)' }}><span className="text-gray-300 font-bold uppercase tracking-wider mr-1">Two pages</span>
            {[['pairs', '1 | 2 · 3 | 4', 'Pairs'], ['book', '1 · 2 | 3 · 4 | 5', 'Book'], ['slide', '1 | 2 → 2 | 3', 'Slide']].map(([k, ex, nm]) => <button key={k} data-testid={'pdf-spread-' + k} onClick={() => keepPage(() => setSpreadMode(k))} className={'px-2.5 py-1 rounded-md font-bold ' + (spreadMode === k ? on : off)} title={ex}>{nm} <span className="font-normal opacity-70">{ex}</span></button>)}</div>}
        </div>
        {tool !== 'none' && <div data-testid="pdf-annbar" className="absolute bottom-0 inset-x-0 text-white px-2 py-2 flex items-center gap-1.5 overflow-x-auto" style={{ background: 'rgba(0,0,0,.9)', paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom))' }}>
          <button data-testid="pdf-tool-pen" onClick={() => setTool('pen')} className={btn + ' ' + (tool === 'pen' ? on : off)}><i className="fas fa-pen"></i> Pen</button>
          <button data-testid="pdf-tool-hi" onClick={() => setTool('hi')} className={btn + ' ' + (tool === 'hi' ? on : off)}><i className="fas fa-highlighter"></i> Highlight</button>
          <button data-testid="pdf-tool-eraser" onClick={() => setTool('eraser')} className={btn + ' ' + (tool === 'eraser' ? on : off)}><i className="fas fa-eraser"></i> Erase</button>
          {['#dc2626', '#2563eb', '#16a34a', '#111111'].map(c => <button key={c} aria-label={'Colour ' + c} onClick={() => { setColor(c); if (tool !== 'pen') setTool('pen'); }} className="w-7 h-7 rounded-full shrink-0" style={{ background: c, outline: color === c ? '3px solid #fbbf24' : '2px solid rgba(255,255,255,.4)' }}></button>)}
          <button data-testid="pdf-undo" onClick={doUndo} className={btn + ' ' + off}><i className="fas fa-rotate-left"></i> Undo</button>
          <button data-testid="pdf-clearpage" onClick={() => { if (window.confirm('Remove all writing on this page?')) clearPage(); }} className={btn + ' ' + off}><i className="fas fa-trash"></i></button>
          <button data-testid="pdf-anndone" onClick={() => setTool('none')} className={btn + ' ' + on + ' ml-auto'}>Done</button>
        </div>}
        {showBm && <div data-testid="pdf-bmpanel" className="absolute top-14 right-2 bottom-4 w-72 max-w-[85vw] bg-white rounded-xl shadow-2xl overflow-y-auto p-3 space-y-2">
          <div className="flex items-center justify-between"><div className="font-black text-sm">Bookmarks</div><button onClick={() => setShowBm(false)} aria-label="Close" className="text-gray-500 px-2"><i className="fas fa-xmark"></i></button></div>
          <button data-testid="pdf-addbm" onClick={() => { const p = curReal[0]; if (p == null) return; const lb = window.prompt('Bookmark name', 'Page ' + (p + 1)); if (lb) saveBms(bms.filter(b => b.page !== p).concat([{ page: p, label: lb.slice(0, 80) }]).sort((a, b) => a.page - b.page)); }} className="w-full px-3 py-2 rounded-lg bg-black text-white text-xs font-black uppercase">Bookmark this page</button>
          {bms.length === 0 && <div className="text-xs text-gray-500">No bookmarks yet. Add one per song, then make a song entry for each in PDF scores.</div>}
          {bms.map(b => <div key={b.page} className="flex items-center gap-1"><button onClick={() => toPage(b.page)} className="flex-1 text-left px-2 py-2 rounded-lg hover:bg-gray-100 text-xs font-bold truncate">{b.label} <span className="text-gray-400 font-normal">p.{b.page + 1}</span></button><button aria-label="Remove bookmark" onClick={() => saveBms(bms.filter(x => x !== b))} className="text-gray-400 hover:text-red-600 px-2"><i className="fas fa-xmark"></i></button></div>)}
          {outline.length > 0 && <>
            <div className="flex items-center justify-between pt-2 border-t"><div className="font-black text-xs text-gray-600 uppercase">Contents in this PDF</div><button data-testid="pdf-useoutline" onClick={() => saveBms(outline.filter(o => o.depth === 0).map(o => ({ page: o.page, label: o.label.slice(0, 80) })).sort((a, b) => a.page - b.page))} className="text-[10px] font-bold text-blue-700 underline">Use as bookmarks</button></div>
            {outline.map((o, k) => <button key={k} onClick={() => toPage(o.page)} className="w-full text-left py-1.5 rounded-lg hover:bg-gray-100 text-xs truncate" style={{ paddingLeft: 8 + o.depth * 12 }}>{o.label} <span className="text-gray-400">p.{o.page + 1}</span></button>)}
          </>}
        </div>}
        {ui && tool === 'none' && <div className="absolute bottom-3 inset-x-0 flex justify-center gap-2 pointer-events-none">
          <button data-testid="pdf-prev" aria-label="Previous page" onClick={() => go(-1)} className="pointer-events-auto w-11 h-11 rounded-full text-white flex items-center justify-center" style={{ background: 'rgba(0,0,0,.7)' }}><i className="fas fa-chevron-left"></i></button>
          <button data-testid="pdf-next" aria-label="Next page" onClick={() => go(1)} className="pointer-events-auto w-11 h-11 rounded-full text-white flex items-center justify-center" style={{ background: 'rgba(0,0,0,.7)' }}><i className="fas fa-chevron-right"></i></button>
        </div>}
      </>);
    }
    // next: bar menu as grouped tiles (ChordCharter style). Bottom sheet on phones, side panel on bigger screens.
    // The bar menu closes after an action. If you come back for another action soon after, it stays open for that run of edits (Done closes it).
    const CCS_BM = { last: 0, sticky: false };
    function CcsBarMenu({ m, bar, hasClip, ops, onClose: closeMenu, pos: where, lineLen, canJoin, lineCount, hasLineClip, pageBreak, gFmt, lineLead, lineTail }) {
      const onClose = () => { CCS_BM.sticky = false; closeMenu(); };
      const [, bump] = useState(0);
      const [tempo, setTempo] = useState(bar.tempo || ''); const [txt, setTxt] = useState(bar.topText || '');
      useEffect(() => { const k = e => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);
      const phone = window.innerWidth < 640;
      const pos = phone ? { left: 0, right: 0, bottom: 0, maxHeight: '78vh', borderRadius: '18px 18px 0 0', paddingBottom: 'calc(10px + env(safe-area-inset-bottom))' } : { top: 0, right: 0, bottom: 0, width: 360 };
      const KEYS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Am', 'Em', 'Bm', 'F#m', 'C#m', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm'];
      const top = String(bar.topText || '');
      const hasTok = tok => new RegExp('(^|\\s)' + tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=\\s|$)', 'i').test(top);
      const togTok = tok => ops.patch({ topText: ccsToggleTop(top, tok) });
      const lastInLine = m.barIdx === lineLen - 1;
      const lab = 'text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1';
      const T = (on, extra) => 'min-h-[54px] rounded-lg border text-[11px] font-bold leading-tight flex flex-col items-center justify-center gap-1 px-1 text-center transition-colors disabled:opacity-30 ' + (on ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-gray-200 text-gray-800 hover:bg-gray-100') + ' ' + (extra || '');
      const tile = (id, on, icon, label, fn, dis, extra) => <button key={id} data-testid={'bm-' + id} disabled={dis} className={T(on, extra)} onClick={fn}>{icon}<span>{label}</span></button>;
      const sym = t => <span className="font-serif text-lg font-black leading-none">{t}</span>;
      const ic = n => <i className={'fas fa-' + n + ' text-sm'}></i>;
      const close = fn => () => { const now = Date.now(); if (CCS_BM.sticky && now - CCS_BM.last > 60000) CCS_BM.sticky = false; const again = CCS_BM.sticky || now - CCS_BM.last < 15000; CCS_BM.last = now; fn(); if (again) { CCS_BM.sticky = true; bump(x => x + 1); } else closeMenu(); };
      const applyTempo = () => { const v = String(tempo).replace(/[^0-9]/g, ''); if (v && (+v < 20 || +v > 400)) return; ops.patch({ tempo: v }); };
      const segno = <svg width="16" height="18" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M9.5 3C8 1 4.5 2 5.5 4.5S10 7.5 8.5 10 4 11.5 3 9.5" /><line x1="11" y1="1.5" x2="3" y2="12.5" /></svg>;
      const coda = <svg width="16" height="16" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="7" cy="7" r="3.5" /><line x1="7" y1="0.5" x2="7" y2="13.5" /><line x1="0.5" y1="7" x2="13.5" y2="7" /></svg>;
      const JUMPS = ['D.C.', 'D.C. al Fine', 'D.C. al Coda', 'D.S.', 'D.S. al Fine', 'D.S. al Coda'];
      return ReactDOM.createPortal(<div data-testid="bar-menu-backdrop" className="no-print" style={{ position: 'fixed', inset: 0, zIndex: 9000, background: 'rgba(0,0,0,.3)' }} onPointerDown={e => { if (e.target === e.currentTarget) onClose(); }} onContextMenu={e => { e.preventDefault(); if (e.target === e.currentTarget) onClose(); }}>
        <div data-testid="bar-menu" role="menu" aria-label="Bar options" className="shadow-2xl border-l border-gray-200 bg-gray-50 text-gray-900 flex flex-col" style={{ position: 'fixed', ...pos }}>
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-white" style={phone ? { borderRadius: '18px 18px 0 0' } : undefined}>
            <div><div className="text-sm font-black">Bar {where ? where.bar : m.barIdx + 1}</div><div className="text-[11px] text-gray-500 font-semibold">{where && where.name ? where.name + ' · ' : ''}Line {where ? where.line : m.lineIdx + 1}{bar.slots && bar.slots.filter(Boolean).length ? ' · ' + bar.slots.filter(Boolean).join('  ') : ''}</div></div>
            {CCS_BM.sticky ? <button data-testid="bm-done" onClick={onClose} className="px-3 py-1.5 rounded-lg bg-gray-900 text-white text-xs font-black">Done</button> : <button aria-label="Close" data-testid="bm-close" onClick={onClose} className="w-9 h-9 rounded-full hover:bg-gray-100 text-gray-500"><i className="fas fa-xmark"></i></button>}
          </div>
          {CCS_BM.sticky && <div data-testid="bm-sticky" className="px-4 py-1.5 text-[11px] font-semibold bg-blue-50 text-blue-800 border-b border-blue-100"><i className="fas fa-thumbtack mr-1"></i>Staying open while you make changes. Tap Done when finished.</div>}
          <div className="overflow-y-auto p-3 space-y-4">
            <div><div className={lab}>Repeats &amp; jumps</div><div className="grid grid-cols-4 gap-1.5">
              {tile('rep-start', bar.leftBar === '|:', sym('\u2016:'), 'Repeat start', () => ops.patch({ leftBar: bar.leftBar === '|:' ? '|' : '|:' }))}
              {tile('rep-end', bar.rightBar === ':|', sym(':\u2016'), 'Repeat end', () => ops.patch(bar.rightBar === ':|' ? { rightBar: lastInLine ? '|' : '', repeatCount: '' } : { rightBar: ':|' }))}
              {tile('rep-prev', bar.slots && bar.slots.length === 1 && bar.slots[0] === '%', sym('%'), 'Repeat previous', () => ops.patch({ slots: bar.slots && bar.slots[0] === '%' ? [''] : ['%'] }))}
              {tile('segno', hasTok('Segno'), segno, 'Segno', () => togTok('Segno'))}
              {tile('coda', hasTok('Coda') && !hasTok('To Coda') && !/al coda/i.test(top), coda, 'Coda', () => togTok('Coda'))}
              {tile('tocoda', hasTok('To Coda'), <span className="text-[10px] font-black">To {coda}</span>, 'To Coda', () => togTok('To Coda'))}
              {tile('fine', hasTok('Fine') && !/al fine/i.test(top), <span className="font-serif italic font-black">Fine</span>, 'Fine', () => togTok('Fine'))}
              {JUMPS.map(j => tile('j-' + j.replace(/[^a-z]/gi, ''), hasTok(j), <span className="font-serif italic font-black text-[12px]">{j.split(' al ')[0]}</span>, j.indexOf(' al ') > 0 ? 'al ' + j.split(' al ')[1] : 'from the ' + (j[2] === 'C' ? 'top' : 'sign'), () => togTok(j)))}
              {['1.', '2.', '3.'].map(v => tile('volta' + v[0], hasTok(v), <span className="w-8 h-3 border-t-2 border-l-2 border-current text-[10px] font-black text-left pl-0.5 leading-3">{v}</span>, v[0] === '1' ? '1st ending' : v[0] === '2' ? '2nd ending' : '3rd ending', () => togTok(v)))}
            </div>
            {bar.rightBar === ':|' && <div className="flex items-center gap-1 mt-1.5"><span className="text-[11px] font-bold text-gray-500 mr-1">Plays</span>{['', 'x2', 'x3', 'x4', 'x8'].map(r => <button key={r || 'n'} data-testid={'bm-plays-' + (r || 'none')} onClick={() => ops.patch({ repeatCount: r })} className={'px-2 py-1 rounded-md border text-[11px] font-bold ' + ((bar.repeatCount || '') === r ? 'bg-blue-600 text-white border-blue-600' : 'bg-white border-gray-300')}>{r || 'twice'}</button>)}</div>}
            </div>
            <div><div className={lab}>Bar lines &amp; rows</div><div className="grid grid-cols-4 gap-1.5">
              {tile('line-single', !bar.rightBar || bar.rightBar === '|', <span className="w-0.5 h-5 bg-current"></span>, 'Single line', () => ops.patch({ rightBar: lastInLine ? '|' : '' }))}
              {tile('line-double', bar.rightBar === '||', <span className="flex gap-0.5"><span className="w-0.5 h-5 bg-current"></span><span className="w-0.5 h-5 bg-current"></span></span>, 'Double line', () => ops.patch({ rightBar: bar.rightBar === '||' ? (lastInLine ? '|' : '') : '||' }))}
              {tile('newrow', false, ic('turn-down'), 'Start new row here', close(ops.newRow), m.barIdx === 0)}
              {tile('joinrow', false, ic('turn-up'), 'Join row above', close(ops.joinUp), !canJoin)}
              {tile('ins-before', false, ic('plus'), 'Insert before', close(() => ops.insert(false)))}
              {tile('ins-after', false, ic('plus'), 'Insert after', close(() => ops.insert(true)))}
              {tile('left', false, ic('arrow-left'), 'Move left', close(() => ops.move(-1)), m.barIdx === 0)}
              {tile('right', false, ic('arrow-right'), 'Move right', close(() => ops.move(1)), lastInLine)}
            </div></div>
            <div><div className={lab}>Meter, tempo &amp; key from this bar</div>
              <div className="flex flex-wrap gap-1">
                {['4/4', '3/4', '2/4', '6/8', '5/4', '7/8', '12/8'].map(ts => <button key={ts} data-testid={'bm-ts-' + ts.replace('/', '-')} onClick={() => ops.patch({ timeSignature: bar.timeSignature === ts ? '' : ts })} className={'px-2.5 py-1.5 rounded-md border text-[12px] font-black ' + (bar.timeSignature === ts ? 'bg-blue-600 text-white border-blue-600' : 'bg-white border-gray-300')}>{ts}</button>)}
                <input data-testid="bm-ts-custom" placeholder="Other: 9/8" defaultValue={bar.timeSignature && !['4/4', '3/4', '2/4', '6/8', '5/4', '7/8', '12/8'].includes(bar.timeSignature) ? bar.timeSignature : ''} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} onBlur={e => { const v = e.target.value.trim(); if (!v) return; if (/^\d{1,2}\/(1|2|4|8|16|32)$/.test(v)) ops.patch({ timeSignature: v }); else e.target.value = ''; }} className="w-24 border border-gray-300 rounded-md px-2 py-1 text-[12px] font-bold bg-white" style={{ fontSize: 16 }} />
              </div>
              <div className="flex items-center gap-1.5 mt-2">
                <span className="font-serif text-lg font-black">{'\u2669'} =</span>
                <input data-testid="bm-tempo" inputMode="numeric" value={tempo} onChange={e => setTempo(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))} onKeyDown={e => { if (e.key === 'Enter') applyTempo(); }} onBlur={applyTempo} placeholder="BPM" className="w-16 border border-gray-300 rounded-md px-2 py-1 font-bold bg-white" style={{ fontSize: 16 }} />
                <select data-testid="bm-key" value={bar.keyChange || ''} onChange={e => ops.patch({ keyChange: e.target.value })} className="flex-1 border border-gray-300 rounded-md px-2 py-1 font-bold bg-white" style={{ fontSize: 16 }}>
                  <option value="">No key change</option>{KEYS.map(k => <option key={k} value={k}>Key: {k}</option>)}</select>
              </div></div>
            <div><div className={lab}>Chord text style for this bar</div>
              <div className="flex items-center gap-1.5">{[['b', 'B', 'font-black'], ['i', 'I', 'italic font-serif'], ['u', 'U', 'underline']].map(([k, l, c]) => { const on = bar.fmt && bar.fmt[k] != null ? !!bar.fmt[k] : !!(gFmt && gFmt[k]); return <button key={k} data-testid={'bm-fmt-' + k} aria-pressed={on} onClick={() => ops.patch({ fmt: { ...(bar.fmt || {}), [k]: !on } })} className={'w-10 h-9 rounded-lg border text-sm ' + c + ' ' + (on ? 'bg-gray-900 text-white border-gray-900' : 'bg-white border-gray-300 text-gray-700')}>{l}</button>; })}
                {bar.fmt && <button data-testid="bm-fmt-reset" onClick={() => ops.patch({ fmt: '' })} className="px-2.5 h-9 rounded-lg border border-gray-300 bg-white text-[11px] font-bold text-gray-600">Same as all chords</button>}</div></div>
            <div><div className={lab}>Text above the bar</div>
              <div className="flex gap-1.5"><input data-testid="bm-text" value={txt} onChange={e => setTxt(e.target.value.slice(0, 40))} onKeyDown={e => { if (e.key === 'Enter') ops.patch({ topText: txt.trim() }); }} onBlur={() => { if (txt.trim() !== top) ops.patch({ topText: txt.trim() }); }} placeholder="e.g. Vamp, Solo, Band out" className="flex-1 border border-gray-300 rounded-md px-2 py-1 font-semibold bg-white" style={{ fontSize: 16 }} /></div></div>
            <div><div className={lab}>Whole line</div><div className="grid grid-cols-4 gap-1.5">
              {tile('l-up', false, ic('arrow-up'), 'Move line up', close(ops.lineUp), m.lineIdx === 0)}
              {tile('l-down', false, ic('arrow-down'), 'Move line down', close(ops.lineDown), m.lineIdx >= (lineCount || 1) - 1)}
              {tile('l-copy', false, ic('copy'), 'Copy line', close(ops.lineCopy))}
              {tile('l-cut', false, ic('scissors'), 'Cut line', close(ops.lineCut))}
              {tile('l-paste', false, ic('paste'), 'Paste line below', close(ops.linePaste), !hasLineClip)}
              {tile('l-addbar', false, ic('plus'), 'Add a bar at the end', close(ops.lineAddBar))}
              {tile('l-equal', false, ic('arrows-left-right'), 'Equal bar widths', close(ops.lineEqual))}
              {tile('l-later', false, ic('indent'), 'Start a bar later', close(ops.lineLater))}
              {tile('l-earlier', false, ic('outdent'), 'Start a bar earlier', close(ops.lineEarlier), !(lineLead > 0))}
              {tile('l-fill', false, ic('left-right'), 'Fill the line', close(ops.lineFill), !(lineLead > 0 || lineTail > 0))}
              {tile('l-break', !!pageBreak, ic('file-circle-plus'), pageBreak ? 'Page break above (on)' : 'New page here', close(ops.lineBreak), m.lineIdx === 0)}
              {tile('l-del', false, ic('trash'), 'Delete line', close(ops.lineDel), false, 'text-red-600')}
            </div></div>
            <div><div className={lab}>Edit</div><div className="grid grid-cols-4 gap-1.5">
              {tile('copy', false, ic('copy'), 'Copy', close(ops.copy))}
              {tile('cut', false, ic('scissors'), 'Cut', close(ops.cut))}
              {tile('paste', false, ic('paste'), 'Paste over', close(() => ops.paste('replace')), !hasClip)}
              {tile('clear', false, ic('eraser'), 'Clear chords', close(() => ops.patch({ slots: [''] })))}
              {tile('paste-before', false, ic('angles-left'), 'Paste before', close(() => ops.paste('insert-before')), !hasClip)}
              {tile('paste-after', false, ic('angles-right'), 'Paste after', close(() => ops.paste('insert-after')), !hasClip)}
              {tile('del', false, ic('trash'), 'Delete bar', close(ops.del), false, 'text-red-600')}
            </div></div>
          </div>
        </div></div>, document.body);
    }
    function PdfChoiceModal({ files, onAsIs, onConvert, onBoth, onCancel }) {
      const n = files.length; const one = n === 1;
      const b = "w-full text-left px-4 py-3 rounded-xl border border-gray-200 hover:border-black hover:bg-gray-50";
      return ReactDOM.createPortal(<div data-testid="pdf-choice" role="dialog" aria-modal="true" className="fixed inset-0 bg-black/60 flex items-end sm:items-center justify-center p-3" style={{ zIndex: 9600 }} onClick={onCancel}>
        <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-4 space-y-2" onClick={e => e.stopPropagation()} style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}>
          <div className="font-black text-base">How do you want to use {one ? 'this file' : n + ' files'}?</div>
          <div className="text-xs text-gray-500 truncate">{files.map(f => f.name).join(', ')}</div>
          <button data-testid="pdf-choice-asis" onClick={onAsIs} className={b}><div className="font-black text-sm">Use as it is</div><div className="text-[11px] text-gray-500">Keep it exactly as it is and read it full screen, like a score reader. Works for any PDF or photo.</div></button>
          <button data-testid="pdf-choice-convert" onClick={onConvert} className={b}><div className="font-black text-sm">Convert to a chart{one ? '' : ' (first file)'}</div><div className="text-[11px] text-gray-500">Turn it into an editable Chord Chart Studio chart. Works best on typed chord sheets.</div></button>
          <button data-testid="pdf-choice-both" onClick={onBoth} className={b}><div className="font-black text-sm">Both</div><div className="text-[11px] text-gray-500">Keep the original in PDF scores and also convert{one ? '' : ' the first one'}.</div></button>
          <button onClick={onCancel} className="w-full py-2 text-xs font-bold text-gray-500 hover:text-black">Cancel</button>
        </div></div>, document.body);
    }
    function PdfLibrary({ onClose, onOpen, onCreateSong, signedIn, onToast }) {
      const [recs, setRecs] = useState([]); const [q, setQ] = useState(''); const [busy, setBusy] = useState(''); const [open, setOpen] = useState(null); const [form, setForm] = useState({});
      const load = async () => { try { const a = await CCS_PDF_DB.all('files'); a.sort((x, y) => (y.added || 0) - (x.added || 0)); setRecs(a); } catch (e) { setBusy('Storage is not available in this browser: ' + (e && e.message || e)); } };
      useEffect(() => { load(); }, []);
      useEffect(() => { const k = e => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);
      const fmtSize = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round((n || 0) / 1024)) + ' KB';
      const addFiles = async fl => { const list = Array.from(fl || []).filter(f => /\.pdf$/i.test(f.name) || f.type === 'application/pdf' || ccsIsImgFile(f)); if (!list.length) { setBusy('Choose PDF files or photos.'); return; } let ok = 0, bad = ''; for (const f of list) { setBusy('Adding ' + f.name + '…'); try { await ccsPdfAddFile(f); ok++; } catch (e) { bad = 'Could not add ' + f.name + ': ' + String(e && (e.detail || e.message) || e).slice(0, 160); } } setBusy(bad); if (ok) onToast(ok + (ok > 1 ? ' files' : ' file') + ' added'); load(); };
      const ql = q.trim().toLowerCase(); const shown = recs.filter(r => !ql || [r.meta && r.meta.title, r.name, r.meta && r.meta.composer, r.meta && r.meta.tags, r.meta && r.meta.key].join(' ').toLowerCase().includes(ql));
      const inp = "w-full border border-gray-300 rounded-lg px-2 py-1.5 text-sm";
      const del = async r => { if (!window.confirm('Remove "' + ((r.meta && r.meta.title) || r.name) + '" from this device? Song entries that use it will ask for the file again.')) return; await CCS_PDF_DB.del('files', r.id); await CCS_PDF_DB.del('blobs', r.id); await CCS_PDF_DB.del('ann', r.id); delete ccsPdfDocs[r.id]; load(); };
      return ReactDOM.createPortal(<div data-testid="pdf-lib" role="dialog" aria-modal="true" aria-label="PDF scores" className="fixed inset-0 bg-black/60 flex items-end sm:items-center justify-center sm:p-4" style={{ zIndex: 9500 }} onClick={onClose}>
        <div className="w-full sm:max-w-2xl bg-white sm:rounded-2xl rounded-t-2xl shadow-2xl flex flex-col" style={{ maxHeight: '92vh', paddingBottom: 'env(safe-area-inset-bottom)' }} onClick={e => e.stopPropagation()}>
          <div className="px-4 pt-4 pb-2 flex items-center gap-2"><div className="font-black text-base flex-1"><i className="fas fa-file-pdf text-red-600 mr-2"></i>PDF scores</div><button onClick={onClose} aria-label="Close" className="px-2 text-gray-500 hover:text-black"><i className="fas fa-xmark"></i></button></div>
          <div className="px-4 pb-2 flex gap-2">
            <input data-testid="pdf-search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search title, composer, tag or key" className={inp} />
            <label className="shrink-0 px-3 py-2 rounded-lg bg-black text-white text-xs font-black uppercase cursor-pointer flex items-center gap-1"><i className="fas fa-plus"></i> Add<input data-testid="pdf-lib-input" type="file" multiple accept=".pdf,image/*" className="hidden" onChange={e => { const f = e.target.files; addFiles(f); e.target.value = ''; }} /></label>
          </div>
          {busy && <div data-testid="pdf-lib-busy" className="px-4 text-xs text-amber-700">{busy}</div>}
          <div className="px-4 pb-4 overflow-y-auto space-y-2" style={{ minHeight: 120 }}>
            {recs.length === 0 && <div className="text-sm text-gray-500 py-6 text-center">No scores yet. Tap Add to bring in PDFs or photos of sheet music. They stay on this device.</div>}
            {shown.map(r => <div key={r.id} data-testid="pdf-card" className="border border-gray-200 rounded-xl p-3">
              <div className="flex items-center gap-2"><div className="min-w-0 flex-1"><div className="font-black text-sm truncate">{(r.meta && r.meta.title) || r.name}</div>
                <div className="text-[11px] text-gray-500 truncate">{[r.meta && r.meta.composer, r.meta && r.meta.key, r.pages + (r.pages === 1 ? ' page' : ' pages'), fmtSize(r.size), r.meta && r.meta.tags].filter(Boolean).join(' · ')}</div></div>
                <button data-testid="pdf-card-open" onClick={() => onOpen(r)} className="px-3 py-2 rounded-lg bg-black text-white text-[11px] font-black uppercase">Open</button></div>
              <div className="flex gap-1.5 mt-2 flex-wrap">
                <button data-testid="pdf-card-info" onClick={() => { setOpen(open && open.id === r.id && open.mode === 'meta' ? null : { id: r.id, mode: 'meta' }); setForm({ ...(r.meta || {}) }); }} className="px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-[11px] font-bold">Details</button>
                <button data-testid="pdf-card-song" onClick={() => { setOpen(open && open.id === r.id && open.mode === 'song' ? null : { id: r.id, mode: 'song' }); setForm({ title: (r.meta && r.meta.title) || r.name, from: 1, to: r.pages }); }} className="px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-[11px] font-bold">Make song entry</button>
                <button onClick={() => del(r)} className="px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-red-50 text-[11px] font-bold text-red-700 ml-auto">Remove</button>
              </div>
              {open && open.id === r.id && open.mode === 'meta' && <div className="mt-2 grid grid-cols-2 gap-2">
                <input aria-label="Title" className={inp + ' col-span-2'} placeholder="Title" value={form.title || ''} onChange={e => setForm({ ...form, title: e.target.value })} />
                <input aria-label="Composer" className={inp} placeholder="Composer / artist" value={form.composer || ''} onChange={e => setForm({ ...form, composer: e.target.value })} />
                <input aria-label="Key" className={inp} placeholder="Key" value={form.key || ''} onChange={e => setForm({ ...form, key: e.target.value })} />
                <input aria-label="Tags" className={inp + ' col-span-2'} placeholder="Tags, separated by commas" value={form.tags || ''} onChange={e => setForm({ ...form, tags: e.target.value })} />
                <button data-testid="pdf-meta-save" onClick={async () => { const nr = { ...r, meta: { title: (form.title || '').slice(0, 120), composer: (form.composer || '').slice(0, 120), key: (form.key || '').slice(0, 20), tags: (form.tags || '').slice(0, 200) } }; await CCS_PDF_DB.put('files', nr); if (ccsPdfDocs[r.id]) ccsPdfDocs[r.id].rec = nr; setOpen(null); load(); }} className="col-span-2 px-3 py-2 rounded-lg bg-black text-white text-xs font-black uppercase">Save details</button>
              </div>}
              {open && open.id === r.id && open.mode === 'song' && <div className="mt-2 space-y-2">
                {!signedIn ? <div className="text-xs text-gray-600">Sign in to make song entries. Setlists need an account, and an entry is what lets a PDF (or part of one) sit in a setlist next to your charts.</div> : <>
                  <div className="text-[11px] text-gray-500">A song entry is a normal song that opens this file at the pages you choose. One book can become many songs.</div>
                  <input aria-label="Song title" className={inp} value={form.title || ''} onChange={e => setForm({ ...form, title: e.target.value })} />
                  <div className="flex items-center gap-2 text-xs">Pages <input aria-label="From page" type="number" min="1" max={r.pages} className={inp + ' !w-20'} value={form.from} onChange={e => setForm({ ...form, from: e.target.value })} /> to <input aria-label="To page" type="number" min="1" max={r.pages} className={inp + ' !w-20'} value={form.to} onChange={e => setForm({ ...form, to: e.target.value })} /></div>
                  <div className="flex gap-2 flex-wrap">
                    <button data-testid="pdf-song-create" onClick={async () => { const a = Math.min(r.pages, Math.max(1, +form.from || 1)), b = Math.min(r.pages, Math.max(a, +form.to || r.pages)); try { await onCreateSong(r, a, b, form.title); setOpen(null); } catch (e) { setBusy('Could not create the entry: ' + (e && e.message || e)); } }} className="px-3 py-2 rounded-lg bg-black text-white text-xs font-black uppercase">Create song entry</button>
                    {(r.bookmarks || []).length > 0 && <button data-testid="pdf-song-split" onClick={async () => { const bm = (r.bookmarks || []).slice().sort((x, y) => x.page - y.page); if (!window.confirm('Create ' + bm.length + ' song entries, one per bookmark?')) return; try { for (let k = 0; k < bm.length; k++) { const a = bm[k].page + 1, b = k + 1 < bm.length ? Math.max(a, bm[k + 1].page) : r.pages; await onCreateSong(r, a, b, bm[k].label, true); } onToast(bm.length + ' song entries created'); setOpen(null); } catch (e) { setBusy('Could not create entries: ' + (e && e.message || e)); } }} className="px-3 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-bold">One song per bookmark ({(r.bookmarks || []).length})</button>}
                  </div></>}
              </div>}
            </div>)}
          </div>
        </div></div>, document.body);
    }
    // ================= v10.6: first-run quick tour (replayable from settings) =================
    const CCS_TOUR = [
      { icon: 'fa-music', title: 'Welcome to Chord Chart Studio', body: ['One place for all your charts, in one clean style that every player can read.', 'This 1-minute tour shows the main things. You can open it again any time from Settings.'] },
      { icon: 'fa-keyboard', title: 'Write a chart quickly', body: ['Tap a bar and type the chord, for example Cmaj7, Dm7 or G7/B.', 'The tools on the left set bars, time signature and extras. The keyboard button at the bottom right helps with chords.', 'Write turns stylus handwriting into chords. Pencil lets you draw freehand on the chart.'] },
      { icon: 'fa-file-import', title: 'Bring in your old charts', body: ['Import text or lyrics with chords, PDFs, and other chart files. Use Import many files for a whole folder at once.', 'Everything comes out in the same style. On a phone, open All tools (the menu) to find Import.'] },
      { icon: 'fa-file-pdf', title: 'Read PDFs like a score reader', body: ['Open PDF scores from All tools to keep PDFs and photos of sheet music exactly as they are. Read them full screen, switch to two pages on a big screen, crop margins, and write on them with Apple Pencil.', 'Make a song entry from a whole PDF, or just some pages, and it can sit in a setlist next to your charts. These files stay on this device.'] },
      { icon: 'fa-sliders', title: 'Make a chart fit you', body: ['Change Capo, switch between ABC and EZ notation, transpose the song, or view it for a Bb, Eb or F instrument.', 'These live in the tool row and in All tools.'] },
      { icon: 'fa-list-ol', title: 'Setlists and gigs', body: ['Put songs in a setlist, jump between them, and press Perform for a full-screen gig view.', 'Page turns work with Bluetooth pedals and keyboards. Half-page turns and pedal keys are in the song list panel inside Perform.'] },
      { icon: 'fa-headphones', title: 'Practise with audio', body: ['Add a recording or a YouTube link to any song. Loop bars, slow it down, and let the chart follow along.', 'Minimise the panel and a slim player bar stays at the bottom. Open Audio from All tools.'] },
      { icon: 'fa-user-group', title: 'Share with your band', body: ['Share sends the chart to your band, and Notes holds comments and your private notes.', 'Everyone sees the same chart without exporting and importing files.'] },
      { icon: 'fa-circle-question', title: 'That is it', body: ['Layout can be Tidy or Classic in All tools.', 'To see this tour again: open your account menu (your initial, top right) and choose Quick tour, or find Quick tour in All tools.'] },
    ];
    function ccsOpenTour() { try { window.dispatchEvent(new Event('ccs-tour')); } catch (e) {} }
    function CcsTour() {
      const [open, setOpen] = useState(false); const [i, setI] = useState(0);
      useEffect(() => {
        let seen = false; try { seen = localStorage.getItem('ccs_tour_done') === '1'; } catch (e) {}
        let t = null; // next 5: the tour opens only from Settings or Tools; short tips appear where they apply instead
        const h = () => { setI(0); setOpen(true); }; window.addEventListener('ccs-tour', h);
        return () => { if (t) clearTimeout(t); window.removeEventListener('ccs-tour', h); };
      }, []);
      const close = () => { setOpen(false); try { localStorage.setItem('ccs_tour_done', '1'); } catch (e) {} };
      useEffect(() => { if (!open) return; const k = e => { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') setI(n => Math.min(CCS_TOUR.length - 1, n + 1)); else if (e.key === 'ArrowLeft') setI(n => Math.max(0, n - 1)); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [open]);
      if (!open) return null;
      const st = CCS_TOUR[i]; const last = i === CCS_TOUR.length - 1;
      return ReactDOM.createPortal(
        <div data-testid="tour" role="dialog" aria-modal="true" aria-label="Quick tour" className="fixed inset-0 z-[300] bg-black/60 flex items-end sm:items-center justify-center p-3" style={{ zIndex: 100000 }}>
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
            <div className="bg-black text-white px-5 py-6 flex items-center gap-4"><div className="w-14 h-14 rounded-full bg-amber-400 text-black flex items-center justify-center text-2xl shrink-0"><i className={`fas ${st.icon}`}></i></div><div className="font-black text-lg leading-tight">{st.title}</div></div>
            <div className="px-5 py-4 space-y-2 text-sm text-gray-700 min-h-[150px]">{st.body.map((t, k) => <p key={k}>{t}</p>)}</div>
            <div className="px-5 pb-2 flex justify-center gap-1.5">{CCS_TOUR.map((_, k) => <button key={k} aria-label={'Step ' + (k + 1)} onClick={() => setI(k)} className={`h-2 rounded-full ${k === i ? 'w-5 bg-black' : 'w-2 bg-gray-300'}`}></button>)}</div>
            <div className="px-4 py-3 flex items-center gap-2">
              <button data-testid="tour-skip" onClick={close} className="px-3 py-2 text-xs font-bold text-gray-500 hover:text-black">{last ? '' : 'Skip'}</button>
              <div className="ml-auto flex gap-2">
                {i > 0 && <button data-testid="tour-back" onClick={() => setI(i - 1)} className="px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 font-bold text-xs">Back</button>}
                <button data-testid="tour-next" onClick={() => last ? close() : setI(i + 1)} className="px-5 py-2 rounded-lg bg-black text-white hover:bg-gray-800 font-black text-xs uppercase">{last ? 'Done' : 'Next'}</button>
              </div>
            </div>
          </div>
        </div>, document.body);
    }
    // next: ChordCharter-style keypad. Roots first; qualities and extensions appear once a root is picked.
    const CCS_KP_RE = /^([A-G][#b]?)([^/]*?)(\/[A-G][#b]?)?((?:_H|_S|_T|_P|\.)*)$/;
    function ccsKpParse(v) { const m = CCS_KP_RE.exec(String(v || '').trim()); return m ? { root: m[1], q: m[2] || '', bass: m[3] ? m[3].slice(1) : '', mods: m[4] || '' } : null; }
    function ccsKpJoin(p) { return p.root + p.q + (p.bass ? '/' + p.bass : '') + p.mods; }
    function ccsKpExt(q, ext) {
      if (ext === 'add9') return q.replace(/add9/, '') + 'add9';
      if (ext === '6') return /^m(?!aj)/.test(q) ? 'm6' : '6';
      const m = /^(maj|m|)7(.*)$/.exec(q); if (m) return m[1] + ext + m[2];
      if (q === '' || q === 'm') return q + ext;
      return q + ext;
    }
    function ccsSongChords(song) {
      const seen = new Set(), out = [];
      (song.sections || []).forEach(sec => (sec.lines || []).forEach(l => (l || []).forEach(b => (b.slots || []).forEach(v => {
        const c = String(v || '').replace(/(_H|_S|_T|_P|\.)+$/, '').trim(); if (!c || !/^[A-G]/.test(c) || seen.has(c)) return; seen.add(c); out.push(c);
      }))));
      return out.slice(0, 24);
    }
    // After bars are added or removed: the last bar of a line closes it with a bar line, and a plain line between two bars is drawn once.
    function ccsFixEnds(line) {
      const L = line.map(b => ({ ...b })); const n = L.length; if (!n) return L;
      for (let i = 0; i < n - 1; i++) if (L[i].rightBar === '|' && (!L[i + 1].leftBar || L[i + 1].leftBar === '|')) L[i].rightBar = '';
      if (!L[n - 1].rightBar) L[n - 1].rightBar = '|';
      return L;
    }
    // Chord text style: Bold / Italic / Underline for all chords (Settings) or for one bar (bar menu). bar.fmt overrides the global choice.
    const ccsReadFmt = () => { try { return { b: true, i: false, u: false, ...(JSON.parse(localStorage.getItem('ccs_chordfmt') || '{}')) }; } catch (e) { return { b: true, i: false, u: false }; } };
    const ccsFmtCls = (g, bar) => { const f = { ...g, ...((bar && bar.fmt) || {}) }; return (f.b ? '' : ' cf-reg') + (f.i ? ' cf-i' : '') + (f.u ? ' cf-u' : ''); };
    // Section (marker) settings: opened by holding or right-clicking a section name, or its ⋯ button
    function CcsSecMenu({ sec, auto, defSize, onPatch, onMove, onDup, onDel, onClose, canUp, canDown }) {
      const [name, setName] = useState(sec.name || ''); const [ask, setAsk] = useState(false);
      useEffect(() => { const k = e => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);
      const f = sec.fmt || {}; const size = sec.size || defSize;
      const lab = 'text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5';
      const btn = on => 'px-2.5 h-9 rounded-lg border text-[12px] font-bold ' + (on ? 'bg-gray-900 text-white border-gray-900' : 'bg-white border-gray-300 text-gray-800');
      return ReactDOM.createPortal(<div data-testid="sec-menu-backdrop" className="no-print fixed inset-0 z-[9000] bg-black/30 flex items-end sm:items-center justify-center" onPointerDown={e => { if (e.target === e.currentTarget) onClose(); }}>
        <div data-testid="sec-menu" className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-2xl p-4 space-y-4 max-h-[92vh] overflow-y-auto" style={{ paddingBottom: 'calc(16px + env(safe-area-inset-bottom))' }}>
          <div className="flex items-center justify-between"><b className="text-sm">Section settings</b><button data-testid="sec-done" onClick={onClose} className="px-3 py-1.5 rounded-lg bg-gray-900 text-white text-xs font-black">Done</button></div>
          <div><div className={lab}>Name</div><input data-testid="sec-name" value={name} onChange={e => setName(e.target.value)} onBlur={() => { if (name !== sec.name) onPatch({ name }); }} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} className="w-full border border-gray-300 rounded-lg px-3 py-2 font-black" style={{ fontSize: 16 }} />
            <div className="flex flex-wrap gap-1 mt-1.5">{['Intro', 'Verse', 'Pre-chorus', 'Chorus', 'Bridge', 'Solo', 'Outro', 'A', 'B'].map(n => <button key={n} onClick={() => { setName(n); onPatch({ name: n }); }} className="px-2 py-1 rounded-md border border-gray-200 bg-gray-50 text-[11px] font-bold">{n}</button>)}</div></div>
          <div><div className={lab}>Colour</div><div className="flex flex-wrap gap-1.5 items-center">
            <button data-testid="sec-col-auto" onClick={() => onPatch({ color: '' })} className={btn(!sec.color)}>{auto ? 'By type' : 'Black'}</button>
            {CCS_SWATCHES.map(c => <button key={c} data-testid={'sec-col-' + c.slice(1)} aria-label={'Colour ' + c} onClick={() => onPatch({ color: c })} className={'w-8 h-8 rounded-full ' + (sec.color === c ? 'ring-2 ring-offset-2 ring-gray-900' : '')} style={{ background: c }}></button>)}</div></div>
          <div><div className={lab}>Size</div><div className="flex flex-wrap gap-1.5 items-center">
            {[['S', 20], ['M', 26], ['L', 30], ['XL', 38], ['XXL', 46]].map(([l, v]) => <button key={l} data-testid={'sec-size-' + l} onClick={() => onPatch({ size: v === defSize ? '' : v })} className={btn(size === v)}>{l}</button>)}
            <span className="flex items-center gap-1 ml-1"><button onClick={() => onPatch({ size: Math.max(12, size - 2) })} className="w-9 h-9 rounded-lg border border-gray-300 font-black">−</button><b className="w-12 text-center text-sm">{size}px</b><button onClick={() => onPatch({ size: Math.min(72, size + 2) })} className="w-9 h-9 rounded-lg border border-gray-300 font-black">+</button></span></div></div>
          <div><div className={lab}>Style</div><div className="flex gap-1.5">{[['b', 'Bold', 'font-black'], ['i', 'Italic', 'italic'], ['u', 'Underline', 'underline']].map(([k, l, c]) => { const on = k === 'b' ? f.b !== false : !!f[k]; return <button key={k} data-testid={'sec-fmt-' + k} onClick={() => onPatch({ fmt: { ...f, [k]: !on } })} className={btn(on) + ' ' + c}>{l}</button>; })}</div></div>
          <div className="grid grid-cols-4 gap-1.5 pt-1 border-t border-gray-100">
            <button disabled={!canUp} onClick={() => onMove(-1)} className="py-2 rounded-lg border border-gray-200 text-[11px] font-bold disabled:opacity-30"><i className="fas fa-arrow-up block mb-0.5"></i>Move up</button>
            <button disabled={!canDown} onClick={() => onMove(1)} className="py-2 rounded-lg border border-gray-200 text-[11px] font-bold disabled:opacity-30"><i className="fas fa-arrow-down block mb-0.5"></i>Move down</button>
            <button onClick={onDup} className="py-2 rounded-lg border border-gray-200 text-[11px] font-bold"><i className="fas fa-copy block mb-0.5"></i>Duplicate</button>
            {ask ? <button data-testid="sec-del-yes" onClick={onDel} className="py-2 rounded-lg bg-red-600 text-white text-[11px] font-black">Delete?</button> : <button data-testid="sec-del" onClick={() => setAsk(true)} className="py-2 rounded-lg border border-red-200 text-red-600 text-[11px] font-bold"><i className="fas fa-trash block mb-0.5"></i>Delete</button>}
          </div>
        </div></div>, document.body);
    }
    // Tapping a time signature on the chart opens only this: pick a meter from this bar on, type another, or remove it
    function CcsTsPop({ at, value, onSet, onClose }) {
      const [num, setNum] = useState(() => (value.split('/')[0] || '')); const [den, setDen] = useState(() => (value.split('/')[1] || '4'));
      useEffect(() => { const k = e => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);
      const phone = window.innerWidth < 640; const W = 300;
      const pos = phone ? { left: 0, right: 0, bottom: 0, borderRadius: '18px 18px 0 0', paddingBottom: 'calc(14px + env(safe-area-inset-bottom))' } : { left: Math.max(8, Math.min(window.innerWidth - W - 8, at.x - 20)), top: Math.max(8, Math.min(window.innerHeight - 280, at.y + 16)), width: W, borderRadius: 16 };
      const COMMON = ['2/4', '3/4', '4/4', '5/4', '6/8', '7/8', '9/8', '12/8', '2/2', '6/4'];
      const pick = v => { onSet(v); onClose(); };
      const custom = () => { const n = parseInt(num, 10), d = parseInt(den, 10); if (n >= 1 && n <= 32 && [1, 2, 4, 8, 16, 32].includes(d)) pick(n + '/' + d); };
      return ReactDOM.createPortal(<div data-testid="ts-pop-backdrop" className="no-print fixed inset-0 z-[9000]" style={{ background: phone ? 'rgba(0,0,0,.3)' : 'transparent' }} onPointerDown={e => { if (e.target === e.currentTarget) onClose(); }}>
        <div data-testid="ts-pop" className="fixed bg-white shadow-2xl border border-gray-200 p-3" style={pos}>
          <div className="flex items-center justify-between mb-2"><b className="text-sm">Time signature</b><button onClick={onClose} aria-label="Close" className="w-8 h-8 rounded-full hover:bg-gray-100 text-gray-500"><i className="fas fa-xmark"></i></button></div>
          <div className="grid grid-cols-5 gap-1.5">{COMMON.map(t => <button key={t} data-testid={'tsp-' + t.replace('/', '-')} onClick={() => pick(t)} className={'h-10 rounded-lg border font-serif font-black text-base ' + (value === t ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-gray-300 hover:bg-gray-50')}>{t}</button>)}</div>
          <div className="flex items-center gap-1.5 mt-2.5"><span className="text-[11px] font-bold text-gray-500">Other</span>
            <input data-testid="tsp-num" inputMode="numeric" value={num} onChange={e => setNum(e.target.value.replace(/[^0-9]/g, '').slice(0, 2))} className="w-12 h-9 border border-gray-300 rounded-lg text-center font-black" style={{ fontSize: 16 }} /><b>/</b>
            <select data-testid="tsp-den" value={den} onChange={e => setDen(e.target.value)} className="h-9 border border-gray-300 rounded-lg px-1 font-black bg-white" style={{ fontSize: 16 }}>{['1', '2', '4', '8', '16', '32'].map(d => <option key={d}>{d}</option>)}</select>
            <button data-testid="tsp-set" onClick={custom} className="ml-auto h-9 px-3 rounded-lg bg-gray-900 text-white text-xs font-black">Set</button></div>
          <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-gray-100"><span className="text-[11px] text-gray-500">Applies from this bar on</span><button data-testid="tsp-remove" onClick={() => pick('')} className="text-[12px] font-bold text-red-600 px-2 py-1 rounded hover:bg-red-50">Remove</button></div>
        </div></div>, document.body);
    }
    // ---- Settings sync across devices (signed in): look, keypad, chord text and page preferences travel with the account.
    // Stored in ccs_users/<uid> as mainPrefs/mainMs, next to the facelift's own fields (the same Firestore rule covers both).
    const CCS_SYNC_KEYS = ['ccs_kp_theme', 'ccs_kp_more', 'ccs_kp_size', 'ccs_kp_auto', 'ccs_keypad_auto_jump_delay', 'ccs_gig_theme', 'ccs_ui_theme', 'ccs_secpal', 'ccs_seccol', 'ccs_look', 'ccs_linegap', 'ccs_font', 'ccs_ctext', 'ccs_cstyle', 'ccs_barnums', 'ccs_sidebar', 'ccs_pedal', 'ccs_halfpage', 'ccs_scroll_speed', 'ccs_countin', 'ccs_instr', 'ccs_chordfmt', 'ccs_notation', 'ccs_simplify'];
    const CCS_MS = { uid: null, t: 0, busy: false, applying: false, loadedAt: Date.now(), listeners: new Set() };
    const ccsSyncMeta = () => { try { return { ms: 0, dirty: false, off: false, st: '', at: 0, ...(JSON.parse(localStorage.getItem('ccs_msync') || '{}')) }; } catch (e) { return { ms: 0, dirty: false, off: false, st: '', at: 0 }; } };
    const ccsSyncPut = m => { try { localStorage.setItem('ccs_msync', JSON.stringify(m)); } catch (e) {} CCS_MS.listeners.forEach(f => { try { f(m); } catch (e) {} }); };
    (function () { try { const raw = Storage.prototype.setItem, rem = Storage.prototype.removeItem; const touch = k => { if (CCS_MS.applying || CCS_SYNC_KEYS.indexOf(k) < 0) return; const m = ccsSyncMeta(); if (m.off) return; m.dirty = true; try { raw.call(localStorage, 'ccs_msync', JSON.stringify(m)); } catch (e) {} clearTimeout(CCS_MS.t); CCS_MS.t = setTimeout(() => ccsSyncNow(), 2500); };
      Storage.prototype.setItem = function (k, v) { raw.call(this, k, v); if (this === window.localStorage) touch(k); }; Storage.prototype.removeItem = function (k) { rem.call(this, k); if (this === window.localStorage) touch(k); }; CCS_MS.raw = raw; CCS_MS.rem = rem; } catch (e) {} })();
    async function ccsSyncNow(manual) {
      const f = window.ccsFb, uid = CCS_MS.uid; if (!f || !uid || CCS_MS.busy) return null; const m = ccsSyncMeta(); if (m.off && !manual) return null; CCS_MS.busy = true; let out = 'ok';
      try {
        const ref = f.doc(f.db, 'ccs_users', uid); const snap = await f.getDoc(ref); const rd = snap.exists() ? snap.data() : null; const rms = rd ? +rd.mainMs || 0 : 0;
        if (rd && rd.mainPrefs && (m.ms === 0 || (rms > m.ms && !m.dirty))) { /* first sync on this device, or another device changed things: take the account's settings */
          let o = {}; try { o = JSON.parse(rd.mainPrefs) || {}; } catch (e) {}
          const changed = CCS_SYNC_KEYS.some(k => (o[k] == null ? null : String(o[k])) !== localStorage.getItem(k));
          CCS_MS.applying = true; CCS_SYNC_KEYS.forEach(k => { if (o[k] != null) CCS_MS.raw.call(localStorage, k, String(o[k])); else CCS_MS.rem.call(localStorage, k); }); CCS_MS.applying = false;
          ccsSyncPut({ ...ccsSyncMeta(), ms: rms, dirty: false, st: 'ok', at: Date.now() }); out = changed ? 'pulled' : 'ok';
        } else if (m.dirty || !rd || !rd.mainPrefs) {
          const o = {}; CCS_SYNC_KEYS.forEach(k => { const v = localStorage.getItem(k); if (v != null) o[k] = v; }); const ms = Date.now();
          await f.setDoc(ref, { mainPrefs: JSON.stringify(o), mainMs: ms, mainDevice: String(navigator.userAgent).slice(0, 80) }, { merge: true });
          ccsSyncPut({ ...ccsSyncMeta(), ms, dirty: false, st: 'ok', at: Date.now() }); out = 'pushed';
        } else ccsSyncPut({ ...ccsSyncMeta(), st: 'ok', at: Date.now() });
      } catch (e) { ccsSyncPut({ ...ccsSyncMeta(), st: e && e.code === 'permission-denied' ? 'rule' : 'err', at: Date.now() }); out = 'err'; }
      CCS_MS.busy = false; return out;
    }
    function CcsPrefSync({ user }) {
      const [pending, setPending] = useState(false);
      useEffect(() => {
        CCS_MS.uid = user && user.uid ? user.uid : null; if (!CCS_MS.uid) return;
        const run = async () => { const r = await ccsSyncNow(); if (r === 'pulled') { if (Date.now() - CCS_MS.loadedAt < 15000 && !sessionStorage.getItem('ccs_msync_rl')) { sessionStorage.setItem('ccs_msync_rl', '1'); location.reload(); } else setPending(true); } };
        const t = setTimeout(run, 1200); const vis = () => { if (document.visibilityState === 'visible') run(); };
        document.addEventListener('visibilitychange', vis); window.addEventListener('online', run);
        return () => { clearTimeout(t); document.removeEventListener('visibilitychange', vis); window.removeEventListener('online', run); };
      }, [user && user.uid]);
      if (!pending) return null;
      return <div data-testid="sync-banner" className="no-print fixed left-1/2 -translate-x-1/2 z-[80] bg-gray-900 text-white rounded-full shadow-2xl pl-4 pr-1.5 py-1.5 flex items-center gap-3 text-[12px] font-bold" style={{ top: 'calc(64px + env(safe-area-inset-top))' }}><i className="fas fa-rotate"></i>Settings changed on another device<button onClick={() => location.reload()} className="px-3 py-1 rounded-full bg-blue-600">Apply</button><button onClick={() => setPending(false)} aria-label="Later" className="px-2 text-gray-400">Later</button></div>;
    }
    function CcsSyncRow({ user, Row }) {
      const [m, setM] = useState(ccsSyncMeta); const [busy, setBusy] = useState(false);
      useEffect(() => { const f = x => setM(x); CCS_MS.listeners.add(f); return () => CCS_MS.listeners.delete(f); }, []);
      const st = !user ? 'Sign in to keep your settings the same on your phone, iPad and computer.' : m.off ? 'Off: this device keeps its own settings.' : m.st === 'rule' ? 'Not allowed by the database rules yet (the facelift rule for ccs_users covers this).' : m.st === 'err' ? 'Could not reach the cloud. Will try again.' : m.at ? 'In sync · ' + new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Waiting to sync';
      return <Row label="Sync settings across devices" hint={st + ' Covers chords, keypad, look and page settings.'} scope="account"><span className="flex gap-1">
        <button data-testid="sync-toggle" disabled={!user} onClick={() => { const n = { ...ccsSyncMeta(), off: !m.off }; ccsSyncPut(n); setM(n); if (!n.off) ccsSyncNow(true); }} className={'px-2.5 py-1.5 rounded-lg border text-xs font-bold ' + (!m.off && user ? 'bg-gray-900 text-white border-gray-900' : 'bg-white border-gray-300')}>{m.off ? 'Off' : 'On'}</button>
        <button data-testid="sync-now" disabled={!user || m.off || busy} onClick={async () => { setBusy(true); const r = await ccsSyncNow(true); setBusy(false); if (r === 'pulled') location.reload(); }} className="px-2.5 py-1.5 rounded-lg border border-gray-300 bg-white text-xs font-bold disabled:opacity-40">{busy ? '…' : 'Sync now'}</button></span></Row>;
    }
    // ---- Keyboard shortcuts (physical keyboard on Mac, PC, iPad). M = ⌘ on Apple devices, Ctrl elsewhere; A = ⌥ / Alt; S = ⇧ Shift.
    const CCS_IS_MAC = /Mac|iPhone|iPad|iPod/.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || navigator.userAgent);
    const CCS_SHORTCUTS = [
      ['Song', [['M+S', 'Save (to your library, or this device)'], ['M+S+S', 'Download a backup file (.ccs)', 'M+A+S'], ['M+O', 'Open a file'], ['A+N', 'New chart (start screen)'], ['M+P', 'Download PDF'], ['M+S+P', 'Download picture (JPG)', 'M+A+P'], ['M+E', 'Export text / ChordPro'], ['M+K', 'Share'], ['M+G', 'Gig mode'], ['M+,', 'Settings'], ['M+/', 'This list (also ? or F1)']]],
      ['Edit', [['M+Z', 'Undo'], ['M+S+Z', 'Redo (also M+Y)'], ['M+C', 'Copy bar'], ['M+X', 'Cut bar (also S+Delete)'], ['M+V', 'Paste over this bar'], ['M+A+V', 'Paste as a new bar after'], ['M+D', 'Duplicate bar'], ['M+Backspace', 'Delete bar (also M+Delete)'], ['A+Backspace', 'Clear the chords in this bar'], ['M+Enter', 'Insert an empty bar after'], ['M+S+Enter', 'Insert an empty bar before']]],
      ['Lines', [['M+S+C', 'Copy line', 'A+S+C'], ['M+S+X', 'Cut line', 'A+S+X'], ['M+S+V', 'Paste line below', 'A+S+V'], ['M+S+D', 'Duplicate line', 'A+S+D'], ['M+S+Backspace', 'Delete line'], ['A+Enter', 'New empty line below'], ['M+A+Enter', 'Start a new line from this bar'], ['A+↑ / A+↓', 'Move line up / down'], ['M+A+] / M+A+[', 'Start the line a bar later / earlier']]],
      ['Bars', [['A+← / A+→', 'Move bar left / right'], ['M+A+→ / M+A+←', 'Make bar wider / narrower'], ['M+A+0', 'Equal bar widths in this line'], ['A+1 … A+4', 'Chords in this bar: 1 (whole bar) to 4'], ['A+[', 'Repeat start |: on / off'], ['A+]', 'Repeat end :| on / off'], ['A+S+T', 'Time signature for this bar'], ['A+M', 'Bar menu (also S+F10)'], ['A+S+M', 'Section settings']]],
      ['Chord', [['Space', 'Another chord in this bar / next chord'], ['Tab / S+Tab', 'Next / previous bar'], ['Enter', 'Next chord'], ['↑ / ↓', 'Line above / below'], ['A+H', 'Hold'], ['A+S', 'Stop (staccato)'], ['A+.', 'Dotted'], ['A+T', 'Tie to next'], ['A+P', 'Push: comes in just before the beat (off-beat)'], ['M+B / M+I / M+U', 'Bold / italic / underline this bar'], ['M+Home / M+End', 'First / last bar']]],
      ['Key & view', [['M+S+↑ / M+S+↓', 'Transpose the song up / down'], ['A+S+↑ / A+S+↓', 'Capo up / down'], ['A+K', 'Show / hide the chord keypad'], ['M+S+F', 'Focus mode'], ['Esc', 'Close a panel, then leave the bar']]],
    ];
    // 'M+S+S' = Mod+Shift+S: every token but the last is a modifier (M, A, S); the last is the key itself
    const ccsKeyName = t => ({ Backspace: CCS_IS_MAC ? '⌫' : 'Backspace', Delete: CCS_IS_MAC ? '⌦' : 'Del', Enter: CCS_IS_MAC ? '↩' : 'Enter', Tab: CCS_IS_MAC ? '⇥' : 'Tab', Esc: 'Esc', Home: CCS_IS_MAC ? '↖' : 'Home', End: CCS_IS_MAC ? '↘' : 'End' })[t] || t;
    const ccsModName = t => t === 'M' ? (CCS_IS_MAC ? '⌘' : 'Ctrl') : t === 'A' ? (CCS_IS_MAC ? '⌥' : 'Alt') : t === 'S' ? (CCS_IS_MAC ? '⇧' : 'Shift') : t;
    const ccsShortLabel = k => k.split(' / ').map(part => part.split(' … ').map(q => { const t = q.split('+'); return t.map((x, i) => i < t.length - 1 ? ccsModName(x) : ccsKeyName(x)); }));
    function CcsShortcuts({ onClose }) {
      const [q, setQ] = useState('');
      useEffect(() => { const k = e => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true); }, []);
      const kbd = 'inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-md border border-gray-300 border-b-2 bg-gray-50 text-[11px] font-black text-gray-800';
      const show = k => ccsShortLabel(k).map((alt, ai) => <span key={ai} className="inline-flex items-center gap-1">{ai > 0 && <span className="text-gray-400 text-[11px] px-0.5">/</span>}{alt.map((combo, ci) => <span key={ci} className="inline-flex items-center gap-0.5">{ci > 0 && <span className="text-gray-400 text-[11px]">…</span>}{combo.map((t, ti) => <kbd key={ti} className={kbd}>{t}</kbd>)}</span>)}</span>);
      const lq = q.trim().toLowerCase();
      return ReactDOM.createPortal(<div data-testid="shortcuts" className="no-print fixed inset-0 z-[9500] bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4" onPointerDown={e => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="bg-white w-full sm:max-w-5xl max-h-[92vh] rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-200"><i className="fas fa-keyboard text-gray-500"></i><b className="text-base">Keyboard shortcuts</b>
            <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Find a shortcut" className="ml-auto w-40 sm:w-56 border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm" style={{ fontSize: 16 }} />
            <button onClick={onClose} aria-label="Close" className="w-9 h-9 rounded-full hover:bg-gray-100 text-gray-500"><i className="fas fa-xmark"></i></button></div>
          <div className="overflow-y-auto p-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {CCS_SHORTCUTS.map(([g, list]) => { const rows = list.filter(([k, d]) => !lq || d.toLowerCase().includes(lq) || g.toLowerCase().includes(lq)); if (!rows.length) return null; return <div key={g}><div className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1.5">{g}</div>
              {rows.map(([k0, d, kw]) => { const k = !CCS_IS_MAC && kw ? kw : k0; return <div key={k0 + d} className="flex items-center justify-between gap-3 py-1.5 border-b border-gray-100"><span className="text-[13px] text-gray-800">{d.replace(/\(also ([^)]*)\)/, (m0, x) => '(also ' + x.split('+').map((t, i, arr) => i < arr.length - 1 ? ccsModName(t) : ccsKeyName(t)).join(CCS_IS_MAC ? '' : '+') + ')')}</span><span className="flex flex-wrap justify-end gap-1 shrink-0">{show(k)}</span></div>; })}</div>; })}
          </div>
          <div className="px-4 py-2 border-t border-gray-100 text-[11px] text-gray-500">{!CCS_IS_MAC && 'Windows: a few keys differ from Mac because Chrome and Edge keep Ctrl+Shift+C (DevTools), Ctrl+Shift+S (Edge web capture) and Ctrl+Shift+P (Firefox private window) for themselves; the Alt versions shown here always work. '}Bar and chord shortcuts work on the selected bar. While you type in a chord box, letters type chords; shortcuts with {CCS_IS_MAC ? '⌘ or ⌥' : 'Ctrl or Alt'} still work. Works with iPad keyboards too (⌘).</div>
        </div></div>, document.body);
    }
    const CCS_KP_THEMES = [
      ['classic', 'Classic', '#111827', '#1f2937', '#ffffff'],
      ['light', 'Light', '#f1f5f9', '#ffffff', '#e2e8f0'],
      ['midnight', 'Midnight', '#000000', '#1c1c1e', '#2c2c2e'],
      ['ocean', 'Ocean', '#0b1f3a', '#123259', '#e0ecff'],
      ['warm', 'Warm', '#2b1d12', '#4a3220', '#fde9cf'],
      ['forest', 'Forest', '#0f2a1d', '#1c4430', '#e3f4e9'],
      ['contrast', 'High contrast', '#000000', '#111111', '#ffffff'],
    ];
    const ccsKpTheme = () => { try { const v = localStorage.getItem('ccs_kp_theme'); return CCS_KP_THEMES.some(t => t[0] === v) ? v : 'classic'; } catch (e) { return 'classic'; } };
    function CcsKpThemePicker({ value, onChange }) {
      return <div data-testid="kp-themes" className="grid grid-cols-4 gap-2 py-2">{CCS_KP_THEMES.map(([k, label, bg, key, q]) => <button key={k} data-kpt-pick={k} onClick={() => onChange(k)} className={'rounded-xl border-2 p-1.5 text-[11px] font-bold text-center ' + (value === k ? 'border-blue-600 bg-blue-50' : 'border-gray-200 bg-white hover:border-gray-400')}>
        <span className="flex gap-1 p-1.5 rounded-lg mb-1" style={{ background: bg }}><span className="flex-1 h-4 rounded" style={{ background: key }}></span><span className="flex-1 h-4 rounded" style={{ background: q }}></span><span className="flex-1 h-4 rounded" style={{ background: k === 'contrast' ? '#facc15' : k === 'ocean' ? '#f59e0b' : k === 'warm' ? '#ea580c' : k === 'forest' ? '#16a34a' : '#2563eb' }}></span></span>{label}</button>)}</div>;
    }
    function CcsKeypad({ song, info, history, onClearHistory, onRemoveHistory, fmt, onRoot, onSet, onNextSlot, onPrevSlot, onNextBar, onSplit, onMod, onClose, autoJump, onAutoJump, pending, countdown, onJumpNow, onStay, onAfterEdit, jumpDelay, onJumpDelay, midiOn, onMidi, onOpenSettings }) {
      const [kpSet, setKpSet] = useState(false);
      const [more, setMoreS] = useState(() => { try { return localStorage.getItem('ccs_kp_more') !== '0'; } catch (e) { return true; } }); const setMore = f => setMoreS(prev => { const n = typeof f === 'function' ? f(prev) : f; try { localStorage.setItem('ccs_kp_more', n ? '1' : '0'); } catch (e) {} return n; }); const [slash, setSlash] = useState(false);
      const chipRef = useRef(null);
      const [kpt, setKpt] = useState(ccsKpTheme); useEffect(() => { const f = () => setKpt(ccsKpTheme()); window.addEventListener('ccs-kptheme', f); return () => window.removeEventListener('ccs-kptheme', f); }, []);
      const [size, setSizeS] = useState(() => { try { return localStorage.getItem('ccs_kp_size') === 'compact' ? 'compact' : 'full'; } catch (e) { return 'full'; } });
      const setSize = v => { setSizeS(v); try { localStorage.setItem('ccs_kp_size', v); } catch (e) {} };
      const landQ = () => typeof window !== 'undefined' && window.innerWidth > window.innerHeight && window.innerHeight < 560;
      const [land, setLand] = useState(landQ); useEffect(() => { const f = () => setLand(landQ()); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
      const lp = useRef(null);
      const chipDown = c => { lp.current = { c, fired: false, t: setTimeout(() => { lp.current && (lp.current.fired = true); if (onRemoveHistory) onRemoveHistory(c); }, 550) }; };
      const chipUp = () => { if (lp.current) clearTimeout(lp.current.t); };
      const bar = info ? (((song.sections.find(x => x.id === info.secId) || {}).lines || [])[info.lineIdx] || [])[info.barIdx] : null;
      const cur = bar ? (bar.slots[info.slotIdx || 0] || '') : '';
      const p = ccsKpParse(cur); const chips = history || [];
      useEffect(() => { const el = chipRef.current; if (el) el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' }); }, [chips.length]);
      useEffect(() => { setSlash(false); }, [info && info.secId, info && info.lineIdx, info && info.barIdx, info && info.slotIdx]);
      const set = (v, edit = true) => { onSet(v); if (edit && onAfterEdit) onAfterEdit(); };
      const root = r => { if (slash && p) { set(ccsKpJoin({ ...p, bass: r })); setSlash(false); return; } if (onRoot && onRoot()) { set(r); return; } set(p && p.root === r ? cur : r + (p ? p.mods : '')); };
      const acc = a => { if (!p) return; if (slash && p.bass) { accBass(a); return; } const base = p.root[0]; const r = p.root === base + a ? base : base + a; set(ccsKpJoin({ ...p, root: r })); };
      const accBass = a => { if (!p || !p.bass) return; const base = p.bass[0]; set(ccsKpJoin({ ...p, bass: p.bass === base + a ? base : base + a })); };
      const qual = q => { if (!p) return; set(ccsKpJoin({ ...p, q: p.q === q ? '' : q })); };
      const ext = e => { if (!p) return; set(ccsKpJoin({ ...p, q: ccsKpExt(p.q, e) })); };
      const back = () => { if (!cur) { onPrevSlot(); return; } if (p && p.mods) { set(ccsKpJoin({ ...p, mods: '' })); return; } if (p && p.bass) { set(ccsKpJoin({ ...p, bass: '' })); return; } if (p && p.q) { set(p.root); return; } set(''); };
      const k = 'h-11 md:h-14 rounded-lg font-black active:scale-95 transition-transform select-none';
      const kRoot = k + ' bg-gray-800 text-white text-lg md:text-2xl hover:bg-gray-700';
      const kQ = k + ' bg-white border border-gray-300 text-gray-900 text-sm md:text-lg hover:bg-gray-100';
      const compact = size === 'compact' || land;
      const kOn = ' !bg-blue-600 !text-white !border-blue-600';
      const QUALS = ['m', 'maj7', 'm7', '7', 'dim', 'aug', 'sus4'];
      const EXTS = ['6', '9', '11', '13', 'add9'];
      const MORE = ['m7b5', 'dim7', '7sus4', 'sus2', '5', 'mMaj7', '69', '7b9', '7#9', '7#11', '7b13', '7#5', 'add11', 'alt'];
      // line and bar numbers run through the whole song, like the bar numbers on the page
      let where = 'Tap a bar';
      if (info) { let lineNo = 0, barNo = 0, secName = ''; for (const sc of song.sections) { if (sc.id === info.secId) { secName = sc.name || ''; for (let l = 0; l < info.lineIdx; l++) barNo += (sc.lines[l] || []).length; lineNo += info.lineIdx; break; } lineNo += sc.lines.length; sc.lines.forEach(l => { barNo += l.length; }); }
        where = (secName ? secName + ' · ' : '') + 'Line ' + (lineNo + 1) + ' · Bar ' + (barNo + info.barIdx + 1) + (bar && bar.slots.length > 1 ? ' · chord ' + ((info.slotIdx || 0) + 1) + '/' + bar.slots.length : ''); }
      return <div data-testid="kp" data-kpt={kpt !== 'classic' ? kpt : undefined} data-noinvert={kpt !== 'classic' ? '' : undefined} className={(kpSet ? 'kp-setopen ' : '') + "no-print fixed bottom-0 left-0 right-0 z-50 bg-gray-900 text-white shadow-[0_-8px_24px_rgba(0,0,0,.35)] px-2 pt-1.5"} style={{ paddingBottom: 'calc(8px + env(safe-area-inset-bottom))' }} onPointerDown={e => e.preventDefault()}>
        <div className={(land ? 'max-w-5xl' : 'max-w-3xl md:max-w-4xl') + ' mx-auto flex flex-col gap-1.5'}>
          <div className="flex items-center gap-2 text-[11px] text-gray-300 min-h-[22px]">
            <span className="font-bold truncate">{where}</span>
            {cur ? <span data-testid="kp-cur" className="px-2 py-0.5 rounded bg-white text-black font-black text-xs">{fmt ? fmt(cur) : cur}</span> : null}
            <span className="flex-1"></span>
            {autoJump && pending && <span className="flex items-center gap-1 text-amber-300 font-bold"><i className="fas fa-stopwatch"></i>{countdown}s<button onClick={onJumpNow} className="px-1.5 rounded bg-blue-600 text-white">Jump</button><button onClick={onStay} className="px-1.5 rounded bg-gray-700">Stay</button></span>}
            <button data-testid="kp-autojump" onClick={onAutoJump} title="Auto jump to the next bar after a short pause" className={'px-1.5 py-0.5 rounded font-black ' + (autoJump ? 'bg-amber-400 text-black' : 'bg-gray-700 text-gray-300')}><i className={'fas ' + (autoJump ? 'fa-bolt' : 'fa-pause')}></i> Auto</button>
            <button data-testid="kp-settings" onClick={() => setKpSet(v => !v)} title="Keypad settings" aria-label="Keypad settings" className={'px-1.5 py-0.5 rounded font-black ' + (kpSet ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-200')}><i className="fas fa-sliders"></i></button>
            {!land && <button data-testid="kp-size" onClick={() => setSize(compact ? 'full' : 'compact')} title={compact ? 'Show the full keypad' : 'Make the keypad smaller'} className="px-1.5 py-0.5 rounded font-black bg-gray-700 text-gray-200"><i className={'fas ' + (compact ? 'fa-up-right-and-down-left-from-center' : 'fa-down-left-and-up-right-to-center')}></i> {compact ? 'Full' : 'Compact'}</button>}
            <button data-testid="kp-close" onClick={onClose} aria-label="Hide keypad" className="px-1.5 text-gray-300 hover:text-white"><i className="fas fa-xmark"></i></button>
          </div>
          {kpSet && <div data-testid="kp-setpanel" className="kp-plain rounded-xl bg-white text-gray-900 p-3 shadow-xl max-h-[62vh] overflow-y-auto" data-noinvert="">
            <div className="flex items-center justify-between mb-1"><b className="text-sm">Keypad settings</b><button onClick={() => setKpSet(false)} className="px-2.5 py-1 rounded-lg bg-gray-900 text-white text-xs font-black">Done</button></div>
            <div className="text-[11px] font-black uppercase tracking-wide text-gray-500 mt-1">Colours</div>
            <CcsKpThemePicker value={kpt} onChange={v => { try { localStorage.setItem('ccs_kp_theme', v); } catch (e) {} setKpt(v); window.dispatchEvent(new Event('ccs-kptheme')); }} />
            {[
              ['Size', <span className="flex gap-1">{[['full', 'Full'], ['compact', 'Compact']].map(([k, l]) => <button key={k} data-kps-size={k} onClick={() => setSize(k)} className={'px-2.5 py-1 rounded-lg text-xs font-bold border ' + (size === k ? 'bg-gray-900 text-white border-gray-900' : 'bg-white border-gray-300')}>{l}</button>)}</span>],
              ['All chord types', <button data-kps-more onClick={() => setMore(v => !v)} className={'px-2.5 py-1 rounded-lg text-xs font-bold border ' + (more ? 'bg-gray-900 text-white border-gray-900' : 'bg-white border-gray-300')}>{more ? 'Shown' : 'Hidden'}</button>],
              ['Auto jump to next bar', <span className="flex gap-1"><button data-kps-auto onClick={onAutoJump} className={'px-2.5 py-1 rounded-lg text-xs font-bold border ' + (autoJump ? 'bg-amber-400 border-amber-400 text-black' : 'bg-white border-gray-300')}>{autoJump ? 'On' : 'Off'}</button>{autoJump && onJumpDelay && [1, 2, 3].map(n => <button key={n} onClick={() => onJumpDelay(n)} className={'px-2 py-1 rounded-lg text-xs font-bold border ' + (jumpDelay === n ? 'bg-gray-900 text-white border-gray-900' : 'bg-white border-gray-300')}>{n}s</button>)}</span>],
              ['Chord history', <button data-kps-clear disabled={!chips.length} onClick={onClearHistory} className="px-2.5 py-1 rounded-lg text-xs font-bold border border-gray-300 bg-white disabled:opacity-40">Clear ({chips.length})</button>],
              onMidi ? ['MIDI keyboard input', <button onClick={onMidi} className={'px-2.5 py-1 rounded-lg text-xs font-bold border ' + (midiOn ? 'bg-gray-900 text-white border-gray-900' : 'bg-white border-gray-300')}>{midiOn ? 'On' : 'Off'}</button>] : null
            ].filter(Boolean).map(([l, c]) => <div key={l} className="flex items-center justify-between gap-2 py-2 border-t border-gray-100"><span className="text-[13px] font-bold">{l}</span>{c}</div>)}
            {onOpenSettings && <button onClick={onOpenSettings} className="mt-1 w-full py-2 rounded-lg bg-gray-100 text-xs font-black"><i className="fas fa-gear mr-1"></i>All settings</button>}
          </div>}
          <div className="relative flex items-center gap-1">
            <div ref={chipRef} data-testid="kp-chips" className="flex-1 flex gap-1 overflow-x-auto no-scrollbar pb-0.5 min-h-[36px] items-center">
              {chips.length ? chips.map(c => <button key={c} onPointerDown={() => chipDown(c)} onPointerUp={chipUp} onPointerLeave={chipUp} onContextMenu={e => e.preventDefault()} onClick={() => { if (lp.current && lp.current.fired) { lp.current = null; return; } onSet(c); onNextSlot(); }} className="shrink-0 h-9 px-2.5 rounded-lg bg-gray-700 hover:bg-gray-600 text-white font-black text-sm" title={'Tap to insert ' + c + ', hold to remove it from history'}>{fmt ? fmt(c) : c}</button>) : <span className="text-[11px] text-gray-400 px-1">Chords you enter show up here for one-tap reuse.</span>}
            </div>
            {chips.length > 0 && <button data-testid="kp-hist-clear" onClick={onClearHistory} className="shrink-0 h-9 px-2 rounded-lg bg-gray-800 border border-gray-600 text-gray-300 hover:text-white text-[11px] font-bold" title="Clear chord history"><i className="fas fa-eraser mr-1"></i>Clear</button>}
          </div>
          {chips.length > 2 && <CcsTip id="kphold" inline text="Tip: hold a chord in the row above to remove it from history" />}
          <div className={land ? 'grid grid-cols-2 gap-2 items-start' : 'flex flex-col gap-1.5'}>
          <div className="flex flex-col gap-1.5">
          <div className="grid grid-cols-9 gap-1">
            {['A', 'B', 'C', 'D', 'E', 'F', 'G'].map(r => <button key={r} data-testid={'kp-root-' + r} onClick={() => root(r)} className={kRoot + ((slash ? p && p.bass && p.bass[0] === r : p && p.root[0] === r) ? ' ring-2 ring-blue-400' : '')}>{r}</button>)}
            <button data-testid="kp-sharp" disabled={!p} onClick={() => acc('#')} className={kRoot + ' disabled:opacity-30' + (p && p.root[1] === '#' ? kOn : '')}>♯</button>
            <button data-testid="kp-flat" disabled={!p} onClick={() => acc('b')} className={kRoot + ' disabled:opacity-30' + (p && p.root[1] === 'b' ? kOn : '')}>♭</button>
          </div>
          </div>
          <div className="flex flex-col gap-1.5">
          {compact && <div data-testid="kp-strip" className={'flex gap-1 overflow-x-auto no-scrollbar' + (p ? '' : ' opacity-40 pointer-events-none')}>
            {QUALS.concat(EXTS).map(q => <button key={q} data-testid={'kp-s-' + q} onClick={() => (EXTS.includes(q) ? ext(q) : qual(q))} className={kQ + ' !h-10 shrink-0 px-3' + (p && p.q === q ? kOn : '')}>{q}</button>)}
            <button onClick={() => setSlash(v => !v)} className={kQ + ' !h-10 shrink-0 px-3' + (slash ? kOn : '')}>{slash ? '/ bass…' : '/'}</button>
            {MORE.map(q => <button key={q} onClick={() => qual(q)} className={kQ + ' !h-10 shrink-0 px-3 text-xs' + (p && p.q === q ? kOn : '')}>{q}</button>)}
            {[['_H', 'Hold'], ['_S', 'Stop'], ['.', 'Dot'], ['_T', 'Tie'], ['_P', 'Push']].map(([m, l]) => <button key={m} title={m === '_P' ? 'Push: the chord comes in just before the beat (off-beat)' : undefined} onClick={() => onMod(m)} className={kQ + ' !h-10 shrink-0 px-3 text-xs' + (p && p.mods.includes(m) ? kOn : '')}>{l}</button>)}
          </div>}
          {!compact && <>
          {<div className={'grid grid-cols-8 gap-1' + (p ? '' : ' opacity-40 pointer-events-none')}>
            {QUALS.map(q => <button key={q} data-testid={'kp-q-' + q} onClick={() => qual(q)} className={kQ + (p && p.q === q ? kOn : '')}>{q}</button>)}
            <button data-testid="kp-more" onClick={() => setMore(v => !v)} className={kQ + ' pointer-events-auto' + (more ? kOn : '')}>{more ? 'Less' : 'More ›'}</button>
          </div>}
          {<div className={'grid grid-cols-6 gap-1' + (p ? '' : ' opacity-40 pointer-events-none')}>
            {EXTS.map(e => <button key={e} data-testid={'kp-x-' + e} onClick={() => ext(e)} className={kQ}>{e}</button>)}
            <button data-testid="kp-slash" onClick={() => setSlash(v => !v)} className={kQ + (slash ? kOn : '')} title="Then tap the bass note">{slash ? '/ bass…' : '/'}</button>
          </div>}
          {more && <div data-testid="kp-morepanel" className={'flex flex-col gap-1' + (p ? '' : ' opacity-40 pointer-events-none')}>
            <div className="grid grid-cols-7 gap-1">{MORE.map(q => <button key={q} onClick={() => qual(q)} className={kQ + ' !h-9 text-xs' + (p && p.q === q ? kOn : '')}>{q}</button>)}</div>
            <div className="grid grid-cols-6 gap-1">
              {[['_H', 'Hold'], ['_S', 'Stop'], ['.', 'Dot'], ['_T', 'Tie'], ['_P', 'Push']].map(([m, l]) => <button key={m} title={m === '_P' ? 'Push: the chord comes in just before the beat (off-beat)' : undefined} onClick={() => onMod(m)} className={kQ + ' !h-9 text-xs' + (p && p.mods.includes(m) ? kOn : '')}>{l}</button>)}
              {p && p.bass ? <><button onClick={() => accBass('#')} className={kQ + ' !h-9 text-xs'}>bass ♯</button><button onClick={() => accBass('b')} className={kQ + ' !h-9 text-xs'}>bass ♭</button></> : null}
            </div>
          </div>}
          </>}
          </div>
          </div>
          <div className="grid grid-cols-6 gap-1">
            <button data-testid="kp-back" onClick={back} className={k + ' bg-gray-700 hover:bg-gray-600'} aria-label="Backspace"><i className="fas fa-delete-left"></i></button>
            <button data-testid="kp-prev" onClick={onPrevSlot} className={k + ' bg-gray-700 hover:bg-gray-600'} aria-label="Previous chord"><i className="fas fa-arrow-left"></i></button>
            <button data-testid="kp-split" onClick={onSplit} className={k + ' col-span-2 bg-gray-700 hover:bg-gray-600 text-sm'} title="Add another chord to this bar">Split bar</button>
            <button data-testid="kp-next" onClick={onNextBar} className={k + ' col-span-2 bg-blue-500 hover:bg-blue-600 text-sm'}>Next bar <i className="fas fa-arrow-right ml-1"></i></button>
          </div>
        </div>
      </div>;
    }
    // next: building blocks for the Settings window (defined once so inputs keep focus while typing)
    const CCS_SET_UI = (() => {
      const Row = ({ label, hint, scope, children, tid }) => <div data-row={tid || label} className="flex items-center justify-between gap-3 py-2.5 border-b border-gray-100 last:border-0"><div className="min-w-0"><div className="text-[13px] font-bold text-gray-900 leading-tight">{label}{scope && <span className={'ml-1.5 align-middle whitespace-nowrap text-[9px] font-black uppercase tracking-wide px-1.5 py-0.5 rounded ' + (scope === 'song' ? 'bg-blue-50 text-blue-700' : 'bg-gray-100 text-gray-500')}>{scope === 'song' ? 'This song' : scope === 'account' ? 'Your account' : (CCS_MS.uid && !ccsSyncMeta().off && CCS_SYNC_KEYS.length ? 'Synced' : 'This device')}</span>}</div>{hint && <div className="text-[11px] text-gray-500 leading-tight mt-0.5">{hint}</div>}</div><div className="shrink-0 flex items-center gap-1.5">{children}</div></div>;
      const Seg = ({ value, opts, onChange, tid }) => <span className="inline-flex border border-gray-300 rounded-lg overflow-hidden bg-white">{opts.map(([v, l]) => <button key={v} data-testid={tid ? tid + '-' + v : undefined} onClick={() => onChange(v)} className={'px-2.5 py-1 text-[12px] font-bold ' + (value === v ? 'bg-gray-900 text-white' : 'hover:bg-gray-100 text-gray-700')}>{l}</button>)}</span>;
      const Num = ({ value, onChange, min, max, step = 1, tid }) => <span className="inline-flex items-center border border-gray-300 rounded-lg bg-white overflow-hidden"><button onClick={() => onChange(Math.max(min, value - step))} className="px-2 py-1 hover:bg-gray-100 font-black" aria-label="Smaller">−</button><input data-testid={tid} type="number" inputMode="numeric" min={min} max={max} value={value} onChange={e => { const v = parseInt(e.target.value, 10); if (!isNaN(v)) onChange(Math.min(max, Math.max(min, v))); }} className="w-12 text-center text-[13px] font-black outline-none py-1" style={{ fontSize: 16 }} /><button onClick={() => onChange(Math.min(max, value + step))} className="px-2 py-1 hover:bg-gray-100 font-black" aria-label="Bigger">+</button></span>;
      const Sel = ({ value, onChange, opts, tid }) => <select data-testid={tid} value={value} onChange={e => onChange(e.target.value)} className="border border-gray-300 rounded-lg px-2 py-1 font-bold bg-white max-w-[12rem]" style={{ fontSize: 14 }}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
      const Tog = ({ on, onChange, tid }) => <button data-testid={tid} role="switch" aria-checked={on} onClick={() => onChange(!on)} className={'w-11 h-6 rounded-full relative transition-colors ' + (on ? 'bg-blue-600' : 'bg-gray-300')}><span className={'absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ' + (on ? 'left-[22px]' : 'left-0.5')}></span></button>;
      const Card = ({ id, icon, title, children }) => <section id={'set-' + id} data-set={id} className="bg-white rounded-xl border border-gray-200 px-3.5 py-1 scroll-mt-16"><h4 className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-gray-500 pt-2.5 pb-1"><i className={'fas fa-' + icon + ' text-gray-400'}></i>{title}</h4>{children}</section>;
      return { Row, Seg, Num, Sel, Tog, Card };
    })();
    // next 5: shrink a chord that does not fit its slot (busy bars, long chords)
    function CcsFit({ children }) {
      const ref = useRef(null); const kRef = useRef(1); const [k, setK] = useState(1);
      React.useLayoutEffect(() => {
        const el = ref.current; if (!el) return; const box = el.parentElement;
        const fit = () => { const row = el.querySelector('.z-10') || el.firstElementChild; if (!row || !box) return; const avail = box.clientWidth - 18, need = row.scrollWidth; const nk = need > avail && avail > 20 ? Math.max(0.5, avail / need) : 1; if (Math.abs(nk - kRef.current) > 0.02) { kRef.current = nk; setK(nk); } };
        fit(); let ro = null; if (window.ResizeObserver) { ro = new ResizeObserver(fit); ro.observe(box); } return () => { if (ro) ro.disconnect(); };
      });
      return <div ref={ref} className="h-full w-full" style={k < 1 ? { transform: `scale(${k})`, transformOrigin: 'left center', width: (100 / k) + '%' } : undefined}>{children}</div>;
    }
    // next 5: Gig mode info strip
    function CcsGigInfo({ dark, title, next, page, pages }) {
      const [now, setNow] = useState(() => Date.now()); const start = useRef(Date.now());
      useEffect(() => { start.current = Date.now(); }, [title]);
      useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
      const el = Math.max(0, Math.floor((now - start.current) / 1000)), mm = Math.floor(el / 60), ss = String(el % 60).padStart(2, '0');
      const clock = new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      return <div data-testid="gig-info" className={'no-print fixed top-2 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-3 py-1 rounded-full text-[12px] font-bold pointer-events-none ' + (dark ? 'bg-white/10 text-gray-200' : 'bg-black/5 text-gray-700')}>
        <span><i className="far fa-clock mr-1"></i>{clock}</span><span title="Time on this song"><i className="fas fa-stopwatch mr-1"></i>{mm}:{ss}</span>{pages > 1 && <span>{page}/{pages}</span>}{next && <span className="max-w-[12rem] truncate">Next: {next}</span>}
      </div>;
    }
    // next 5: one-time tips shown in place
    const ccsTipSeen = id => { try { return localStorage.getItem('ccs_tip_' + id) === '1'; } catch (e) { return true; } };
    const ccsTipDone = id => { try { localStorage.setItem('ccs_tip_' + id, '1'); } catch (e) {} };
    function CcsTip({ id, text, className, arrow = 'down', onDone, zoom, inline, side = 'left' }) {
      const [show, setShow] = useState(() => !ccsTipSeen(id));
      const tipRef = useRef(null);
      // keep the bubble inside the screen (phones: it was cut off at the edge)
      React.useEffect(() => {
        if (!show || inline) return;
        const fit = () => {
          const el = tipRef.current; if (!el) return;
          el.style.translate = '';
          const r = el.getBoundingClientRect(), W = window.innerWidth; let dx = 0;
          if (r.left < 6) dx = 6 - r.left; else if (r.right > W - 6) dx = (W - 6) - r.right;
          if (dx) { const par = el.parentElement, k = par && par.offsetWidth ? par.getBoundingClientRect().width / par.offsetWidth : 1; el.style.translate = (dx / (k || 1)) + 'px 0'; }
        };
        fit(); const t1 = setTimeout(fit, 150), t2 = setTimeout(fit, 700);
        window.addEventListener('resize', fit);
        return () => { clearTimeout(t1); clearTimeout(t2); window.removeEventListener('resize', fit); };
      }, [show, zoom]);
      if (!show) return null;
      const close = e => { if (e) { e.stopPropagation(); e.preventDefault(); } ccsTipDone(id); setShow(false); if (onDone) onDone(); };
      if (inline) return <div data-tip={id} className={'no-print flex items-center gap-2 text-[11px] text-amber-200 ' + (className || '')} onPointerDown={close}><i className="fas fa-lightbulb"></i>{text}<button className="ml-auto text-gray-400 font-bold">Got it</button></div>;
      return <div ref={tipRef} data-tip={id} className={'no-print absolute z-50 ' + (className || '')} style={zoom && zoom !== 1 ? { transform: `scale(${zoom})`, transformOrigin: side + ' ' + (arrow === 'down' ? 'bottom' : 'top') } : undefined} onPointerDown={close}>
        <div className="relative bg-gray-900 text-white text-[12px] font-bold rounded-xl px-3 py-2 shadow-xl whitespace-nowrap flex items-center gap-2">{text}<span className="text-gray-400 text-[10px] font-semibold">Got it</span>
          <span className={'absolute w-3 h-3 bg-gray-900 rotate-45 ' + (arrow === 'down' ? '-bottom-1.5 ' + (side === 'right' ? 'right-3' : 'left-5') : arrow === 'up' ? '-top-1.5 left-5' : '-right-1.5 top-1/2 -translate-y-1/2')}></span></div>
      </div>;
    }
    // next: chord text presets (px at 1-2 chords per bar, 8 lines a page). pos: 'low' | 'line' | 'raised'
    const CCS_CTEXT_PRESETS = {
      classic: { root: 30, acc: 30, tension: 14, number: 18, bass: 24, accPos: 'line', tenPos: 'line', numPos: 'raised' },
      balanced: { root: 30, acc: 24, tension: 18, number: 18, bass: 24, accPos: 'raised', tenPos: 'line', numPos: 'raised' },
      matched: { root: 30, acc: 22, tension: 17, number: 17, bass: 22, accPos: 'raised', tenPos: 'raised', numPos: 'raised' },
      book: { root: 32, acc: 20, tension: 17, number: 17, bass: 22, accPos: 'raised', tenPos: 'low', numPos: 'low' },
    };
    const CCS_POS_TOP = { low: '0.22em', line: '0', raised: '-0.38em' };
    // next: sheet fonts. Bundled ones are free (SIL Open Font License), see fonts/
    const CCS_FONTS = {
      auto: { label: 'Automatic (matches the sheet look)' },
      inter: { label: 'Clean (Inter)', css: 'Inter, system-ui, -apple-system, sans-serif' },
      petaluma: { label: 'Real Book pen (Petaluma Script)', css: '"Petaluma Script", "Marker Felt", cursive', load: '"Petaluma Script"' },
      musejazz: { label: 'Marker (MuseJazz Text)', css: '"MuseJazz Text", "Marker Felt", cursive', load: '"MuseJazz Text"' },
      serif: { label: 'Printed (serif)', css: 'Georgia, "Times New Roman", serif' },
    };
    // next: colour per section type (Settings > Sheet > Section colours)
    const CCS_SEC_TYPES = [['intro', 'Intro / Outro'], ['verse', 'Verse'], ['pre', 'Pre-chorus'], ['chorus', 'Chorus'], ['bridge', 'Bridge'], ['solo', 'Solo / Interlude'], ['other', 'Other']];
    const CCS_SEC_DEFAULT = { intro: '#059669', verse: '#2563eb', pre: '#0891b2', chorus: '#db2777', bridge: '#7c3aed', solo: '#d97706', other: '#4b5563' };
    const CCS_SWATCHES = ['#111827', '#4b5563', '#dc2626', '#ea580c', '#d97706', '#ca8a04', '#16a34a', '#059669', '#0891b2', '#2563eb', '#4f46e5', '#7c3aed', '#c026d3', '#db2777'];
    function ccsSecType(name) {
      const n = String(name || '').toLowerCase();
      if (/pre[\s-]?chorus|build/.test(n)) return 'pre';
      if (/chorus|refrain|hook/.test(n)) return 'chorus';
      if (/verse|^v\d|antara/.test(n)) return 'verse';
      if (/bridge|middle|^b$/.test(n)) return 'bridge';
      if (/solo|interlude|instr|break|fill/.test(n)) return 'solo';
      if (/intro|outro|ending|coda|tag|mukhda/.test(n)) return 'intro';
      return 'other';
    }
    function ccsSecColor(name, pal) { const t = ccsSecType(name); return (pal && pal[t]) || CCS_SEC_DEFAULT[t]; }
    function CcsTopText({ t }) {
      const s = String(t || ''); const ic = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, width: 14, height: 14, viewBox: '0 0 14 14', className: 'inline-block mr-0.5 align-[-2px]' };
      return <>
        {/\bsegno\b/i.test(s) && <svg {...ic}><path d="M9.5 3C8 1 4.5 2 5.5 4.5S10 7.5 8.5 10 4 11.5 3 9.5" /><line x1="11" y1="1.5" x2="3" y2="12.5" /><circle cx="3.5" cy="4.5" r=".8" fill="currentColor" /><circle cx="10.5" cy="9.5" r=".8" fill="currentColor" /></svg>}
        {/^coda$/i.test(s.trim()) && <svg {...ic}><circle cx="7" cy="7" r="3.5" /><line x1="7" y1="0.5" x2="7" y2="13.5" /><line x1="0.5" y1="7" x2="13.5" y2="7" /></svg>}
        {s}
      </>;
    }
    function NavChips({ value, onChange }) {
      const chip = (tok, label) => { const on = new RegExp('(^|\\s)' + tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=\\s|$)', 'i').test(String(value || '')); return <button key={tok} type="button" data-testid={'nav-' + tok} onClick={() => onChange(ccsToggleTop(value, tok))} className={`px-2 py-1 text-[11px] font-bold border ${on ? 'bg-black text-white border-black' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'}`}>{label || tok}</button>; };
      return <div className="space-y-1.5">
        <div className="flex flex-wrap gap-1">{[chip('1.'), chip('2.'), chip('3.'), chip('1/2.', '1–2.')]}<span className="text-[10px] text-gray-400 self-center">endings</span></div>
        <div className="flex flex-wrap gap-1">{[chip('Segno'), chip('Coda'), chip('To Coda'), chip('Fine'), chip('D.S.'), chip('D.C.'), chip('D.S. al Coda'), chip('D.C. al Coda'), chip('D.S. al Fine'), chip('D.C. al Fine')]}</div>
      </div>;
    }

    function PracticePlayer({ song, setSong, readOnly, open, setOpen }) {
      const tracks = Array.isArray(song.audio) ? song.audio : [];
      const [on, setOn] = useState(ccsAudioOn);
      const [selId, setSelId] = useState(tracks[0] ? tracks[0].id : null);
      const [playing, setPlaying] = useState(false); const [cur, setCur] = useState(0); const [dur, setDur] = useState(0);
      const [rate, setRate] = useState(1); const [vol, setVol] = useState(1); const [loop, setLoop] = useState(false);
      const [msg, setMsg] = useState(''); const [missing, setMissing] = useState(false); const [linkIn, setLinkIn] = useState(''); const [adding, setAdding] = useState(false);
      const [drag, setDrag] = useState(null); const [editing, setEditing] = useState(false); const [adv, setAdv] = useState(false); const [busy, setBusy] = useState(''); const [ci, setCi] = useState(null);
      const [cfg, setCfgS] = useState(ccsCountCfg); const [followChart, setFollowChart] = useState(false);
      const [ytCol, setYtColS] = useState(() => { try { const v = localStorage.getItem('ccs_ytcol'); if (v === '0' || v === '1') return v === '1'; } catch (e) {} return window.innerWidth < 640; });
      const [ytSide, setYtSideS] = useState(() => { try { return localStorage.getItem('ccs_ytside') === 'l' ? 'l' : 'r'; } catch (e) { return 'r'; } });
      const setYtCol = v => { setYtColS(v); try { localStorage.setItem('ccs_ytcol', v ? '1' : '0'); } catch (e) {} };
      const setYtSide = v => { setYtSideS(v); try { localStorage.setItem('ccs_ytside', v); } catch (e) {} };
      const aEl = useRef(null); const ytBox = useRef(null); const ytP = useRef(null); const eng = useRef(null); const urlRef = useRef(null); const fileIn = useRef(null); const reIn = useRef(null);
      const resume = useRef(null); const ciT = useRef([]); const acRef = useRef(null); const taps = useRef([]); const loopRef = useRef(false); loopRef.current = loop;
      const track = tracks.find(t => t.id === selId) || tracks[0] || null; const tid = track ? track.id : null;
      const pitch = track && Number.isFinite(track.pitch) ? track.pitch : 0; const pr = Math.pow(2, pitch / 12); const prRef = useRef(1); prRef.current = pr;
      const tBpm = track && track.bpm > 0 ? track.bpm : 0; const sBpm = parseFloat(song.tempo) || 0; const start = track && track.start > 0 ? track.start : 0; const endT = track && track.end > 0 ? track.end : 0;
      const follow = !!(track && track.follow && tBpm && sBpm); const effRate = follow ? Math.max(0.25, Math.min(2, sBpm / tBpm)) : rate; const effRef = useRef(1); effRef.current = effRate;
      const pBpm = tBpm ? tBpm * effRate : 0;
      const [followForm, setFollowForm] = useState(true); const [lb, setLb] = useState({ a: null, b: null }); const [lbOn, setLbOn] = useState(false); const [pick, setPick] = useState(null);
      const [tr, setTr] = useState({ on: false, step: 4, every: 2, target: 0 }); const [lc, setLc] = useState(0);
      const rm = useMemo(() => ccsRoadmap(song), [song.sections]); const rmRef = useRef(rm); rmRef.current = rm;
      const LR = useRef({}); LR.current = { tBpm, start, ts: song.timeSignature, lb, lbOn, form: followForm, pBpm, tr, sBpm, follow }; const lcRef = useRef(0); const wrapRef = useRef(null); const dockRef = useRef(null);
      const loopRegion = () => {
        const c = LR.current, r = rmRef.current; if (!c.lbOn || c.lb.a == null || !c.tBpm) return null; const bl = 60 / c.tBpm * ccsBeatsOf(c.ts);
        let a = c.lb.a, b = c.lb.b == null ? c.lb.a : c.lb.b; if (b < a) { const x = a; a = b; b = x; }
        let sa = a, sb = b; if (c.form && r && r.seq.length) { sa = r.seq.indexOf(a); if (sa < 0) return null; sb = r.seq.findIndex((x, k) => k >= sa && x === b); if (sb < 0) sb = sa + (b - a); }
        return { t0: c.start + sa * bl, t1: c.start + (sb + 1) * bl, a, b };
      };
      wrapRef.current = () => {
        lcRef.current += 1; setLc(lcRef.current); const c = LR.current;
        if (c.tr.on && c.tBpm && !c.follow && lcRef.current % Math.max(1, c.tr.every) === 0) { const target = c.tr.target > 0 ? c.tr.target : (c.sBpm || c.tBpm); const nb = Math.min(target, Math.round(c.pBpm) + Math.max(1, c.tr.step)); if (nb > Math.round(c.pBpm)) setRate(Math.max(0.25, Math.min(2, nb / c.tBpm))); }
      };
      const setCfg = p => setCfgS(c => { const n = { ...c, ...p }; try { localStorage.setItem('ccs_countin', JSON.stringify(n)); } catch (e) {} return n; });
      const patchTrack = (id, patch) => setSong(s => ({ ...s, audio: (Array.isArray(s.audio) ? s.audio : []).map(a => { if (a.id !== id) return a; const n = { ...a, ...patch }; Object.keys(patch).forEach(k => { const v = patch[k]; if (v === null || v === undefined || v === '' || v === false || (k === 'pitch' && v === 0) || (k === 'start' && v <= 0) || (k === 'end' && v <= 0)) delete n[k]; }); return n; }) }));
      useEffect(() => { if (!tracks.some(t => t.id === selId)) setSelId(tracks[0] ? tracks[0].id : null); }, [song.audio]);
      const setOnP = v => { setOn(v); try { localStorage.setItem('ccs_audio_on', v ? '1' : '0'); } catch (e) {} };
      const cancelCount = () => { ciT.current.forEach(clearTimeout); ciT.current = []; setCi(null); };
      // load the selected track (re-runs when the pitch changes)
      useEffect(() => {
        let dead = false; setPlaying(false); setCur(0); setDur(0); setMsg(''); setMissing(false); eng.current = null; cancelCount();
        const stopOld = () => { try { if (aEl.current) { aEl.current.pause(); aEl.current.removeAttribute('src'); aEl.current.load(); } } catch (e) {} try { if (ytP.current && ytP.current.destroy) ytP.current.destroy(); } catch (e) {} ytP.current = null; if (urlRef.current) { try { URL.revokeObjectURL(urlRef.current); } catch (e) {} urlRef.current = null; } };
        stopOld(); if (!track || !on) return () => { dead = true; stopOld(); };
        const useAudio = (src) => { const a = aEl.current; if (!a || dead) return; a.src = src; a.loop = false; try { a.preservesPitch = true; a.webkitPreservesPitch = true; a.mozPreservesPitch = true; } catch (e) {} a.volume = 1; try { a.load(); } catch (e) {}
          const P = () => prRef.current; a.playbackRate = effRef.current / P();
          eng.current = { play: () => a.play().catch(e => setMsg('This browser would not start the audio. Tap play again.')), pause: () => a.pause(), seek: t => { try { a.currentTime = Math.max(0, t / P()); } catch (e) {} }, rate: r => { a.playbackRate = Math.max(0.0625, Math.min(16, r / P())); }, vol: v => { a.volume = v; }, loop: () => {}, cur: () => (a.currentTime || 0) * P(), dur: () => a.duration * P() };
          if (resume.current) { const rs = resume.current; resume.current = null; a.addEventListener('loadedmetadata', () => { try { a.currentTime = Math.max(0, rs.t / P()); } catch (e) {} if (rs.playing) a.play().catch(() => {}); }, { once: true }); } };
        (async () => {
          const shifted = async (blob) => { if (!pitch) return blob; setBusy('Shifting pitch…'); try { const o = await ccsPitchRender(blob, pitch); return o; } catch (e) { if (!dead) setMsg(e && e.message === 'too-long' ? 'This recording is too long to shift in pitch (over 20 minutes).' : 'This browser could not shift the pitch of that audio. It is playing at its original pitch.'); return blob; } finally { if (!dead) setBusy(''); } };
          if (track.kind === 'file') {
            let blob = await ccsAudioGet(track.id); if (dead) return; if (!blob) { setMissing(true); return; }
            const aiff = /\.(aiff?|aifc)$/i.test(track.name || '') || /aiff/i.test(blob.type || '');
            if (aiff) { let can = ''; try { can = new Audio().canPlayType('audio/aiff') || new Audio().canPlayType('audio/x-aiff'); } catch (e) {} if (!can) { try { blob = ccsAiffToWav(await blob.arrayBuffer()); } catch (e) { setMsg(e.message === 'aiff-compressed' ? 'This AIFF is compressed. Export it as WAV or MP3 and add that instead.' : 'This AIFF file could not be read. Export it as WAV or MP3 and add that instead.'); return; } } }
            const out = await shifted(blob); if (dead) return; if (out === blob && pitch) prRef.current = 1;
            urlRef.current = URL.createObjectURL(out); useAudio(urlRef.current);
          } else if (track.kind === 'link') {
            const L = ccsAudioLink(track.url); if (!L || L.kind === 'blocked') { setMsg('This link cannot be played here.'); return; }
            if (L.kind === 'direct') {
              if (pitch) { try { const r = await fetch(L.url); const b = await r.blob(); const out = await shifted(b); if (dead) return; urlRef.current = URL.createObjectURL(out); useAudio(urlRef.current); return; } catch (e) { if (!dead) { prRef.current = 1; setMsg('That link does not allow pitch change. Add the audio as a file to shift its pitch.'); } } }
              useAudio(L.url); return; }
            if (pitch) setMsg('Pitch change does not work with YouTube links. Add the audio as a file instead.');
            try { const YT = await ccsLoadYt(); if (dead || !ytBox.current) return; const holder = document.createElement('div'); ytBox.current.innerHTML = ''; ytBox.current.appendChild(holder);
              ytP.current = new YT.Player(holder, { width: '200', height: '113', videoId: L.id, playerVars: { playsinline: 1, rel: 0, controls: 0, modestbranding: 1, disablekb: 1 }, events: {
                onReady: () => { const p = ytP.current; prRef.current = 1; eng.current = { play: () => p.playVideo(), pause: () => p.pauseVideo(), seek: t => p.seekTo(t, true), rate: r => { try { p.setPlaybackRate(r); } catch (e) {} }, vol: v => p.setVolume(Math.round(v * 100)), loop: () => {}, cur: () => p.getCurrentTime(), dur: () => p.getDuration() }; setDur(p.getDuration() || 0); try { p.setPlaybackRate(effRef.current); } catch (e) {} },
                onStateChange: e => { if (e.data === 1) setPlaying(true); else if (e.data === 2 || e.data === 5 || e.data === -1) setPlaying(false); else if (e.data === 0) { setPlaying(false); onEndedRef.current && onEndedRef.current(); } },
                onError: () => setMsg('YouTube would not play this video here (the owner may have blocked embedding). Try another link or add the audio as a file.') } });
            } catch (e) { setMsg('Could not reach YouTube. Check your connection.'); }
          }
        })();
        return () => { dead = true; stopOld(); };
      }, [tid, on, pitch]);
      const onEndedRef = useRef(null);
      onEndedRef.current = () => { const e = eng.current; if (loopRef.current && e) { e.seek(start); e.play(); } else if (e) { e.seek(start); setCur(start); } };
      useEffect(() => {
        const a = aEl.current; if (!a) return; const upd = () => { setCur((a.currentTime || 0) * prRef.current); if (isFinite(a.duration)) setDur(a.duration * prRef.current); };
        const ev = { timeupdate: upd, loadedmetadata: upd, durationchange: upd, play: () => setPlaying(true), pause: () => setPlaying(false), ended: () => { setPlaying(false); onEndedRef.current && onEndedRef.current(); }, error: () => { if (a.getAttribute('src')) setMsg(track && track.kind === 'link' ? 'This link would not play. It must point straight to an audio file (mp3, wav, aac, m4a) that allows playing on other sites.' : 'This browser cannot play that file. Try MP3 or WAV.'); } };
        Object.keys(ev).forEach(k => a.addEventListener(k, ev[k])); return () => Object.keys(ev).forEach(k => a.removeEventListener(k, ev[k]));
      }, [tid, on, pitch]);
      useEffect(() => { if (!track || track.kind !== 'link' || !/youtu/i.test(track.url || '')) return; const iv = setInterval(() => { const e = eng.current; if (e) { try { setCur(e.cur() || 0); const d = e.dur(); if (d) setDur(d); } catch (x) {} } }, 250); return () => clearInterval(iv); }, [tid]);
      useEffect(() => { if (eng.current) eng.current.rate(effRate); }, [effRate, tid, dur, pitch]);
      useEffect(() => { if (eng.current) eng.current.vol(vol); }, [vol, tid, dur]);
      // end marker / repeat between downbeat and end
      useEffect(() => { if (!playing || !endT) return; const iv = setInterval(() => { const e = eng.current; if (!e) return; if ((e.cur() || 0) >= endT - 0.02) { if (loopRef.current) { e.seek(start); wrapRef.current && wrapRef.current(); } else { e.pause(); e.seek(start); setCur(start); } } }, 50); return () => clearInterval(iv); }, [playing, endT, start, tid]);
      // loop selected bars
      useEffect(() => { if (!playing || !lbOn) return; const iv = setInterval(() => { const e = eng.current; const R = loopRegion(); if (!e || !R) return; const c = e.cur() || 0; if (c >= R.t1 - 0.02) { e.seek(R.t0); wrapRef.current && wrapRef.current(); } else if (c < R.t0 - 0.15) e.seek(R.t0); }, 40); return () => clearInterval(iv); }, [playing, lbOn, lb, tid]);
      useEffect(() => { if (!lbOn) { lcRef.current = 0; setLc(0); } }, [lbOn, lb]);
      useEffect(() => { const clear = () => document.querySelectorAll('.ccs-loopsel').forEach(n => n.classList.remove('ccs-loopsel')); if (lb.a == null || (!lbOn && !pick)) { clear(); return; } const bars = document.querySelectorAll('[data-bid]'); let a = lb.a, b = lb.b == null ? lb.a : lb.b; if (b < a) { const x = a; a = b; b = x; } clear(); for (let k = a; k <= b && k < bars.length; k++) bars[k].classList.add('ccs-loopsel'); return clear; }, [lb, lbOn, pick, song.sections]);
      useEffect(() => {
        if (!pick) return;
        const h = e => { const el = e.target && e.target.closest ? e.target.closest('[data-bid]') : null; if (!el) return; e.preventDefault(); e.stopPropagation(); const idx = Array.prototype.indexOf.call(document.querySelectorAll('[data-bid]'), el); if (idx < 0) return; if (pick === 'a') { setLb({ a: idx, b: null }); setPick('b'); } else { setLb(l => ({ a: Math.min(l.a, idx), b: Math.max(l.a, idx) })); setPick(null); setLbOn(true); } };
        document.body.classList.add('ccs-picking'); document.addEventListener('click', h, true); return () => { document.body.classList.remove('ccs-picking'); document.removeEventListener('click', h, true); };
      }, [pick]);
      useEffect(() => { const el = dockRef.current; const set = v => { try { document.documentElement.style.setProperty('--ccs-dock', v + 'px'); } catch (e) {} }; if (!el) { set(0); return; } set(el.offsetHeight); let ro = null; try { ro = new ResizeObserver(() => set(el.offsetHeight)); ro.observe(el); } catch (e) {} return () => { if (ro) ro.disconnect(); set(0); }; }, [open, adv, on, tid, pick, lb.a, tr.on]);
      // highlight the bar being played in the chart
      useEffect(() => {
        const clear = () => document.querySelectorAll('.ccs-playhead').forEach(n => n.classList.remove('ccs-playhead'));
        if (!followChart || !playing || !tBpm) { clear(); return; }
        const beats = ccsBeatsOf(song.timeSignature); const barLen = 60 / tBpm * beats;
        const iv = setInterval(() => { const e = eng.current; if (!e) return; const t = (e.cur() || 0) - start; if (t < 0) { clear(); return; } const q = Math.floor(t / barLen + 1e-6); const rq = rmRef.current; const idx = (LR.current.form && rq && rq.seq.length) ? (q < rq.seq.length ? rq.seq[q] : -1) : q; const bars = document.querySelectorAll('[data-bid]'); const el = bars[idx]; if (!el) { clear(); return; } if (el.classList.contains('ccs-playhead')) return; clear(); el.classList.add('ccs-playhead'); ccsScrollVisible(el); }, 120);
        return () => { clearInterval(iv); clear(); };
      }, [followChart, playing, tBpm, start, song.timeSignature, tid]);
      const startCount = (done) => {
        const beats = cfg.beats === 'auto' ? ccsBeatsOf(song.timeSignature) : cfg.beats; const bpm = pBpm || sBpm || 100; const dt = 60 / bpm;
        try { const AC = window.AudioContext || window.webkitAudioContext; if (!acRef.current) acRef.current = new AC(); const ac = acRef.current; if (ac.resume) ac.resume(); const t0 = ac.currentTime + 0.08;
          for (let i = 0; i < beats; i++) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = i === 0 ? 1600 : 1100; o.connect(g); g.connect(ac.destination); const t = t0 + i * dt; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.6, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07); o.start(t); o.stop(t + 0.09); } } catch (e) {}
        cancelCount(); for (let i = 0; i < beats; i++) ciT.current.push(setTimeout(() => setCi({ n: i + 1, total: beats }), 80 + i * dt * 1000));
        ciT.current.push(setTimeout(() => { setCi(null); ciT.current = []; done(); }, 80 + beats * dt * 1000));
      };
      const playPause = () => { const e = eng.current; if (!e) return; if (ci) { cancelCount(); return; } if (playing) { e.pause(); return; }
        const c = e.cur() || 0; const top = c <= 0.05 || Math.abs(c - start) < 0.06 || c >= (dur || 1e9) - 0.1 || (endT && c >= endT - 0.05); if (top) { e.seek(start); setCur(start); }
        const go = () => e.play(); if (cfg.on && (cfg.when === 'always' || top)) startCount(go); else go(); };
      const stop = () => { cancelCount(); const e = eng.current; if (!e) return; e.pause(); e.seek(start); setCur(start); };
      const jump = d => { const e = eng.current; if (!e) return; const t = Math.max(0, Math.min((dur || 1e9) - 0.05, (e.cur() || 0) + d)); e.seek(t); setCur(t); };
      useEffect(() => { try { if (!('mediaSession' in navigator) || !track || !on) return; navigator.mediaSession.metadata = new MediaMetadata({ title: track.name || 'Practice audio', artist: song.title || 'Chord Chart Studio' });
        const h = (n, f) => { try { navigator.mediaSession.setActionHandler(n, f); } catch (e) {} }; h('play', () => eng.current && eng.current.play()); h('pause', () => eng.current && eng.current.pause()); h('stop', () => stop()); h('seekbackward', () => jump(-10)); h('seekforward', () => jump(10)); } catch (e) {} }, [tid, on]);
      useEffect(() => { if (!on) { cancelCount(); if (eng.current) { try { eng.current.pause(); } catch (e) {} } } }, [on]);
      useEffect(() => () => { ciT.current.forEach(clearTimeout); try { acRef.current && acRef.current.close(); } catch (e) {} }, []);
      const setPitch = n => { const v = Math.max(-6, Math.min(6, n)); if (!track || v === pitch) return; const e = eng.current; resume.current = e ? { t: e.cur() || 0, playing } : null; patchTrack(track.id, { pitch: v }); };
      const tap = () => { const now = Date.now(); const a = taps.current; if (a.length && now - a[a.length - 1] > 2200) a.length = 0; a.push(now); if (a.length >= 3) { const iv = (a[a.length - 1] - a[0]) / (a.length - 1); const b = Math.round(60000 / iv); if (b >= 20 && b <= 400 && track) patchTrack(track.id, { bpm: b }); } if (a.length > 8) a.shift(); };
      const addFiles = async (files) => {
        const list = Array.from(files || []); if (!list.length) return; const added = []; let note = '';
        for (const f of list) {
          if (!/\.(wav|wave|mp3|aiff?|aifc|aac|m4a|mp4|ogg|oga|opus|flac|caf)$/i.test(f.name) && !/^audio\//.test(f.type)) { note = f.name + ' is not an audio file.'; continue; }
          if (f.size > CCS_AUDIO_MAX) { note = f.name + ' is too large (over 120 MB). Export a shorter or MP3 version.'; continue; }
          const id = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
          try { await ccsAudioPut(id, f); } catch (e) { note = 'There is not enough space on this device to keep ' + f.name + '.'; continue; }
          added.push({ id, kind: 'file', name: f.name.slice(0, 120), size: f.size, type: f.type || '' });
        }
        try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
        if (added.length) { setSong(s => ({ ...s, audio: [...(Array.isArray(s.audio) ? s.audio : []), ...added].slice(0, 8) })); setSelId(added[0].id); setOnP(true); }
        setMsg(note);
      };
      const addLink = () => { const L = ccsAudioLink(linkIn); if (!L) { setMsg('Paste a full link that starts with https://'); return; } if (L.kind === 'blocked') { setMsg('Spotify, Apple Music, SoundCloud and similar services do not allow playing their music inside other apps. Paste a YouTube link or a direct link to an mp3/wav/m4a file instead.'); return; }
        const id = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); const name = L.kind === 'yt' ? 'YouTube ' + L.id : (decodeURIComponent((L.url.split('?')[0].split('/').pop() || '')) || 'Linked audio').slice(0, 80);
        setSong(s => ({ ...s, audio: [...(Array.isArray(s.audio) ? s.audio : []), { id, kind: 'link', name, url: L.kind === 'yt' ? L.url : linkIn.trim() }].slice(0, 8) })); setSelId(id); setLinkIn(''); setAdding(false); setMsg(''); setOnP(true); };
      const removeTrack = async (t) => { if (eng.current) { try { eng.current.pause(); } catch (e) {} } if (t.kind === 'file') await ccsAudioDel(t.id); setSong(s => { const a = (Array.isArray(s.audio) ? s.audio : []).filter(x => x.id !== t.id); const n = { ...s }; if (a.length) n.audio = a; else delete n.audio; return n; }); };
      const reattach = async (f) => { if (!f || !track) return; try { await ccsAudioPut(track.id, f); setMissing(false); setSelId(null); setTimeout(() => setSelId(track.id), 0); } catch (e) { setMsg('Could not keep that file on this device.'); } };
      const ytTrack = !!(track && track.kind === 'link' && /youtu/i.test(track.url || '') && on);
      const hidden = (!open && (!tracks.length || !on));
      const wrap = (inner) => (<>
        <audio ref={aEl} preload="metadata" playsInline className="hidden"></audio>
        {ytTrack && !hidden && (() => { const L = ytSide === 'l'; const SL = 34;
          const tf = ytCol ? `translateX(${L ? 'calc(-100% + ' + SL + 'px)' : 'calc(100% - ' + SL + 'px)'})` : `translateX(${L ? '8px' : '-8px'})`;
          return <div data-testid="yt-float" data-collapsed={ytCol ? '1' : '0'} data-side={ytSide} className="fixed z-[129]" style={{ top: window.innerWidth >= 1024 ? 56 : 112, [L ? 'left' : 'right']: 0, transform: tf, transition: 'transform .22s ease', width: 200 }}>
            <div ref={ytBox} className="w-[200px] h-[113px] bg-black overflow-hidden shadow-xl border border-white/20 rounded"></div>
            {ytCol
              ? <button data-testid="yt-expand" aria-label="Show video" onClick={() => setYtCol(false)} className="absolute flex items-center justify-center bg-black/55 text-white rounded" style={{ top: 0, bottom: 0, width: SL, [L ? 'right' : 'left']: 0 }}><i className={`fas fa-chevron-${L ? 'right' : 'left'}`}></i></button>
              : <div className="absolute flex gap-1" style={{ top: 4, [L ? 'right' : 'left']: 4 }}>
                  <button data-testid="yt-collapse" aria-label="Hide video to the side" onClick={() => setYtCol(true)} className="w-7 h-7 rounded-full bg-black/60 text-white text-[11px] flex items-center justify-center"><i className={`fas fa-chevron-${L ? 'left' : 'right'}`}></i></button>
                  <button data-testid="yt-side" aria-label="Move video to the other side" onClick={() => setYtSide(L ? 'r' : 'l')} className="w-7 h-7 rounded-full bg-black/60 text-white text-[11px] flex items-center justify-center"><i className="fas fa-left-right"></i></button>
                </div>}
          </div>; })()}
        {ci && <div data-testid="countin" aria-live="assertive" className="fixed inset-0 z-[140] flex items-center justify-center pointer-events-none"><div className="w-40 h-40 rounded-full bg-black/80 text-amber-300 text-7xl font-black flex items-center justify-center border-4 border-amber-300 shadow-2xl">{ci.n}</div></div>}
        {inner}
        {editing && track && <WaveEditor track={track} tBpm={tBpm} start={start} endT={endT} beats={ccsBeatsOf(song.timeSignature)} effRate={effRate} playing={playing} getCur={() => (eng.current ? (eng.current.cur() || 0) : 0)} seek={t => { if (eng.current) { eng.current.seek(t); setCur(t); } }} onPlay={playPause} onStop={stop} patchTrack={patchTrack} readOnly={readOnly} onClose={() => setEditing(false)} />}
      </>);
      if (hidden) return wrap(null);
      const btn = "w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center disabled:opacity-30";
      const sm = "px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/25 text-[11px] font-bold disabled:opacity-30";
      const num = "w-16 bg-gray-800 border border-white/20 rounded px-1.5 py-1 text-xs text-center";
      const ready = !!eng.current && !missing && !busy; const shown = drag != null ? drag : cur;
      if (!open) return wrap(
        <div ref={dockRef} data-testid="audio-mini" role="region" aria-label="Practice audio player" className="fixed left-0 right-0 bottom-0 z-[130] bg-gray-900/95 text-white border-t-2 border-white/20 shadow-2xl backdrop-blur" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
          <div className="max-w-3xl mx-auto px-2 py-1 flex items-center gap-1">
            {(() => { const mb = "w-9 h-9 shrink-0 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center text-[12px] disabled:opacity-30";
              return (<>
                <button data-testid="audio-mini-start" aria-label="Jump to start" onClick={stop} disabled={!ready} className={mb}><i className="fas fa-backward-step"></i></button>
                <button data-testid="audio-mini-rew" aria-label="Back 10 seconds" onClick={() => jump(-10)} disabled={!ready} className={mb + ''}><span className="text-[10px] font-black">−10</span></button>
                <button data-testid="audio-mini-play" aria-label={playing || ci ? 'Pause' : 'Play'} onClick={playPause} disabled={!ready} className={mb + ' !bg-amber-400 !text-black hover:!bg-amber-300'}><i className={`fas ${playing || ci ? 'fa-pause' : 'fa-play'}`}></i></button>
                <button data-testid="audio-mini-fwd" aria-label="Forward 10 seconds" onClick={() => jump(10)} disabled={!ready} className={mb + ''}><span className="text-[10px] font-black">+10</span></button>
                <span data-testid="audio-mini-time" className="text-[10px] tabular-nums w-9 text-right shrink-0">{ccsFmtTime(shown)}</span>
                <input data-testid="audio-mini-seek" type="range" aria-label="Seek" min="0" max={dur || 0} step="0.1" value={Math.min(shown, dur || 0)} disabled={!ready || !dur}
                  onChange={e => setDrag(+e.target.value)} onPointerUp={() => { if (drag != null && eng.current) { eng.current.seek(drag); setCur(drag); } setDrag(null); }} onKeyUp={() => { if (drag != null && eng.current) { eng.current.seek(drag); setCur(drag); } setDrag(null); }} onBlur={() => setDrag(null)}
                  className="flex-1 min-w-0 accent-amber-400 h-6" />
                <span className="text-[10px] tabular-nums w-9 shrink-0 text-gray-300">{ccsFmtTime(dur)}</span>
                <button data-testid="audio-pill" aria-label="Open practice audio" onClick={() => setOpen(true)} className={mb}><i className="fas fa-chevron-up"></i></button>
              </>); })()}
          </div>
        </div>);
      const fmtT = t => { const m = Math.floor(t / 60), s = (t % 60).toFixed(1); return m + ':' + (s < 10 ? '0' : '') + s; };
      return wrap(
        <div ref={dockRef} data-testid="audio-panel" role="region" aria-label="Practice audio" className="fixed left-0 right-0 bottom-0 z-[130] bg-gray-900/95 text-white border-t-2 border-white/20 shadow-2xl backdrop-blur max-h-[78vh] overflow-y-auto" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
          <div className="max-w-3xl mx-auto px-3 py-2 space-y-2">
            <div className="flex items-center gap-2 text-[11px]">
              <i className="fas fa-music text-amber-300"></i><span className="font-black uppercase tracking-wide">Practice audio</span>
              <label className="ml-2 flex items-center gap-1.5 cursor-pointer select-none"><input data-testid="audio-toggle" type="checkbox" checked={on} onChange={e => setOnP(e.target.checked)} className="accent-amber-400 w-4 h-4" /><span className="font-bold">{on ? 'On' : 'Off'}</span></label>
              <button onClick={() => setOpen(false)} aria-label="Minimise audio" className="ml-auto px-2 py-1 rounded bg-white/10 hover:bg-white/25 font-bold">Minimise</button>
            </div>
            {!on && <div className="text-[11px] text-gray-300">Audio is off. Turn it on to hear your backing track while you practise.</div>}
            {on && (<>
              {tracks.length > 0 && (
                <div className="flex items-center gap-2">
                  <select data-testid="audio-select" value={tid || ''} onChange={e => setSelId(e.target.value)} className="flex-1 min-w-0 bg-gray-800 border border-white/20 rounded px-2 py-1.5 text-xs font-semibold">{tracks.map(t => <option key={t.id} value={t.id}>{(t.kind === 'link' ? '🔗 ' : '♪ ') + t.name}</option>)}</select>
                  {!readOnly && track && <button data-testid="audio-remove" onClick={() => removeTrack(track)} aria-label="Remove this audio" className="px-2.5 py-1.5 rounded bg-red-600/80 hover:bg-red-600 text-xs font-bold"><i className="fas fa-trash"></i></button>}
                </div>)}
              {ytTrack && <div data-testid="audio-yt-note" className="text-[10px] text-gray-400">YouTube links can show ads, even with Premium, because this player cannot use your YouTube sign-in. Audio files you import never show ads.</div>}
              {track && !missing && (<>
                <div className="flex items-center gap-2">
                  <button data-testid="audio-rew" aria-label="Back 10 seconds" onClick={() => jump(-10)} disabled={!ready} className={btn}><i className="fas fa-backward"></i></button>
                  <button data-testid="audio-play" aria-label={playing || ci ? 'Pause' : 'Play'} onClick={playPause} disabled={!ready} className={btn + ' !bg-amber-400 !text-black hover:!bg-amber-300'}><i className={`fas ${playing || ci ? 'fa-pause' : 'fa-play'}`}></i></button>
                  <button data-testid="audio-stop" aria-label="Stop" onClick={stop} disabled={!ready} className={btn}><i className="fas fa-stop"></i></button>
                  <button data-testid="audio-fwd" aria-label="Forward 10 seconds" onClick={() => jump(10)} disabled={!ready} className={btn}><i className="fas fa-forward"></i></button>
                  <div className="flex-1 flex items-center gap-2 min-w-0">
                    <span data-testid="audio-time" className="text-[11px] tabular-nums w-10 text-right">{ccsFmtTime(shown)}</span>
                    <input data-testid="audio-seek" type="range" aria-label="Seek" min="0" max={dur || 0} step="0.1" value={Math.min(shown, dur || 0)} disabled={!ready || !dur}
                      onChange={e => setDrag(+e.target.value)} onPointerUp={() => { if (drag != null && eng.current) { eng.current.seek(drag); setCur(drag); } setDrag(null); }} onKeyUp={() => { if (drag != null && eng.current) { eng.current.seek(drag); setCur(drag); } setDrag(null); }} onBlur={() => setDrag(null)}
                      className="flex-1 min-w-0 accent-amber-400 h-6" />
                    <span data-testid="audio-dur" className="text-[11px] tabular-nums w-10">{ccsFmtTime(dur)}</span>
                  </div>
                </div>
                {busy && <div role="status" className="text-[11px] text-amber-300 font-bold"><i className="fas fa-spinner fa-spin mr-1"></i>{busy}</div>}
                <div className="flex items-center gap-3 text-[11px] flex-wrap">
                  {!tBpm && !follow && <label className="flex items-center gap-1">Speed <select data-testid="audio-rate" value={rate} onChange={e => setRate(+e.target.value)} className="bg-gray-800 border border-white/20 rounded px-1 py-1">{[0.5, 0.75, 0.9, 1, 1.1, 1.25].map(r => <option key={r} value={r}>{r}x</option>)}</select></label>}
                  {tBpm > 0 && <span data-testid="audio-bpm-now" className="font-bold">{Math.round(pBpm)} BPM <span className="text-gray-400 font-normal">({Math.round(effRate * 100)}%)</span></span>}
                  <label className="flex items-center gap-1.5 cursor-pointer"><input data-testid="audio-loop" type="checkbox" checked={loop} onChange={e => setLoop(e.target.checked)} className="accent-amber-400 w-4 h-4" />Repeat</label>
                  <label className="flex items-center gap-1">Volume <input type="range" aria-label="Volume" min="0" max="1" step="0.05" value={vol} onChange={e => setVol(+e.target.value)} className="w-20 accent-amber-400" /></label>
                  {track && track.kind !== 'yt' && !ytTrack && <button data-testid="audio-edit" onClick={() => setEditing(true)} disabled={!ready} className={sm}><i className="fas fa-wave-square mr-1"></i>Edit waveform</button>}
                  <button data-testid="audio-adv" onClick={() => setAdv(a => !a)} className={sm + ' ml-auto'}><i className={`fas fa-sliders mr-1`}></i>Tempo, pitch, downbeat, count-in {adv ? '▴' : '▾'}</button>
                </div>
                <div data-testid="audio-looprow" className="flex items-center gap-2 text-[11px] flex-wrap">
                  <span className="font-black uppercase">Loop bars</span>
                  <button data-testid="audio-lb-pick" onClick={() => setPick(pick ? null : 'a')} disabled={!tBpm} className={sm + (pick ? ' !bg-amber-400 !text-black' : '')}>{pick === 'a' ? 'Tap the first bar…' : pick === 'b' ? 'Tap the last bar…' : 'Pick on chart'}</button>
                  {lb.a != null && <span data-testid="audio-lb-range" className="font-bold">Bars {Math.min(lb.a, lb.b == null ? lb.a : lb.b) + 1}–{Math.max(lb.a, lb.b == null ? lb.a : lb.b) + 1}</span>}
                  {lb.a != null && <label className="flex items-center gap-1.5 cursor-pointer"><input data-testid="audio-lb-on" type="checkbox" checked={lbOn} onChange={e => setLbOn(e.target.checked)} className="accent-amber-400" />Loop</label>}
                  {lb.a != null && <button data-testid="audio-lb-clear" onClick={() => { setLb({ a: null, b: null }); setLbOn(false); setPick(null); }} className={sm}>Clear</button>}
                  {!tBpm && <span className="text-gray-400">Needs the track BPM (open Tempo, pitch… and set it).</span>}
                  <label className="flex items-center gap-1.5 cursor-pointer ml-auto"><input data-testid="audio-follow-form" type="checkbox" checked={followForm} onChange={e => setFollowForm(e.target.checked)} className="accent-amber-400" />Follow repeats and jumps</label>
                </div>
                <div data-testid="audio-trainer" className="flex items-center gap-2 text-[11px] flex-wrap">
                  <label className="flex items-center gap-1.5 cursor-pointer font-black uppercase"><input data-testid="audio-tr-on" type="checkbox" checked={tr.on} disabled={!tBpm || follow} onChange={e => setTr(t => ({ ...t, on: e.target.checked }))} className="accent-amber-400" />Tempo trainer</label>
                  {tr.on ? (<>
                    <span>+</span><input data-testid="audio-tr-step" type="number" min="1" max="40" value={tr.step} onChange={e => setTr(t => ({ ...t, step: +e.target.value || 1 }))} className={num} /><span>BPM every</span>
                    <input data-testid="audio-tr-every" type="number" min="1" max="32" value={tr.every} onChange={e => setTr(t => ({ ...t, every: +e.target.value || 1 }))} className={num} /><span>loops, up to</span>
                    <input data-testid="audio-tr-target" type="number" min="20" max="400" value={tr.target || Math.round(sBpm || tBpm || 0)} onChange={e => setTr(t => ({ ...t, target: +e.target.value || 0 }))} className={num} /><span>BPM</span>
                    <span data-testid="audio-tr-status" className="text-gray-300">loop {lc} · now {Math.round(pBpm)} BPM</span>
                  </>) : <span className="text-gray-400">{!tBpm ? 'Needs the track BPM.' : follow ? 'Turn off "follow song tempo" to use it.' : 'Speeds up each time the loop comes round. Works with Loop bars or the Repeat box.'}</span>}
                </div>
                {rm.changed && followForm && <div data-testid="audio-form-note" className="text-[10px] text-gray-400">Form: {rm.seq.length} bars played from {rm.written} written (repeats, endings and jumps followed).</div>}
                {adv && (
                  <div data-testid="audio-adv-panel" className="rounded border border-white/15 bg-white/5 p-2 space-y-2.5 text-[11px]">
                    <div className="flex items-center gap-2 flex-wrap"><span className="font-black uppercase w-16">Tempo</span>
                      <label className="flex items-center gap-1">Track BPM <input data-testid="audio-trackbpm" type="number" step="any" min="20" max="400" value={tBpm || ''} disabled={readOnly} onChange={e => patchTrack(track.id, { bpm: Math.max(0, Math.min(400, +e.target.value || 0)) })} className={num} /></label>
                      <button onClick={tap} disabled={readOnly} className={sm}>Tap</button>
                      <button data-testid="audio-bpm-song" onClick={() => sBpm && patchTrack(track.id, { bpm: Math.round(sBpm) })} disabled={readOnly || !sBpm} className={sm}>= Song ({sBpm || '–'})</button>
                    </div>
                    {tBpm > 0 ? (
                      <div className="flex items-center gap-2 flex-wrap"><span className="w-16"></span>
                        <label className="flex items-center gap-1">Practise at
                          <button aria-label="Slower" onClick={() => setRate(r => Math.max(0.25, +(r - 1 / tBpm).toFixed(4)))} disabled={follow} className={sm}>−</button>
                          <input data-testid="audio-practicebpm" type="number" min="10" max="800" value={Math.round(pBpm)} disabled={follow} onChange={e => { const v = +e.target.value; if (v > 0) setRate(Math.max(0.25, Math.min(2, v / tBpm))); }} className={num} />
                          <button aria-label="Faster" onClick={() => setRate(r => Math.min(2, +(r + 1 / tBpm).toFixed(4)))} disabled={follow} className={sm}>+</button> BPM</label>
                        <button onClick={() => setRate(1)} disabled={follow} className={sm}>Reset</button>
                        <label className="flex items-center gap-1.5 cursor-pointer"><input data-testid="audio-follow" type="checkbox" checked={!!track.follow} disabled={readOnly || !sBpm} onChange={e => patchTrack(track.id, { follow: e.target.checked })} className="accent-amber-400 w-4 h-4" />Follow the song’s tempo ({sBpm || '–'})</label>
                        <button data-testid="audio-set-song-tempo" onClick={() => setSong(s => ({ ...s, tempo: String(Math.round(pBpm)) }))} disabled={readOnly || follow} className={sm}>Use {Math.round(pBpm)} as song tempo</button>
                      </div>) : <div className="text-gray-400 pl-[4.5rem]">Enter the recording’s BPM (or tap along) to practise by BPM and let the audio follow the song’s tempo.</div>}
                    <div className="flex items-center gap-2 flex-wrap"><span className="font-black uppercase w-16">Pitch</span>
                      <button data-testid="audio-pitch-down" aria-label="Pitch down" onClick={() => setPitch(pitch - 1)} disabled={readOnly || ytTrack || pitch <= -6} className={sm}>♭ −1</button>
                      <span data-testid="audio-pitch" className="font-bold w-14 text-center">{pitch > 0 ? '+' : ''}{pitch} st</span>
                      <button data-testid="audio-pitch-up" aria-label="Pitch up" onClick={() => setPitch(pitch + 1)} disabled={readOnly || ytTrack || pitch >= 6} className={sm}>♯ +1</button>
                      <button onClick={() => setPitch(0)} disabled={readOnly || !pitch} className={sm}>Reset</button>
                      <span className="text-gray-400">{ytTrack ? 'Not available for YouTube links.' : 'Changes pitch only; tempo stays the same.'}</span>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap"><span className="font-black uppercase w-16">Downbeat</span>
                      <button data-testid="audio-set-start" onClick={() => patchTrack(track.id, { start: +(eng.current ? (eng.current.cur() || 0) : 0).toFixed(2) })} disabled={readOnly || !ready} className={sm}>Beat 1 is here</button>
                      <button onClick={() => patchTrack(track.id, { start: Math.max(0, +(start - 0.05).toFixed(2)) })} disabled={readOnly || !start} className={sm}>−0.05 s</button>
                      <button onClick={() => patchTrack(track.id, { start: +(start + 0.05).toFixed(2) })} disabled={readOnly || !start} className={sm}>+0.05 s</button>
                      <span data-testid="audio-start-label" className="font-bold">{start ? 'Starts at ' + fmtT(start) : 'Starts at the beginning'}</span>
                      {start > 0 && <button onClick={() => patchTrack(track.id, { start: 0 })} disabled={readOnly} className={sm}>Clear</button>}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap"><span className="w-16"></span>
                      <button data-testid="audio-set-end" onClick={() => patchTrack(track.id, { end: +(eng.current ? (eng.current.cur() || 0) : 0).toFixed(2) })} disabled={readOnly || !ready} className={sm}>Stop here</button>
                      <span className="font-bold">{endT ? 'Ends at ' + fmtT(endT) : 'Plays to the end'}</span>
                      {endT > 0 && <button onClick={() => patchTrack(track.id, { end: 0 })} disabled={readOnly} className={sm}>Clear</button>}
                      <span className="text-gray-400">Nothing is cut from your file; this only sets where playback starts and stops.</span>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap"><span className="font-black uppercase w-16">Count-in</span>
                      <label className="flex items-center gap-1.5 cursor-pointer"><input data-testid="audio-countin-on" type="checkbox" checked={cfg.on} onChange={e => setCfg({ on: e.target.checked })} className="accent-amber-400 w-4 h-4" />On</label>
                      <label className="flex items-center gap-1">Beats <select data-testid="audio-countin-beats" value={cfg.beats} onChange={e => setCfg({ beats: e.target.value === 'auto' ? 'auto' : +e.target.value })} className="bg-gray-800 border border-white/20 rounded px-1 py-1"><option value="auto">Auto ({ccsBeatsOf(song.timeSignature)}, from the time signature)</option>{[1, 2, 3, 4, 5, 6, 7, 8].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
                      <label className="flex items-center gap-1">When <select data-testid="audio-countin-when" value={cfg.when} onChange={e => setCfg({ when: e.target.value })} className="bg-gray-800 border border-white/20 rounded px-1 py-1"><option value="start">Playing from the start</option><option value="always">Every time I press play</option></select></label>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap"><span className="font-black uppercase w-16">Follow</span>
                      <label className="flex items-center gap-1.5 cursor-pointer"><input data-testid="audio-followchart" type="checkbox" checked={followChart} disabled={!tBpm} onChange={e => setFollowChart(e.target.checked)} className="accent-amber-400 w-4 h-4" />Highlight the bar being played</label>
                      <span className="text-gray-400">{tBpm ? 'Uses the track BPM and downbeat. Repeats, endings and D.S./Coda jumps are followed unless you turn that off above.' : 'Needs the track BPM.'}</span>
                    </div>
                  </div>)}
              </>)}
              {missing && (<div className="text-[11px] bg-amber-500/20 border border-amber-400/50 rounded p-2">This audio file was added on another device, so it is not stored here. <button onClick={() => reIn.current && reIn.current.click()} className="underline font-bold">Add the same file on this device</button> to play it.<input ref={reIn} type="file" accept="audio/*,.wav,.mp3,.aiff,.aif,.aac,.m4a" className="hidden" onChange={e => { reattach(e.target.files[0]); e.target.value = ''; }} /></div>)}
              {!readOnly && (
                <div className="flex items-center gap-2 flex-wrap">
                  <button data-testid="audio-add-file" onClick={() => fileIn.current && fileIn.current.click()} className="px-3 py-1.5 rounded bg-white/10 hover:bg-white/25 text-[11px] font-bold"><i className="fas fa-file-audio mr-1"></i>Add audio file</button>
                  <input data-testid="audio-file-input" ref={fileIn} type="file" multiple accept="audio/*,.wav,.wave,.mp3,.aiff,.aif,.aifc,.aac,.m4a,.ogg,.flac" className="hidden" onChange={e => { addFiles(e.target.files); e.target.value = ''; }} />
                  <button data-testid="audio-add-link" onClick={() => setAdding(a => !a)} className="px-3 py-1.5 rounded bg-white/10 hover:bg-white/25 text-[11px] font-bold"><i className="fas fa-link mr-1"></i>Add link</button>
                </div>)}
              {adding && !readOnly && (<div className="flex gap-2"><input data-testid="audio-link-input" value={linkIn} onChange={e => setLinkIn(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addLink(); }} placeholder="https://… YouTube link, or a direct mp3 / wav / m4a link" className="flex-1 min-w-0 bg-gray-800 border border-white/20 rounded px-2 py-1.5 text-xs" /><button data-testid="audio-link-go" onClick={addLink} className="px-3 py-1.5 rounded bg-amber-400 text-black text-[11px] font-black">Add</button></div>)}
              {msg && <div role="status" className="text-[11px] bg-red-500/20 border border-red-400/50 rounded p-2">{msg}</div>}
              {!tracks.length && <div className="text-[11px] text-gray-300">Add a recording or backing track for this song. Files stay on this device; links go with the song to your other devices.</div>}
            </>)}
          </div>
        </div>);
    }
    async function ccsSetRemember(f, remember) { try { if (f.setPersistence) await f.setPersistence(f.auth, remember === false ? f.browserSessionPersistence : f.browserLocalPersistence); } catch (e) {} try { localStorage.setItem('ccs_remember', remember === false ? '0' : '1'); } catch (e) {} }
    function ccsStoreCred(email, pw, remember, name) { try { if (remember === false) { localStorage.removeItem('ccs_last_email'); return; } localStorage.setItem('ccs_last_email', String(email).trim()); if (window.PasswordCredential && navigator.credentials && navigator.credentials.store) navigator.credentials.store(new window.PasswordCredential({ id: String(email).trim(), password: pw, name: name || '' })).catch(() => {}); } catch (e) {} }
    // ---------- .ccs file format ----------
    function ccsWrap(kind, songs, extra) { return JSON.stringify(Object.assign({ ccs: 1, app: 'Chord Chart Studio', version: '9.11', kind, exportedAt: new Date().toISOString(), songs: songs.map(x => { const c = ccsStrip(x); if (c.audio) { const l = c.audio.filter(a => a.kind === 'link'); if (l.length) c.audio = l; else delete c.audio; } return c; }) }, extra || {}), null, 2); }
    function ccsParseBundle(txt) { try { const o = JSON.parse(txt); if (o && o.ccs && Array.isArray(o.songs) && o.songs.length) return o; } catch (e) {} return null; }
    function ccsCountSong(song) { let bars = 0, chords = 0; (song.sections || []).forEach(s => s.lines.forEach(l => l.forEach(b => { bars++; (b.slots || []).forEach(x => { if (x) chords++; }); }))); return { bars, chords }; }
    // next: iReal Pro import (from the facelift), with a list of anything that could not be shown
    const IR_PRE = '1r34LbKcu7';
    function ccsIrealScramble(o) { const a = o.split(''); for (let i = 0; i < 5; i++) { const j = 49 - i; const t = a[i]; a[i] = a[j]; a[j] = t; } for (let i = 10; i < 24; i++) { const j = 49 - i; const t = a[i]; a[i] = a[j]; a[j] = t; } return a.join(''); }
    function ccsIrealUnscramble(s) { let r = ''; while (s.length > 50) { const p = s.slice(0, 50); s = s.slice(50); r += s.length < 2 ? p : ccsIrealScramble(p); } return r + s; }
    function ccsIrealChord(c) {
      const m = /^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/.exec(c); if (!m) return c;
      let q = m[2].replace(/-\^/g, 'mMaj').replace(/\^(\d)/g, 'maj$1').replace(/\^/g, 'maj7').replace(/-/g, 'm').replace(/h\d*/g, 'm7b5').replace(/o(\d*)/g, 'dim$1').replace(/\+/g, 'aug').replace(/[()]/g, '');
      return m[1] + q + (m[3] ? '/' + m[3] : '');
    }
    function ccsIrealChart(music, song, flags) {
      flags = flags || new Set();
      const s = String(music).replace(/XyQ/g, '   ').replace(/Kcl/g, ' | x ').replace(/LZ/g, ' |'); const secs = []; let sec = null, bars = [], cur = null, i = 0;
      const nb = left => ({ leftBar: left || '|', rightBar: '', slots: [] });
      const endSec = () => { if (sec && bars.length) { sec.lines = []; for (let k = 0; k < bars.length; k += 4) sec.lines.push(bars.slice(k, k + 4)); secs.push(sec); } bars = []; };
      const flush = () => { if (cur && (cur.slots.length || cur.topText)) bars.push(cur); cur = nb(); };
      const close = r => { if (cur.slots.length || cur.topText) { cur.rightBar = r; flush(); } else if (bars.length) bars[bars.length - 1].rightBar = r; };
      const newSec = nm => { flush(); endSec(); sec = { id: Date.now() + secs.length, name: nm, lines: [] }; };
      cur = nb(); sec = { id: Date.now(), name: 'Song', lines: [] };
      const SEP = ' ,|[]{}Z<()';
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
        else if (ch === '<') { const e = s.indexOf('>', i); const t = s.slice(i + 1, e < 0 ? s.length : e).trim(); if (t && t.length <= 18 && !cur.topText) cur.topText = t; else if (t) flags.add('Long text notes were left out'); i = e < 0 ? s.length : e + 1; }
        else if (ch === 'x' || ch === 'r') { const pb = bars[bars.length - 1]; if (pb && !cur.slots.length) cur.slots = pb.slots.slice(); i++; }
        else if (ch === 'n' && (i + 1 >= s.length || SEP.includes(s[i + 1]) || /[\sA-Z]/.test(s[i + 1]))) { cur.slots.push('N.C.'); i++; }
        else if ((ch === 's' || ch === 'l') && /[A-Gn]/.test(s[i + 1] || '')) i++;
        else if (/[A-G]/.test(ch)) { let j = i + 1; while (j < s.length && !SEP.includes(s[j])) j++; const tok = s.slice(i, j); if (i > 0 && s[i - 1] === '(') flags.add('Small alternate chords were added as normal chords'); if (cur.slots.length < 8) cur.slots.push(ccsIrealChord(tok)); else flags.add('Bars with more than 8 chords were cut'); i = j; }
        else { if (ch === 'f') flags.add('Fermatas are not shown'); else if (ch === 'p') flags.add('Rhythm slashes are not shown'); else if (ch === 'U') flags.add('The "End" marker is not shown'); else if (ch === 'W') flags.add('Invisible-root chords are not shown'); i++; }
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
          const flags = new Set(); song.sections = ccsIrealChart(music, song, flags); if (!song.sections.length) continue; if (f[2]) song.notes = ('Style: ' + f[2]).slice(0, 100); song.__flags = Array.from(flags); songs.push(song);
        }
      }
      return songs;
    }
    function ccsIrealResults(text, fresh) {
      return ccsIrealSongs(text, fresh).map(sg => { const flags = sg.__flags || []; delete sg.__flags; const song = sanitizeSong(sg, fresh) || sg; const c = ccsCountSong(song); return { song, report: { mode: 'ireal', warnings: flags, sections: [], barCount: c.bars, chordCount: c.chords, title: song.title } }; });
    }
    const CCS_IMG = /\.(jpe?g|png|webp|gif|bmp)$/i;
    async function ccsImportAny(file, fresh, prog) {
      const n = file.name;
      if (/\.pdf$/i.test(n) || file.type === 'application/pdf') return [await ccsImportPdfFile(file, fresh, prog)];
      if (CCS_IMG.test(n) || /^image\//.test(file.type)) return [await ccsImportImageFiles([file], fresh, prog)];
      if (/\.mxl$/i.test(n)) return [ccsMusicXmlSong(await ccsMxlToXml(new Uint8Array(await file.arrayBuffer())), fresh, n)];
      if (/\.(musicxml|xml)$/i.test(n)) return [ccsMusicXmlSong(await file.text(), fresh, n)];
      if (/\.(gp|gpx|gp[345])$/i.test(n)) return [ccsGpSong(await ccsGpToXml(new Uint8Array(await file.arrayBuffer())), fresh, n)];
      if (/\.(mid|midi)$/i.test(n)) return [ccsMidiSong(new Uint8Array(await file.arrayBuffer()), fresh, n)];
      const txt = await file.text();
      if (/irealb(?:ook)?:\/\//i.test(txt)) { const rs = ccsIrealResults(txt, fresh); if (!rs.length) throw new Error('nothing-found'); return rs; }
      const bun = ccsParseBundle(txt);
      if (bun) return bun.songs.map(s => { const song = sanitizeSong(s, fresh); if (!song) throw new Error('bad-song'); const c = ccsCountSong(song); return { song, report: { mode: 'ccs', warnings: [], sections: [], barCount: c.bars, chordCount: c.chords, title: song.title }, bundle: bun }; });
      let raw; if (/^\s*\{\s*"/.test(txt)) raw = JSON.parse(txt); else raw = parseChordPro(txt, fresh);
      const song = sanitizeSong(raw, fresh); if (!song) throw new Error('bad-song'); const c = ccsCountSong(song);
      return [{ song, report: { mode: 'text', warnings: [], sections: [], barCount: c.bars, chordCount: c.chords, title: song.title } }];
    }
    function ccsNorm(s) { return String(s || '').toLowerCase().replace(/^\s*\d+\s*[.)\-:]\s*/, '').replace(/&/g, 'and').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
    function ccsMatchTitle(line, songs) {
      const q = ccsNorm(line); if (!q) return null; let best = null, bs = 0; const qt = new Set(q.split(' '));
      songs.forEach(s => { const t = ccsNorm(s.title); if (!t) return; let sc = 0;
        if (t === q) sc = 1; else if (t.startsWith(q) || q.startsWith(t)) sc = 0.85; else if (t.includes(q) || q.includes(t)) sc = 0.75;
        else { const tt = new Set(t.split(' ')); let inter = 0; qt.forEach(x => { if (tt.has(x)) inter++; }); sc = inter / (qt.size + tt.size - inter); }
        if (sc > bs) { bs = sc; best = s; } });
      return bs >= 0.6 ? best : null;
    }
    function BulkImportModal({ initial, user, onClose, onSave, fresh }) {
      const [rows, setRows] = useState(() => (initial || []).map((r, i) => ({ id: i, name: r.song.title || 'Song', status: 'done', res: r, include: true })));
      const [busy, setBusy] = useState(false); const [useAi, setUseAi] = useState(false); const [mkList, setMkList] = useState(!!user); const [done, setDone] = useState(null); const inp = React.useRef(null);
      const hasKey = !!ccsAiGet().key; const setRow = (id, p) => setRows(rs => rs.map(r => r.id === id ? { ...r, ...p } : r));
      const run = async (files) => {
        const list = Array.from(files).slice(0, 150); if (!list.length) return; setBusy(true);
        const base = rows.length; const add = list.map((f, i) => ({ id: base + i, name: f.name, status: 'wait', include: true })); setRows(rs => rs.concat(add));
        for (let i = 0; i < list.length; i++) {
          const id = base + i; setRow(id, { status: 'busy' });
          try {
            if (list[i].size > 25 * 1024 * 1024) throw new Error('large');
            let rs = await ccsImportAny(list[i], fresh, () => {});
            if (useAi && hasKey) rs = await Promise.all(rs.map(async r => { if ((r.report.mode === 'scan' || r.report.mode === 'ocr') && r.refPages) { try { const a = await ccsAiBuild(r.refPages, fresh, list[i].name); return a; } catch (e) { r.report.warnings.unshift('AI reading failed: ' + ccsAiErrText(e)); return r; } } return r; }));
            if (rs.length === 1) setRow(id, { status: 'done', res: rs[0] });
            else setRows(cur => cur.filter(r => r.id !== id).concat(rs.map((r, k) => ({ id: id + '_' + k, name: r.song.title || list[i].name, status: 'done', res: r, include: true }))));
          } catch (e) { const m = String(e && e.message); setRow(id, { status: 'error', include: false, note: m === 'nothing-found' ? 'No chords or bars found' : m === 'large' ? 'Over 25 MB' : m === 'not-pdf' ? 'Not a valid PDF' : /^xml-/.test(m) ? 'Not readable MusicXML' : m === 'midi-invalid' || m === 'midi-smpte' ? 'MIDI file not supported' : 'Could not read (' + m + ')' }); }
        }
        setBusy(false);
      };
      const ok = rows.filter(r => r.status === 'done' && r.include);
      const badge = r => { const x = r.res.report; const weak = (x.chordCount || 0) === 0; if (!weak && x.mode === 'ireal') return (x.warnings || []).length ? 'Check' : 'OK'; return weak ? 'No chords: bars only' : (x.mode === 'ocr' || x.mode === 'midi' || x.mode === 'ai' || (x.warnings || []).some(w => /worked out from the notes/.test(w))) ? 'Check chords' : 'OK'; };
      const save = async () => { setBusy(true); try { const n = await onSave(ok.map(r => r.res.song), mkList); setDone(n); } catch (e) { alert('Could not save: ' + friendlyError(e)); } setBusy(false); };
      return ReactDOM.createPortal(<div className="fixed inset-0 bg-black/60 z-[125] flex items-center justify-center p-3" role="dialog" aria-label="Import many files">
        <div className="bg-white rounded-xl shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
          <div className="flex justify-between items-center px-5 py-3 border-b"><h3 className="font-black uppercase text-sm"><i className="fas fa-layer-group mr-2"></i>Import many files</h3><button onClick={onClose} aria-label="Close" className="text-gray-500 hover:text-black"><i className="fas fa-xmark"></i></button></div>
          <div className="p-4 overflow-y-auto text-sm space-y-3">
            {done == null && <>
              <p className="text-gray-600 text-[13px]">Each file becomes its own song in the same CCS style. PDF, picture, MusicXML, MIDI, ChordPro, .ccs and iReal Pro (.html playlists or irealb:// links) all work together.</p>
              <div className="flex flex-wrap items-center gap-2">
                <button onClick={() => inp.current && inp.current.click()} disabled={busy} className="px-3 py-2 bg-black text-white font-black uppercase text-[11px] rounded disabled:opacity-50"><i className="fas fa-folder-open mr-1"></i>Choose files</button>
                <label className={'flex items-center gap-1.5 text-[11px] ' + (hasKey ? '' : 'opacity-50')}><input type="checkbox" disabled={!hasKey || busy} checked={useAi && hasKey} onChange={e => setUseAi(e.target.checked)} /> Use AI for scans and handwriting {hasKey ? '(your key, about 5¢ each)' : '(add your key from an imported scan first)'}</label>
                <input ref={inp} type="file" multiple className="hidden" accept=".pdf,.html,.htm,.xml,.musicxml,.mxl,.gp,.gp3,.gp4,.gp5,.gpx,.mid,.midi,.ccs,.json,.cho,.chordpro,.crd,.txt,.jpg,.jpeg,.png,.webp,image/*" onChange={e => { run(e.target.files); e.target.value = ''; }} data-testid="bulk-input" />
              </div>
              {rows.length > 0 && <ul className="divide-y border rounded" data-testid="bulk-list">{rows.map(r => <li key={r.id} className="flex items-center gap-2 px-3 py-2 text-[12px]">
                <input type="checkbox" disabled={r.status !== 'done'} checked={r.status === 'done' && r.include} onChange={e => setRow(r.id, { include: e.target.checked })} aria-label={'Include ' + r.name} />
                <div className="min-w-0 flex-1"><div className="font-black truncate">{r.status === 'done' ? (r.res.song.title || r.name) : r.name}</div>
                  <div className="text-[11px] text-gray-500 truncate">{r.status === 'wait' ? 'Waiting…' : r.status === 'busy' ? 'Reading…' : r.status === 'error' ? r.note : (r.res.report.barCount || 0) + ' bars · ' + (r.res.report.chordCount || 0) + ' chords' + (r.res.song.key ? ' · Key ' + r.res.song.key : '') + (r.res.song.tempo ? ' · ♩ ' + r.res.song.tempo : '')}</div>{r.status === 'done' && r.res.report.mode === 'ireal' && (r.res.report.warnings || []).length > 0 && <div data-testid="bulk-flags" className="text-[11px] text-amber-800 mt-0.5"><i className="fas fa-triangle-exclamation mr-1"></i>{r.res.report.warnings.join(' · ')}</div>}</div>
                {r.status === 'done' && <span className={'px-1.5 py-0.5 rounded text-[10px] font-black ' + (badge(r) === 'OK' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-900')}>{badge(r)}</span>}
                {r.status === 'error' && <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-red-100 text-red-800">Skipped</span>}
                {r.status === 'busy' && <i className="fas fa-circle-notch fa-spin text-gray-400"></i>}
              </li>)}</ul>}
              {user && ok.length > 1 && <label className="flex items-center gap-2 text-[12px]"><input type="checkbox" checked={mkList} onChange={e => setMkList(e.target.checked)} /> Also make a setlist from these, in this order</label>}
              <p className="text-[11px] text-gray-500">Original pictures are not stored with the songs. Songs marked “Check chords” were read by text recognition, AI or from notes, so compare them with the originals before a gig.</p>
            </>}
            {done != null && <div className="py-6 text-center"><i className="fas fa-circle-check text-green-600 text-3xl mb-2"></i><div className="font-black">{done} song{done === 1 ? '' : 's'} added to your {user ? 'cloud library' : 'library on this device'}.</div></div>}
          </div>
          <div className="px-5 py-3 border-t bg-gray-50 flex gap-2 justify-end">
            <button onClick={onClose} className="px-4 py-2 text-xs font-bold uppercase rounded border border-gray-300 bg-white">{done != null ? 'Close' : 'Cancel'}</button>
            {done == null && <button onClick={save} disabled={busy || !ok.length} data-testid="bulk-save" className="px-4 py-2 text-xs font-bold uppercase rounded bg-black text-white disabled:opacity-40">Add {ok.length || ''} song{ok.length === 1 ? '' : 's'}</button>}
          </div>
        </div></div>, document.body);
    }

    function PdfImportModal({ state, onClose, onImport, onAi }) {
      // state: { phase:'busy'|'done'|'error', label, pct, res, error }
      const [keepRef, setKeepRef] = useState(true);
      const res = state.res; const rep = res && res.report;
      return (
        <div className="fixed inset-0 bg-black/60 z-[80] flex items-center justify-center p-4" role="dialog" aria-label="Import PDF chart">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[88vh] flex flex-col overflow-hidden">
            <div className="flex justify-between items-center px-5 py-3 border-b">
              <h3 className="font-black uppercase text-sm">Import PDF chart</h3>
              <button onClick={onClose} aria-label="Close" className="text-gray-500 hover:text-black"><Icons.X /></button>
            </div>
            <div className="p-5 overflow-y-auto text-sm">
              {state.phase === 'busy' && (
                <div className="py-6 text-center">
                  <div className="text-gray-700 font-bold mb-3" data-testid="pdf-progress">{state.label || 'Working…'}</div>
                  <div className="h-2 bg-gray-200 rounded overflow-hidden"><div className="h-full bg-black transition-all" style={{ width: Math.round((state.pct || 0.05) * 100) + '%' }} /></div>
                  <div className="text-[11px] text-gray-400 mt-3">{state.ai ? 'The page pictures are sent to Anthropic for reading (your own key).' : 'Your PDF is read on this device. It is not uploaded.'}</div>
                </div>
              )}
              {state.phase === 'error' && (
                <div className="py-2">
                  <div className="font-bold text-red-700 mb-1">Could not read that PDF</div>
                  <div className="text-gray-600">{state.error}</div>
                </div>
              )}
              {state.phase === 'done' && res && (
                <div data-testid="pdf-preview">
                  <div className="text-lg font-black leading-tight">{res.song.title || 'Untitled'}</div>
                  {res.song.artist ? <div className="text-gray-600">{res.song.artist}</div> : null}
                  <div className="flex flex-wrap gap-2 mt-2 text-[11px] font-bold">
                    <span className="px-2 py-0.5 bg-gray-100 rounded">{rep.barCount || 0} bars</span>
                    <span className="px-2 py-0.5 bg-gray-100 rounded">{rep.chordCount || 0} chords</span>
                    {res.song.tempo ? <span className="px-2 py-0.5 bg-gray-100 rounded">♩ = {res.song.tempo}</span> : null}
                    {res.song.key ? <span className="px-2 py-0.5 bg-gray-100 rounded">Key {res.song.key}</span> : null}
                    <span className="px-2 py-0.5 bg-gray-100 rounded">{res.song.sections.length} sections</span>
                  </div>
                  <div className="mt-3 text-[11px] font-bold uppercase text-gray-500">Sections found</div>
                  <div className="mt-1 flex flex-wrap gap-1">{(rep.sections || []).map((s, i) => <span key={i} className="px-2 py-0.5 border border-gray-300 rounded text-xs">{s.name} <span className="text-gray-400">{s.bars}</span></span>)}</div>
                  {(rep.warnings || []).length > 0 && (
                    <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded text-[12px] text-amber-900">
                      <div className="font-bold mb-1">Please check</div>
                      <ul className="list-disc pl-4 space-y-0.5">{rep.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
                    </div>
                  )}
                  {rep.mode !== 'ai' && (rep.mode === 'scan' || rep.mode === 'ocr') && res.refPages && res.refPages.length > 0 && onAi && <AiReadPanel res={res} aiError={state.aiError} onAi={onAi} />}
                  {res.refPages && res.refPages.length > 0 && (
                    <label className="flex items-center gap-2 mt-3 text-xs"><input type="checkbox" checked={keepRef || rep.mode === 'scan'} disabled={rep.mode === 'scan'} onChange={e => setKeepRef(e.target.checked)} /> Keep the original pages open beside the chart for checking</label>
                  )}
                </div>
              )}
            </div>
            {state.phase === 'done' && (
              <div className="px-5 py-3 border-t flex gap-2 justify-end bg-gray-50">
                <button onClick={onClose} className="px-4 py-2 text-xs font-bold uppercase rounded border border-gray-300 bg-white">Cancel</button>
                <button onClick={() => onImport(res, keepRef || rep.mode === 'scan')} data-testid="pdf-import-go" className="px-4 py-2 text-xs font-bold uppercase rounded bg-black text-white">Import as new chart</button>
              </div>
            )}
          </div>
        </div>
      );
    }

    function PdfRefPanel({ pages, name, onClose }) {
      const [i, setI] = useState(0); const [zoom, setZoom] = useState(1);
      if (!pages || !pages.length) return null;
      return (
        <div className="fixed top-0 right-0 h-full w-[min(46vw,560px)] max-sm:w-full max-sm:h-[45vh] max-sm:top-auto max-sm:bottom-0 bg-white border-l shadow-2xl z-[60] flex flex-col" data-testid="pdf-ref" aria-label="Original PDF pages">
          <div className="flex items-center gap-2 px-3 py-2 border-b text-xs">
            <div className="font-black uppercase truncate flex-1" title={name}>Original · {name}</div>
            <button onClick={() => setZoom(z => Math.max(0.6, +(z - 0.2).toFixed(1)))} className="px-2 border rounded" aria-label="Zoom out">−</button>
            <button onClick={() => setZoom(z => Math.min(3, +(z + 0.2).toFixed(1)))} className="px-2 border rounded" aria-label="Zoom in">+</button>
            <button onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0} className="px-2 border rounded disabled:opacity-30" aria-label="Previous page">‹</button>
            <span className="tabular-nums">{i + 1}/{pages.length}</span>
            <button onClick={() => setI(Math.min(pages.length - 1, i + 1))} disabled={i === pages.length - 1} className="px-2 border rounded disabled:opacity-30" aria-label="Next page">›</button>
            <button onClick={onClose} aria-label="Close original pages" className="px-1"><Icons.X /></button>
          </div>
          <div className="flex-1 overflow-auto bg-gray-100 p-2"><img src={pages[i]} alt={'Original page ' + (i + 1)} style={{ width: (zoom * 100) + '%', maxWidth: 'none' }} className="shadow bg-white" /></div>
        </div>
      );
    }

    // ================= v9.11 image import (JPG / PNG / WebP) =================
    async function ccsFileToCanvas(file, maxW) {
      let bmp = null;
      try { bmp = await createImageBitmap(file); } catch (e) {
        const url = URL.createObjectURL(file);
        try { bmp = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('img')); im.src = url; }); } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
      }
      const w0 = bmp.width, h0 = bmp.height; const sc = Math.min(2.5, maxW / w0);
      const cv = document.createElement('canvas'); cv.width = Math.round(w0 * sc); cv.height = Math.round(h0 * sc);
      const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(bmp, 0, 0, cv.width, cv.height);
      return { cv, ctx };
    }
    let ccsTessPromise = null;
    function ccsLoadTesseract() {
      if (window.Tesseract) return Promise.resolve(window.Tesseract);
      if (ccsTessPromise) return ccsTessPromise;
      ccsTessPromise = new Promise((res, rej) => {
        const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'; s.onload = () => window.Tesseract ? res(window.Tesseract) : rej(new Error('tess')); s.onerror = () => { ccsTessPromise = null; rej(new Error('tess-load')); };
        document.head.appendChild(s);
      });
      return ccsTessPromise;
    }
    // text recognition for printed charts: returns [{s, x0, y0, x1, y1}] in canvas pixels
    async function ccsOcrWords(cv, onProgress) {
      if (window.__ccsOcrHook) return await window.__ccsOcrHook(cv);
      const T = await ccsLoadTesseract();
      const worker = await T.createWorker('eng', 1, { logger: m => { if (onProgress && m.status === 'recognizing text') onProgress(m.progress); } });
      try {
        try { await worker.setParameters({ tessedit_pageseg_mode: '11', preserve_interword_spaces: '1' }); } catch (e) {}
        const r = await worker.recognize(cv);
        return (r.data.words || []).filter(w => w.text && w.text.trim() && w.confidence > 35).map(w => ({ s: w.text.trim(), x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 }));
      } finally { try { await worker.terminate(); } catch (e) {} }
    }
    // Makes the page look like a vector PDF page (595 wide) so the same chart builder can use it.
    function ccsSyntheticPage(scan, words, canvasW, canvasH) {
      const f = 595 / canvasW; const pg = { w: 595, h: canvasH * f, texts: [], hl: [], vl: [], blobs: [], images: 1 };
      scan.systems.forEach(s => {
        const xs = s.lines.map(l => l.x); if (xs.length < 2) return; const x0 = Math.min(...xs) * f, x1 = Math.max(...xs) * f, step = (s.bottom - s.top) / 4 * f;
        for (let k = 0; k < 5; k++) pg.hl.push({ x0, x1, y: s.top * f + k * step, t: 1 });
        s.lines.forEach(l => pg.vl.push({ x: l.x * f, x0: l.x * f - 0.9, x1: l.x * f + 0.9, y0: s.top * f, y1: s.bottom * f, t: 1.9 }));
      });
      words.forEach(w => pg.texts.push({ s: w.s, x: w.x0 * f, y: w.y1 * f, w: (w.x1 - w.x0) * f, h: (w.y1 - w.y0) * f * 1.3, font: 'ocr' }));
      return pg;
    }
    // text recognition often mistakes letters in chord symbols; repair the safe cases and drop short junk that only looks like a chord
    function ccsCleanOcrWords(words, H) {
      const OK = /^[A-G][#b]?(maj|min|mM|m|M|dim|aug|sus|add|alt|[+\-\u00b0\u00f8\u0394])?(\d{1,2})?([#b+\-]\d{1,2}|sus\d?|add\d{1,2}|maj\d{1,2}|\(.{1,8}\))*(\/[A-G][#b]?)?$/;
      const KEEP = /^(ch\d?|coda|fine|end|dc|ds|gtr|bass|drums?|band|bridge|break)$/i;
      return words.map(w => {
        let s = w.s.replace(/^[|\[\](){}.,;:'"`~*_]+|[|\[\]{}.,;:'"`~*_]+$/g, '');
        const m = /^([A-G][#b]?)(in|ln|rn|nn|ni)(\d{0,2})$/.exec(s); if (m) s = m[1] + 'm' + m[3];
        s = s.replace(/^([A-G][#b]?)rn/, '$1m');
        return s ? { ...w, s } : null;
      }).filter(w => w && !(/^[A-G]/.test(w.s) && w.s.length <= 4 && (!H || w.y0 > H * 0.2) && !OK.test(w.s) && !KEEP.test(w.s)));
    }
    // shared by pictures and scanned PDFs: read the printed text with OCR, then build the chart with the vector builder
    async function ccsOcrBuild(scans, canv, fileName, fresh, onProgress, ocrFn) {
      let res = null; let ocrNote = null;
      if (scans.some(s => s.systems.length)) {
        try {
          const pages = [];
          for (let i = 0; i < scans.length; i++) {
            onProgress && onProgress('Reading text on page ' + (i + 1) + ' (the first time downloads a language file)', 0.4 + 0.5 * i / scans.length);
            const words = await (ocrFn || ccsOcrWords)(canv[i].cv, p => onProgress && onProgress('Reading text on page ' + (i + 1), 0.4 + 0.5 * ((i + p) / scans.length)));
            pages.push(ccsSyntheticPage(scans[i], ccsCleanOcrWords(words, canv[i].h), canv[i].w, canv[i].h));
          }
          const r = ccsPdfBuildSong(pages, { fresh, fileName });
          if (r) { const VOC = /^(intro|verse|v\d|chorus|ch\d?|c\d|pre|bridge|br\d?|solo|outro|ending|tag|interlude|coda|hook|refrain|riff|vamp|break|head|turnaround|horns?|gtr|guitar|voc|vocal|sax|keys?|piano|bass|drums?|instrumental|inst|rap|channel|middle|turn)/i; let k = 0; r.song.sections.forEach(s => { k++; if (!VOC.test(String(s.name || '').trim())) s.name = 'Section ' + k; }); if (r.report.sections) r.report.sections.forEach((s, i) => { s.name = r.song.sections[i] ? r.song.sections[i].name : s.name; }); }
          if (r && r.report.chordCount > 0) { r.report.mode = 'ocr'; r.report.warnings.unshift('Chords from a scan or picture are read by text recognition and can contain mistakes (handwriting is the least reliable). Check every chord against the original page shown beside the chart.'); res = r; }
          else ocrNote = 'No printed chords could be recognised, so only bars and sections were built.';
        } catch (e) { console.warn('ocr', e); ocrNote = 'Text recognition could not run (it needs an internet connection the first time), so only bars and sections were built.'; }
        if (!res) {
          const song = fresh(); song.sections = []; song.title = ccsTitleFromFile(fileName);
          res = ccsScanSong(scans, song, {});
          if (res && ocrNote) res.report.warnings.unshift(ocrNote);
        }
      }
      return res;
    }
    async function ccsImportImageFiles(files, fresh, onProgress, ocrFn) {
      const refs = [], scans = [], canv = [];
      for (let i = 0; i < Math.min(files.length, 12); i++) {
        onProgress && onProgress('Analysing image ' + (i + 1) + ' of ' + files.length, 0.05 + 0.3 * i / files.length);
        const { cv, ctx } = await ccsFileToCanvas(files[i], 1600);
        const id = ctx.getImageData(0, 0, cv.width, cv.height);
        scans.push(ccsScanAnalyse({ data: id.data, width: id.width, height: id.height })); canv.push({ w: cv.width, h: cv.height, cv });
        refs.push(cv.toDataURL('image/jpeg', 0.75));
      }
      const fileName = files[0].name; const res = await ccsOcrBuild(scans, canv, fileName, fresh, onProgress, ocrFn);
      if (!res) throw new Error('nothing-found');
      res.refPages = refs; res.fileName = fileName; res.pageCount = files.length; return res;
    }

    function ChordChartEditor() {
      const APP_VERSION = CCS_APP_VERSION;

      // 1. App State
      const [kpHist, setKpHist] = useState([]); const kpHistInit = useRef(false);
      const [viewOnly, setViewOnly] = useState(() => !!ccsViewSnap); const viewOnlyRef = useRef(!!ccsViewSnap); useEffect(() => { viewOnlyRef.current = viewOnly; }, [viewOnly]);
      const [songState, setSongState] = useState(() => ({ past: [], present: ccsViewSnap || ccsLoadDraft() || getFreshSong(), future: [] }));
      const song = songState.present;
      const songRef = useRef(song);
      useEffect(() => { songRef.current = song; }, [song]);

      // 2. UI Toggles & Tools State
      const [activeBarInfo, setActiveBarInfo] = useState(null); 
      const activeBarInfoRef = useRef(null);
      useEffect(() => { activeBarInfoRef.current = activeBarInfo; }, [activeBarInfo]);
      
      const [editingBarProps, setEditingBarProps] = useState(null); const [tsPop, setTsPop] = useState(null);
      const [barMenu, setBarMenu] = useState(null); const lpRef = useRef(null);
      const [secMenu, setSecMenu] = useState(null); const secLp = useRef(null);
      const [lineGap, setLineGapS] = useState(() => { try { const v = localStorage.getItem('ccs_linegap'); return v === 'normal' || v === 'most' ? v : 'more'; } catch (e) { return 'more'; } });
      const setLineGap = v => { setLineGapS(v); try { localStorage.setItem('ccs_linegap', v); } catch (e) {} };
      const lineGapPx = lineGap === 'normal' ? 12 : lineGap === 'most' ? 32 : 22;
      // keep an open bar menu pointing at a real bar after bars or lines were removed or moved
      useEffect(() => { if (!barMenu) return; const sc = song.sections.find(x => x.id === barMenu.secId); if (!sc || !sc.lines.length) { setBarMenu(null); return; } const li = Math.min(barMenu.lineIdx, sc.lines.length - 1); const bi = Math.min(barMenu.barIdx, Math.max(0, sc.lines[li].length - 1)); if (li !== barMenu.lineIdx || bi !== barMenu.barIdx) setBarMenu({ ...barMenu, lineIdx: li, barIdx: bi }); }, [song, barMenu]);
      const openBarMenu = (x, y, secId, lineIdx, barIdx) => { if (isReadOnly) return; setBarMenu({ x, y, secId, lineIdx, barIdx }); };
      const barLpDown = (e, secId, lineIdx, barIdx) => {
        if (e.pointerType === 'mouse' || isGigMode || isReadOnly || (stylusMode && freehandMode)) return;
        const x = e.clientX, y = e.clientY; if (lpRef.current) clearTimeout(lpRef.current.t);
        lpRef.current = { x, y, fired: false, t: setTimeout(() => {
          const L = lpRef.current; if (!L) return; L.fired = true;
          try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (er) {}
          try { if (navigator.vibrate) navigator.vibrate(12); } catch (er) {}
          const stop = ev => { if (ev.cancelable) ev.preventDefault(); ev.stopPropagation(); };
          window.addEventListener('touchend', stop, { capture: true, once: true, passive: false }); window.addEventListener('click', stop, { capture: true, once: true });
          setTimeout(() => { window.removeEventListener('touchend', stop, true); window.removeEventListener('click', stop, true); }, 800);
          openBarMenu(x, y, secId, lineIdx, barIdx);
        }, 480) };
      };
      const barLpMove = e => { const L = lpRef.current; if (L && !L.fired && Math.hypot(e.clientX - L.x, e.clientY - L.y) > 10) { clearTimeout(L.t); lpRef.current = null; } };
      const barLpEnd = () => { const L = lpRef.current; if (L && !L.fired) clearTimeout(L.t); lpRef.current = null; };
      const patchBar = (secId, lineIdx, barIdx, f) => setSong(prev => ({ ...prev, sections: prev.sections.map(sc => sc.id !== secId ? sc : { ...sc, lines: sc.lines.map((l, li) => li !== lineIdx ? l : l.map((b, bi) => { if (bi !== barIdx) return b; const nb = { ...b, ...f }; Object.keys(f).forEach(k => { if (f[k] === '' || f[k] == null) delete nb[k]; }); return nb; })) }) }));
      // drag the handle between two bars to give one more room and the other less (bar.w = share of the line, 1 = normal)
      const resizeBars = (secId, lineIdx, barIdx, ws) => setSong(prev => ({ ...prev, sections: prev.sections.map(sc => sc.id !== secId ? sc : { ...sc, lines: sc.lines.map((l, li) => li !== lineIdx ? l : l.map((b, bi) => { if (bi !== barIdx && bi !== barIdx + 1) return b; const nb = { ...b }; const w = ws ? ws[bi - barIdx] : null; if (w == null || Math.abs(w - 1) < 0.04) delete nb.w; else nb.w = Math.round(w * 100) / 100; if (!ws) delete nb.w; return nb; })) }) }));
      // drag the green handle on the first bar's left edge (start the line later) or the last bar's right edge (end it earlier); snaps to quarter bars and whole bars
      const startEdgeResize = (e, secId, lineIdx, edge) => {
        e.preventDefault(); e.stopPropagation(); const h = e.currentTarget; const lineEl = h.closest('[data-ccs-line]'); if (!lineEl) return;
        const list = [...lineEl.querySelectorAll(':scope > .group\\/bar')]; const first = list[0], last = list[list.length - 1]; if (!first) return;
        const line = ((songRef.current.sections.find(x => x.id === secId) || {}).lines || [])[lineIdx] || []; if (!line.length) return;
        const Sb = line.reduce((p, b) => p + (b.w || 1), 0); let lead = line[0].lead || 0, tail = line[line.length - 1].tail || 0; const base = edge === 'lead' ? lead : tail;
        const px = lineEl.getBoundingClientRect().width || 1; const x0 = e.clientX; try { h.setPointerCapture(e.pointerId); } catch (x) {}
        const paint = () => { const S = Sb + lead + tail; first.style.marginLeft = lead > 0 ? 'calc(' + (lead / S * 100) + '% - 2px)' : ''; last.style.marginRight = tail > 0 ? (tail / S * 100) + '%' : '0'; };
        const mv = ev => { const S0 = Sb + (line[0].lead || 0) + (line[line.length - 1].tail || 0); let v = base + (edge === 'lead' ? 1 : -1) * (ev.clientX - x0) * S0 / px; v = Math.max(0, Math.min(Sb * 3, v)); const r = Math.round(v); v = Math.abs(v - r) < 0.15 ? r : Math.round(v * 4) / 4; if (edge === 'lead') lead = v; else tail = v; paint(); };
        const up = () => { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); first.style.marginLeft = ''; last.style.marginRight = ''; const v = edge === 'lead' ? lead : tail; if (Math.abs(v - base) > 0.01) patchBar(secId, lineIdx, edge === 'lead' ? 0 : line.length - 1, { [edge]: v > 0 ? v : '' }); };
        h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
      };
      const startBarResize = (e, secId, lineIdx, barIdx) => {
        e.preventDefault(); e.stopPropagation(); const h = e.currentTarget; const lineEl = h.closest('[data-ccs-line]'); if (!lineEl) return;
        const list = [...lineEl.querySelectorAll(':scope > .group\\/bar')]; const a = list[barIdx], b = list[barIdx + 1]; if (!a || !b) return;
        const line = ((songRef.current.sections.find(x => x.id === secId) || {}).lines || [])[lineIdx] || [];
        const W = line.map(x => x.w || 1); const S = W.reduce((p, c) => p + c, 0) + ((line[0] && line[0].lead) || 0) + ((line[line.length - 1] && line[line.length - 1].tail) || 0); const px = lineEl.getBoundingClientRect().width || 1; const pair = W[barIdx] + W[barIdx + 1];
        const x0 = e.clientX; let wa = W[barIdx], wb = W[barIdx + 1]; try { h.setPointerCapture(e.pointerId); } catch (x) {}
        const mv = ev => { const d = (ev.clientX - x0) * S / px; wa = Math.max(0.35, Math.min(pair - 0.35, W[barIdx] + d)); wb = pair - wa; a.style.flexGrow = wa; b.style.flexGrow = wb; };
        const up = () => { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); a.style.flexGrow = ''; b.style.flexGrow = ''; if (Math.abs(wa - W[barIdx]) > 0.01) resizeBars(secId, lineIdx, barIdx, [wa, wb]); };
        h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
      };
      const insertBarAt = (secId, lineIdx, barIdx, after) => setSong(prev => ({ ...prev, sections: prev.sections.map(sc => { if (sc.id !== secId) return sc; const lines = [...sc.lines]; const line = [...lines[lineIdx]]; const nb = { leftBar: '|', rightBar: '', slots: [''] }; if (!after && barIdx === 0 && lineIdx === 0 && prev.sections[0] && prev.sections[0].id === secId && line[0] && line[0].timeSignature) { nb.timeSignature = line[0].timeSignature; line[0] = { ...line[0] }; delete line[0].timeSignature; } line.splice(barIdx + (after ? 1 : 0), 0, nb); lines[lineIdx] = ccsFixEnds(line); return { ...sc, lines }; }) }));
      const splitLineAt = (secId, lineIdx, barIdx) => { if (barIdx < 1) return; setSong(prev => ({ ...prev, sections: prev.sections.map(sc => { if (sc.id !== secId) return sc; const lines = [...sc.lines]; const line = lines[lineIdx]; const a = line.slice(0, barIdx).map(b => ({ ...b })), b = line.slice(barIdx).map(x => ({ ...x })); const la = a[a.length - 1]; if (!la.rightBar) la.rightBar = '|'; if (!b[0].leftBar) b[0].leftBar = '|'; lines.splice(lineIdx, 1, a, b); return { ...sc, lines }; }) })); setActiveBarInfo({ secId, lineIdx: lineIdx + 1, barIdx: 0, slotIdx: 0 }); };
      const joinLineUp = (secId, lineIdx) => { if (lineIdx < 1) return; let at = 0; setSong(prev => ({ ...prev, sections: prev.sections.map(sc => { if (sc.id !== secId) return sc; const lines = [...sc.lines]; const up = lines[lineIdx - 1].map(b => ({ ...b })); at = up.length; const lu = up[up.length - 1]; if (lu.rightBar === '|') delete lu.rightBar; lines.splice(lineIdx - 1, 2, up.concat(lines[lineIdx])); return { ...sc, lines }; }) })); setActiveBarInfo(null); };
      const deleteBarAt = (secId, lineIdx, barIdx) => setSong(prev => ({ ...prev, sections: prev.sections.map(sc => { if (sc.id !== secId) return sc; let lines = [...sc.lines]; if (lines[lineIdx].length > 1) { const line = [...lines[lineIdx]]; line.splice(barIdx, 1); lines[lineIdx] = ccsFixEnds(line); } else if (lines.length > 1) lines.splice(lineIdx, 1); else lines[lineIdx] = [{ leftBar: '|', rightBar: '', slots: [''] }]; return { ...sc, lines }; }) }));
      // next 5: the bars & meter sidebar is off unless turned on in Settings (everything in it is also in the keypad and the bar menu)
      const [showTools, setShowToolsS] = useState(false);
      const sidebarPref = useRef(showTools); const setShowTools = v => setShowToolsS(prev => { const n = typeof v === 'function' ? v(prev) : v; return n; });
      const setSidebarPref = v => { sidebarPref.current = v; try { localStorage.setItem('ccs_sidebar', v ? '1' : '0'); } catch (e) {} setShowToolsS(v); };
      const [showSettings, setShowSettings] = useState(false);
      const [showAbout, setShowAbout] = useState(false);
      const [showPagesModal, setShowPagesModal] = useState(false);
      
      const [stylusMode, setStylusMode] = useState(false); 
      const [freehandMode, setFreehandMode] = useState(false); 
      const [penSize, setPenSize] = useState(3);
      const [penColor, setPenColor] = useState('#000000');

      const [midiEnabled, setMidiEnabled] = useState(false);
      const [midiStatus, setMidiStatus] = useState('MIDI Off');
      const [midiNoteValue, setMidiNoteValue] = useState(1); // 1 = Whole Bar, 2 = Half Note, 4 = Quarter Note / Beat, 8 = 8th
      const [showSaveDropdown, setShowSaveDropdown] = useState(false);
      const saveDropdownRef = useRef(null);

      useEffect(() => {
        const handleClickOutside = (e) => {
          if (saveDropdownRef.current && !saveDropdownRef.current.contains(e.target)) {
            setShowSaveDropdown(false);
          }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
      }, []);

      const [voiceEnabled, setVoiceEnabled] = useState(false);
      const [voiceStatus, setVoiceStatus] = useState('Voice Off');
      const voiceEnabledRef = useRef(false);
      useEffect(() => { voiceEnabledRef.current = voiceEnabled; }, [voiceEnabled]);

      const [dialog, setDialog] = useState(null);
      const [isExporting, setIsExporting] = useState(false);
      const [scale, setScale] = useState(1);
      const [zoomMode, setZoomMode] = useState('width');  

      // 3. Version Specific Features State
      const [capo, setCapo] = useState(0);
      const [displayMode, setDisplayMode] = useState('standard'); const [instr, setInstrS] = useState(() => { try { const v = localStorage.getItem('ccs_instr'); return CCS_INSTR[v] ? v : 'C'; } catch (e) { return 'C'; } }); const setInstr = v => { setInstrS(v); try { localStorage.setItem('ccs_instr', v); } catch (e) {} }; const [chordStyle, setChordStyleS] = useState(() => { try { const v = localStorage.getItem('ccs_cstyle'); return v === 'jazz' || v === 'words' || v === 'clean' || v === 'book' || v === 'std' ? v : 'clean'; } catch (e) { return 'clean'; } }); const setChordStyle = v => { setChordStyleS(v); try { localStorage.setItem('ccs_cstyle', v); } catch (e) {} }; 
      // next: appearance options (per device)
      const [chordFmt, setChordFmtS] = useState(ccsReadFmt); const setChordFmt = f => { setChordFmtS(f); try { localStorage.setItem('ccs_chordfmt', JSON.stringify(f)); } catch (e) {} };
      const [sheetLook, setSheetLookS] = useState(() => { try { return localStorage.getItem('ccs_look') === 'book' ? 'book' : 'standard'; } catch (e) { return 'standard'; } });
      const setSheetLook = v => { setSheetLookS(v); try { localStorage.setItem('ccs_look', v); } catch (e) {} if (v === 'book' && document.fonts && document.fonts.load) document.fonts.load('40px "Petaluma Script"').catch(() => {}); };
      useEffect(() => { if (sheetLook === 'book' && document.fonts && document.fonts.load) document.fonts.load('40px "Petaluma Script"').catch(() => {}); }, []);
      const [barNums, setBarNumsS] = useState(() => { try { const v = localStorage.getItem('ccs_barnums'); return v === 'all' || v === 'off' ? v : 'line'; } catch (e) { return 'line'; } });
      const setBarNums = v => { setBarNumsS(v); try { localStorage.setItem('ccs_barnums', v); } catch (e) {} };
      const [secCol, setSecColS] = useState(() => { try { return localStorage.getItem('ccs_seccol') === '1'; } catch (e) { return false; } });
      const setSecCol = v => { setSecColS(v); try { localStorage.setItem('ccs_seccol', v ? '1' : '0'); } catch (e) {} };
      // next: chord text sizes in px (for 1-2 chords per bar at 8 lines a page; busier bars scale down from these)
      const [ctext, setCtextS] = useState(() => { let v = null; try { v = JSON.parse(localStorage.getItem('ccs_ctext') || 'null'); } catch (e) {} if (!v) { let k = 1; try { const o = parseFloat(localStorage.getItem('ccs_csize')); if (o >= 0.7 && o <= 1.5) k = o; } catch (e) {} v = { ...CCS_CTEXT_PRESETS.classic, root: Math.round(30 * k) }; } return { ...CCS_CTEXT_PRESETS.classic, ...v }; });
      const setCtext = patch => setCtextS(prev => { const n = typeof patch === 'function' ? patch(prev) : { ...prev, ...patch }; try { localStorage.setItem('ccs_ctext', JSON.stringify(n)); } catch (e) {} return n; });
      // next 5: dark editor (Settings > App). Gig mode keeps its own light/dark switch.
      const [kpTheme, setKpThemeS] = useState(ccsKpTheme);
      const [uiTheme, setUiThemeS] = useState(() => { try { const v = localStorage.getItem('ccs_ui_theme'); return v === 'dark' || v === 'auto' ? v : 'light'; } catch (e) { return 'light'; } });
      const setUiTheme = v => { setUiThemeS(v); try { localStorage.setItem('ccs_ui_theme', v); } catch (e) {} };
      const [sysDark, setSysDark] = useState(() => !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches));
      useEffect(() => { if (!window.matchMedia) return; const mq = window.matchMedia('(prefers-color-scheme: dark)'); const f = () => setSysDark(mq.matches); if (mq.addEventListener) mq.addEventListener('change', f); else if (mq.addListener) mq.addListener(f); return () => { if (mq.removeEventListener) mq.removeEventListener('change', f); }; }, []);
      const darkUi = (uiTheme === 'dark' || (uiTheme === 'auto' && sysDark));
      const [sheetFont, setSheetFontS] = useState(() => { try { const v = localStorage.getItem('ccs_font'); return CCS_FONTS[v] ? v : 'auto'; } catch (e) { return 'auto'; } });
      const setSheetFont = v => { setSheetFontS(v); try { localStorage.setItem('ccs_font', v); } catch (e) {} const f = CCS_FONTS[v]; if (f && f.load && document.fonts) document.fonts.load('30px ' + f.load).catch(() => {}); };
      const [secPal, setSecPalS] = useState(() => { try { return { ...CCS_SEC_DEFAULT, ...(JSON.parse(localStorage.getItem('ccs_secpal') || '{}')) }; } catch (e) { return { ...CCS_SEC_DEFAULT }; } });
      const setSecPal = (k, c) => setSecPalS(prev => { const n = { ...prev, [k]: c }; try { localStorage.setItem('ccs_secpal', JSON.stringify(n)); } catch (e) {} return n; });


      const [simplifyMode, setSimplifyMode] = useState(false);
      const [isGigMode, setIsGigMode] = useState(false);
      const [gigTheme, setGigTheme] = useState(() => {
        try {
          return localStorage.getItem('ccs_gig_theme') || 'light';
        } catch(e) {
          return 'light';
        }
      });
      const [gigFitMode, setGigFitMode] = useState('fit'); // 'fit' or 'width'
      const [gigControlsVisible, setGigControlsVisible] = useState(true);
      const gigControlsTimerRef = useRef(null);
      const [currentGigPageIndex, setCurrentGigPageIndex] = useState(0);

      // On-Screen Keyboard State
      const [showChordKeyboard, setShowChordKeyboard] = useState(false);
      const [keyboardAccidentals, setKeyboardAccidentals] = useState('sharps'); // 'sharps' or 'flats'
      const [keypadAutoAdvance, setKeypadAutoAdvanceS] = useState(() => { try { return localStorage.getItem('ccs_kp_auto') === '1'; } catch (e) { return false; } }); const setKeypadAutoAdvance = f => setKeypadAutoAdvanceS(prev => { const n = typeof f === 'function' ? f(prev) : f; try { localStorage.setItem('ccs_kp_auto', n ? '1' : '0'); } catch (e) {} return n; });

      // Keypad Configurable Delay Auto-Jump State (1s, 2s, 3s)
      const [keypadAutoJumpDelay, setKeypadAutoJumpDelay] = useState(() => {
        try {
          const s = localStorage.getItem('ccs_keypad_auto_jump_delay');
          if (s) {
            const num = Number(s);
            if (num === 1 || num === 2 || num === 3) return num;
          }
        } catch (e) {}
        return 1;
      });

      // Toast Notification State
      const [toastMessage, setToastMessage] = useState(null);
      const toastTimerRef = useRef(null);
      // next 5: quieter messages. Routine confirmations (the screen already shows the change) are skipped; short ones go faster.
      const CCS_QUIET = /^(Created next line|Bar (copied|cut|pasted)|Line (copied|cut|pasted)|Pencil Draw (ON|OFF)|Handwriting to Typing ON|MIDI Chord:|Auto Jump delay|New page added|Chord history cleared)/;
      const showToast = useCallback((msg) => {
        if (CCS_QUIET.test(String(msg || ''))) return;
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        setToastMessage(msg);
        toastTimerRef.current = setTimeout(() => setToastMessage(null), String(msg || '').length > 50 ? 3500 : 2000);
      }, []);

      const changeKeypadAutoJumpDelay = useCallback((sec) => {
        const val = Math.max(1, Math.min(3, Number(sec) || 1));
        setKeypadAutoJumpDelay(val);
        try { localStorage.setItem('ccs_keypad_auto_jump_delay', val.toString()); } catch (e) {}
        showToast(`Auto Jump delay set to ${val}s`);
      }, [showToast]);

      const keypadJumpTimerRef = useRef(null);
      const [keypadPendingJump, setKeypadPendingJump] = useState(false);
      const [keypadCountdown, setKeypadCountdown] = useState(1.0);
      const keypadCountdownIntervalRef = useRef(null);
      const keypadActiveBarTargetRef = useRef(null);

      useEffect(() => {
        return () => {
          if (keypadJumpTimerRef.current) clearTimeout(keypadJumpTimerRef.current);
          if (keypadCountdownIntervalRef.current) clearInterval(keypadCountdownIntervalRef.current);
        };
      }, []);

      // Top Panel Responsive & Focus Modes (Item 1)
      const [focusMode, setFocusMode] = useState(false);
      const [showAllToolsModal, setShowAllToolsModal] = useState(false);
      const [audioOpen, setAudioOpen] = useState(false);
      const ribbonScrollRef = useRef(null);
      const scrollRibbon = (offset) => {
        if (ribbonScrollRef.current) {
          ribbonScrollRef.current.scrollBy({ left: offset, behavior: 'smooth' });
        }
      };
      const [showSetlistModal, setShowSetlistModal] = useState(false);
      const [showImportModal, setShowImportModal] = useState(false);
      const [showMore, setShowMore] = useState(false); const [showSongInfo, setShowSongInfo] = useState(false); const [showKeys, setShowKeys] = useState(false);
      const [showHome, setShowHome] = useState(() => { try { if (ccsViewSnap || new URLSearchParams(window.location.search).get('song') || sessionStorage.getItem('ccs_home_seen')) return false; const d = ccsLoadDraft(); return !d || ccsIsPristine(d); } catch (e) { return false; } }); const [pdfState, setPdfState] = useState(null); const [pdfChoice, setPdfChoice] = useState(null); const [pdfLibOpen, setPdfLibOpen] = useState(false); const [pdfView, setPdfView] = useState(null); const [bulk, setBulk] = useState(null); const [pdfRef, setPdfRef] = useState(null);
      const [importText, setImportText] = useState("");
      
      // Clipboard State for Bars and Lines
      const [barClipboard, setBarClipboard] = useState(() => {
        try {
          const saved = localStorage.getItem('ccs_bar_clipboard');
          return saved ? JSON.parse(saved) : null;
        } catch(e) { return null; }
      });
      const [lineClipboard, setLineClipboard] = useState(() => {
        try {
          const saved = localStorage.getItem('ccs_line_clipboard');
          return saved ? JSON.parse(saved) : null;
        } catch(e) { return null; }
      });

      // ---- v8: account, cloud sync and sharing ----
      const ccs = React.useContext(CCSCtx);
      const user = ccs.user;
      const [cloudId, setCloudId] = useState(null);
      const cloudIdRef = useRef(null); cloudIdRef.current = cloudId;
      const [showLiveBandModal, setShowLiveBandModal] = useState(false);   // the Share dialog
      const [showHistory, setShowHistory] = useState(false);
      const [showSetlists, setShowSetlists] = useState(false); const [showExport, setShowExport] = useState(false);
      const [setlistId, setSetlistIdRaw] = useState(() => { try { return localStorage.getItem('ccs_setlist') || null; } catch (e) { return null; } });
      const setSetlistId = (id) => { setSetlistIdRaw(id); try { if (id) localStorage.setItem('ccs_setlist', id); else localStorage.removeItem('ccs_setlist'); } catch (e) {} };
      const slLists = useSetlists(user); const activeSl = useSetlist(user, setlistId); const [showJump, setShowJump] = useState(false); const slNavRef = useRef({});
      const slBootRef = useRef(false); const [slStart, setSlStart] = useState(null);
      useEffect(() => {
        if (!user || slBootRef.current) return; const sid = new URLSearchParams(window.location.search).get('setlist'); if (!sid) return; slBootRef.current = true;
        (async () => {
          try {
            const l = await slOps.get(sid); if (!l) throw Object.assign(new Error('nf'), { code: 'not-found' });
            if (!(l.memberUids || []).includes(user.uid)) { if (!l.linkRole || l.linkRole === 'off') throw Object.assign(new Error('pd'), { code: 'permission-denied' }); await slOps.join(sid, user, l.linkRole); }
            setSetlistId(sid); setSlStart(sid); setShowSetlists(true);
            try { window.history.replaceState(null, '', window.location.pathname); } catch (e) {}
          } catch (e) { setDialog({ type: 'alert', message: /permission|not-found/.test(String(e && e.code)) ? 'You do not have access to that setlist. Ask the owner to turn on link access or invite you.' : friendlyError(e) }); }
        })();
      }, [user]);
      const [showNotes, setShowNotes] = useState(false);
      const [remoteNotice, setRemoteNotice] = useState('');
      const [localLib, setLocalLib] = useState(() => ccsReadLocalLib());
      const noticeTimer = useRef(null);

      // other people's changes are merged in without touching your undo history of your own edits
      const applyRemote = useCallback((next, first) => {
        setSongState(prev => {
          if (first) return { past: [], present: next, future: [] };
          const rebase = p => { try { return mergeSong(prev.present, p, next); } catch (e) { return null; } };
          const past = prev.past.map(rebase), future = prev.future.map(rebase);
          if (past.includes(null) || future.includes(null)) return { past: [], present: next, future: [] };
          return { past, present: next, future };
        });
      }, []);
      const cloud = useCloudSong({
        cloudId, user, song, applyRemote,
        onLost: (why) => {
          setCloudId(null);
          try { localStorage.removeItem('ccs_last_cloud'); } catch (e) {}
          showToast(why === 'deleted' ? 'This song was deleted. A copy stays on this device.' : 'You no longer have access to this song. A copy stays on this device.');
        },
        onMerged: (by) => { clearTimeout(noticeTimer.current); setRemoteNotice(by ? `${by} just edited` : 'Merged with a teammate’s changes'); noticeTimer.current = setTimeout(() => setRemoteNotice(''), 4000); }
      });
      const isReadOnly = viewOnly || (!!cloudId && cloud.role === 'viewer');

      const setSong = useCallback((newSongOrUpdater) => {
        if (isReadOnly) return;
        setSongState(prevState => {
          const nextSong = typeof newSongOrUpdater === 'function' ? newSongOrUpdater(prevState.present) : newSongOrUpdater;
          return { past: [...prevState.past, prevState.present].slice(-50), present: nextSong, future: [] };
        });
      }, [isReadOnly]);

      const fileInputRef = useRef(null);
      const containerRef = useRef(null);
      const drawingCanvasRef = useRef(null);
      const currentStrokeRef = useRef([]);
      const activeMidiNotesRef = useRef(new Set());
      const chordDebounceRef = useRef(null);

      // Reset Gig controls auto-hide timer
      const resetGigControlsTimer = useCallback(() => {
        setGigControlsVisible(true);
        if (gigControlsTimerRef.current) clearTimeout(gigControlsTimerRef.current);
        gigControlsTimerRef.current = setTimeout(() => {
          if (isGigMode) setGigControlsVisible(false);
        }, 3500);
      }, [isGigMode]);

      useEffect(() => {
        if (!isGigMode) {
          if (gigControlsTimerRef.current) clearTimeout(gigControlsTimerRef.current);
          setGigControlsVisible(true);
          return;
        }
        resetGigControlsTimer();
        const handleUserAction = () => resetGigControlsTimer();
        window.addEventListener('mousemove', handleUserAction);
        window.addEventListener('touchstart', handleUserAction);
        return () => {
          window.removeEventListener('mousemove', handleUserAction);
          window.removeEventListener('touchstart', handleUserAction);
          if (gigControlsTimerRef.current) clearTimeout(gigControlsTimerRef.current);
        };
      }, [isGigMode, resetGigControlsTimer]);

      // ---- v8: bar index, notes, presence, autosave, open/save flows ----
      const bars = useMemo(() => {
        const m = {}; let n = 0;
        song.sections.forEach(sec => sec.lines.forEach((line, lineIdx) => line.forEach((bar, barIdx) => { n++; if (bar.bid) m[bar.bid] = { sec: sec.name || 'Section', n, secId: sec.id, lineIdx, barIdx }; })));
        return m;
      }, [song.sections]);
      const activeBid = useMemo(() => {
        if (!activeBarInfo) return '';
        const sec = song.sections.find(s => s.id === activeBarInfo.secId);
        return (sec && sec.lines[activeBarInfo.lineIdx] && sec.lines[activeBarInfo.lineIdx][activeBarInfo.barIdx] && sec.lines[activeBarInfo.lineIdx][activeBarInfo.barIdx].bid) || '';
      }, [activeBarInfo, song.sections]);
      const presence = usePresence(cloudId, user, activeBid);
      const comments = useComments(cloudId, user);
      const priv = usePrivateNotes(cloudId, String(song.id), user);
      const versions = useVersions(cloudId, showHistory);
      const commentCounts = useMemo(() => { const m = {}; comments.items.forEach(c => { if (c.bid && !c.resolved) m[c.bid] = (m[c.bid] || 0) + 1; }); return m; }, [comments.items]);
      const notesCount = comments.items.filter(c => !c.resolved).length + Object.keys(priv.notes).length;

      useEffect(() => { const fixed = ensureIds(song); if (fixed !== song) setSongState(p => ({ ...p, present: ensureIds(p.present) })); }, [song]);

      // autosave on this device: current local draft + rolling backups
      const storageWarned = useRef(false); const lastBackup = useRef(0);
      useEffect(() => {
        const t = setTimeout(() => {
          try {
            if (viewOnlyRef.current) return;
            if (!cloudIdRef.current) localStorage.setItem('chordChartV8', JSON.stringify(song));
            localStorage.setItem('ccs_last_cloud', cloudIdRef.current || '');
            if (Date.now() - lastBackup.current > 180000 && !ccsIsPristine(song)) { lastBackup.current = Date.now(); ccsPushBackup(song); }
          } catch (e) {
            if (!storageWarned.current) { storageWarned.current = true; showToast('Device storage is full. Export a backup so you do not lose work.'); }
          }
        }, 800);
        return () => clearTimeout(t);
      }, [song, cloudId]);

      useEffect(() => {
        let last = 0;
        const h = (msg) => { if (/ResizeObserver/i.test(String(msg))) return; if (Date.now() - last > 6000) { last = Date.now(); showToast('Something went wrong, but your work is safe.'); } };
        const onErr = e => { console.error(e.error || e.message); h(e.message); };
        const onRej = e => { console.error(e.reason); h(e.reason && e.reason.message); };
        window.addEventListener('error', onErr); window.addEventListener('unhandledrejection', onRej);
        return () => { window.removeEventListener('error', onErr); window.removeEventListener('unhandledrejection', onRej); };
      }, []);

      const saveToDevice = (silent) => {
        const s = songRef.current; const entry = { localId: String(s.id), title: s.title, artist: s.artist, key: s.key, song: s, savedAt: Date.now() };
        const next = [entry, ...ccsReadLocalLib().filter(x => x.localId !== entry.localId)];
        const ok = ccsWriteLocalLib(next); setLocalLib(ok ? next : ccsReadLocalLib());
        if (!ok) showToast('Could not save: device storage is full.'); else if (!silent) showToast('Saved on this device');
        return ok;
      };
      const stashCurrent = () => { if (!cloudIdRef.current && !ccsIsPristine(songRef.current)) saveToDevice(true); };

      const makeCloudFromCurrent = async () => {
        if (!user) { showToast('Sign in to save to the cloud'); return; }
        const s = songRef.current;
        const id = await ccsOps.create(user, s);
        const rest = ccsReadLocalLib().filter(x => x.localId !== String(s.id)); ccsWriteLocalLib(rest); setLocalLib(rest);
        setCloudId(id); showToast('Saved to your cloud library');
        return id;
      };
      const saveToCloud = async () => {
        try {
          if (cloudIdRef.current) { await cloud.flushNow(); showToast(cloud.role === 'viewer' ? 'View only: nothing to save' : 'Saved'); }
          else if (user) await makeCloudFromCurrent();
          else saveToDevice(false);
        } catch (e) { setDialog({ type: 'alert', message: friendlyError(e) }); }
      };
      const loadCloudSongs = () => {};

      const openCloudSong = async (id) => {
        setShowSetlistModal(false);
        if (id === cloudIdRef.current) return;
        try { if (cloudIdRef.current) await cloud.flushNow(); else stashCurrent(); } catch (e) {}
        setActiveBarInfo(null); setEditingBarProps(null); setCloudId(id);
      };
      const openLocalSong = async (entry) => {
        try { if (cloudIdRef.current) await cloud.flushNow(); else stashCurrent(); } catch (e) {}
        const s = sanitizeSong(entry.song, getFreshSong);
        if (!s) { setDialog({ type: 'alert', message: 'That saved song is damaged and could not be opened.' }); return; }
        setCloudId(null); setActiveBarInfo(null); setEditingBarProps(null);
        setSongState({ past: [], present: s, future: [] }); setShowSetlistModal(false);
      };
      const performSetlist = async (slId, songId) => {
        setSetlistId(slId); setShowSetlists(false); setSlStart(null);
        await openCloudSong(songId); setIsGigMode(true); setShowTools(false); setGigFitMode('fit');
        try { const el = document.documentElement; if (!document.fullscreenElement && el.requestFullscreen) { const r = el.requestFullscreen(); if (r && r.catch) r.catch(() => {}); } } catch (e) {}
      };
      useEffect(() => {
        const r = song && song.pdfRef;
        if (r && r.id) { const key = 's:' + (cloudId || song.id) + ':' + r.id + ':' + (r.from || 1); setPdfView(v => (v && v.key === key) ? v : { recId: r.id, from: r.from, to: r.to, title: song.title, key, fromSong: true }); }
        else setPdfView(v => (v && v.fromSong) ? null : v);
      }, [cloudId, song && song.pdfRef && song.pdfRef.id, song && song.pdfRef && song.pdfRef.from, song && song.pdfRef && song.pdfRef.to]);
      const slItemsNow = (user && setlistId && activeSl.data && activeSl.data.items) || [];
      const slIxNow = slItemsNow.findIndex(i => i.songId === cloudId);
      slNavRef.current = { prev: slIxNow > 0 ? slItemsNow[slIxNow - 1] : null, next: slIxNow >= 0 && slIxNow < slItemsNow.length - 1 ? slItemsNow[slIxNow + 1] : null, go: openCloudSong };
      useEffect(() => { if (!user || !setlistId || !cloudId) return; const it = slItemsNow.find(i => i.songId === cloudId); if (it) setCapo(it.capo || 0); }, [cloudId, setlistId, activeSl.data && activeSl.data.rev, slItemsNow.length]);
      // warm the neighbouring songs so Next / Previous is instant, and start each song at the top
      useEffect(() => { const n = slNavRef.current; [n.prev, n.next].forEach(it => { if (it) { try { Promise.resolve(ccsOps.getSong(it.songId)).catch(() => {}); } catch (e) {} } }); }, [cloudId, setlistId, slItemsNow.length]);
      useEffect(() => { if (isGigMode && containerRef.current) { try { containerRef.current.scrollTop = 0; } catch (e) {} setCurrentGigPageIndex(0); } }, [cloudId]);
      // swipe left / right in gig mode = next / previous song
      useEffect(() => {
        if (!isGigMode) return;
        let st = null;
        const ts = e => { st = (e.touches.length === 1 && !(e.target.closest && e.target.closest('.gig-controls-bar'))) ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() } : null; };
        const te = e => { if (!st || !e.changedTouches.length) return; const dx = e.changedTouches[0].clientX - st.x, dy = e.changedTouches[0].clientY - st.y, dt = Date.now() - st.t; st = null;
          if (Math.abs(dx) > 110 && Math.abs(dy) < 50 && Math.abs(dx) > 2.5 * Math.abs(dy) && dt < 700) { const n = slNavRef.current; const it = dx < 0 ? n.next : n.prev; if (it && n.go) n.go(it.songId); } };
        window.addEventListener('touchstart', ts, { passive: true }); window.addEventListener('touchend', te, { passive: true });
        return () => { window.removeEventListener('touchstart', ts); window.removeEventListener('touchend', te); };
      }, [isGigMode]);
      const newSong = async () => {
        try { if (cloudIdRef.current) await cloud.flushNow(); else stashCurrent(); } catch (e) {}
        setCloudId(null); setActiveBarInfo(null); setEditingBarProps(null); setShowSetlistModal(false);
        setSongState({ past: [], present: { ...getFreshSong(), id: Date.now() }, future: [] });
        showToast('New chart. The previous one is kept in your library.');
      };
      const resetSheet = () => { setShowHome(true); };
      const newFromTemplate = async (kind) => {
        try { if (cloudIdRef.current) await cloud.flushNow(); else stashCurrent(); } catch (e) {}
        setCloudId(null); setActiveBarInfo(null); setEditingBarProps(null); setShowSetlistModal(false); setShowHome(false);
        setSongState({ past: [], present: ensureIds(ccsTemplateSong(kind)), future: [] });
      };
      const loadDemoAsNew = async () => {
        try { if (cloudIdRef.current) await cloud.flushNow(); else stashCurrent(); } catch (e) {}
        setCloudId(null); setActiveBarInfo(null); setEditingBarProps(null);
        setSongState({ past: [], present: { ...getDemoSong(), id: Date.now() }, future: [] });
      };
      const copyAsMine = async (songObj, label) => {
        if (!user) return;
        try {
          const copy = { ...ccsStrip(songObj), id: Date.now(), title: (songObj.title || 'UNTITLED') + (label || ' (COPY)') };
          const id = await ccsOps.create(user, copy); showToast('Copy created in your library'); return id;
        } catch (e) { setDialog({ type: 'alert', message: friendlyError(e) }); }
      };
      // next: one list of actions for the Tools window and the phone menu
      const toolActs = {
        home: () => setShowHome(true), newChart: () => setShowHome(true), newTpl: k => newFromTemplate(k), openFile: () => fileInputRef.current && fileInputRef.current.click(),
        save: () => saveToCloud(), backup: () => saveJSON(),
        demo: () => setDialog({ type: 'confirm', message: "Load the demo song? Your current chart stays safe in your library.", onConfirm: () => { loadDemoAsNew(); } }),
        importText: () => setShowImportModal(true), bulk: () => setBulk({ entries: [] }), audio: () => setAudioOpen(true), pages: () => setShowPagesModal(true),
        gig: () => { setIsGigMode(true); setShowTools(false); setGigFitMode('fit'); },
        library: () => setShowSetlistModal(true), setlists: () => setShowSetlists(true), history: () => setShowHistory(true), share: () => setShowLiveBandModal(true),
        exportText: () => setShowExport(true), pdf: () => exportPDF(), jpg: () => exportJPG(), pdfLib: () => { setShowTools(false); setPdfLibOpen(true); },
        keys: () => setShowChordKeyboard(prev => !prev),
        midi: () => { const next = !midiEnabled; setMidiEnabled(next); if (next) showToast("MIDI Input Activated. Play chords on your device!"); else setMidiStatus('MIDI Off'); },
        pencil: () => { setStylusMode(true); setFreehandMode(true); showToast("Pencil Draw ON"); },
        handwriting: () => { setStylusMode(true); setFreehandMode(false); showToast("Handwriting to Typing ON"); },
        clearDraw: () => { if (confirm('Clear all handwritten notes?')) { setSong(p => ({ ...p, strokes: [] })); showToast("Handwritten notes cleared"); } },
        signIn: !user && ccs.auth && ccs.auth.leaveGuest ? () => ccs.auth.leaveGuest() : null,
        tools: () => setShowAllToolsModal(true), focus: () => setFocusMode(f => !f), settings: () => setShowSettings(true), about: () => setShowAbout(true), tour: () => ccsOpenTour(), shortcuts: () => setShowKeys(true),
      };
      // next: leave a shared view link, or turn it into your own editable copy
      const leaveView = () => { ccsViewSnap = null; window.location.replace(window.location.pathname + window.location.search); };
      const editViewCopy = async () => {
        const snap = { ...songRef.current, id: Date.now() };
        if (user) { const id = await copyAsMine(snap, ''); if (!id) return; ccsViewSnap = null; window.history.replaceState(null, '', window.location.pathname); setViewOnly(false); openCloudSong(id); return; }
        try { const old = ccsLoadDraft(); if (old && !ccsIsPristine(old)) { const e = { localId: String(old.id || ccsRid()), title: old.title, artist: old.artist, key: old.key, song: old, savedAt: Date.now() }; const next = [e, ...ccsReadLocalLib().filter(x => x.localId !== e.localId)]; if (ccsWriteLocalLib(next)) setLocalLib(next); } } catch (e) {}
        ccsViewSnap = null; window.history.replaceState(null, '', window.location.pathname); setSongState({ past: [], present: snap, future: [] }); setViewOnly(false); showToast('This copy is yours to edit. Your previous chart is in My songs.');
      };
      const duplicateCloud = async (id) => {
        try { const d = await ccsOps.getSong(id); if (!d) throw new Error('not-found'); const s = sanitizeSong(JSON.parse(d.content), getFreshSong); await copyAsMine(s); } catch (e) { setDialog({ type: 'alert', message: friendlyError(e) }); }
      };
      const deleteCloudSong = (s) => setDialog({
        type: 'confirm', message: `Delete “${s.title || 'Untitled'}” for everyone it is shared with? This cannot be undone.`,
        onConfirm: async () => { try { await ccsOps.remove(s.id); if (s.id === cloudIdRef.current) { setCloudId(null); } showToast('Song deleted'); } catch (e) { setDialog({ type: 'alert', message: friendlyError(e) }); } }
      });
      const leaveCloudSong = (s) => setDialog({
        type: 'confirm', message: `Remove “${s.title || 'Untitled'}” from your list? You can be re-invited later.`,
        onConfirm: async () => { try { await ccsOps.leave(s.id, user.uid); if (s.id === cloudIdRef.current) setCloudId(null); } catch (e) { setDialog({ type: 'alert', message: friendlyError(e) }); } }
      });
      const acceptInvite = async (inv) => { try { await ccsOps.acceptInvite(inv, user); showToast('Joined “' + (inv.title || 'song') + '”'); } catch (e) { setDialog({ type: 'alert', message: user.emailVerified === false ? 'Please verify your email address first (check your inbox), then accept again.' : friendlyError(e) }); } };
      const declineInvite = async (inv) => { try { await ccsOps.cancelInvite(inv.id); } catch (e) {} };
      const restoreVersion = (v) => {
        try { const s = sanitizeSong(JSON.parse(v.content), getFreshSong); if (!s) throw new Error('bad'); setSong(() => ({ ...s, id: songRef.current.id })); setShowHistory(false); showToast('Restored. Undo (Ctrl+Z) will bring back the newer version.'); }
        catch (e) { setDialog({ type: 'alert', message: 'That restore point is damaged.' }); }
      };
      const jumpToBar = (bid) => {
        const b = bars[bid]; if (!b) return;
        setActiveBarInfo({ secId: b.secId, lineIdx: b.lineIdx, barIdx: b.barIdx, slotIdx: 0 });
        setTimeout(() => { const el = document.querySelector(`[data-bid="${bid}"]`); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 60);
      };

      // open shared links (?song=ID) and return to the last cloud song
      const bootedRef = useRef(false);
      useEffect(() => {
        if (bootedRef.current) return; bootedRef.current = true;
        if (!user) return;
        const linkId = new URLSearchParams(window.location.search).get('song');
        (async () => {
          try {
            if (linkId) {
              let role = null;
              try { const d = await ccsOps.getSong(linkId); role = d && d.members && d.members[user.uid] ? d.members[user.uid].role : null; if (!d) throw Object.assign(new Error('nf'), { code: 'not-found' }); if (!role && d.linkRole && d.linkRole !== 'off') { await ccsOps.join(linkId, user, d.linkRole); role = d.linkRole; } } catch (e) { if (!/permission/.test(String(e.code))) throw e; }
              if (!role) {
                const inv = user.email ? await ccsOps.getInvite(user.email, linkId) : null;
                if (inv) await ccsOps.acceptInvite(inv, user); else throw Object.assign(new Error('no access'), { code: 'permission-denied' });
              }
              window.history.replaceState(null, '', window.location.pathname);
              setCloudId(linkId); return;
            }
            const last = localStorage.getItem('ccs_last_cloud'); if (last && !viewOnlyRef.current) setCloudId(last);
          } catch (e) {
            window.history.replaceState(null, '', window.location.pathname);
            setDialog({ type: 'alert', message: /permission/.test(String(e.code)) ? `You do not have access to that song yet. Ask the owner to invite ${user.email || 'you'}${user.emailVerified === false ? ', and verify your email address first' : ''}.` : friendlyError(e) });
          }
        })();
      }, []);

      const toggleGigTheme = useCallback(() => {
        setGigTheme(prev => {
          const next = prev === 'dark' ? 'light' : 'dark';
          try { localStorage.setItem('ccs_gig_theme', next); } catch(e) {}
          return next;
        });
      }, []);

      useEffect(() => {
          let wakeLock = null;
          const requestWakeLock = async () => {
              try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch (err) { console.error("WakeLock failed:", err); }
          };
          if (isGigMode) {
              requestWakeLock();
              const handleVisibilityChange = () => { if (document.visibilityState === 'visible' && isGigMode) requestWakeLock(); };
              document.addEventListener('visibilitychange', handleVisibilityChange);
              return () => { document.removeEventListener('visibilitychange', handleVisibilityChange); if (wakeLock) wakeLock.release(); };
          } else {
              if (wakeLock) wakeLock.release().then(() => wakeLock = null);
          }
      }, [isGigMode]);

      // 4. Bar & Line Move, Copy, Cut, Paste Operations
      const copyBar = useCallback((secId, lineIdx, barIdx) => {
        const sec = songRef.current.sections.find(s => s.id === secId);
        const bar = sec?.lines?.[lineIdx]?.[barIdx];
        if (!bar) return;
        const clone = JSON.parse(JSON.stringify(bar));
        setBarClipboard(clone);
        try { localStorage.setItem('ccs_bar_clipboard', JSON.stringify(clone)); } catch(e) {}
        showToast("Bar copied to clipboard");
      }, [showToast]);

      const cutBar = useCallback((secId, lineIdx, barIdx) => {
        copyBar(secId, lineIdx, barIdx);
        setSong(prev => {
          return {
            ...prev,
            sections: prev.sections.map(s => {
              if (s.id !== secId) return s;
              const newLines = [...s.lines];
              const line = [...newLines[lineIdx]];
              if (line.length > 1) {
                line.splice(barIdx, 1);
                line.forEach((b, i) => { b.rightBar = (i === line.length - 1) ? '|' : (b.rightBar === ':|' ? ':|' : ''); });
              } else {
                line[0] = { leftBar: '|', rightBar: '|', slots: [''] };
              }
              newLines[lineIdx] = line;
              return { ...s, lines: newLines };
            })
          };
        });
        showToast("Bar cut to clipboard");
      }, [copyBar, showToast]);

      const pasteBar = useCallback((secId, lineIdx, barIdx, mode = 'replace') => {
        if (!barClipboard) {
          showToast("No bar in clipboard to paste");
          return;
        }
        setSong(prev => {
          return {
            ...prev,
            sections: prev.sections.map(s => {
              if (s.id !== secId) return s;
              const newLines = [...s.lines];
              const line = [...newLines[lineIdx]];
              const pasted = JSON.parse(JSON.stringify(barClipboard));
              if (mode === 'replace') {
                if (barIdx === line.length - 1 && !pasted.rightBar) pasted.rightBar = '|';
                line[barIdx] = pasted;
              } else if (mode === 'insert-after') {
                line.splice(barIdx + 1, 0, pasted);
                line.forEach((b, i) => { b.rightBar = (i === line.length - 1) ? '|' : (b.rightBar === ':|' ? ':|' : ''); });
              } else if (mode === 'insert-before') {
                line.splice(barIdx, 0, pasted);
                line.forEach((b, i) => { b.rightBar = (i === line.length - 1) ? '|' : (b.rightBar === ':|' ? ':|' : ''); });
              }
              newLines[lineIdx] = line;
              return { ...s, lines: newLines };
            })
          };
        });
        showToast("Bar pasted");
      }, [barClipboard, showToast]);

      const moveBar = useCallback((secId, lineIdx, barIdx, dir) => {
        setSong(prev => {
          const sIdx = prev.sections.findIndex(s => s.id === secId);
          if (sIdx === -1) return prev;
          const sec = prev.sections[sIdx];
          const line = [...sec.lines[lineIdx]];
          const newBarIdx = barIdx + dir;
          if (newBarIdx < 0 || newBarIdx >= line.length) return prev;
          
          const temp = line[barIdx];
          line[barIdx] = line[newBarIdx];
          line[newBarIdx] = temp;
          
          line.forEach((b, i) => { b.rightBar = (i === line.length - 1) ? '|' : (b.rightBar === ':|' ? ':|' : ''); });
          
          const newLines = [...sec.lines];
          newLines[lineIdx] = line;
          const newSecs = [...prev.sections];
          newSecs[sIdx] = { ...sec, lines: newLines };
          return { ...prev, sections: newSecs };
        });
        setActiveBarInfo(prev => prev ? { ...prev, barIdx: prev.barIdx + dir } : null);
        showToast(dir < 0 ? "Moved bar left" : "Moved bar right");
      }, [showToast]);

      const copyLine = useCallback((secId, lineIdx) => {
        const sec = songRef.current.sections.find(s => s.id === secId);
        const line = sec?.lines?.[lineIdx];
        if (!line) return;
        const clone = JSON.parse(JSON.stringify(line));
        setLineClipboard(clone);
        try { localStorage.setItem('ccs_line_clipboard', JSON.stringify(clone)); } catch(e) {}
        showToast("Line copied to clipboard");
      }, [showToast]);

      const cutLine = useCallback((secId, lineIdx) => {
        copyLine(secId, lineIdx);
        setSong(prev => {
          return {
            ...prev,
            sections: prev.sections.map(s => {
              if (s.id !== secId) return s;
              if (s.lines.length <= 1) {
                return { ...s, lines: [[{ leftBar: '|', rightBar: '|', slots: [''] }]] };
              }
              return { ...s, lines: s.lines.filter((_, idx) => idx !== lineIdx) };
            })
          };
        });
        showToast("Line cut to clipboard");
      }, [copyLine, showToast]);

      const pasteLine = useCallback((secId, lineIdx, mode = 'after') => {
        if (!lineClipboard) {
          showToast("No line in clipboard to paste");
          return;
        }
        setSong(prev => {
          return {
            ...prev,
            sections: prev.sections.map(s => {
              if (s.id !== secId) return s;
              const newLines = [...s.lines];
              const pasted = JSON.parse(JSON.stringify(lineClipboard));
              const insertIdx = mode === 'before' ? lineIdx : lineIdx + 1;
              newLines.splice(insertIdx, 0, pasted);
              return { ...s, lines: newLines };
            })
          };
        });
        showToast("Line pasted");
      }, [lineClipboard, showToast]);

      const moveLine = useCallback((secId, lineIdx, dir) => {
        setSong(prev => {
          const sIdx = prev.sections.findIndex(s => s.id === secId);
          if (sIdx === -1) return prev;
          const sec = prev.sections[sIdx];
          const newIdx = lineIdx + dir;
          if (newIdx < 0 || newIdx >= sec.lines.length) return prev;
          
          const newLines = [...sec.lines];
          const temp = newLines[lineIdx];
          newLines[lineIdx] = newLines[newIdx];
          newLines[newIdx] = temp;
          
          const newSecs = [...prev.sections];
          newSecs[sIdx] = { ...sec, lines: newLines };
          return { ...prev, sections: newSecs };
        });
        setActiveBarInfo(prev => prev ? { ...prev, lineIdx: prev.lineIdx + dir } : null);
        showToast(dir < 0 ? "Moved line up" : "Moved line down");
      }, [showToast]);

      // 5. Navigation between Bars and Lines (with Auto-Line Creation at Last Bar - Items 5 & 6)
      const advanceToNextBar = useCallback((targetInfo = activeBarInfoRef.current) => {
        if (isReadOnly) return;
        const currentSong = songRef.current;
        let info = targetInfo || activeBarInfoRef.current;
        if (!info) {
          if (currentSong.sections.length > 0 && currentSong.sections[0].lines.length > 0) {
            info = { secId: currentSong.sections[0].id, lineIdx: 0, barIdx: 0, slotIdx: 0 };
            setActiveBarInfo(info);
            activeBarInfoRef.current = info;
          }
          return;
        }

        const { secId, lineIdx, barIdx } = info;
        const sIdx = currentSong.sections.findIndex(s => s.id === secId);
        if (sIdx === -1) return;
        const sec = currentSong.sections[sIdx];
        const line = sec.lines[lineIdx];
        if (!line) return;

        // If not at the last bar of the line, jump to the next bar on this line
        if (barIdx < line.length - 1) {
          const nextInfo = { secId, lineIdx, barIdx: barIdx + 1, slotIdx: 0 };
          setActiveBarInfo(nextInfo);
          activeBarInfoRef.current = nextInfo;
          return;
        }

        // We are at the last bar on the line (barIdx === line.length - 1)!
        // If there is already a subsequent line in this section, jump to its first bar:
        if (lineIdx < sec.lines.length - 1) {
          const nextInfo = { secId, lineIdx: lineIdx + 1, barIdx: 0, slotIdx: 0 };
          setActiveBarInfo(nextInfo);
          activeBarInfoRef.current = nextInfo;
          return;
        }

        // At the last bar on the line of the section: automatically create next line as per preference!
        const preferredBars = currentSong.barsPerLine || (line.length > 0 ? line.length : 4);
        const newLine = Array(preferredBars).fill(null).map((_, i) => ({
          leftBar: '|',
          rightBar: i === preferredBars - 1 ? '|' : '',
          slots: ['']
        }));

        setSong(prev => ({
          ...prev,
          sections: prev.sections.map(s => {
            if (s.id !== secId) return s;
            return { ...s, lines: [...s.lines, newLine] };
          })
        }));

        const nextInfo = { secId, lineIdx: lineIdx + 1, barIdx: 0, slotIdx: 0 };
        setActiveBarInfo(nextInfo);
        activeBarInfoRef.current = nextInfo;
        showToast(`Created next line (${preferredBars} bars)`);
      }, [isReadOnly, showToast, setSong]);

      // Keypad Configurable Delay Auto-Jump System (1s, 2s, 3s)
      const clearKeypadJumpTimer = useCallback(() => {
        if (keypadJumpTimerRef.current) {
          clearTimeout(keypadJumpTimerRef.current);
          keypadJumpTimerRef.current = null;
        }
        if (keypadCountdownIntervalRef.current) {
          clearInterval(keypadCountdownIntervalRef.current);
          keypadCountdownIntervalRef.current = null;
        }
        setKeypadPendingJump(false);
        setKeypadCountdown(keypadAutoJumpDelay || 1);
        keypadActiveBarTargetRef.current = null;
      }, [keypadAutoJumpDelay]);

      const triggerKeypadJumpNow = useCallback(() => {
        const target = keypadActiveBarTargetRef.current || activeBarInfoRef.current;
        clearKeypadJumpTimer();
        if (target) {
          advanceToNextBar(target);
        }
      }, [advanceToNextBar, clearKeypadJumpTimer]);

      const scheduleKeypadAutoJump = useCallback((targetInfo) => {
        if (!keypadAutoAdvance || isReadOnly) return;
        if (keypadJumpTimerRef.current) {
          clearTimeout(keypadJumpTimerRef.current);
        }
        if (keypadCountdownIntervalRef.current) {
          clearInterval(keypadCountdownIntervalRef.current);
        }

        const target = targetInfo || activeBarInfoRef.current;
        keypadActiveBarTargetRef.current = target;
        setKeypadPendingJump(true);
        const delaySeconds = keypadAutoJumpDelay || 1;
        setKeypadCountdown(delaySeconds);

        const startTime = Date.now();
        const duration = delaySeconds * 1000;

        keypadCountdownIntervalRef.current = setInterval(() => {
          const elapsed = Date.now() - startTime;
          const remaining = Math.max(0, (duration - elapsed) / 1000);
          setKeypadCountdown(Number(remaining.toFixed(1)));
          if (remaining <= 0) {
            if (keypadCountdownIntervalRef.current) {
              clearInterval(keypadCountdownIntervalRef.current);
              keypadCountdownIntervalRef.current = null;
            }
          }
        }, 100);

        keypadJumpTimerRef.current = setTimeout(() => {
          clearKeypadJumpTimer();
          const jumpTarget = keypadActiveBarTargetRef.current || target || activeBarInfoRef.current;
          if (jumpTarget) {
            advanceToNextBar(jumpTarget);
          }
        }, duration);
      }, [keypadAutoAdvance, isReadOnly, advanceToNextBar, clearKeypadJumpTimer, keypadAutoJumpDelay]);

      const navigateSlot = useCallback((dir) => {
        clearKeypadJumpTimer();
        if (dir > 0) {
          const currentSong = songRef.current;
          const prev = activeBarInfoRef.current;
          if (!prev) {
            if (currentSong.sections.length > 0 && currentSong.sections[0].lines.length > 0) {
              setActiveBarInfo({ secId: currentSong.sections[0].id, lineIdx: 0, barIdx: 0, slotIdx: 0 });
            }
            return;
          }
          const { secId, lineIdx, barIdx, slotIdx = 0 } = prev;
          const sIdx = currentSong.sections.findIndex(s => s.id === secId);
          if (sIdx === -1) return;
          const sec = currentSong.sections[sIdx];
          const line = sec.lines[lineIdx]; if (!line) return;
          const bar = line[barIdx]; if (!bar) return;

          if (slotIdx < bar.slots.length - 1) {
            setActiveBarInfo({ secId, lineIdx, barIdx, slotIdx: slotIdx + 1 });
          } else {
            advanceToNextBar(prev);
          }
        } else {
          setActiveBarInfo(prev => {
            const currentSong = songRef.current;
            if (!prev) return null;
            const { secId, lineIdx, barIdx, slotIdx = 0 } = prev;
            const sIdx = currentSong.sections.findIndex(s => s.id === secId);
            if (sIdx === -1) return prev;
            const sec = currentSong.sections[sIdx];
            const line = sec.lines[lineIdx]; if (!line) return prev;
            const bar = line[barIdx]; if (!bar) return prev;

            if (slotIdx > 0) return { secId, lineIdx, barIdx, slotIdx: slotIdx - 1 };
            if (barIdx > 0) {
              const prevBar = line[barIdx - 1];
              return { secId, lineIdx, barIdx: barIdx - 1, slotIdx: prevBar.slots.length - 1 };
            }
            if (lineIdx > 0) {
              const prevLine = sec.lines[lineIdx - 1];
              const lastBar = prevLine[prevLine.length - 1];
              return { secId, lineIdx: lineIdx - 1, barIdx: prevLine.length - 1, slotIdx: lastBar.slots.length - 1 };
            }
            if (sIdx > 0) {
              const prevSec = currentSong.sections[sIdx - 1];
              const lastLine = prevSec.lines[prevSec.lines.length - 1];
              const lastBar = lastLine[lastLine.length - 1];
              return { secId: prevSec.id, lineIdx: prevSec.lines.length - 1, barIdx: lastLine.length - 1, slotIdx: lastBar.slots.length - 1 };
            }
            return prev;
          });
        }
      }, [advanceToNextBar, clearKeypadJumpTimer]);

      const navigateBar = useCallback((dir) => {
        clearKeypadJumpTimer();
        if (dir > 0) {
          advanceToNextBar();
        } else {
          setActiveBarInfo(prev => {
            const currentSong = songRef.current;
            if (!prev) {
              if (currentSong.sections.length > 0 && currentSong.sections[0].lines.length > 0) {
                return { secId: currentSong.sections[0].id, lineIdx: 0, barIdx: 0, slotIdx: 0 };
              }
              return null;
            }
            const { secId, lineIdx, barIdx } = prev;
            const sIdx = currentSong.sections.findIndex(s => s.id === secId);
            if (sIdx === -1) return prev;
            const sec = currentSong.sections[sIdx];
            const line = sec.lines[lineIdx]; if (!line) return prev;

            if (barIdx > 0) return { secId, lineIdx, barIdx: barIdx - 1, slotIdx: 0 };
            if (lineIdx > 0) {
              const prevLine = sec.lines[lineIdx - 1];
              return { secId, lineIdx: lineIdx - 1, barIdx: prevLine.length - 1, slotIdx: 0 };
            }
            if (sIdx > 0) {
              const prevSec = currentSong.sections[sIdx - 1];
              const lastLine = prevSec.lines[prevSec.lines.length - 1];
              return { secId: prevSec.id, lineIdx: prevSec.lines.length - 1, barIdx: lastLine.length - 1, slotIdx: 0 };
            }
            return prev;
          });
        }
      }, [advanceToNextBar]);

      const navigateLine = useCallback((dir) => {
        setActiveBarInfo(prev => {
          const currentSong = songRef.current;
          if (!prev) return null;
          const { secId, lineIdx, barIdx = 0, slotIdx = 0 } = prev;
          const sIdx = currentSong.sections.findIndex(s => s.id === secId);
          if (sIdx === -1) return prev;
          const sec = currentSong.sections[sIdx];

          if (dir > 0) {
            if (lineIdx < sec.lines.length - 1) {
              const targetLine = sec.lines[lineIdx + 1];
              const targetBarIdx = Math.min(barIdx, targetLine.length - 1);
              return { secId, lineIdx: lineIdx + 1, barIdx: targetBarIdx, slotIdx: 0 };
            }
            if (sIdx < currentSong.sections.length - 1) {
              const nextSec = currentSong.sections[sIdx + 1];
              if (nextSec.lines.length > 0) {
                const targetLine = nextSec.lines[0];
                const targetBarIdx = Math.min(barIdx, targetLine.length - 1);
                return { secId: nextSec.id, lineIdx: 0, barIdx: targetBarIdx, slotIdx: 0 };
              }
            }
            return prev;
          } else {
            if (lineIdx > 0) {
              const targetLine = sec.lines[lineIdx - 1];
              const targetBarIdx = Math.min(barIdx, targetLine.length - 1);
              return { secId, lineIdx: lineIdx - 1, barIdx: targetBarIdx, slotIdx: 0 };
            }
            if (sIdx > 0) {
              const prevSec = currentSong.sections[sIdx - 1];
              if (prevSec.lines.length > 0) {
                const targetLine = prevSec.lines[prevSec.lines.length - 1];
                const targetBarIdx = Math.min(barIdx, targetLine.length - 1);
                return { secId: prevSec.id, lineIdx: prevSec.lines.length - 1, barIdx: targetBarIdx, slotIdx: 0 };
              }
            }
            return prev;
          }
        });
      }, []);

      // Focus active chord input whenever activeBarInfo changes
      useEffect(() => {
        if (!activeBarInfo || isGigMode) return;
        const targetId = `input-${activeBarInfo.secId}-${activeBarInfo.lineIdx}-${activeBarInfo.barIdx}-${activeBarInfo.slotIdx || 0}`;
        const inputElem = document.getElementById(targetId);
        if (inputElem && document.activeElement !== inputElem) {
          inputElem.focus();
        }
      }, [activeBarInfo, isGigMode]);

      const undo = useCallback(() => {
        if (isReadOnly) return;
        setSongState(prevState => {
          if (prevState.past.length === 0) return prevState;
          const previous = prevState.past[prevState.past.length - 1];
          const newPast = prevState.past.slice(0, prevState.past.length - 1);
          return { past: newPast, present: previous, future: [prevState.present, ...prevState.future] };
        });
      }, [isReadOnly]);

      const redo = useCallback(() => {
        if (isReadOnly) return;
        setSongState(prevState => {
          if (prevState.future.length === 0) return prevState;
          const next = prevState.future[0];
          const newFuture = prevState.future.slice(1);
          return { past: [...prevState.past, prevState.present], present: next, future: newFuture };
        });
      }, [isReadOnly]);

      // Global keyboard shortcuts: see ccsKeyRef below (one listener, always sees the latest state)
      const ccsKeyRef = useRef(null);
      useEffect(() => { const h = e => { if (ccsKeyRef.current) ccsKeyRef.current(e); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, []);

      const saveJSON = async () => {
        try {
          const blob = new Blob([ccsWrap('song', [songRef.current])], { type: 'application/json' });
          await ccsSaveFile(`${(songRef.current.title || 'CHORD_SHEET').replace(/\s+/g, '_')}.ccs`, blob);
        } catch (e) { setDialog({ type: 'alert', message: 'Failed to save the file. Please try again.' }); }
      };
      const loadJSON = (e) => {
        const fl = Array.from(e.target.files || []); const isDocF = f => /\.pdf$/i.test(f.name) || f.type === 'application/pdf' || ccsIsImgFile(f);
        if (fl.length && fl.every(isDocF)) { e.target.value = ''; setPdfChoice({ files: fl }); return; }
        loadJSONraw(e);
      };
      const runConvert = (files) => loadJSONraw({ target: { files, value: '' } });
      const pdfAsIs = async (files, alsoConvert) => {
        setPdfChoice(null);
        try {
          if (files.some(f => f.size > 150 * 1024 * 1024)) { setDialog({ type: 'alert', message: 'That file is too large (over 150 MB).' }); return; }
          const recs = []; for (const f of files) recs.push(await ccsPdfAddFile(f));
          showToast(recs.length > 1 ? recs.length + ' files added to PDF scores' : 'Added to PDF scores');
          if (alsoConvert) runConvert(files.slice(0, 1));
          else if (recs.length === 1) setPdfView({ recId: recs[0].id, key: 'lib:' + recs[0].id, title: (recs[0].meta && recs[0].meta.title) || recs[0].name });
          else setPdfLibOpen(true);
        } catch (e) { setDialog({ type: 'alert', message: 'Could not keep that file on this device (' + String(e && e.message || e).slice(0, 120) + '). Storage may be full or blocked in this browser.' }); }
      };
      const createPdfSong = async (rec, from, to, title) => {
        if (!user) throw new Error('Sign in first');
        const base = getFreshSong();
        const sg = sanitizeSong({ ...base, id: Date.now(), title: String(title || (rec.meta && rec.meta.title) || rec.name).slice(0, 200), artist: (rec.meta && rec.meta.composer) || '', key: (rec.meta && rec.meta.key) || '', pdfRef: { id: rec.id, name: rec.name, from, to, pages: rec.pages } }, getFreshSong);
        await ccsOps.create(user, sg); showToast('Song entry added to your library. Add it to a setlist from Setlists.');
      };
      const loadJSONraw = (e) => {
        const allFiles = Array.from(e.target.files || []);
        const file = allFiles[0];
        if (!file) return;
        const isPdf = /\.pdf$/i.test(file.name) || file.type === 'application/pdf';
        const isImg = /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name) || /^image\//.test(file.type);
        const isMxl = /\.mxl$/i.test(file.name); const isMidi = /\.(mid|midi)$/i.test(file.name) || file.type === 'audio/midi' || file.type === 'audio/mid';
        const isXml = /\.(musicxml|xml)$/i.test(file.name) || /xml/.test(file.type); const isGp = /\.(gp|gpx|gp[345])$/i.test(file.name);
        if (isPdf || isImg || isMxl || isXml || isMidi || isGp) {
          const imgs = isImg ? allFiles.filter(f => /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name) || /^image\//.test(f.type)) : [];
          e.target.value = '';
          if (allFiles.some(f => f.size > 25 * 1024 * 1024)) { setDialog({ type: 'alert', message: 'That file is too large (over 25 MB).' }); return; }
          setPdfState({ phase: 'busy', label: 'Reading file…', pct: 0.03 });
          const prog = (label, pct) => setPdfState(p => (p && p.phase === 'busy') ? { ...p, label, pct } : p);
          const job = isGp ? (async () => { prog('Reading Guitar Pro file…', 0.3); const r = ccsGpSong(await ccsGpToXml(new Uint8Array(await file.arrayBuffer())), getFreshSong, file.name); r.fileName = file.name; r.pageCount = 0; return r; })()
            : isMidi ? (async () => { prog('Reading MIDI…', 0.3); const r = ccsMidiSong(new Uint8Array(await file.arrayBuffer()), getFreshSong, file.name); r.fileName = file.name; r.pageCount = 0; return r; })()
            : isPdf ? ccsImportPdfFile(file, getFreshSong, prog)
            : isImg ? ccsImportImageFiles(imgs, getFreshSong, prog)
            : (async () => { prog('Reading music file…', 0.3); const xml = isMxl ? await ccsMxlToXml(new Uint8Array(await file.arrayBuffer())) : await file.text(); const r = ccsMusicXmlSong(xml, getFreshSong, file.name); r.fileName = file.name; return r; })();
          job.then(res => setPdfState({ phase: 'done', res }))
            .catch(err => { console.warn('import failed', err); const m = String(err && err.message); setPdfState({ phase: 'error', error:
              m === 'nothing-found' ? 'I could not find chords or bars in it. Nothing was changed.' : m === 'not-pdf' ? 'This file is not a valid PDF.' : (m === 'midi-invalid' || m === 'midi-smpte') ? 'This MIDI file could not be read (it may use a timing format that is not supported).'
              : m === 'gp-old' ? 'This Guitar Pro file is an older or different kind (.gp3, .gp4, .gp5 or .gpx). In Guitar Pro, choose File > Save As and pick the newest .gp format, or export MusicXML, then import that. Nothing was changed.' : m === 'gp-invalid' ? 'This Guitar Pro file could not be read. Nothing was changed.' : m === 'xml-timewise' ? 'This MusicXML is the "timewise" kind, which I cannot read yet. Export it again as normal MusicXML (partwise) from your notation program.'
              : (m === 'xml-not-music' || m === 'xml-invalid') ? 'This XML file is not MusicXML music. Nothing was changed.'
              : m === 'pdfjs-load' ? 'The PDF reader could not start. Details: ' + (err.detail || 'unknown') + '. Nothing was changed.'
              : 'I could not read that file (' + m + '). Nothing was changed.' }); });
          return;
        }
        if (file.size > 8 * 1024 * 1024) { setDialog({ type: 'alert', message: 'That file is too large to be a chord chart (over 8 MB).' }); e.target.value = ''; return; }
        const reader = new FileReader();
        reader.onload = async (event) => {
          try {
            const txt = String(event.target.result || ''); let raw;
            const bun = ccsParseBundle(txt);
            if (bun && bun.songs.length > 1) { const entries = bun.songs.map(x => sanitizeSong(x, getFreshSong)).filter(Boolean).map(song => { const c = ccsCountSong(song); return { song, report: { mode: 'ccs', warnings: [], sections: [], barCount: c.bars, chordCount: c.chords, title: song.title } }; }); setBulk({ entries }); return; }
            if (bun) raw = bun.songs[0]; else if (/^\s*[\{\[]/.test(txt) && /^\s*\{\s*"/.test(txt)) raw = JSON.parse(txt); else raw = parseChordPro(txt, getFreshSong);
            const parsed = sanitizeSong(raw, getFreshSong);
            if (!parsed) throw new Error('not a song');
            try { if (cloudIdRef.current) await cloud.flushNow(); else stashCurrent(); } catch (er) {}
            setCloudId(null); setActiveBarInfo(null); setEditingBarProps(null);
            setSongState({ past: [], present: { ...parsed, id: Date.now() }, future: [] });
            setShowSetlistModal(false);
            showToast('Song imported');
          } catch (error) {
            setDialog({ type: 'alert', message: "That file is not a chord chart I can read. Use a Chord Chart Studio .ccs (or older .json) file, or a ChordPro (.cho) file. Nothing was changed." });
          }
        };
        reader.onerror = () => setDialog({ type: 'alert', message: 'The file could not be read.' });
        reader.readAsText(file);
        e.target.value = ''; 
      };

      const saveBulk = async (songs, makeList) => {
        const clean = songs.map(x => sanitizeSong(x, getFreshSong)).filter(Boolean);
        if (user) {
          const ids = []; for (const sg of clean) ids.push(await ccsOps.create(user, sg));
          if (makeList && ids.length > 1) { const lid = await slOps.create(user, 'Imported ' + new Date().toISOString().slice(0, 10)); for (let i = 0; i < ids.length; i++) await slOps.addSong(lid, user, { id: ids[i], title: clean[i].title, artist: clean[i].artist, key: clean[i].key, tempo: clean[i].tempo }); }
        } else {
          const now = Date.now(); const entries = clean.map((sg, i) => ({ localId: String(ccsRid()), title: sg.title, artist: sg.artist, key: sg.key, song: { ...sg, id: now + i }, savedAt: now + i }));
          const next = entries.concat(ccsReadLocalLib()); if (!ccsWriteLocalLib(next)) throw new Error('Device storage is full'); setLocalLib(next);
        }
        return clean.length;
      };
      const aiRead = async (res) => {
        setPdfState({ phase: 'busy', label: 'Asking Claude to read the chart…', pct: 0.3, ai: true });
        try { const r = await ccsAiBuild(res.refPages, getFreshSong, res.fileName, (l, p) => setPdfState({ phase: 'busy', label: l, pct: p, ai: true })); r.refPages = res.refPages; r.fileName = res.fileName; r.pageCount = res.pageCount; setPdfState({ phase: 'done', res: r }); }
        catch (e) { setPdfState({ phase: 'done', res, aiError: ccsAiErrText(e) }); }
      };
      const applyPdfImport = async (res, keepRef) => {
        try {
          const parsed = sanitizeSong(res.song, getFreshSong); if (!parsed) throw new Error('bad');
          try { if (cloudIdRef.current) await cloud.flushNow(); else stashCurrent(); } catch (er) {}
          setCloudId(null); setActiveBarInfo(null); setEditingBarProps(null);
          setSongState({ past: [], present: { ...parsed, id: Date.now() }, future: [] });
          setShowSetlistModal(false); setPdfState(null);
          setPdfRef(keepRef && res.refPages && res.refPages.length ? { pages: res.refPages, name: res.fileName } : null);
          showToast('PDF imported as a new chart');
        } catch (e) { setPdfState({ phase: 'error', error: 'The imported chart could not be opened. Nothing was changed.' }); }
      };
      const exportJPG = async () => {
        if (!window.html2canvas) return setDialog({ type: 'alert', message: "Export library is still loading, try again in a few seconds." });
        setIsExporting(true);
        setTimeout(async () => {
          try {
            const pageElements = document.querySelectorAll('.a4-page-export');
            const canvases = []; let totalHeight = 0; let maxWidth = 0;
            for (let i = 0; i < pageElements.length; i++) {
                const canvas = await window.html2canvas(pageElements[i], { scale: 2, backgroundColor: '#ffffff' });
                canvases.push(canvas); totalHeight += canvas.height; if (canvas.width > maxWidth) maxWidth = canvas.width;
            }
            const stitched = document.createElement('canvas'); stitched.width = maxWidth; stitched.height = totalHeight;
            const ctx = stitched.getContext('2d'); let yOffset = 0;
            for (let canvas of canvases) { ctx.drawImage(canvas, 0, yOffset); yOffset += canvas.height; }
            const jpgBlob = await new Promise(r => stitched.toBlob(r, 'image/jpeg', 0.95))
              || await (await fetch(stitched.toDataURL('image/jpeg', 0.95))).blob();
            await ccsSaveFile(`${(song.title || 'CHORD_SHEET').replace(/\s+/g, '_')}.jpg`, jpgBlob);
          } catch (e) {
            console.error("Export failed:", e);
            setDialog({ type: 'alert', message: "Failed to export JPG. Please try again." });
          } finally {
            setIsExporting(false);
          }
        }, 400);
      };

      const exportPDF = () => {
        const jsPdfClass = window.jspdf?.jsPDF || window.jsPDF;
        const html2canvasFn = window.html2canvas;
        if (!jsPdfClass || !html2canvasFn) {
          return setDialog({ type: 'alert', message: "Export library is still loading, try again in a few seconds." });
        }
        setIsExporting(true);
        setTimeout(async () => {
          try {
            const pdf = new jsPdfClass({ orientation: 'portrait', unit: 'px', format: [800, PAGE_HEIGHT] });
            const pageElements = document.querySelectorAll('.a4-page-export');
            for (let i = 0; i < pageElements.length; i++) {
              if (i > 0) pdf.addPage([800, PAGE_HEIGHT], 'portrait');
              const canvas = await html2canvasFn(pageElements[i], { scale: 2, backgroundColor: '#ffffff' });
              pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 800, PAGE_HEIGHT);
            }
            const filename = `${(song.title || 'CHORD_SHEET').replace(/\s+/g, '_')}.pdf`;
            await ccsSaveFile(filename, pdf.output('blob'));
          } catch (e) {
            console.error("PDF Export failed:", e);
            setDialog({ type: 'alert', message: "Failed to export PDF. Please try again." });
          } finally {
            setIsExporting(false);
          }
        }, 400);
      };

      const togglePageBreak = (secId, lineIdx) => {
        if (isReadOnly) return;
        setSong(prev => ({
          ...prev,
          sections: prev.sections.map(s => {
            if (s.id !== secId) return s;
            const newLines = s.lines.map((l, i) => {
              if (i !== lineIdx) return l;
              const newLine = [...l];
              newLine[0] = { ...newLine[0], pageBreak: !newLine[0]?.pageBreak };
              return newLine;
            });
            return { ...s, lines: newLines };
          })
        }));
      };

      const handleGlobalTranspose = (steps) => {
        setSong(prevSong => { const nk = ccsTransposeKey(prevSong.key, steps); const fl = prevSong.key ? ccsKeyFlats(nk) : undefined; return ({
          ...prevSong, key: nk,
          sections: prevSong.sections.map(sec => ({
            ...sec, lines: sec.lines.map(line => line.map(bar => ({ ...bar, slots: bar.slots.map(slot => transposeChordString(slot, steps, fl)) })))
          }))
        }); });
      };

      const moveToNextSlot = useCallback(() => {
        navigateSlot(1);
      }, [navigateSlot]);

      const updateChord = useCallback((secId, lineIdx, barIdx, slotIdx, value) => {
        if (isReadOnly) return;
        const cleanValue = value.replace(/[^a-zA-Z0-9#♯♭\/\_\.\+\- ]/g, '').trim();
        setSong(prevSong => ({
          ...prevSong, sections: prevSong.sections.map(s => {
            if (s.id !== secId) return s;
            const newLines = [...s.lines]; newLines[lineIdx] = [...newLines[lineIdx]];
            const newBar = { ...newLines[lineIdx][barIdx] }; newBar.slots = [...newBar.slots];
            newBar.slots[slotIdx] = cleanValue; newLines[lineIdx][barIdx] = newBar;
            return { ...s, lines: newLines };
          })
        }));
      }, [setSong, isReadOnly]);

      // next 5: keep the bar you are typing in visible above the keypad
      useEffect(() => {
        if (!showChordKeyboard || !activeBarInfo) return;
        const t = setTimeout(() => {
          const { secId, lineIdx, barIdx, slotIdx = 0 } = activeBarInfo; const el = document.getElementById(`input-${secId}-${lineIdx}-${barIdx}-${slotIdx}`); const kp = document.querySelector('[data-testid=kp]'); if (!el || !kp) return;
          const r = el.getBoundingClientRect(), limit = window.innerHeight - kp.offsetHeight - 16, top = 70; let sc = el.parentElement; while (sc && !(sc.scrollHeight > sc.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement; if (!sc) return;
          if (r.bottom > limit) sc.scrollBy({ top: r.bottom - limit + 8, behavior: 'smooth' }); else if (r.top < top) sc.scrollBy({ top: r.top - top - 8, behavior: 'smooth' });
        }, 60);
        return () => clearTimeout(t);
      }, [activeBarInfo, showChordKeyboard]);
      useEffect(() => { const on = darkUi && !isGigMode && !isExporting; document.documentElement.classList.toggle('ccs-dark', on); return () => document.documentElement.classList.remove('ccs-dark'); }, [darkUi, isGigMode, isExporting]);
      // next: keypad chord history. Starts with the song's chords; a chord joins at the right end when you leave its slot.
      const kpSongKey = cloudId || (song.id != null ? String(song.id) : 'draft');
      useEffect(() => { setKpHist(ccsSongChords(songRef.current)); }, [kpSongKey]);
      const kpPrevSlot = useRef(null);
      useEffect(() => {
        const prev = kpPrevSlot.current; kpPrevSlot.current = activeBarInfo;
        if (!prev) return; const sc = songRef.current.sections.find(x => x.id === prev.secId); const b = sc && sc.lines[prev.lineIdx] && sc.lines[prev.lineIdx][prev.barIdx];
        const c = b ? String(b.slots[prev.slotIdx || 0] || '').replace(/(_H|_S|_T|_P|\.)+$/, '').trim() : '';
        if (c && /^[A-G]/.test(c)) setKpHist(h => h.includes(c) ? h : [...h, c].slice(-40));
      }, [activeBarInfo]);
      // next: Space / "Split bar" adds another chord to the bar and moves into it
      const addSlotAfter = useCallback((info = activeBarInfoRef.current) => {
        if (isReadOnly || !info) return;
        const { secId, lineIdx, barIdx, slotIdx = 0 } = info;
        const sec = songRef.current.sections.find(x => x.id === secId); const bar = sec && sec.lines[lineIdx] && sec.lines[lineIdx][barIdx]; if (!bar) return;
        if (bar.slots.length >= 8) { advanceToNextBar(info); return; }
        setSong(prev => ({ ...prev, sections: prev.sections.map(x => { if (x.id !== secId) return x; const L = [...x.lines]; L[lineIdx] = [...L[lineIdx]]; const b = { ...L[lineIdx][barIdx] }; b.slots = [...b.slots]; b.slots.splice(slotIdx + 1, 0, ''); L[lineIdx][barIdx] = b; return { ...x, lines: L }; }) }));
        const ni = { secId, lineIdx, barIdx, slotIdx: slotIdx + 1 }; setActiveBarInfo(ni); activeBarInfoRef.current = ni;
      }, [isReadOnly, setSong, advanceToNextBar]);

      const getRelativeCoords = useCallback((e) => {
          const canvas = drawingCanvasRef.current;
          if (!canvas) return null;
          const rect = canvas.getBoundingClientRect();
          const scaleX = canvas.width / rect.width;
          const scaleY = canvas.height / rect.height;
          return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
      }, []);

      const startDrawing = useCallback((e) => {
          if (e.pointerType !== 'pen' && e.pointerType !== 'mouse' && e.pointerType !== 'touch') return;
          const coords = getRelativeCoords(e);
          if (!coords) return;
          currentStrokeRef.current = [coords];
          const ctx = drawingCanvasRef.current.getContext('2d');
          ctx.beginPath(); ctx.moveTo(coords.x, coords.y);
          if (e.target.setPointerCapture) e.target.setPointerCapture(e.pointerId);
      }, [getRelativeCoords]);

      const draw = useCallback((e) => {
          if (currentStrokeRef.current.length === 0) return;
          if (e.pointerType !== 'pen' && e.pointerType !== 'mouse' && e.pointerType !== 'touch') return;
          const coords = getRelativeCoords(e);
          if (!coords) return;
          currentStrokeRef.current.push(coords);
          const ctx = drawingCanvasRef.current.getContext('2d');
          const prev = currentStrokeRef.current[currentStrokeRef.current.length - 2];
          ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(coords.x, coords.y);
          ctx.strokeStyle = penColor; ctx.lineWidth = penSize; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
      }, [getRelativeCoords, penSize, penColor]);

      const stopDrawing = useCallback((e) => {
          if (currentStrokeRef.current.length > 0) {
              const newStroke = { points: currentStrokeRef.current, size: penSize, color: penColor };
              setSong(prev => ({ ...prev, strokes: [...(prev.strokes || []), newStroke] }));
              currentStrokeRef.current = [];
              const canvas = drawingCanvasRef.current;
              if (canvas) {
                const ctx = canvas.getContext('2d');
                if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
              }
          }
          if (e.target.hasPointerCapture && e.target.hasPointerCapture(e.pointerId)) {
            e.target.releasePointerCapture(e.pointerId);
          }
      }, [penSize, penColor, setSong]);

      const applySubdivision = useCallback((slotCount, targetBarInfo = activeBarInfoRef.current) => {
        if (!targetBarInfo || isReadOnly) return;
        const { secId, lineIdx, barIdx } = targetBarInfo;
        setSong(prevSong => ({ ...prevSong, sections: prevSong.sections.map(s => {
            if (s.id !== secId) return s;
            const newLines = [...s.lines]; newLines[lineIdx] = [...newLines[lineIdx]];
            const currentBar = newLines[lineIdx][barIdx];
            const newSlots = Array(slotCount).fill('');
            for (let i = 0; i < Math.min(currentBar.slots.length, slotCount); i++) newSlots[i] = currentBar.slots[i];
            newLines[lineIdx][barIdx] = { ...currentBar, slots: newSlots };
            return { ...s, lines: newLines };
          })
        }));
      }, [setSong, isReadOnly]);

      // Web MIDI Setup (Item 1)
      const midiNoteValueRef = useRef(midiNoteValue);
      useEffect(() => { midiNoteValueRef.current = midiNoteValue; }, [midiNoteValue]);

      useEffect(() => {
        if (!midiEnabled || isReadOnly) { setMidiStatus('MIDI Off'); return; }
        let midiAccess = null;
        let lastWrittenChord = null;

        const advanceMidi = () => {
          const info = activeBarInfoRef.current;
          if (!info) return;
          const noteVal = midiNoteValueRef.current || 1;
          const currentSong = songRef.current;
          const sec = currentSong.sections.find(s => s.id === info.secId);
          if (!sec) return;
          const line = sec.lines[info.lineIdx];
          if (!line) return;
          const bar = line[info.barIdx];
          if (!bar) return;

          // If noteVal is beat-based (2, 4, 8) and bar has fewer slots, subdivide the bar
          if (noteVal > bar.slots.length) {
            applySubdivision(noteVal, info);
          }

          const currentSlotsCount = Math.max(bar.slots.length, noteVal);
          const currentSlot = info.slotIdx || 0;

          if (noteVal > 1 && currentSlot < currentSlotsCount - 1) {
            // Jump to next beat within the bar
            setActiveBarInfo({ ...info, slotIdx: currentSlot + 1 });
          } else {
            // Jump to next bar (and auto-creates next line if at end of line)
            advanceToNextBar(info);
          }
        };

        const onMIDIMessage = (event) => {
            const [statusByte, note, velocity] = event.data;
            const status = statusByte & 0xf0;
            if (note < 21) return; 
            if (status === 144 && velocity > 0) { 
              activeMidiNotesRef.current.add(note); 
              evaluateChord(); 
            } 
            else if (status === 128 || (status === 144 && velocity === 0)) {
                activeMidiNotesRef.current.delete(note);
                if (activeMidiNotesRef.current.size === 0) {
                  if (lastWrittenChord) {
                    lastWrittenChord = null;
                    advanceMidi();
                  }
                } else {
                  evaluateChord();
                }
            }
        };

        const evaluateChord = () => {
            if (chordDebounceRef.current) clearTimeout(chordDebounceRef.current);
            chordDebounceRef.current = setTimeout(() => {
                const detected = detectChord(Array.from(activeMidiNotesRef.current));
                if (detected) {
                  if (!activeBarInfoRef.current && songRef.current.sections.length > 0) {
                    const firstSec = songRef.current.sections[0];
                    if (firstSec.lines.length > 0 && firstSec.lines[0].length > 0) {
                      setActiveBarInfo({ secId: firstSec.id, lineIdx: 0, barIdx: 0, slotIdx: 0 });
                    }
                  }
                  const info = activeBarInfoRef.current;
                  if (info) {
                    const { secId, lineIdx, barIdx, slotIdx = 0 } = info;
                    updateChord(secId, lineIdx, barIdx, slotIdx, detected);
                    lastWrittenChord = detected;
                    showToast(`MIDI Chord: ${detected}`);
                  }
                }
            }, 60); 
        };

        if (navigator.requestMIDIAccess) {
            setMidiStatus('Connecting...');
            navigator.requestMIDIAccess().then(access => {
                midiAccess = access; 
                setMidiStatus('Listening');
                showToast("MIDI Connected & Listening");
                for (let input of midiAccess.inputs.values()) input.onmidimessage = onMIDIMessage;
                midiAccess.onstatechange = () => { for (let input of midiAccess.inputs.values()) input.onmidimessage = onMIDIMessage; };
            }).catch(() => { setMidiStatus('MIDI Failed'); setMidiEnabled(false); showToast("Failed to connect MIDI device"); });
        } else { 
            setMidiStatus('Unsupported'); 
            setMidiEnabled(false); 
            showToast("Web MIDI is not supported in this browser");
        }
        return () => { if (midiAccess) for (let input of midiAccess.inputs.values()) input.onmidimessage = null; };
      }, [midiEnabled, advanceToNextBar, applySubdivision, updateChord, isReadOnly, showToast]);

      // Voice Dictation Setup
      useEffect(() => {
          if (!voiceEnabled || isReadOnly) {
              setVoiceStatus('Voice Off');
              if (window.recognitionInstance) { try { window.recognitionInstance.stop(); } catch(e){} }
              return;
          }

          const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
          if (!SpeechRecognition) {
              setVoiceStatus('No Mic Support'); setVoiceEnabled(false);
              setDialog({ type: 'alert', message: 'Your browser does not support Voice Recognition. Please try Google Chrome or Microsoft Edge.' }); return;
          }

          if (!activeBarInfoRef.current && songRef.current.sections.length > 0) {
              const firstSec = songRef.current.sections[0];
              if (firstSec.lines.length > 0 && firstSec.lines[0].length > 0) setActiveBarInfo({ secId: firstSec.id, lineIdx: 0, barIdx: 0, slotIdx: 0 });
          }

          const recognition = new SpeechRecognition();
          recognition.continuous = true; recognition.interimResults = false; recognition.lang = 'en-US';

          recognition.onstart = () => setVoiceStatus('Listening...');
          recognition.onresult = (event) => {
              const lastResultIndex = event.results.length - 1;
              const transcript = event.results[lastResultIndex][0].transcript;
              const parsedChord = parseSpokenChord(transcript);
              
              if (parsedChord === 'NEXT') {
                  moveToNextSlot(); setVoiceStatus('Skipped beat');
                  setTimeout(() => { if (voiceEnabledRef.current) setVoiceStatus('Listening...'); }, 1500);
              } else if (parsedChord && activeBarInfoRef.current) {
                  const { secId, lineIdx, barIdx, slotIdx } = activeBarInfoRef.current;
                  updateChord(secId, lineIdx, barIdx, slotIdx !== undefined ? slotIdx : 0, parsedChord);
                  moveToNextSlot(); setVoiceStatus(`Added: ${parsedChord}`);
                  setTimeout(() => { if (voiceEnabledRef.current) setVoiceStatus('Listening...'); }, 1500);
              } else {
                  setVoiceStatus(`? "${transcript.trim()}"`);
                  setTimeout(() => { if (voiceEnabledRef.current) setVoiceStatus('Listening...'); }, 2000);
              }
          };

          recognition.onerror = (event) => {
              if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
                  setVoiceEnabled(false); setVoiceStatus('Mic Denied');
                  setDialog({ type: 'alert', message: 'Microphone access was denied. Please allow microphone permissions.' });
              } else if (event.error !== 'no-speech') setVoiceStatus('Error. Restarting...');
          };

          recognition.onend = () => { if (voiceEnabledRef.current) { try { recognition.start(); } catch(e){} } };

          try { recognition.start(); window.recognitionInstance = recognition; } catch (e) { console.error("Failed to start recognition", e); }
          return () => { try { recognition.stop(); } catch(e){} window.recognitionInstance = null; };
      }, [voiceEnabled, moveToNextSlot, updateChord, isReadOnly]);

      // Responsive Multiscreen Resolution Scale Calculation (Item 4: Small Screen Optimization)
      useEffect(() => {
        const updateScale = () => {
          if (containerRef.current && !isExporting) {
            if (zoomMode === 'manual' || zoomMode === '100%') { 
              if (zoomMode === '100%' && scale !== 1) setScale(1); 
              return; 
            }
            const containerRect = containerRef.current.getBoundingClientRect();
            
            // Multiscreen gig mode adaptation: zero out margins so the music sheet fills the display
            if (isGigMode) {
              const padX = window.innerWidth < 640 ? 4 : (window.innerWidth < 1024 ? 12 : 24);
              const padY = window.innerWidth < 640 ? 4 : 12;
              const availW = Math.max(containerRect.width - padX, 260);
              const availH = Math.max(containerRect.height - padY, 260);

              if (gigFitMode === 'fit') {
                setScale(Math.min(availW / 800, availH / PAGE_HEIGHT));
              } else {
                setScale(availW / 800);
              }
              return;
            }

            const isSmallScreen = window.innerWidth < 768;
            const paddingX = isSmallScreen ? 28 : (zoomMode === 'fit' ? 32 : 64); 
            const paddingY = isSmallScreen ? 28 : 48; 
            const availableWidth = Math.max(containerRect.width - paddingX, 280);
            const availableHeight = Math.max(containerRect.height - paddingY, 280);

            if (isSmallScreen) {
              // On small screens, optimize screen space: make page as big as possible to fill screen width
              setScale(Math.min(availableWidth / 800, 1.25));
            } else if (zoomMode === 'fit') {
              setScale(Math.min(availableWidth / 800, availableHeight / PAGE_HEIGHT));
            } else if (zoomMode === 'width') {
              setScale(Math.min(availableWidth / 800, 1.5));
            }
          }
        };
        window.addEventListener('resize', updateScale); updateScale();
        const delayScale = setTimeout(updateScale, 60); 
        return () => { window.removeEventListener('resize', updateScale); clearTimeout(delayScale); };
      }, [isExporting, showTools, zoomMode, song.linesPerPage, stylusMode, freehandMode, isGigMode, gigFitMode, focusMode]); 

      // Gig Mode Page Navigation Keys
      useEffect(() => {
        const handleGigKeys = (e) => {
            if (!isGigMode) return;
            resetGigControlsTimer();
            const nv = slNavRef.current || {}; const cEl = containerRef.current;
            if (e.altKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); const it = e.key === 'ArrowRight' ? nv.next : nv.prev; if (it && nv.go) nv.go(it.songId); return; }
            if (ccsKeyIs('next', e.key) && cEl && nv.next && !e.repeat && Date.now() - (window.__ccsNavT || 0) > 700 && cEl.scrollTop + cEl.clientHeight >= cEl.scrollHeight - 6) { e.preventDefault(); window.__ccsNavT = Date.now(); nv.go(nv.next.songId); return; }
            if (ccsKeyIs('prev', e.key) && cEl && nv.prev && !e.repeat && Date.now() - (window.__ccsNavT || 0) > 700 && cEl.scrollTop <= 2) { e.preventDefault(); window.__ccsNavT = Date.now(); nv.go(nv.prev.songId); return; }
            if (ccsKeyIs('next', e.key)) {
                e.preventDefault(); containerRef.current.scrollBy({ top: window.innerHeight * ccsPageFrac(), behavior: 'smooth' });
            } else if (ccsKeyIs('prev', e.key)) {
                e.preventDefault(); containerRef.current.scrollBy({ top: -window.innerHeight * ccsPageFrac(), behavior: 'smooth' });
            }
        };
        window.addEventListener('keydown', handleGigKeys);
        return () => window.removeEventListener('keydown', handleGigKeys);
      }, [isGigMode, resetGigControlsTimer]);

      const duplicateSection = (secId) => {
          setSong(prev => {
              const idx = prev.sections.findIndex(s => s.id === secId);
              const clone = JSON.parse(JSON.stringify(prev.sections[idx]));
              clone.id = Date.now(); clone.name = clone.name + ' (Copy)';
              const newSecs = [...prev.sections]; newSecs.splice(idx + 1, 0, clone);
              return { ...prev, sections: newSecs };
          });
      };
      
      const moveSection = (secId, dir) => {
          setSong(prev => {
              const idx = prev.sections.findIndex(s => s.id === secId);
              if ((dir === -1 && idx === 0) || (dir === 1 && idx === prev.sections.length - 1)) return prev;
              const newSecs = [...prev.sections];
              const temp = newSecs[idx];
              newSecs[idx] = newSecs[idx + dir];
              newSecs[idx + dir] = temp;
              return { ...prev, sections: newSecs };
          });
      };

      const handleAddSection = (e) => {
          if (e && e.stopPropagation) e.stopPropagation();
          setSong(p => {
              const lastSec = p.sections[p.sections.length - 1];
              let barCount = 4;
              if (lastSec && lastSec.lines.length > 0) {
                  barCount = lastSec.lines[lastSec.lines.length - 1].length || 4;
              }
              const newLine = Array(barCount).fill(null).map((_, i) => ({ leftBar: '|', rightBar: i === barCount - 1 ? '|' : '', slots: [''] }));
              return { ...p, sections: [ ...p.sections, { id: Date.now(), name: 'New Section', lines: [newLine] } ] };
          });
      };

      const handleTextImport = () => {
          if (!importText.trim()) return;
          if (/irealb(?:ook)?:\/\//i.test(importText)) { const rs = ccsIrealResults(importText, getFreshSong); if (!rs.length) { showToast('No iReal Pro songs found in that text'); return; } setShowImportModal(false); setImportText(''); setBulk({ entries: rs }); return; }
          // header lines (Title: / Artist: / Key: / Tempo:) are song details, not chords
          const meta = {};
          const bodyText = importText.split('\n').filter(l => { const m = l.trim().match(/^(title|song|artist|by|key|tempo|bpm)\s*[:=]\s*(.+)$/i); if (m) { meta[m[1].toLowerCase()] = m[2].trim(); return false; } return true; }).join('\n');
          const blocks = bodyText.split(/\n\s*\n+/);
          const newSections = [];
          
          blocks.forEach((block, bIdx) => {
              const linesRaw = block.split('\n').map(l => l.trim()).filter(l => l.length > 0);
              if (linesRaw.length === 0) return;
              
              let secName = `SECTION ${bIdx + 1}`;
              let chordLines = linesRaw;

              const firstLine = linesRaw[0];
              const isBracketed = /^\[(.*)\]$/.test(firstLine);
              const headerMatch = /^(?:\[?(intro|verse|chorus|bridge|outro|pre-chorus|hook|solo|interlude|instrumental|tag|vamp)[\s\d:]*\]?)/i.test(firstLine);
              
              if (isBracketed || headerMatch || (firstLine.split(/\s+/).length <= 3 && !firstLine.match(/(?:^|\s)[A-G][#b♯♭]?(?:m|maj|min|aug|dim|sus|add|m7|7|maj7|9|11|13)?(?:\/[A-G][#b♯♭]?)?(?=\s|$)/))) {
                  secName = firstLine.replace(/^\[|\]$/g, '').replace(/:$/, '').trim();
                  chordLines = linesRaw.slice(1);
              }
              
              const parsedLines = [];
              chordLines.forEach(line => {
                  if (line.indexOf('|') >= 0) { // | G D | Em | C |  -> one bar per cell
                      const cells = line.split('|').map(c => c.replace(/[:%]/g, ' ').trim().split(/\s+/).filter(t => /^[A-G][#b♯♭]?\S*$/.test(t)).slice(0, 4)).filter(c => c.length);
                      if (cells.length) {
                          for (let i = 0; i < cells.length; i += 4) {
                              const bars = cells.slice(i, i + 4).map(c => ({ leftBar: '|', rightBar: '', slots: c }));
                              bars[bars.length - 1].rightBar = '|'; parsedLines.push(bars);
                          }
                          return;
                      }
                  }
                  const chords = line.match(/(?:^|\s)([A-G][#b♯♭]?(?:m|maj|min|aug|dim|sus|add|m7|7|maj7|9|11|13)?(?:\/[A-G][#b♯♭]?)?)(?=\s|$)/g);
                  if (chords && chords.length > 0) {
                      const cleanChords = chords.map(c => c.trim());
                      const bars = [];
                      for (let i = 0; i < Math.max(cleanChords.length, 4); i += 4) {
                          const chunk = cleanChords.slice(i, i + 4);
                          while (chunk.length < 4) chunk.push('');
                          bars.push({ leftBar: '|', rightBar: '', slots: chunk.filter(c => c !== '').length > 0 ? chunk : [''] });
                      }
                      if (bars.length > 0) bars[bars.length - 1].rightBar = '|';
                      parsedLines.push(bars);
                  }
              });
              
              if (parsedLines.length === 0) {
                  parsedLines.push([{ leftBar: '|', rightBar: '|', slots: [''] }]);
              }
              
              newSections.push({
                  id: Date.now() + bIdx,
                  name: secName,
                  lines: parsedLines
              });
          });
          
          if (newSections.length > 0 || Object.keys(meta).length) {
              setSong(prev => {
                  const next = { ...prev };
                  const t = meta.title || meta.song, ar = meta.artist || meta.by;
                  if (t) next.title = t; if (ar) next.artist = ar;
                  const k = (meta.key || '').match(/^[A-G][#b♯♭]?m?/); if (k) next.key = k[0];
                  const bpm = parseInt(meta.tempo || meta.bpm, 10); if (bpm >= 30 && bpm <= 300) next.tempo = String(bpm);
                  if (newSections.length) {
                      const blank = (prev.sections || []).every(sec => (sec.lines || []).every(ln => ln.every(b => (b.slots || []).every(x => !x))));
                      next.sections = blank ? newSections : [...prev.sections, ...newSections];
                  }
                  return next;
              });
          }
          setShowImportModal(false);
          setImportText("");
      };

      const applyLineTemplate = useCallback((barCount) => {
        if (!activeBarInfo || isReadOnly) return;
        const { secId, lineIdx } = activeBarInfo;
        setSong(prev => ({ ...prev, sections: prev.sections.map(s => {
            if (s.id !== secId) return s;
            const newLines = [...s.lines]; let currentLine = [...newLines[lineIdx]];
            if (currentLine.length < barCount) { while (currentLine.length < barCount) currentLine.push({ leftBar: '|', rightBar: '', slots: [''] }); } 
            else if (currentLine.length > barCount) { currentLine = currentLine.slice(0, barCount); }
            currentLine.forEach((b, i) => { b.rightBar = (i === currentLine.length - 1) ? '|' : ''; });
            if (newLines[lineIdx][0]?.pageBreak) currentLine[0].pageBreak = true;
            newLines[lineIdx] = currentLine; return { ...s, lines: newLines };
          })
        }));
      }, [setSong, activeBarInfo, isReadOnly]);

      const applyTimeSignature = useCallback((ts) => {
        if (!activeBarInfo || isReadOnly) return;
        const { secId, lineIdx, barIdx } = activeBarInfo;
        setSong(prevSong => ({ ...prevSong, sections: prevSong.sections.map(s => {
            if (s.id !== secId) return s;
            const newLines = [...s.lines]; newLines[lineIdx] = [...newLines[lineIdx]];
            const newBar = { ...newLines[lineIdx][barIdx] };
            newBar.timeSignature = ts; newLines[lineIdx][barIdx] = newBar;
            return { ...s, lines: newLines };
          })
        }));
      }, [setSong, activeBarInfo, isReadOnly]);

      const toggleModifier = useCallback((mod) => {
        if (!activeBarInfo || isReadOnly) return;
        const { secId, lineIdx, barIdx } = activeBarInfo;
        const slotIdx = activeBarInfo.slotIdx !== undefined ? activeBarInfo.slotIdx : 0;
        setSong(prevSong => ({ ...prevSong, sections: prevSong.sections.map(s => {
            if (s.id !== secId) return s;
            const newLines = [...s.lines]; newLines[lineIdx] = [...newLines[lineIdx]];
            const newBar = { ...newLines[lineIdx][barIdx] }; newBar.slots = [...newBar.slots];
            let currentVal = newBar.slots[slotIdx] || '';
            if (mod === '_H') { if (currentVal.includes('_H')) currentVal = currentVal.replace('_H', ''); else currentVal = currentVal.replace('_S', '') + '_H'; } 
            else if (mod === '_S') { if (currentVal.includes('_S')) currentVal = currentVal.replace('_S', ''); else currentVal = currentVal.replace('_H', '') + '_S'; } 
            else if (mod === '_T') { if (currentVal.includes('_T')) currentVal = currentVal.replace('_T', ''); else currentVal = currentVal + '_T'; } 
            else { if (currentVal.includes(mod)) currentVal = currentVal.replace(mod, ''); else currentVal = currentVal + mod; }
            newBar.slots[slotIdx] = currentVal; newLines[lineIdx][barIdx] = newBar;
            return { ...s, lines: newLines };
          })
        }));
      }, [setSong, activeBarInfo, isReadOnly]);

      const formatAndRenderChord = (rawText, slotCount, linesPerPage = 8) => {
          if (!rawText) return null;
          let finalChord = rawText;
          
          if (displayMode === 'solfege') finalChord = chordToStyle(capo > 0 ? transposeChordString(finalChord, -capo) : finalChord, song.key, 'solfege');
          else if (displayMode !== 'standard') finalChord = chordToStyle(finalChord, song.key, displayMode);
          else if (CCS_INSTR[instr].st - capo !== 0) finalChord = ccsShiftChord(finalChord, CCS_INSTR[instr].st - capo, song.key);

          if (simplifyMode && displayMode === 'standard') {
              const mods = ['_H', '_S', '_T', '_P', '.'];
              let foundMods = '';
              mods.forEach(mod => { if (finalChord.includes(mod)) { foundMods += mod; finalChord = finalChord.replace(mod, ''); } });
              
              finalChord = finalChord.split('/').map(p => {
                  const match = p.match(/^([A-G][#b♯♭]?)(m|min|dim|aug|sus)?/i);
                  if (match) return match[1] + (match[2] ? match[2].toLowerCase().replace('min', 'm') : '');
                  return p;
              }).join('/') + foundMods;
          }

          if (displayMode === 'standard' && chordStyle !== 'std') finalChord = ccsChordStyle(finalChord, chordStyle);
          let cleanText = finalChord;
          const isHold = cleanText.includes('_H'); const isStop = cleanText.includes('_S');
          const isDotted = cleanText.includes('.'); const isTie = cleanText.includes('_T'); const isPush = cleanText.includes('_P');
          cleanText = cleanText.replace('_H', '').replace('_S', '').replace('.', '').replace('_T', '').replace('_P', '');

          // next: sizes come from Settings > Chord text (px for 1-2 chords per bar at 8 lines a page); busier bars and denser pages scale down
          const dens = (slotCount >= 4 ? { 8: 20, 12: 18, 16: 16 } : { 8: 30, 12: 24, 16: 20 })[linesPerPage] || (slotCount >= 4 ? 20 : 30);
          const kf = dens / 30, px = v => Math.round(v * kf * 10) / 10;
          const rootSize = '', slashSize = ''; const rootPx = px(ctext.root);

          const formatPart = (part, isBass = false) => {
            const isNumber = displayMode === 'nns';
            const isWord = displayMode === 'roman' || displayMode === 'solfege' || displayMode === 'sargam';
            let displayPart = part;
            if (isWord) {
              displayPart = displayPart.replace(/#/g, '♯');
            } else if (isNumber) {
              displayPart = displayPart.replace(/#/g, '♯').replace(/b(?=[1-7])/g, '♭');
            } else {
              if (/^[a-g]/i.test(displayPart)) displayPart = displayPart.charAt(0).toUpperCase() + displayPart.slice(1);
              displayPart = displayPart.replace(/^([A-G])b/, '$1♭')
                                       .replace(/^([A-G])#/, '$1♯')
                                       .replace(/b(?=\d)/g, '♭')
                                       .replace(/#(?=\d)/g, '♯')
                                       .replace(/#/g, '♯');
            }
            const regex = isWord ? CCS_WORD_RE[displayMode] : isNumber ? /^([b♯#]?[1-7])(.*)$/ : /^([a-gA-G][♯♭]?)(.*)$/i;
            const match = displayPart.match(regex);
            
            const bk = isBass ? ctext.bass / Math.max(1, ctext.root) : 1;
            const rPx = px(isBass ? ctext.bass : ctext.root), aPx = px(ctext.acc * bk), tPx = px(ctext.tension * bk * (isBass ? 0.8 : 1)), nPx = px(ctext.number * bk * (isBass ? 0.8 : 1));
            const rSize = '';

            if (!match) return <span className="font-bold" style={{ fontSize: rPx }}>{displayPart}</span>;
            if (sheetLook === 'book') {
              // next: Real Book look. Big root, small raised flat/sharp, small low chord type (m7, sus4, △7…)
              const r0 = match[1], acc = (!isNumber && !isWord && /[♯♭]$/.test(r0)) ? r0.slice(-1) : '', base = acc ? r0.slice(0, -1) : r0;
              const rest2 = match[2].replace(/-(?=\d|$)/g, '\u2212');
              const segs = rest2.split(/([\u25B3Δ°])/).filter(Boolean);
              return <span className="cb-chord" style={{ fontSize: rPx * 0.85 }}><span className="cb-root">{(isNumber || isWord) ? base : base.toUpperCase()}</span>{acc && <span className="cb-acc">{acc}</span>}{rest2 && <span className="cb-q">{segs.map((g, i) => g === '\u25B3' || g === 'Δ' ? <svg key={i} className="cb-tri" viewBox="0 0 22 20" aria-label="major"><path d="M11 2.5 L20 18 L2 18.4 Z" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" /></svg> : g === '°' ? <svg key={i} className="cb-dim" viewBox="0 0 20 20" aria-label="diminished"><ellipse cx="10" cy="10" rx="7" ry="7.5" fill="none" stroke="currentColor" strokeWidth="3" /></svg> : <span key={i}>{g}</span>)}</span>}</span>;
            }
            const root = (isNumber || isWord) ? match[1] : match[1].charAt(0).toUpperCase() + match[1].slice(1).toLowerCase();
            const rest = match[2];
            const tokens = rest.match(/([a-zA-Z]+|\d+|[♯♭+\-\u2212]\d+|[♯♭+\-\u2212]|[Δ°ø\u25B3])/g) || [];

            const rl = (isNumber || isWord) ? root : root.replace(/[♯♭]$/, ''), ra = (isNumber || isWord) ? '' : (root.match(/[♯♭]$/) || [''])[0];
            const at = top => top && top !== '0' ? { position: 'relative', top } : null;
            return (
              <span className="inline-flex items-baseline" data-cpart={isBass ? 'bass' : 'chord'}>
                <span className="font-black" style={{ fontSize: rPx }} data-cp="root">{rl}</span>
                {ra && <span className="font-black" style={{ fontSize: aPx, ...(at(CCS_POS_TOP[ctext.accPos]) || {}) }} data-cp="acc">{ra}</span>}
                <span className="flex items-baseline ml-[1px]">
                  {tokens.map((token, i) => {
                    if (/^\d+$/.test(token) || /^[♯♭+-]\d+$/.test(token)) return <span key={i} className="font-bold mx-[1px]" style={{ fontSize: nPx, ...(at(CCS_POS_TOP[ctext.numPos]) || {}) }} data-cp="num">{token}</span>;
                    else return <span key={i} className="font-semibold mx-[1px]" style={{ fontSize: tPx, ...(at(CCS_POS_TOP[ctext.tenPos]) || {}) }} data-cp="ten">{token.toLowerCase()}</span>;
                  })}
                </span>
              </span>
            );
          };

          const slashParts = cleanText.split('/');
          let tieWidthClass = 'w-[40px]'; if (slotCount === 1) tieWidthClass = 'w-[150px]'; else if (slotCount === 2) tieWidthClass = 'w-[75px]';

          return (
            <div className="relative inline-flex flex-col items-start justify-center h-full w-full">
              {isPush && <span title="Push: comes in just before the beat" className="absolute -top-3 -left-2 text-[15px] font-black leading-none z-0" style={{ fontFamily: 'serif' }}>^</span>}
              {(isHold || isStop) && <div className="absolute -top-2 left-0 w-full flex justify-start items-center gap-1 z-0">{isHold && <span className="text-[12px] font-black text-gray-400 leading-none shadow-none">H</span>}{isStop && <span className="text-[12px] font-black text-gray-400 leading-none shadow-none">S</span>}</div>}
              {isTie && <div className={`absolute -bottom-3 right-[50%] ${tieWidthClass} h-3 z-0 pointer-events-none`}><svg viewBox="0 0 100 50" preserveAspectRatio="none" className="w-full h-full stroke-black stroke-[3px] fill-transparent overflow-visible"><path d="M 0 10 Q 50 50 100 10" strokeLinecap="round" /></svg></div>}
              <div className="inline-flex items-baseline relative z-10 w-full justify-start">
                {formatPart(slashParts[0])}
                {slashParts[1] && sheetLook === 'book' && <span className="cb-slash" style={{ fontSize: rootPx * 0.85 }}><span className="cb-sl">/</span><span className="cb-bass">{formatPart(slashParts[1], true)}</span></span>}
                {slashParts[1] && sheetLook !== 'book' && <span className="inline-flex items-baseline ml-0.5"><span className="font-light mx-0.5 opacity-60" style={{ fontSize: rootPx }}>/</span><span className="inline-flex items-baseline relative top-1.5">{formatPart(slashParts[1], true)}</span></span>}
                {isDotted && <span className="font-black ml-[1px] leading-none" style={{ fontSize: rootPx }}>.</span>}
              </div>
            </div>
          );
      };

      const handleInputKeyDown = (e, secId, lineIdx, barIdx, slotIdx) => {
        if (isReadOnly || isGigMode) return;
        if (e.metaKey || e.ctrlKey || e.altKey) return; // shortcuts with ⌘/Ctrl/⌥ are handled by the global keyboard shortcuts
        const inputs = Array.from(document.querySelectorAll('.chord-input'));
        const currentIndex = inputs.indexOf(e.target);

        if (e.key === ' ') {
          // next: Space = another chord in this bar (up to 4), like ChordCharter; Tab = next bar
          e.preventDefault();
          const sc = songRef.current.sections.find(x => x.id === secId); const b = sc && sc.lines[lineIdx] && sc.lines[lineIdx][barIdx];
          if (b && e.target.value.trim() && slotIdx === b.slots.length - 1 && b.slots.length < 4) addSlotAfter({ secId, lineIdx, barIdx, slotIdx });
          else navigateSlot(1);
        }
        else if (e.key === 'Tab') {
          e.preventDefault();
          navigateBar(e.shiftKey ? -1 : 1);
        }
        else if (e.key === 'Enter') {
          e.preventDefault();
          navigateSlot(1);
        }
        else if (e.key === 'Backspace' && e.target.value === '') { 
          e.preventDefault(); 
          navigateSlot(-1);
        }
        else if (e.key === 'ArrowRight' && e.target.selectionStart === e.target.value.length) { 
          e.preventDefault(); 
          navigateSlot(1); 
        } 
        else if (e.key === 'ArrowLeft' && e.target.selectionEnd === 0) { 
          e.preventDefault(); 
          navigateSlot(-1); 
        }
        else if (e.key === 'ArrowUp') {
          e.preventDefault();
          navigateLine(-1);
        }
        else if (e.key === 'ArrowDown') {
          e.preventDefault();
          navigateLine(1);
        }
      };

      // 6. Dynamic Pages Generator with Section/Line Mapping
      const generatePages = () => {
        const MAX_PAGE_HEIGHT = 980; 
        const pages = []; 
        let currentPage = { items: [], height: 0, sectionMap: {} }; 
        let globalBarCount = 1;
        
        const addNodeToPage = (node, heightCost) => {
            if (currentPage.height + heightCost > MAX_PAGE_HEIGHT && currentPage.items.length > 0) { 
              pages.push(currentPage); 
              currentPage = { items: [], height: 0, sectionMap: {} }; 
            }
            currentPage.items.push(node); 
            currentPage.height += heightCost;
            if (node.section) {
              if (!currentPage.sectionMap[node.section.id]) {
                currentPage.sectionMap[node.section.id] = { secId: node.section.id, name: node.section.name, lines: [] };
              }
              if (node.type === 'line' && node.lineIdx !== undefined) {
                currentPage.sectionMap[node.section.id].lines.push(node.lineIdx);
              }
            }
        };

        let lineCost = ((stylusMode && !freehandMode) ? 140 : 87) + (lineGapPx - 12); 
        if (!stylusMode || freehandMode) {
          if (song.linesPerPage === 12) lineCost = 65;
          else if (song.linesPerPage === 16) lineCost = 50;
          if (song.linesPerPage === 12 || song.linesPerPage === 16) lineCost += Math.round((lineGapPx - 12) * 0.6);
        }

        addNodeToPage({ type: 'header' }, 160);
        song.sections.forEach((section, secIdx) => {
            const forceBreak = section.lines.length > 0 && section.lines[0][0]?.pageBreak;
            if ((forceBreak || (currentPage.height + 45 + (section.lines.length > 0 ? lineCost : 30) > MAX_PAGE_HEIGHT)) && currentPage.items.length > 0) {
                pages.push(currentPage); 
                currentPage = { items: [], height: 0, sectionMap: {} };
            }
            addNodeToPage({ type: 'section-header', section, secIdx }, 45);
            section.lines.forEach((line, lineIdx) => {
                if (lineIdx > 0 && line[0]?.pageBreak && currentPage.items.length > 0) { 
                  pages.push(currentPage); 
                  currentPage = { items: [], height: 0, sectionMap: {} }; 
                }
                addNodeToPage({ type: 'line', section, secIdx, line, lineIdx, startingBarNumber: globalBarCount }, lineCost);
                globalBarCount += line.length;
            });
            if (!isGigMode) addNodeToPage({ type: 'add-line', section, secIdx }, 30);
        });
        if (!isGigMode) addNodeToPage({ type: 'add-section' }, 55);
        if (currentPage.items.length > 0) pages.push(currentPage);
        return pages;
      };

      const pagesArray = generatePages();
      const PAGE_GAP = 32; 
      const totalCanvasHeight = pagesArray.length * PAGE_HEIGHT + (pagesArray.length > 0 ? (pagesArray.length - 1) * PAGE_GAP : 0);

      // Page Management Operations (Item 6)
      const addPage = () => {
        setSong(prev => {
          const newSecId = Date.now();
          const newSecName = `Section ${prev.sections.length + 1}`;
          const newLine = Array(4).fill(null).map((_, i) => ({
            leftBar: '|',
            rightBar: i === 3 ? '|' : '',
            slots: [''],
            pageBreak: i === 0
          }));
          return {
            ...prev,
            sections: [
              ...prev.sections,
              { id: newSecId, name: newSecName, lines: [newLine] }
            ]
          };
        });
        showToast("New page added");
      };

      const removePage = (pageIndex) => {
        if (pagesArray.length <= 1) {
          showToast("Cannot remove the only page");
          return;
        }
        const page = pagesArray[pageIndex];
        if (!page) return;
        const secIds = Object.keys(page.sectionMap).map(Number);
        
        setDialog({
          type: 'confirm',
          message: `Are you sure you want to remove Page ${pageIndex + 1}?\n\nThis will remove the sections on this page (${Object.values(page.sectionMap).map(s => s.name).join(', ')}).`,
          onConfirm: () => {
            setSong(prev => {
              const newSecs = prev.sections.filter(s => !secIds.includes(s.id));
              return { ...prev, sections: newSecs.length > 0 ? newSecs : getFreshSong().sections };
            });
            showToast(`Page ${pageIndex + 1} removed`);
          }
        });
      };

      const movePage = (pageIndex, dir) => {
        const targetPageIndex = pageIndex + dir;
        if (targetPageIndex < 0 || targetPageIndex >= pagesArray.length) return;
        
        const sourcePage = pagesArray[pageIndex];
        const targetPage = pagesArray[targetPageIndex];
        if (!sourcePage || !targetPage) return;

        const sourceSecIds = Object.keys(sourcePage.sectionMap).map(Number);
        const targetSecIds = Object.keys(targetPage.sectionMap).map(Number);

        setSong(prev => {
          const newSections = [...prev.sections];
          const sourceIndices = sourceSecIds.map(id => newSections.findIndex(s => s.id === id)).filter(i => i !== -1);
          const targetIndices = targetSecIds.map(id => newSections.findIndex(s => s.id === id)).filter(i => i !== -1);
          
          if (sourceIndices.length > 0 && targetIndices.length > 0) {
            const extractedSource = sourceIndices.sort((a,b)=>a-b).map(i => newSections[i]);
            const remaining = newSections.filter(s => !sourceSecIds.includes(s.id));
            
            const targetFirstId = targetPage.items.find(it => it.section)?.section?.id;
            let insertIdx = remaining.findIndex(s => s.id === targetFirstId);
            if (insertIdx === -1) insertIdx = 0;
            
            if (dir > 0) {
              const targetLastId = targetSecIds[targetSecIds.length - 1];
              const lastIdx = remaining.findIndex(s => s.id === targetLastId);
              insertIdx = lastIdx !== -1 ? lastIdx + 1 : remaining.length;
            }
            
            remaining.splice(insertIdx, 0, ...extractedSource);
            
            if (remaining[insertIdx]?.lines?.[0]?.[0]) {
              remaining[insertIdx].lines[0][0].pageBreak = true;
            }
            return { ...prev, sections: remaining };
          }
          return prev;
        });
        showToast(dir < 0 ? `Moved Page ${pageIndex + 1} Up` : `Moved Page ${pageIndex + 1} Down`);
      };

      const scrollToPage = (pageIndex) => {
        if (!containerRef.current) return;
        const pageY = pageIndex * (PAGE_HEIGHT + PAGE_GAP) * scale;
        containerRef.current.scrollTo({ top: pageY, behavior: 'smooth' });
        setCurrentGigPageIndex(pageIndex);
        setShowPagesModal(false);
      };

      const toggleFullscreen = () => {
        try {
          const el = document.documentElement;
          if (!document.fullscreenElement) {
            if (el.requestFullscreen) { const r = el.requestFullscreen(); if (r && r.catch) r.catch(() => {}); }
          } else if (document.exitFullscreen) {
            const r = document.exitFullscreen(); if (r && r.catch) r.catch(() => {});
          }
        } catch (e) { console.warn('Fullscreen not available:', e); }
      };

      // Render Bar and Line
      const renderLine = (section, secIdx, line, lineIdx, startingBarNumber) => {
        let lineContainerClass = 'h-[75px]'; let inputFontSizeClass = 'text-2xl'; let slotFontSizeClass = 'text-xl';
        
        if (stylusMode && !freehandMode) { 
            lineContainerClass = 'h-[120px]'; inputFontSizeClass = 'text-3xl border-2 border-dashed border-gray-300 bg-white shadow-inner m-1 rounded-md'; slotFontSizeClass = 'text-2xl'; 
        } else {
          if (song.linesPerPage === 12) { lineContainerClass = 'h-[55px]'; inputFontSizeClass = 'text-xl'; slotFontSizeClass = 'text-lg'; }
          if (song.linesPerPage === 16) { lineContainerClass = 'h-[40px]'; inputFontSizeClass = 'text-lg'; slotFontSizeClass = 'text-base'; }
        }

        const isLineActive = activeBarInfo?.secId === section.id && activeBarInfo?.lineIdx === lineIdx;
        const lineS = line.reduce((p, b) => p + (b.w || 1), 0) + ((line[0] && line[0].lead) || 0) + ((line[line.length - 1] && line[line.length - 1].tail) || 0);

        return (
          <div data-ccs-line="1" style={{ marginBottom: (song.linesPerPage === 12 || song.linesPerPage === 16) ? 12 + Math.round((lineGapPx - 12) * 0.6) : lineGapPx }} className={`flex w-full relative group/line border-y transition-colors shrink-0 z-10 ${isLineActive && !isGigMode ? 'border-blue-400 bg-blue-50/20' : 'border-transparent hover:border-gray-200'} ${lineContainerClass}`}>
            {line[0]?.pageBreak && lineIdx > 0 && !isGigMode && (
              <div className="absolute -top-3 left-0 right-0 border-t-2 border-dashed border-blue-400 opacity-60 z-20 pointer-events-none flex justify-center no-print">
                <span className="bg-white text-blue-600 text-[9px] font-black px-2 py-0.5 rounded-full -mt-2 uppercase tracking-widest border border-blue-300 shadow-sm flex items-center gap-1">
                  <Icons.FileText size={10} /> Page Break
                </span>
              </div>
            )}
            
            {line.map((bar, barIdx) => {
              const isBarActive = activeBarInfo?.secId === section.id && activeBarInfo?.lineIdx === lineIdx && activeBarInfo?.barIdx === barIdx;

              return (
                <div key={barIdx} className={`flex-1 relative flex flex-col h-full group/bar bg-transparent ${isGigMode ? (gigTheme === 'dark' ? 'border-gray-600' : 'border-black') : 'border-black'} cursor-text transition-all ${(stylusMode && !freehandMode) ? 'p-1' : ''} ${isBarActive && !isGigMode ? 'ring-2 ring-blue-500 ring-offset-1 bg-blue-50/30 rounded-sm' : ''}`}
                  data-bid={bar.bid} onClick={(e) => { e.stopPropagation(); if(!isGigMode && (!stylusMode || !freehandMode)) setActiveBarInfo({ secId: section.id, lineIdx, barIdx, slotIdx: 0 }); }}
                  onDoubleClick={(e) => { if (!isGigMode && (!stylusMode || !freehandMode)) { e.stopPropagation(); openBarMenu(e.clientX, e.clientY, section.id, lineIdx, barIdx); } }}
                  onContextMenu={(e) => { if (!isGigMode && (!stylusMode || !freehandMode)) { e.preventDefault(); e.stopPropagation(); openBarMenu(e.clientX, e.clientY, section.id, lineIdx, barIdx); } }} onPointerDown={(e) => barLpDown(e, section.id, lineIdx, barIdx)} onPointerMove={barLpMove} onPointerUp={barLpEnd} onPointerCancel={barLpEnd}
                  style={{ ...(bar.w && bar.w !== 1 ? { flexGrow: bar.w } : {}), ...(barIdx === line.length - 1 && bar.tail > 0 ? { marginRight: (bar.tail / lineS * 100) + '%' } : {}), borderLeftStyle: bar.leftBar === '||' || bar.leftBar === '|:' ? 'double' : 'solid', borderLeftWidth: bar.leftBar ? (bar.leftBar === '||' || bar.leftBar === '|:' ? '6px' : '2px') : '0', borderRightStyle: bar.rightBar === '||' || bar.rightBar === ':|' ? 'double' : 'solid', borderRightWidth: bar.rightBar ? (bar.rightBar === '||' || bar.rightBar === ':|' ? '6px' : '2px') : '0', marginLeft: barIdx === 0 && bar.lead > 0 ? 'calc(' + (bar.lead / lineS * 100) + '% - 2px)' : (bar.leftBar ? '-2px' : '0') }}
                >
                  {isLineActive && (barIdx === 0 || barIdx === line.length - 1) && !isGigMode && !isExporting && !isReadOnly && (!stylusMode || !freehandMode) && [barIdx === 0 ? 'lead' : null, barIdx === line.length - 1 ? 'tail' : null].filter(Boolean).map(edge => <div key={edge} data-testid={'bar-edge-' + edge} className={'no-print absolute top-[34%] bottom-0 w-[18px] z-30 flex items-center justify-center cursor-col-resize touch-none ' + (edge === 'lead' ? '-left-[9px]' : '-right-[9px]')} title={edge === 'lead' ? 'Drag right to start this line later' : 'Drag left to end this line earlier'} onClick={e => e.stopPropagation()} onDoubleClick={e => { e.stopPropagation(); patchBar(section.id, lineIdx, barIdx, { [edge]: '' }); }} onPointerDown={e => startEdgeResize(e, section.id, lineIdx, edge)}><span className="w-[6px] h-9 rounded-full bg-emerald-500 shadow ring-2 ring-white"></span></div>)}
                  {isLineActive && barIdx < line.length - 1 && !isGigMode && !isExporting && !isReadOnly && (!stylusMode || !freehandMode) && <div data-testid="bar-resize" className="no-print absolute top-[34%] bottom-0 -right-[9px] w-[18px] z-30 flex items-center justify-center cursor-col-resize touch-none" title="Drag to change bar widths. Double-tap to make these two equal." onClick={e => e.stopPropagation()} onDoubleClick={e => { e.stopPropagation(); resizeBars(section.id, lineIdx, barIdx, null); }} onPointerDown={e => startBarResize(e, section.id, lineIdx, barIdx)}><span className="w-[6px] h-9 rounded-full bg-blue-500 shadow ring-2 ring-white"></span></div>}
                  {!isGigMode && !isExporting && <BarOverlay bid={bar.bid} others={presence} nComments={commentCounts[bar.bid] || 0} hasPrivate={!!priv.notes[bar.bid]} />}
                  {(bar.topText || bar.tempo || bar.keyChange) && (
                      <div className={`absolute -top-4 left-0 font-bold text-[11px] px-1 z-20 flex items-center gap-1.5 whitespace-nowrap ${isGigMode ? (gigTheme === 'dark' ? 'bg-black text-gray-300' : 'bg-white text-gray-600') : 'bg-white text-gray-600'}`}>
                          {bar.tempo && <span data-testid="bar-tempo" className="text-black" style={{ fontFamily: 'serif' }}>{'\u2669'} = {bar.tempo}</span>}
                          {bar.keyChange && <span data-testid="bar-key" className="text-black">Key: {String(bar.keyChange).replace(/#/g, '\u266f').replace(/^(.)b/, '$1\u266d')}</span>}
                          {bar.topText && <CcsTopText t={bar.topText} />}
                      </div>
                  )}
                  {ccsParseTop(bar.topText).volta.length > 0 && <div data-testid="volta-bracket" className="absolute top-0 left-0 right-0 h-2 border-t-2 border-l-2 border-current pointer-events-none z-10"></div>}
                  
                  {bar.repeatCount && bar.rightBar === ':|' && (
                      <div className={`absolute -top-[22px] right-0 font-black text-lg px-1 z-20 ${isGigMode ? (gigTheme === 'dark' ? 'bg-black text-blue-400' : 'bg-white text-blue-600') : 'bg-white text-blue-600'}`}>
                          {bar.repeatCount}
                      </div>
                  )}

                  {bar.leftBar === '|:' && <div className="absolute left-1.5 top-1/2 -translate-y-1/2 font-serif text-2xl font-black z-10 pointer-events-none">:</div>}
                  {bar.rightBar === ':|' && <div className="absolute right-1.5 top-1/2 -translate-y-1/2 font-serif text-2xl font-black z-10 pointer-events-none">:</div>}
                  
                  {bar.timeSignature && <div data-testid="ts-mark" title="Change the time signature" onClick={(e) => { if (!isGigMode && !isReadOnly) { e.stopPropagation(); setTsPop({ secId: section.id, lineIdx, barIdx, x: e.clientX, y: e.clientY }); } }} className={`absolute -left-6 md:-left-8 top-1/2 -translate-y-1/2 flex flex-col items-center justify-center z-20 font-serif font-black text-xl md:text-2xl leading-[0.8] cursor-pointer hover:scale-110 transition-transform select-none ${isGigMode ? (gigTheme === 'dark' ? 'text-white bg-black' : 'text-black bg-white') : 'text-black bg-white'} px-0.5 rounded shadow-sm hover:shadow-md`}><span>{bar.timeSignature.split('/')[0] || ''}</span><span>{bar.timeSignature.split('/')[1] || ''}</span></div>}
                  {startingBarNumber && sheetLook !== 'book' && (barNums === 'all' || (barNums === 'line' && barIdx === 0)) && <div data-testid="bar-num" className={`absolute -bottom-4 left-0 text-[10px] font-bold ${isGigMode ? (gigTheme === 'dark' ? 'text-gray-600' : 'text-gray-400') : 'text-gray-400'} z-10 pointer-events-none select-none ${(stylusMode && !freehandMode) ? 'ml-2' : ''}`}>{startingBarNumber + barIdx}</div>}
                  
                  {!isGigMode && !isReadOnly && !isExporting && !activeBarInfo && section === song.sections[0] && lineIdx === 0 && barIdx === 0 && !song.sections.some(sc => sc.lines.some(l => l.some(b => b.slots.some(Boolean)))) && <CcsTip id="tapbar" text="Tap a bar to add chords" className="bottom-full mb-2 left-2" zoom={scale ? Math.min(2.2, 1 / scale) : 1} />}
                  {isBarActive && !isGigMode && !isReadOnly && !isExporting && (!stylusMode || !freehandMode) && <CcsTip id="barmenu" text="••• repeats, endings & more" arrow="down" className="bottom-full mb-6 right-0" side="right" zoom={scale ? Math.min(2.2, 1 / scale) : 1} />}
                  {/* next 5: one way into bar editing: tap = keypad, ••• = bar menu */}
                  {isBarActive && !isGigMode && !isReadOnly && (!stylusMode || !freehandMode) && (
                    <button data-testid="bar-more" onPointerDown={e => e.preventDefault()} onClick={(e) => { e.stopPropagation(); openBarMenu(e.clientX, e.clientY, section.id, lineIdx, barIdx); }} className="no-print absolute -top-3 -right-3 z-50 w-8 h-8 rounded-full bg-blue-600 text-white shadow-lg flex items-center justify-center hover:bg-blue-700" title="Bar options" aria-label="Bar options"><i className="fas fa-ellipsis"></i></button>
                  )}

                  <div className="flex w-full h-full gap-1">
                    {bar.slots.map((slot, slotIdx) => {
                      const placeholderText = isExporting || isGigMode ? "" : ((stylusMode && !freehandMode) ? "Write..." : !isBarActive ? (slotIdx === 0 ? '·' : '') : '');
                      const isSlotActive = isBarActive && activeBarInfo?.slotIdx === slotIdx;

                      return (
                        <div key={slotIdx} className={`flex-1 relative h-full flex items-center group/slot border-r border-transparent hover:border-gray-200 ${(stylusMode && !freehandMode) ? 'border-none' : ''} ${isSlotActive && !isGigMode ? 'bg-blue-100/50' : ''}`}>
                          <div className={`absolute inset-0 flex items-center justify-start pl-4 pointer-events-none ${slot ? 'opacity-100' : 'opacity-0'} group-focus-within:opacity-0 transition-opacity${ccsFmtCls(chordFmt, bar)}`}>
                            <CcsFit>{formatAndRenderChord(slot, bar.slots.length, (stylusMode && !freehandMode) ? 8 : song.linesPerPage)}</CcsFit>
                          </div>
                          <input id={`input-${section.id}-${lineIdx}-${barIdx}-${slotIdx}`} type="text" inputMode={(stylusMode && !freehandMode) || showChordKeyboard ? "none" : "search"} autoCapitalize="characters" spellCheck="false" autoComplete="off" value={slot}
                            onChange={(e) => updateChord(section.id, lineIdx, barIdx, slotIdx, e.target.value)} 
                            onKeyDown={(e) => handleInputKeyDown(e, section.id, lineIdx, barIdx, slotIdx)} data-sec={section.id} data-line={lineIdx} data-bar={barIdx} data-slot={slotIdx}
                            onBlur={(e) => {
                               let val = e.target.value.trim().toUpperCase();
                               if (val.endsWith('H') && !val.includes('_H')) updateChord(section.id, lineIdx, barIdx, slotIdx, val.slice(0,-1).replace('_S','')+'_H');
                               else if (val.endsWith('S') && !val.endsWith('SUS') && !val.includes('_S')) updateChord(section.id, lineIdx, barIdx, slotIdx, val.slice(0,-1).replace('_H','')+'_S');
                               else if (val.endsWith('T') && !val.endsWith('ALT') && !val.includes('_T')) updateChord(section.id, lineIdx, barIdx, slotIdx, val.slice(0,-1)+'_T');
                               else updateChord(section.id, lineIdx, barIdx, slotIdx, e.target.value.trim());
                            }}
                            onFocus={() => { if(!isGigMode && !isReadOnly) setActiveBarInfo({ secId: section.id, lineIdx, barIdx, slotIdx }); }}
                            className={`chord-input w-full h-full text-left pl-4 outline-none ${(!stylusMode || freehandMode) ? 'bg-transparent' : ''} ${slot ? `opacity-0 focus:opacity-100 ${slotFontSizeClass}` : `opacity-100 ${inputFontSizeClass}`} z-10 transition-opacity placeholder-gray-200 focus:bg-gray-50 font-bold`}
                            placeholder={placeholderText} readOnly={isReadOnly || isGigMode}
                            style={{ pointerEvents: (stylusMode && freehandMode) ? 'none' : 'auto' }}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

          </div>
        );
      };

      // ---- keyboard shortcuts (the full list is CCS_SHORTCUTS / the "Keyboard shortcuts" sheet)
      ccsKeyRef.current = (e) => {
        if (isGigMode || e.defaultPrevented || e.isComposing) return;
        const mod = e.metaKey || e.ctrlKey, alt = e.altKey, sh = e.shiftKey, code = e.code || '', key = e.key || '';
        const ae = document.activeElement; const inChord = !!(ae && ae.classList && ae.classList.contains('chord-input'));
        const inText = !inChord && !!(ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable));
        const go = (fn) => { e.preventDefault(); e.stopPropagation(); fn(); };
        const letter = code.startsWith('Key') ? code.slice(3) : (code.startsWith('Digit') ? code.slice(5) : '');
        // works everywhere, even in text boxes
        if (mod && letter === 'S') return go(() => { if (sh || alt) saveJSON(); else if (user) saveToCloud(); else { saveToDevice(); } });
        if (mod && (code === 'Slash' || key === '/')) return go(() => setShowKeys(v => !v));
        if (mod && !sh && !alt && (code === 'Comma' || key === ',')) return go(() => setShowSettings(true));
        if (key === 'F1') return go(() => setShowKeys(true));
        const overlay = showKeys || showSettings || showHome || showAllToolsModal || showMore || barMenu || secMenu || tsPop || showSongInfo || showLiveBandModal || showExport;
        if (inText) return;                                   // title, notes, search boxes: normal typing
        if (!mod && !alt && key === '?' ) return go(() => setShowKeys(true));
        if (mod && !alt && letter === 'O') return go(() => toolActs.openFile());
        if (alt && !mod && letter === 'N') return go(() => setShowHome(true));
        if (mod && alt && letter === 'N') return go(() => setShowHome(true));
        if (mod && letter === 'P') return go(() => (sh || alt) ? exportJPG() : exportPDF());
        if (mod && !alt && !sh && letter === 'E') return go(() => setShowExport(true));
        if (mod && !alt && !sh && letter === 'K') return go(() => setShowLiveBandModal(true));
        if (mod && !alt && !sh && letter === 'G') return go(() => toolActs.gig());
        if (mod && sh && !alt && letter === 'F') return go(() => setFocusMode(f => !f));
        if (alt && !mod && !sh && letter === 'K') return go(() => setShowChordKeyboard(v => !v));
        if (mod && sh && !alt && (key === 'ArrowUp' || key === 'ArrowDown')) return go(() => handleGlobalTranspose(key === 'ArrowUp' ? 1 : -1));
        if (alt && sh && !mod && (key === 'ArrowUp' || key === 'ArrowDown')) return go(() => setCapo(c => Math.max(0, Math.min(11, c + (key === 'ArrowUp' ? 1 : -1)))));
        if (isReadOnly) return;
        if (mod && !alt && letter === 'Z') return go(() => sh ? redo() : undo());
        if (mod && !alt && !sh && letter === 'Y') return go(() => redo());
        if (overlay) return;
        if (key === 'Escape' && activeBarInfo) return go(() => { try { ae && ae.blur && ae.blur(); } catch (x) {} setActiveBarInfo(null); setShowChordKeyboard(false); });
        const a = activeBarInfo; if (!a) { if (mod && (key === 'Home' || key === 'End')) { const ins = [...document.querySelectorAll('.chord-input')]; const t = key === 'Home' ? ins[0] : ins[ins.length - 1]; if (t) go(() => t.focus()); } return; }
        const { secId, lineIdx, barIdx } = a; const slotIdx = a.slotIdx || 0;
        const sc = songRef.current.sections.find(x => x.id === secId); const line = sc && sc.lines[lineIdx]; const bar = line && line[barIdx]; if (!bar) return;
        const strip = o => { const n = JSON.parse(JSON.stringify(o)); (Array.isArray(n) ? n : [n]).forEach(b => { delete b.bid; }); return n; };
        const setLines = fn => setSong(p => ({ ...p, sections: p.sections.map(x => x.id === secId ? { ...x, lines: fn(x.lines) } : x) }));
        const setLine = fn => setLines(L => L.map((l, i) => i === lineIdx ? ccsFixEnds(fn(l)) : l));
        const refocus = (dl = 0, db = 0) => setTimeout(() => { const ins = [...document.querySelectorAll('.chord-input')]; const t = ins.find(el => el.dataset && el.dataset.sec == secId && +el.dataset.line === lineIdx + dl && +el.dataset.bar === Math.max(0, barIdx + db)) || null; if (t) t.focus(); }, 30);
        const hasSel = inChord ? ae.selectionStart !== ae.selectionEnd : !!(window.getSelection && String(window.getSelection()).length > 0);
        // copy / cut / paste   (lines: ⇧⌘ on Mac; Alt+Shift works everywhere, which Windows needs because Chrome/Edge keep Ctrl+Shift+C)
        if (alt && sh && !mod && ['C', 'X', 'V', 'D'].includes(letter)) return go(() => { if (letter === 'C') copyLine(secId, lineIdx); else if (letter === 'X') cutLine(secId, lineIdx); else if (letter === 'V') pasteLine(secId, lineIdx, 'after'); else { setLines(L => { const n = [...L]; n.splice(lineIdx + 1, 0, strip(L[lineIdx])); return n; }); showToast('Line duplicated'); } });
        if (mod && !alt && letter === 'C' && !hasSel) return go(() => sh ? copyLine(secId, lineIdx) : copyBar(secId, lineIdx, barIdx));
        if (mod && !alt && letter === 'X' && !hasSel) return go(() => sh ? cutLine(secId, lineIdx) : cutBar(secId, lineIdx, barIdx));
        if (!mod && sh && !alt && key === 'Delete') return go(() => cutBar(secId, lineIdx, barIdx));
        if (mod && letter === 'V' && !hasSel) return go(() => sh ? pasteLine(secId, lineIdx, 'after') : pasteBar(secId, lineIdx, barIdx, alt ? 'after' : 'replace'));
        if (mod && !alt && letter === 'D') return go(() => { if (sh) { setLines(L => { const n = [...L]; n.splice(lineIdx + 1, 0, strip(L[lineIdx])); return n; }); showToast('Line duplicated'); } else { setLine(l => { const n = [...l]; const c = strip(l[barIdx]); delete c.timeSignature; n.splice(barIdx + 1, 0, c); return n; }); refocus(0, 1); } });
        // delete / clear
        if ((key === 'Backspace' || key === 'Delete') && mod && !alt) return go(() => { if (sh) { if (sc.lines.length > 1) setLines(L => L.filter((_, i) => i !== lineIdx)); else setLines(L => [[{ leftBar: '|', rightBar: '|', slots: [''] }]]); showToast('Line deleted · ' + (CCS_IS_MAC ? '⌘Z' : 'Ctrl+Z') + ' to undo'); } else { deleteBarAt(secId, lineIdx, barIdx); refocus(0, barIdx >= line.length - 1 ? -1 : 0); } });
        if ((key === 'Backspace' || key === 'Delete') && alt && !mod) return go(() => { patchBar(secId, lineIdx, barIdx, { slots: [''] }); refocus(); });
        // insert
        if (key === 'Enter' && mod && !alt) return go(() => { insertBarAt(secId, lineIdx, barIdx, !sh); refocus(0, sh ? 0 : 1); });
        if (key === 'Enter' && alt && !mod) return go(() => { setLines(L => { const n = [...L]; n.splice(lineIdx + 1, 0, ccsFixEnds(Array.from({ length: Math.max(1, line.length) }, () => ({ leftBar: '|', rightBar: '', slots: [''] })))); return n; }); refocus(1, -barIdx); });
        if (key === 'Enter' && alt && mod) return go(() => { if (barIdx > 0) { splitLineAt(secId, lineIdx, barIdx); refocus(1, -barIdx); } });
        // move bar / line
        if (alt && !mod && !sh && (key === 'ArrowLeft' || key === 'ArrowRight')) return go(() => { moveBar(secId, lineIdx, barIdx, key === 'ArrowLeft' ? -1 : 1); refocus(0, key === 'ArrowLeft' ? -1 : 1); });
        if (alt && !mod && !sh && (key === 'ArrowUp' || key === 'ArrowDown')) return go(() => { moveLine(secId, lineIdx, key === 'ArrowUp' ? -1 : 1); refocus(key === 'ArrowUp' ? -1 : 1); });
        // widths, line start
        if (alt && mod && (key === 'ArrowLeft' || key === 'ArrowRight')) return go(() => { const w = Math.max(0.35, Math.min(4, (bar.w || 1) + (key === 'ArrowRight' ? 0.25 : -0.25))); patchBar(secId, lineIdx, barIdx, { w: Math.abs(w - 1) < 0.01 ? '' : w }); });
        if (alt && mod && letter === '0') return go(() => setLine(l => l.map(b => { const n = { ...b }; delete n.w; return n; })));
        if (alt && mod && (code === 'BracketRight' || code === 'BracketLeft')) return go(() => setLine(l => l.map((b, i) => { if (i) return b; const n = { ...b }; const v = Math.max(0, (b.lead || 0) + (code === 'BracketRight' ? 1 : -1)); if (v > 0.01) n.lead = v; else delete n.lead; return n; })));
        // barlines, chords per bar, menus
        if (alt && !mod && !sh && code === 'BracketLeft') return go(() => patchBar(secId, lineIdx, barIdx, { leftBar: bar.leftBar === '|:' ? '|' : '|:' }));
        if (alt && !mod && !sh && code === 'BracketRight') return go(() => setLine(l => l.map((b, i) => i !== barIdx ? b : { ...b, rightBar: b.rightBar === ':|' ? (i === l.length - 1 ? '|' : '') : ':|' })));
        if (alt && !mod && !sh && ['1', '2', '3', '4'].includes(letter)) return go(() => { const n = +letter; const old = bar.slots || ['']; patchBar(secId, lineIdx, barIdx, { slots: Array.from({ length: n }, (_, i) => old[i] || '') }); refocus(); });
        if (alt && sh && !mod && letter === 'T') return go(() => { const el = document.querySelector('[data-bid="' + bar.bid + '"]'); const r = el ? el.getBoundingClientRect() : { left: 100, top: 100 }; setTsPop({ secId, lineIdx, barIdx, x: r.left + 10, y: r.top + 10 }); });
        if ((alt && !mod && !sh && letter === 'M') || (sh && key === 'F10') || key === 'ContextMenu') return go(() => { const el = document.querySelector('[data-bid="' + bar.bid + '"]'); const r = el ? el.getBoundingClientRect() : { right: 200, top: 100 }; openBarMenu(r.right, r.top, secId, lineIdx, barIdx); });
        if (alt && sh && !mod && letter === 'M') return go(() => setSecMenu(secId));
        // chord marks
        const markMap = { H: '_H', S: '_S', T: '_T', P: '_P' };
        if (alt && !mod && !sh && markMap[letter]) return go(() => toggleModifier(markMap[letter]));
        if (alt && !mod && !sh && code === 'Period') return go(() => toggleModifier('.'));
        if (mod && !alt && !sh && ['B', 'I', 'U'].includes(letter)) return go(() => { const k = letter.toLowerCase(); const on = bar.fmt && bar.fmt[k] != null ? !!bar.fmt[k] : !!chordFmt[k]; patchBar(secId, lineIdx, barIdx, { fmt: { ...(bar.fmt || {}), [k]: !on } }); });
        if (mod && (key === 'Home' || key === 'End')) return go(() => { const ins = [...document.querySelectorAll('.chord-input')]; const t = key === 'Home' ? ins[0] : ins[ins.length - 1]; if (t) t.focus(); });
      };

      return (
        <div data-ccs-root="1" className={`h-screen flex flex-col font-sans selection:bg-gray-300 overflow-hidden ${isExporting ? 'is-exporting' : ''} ${isGigMode ? `gig-mode ${gigTheme === 'dark' ? 'gig-mode-dark bg-black text-white' : 'gig-mode-light bg-gray-100 text-black'}` : 'bg-gray-200 text-black'}`}>
          
          {/* file picker for Open file */}
          <input type="file" ref={fileInputRef} onChange={loadJSON} accept=".json,.ccs,.gp,.gp3,.gp4,.gp5,.gpx,.mid,.midi,.cho,.chordpro,.crd,.chopro,.txt,.pdf,.xml,.musicxml,.mxl,.jpg,.jpeg,.png,.webp,image/*,text/plain,text/xml,application/xml,application/json,application/pdf" multiple className="hidden" />
          {/* next 5: one-row top bar. Everything else lives in Tools (actions) and Settings (looks) */}
          {!isGigMode && !focusMode && (() => {
            const st = cloud.status;
            const chip = !cloudId
              ? (user ? ['bg-gray-100 text-gray-700 border-gray-300', 'cloud-arrow-up', 'Draft · tap to save', 'Draft'] : ['bg-gray-100 text-gray-700 border-gray-300', 'mobile-screen', 'On this device', 'Local'])
              : st === 'saved' ? ['bg-green-50 text-green-800 border-green-300', 'cloud', 'Saved', 'Saved']
              : st === 'saving' ? ['bg-blue-50 text-blue-800 border-blue-300', 'rotate', 'Saving…', 'Saving']
              : st === 'offline' ? ['bg-amber-50 text-amber-900 border-amber-300', 'plane', 'Offline · will sync', 'Offline']
              : st === 'error' ? ['bg-red-50 text-red-800 border-red-300', 'triangle-exclamation', 'Sync problem', 'Retry']
              : ['bg-gray-50 text-gray-500 border-gray-200', 'circle-notch', 'Opening…', '…'];
            const ib = (on) => 'h-9 min-w-9 px-2 inline-flex items-center justify-center gap-1.5 rounded-lg text-[13px] font-bold transition-colors ' + (on ? 'bg-gray-900 text-white' : 'text-gray-700 hover:bg-gray-100');
            return (
            <header data-ui="topbar" className="no-print bg-white border-b border-gray-200 z-30 flex-shrink-0">
              <div className="h-14 px-2 sm:px-3 flex items-center gap-1 sm:gap-2">
                <button data-testid="tb-menu" onClick={() => (window.innerWidth < 1024 ? setShowMore(true) : setShowAllToolsModal(true))} className={ib(false)} aria-label="Menu"><i className="fas fa-bars"></i></button>
                <button data-testid="tb-new" onClick={() => setShowHome(true)} className="hidden sm:inline-flex shrink-0 items-center gap-1.5 h-9 px-3 rounded-lg bg-blue-600 text-white text-[12px] font-black hover:bg-blue-700" title="New chart: blank or from a template" aria-label="New chart"><i className="fas fa-plus"></i><span className="hidden lg:inline">New</span></button>
                <button data-testid="tb-title" onClick={() => setShowSongInfo(true)} className="min-w-0 flex-1 sm:flex-none sm:max-w-[34%] text-left px-2 py-1 rounded-lg hover:bg-gray-100" title="Song details">
                  <div className="text-[14px] sm:text-[15px] font-black leading-tight truncate">{song.title && song.title !== 'UNTITLED SONG' ? song.title : 'Untitled song'}</div>
                  <div className="text-[11px] text-gray-500 leading-tight truncate">{[song.artist && song.artist !== 'ARTIST NAME' ? song.artist : '', song.key && ('Key ' + song.key.replace(/#/g, '♯').replace(/b/g, '♭')), song.tempo && ('♩ ' + song.tempo), song.timeSignature].filter(Boolean).join(' · ') || 'Tap to add details'}</div>
                </button>
                <button data-testid="tb-save" onClick={() => { if (!cloudId && user) saveToCloud(); else if (!cloudId) saveToDevice(); }} className={'shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-full border text-[11px] font-bold ' + chip[0]} role="status" aria-live="polite" title={chip[2]}>
                  <i className={'fas fa-' + chip[1] + (st === 'saving' && cloudId ? ' fa-spin' : '')}></i><span className="hidden xl:inline">{chip[2]}</span><span className="xl:hidden hidden lg:inline">{chip[3]}</span>
                </button>
                {presence.length > 0 && <span className="hidden sm:inline-flex items-center -space-x-1.5" title={presence.map(p => p.name).join(', ') + ' here now'}>{presence.slice(0, 4).map(p => <Avatar key={p.uid} name={p.name} color={p.color} size={22} />)}</span>}
                {remoteNotice && <span className="hidden lg:block text-[11px] text-blue-700 font-semibold truncate max-w-[14rem]">{remoteNotice}</span>}
                <span className="flex-1 hidden sm:block"></span>
                <button data-testid="tb-undo" onClick={undo} disabled={songState.past.length === 0} className={ib(false) + ' disabled:opacity-30'} title="Undo" aria-label="Undo"><i className="fas fa-rotate-left"></i></button>
                <button data-testid="tb-redo" onClick={redo} disabled={songState.future.length === 0} className={ib(false) + ' disabled:opacity-30 hidden sm:inline-flex'} title="Redo" aria-label="Redo"><i className="fas fa-rotate-right"></i></button>
                <label className="hidden xl:inline-flex items-center gap-1 h-9 px-2 rounded-lg border border-gray-200 text-[12px] font-bold text-gray-600" title="Capo">Capo
                  <select data-testid="tb-capo" value={capo} onChange={e => setCapo(Number(e.target.value))} className="bg-transparent font-black text-gray-900 outline-none">{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(n => <option key={n} value={n}>{n || '–'}</option>)}</select></label>
                {!isReadOnly && <button data-testid="tb-keys" onClick={() => setShowChordKeyboard(v => !v)} className={ib(showChordKeyboard) + ' hidden sm:inline-flex'} title="Chord keypad"><i className="fas fa-keyboard"></i><span className="hidden lg:inline">Keys</span></button>}
                <button data-testid="tb-notes" onClick={() => setShowNotes(v => !v)} className={ib(showNotes) + ' relative'} title="Notes and comments" aria-label="Notes"><i className="fas fa-comment"></i>{notesCount > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-blue-600 text-white text-[9px] font-black leading-4">{notesCount}</span>}</button>
                <button data-testid="tb-share" onClick={() => setShowLiveBandModal(true)} className={ib(false)} title="Share" aria-label="Share"><i className="fas fa-user-plus"></i><span className="hidden lg:inline">Share</span></button>
                <button data-testid="tb-gig" onClick={() => { setIsGigMode(true); setShowTools(false); setGigFitMode('fit'); }} title="Launch Fullscreen Gig Mode" className="h-9 px-2.5 inline-flex items-center gap-1.5 rounded-lg bg-gray-900 text-white text-[13px] font-black hover:bg-black"><i className="fas fa-play text-amber-400 text-[11px]"></i><span className="hidden sm:inline">Gig</span></button>
                <button data-testid="tb-tools" onClick={() => setShowAllToolsModal(true)} className={ib(false) + ' hidden lg:inline-flex'} title="Tools"><i className="fas fa-table-cells-large"></i><span>Tools</span></button>
                <button data-testid="tb-settings" onClick={() => setShowSettings(true)} className={ib(false) + ' hidden sm:inline-flex'} title="Settings" aria-label="Settings"><i className="fas fa-gear"></i></button>
                <AccountMenu auth={ccs.auth} signedIn={!!user} onSignIn={() => ccs.auth.leaveGuest && ccs.auth.leaveGuest()} wrapClass="hidden sm:block" />
              </div>
              {isReadOnly && cloudId && !viewOnly && <div className="px-3 py-1.5 bg-amber-50 border-t border-amber-200 text-amber-900 text-[12px] font-semibold flex items-center gap-2"><i className="fas fa-eye"></i>You can view and comment on this song, but not edit it.<button onClick={async () => { const id = await copyAsMine(songRef.current); if (id) openCloudSong(id); }} className="ml-auto px-2 py-0.5 rounded bg-black text-white text-[11px] font-black">Make my copy</button></div>}
              {user && setlistId && activeSl.data && <SetlistBar sl={activeSl.data} cloudId={cloudId} onPrev={it => it && openCloudSong(it.songId)} onNext={it => it && openCloudSong(it.songId)} onOpenList={() => { setSlStart(setlistId); setShowSetlists(true); }} onJump={() => setShowJump(true)} onPerform={() => { setIsGigMode(true); setShowTools(false); setGigFitMode('fit'); try { const el = document.documentElement; if (!document.fullscreenElement && el.requestFullscreen) { const r = el.requestFullscreen(); if (r && r.catch) r.catch(() => {}); } } catch (e) {} }} onClose={() => setSetlistId(null)} />}
            </header>);
          })()}
          {!isGigMode && focusMode && <button data-testid="tb-unfocus" onClick={() => setFocusMode(false)} className="no-print fixed top-2 right-2 z-40 h-9 px-3 rounded-full bg-white/90 border border-gray-300 shadow text-[12px] font-bold"><i className="fas fa-chevron-down mr-1"></i>Show bar</button>}

          {showJump && user && setlistId && activeSl.data && <SetlistJump sl={activeSl.data} cloudId={cloudId} onPick={it => openCloudSong(it.songId)} onClose={() => setShowJump(false)} />}
          {/* Gig Mode Floating Smart Controls Bar (Item 2) */}
          {isGigMode && (
              <div 
                className={`gig-controls-bar fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-3 py-2 rounded-full shadow-2xl backdrop-blur-md border border-white/20 transition-all ${gigControlsVisible ? '' : 'gig-controls-hidden'} ${gigTheme === 'dark' ? 'bg-gray-900/90 text-white' : 'bg-white/90 text-gray-800'}`}
                onMouseEnter={resetGigControlsTimer}
              >
                  <button onClick={() => setIsGigMode(false)} className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-full text-xs uppercase tracking-wider transition-colors shadow flex items-center gap-1.5">
                    <Icons.PowerOff size={11} /> Exit Gig
                  </button>
                  
                  <div className="w-px h-4 bg-gray-500/40 mx-0.5"></div>

                  <button onClick={toggleGigTheme} className="px-2.5 py-1.5 font-bold rounded-full hover:bg-gray-500/20 text-xs flex items-center gap-1 transition-colors" title={`Switch to ${gigTheme === 'dark' ? 'Light' : 'Dark'} Mode`}>
                    {gigTheme === 'dark' ? <Icons.Sun size={13} className="text-amber-300" /> : <Icons.Moon size={13} />}
                    <span className="hidden sm:inline">{gigTheme === 'dark' ? 'Light' : 'Dark'}</span>
                  </button>

                  <div className="w-px h-4 bg-gray-500/40 mx-0.5"></div>

                  <button onClick={() => setGigFitMode(m => m === 'fit' ? 'width' : 'fit')} className="px-2.5 py-1.5 font-bold rounded-full hover:bg-gray-500/20 text-xs flex items-center gap-1 transition-colors" title="Toggle Fit Page vs Fit Width">
                    <Icons.Layout size={13} />
                    <span className="hidden sm:inline">{gigFitMode === 'fit' ? 'Fit Page' : 'Fit Width'}</span>
                  </button>

                  <div className="w-px h-4 bg-gray-500/40 mx-0.5"></div>

                  {user && setlistId && activeSl.data && (() => { const its = activeSl.data.items || []; const ix = its.findIndex(i => i.songId === cloudId); const pv = ix > 0 ? its[ix - 1] : null; const nx = ix >= 0 && ix < its.length - 1 ? its[ix + 1] : null; return (<>
                    <button disabled={!pv} onClick={() => pv && openCloudSong(pv.songId)} className="px-2 py-1.5 rounded-full hover:bg-gray-500/20 text-xs font-bold disabled:opacity-30" title={pv ? 'Previous song: ' + pv.title : 'First song'}><i className="fas fa-backward-step"></i></button>
                    <button onClick={() => setShowJump(true)} className="px-2 py-1.5 rounded-full hover:bg-gray-500/20 text-[11px] font-black max-w-[8rem] truncate" title="Jump to any song in the setlist">{ix >= 0 ? `${ix + 1}/${its.length}` : 'Setlist'} <i className="fas fa-chevron-up text-[8px] ml-0.5"></i></button>
                    <button disabled={!nx} onClick={() => nx && openCloudSong(nx.songId)} className="px-2 py-1.5 rounded-full bg-indigo-600 text-white text-xs font-black disabled:opacity-30" title={nx ? 'Next song: ' + nx.title : 'Last song'}><i className="fas fa-forward-step"></i></button>
                    <div className="w-px h-4 bg-gray-500/40 mx-0.5"></div></>); })()}
                  {/* Gig Page Jumper */}
                  <div className="flex items-center gap-1">
                    <button onClick={() => scrollToPage(Math.max(0, currentGigPageIndex - 1))} disabled={currentGigPageIndex <= 0} className="p-1.5 hover:bg-gray-500/20 rounded-full disabled:opacity-30 transition-colors" title="Previous Page">
                      <Icons.ArrowLeft size={12} />
                    </button>
                    <span className="text-xs font-black px-1.5">Page {currentGigPageIndex + 1} / {pagesArray.length}</span>
                    <button onClick={() => scrollToPage(Math.min(pagesArray.length - 1, currentGigPageIndex + 1))} disabled={currentGigPageIndex >= pagesArray.length - 1} className="p-1.5 hover:bg-gray-500/20 rounded-full disabled:opacity-30 transition-colors" title="Next Page">
                      <Icons.ArrowRight size={12} />
                    </button>
                  </div>

                  <div className="w-px h-4 bg-gray-500/40 mx-0.5"></div>

                  <button onClick={toggleFullscreen} className="p-1.5 hover:bg-gray-500/20 rounded-full transition-colors" title="Toggle Fullscreen">
                    <Icons.Maximize size={13} />
                  </button>

                  <button onClick={() => setGigControlsVisible(false)} className="p-1.5 hover:bg-gray-500/20 rounded-full transition-colors text-gray-400 hover:text-white" title="Hide Controls (Tap screen anywhere to restore)">
                    <Icons.EyeSlash size={13} />
                  </button>
              </div>
          )}

          {/* next 5: Gig mode page-turn zones and a small info strip (clock, song timer, next song) */}
          {isGigMode && <>
            <button data-testid="gig-prev" aria-label="Previous page" onClick={e => { e.stopPropagation(); scrollToPage(Math.max(0, currentGigPageIndex - 1)); }} className="no-print fixed left-0 top-[12%] bottom-[18%] w-[18%] z-40 bg-transparent active:bg-white/5" style={{ WebkitTapHighlightColor: 'transparent' }}></button>
            <button data-testid="gig-next" aria-label="Next page" onClick={e => { e.stopPropagation(); scrollToPage(Math.min(pagesArray.length - 1, currentGigPageIndex + 1)); }} className="no-print fixed right-0 top-[12%] bottom-[18%] w-[18%] z-40 bg-transparent active:bg-white/5" style={{ WebkitTapHighlightColor: 'transparent' }}></button>
            <CcsGigInfo dark={gigTheme === 'dark'} title={song.title} next={(() => { if (!(user && setlistId && activeSl.data)) return ''; const its = activeSl.data.items || []; const ix = its.findIndex(i => i.songId === cloudId); return ix >= 0 && ix < its.length - 1 ? its[ix + 1].title || '' : ''; })()} page={currentGigPageIndex + 1} pages={pagesArray.length} />
          </>}
          {/* Main Workspace Body */}
          <div className="flex flex-1 overflow-hidden relative" style={showNotes && !isGigMode && window.innerWidth >= 640 ? { paddingRight: 320 } : undefined}>
            
            {/* Left Sidebar Tools (Responsive Overlay on Mobile - Item 4) */}
            {showTools && !isGigMode && (
              <>
                <div 
                  className="md:hidden fixed inset-0 bg-black/40 z-30 backdrop-blur-xs" 
                  onClick={() => setShowTools(false)}
                ></div>
                <aside data-ui="rail" className="no-print fixed md:static top-12 left-0 bottom-0 md:top-auto md:bottom-auto w-16 bg-white border-r border-gray-300 flex flex-col z-40 md:z-20 flex-shrink-0 shadow-lg md:shadow-sm overflow-y-auto pb-24 animate-in slide-in-from-left duration-200">
                  <div className="flex flex-col border-b border-gray-200 pb-2">
                    <div className="text-[9px] font-black text-center text-gray-500 py-1.5 uppercase tracking-widest border-b border-gray-200 mb-2">Bars</div>
                    <div className="flex flex-col gap-1 px-2">
                      {[4, 6, 8].map(count => (<button key={count} onClick={() => applyLineTemplate(count)} disabled={!activeBarInfo} className="py-1 bg-gray-50 border border-gray-200 hover:border-black hover:bg-black hover:text-white rounded text-[11px] font-black transition-colors disabled:opacity-40">{count}</button>))}
                    </div>
                  </div>

                  <div className="flex flex-col border-b border-gray-200 pb-2">
                    <div className="text-[9px] font-black text-center text-gray-500 py-1.5 uppercase tracking-widest mb-1.5">Meter</div>
                    <div className="flex flex-col gap-1 px-2">
                      {['4/4', '3/4', '6/8', '2/4'].map(ts => (<button key={ts} onClick={() => applyTimeSignature(ts)} disabled={!activeBarInfo} className="py-1 bg-gray-50 border border-gray-200 hover:border-black hover:bg-black hover:text-white rounded text-[11px] font-black transition-colors disabled:opacity-40">{ts}</button>))}
                      <button onClick={() => applyTimeSignature('')} disabled={!activeBarInfo} className="py-1 mt-1 bg-red-50 text-red-500 border border-red-200 hover:bg-red-500 hover:text-white rounded text-[9px] font-bold transition-colors disabled:opacity-40">Clear</button>
                    </div>
                  </div>
                  
                  <div className="flex flex-col border-b border-gray-200 pb-2">
                    <div className="text-[9px] font-black text-center text-gray-500 py-1.5 uppercase tracking-widest mb-1.5">Mods</div>
                    <div className="flex flex-col gap-1 px-2">
                      <button onMouseDown={e => e.preventDefault()} onClick={() => toggleModifier('_H')} disabled={!activeBarInfo} className="text-[10px] font-bold border border-gray-200 rounded hover:bg-black hover:text-white py-1 bg-gray-50 disabled:opacity-40" title="Hold Chord">H</button>
                      <button onMouseDown={e => e.preventDefault()} onClick={() => toggleModifier('_S')} disabled={!activeBarInfo} className="text-[10px] font-bold border border-gray-200 rounded hover:bg-black hover:text-white py-1 bg-gray-50 disabled:opacity-40" title="Single/Stop Chord">S</button>
                      <button onMouseDown={e => e.preventDefault()} onClick={() => toggleModifier('.')} disabled={!activeBarInfo} className="text-[10px] font-black border border-gray-200 rounded hover:bg-black hover:text-white py-1 bg-gray-50 disabled:opacity-40" title="Dotted Note">.</button>
                      <button onMouseDown={e => e.preventDefault()} onClick={() => toggleModifier('_T')} disabled={!activeBarInfo} className="text-[10px] font-bold border border-gray-200 rounded hover:bg-black hover:text-white py-1 bg-gray-50 disabled:opacity-40" title="Tie to Next">T</button>
                    </div>
                  </div>

                  <div className="flex flex-col pt-2 pb-2">
                    <div className="text-[9px] font-black text-center text-gray-500 py-1.5 uppercase tracking-widest mb-2">Notes</div>
                    <div className="flex flex-col gap-1.5 px-2">
                      {[ { label: 'W', slots: 1, icon: NoteIcons.Whole }, { label: 'H', slots: 2, icon: NoteIcons.Half }, { label: 'Q', slots: 4, icon: NoteIcons.Quarter }, { label: 'E', slots: 8, icon: NoteIcons.Eighth }].map(rh => (
                        <button key={rh.slots} onClick={() => applySubdivision(rh.slots)} disabled={!activeBarInfo} className="flex flex-col items-center justify-center py-1.5 bg-gray-50 border border-gray-200 hover:border-black hover:bg-black hover:text-white rounded transition-colors disabled:opacity-40">
                          <span className="flex items-center justify-center h-4"><rh.icon /></span><span className="text-[9px] font-black mt-0.5">{rh.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </aside>
              </>
            )}

            {/* Main Sheet Viewport */}
            <div 
              ref={containerRef} 
              className={`ccs-chart-scroll flex-1 w-full relative overflow-y-auto overflow-x-hidden scroll-smooth ${isGigMode ? (gigTheme === 'dark' ? 'bg-black text-white' : 'bg-gray-100 text-black') : 'bg-gray-200 text-black'}`} 
              onClick={() => {
                if (isGigMode) {
                  setGigControlsVisible(v => !v);
                } else {
                  setActiveBarInfo(null);
                }
              }}
            >
              <div style={{ width: isExporting ? '800px' : `${800 * scale}px`, height: isExporting ? 'auto' : `${totalCanvasHeight * scale}px`, margin: '0 auto', marginTop: isGigMode ? '0px' : (typeof window !== 'undefined' && window.innerWidth < 768 ? '4px' : '20px'), marginBottom: isGigMode ? '40px' : (showChordKeyboard ? '65vh' : '200px'), position: 'relative' }}>
                <div className="absolute top-0 left-0" style={{ width: '800px', transform: isExporting ? 'none' : `scale(${scale})`, transformOrigin: 'top left' }}>
                  <div className="flex flex-col" style={{ gap: `${PAGE_GAP}px` }}>
                    {pagesArray.map((page, pageIndex) => (
                      <div key={pageIndex} className={`a4-page-export ${sheetLook === 'book' ? 'ccs-book' : ''} shadow-2xl relative shrink-0 border border-gray-300`} style={{ ...(sheetFont !== 'auto' && CCS_FONTS[sheetFont] ? { '--ccs-font': CCS_FONTS[sheetFont].css, fontFamily: CCS_FONTS[sheetFont].css } : {}), width: '800px', height: `${PAGE_HEIGHT}px`, backgroundColor: isGigMode ? (gigTheme === 'dark' ? '#000000' : '#ffffff') : '#ffffff' }}>
                        
                        <svg className="absolute inset-0 w-full h-full pointer-events-none z-[45]" viewBox={`0 0 800 ${PAGE_HEIGHT}`}>
                            <g transform={`translate(0, -${pageIndex * (PAGE_HEIGHT + PAGE_GAP)})`}>
                                {(song.strokes || []).map((stroke, i) => {
                                    const strokeColor = isGigMode && gigTheme === 'dark' && (!stroke.color || stroke.color === '#000000' || stroke.color === '#000') ? '#e5e7eb' : (stroke.color || '#4b5563');
                                    if (stroke.points && stroke.points.length === 1) {
                                      return <circle key={i} cx={stroke.points[0].x} cy={stroke.points[0].y} r={(stroke.size || 3) / 2} fill={strokeColor} />;
                                    }
                                    return (
                                      <polyline key={i} points={(stroke.points || []).map(p => `${p.x},${p.y}`).join(' ')} fill="none" stroke={strokeColor} strokeWidth={stroke.size || 3} strokeLinecap="round" strokeLinejoin="round" />
                                    );
                                })}
                            </g>
                        </svg>

                        <div className="w-full h-full p-10 pb-16 flex flex-col relative z-10">
                          {page.items.map((item, itemIdx) => {
                            if (item.type === 'header') return (
                                <div key={itemIdx} data-cb="head" className={`mb-6 border-b-4 ${isGigMode ? (gigTheme === 'dark' ? 'border-gray-500' : 'border-black') : 'border-black'} pb-4 flex flex-col items-center justify-center w-full shrink-0 relative z-10`}>
                                  <input type="text" value={song.title} onChange={(e) => setSong(p=>({...p, title: e.target.value}))} style={{ fontSize: `${song.titleSize || 52}px`, lineHeight: 1.1 }} className={`w-full text-center font-black tracking-tighter outline-none mb-2 bg-transparent export-hide ${isGigMode && gigTheme === 'dark' ? 'text-white placeholder-gray-600' : 'text-black placeholder-gray-300'}`} placeholder="SONG TITLE" readOnly={isGigMode || isReadOnly}/>
                                  <div style={{ fontSize: `${song.titleSize || 52}px`, lineHeight: 1.1 }} className={`w-full text-center font-black tracking-tighter hidden export-show mb-2 ${isGigMode && gigTheme === 'dark' ? 'text-white' : 'text-black'}`}>{song.title || 'SONG TITLE'}</div>
                                  <input type="text" value={song.artist} onChange={(e) => setSong(p=>({...p, artist: e.target.value}))} style={{ fontSize: `${song.artistSize || 18}px`, lineHeight: 1.1 }} className={`w-full text-center font-bold outline-none tracking-widest bg-transparent export-hide ${isGigMode && gigTheme === 'dark' ? 'text-gray-300 placeholder-gray-500' : 'text-gray-700 placeholder-gray-400'}`} placeholder="ARTIST NAME" readOnly={isGigMode || isReadOnly}/>
                                  <div style={{ fontSize: `${song.artistSize || 18}px`, lineHeight: 1.1 }} className={`w-full text-center font-bold tracking-widest hidden export-show ${isGigMode && gigTheme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>{song.artist || 'ARTIST NAME'}</div>

                                  <div className={`flex justify-center items-center gap-4 mt-3 text-sm font-bold ${isGigMode ? (gigTheme === 'dark' ? 'text-gray-400' : 'text-gray-600') : 'text-gray-600'}`}>
                                      <div className="flex items-center gap-1">
                                          <span className="uppercase tracking-wider">Key:</span>
                                          <input type="text" value={song.key || ''} onChange={e => setSong(p => ({...p, key: e.target.value}))} className={`w-10 text-center bg-transparent border-b border-dashed ${isGigMode ? (gigTheme === 'dark' ? 'border-gray-600 text-white' : 'border-gray-300 text-black') : 'border-gray-300 text-black'} outline-none focus:border-black export-hide`} placeholder="C" readOnly={isGigMode || isReadOnly}/>
                                          <span className={`hidden export-show ${isGigMode && gigTheme === 'dark' ? 'text-white' : 'text-black'}`}>{song.key || 'C'}</span>
                                      </div>
                                      <div className="flex items-center gap-1">
                                          <span className="uppercase tracking-wider">Tempo:</span>
                                          <input type="text" value={song.tempo || ''} onChange={e => setSong(p => ({...p, tempo: e.target.value}))} className={`w-10 text-center bg-transparent border-b border-dashed ${isGigMode ? (gigTheme === 'dark' ? 'border-gray-600 text-white' : 'border-gray-300 text-black') : 'border-gray-300 text-black'} outline-none focus:border-black export-hide`} placeholder="120" readOnly={isGigMode || isReadOnly}/>
                                          <span className={`hidden export-show ${isGigMode && gigTheme === 'dark' ? 'text-white' : 'text-black'}`}>{song.tempo || '120'}</span>
                                      </div>
                                      {instr !== 'C' && (
                                          <div className="flex items-center gap-1">
                                              <span data-testid="instr-chip" className="uppercase tracking-wider bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full text-xs border border-amber-200 shadow-sm no-print">{CCS_INSTR[instr].short} view{song.key ? ' · ' + ccsTransposeKey(song.key, CCS_INSTR[instr].st - capo) : ''}</span>
                                              <span className={`hidden export-show uppercase tracking-wider ${isGigMode && gigTheme === 'dark' ? 'text-white' : 'text-black'}`}>{CCS_INSTR[instr].short} view</span>
                                          </div>
                                      )}
                                      {capo > 0 && (
                                          <div className="flex items-center gap-1">
                                              <span className="uppercase tracking-wider bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full text-xs border border-blue-200 shadow-sm no-print">Capo {capo}</span>
                                              <span className={`hidden export-show uppercase tracking-wider ${isGigMode && gigTheme === 'dark' ? 'text-white' : 'text-black'}`}>Capo {capo}</span>
                                          </div>
                                      )}
                                  </div>
                                </div>
                            );
                            if (item.type === 'section-header') return (
                                <div key={itemIdx} data-cb="sec" className="relative w-full shrink-0 z-10 mt-1 mb-1 flex items-center justify-between group/header"
                                    onContextMenu={e => { if (isGigMode || isReadOnly) return; e.preventDefault(); setSecMenu(item.section.id); }}
                                    onPointerDown={e => { if (isGigMode || isReadOnly || e.pointerType === 'mouse') return; const x = e.clientX, y = e.clientY; clearTimeout(secLp.current && secLp.current.t); secLp.current = { x, y, t: setTimeout(() => { try { document.activeElement && document.activeElement.blur(); } catch (er) {} setSecMenu(item.section.id); }, 520) }; }}
                                    onPointerMove={e => { const L = secLp.current; if (L && Math.hypot(e.clientX - L.x, e.clientY - L.y) > 10) { clearTimeout(L.t); secLp.current = null; } }}
                                    onPointerUp={() => { if (secLp.current) clearTimeout(secLp.current.t); secLp.current = null; }} onPointerCancel={() => { if (secLp.current) clearTimeout(secLp.current.t); secLp.current = null; }}>
                                    {(() => { const sc0 = item.section; const col = sc0.color || (secCol ? ccsSecColor(sc0.name, secPal) : ''); item.__col = col; return null; })()}
                                    <div className="flex items-center gap-2 w-full pr-4" style={item.__col ? { borderLeft: '6px solid ' + item.__col, paddingLeft: 8, color: item.__col } : undefined}>
                                        <input type="text" size={sheetLook === "book" ? Math.max(1, (item.section.name || "").length) : undefined} value={item.section.name} onChange={(e) => setSong(p=>({...p, sections: p.sections.map(s => s.id===item.section.id ? {...s, name: e.target.value} : s)}))} className={`font-black outline-none border-b-2 border-transparent focus:border-black transition-colors w-auto bg-transparent ${secCol ? 'placeholder-gray-500' : isGigMode && gigTheme === 'dark' ? 'text-white placeholder-gray-500' : 'text-black placeholder-gray-500'}`} style={{ fontSize: `${item.section.size || song.sectionTitleSize || 30}px`, color: item.__col ? 'inherit' : undefined, fontWeight: item.section.fmt && item.section.fmt.b === false ? 500 : undefined, fontStyle: item.section.fmt && item.section.fmt.i ? 'italic' : undefined, textDecoration: item.section.fmt && item.section.fmt.u ? 'underline' : undefined }} placeholder="SECTION NAME" readOnly={isGigMode || isReadOnly}/>
                                    </div>
                                    {!isGigMode && !isReadOnly && <button data-testid="sec-more" onClick={() => setSecMenu(item.section.id)} className="no-print flex-shrink-0 w-9 h-9 rounded-full text-gray-400 hover:text-gray-900 hover:bg-gray-100" title="Section settings: colour, size, move, duplicate, delete (or hold the name)" aria-label="Section settings"><i className="fas fa-ellipsis"></i></button>}
                                </div>
                            );
                            if (item.type === 'line') return <React.Fragment key={itemIdx}>{renderLine(item.section, item.secIdx, item.line, item.lineIdx, item.startingBarNumber)}</React.Fragment>;
                            if (item.type === 'add-line' && !isGigMode && !isReadOnly) return <button key={itemIdx} onClick={(e) => { e.stopPropagation(); setSong(p=>({...p, sections: p.sections.map(s=>s.id===item.section.id ? {...s, lines:[...s.lines, Array(s.lines.length>0?s.lines[s.lines.length-1].length:4).fill(null).map((_,i,arr)=>({leftBar:'|', rightBar:i===arr.length-1?'|':'', slots:['']}))]} : s)})) }} className="no-print w-full h-6 mt-0.5 bg-gray-50 hover:bg-gray-100 flex items-center justify-center text-[10px] text-gray-400 hover:text-black font-bold uppercase tracking-widest transition-colors rounded">+ Add Line</button>;
                            if (item.type === 'add-section' && !isGigMode && !isReadOnly) return <button key={itemIdx} onClick={handleAddSection} className="no-print mt-3 w-full py-2 border-2 border-dashed border-gray-300 text-gray-400 hover:border-black hover:text-black font-bold uppercase text-sm transition-colors">+ Add New Section</button>;
                            return null;
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  {stylusMode && freehandMode && !isGigMode && !isReadOnly && (
                     <canvas
                        ref={drawingCanvasRef} width={800} height={totalCanvasHeight} style={{ height: totalCanvasHeight, width: 800 }}
                        className="absolute top-0 left-0 touch-none cursor-crosshair z-[60]"
                        onPointerDown={startDrawing} onPointerMove={draw} onPointerUp={stopDrawing} onPointerCancel={stopDrawing}
                     />
                  )}
                </div>
              </div>
            </div>

            {/* Floating Pencil Tool Palette when Pencil Mode is Active */}
            {stylusMode && freehandMode && !isGigMode && !isReadOnly && (
              <div className="no-print fixed top-16 right-4 z-[65] bg-white/95 backdrop-blur-md border-2 border-black rounded-full shadow-2xl px-3 py-1.5 flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
                <span className="text-[10px] font-black uppercase text-blue-600 flex items-center gap-1">
                  <Icons.Pencil size={11} /> Pencil
                </span>
                <div className="w-px h-3.5 bg-gray-300"></div>
                {/* Pen sizes */}
                <div className="flex items-center gap-1">
                  <button onClick={() => setPenSize(2)} className={`w-5 h-5 flex items-center justify-center rounded-full transition-colors ${penSize===2 ? 'bg-gray-200 ring-2 ring-black' : 'hover:bg-gray-100'}`} title="Fine Line (2px)"><div className="w-1 h-1 bg-black rounded-full"></div></button>
                  <button onClick={() => setPenSize(4)} className={`w-5 h-5 flex items-center justify-center rounded-full transition-colors ${penSize===4 ? 'bg-gray-200 ring-2 ring-black' : 'hover:bg-gray-100'}`} title="Medium Line (4px)"><div className="w-1.5 h-1.5 bg-black rounded-full"></div></button>
                  <button onClick={() => setPenSize(6)} className={`w-5 h-5 flex items-center justify-center rounded-full transition-colors ${penSize===6 ? 'bg-gray-200 ring-2 ring-black' : 'hover:bg-gray-100'}`} title="Bold Line (6px)"><div className="w-2 h-2 bg-black rounded-full"></div></button>
                </div>
                <div className="w-px h-3.5 bg-gray-300"></div>
                {/* Pen colors */}
                <div className="flex items-center gap-1">
                  <button onClick={() => setPenColor('#000000')} className={`w-4 h-4 rounded-full transition-transform ${penColor==='#000000' ? 'ring-2 ring-blue-500 scale-110' : ''}`} title="Black Ink"><div className="w-full h-full bg-black rounded-full"></div></button>
                  <button onClick={() => setPenColor('#ef4444')} className={`w-4 h-4 rounded-full transition-transform ${penColor==='#ef4444' ? 'ring-2 ring-blue-500 scale-110' : ''}`} title="Red Ink"><div className="w-full h-full bg-red-500 rounded-full"></div></button>
                  <button onClick={() => setPenColor('#3b82f6')} className={`w-4 h-4 rounded-full transition-transform ${penColor==='#3b82f6' ? 'ring-2 ring-blue-500 scale-110' : ''}`} title="Blue Ink"><div className="w-full h-full bg-blue-500 rounded-full"></div></button>
                </div>
                <div className="w-px h-3.5 bg-gray-300"></div>
                {/* Clear Strokes */}
                <button onClick={() => { if(confirm('Clear all handwritten notes?')) { setSong(p => ({ ...p, strokes: [] })); showToast("Handwritten notes cleared"); } }} className="p-1 hover:bg-red-50 hover:text-red-600 text-gray-500 rounded transition-colors" title="Clear All Notes"><Icons.Trash size={12} /></button>
                {/* Close Pencil Mode */}
                <button onClick={() => { setStylusMode(false); setFreehandMode(false); showToast("Pencil Draw OFF"); }} className="p-1 hover:bg-gray-100 text-gray-500 rounded transition-colors" title="Done Drawing"><Icons.X size={12} /></button>
              </div>
            )}

            {/* Floating Quick Bar/Line Navigator (Item 4) */}

            {/* next: ChordCharter-style keypad */}
            {showChordKeyboard && !isGigMode && !isReadOnly && (
              <CcsKeypad song={song} info={activeBarInfo} history={kpHist} onClearHistory={() => { setKpHist([]); showToast('Chord history cleared'); }} onRemoveHistory={c => setKpHist(h => h.filter(x => x !== c))}
                fmt={c => ccsChordStyle(String(c).replace(/(_H|_S|_T|_P|\.)+$/, ''), chordStyle).replace(/#/g, '\u266f').replace(/([A-G])b/g, '$1\u266d')}
                onRoot={() => { if (keypadAutoAdvance && keypadPendingJump && keypadJumpTimerRef.current) { clearKeypadJumpTimer(); advanceToNextBar(activeBarInfoRef.current); return true; } return false; }}
                onSet={v => { let ci = activeBarInfoRef.current; if (!ci) { const fs = songRef.current.sections[0]; if (!fs || !fs.lines.length) return; ci = { secId: fs.id, lineIdx: 0, barIdx: 0, slotIdx: 0 }; setActiveBarInfo(ci); activeBarInfoRef.current = ci; } updateChord(ci.secId, ci.lineIdx, ci.barIdx, ci.slotIdx || 0, v); }}
                onAfterEdit={() => { if (keypadAutoAdvance && activeBarInfoRef.current) scheduleKeypadAutoJump(activeBarInfoRef.current); }}
                onNextSlot={() => { clearKeypadJumpTimer(); navigateSlot(1); }}
                onPrevSlot={() => { clearKeypadJumpTimer(); navigateSlot(-1); }}
                onNextBar={() => { clearKeypadJumpTimer(); advanceToNextBar(); }}
                onSplit={() => { clearKeypadJumpTimer(); addSlotAfter(); }}
                onMod={m => toggleModifier(m)}
                onClose={() => { clearKeypadJumpTimer(); setShowChordKeyboard(false); }}
                autoJump={keypadAutoAdvance} onAutoJump={() => setKeypadAutoAdvance(prev => { const n = !prev; if (!n) clearKeypadJumpTimer(); showToast(n ? `Auto jump on (${keypadAutoJumpDelay}s pause)` : 'Auto jump off'); return n; })}
                pending={keypadPendingJump} countdown={keypadCountdown} onJumpNow={triggerKeypadJumpNow} onStay={clearKeypadJumpTimer}
                jumpDelay={keypadAutoJumpDelay} onJumpDelay={n => changeKeypadAutoJumpDelay(n)} midiOn={midiEnabled} onMidi={() => toolActs.midi()} onOpenSettings={() => setShowSettings(true)} />
            )}
          </div>

          {/* Floating On-Screen Keyboard Toggle Pill for Touch Screens */}
          {!isGigMode && !showChordKeyboard && !isReadOnly && (
            <button 
              onClick={() => setShowChordKeyboard(true)}
              data-ui="fab-right" className="no-print fixed bottom-6 right-6 z-40 bg-blue-600 hover:bg-blue-700 text-white p-3 rounded-full shadow-2xl active:scale-95 transition-transform flex items-center gap-2 font-bold text-xs"
              title="Open Chord Keyboard"
            >
              <Icons.Keyboard size={18} />
              <span className="hidden sm:inline">Chords</span>
            </button>
          )}

          {/* Toast Notification Pill */}
          {viewOnly && !isGigMode && (
            <div data-testid="view-banner" className="no-print fixed bottom-4 left-1/2 -translate-x-1/2 z-[70] w-[min(32rem,calc(100vw-1.5rem))] bg-amber-50 border border-amber-300 text-amber-950 rounded-2xl shadow-xl px-3 py-2 flex items-center gap-2 text-xs font-bold">
              <i className="fas fa-eye"></i><span className="flex-1 leading-tight">Shared chart · view only<span className="block font-normal text-[11px] text-amber-900/80">Transpose, print or play it in Gig mode.</span></span>
              <button data-testid="view-copy" onClick={editViewCopy} className="px-2.5 py-1.5 bg-black text-white rounded-lg uppercase">Edit a copy</button>
              <button data-testid="view-leave" onClick={leaveView} className="px-2 py-1.5 bg-white border border-amber-300 rounded-lg">My charts</button>
            </div>
          )}
          {toastMessage && (
            <div className={`no-print fixed ${showChordKeyboard ? 'top-16' : 'bottom-6'} left-1/2 -translate-x-1/2 pointer-events-none bg-gray-900/90 backdrop-blur-md text-white px-4 py-2 rounded-full shadow-2xl text-xs font-bold tracking-wider z-[80] animate-in fade-in slide-in-from-bottom-2 border border-white/10`}>
              {toastMessage}
            </div>
          )}

          {showLiveBandModal && <ShareModal onClose={() => setShowLiveBandModal(false)} user={user} cloudId={cloudId} meta={cloud.meta} songTitle={song.title} hasCloud={!!cloudId} onMakeCloud={makeCloudFromCurrent} showToast={showToast} getSong={() => songRef.current} />}
          {showHistory && cloudId && <HistoryModal onClose={() => setShowHistory(false)} list={versions} canRestore={!isReadOnly} onRestore={restoreVersion} />}
          {showNotes && <NotesPanel onClose={() => setShowNotes(false)} bars={bars} activeBid={activeBid} comments={comments} priv={priv} user={user || { uid: 'guest' }} hasCloud={!!cloudId && !!user} role={cloud.role} onJump={jumpToBar} signedIn={!!user} />}
          {cloudId && cloud.status === 'loading' && <div className="no-print fixed inset-0 z-[80] bg-white/90"><Splash text="Opening song…" /></div>}

          {showPagesModal && (
            <div className="fixed inset-0 bg-black/60 z-[75] flex items-center justify-center p-4">
              <div className="bg-white p-6 rounded shadow-2xl w-full max-w-lg flex flex-col border-4 border-black max-h-[85vh]">
                <div className="flex justify-between items-center mb-4 border-b-2 border-black pb-2">
                  <h3 className="text-base font-black uppercase flex items-center gap-2">
                    <Icons.FileAlt /> Pages Menu ({pagesArray.length} Pages)
                  </h3>
                  <button onClick={() => setShowPagesModal(false)} className="p-1 hover:bg-gray-100 rounded"><Icons.X /></button>
                </div>

                <p className="text-xs text-gray-500 mb-3">
                  Reorder, add, or remove pages. Each page automatically wraps sections and lines based on your layout density.
                </p>

                {/* Page Cards List */}
                <div className="flex-1 overflow-y-auto flex flex-col gap-2.5 pr-1 mb-4">
                  {pagesArray.map((pg, pIdx) => {
                    const secNames = Object.values(pg.sectionMap).map(s => s.name).join(', ') || 'Song Content';
                    const lineCount = Object.values(pg.sectionMap).reduce((acc, s) => acc + s.lines.length, 0);

                    return (
                      <div key={pIdx} className="border-2 border-gray-200 rounded p-3 hover:border-black transition-colors flex items-center justify-between bg-gray-50">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-black text-white rounded font-black text-sm flex items-center justify-center shrink-0">
                            P{pIdx + 1}
                          </div>
                          <div>
                            <div className="text-xs font-black uppercase text-gray-800">{secNames}</div>
                            <div className="text-[10px] text-gray-500">{lineCount} lines on this page</div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <button onClick={() => scrollToPage(pIdx)} className="px-2 py-1 bg-blue-100 hover:bg-blue-200 text-blue-800 rounded text-[10px] font-bold uppercase transition-colors" title="Jump to this page">
                            View
                          </button>
                          <button onClick={() => movePage(pIdx, -1)} disabled={pIdx === 0} className="p-1.5 hover:bg-gray-200 rounded text-gray-700 disabled:opacity-20 transition-colors" title="Move Page Up">
                            <Icons.ArrowUp size={12} />
                          </button>
                          <button onClick={() => movePage(pIdx, 1)} disabled={pIdx === pagesArray.length - 1} className="p-1.5 hover:bg-gray-200 rounded text-gray-700 disabled:opacity-20 transition-colors" title="Move Page Down">
                            <Icons.ArrowDown size={12} />
                          </button>
                          <button onClick={() => removePage(pIdx)} disabled={pagesArray.length <= 1} className="p-1.5 hover:bg-red-100 text-red-600 rounded disabled:opacity-20 transition-colors" title="Remove Page">
                            <Icons.Trash size={12} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Bottom Actions */}
                <div className="flex gap-2 border-t border-gray-200 pt-3">
                  <button onClick={addPage} className="flex-1 py-2.5 bg-black hover:bg-gray-800 text-white font-black text-xs uppercase tracking-widest rounded transition-colors flex items-center justify-center gap-1.5">
                    <Icons.Plus size={12} /> Add Blank Page
                  </button>
                  <button onClick={() => {
                    setSong(prev => ({
                      ...prev,
                      sections: prev.sections.map(s => ({
                        ...s,
                        lines: s.lines.map(l => l.map(b => ({ ...b, pageBreak: false })))
                      }))
                    }));
                    showToast("Manual page breaks reset");
                  }} className="px-3 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs uppercase rounded transition-colors" title="Clear all manual page breaks">
                    Reset Breaks
                  </button>
                </div>
              </div>
            </div>
          )}

          {!isExporting && <CcsTour />}
          {!isExporting && pdfChoice && <PdfChoiceModal files={pdfChoice.files} onAsIs={() => pdfAsIs(pdfChoice.files, false)} onBoth={() => pdfAsIs(pdfChoice.files, true)} onConvert={() => { const f = pdfChoice.files; setPdfChoice(null); runConvert(f); }} onCancel={() => setPdfChoice(null)} />}
          {!isExporting && pdfLibOpen && <PdfLibrary signedIn={!!user} onToast={showToast} onClose={() => setPdfLibOpen(false)} onOpen={r => { setPdfView({ recId: r.id, key: 'lib:' + r.id, title: (r.meta && r.meta.title) || r.name }); }} onCreateSong={createPdfSong} />}
          {!isExporting && pdfView && (() => { const nv = slNavRef.current || {}; const fs = pdfView.fromSong; return <PdfReader key={pdfView.key} recId={pdfView.recId} from={pdfView.from} to={pdfView.to} title={pdfView.title} onClose={() => setPdfView(null)} onPrev={fs && nv.prev && nv.go ? () => nv.go(nv.prev.songId) : null} onNext={fs && nv.next && nv.go ? () => nv.go(nv.next.songId) : null} />; })()}
          {!isExporting && !pdfView && song.pdfRef && <button data-testid="pdf-open-chip" onClick={() => setPdfView({ recId: song.pdfRef.id, from: song.pdfRef.from, to: song.pdfRef.to, title: song.title, key: 's:' + (cloudId || song.id) + ':' + song.pdfRef.id + ':' + (song.pdfRef.from || 1), fromSong: true })} className="fixed left-1/2 -translate-x-1/2 z-[120] px-4 py-2.5 rounded-full bg-black text-white text-xs font-black uppercase shadow-xl flex items-center gap-2" style={{ bottom: 'calc(80px + var(--ccs-dock, 0px))' }}><i className="fas fa-file-pdf"></i> Open PDF</button>}
          {!isExporting && <PracticePlayer song={song} setSong={setSong} readOnly={isReadOnly} open={audioOpen} setOpen={setAudioOpen} />}
          {bulk && <BulkImportModal initial={bulk.entries} user={user} fresh={getFreshSong} onClose={() => setBulk(null)} onSave={saveBulk} />}
          {pdfState && <PdfImportModal state={pdfState} onClose={() => setPdfState(null)} onImport={applyPdfImport} onAi={aiRead} />}
          {pdfRef && !isExporting && <PdfRefPanel pages={pdfRef.pages} name={pdfRef.name} onClose={() => setPdfRef(null)} />}
          {/* Text Auto-Import Modal */}
          {showImportModal && (
              <div className="fixed inset-0 bg-black/60 z-[70] flex items-center justify-center p-4">
                  <div className="bg-white p-6 rounded shadow-2xl w-full max-w-2xl flex flex-col h-[80vh]">
                      <div className="flex justify-between items-center mb-4"><h3 className="font-black uppercase">Text Auto-Import</h3><button onClick={()=>setShowImportModal(false)}><Icons.X/></button></div>
                      <p className="text-xs text-gray-500 mb-2">Paste raw text chords (e.g. from Ultimate Guitar), or an iReal Pro link (irealb://…) for one song or a whole playlist. We'll auto-detect chords and place them in 4/4 grids.</p>
                      <textarea value={importText} onChange={e=>setImportText(e.target.value)} className="flex-1 w-full border border-gray-300 p-2 font-mono text-sm outline-none focus:border-blue-500 mb-4" placeholder="[Verse 1]\nC   G   Am   F..."></textarea>
                      <button onClick={handleTextImport} className="w-full py-3 bg-black text-white font-bold uppercase rounded">Parse & Import Chords</button>
                  </div>
              </div>
          )}

          {showSetlists && user && <SetlistsModal onClose={() => { setShowSetlists(false); setSlStart(null); }} user={user} setlists={slLists} activeId={setlistId} onActivate={setSetlistId} startId={slStart} onPerform={performSetlist} onOpenSong={id => { setShowSetlists(false); openCloudSong(id); }} librarySongs={ccs.lib.songs} currentSong={cloudId ? (() => { const x = ccs.lib.songs.find(q => q.id === cloudId); return x || { id: cloudId, title: song.title, artist: song.artist, key: song.key, tempo: song.tempo }; })() : null} onToast={showToast} onError={m => setDialog({ type: 'alert', message: m })} />}
          {showExport && <ExportModal song={song} onClose={() => setShowExport(false)} onJSON={() => { setShowExport(false); saveJSON(); }} onToast={showToast} onError={m => setDialog({ type: 'alert', message: m })} />}
          {!isExporting && <StageTools tempo={song.tempo} onTempo={v => setSong(p => ({ ...p, tempo: v }))} canEdit={!isReadOnly} timeSig={song.timeSignature} getScrollEl={() => containerRef.current} gig={isGigMode} dark={isGigMode && gigTheme === 'dark'} />}
          {showSetlistModal && <LibraryModal onClose={() => setShowSetlistModal(false)} lib={ccs.lib} user={user} localSongs={localLib} currentCloudId={cloudId}
            onOpenCloud={openCloudSong} onOpenLocal={openLocalSong} onNew={newSong} onImport={() => { setShowSetlistModal(false); fileInputRef.current?.click(); }}
            onSaveCurrent={async () => { try { await makeCloudFromCurrent(); } catch (e) { setDialog({ type: 'alert', message: friendlyError(e) }); } }} canSaveCurrent={!cloudId}
            onDeleteCloud={deleteCloudSong} onLeave={leaveCloudSong} onDuplicate={duplicateCloud} onShare={async (id) => { await openCloudSong(id); setShowLiveBandModal(true); }}
            onAcceptInvite={acceptInvite} onDeclineInvite={declineInvite} onGig={() => { setIsGigMode(true); setShowSetlistModal(false); setShowTools(false); }}
            onDeleteLocal={(e) => setDialog({ type: 'confirm', message: `Delete “${e.title || 'Untitled'}” from this device?`, onConfirm: () => { const rest = ccsReadLocalLib().filter(x => x.localId !== e.localId); ccsWriteLocalLib(rest); setLocalLib(rest); } })}
            onUploadLocal={async (e) => { try { await ccsOps.create(user, e.song); const rest = ccsReadLocalLib().filter(x => x.localId !== e.localId); ccsWriteLocalLib(rest); setLocalLib(rest); showToast('Moved to your cloud library'); } catch (er) { setDialog({ type: 'alert', message: friendlyError(er) }); } }} />}
          {/* Bar Layout & Options Modal (with Copy/Cut/Paste/Move) */}
          {tsPop && (() => { const sc = song.sections.find(x => x.id === tsPop.secId); const b = sc && sc.lines[tsPop.lineIdx] && sc.lines[tsPop.lineIdx][tsPop.barIdx]; if (!b) return null; return <CcsTsPop key={tsPop.secId + ':' + tsPop.lineIdx + ':' + tsPop.barIdx} at={tsPop} value={b.timeSignature || ''} onSet={v => patchBar(tsPop.secId, tsPop.lineIdx, tsPop.barIdx, { timeSignature: v })} onClose={() => setTsPop(null)} />; })()}

          {secMenu && (() => { const idx = song.sections.findIndex(x => x.id === secMenu); const sc = song.sections[idx]; if (!sc) return null;
            const patch = f => setSong(p => ({ ...p, sections: p.sections.map(x => { if (x.id !== secMenu) return x; const n = { ...x, ...f }; Object.keys(f).forEach(k => { if (f[k] === '' || f[k] == null) delete n[k]; }); return n; }) }));
            return <CcsSecMenu key={secMenu} sec={sc} auto={secCol} defSize={song.sectionTitleSize || 30} onPatch={patch} canUp={idx > 0} canDown={idx < song.sections.length - 1} onMove={d => moveSection(secMenu, d)} onDup={() => { duplicateSection(secMenu); setSecMenu(null); }} onDel={() => { setSong(p => ({ ...p, sections: p.sections.filter(x => x.id !== secMenu) })); setSecMenu(null); }} onClose={() => setSecMenu(null)} />; })()}
          {barMenu && (() => { const sc = song.sections.find(x => x.id === barMenu.secId); const bar = sc && sc.lines[barMenu.lineIdx] && sc.lines[barMenu.lineIdx][barMenu.barIdx]; if (!bar) return null; const m = barMenu;
            const ops = { patch: f => patchBar(m.secId, m.lineIdx, m.barIdx, f), copy: () => copyBar(m.secId, m.lineIdx, m.barIdx), cut: () => cutBar(m.secId, m.lineIdx, m.barIdx), paste: mode => pasteBar(m.secId, m.lineIdx, m.barIdx, mode), move: d => { moveBar(m.secId, m.lineIdx, m.barIdx, d); setBarMenu(b => b ? { ...b, barIdx: Math.max(0, b.barIdx + (d < 0 ? -1 : 1)) } : b); }, insert: after => insertBarAt(m.secId, m.lineIdx, m.barIdx, after), del: () => deleteBarAt(m.secId, m.lineIdx, m.barIdx), more: () => setEditingBarProps({ secId: m.secId, lineIdx: m.lineIdx, barIdx: m.barIdx, data: bar }), newRow: () => splitLineAt(m.secId, m.lineIdx, m.barIdx), joinUp: () => joinLineUp(m.secId, m.lineIdx),
                lineUp: () => { moveLine(m.secId, m.lineIdx, -1); setBarMenu(b => b ? { ...b, lineIdx: Math.max(0, b.lineIdx - 1) } : b); }, lineDown: () => { moveLine(m.secId, m.lineIdx, 1); setBarMenu(b => b ? { ...b, lineIdx: b.lineIdx + 1 } : b); }, lineCopy: () => copyLine(m.secId, m.lineIdx), lineCut: () => cutLine(m.secId, m.lineIdx), linePaste: () => pasteLine(m.secId, m.lineIdx, 'after'),
                lineLater: () => setSong(p => ({ ...p, sections: p.sections.map(x => x.id === m.secId ? { ...x, lines: x.lines.map((l, i) => i === m.lineIdx ? l.map((b, bi) => bi === 0 ? { ...b, lead: Math.round(((b.lead || 0) + 1) * 4) / 4 } : b) : l) } : x) })),
                lineEarlier: () => setSong(p => ({ ...p, sections: p.sections.map(x => x.id === m.secId ? { ...x, lines: x.lines.map((l, i) => i === m.lineIdx ? l.map((b, bi) => { if (bi !== 0) return b; const nb = { ...b }; const v = Math.max(0, (b.lead || 0) - 1); if (v > 0.01) nb.lead = v; else delete nb.lead; return nb; }) : l) } : x) })),
                lineFill: () => setSong(p => ({ ...p, sections: p.sections.map(x => x.id === m.secId ? { ...x, lines: x.lines.map((l, i) => i === m.lineIdx ? l.map(b => { const nb = { ...b }; delete nb.lead; delete nb.tail; return nb; }) : l) } : x) })),
                lineEqual: () => setSong(p => ({ ...p, sections: p.sections.map(x => x.id === m.secId ? { ...x, lines: x.lines.map((l, i) => i === m.lineIdx ? l.map(b => { const nb = { ...b }; delete nb.w; return nb; }) : l) } : x) })),
                lineAddBar: () => setSong(p => ({ ...p, sections: p.sections.map(x => x.id === m.secId ? { ...x, lines: x.lines.map((l, i) => i === m.lineIdx ? ccsFixEnds([...l, { leftBar: '|', rightBar: '|', slots: [''] }]) : l) } : x) })),
                lineBreak: () => togglePageBreak(m.secId, m.lineIdx), lineDel: () => setSong(p => ({ ...p, sections: p.sections.map(x => x.id === m.secId ? { ...x, lines: x.lines.filter((_, i) => i !== m.lineIdx) } : x) })) };
            return <CcsBarMenu key={m.secId + ':' + m.lineIdx + ':' + m.barIdx} m={m} bar={bar} pos={(() => { let ln = 0, bn = 0; for (const x of song.sections) { if (x.id === m.secId) { for (let l = 0; l < m.lineIdx; l++) bn += (x.lines[l] || []).length; ln += m.lineIdx; break; } ln += x.lines.length; x.lines.forEach(l => { bn += l.length; }); } return { name: sc.name || '', line: ln + 1, bar: bn + m.barIdx + 1 }; })()} lineLen={sc.lines[m.lineIdx].length} canJoin={m.barIdx === 0 && m.lineIdx > 0} lineCount={sc.lines.length} hasLineClip={!!lineClipboard} pageBreak={!!(sc.lines[m.lineIdx][0] && sc.lines[m.lineIdx][0].pageBreak)} hasClip={!!barClipboard} ops={ops} gFmt={chordFmt} lineLead={(sc.lines[m.lineIdx][0] || {}).lead || 0} lineTail={(sc.lines[m.lineIdx][sc.lines[m.lineIdx].length - 1] || {}).tail || 0} onClose={() => setBarMenu(null)} />; })()}

          {/* Preferences Settings Modal */}
          {showSettings && (() => {
            const { Row, Seg, Num, Sel, Tog, Card } = CCS_SET_UI;
            const POS = [['low', 'Low'], ['line', 'On line'], ['raised', 'Raised']];
            const NAV = [['chords', 'Chords'], ['text', 'Chord text'], ['sheet', 'Sheet & fonts'], ['page', 'Page'], ['keypad', 'Keypad'], ['about', 'App']];
            const preset = Object.keys(CCS_CTEXT_PRESETS).find(k => JSON.stringify(CCS_CTEXT_PRESETS[k]) === JSON.stringify({ ...CCS_CTEXT_PRESETS.classic, ...ctext }));
            return (
            <div data-testid="settings-modal" className="no-print fixed inset-0 bg-black/50 z-[70] flex items-end sm:items-center justify-center sm:p-4" onPointerDown={e => { if (e.target === e.currentTarget) setShowSettings(false); }}>
              <div className="bg-gray-50 w-full sm:max-w-2xl h-[94vh] sm:h-[90vh] sm:rounded-2xl rounded-t-2xl shadow-2xl flex flex-col overflow-hidden">
                <div className="bg-white border-b border-gray-200">
                  <div className="flex items-center justify-between px-4 pt-3 pb-2">
                    <div><h3 className="font-black text-base">Settings</h3><p className="text-[11px] text-gray-500">How charts look and how the app behaves. <span className="text-blue-700 font-bold">This song</span> settings travel with the song.</p></div>
                    <button data-testid="settings-close" onClick={() => setShowSettings(false)} className="px-3 py-1.5 rounded-lg bg-gray-900 text-white text-xs font-black">Done</button>
                  </div>
                  <div className="flex gap-1 overflow-x-auto no-scrollbar px-3 pb-2">{NAV.map(([k, l]) => <button key={k} onClick={() => { const el = document.getElementById('set-' + k); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className="shrink-0 px-3 py-1 rounded-full bg-gray-100 hover:bg-gray-200 text-[12px] font-bold text-gray-700">{l}</button>)}</div>
                </div>
                <div className="overflow-y-auto p-3 space-y-3">
                  <Card id="chords" icon="music" title="Chords">
                    <Row label="Chord symbols" hint="How chord types are written. Your chords are not changed." scope="device"><Sel tid="cstyle-select" value={chordStyle} onChange={setChordStyle} opts={[['std', 'Cmaj7 Cm7'], ['clean', 'C△7 Cm7 Cø7'], ['book', 'C△7 C−7 (Real Book)'], ['jazz', 'CΔ7 C-7'], ['words', 'Cmaj7 Cmin7']]} /></Row>
                    <Row label="Show chords as" hint="Letters, numbers or syllables" scope="device"><Sel tid="notation-select" value={displayMode} onChange={setDisplayMode} opts={CCS_NOTATIONS.map(n => [n[0], n[2]])} /></Row>
                    <Row label="Chord text style" hint="For all chords. One bar can differ: ••• → Text style." scope="device"><span className="flex gap-1">{[['b', 'B', 'font-black'], ['i', 'I', 'italic font-serif'], ['u', 'U', 'underline']].map(([k, l, c]) => <button key={k} data-testid={'cfmt-' + k} aria-pressed={!!chordFmt[k]} onClick={() => setChordFmt({ ...chordFmt, [k]: !chordFmt[k] })} className={'w-9 h-9 rounded-lg border text-sm ' + c + ' ' + (chordFmt[k] ? 'bg-gray-900 text-white border-gray-900' : 'bg-white border-gray-300 text-gray-700')}>{l}</button>)}</span></Row>
                    <Row label="Simplify chords" hint="Show 13ths and 9ths as plain 7ths (EZ)"><Tog tid="ez-toggle" on={simplifyMode} onChange={setSimplifyMode} /></Row>
                    <Row label="Instrument" hint="Shows chords for transposing instruments" scope="device"><Sel tid="instr-select" value={instr} onChange={setInstr} opts={Object.keys(CCS_INSTR).map(k => [k, CCS_INSTR[k].label])} /></Row>
                    <Row label="Capo" hint="Shows the shapes to play with a capo"><Sel tid="capo-select" value={String(capo)} onChange={v => setCapo(Number(v))} opts={[['0', 'None'], ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(n => [String(n), 'Fret ' + n])]} /></Row>
                    <Row label="Transpose the song" hint="Moves every chord and the key. This changes the song." scope="song"><button onClick={() => handleGlobalTranspose(-1)} className="w-8 h-8 rounded-lg border border-gray-300 bg-white font-black hover:bg-gray-100" aria-label="Down a semitone">−</button><span className="w-10 text-center font-black">{song.key.replace(/#/g, '♯').replace(/b/g, '♭')}</span><button onClick={() => handleGlobalTranspose(1)} className="w-8 h-8 rounded-lg border border-gray-300 bg-white font-black hover:bg-gray-100" aria-label="Up a semitone">+</button></Row>
                  </Card>

                  <Card id="text" icon="font" title="Chord text">
                    <div data-testid="ctext-preview" className="my-2 rounded-lg border border-gray-200 bg-white px-3 py-2 flex items-end gap-6 overflow-x-auto" style={sheetFont !== 'auto' && CCS_FONTS[sheetFont] ? { fontFamily: CCS_FONTS[sheetFont].css } : undefined}>
                      {['Bbm7', 'Csus4', 'Ebmaj7', 'F#m7b5', 'G7b9/B'].map(c => <span key={c} className={'shrink-0 h-14 flex items-center ' + (sheetLook === 'book' ? 'ccs-book' : '')}>{formatAndRenderChord(c, 1, 8)}</span>)}
                    </div>
                    <Row label="Start from" hint="A preset, then fine-tune below" scope="device"><Seg tid="ctext-preset" value={preset || ''} onChange={k => setCtext({ ...CCS_CTEXT_PRESETS[k] })} opts={[['classic', 'Classic'], ['balanced', 'Balanced'], ['matched', 'Even'], ['book', 'Book']]} /></Row>
                    <Row label="Main chord letter" hint="C, D, E… (px)"><Num tid="ct-root" value={ctext.root} min={16} max={48} onChange={v => setCtext({ root: v })} /></Row>
                    <Row label="Flat / sharp" hint="The ♭ or ♯ after the letter"><Num tid="ct-acc" value={ctext.acc} min={8} max={48} onChange={v => setCtext({ acc: v })} /><Seg tid="ct-accpos" value={ctext.accPos} onChange={v => setCtext({ accPos: v })} opts={POS} /></Row>
                    <Row label="Chord type letters" hint="m, maj, sus, add, dim, aug"><Num tid="ct-ten" value={ctext.tension} min={8} max={40} onChange={v => setCtext({ tension: v })} /><Seg tid="ct-tenpos" value={ctext.tenPos} onChange={v => setCtext({ tenPos: v })} opts={POS} /></Row>
                    <Row label="Numbers" hint="7, 9, 11, 13, ♭5, ♯9…"><Num tid="ct-num" value={ctext.number} min={8} max={40} onChange={v => setCtext({ number: v })} /><Seg tid="ct-numpos" value={ctext.numPos} onChange={v => setCtext({ numPos: v })} opts={POS} /></Row>
                    <Row label="Bass note" hint="The note after the slash, as in G/B"><Num tid="ct-bass" value={ctext.bass} min={10} max={44} onChange={v => setCtext({ bass: v })} /></Row>
                    <p className="text-[11px] text-gray-500 py-2">Sizes are for bars with one or two chords on a roomy page. Busy bars and denser pages shrink everything by the same amount.</p>
                  </Card>

                  <Card id="sheet" icon="file-image" title="Sheet & fonts">
                    <Row label="Sheet look" hint="Standard or a handwritten Real Book page" scope="device"><Seg tid="look" value={sheetLook} onChange={setSheetLook} opts={[['standard', 'Standard'], ['book', 'Real Book']]} /></Row>
                    <Row label="Font" hint="For chords, title and section names" scope="device"><Sel tid="font-select" value={sheetFont} onChange={setSheetFont} opts={Object.keys(CCS_FONTS).map(k => [k, CCS_FONTS[k].label])} /></Row>
                    <Row label="Song title size" scope="song"><Num tid="sz-title" value={song.titleSize || 52} min={20} max={96} step={2} onChange={v => setSong(p => ({ ...p, titleSize: v }))} /></Row>
                    <Row label="Artist size" scope="song"><Num tid="sz-artist" value={song.artistSize || 18} min={10} max={40} onChange={v => setSong(p => ({ ...p, artistSize: v }))} /></Row>
                    <Row label="Section name size" scope="song"><Num tid="sz-sec" value={song.sectionTitleSize || 30} min={14} max={60} step={2} onChange={v => setSong(p => ({ ...p, sectionTitleSize: v }))} /></Row>
                    <Row label="Bar numbers" scope="device"><Seg tid="barnums" value={barNums} onChange={setBarNums} opts={[['line', 'Line start'], ['all', 'Every bar'], ['off', 'Off']]} /></Row>
                    <Row label="Section colours" hint="Colour section names by type" scope="device"><Tog tid="seccol-toggle" on={secCol} onChange={setSecCol} /></Row>
                    {secCol && <div data-testid="sec-palette" className="pb-2">{CCS_SEC_TYPES.map(([k, l]) => <div key={k} className="flex items-center gap-2 py-1.5"><span className="w-28 shrink-0 text-[12px] font-bold" style={{ color: secPal[k] }}>{l}</span><div className="flex flex-wrap gap-1">{CCS_SWATCHES.map(c => <button key={c} data-swatch={k + c} onClick={() => setSecPal(k, c)} aria-label={l + ' colour'} className={'w-6 h-6 rounded-full border-2 ' + (secPal[k] === c ? 'border-gray-900 scale-110' : 'border-white shadow')} style={{ background: c }}></button>)}</div></div>)}</div>}
                  </Card>

                  <Card id="page" icon="table-cells" title="Page & layout">
                    <Row label="Space between lines" hint="More space makes bars easier to tap" scope="device"><Seg tid="linegap" value={lineGap} onChange={setLineGap} opts={[['normal', 'Normal'], ['more', 'More'], ['most', 'Most']]} /></Row>
                    <Row label="Lines per page" hint="Fewer lines = bigger chords" scope="song"><Seg tid="density" value={String(song.linesPerPage || 8)} onChange={v => setSong(p => ({ ...p, linesPerPage: Number(v) }))} opts={[['8', '8 roomy'], ['12', '12'], ['16', '16 dense']]} /></Row>
                    <Row label="Bars per line" hint="New lines start after this many bars" scope="song"><Seg tid="bpl" value={String(song.barsPerLine || 4)} onChange={v => setSong(p => ({ ...p, barsPerLine: Number(v) }))} opts={[['2', '2'], ['4', '4'], ['6', '6'], ['8', '8']]} /></Row>
                    {/* the old Bars & meter sidebar is retired: everything in it is in the keypad, the bar menu and Page & layout */}
                    <Row label="Gig mode colours" scope="device"><Seg tid="gigtheme" value={gigTheme} onChange={v => { setGigTheme(v); try { localStorage.setItem('ccs_gig_theme', v); } catch (e) {} }} opts={[['light', 'Light'], ['dark', 'Dark']]} /></Row>
                  </Card>

                  <Card id="keypad" icon="keyboard" title="Keypad & typing">
                    <Row label="Keyboard shortcuts" hint={'For a Mac, PC or iPad keyboard: save, copy and paste bars and lines, transpose, capo, hold, tie, push and more. ' + (CCS_IS_MAC ? '⌘/' : 'Ctrl+/') + ' shows the list anywhere.'}><button data-testid="open-shortcuts" onClick={() => setShowKeys(true)} className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-xs font-bold"><i className="fas fa-keyboard mr-1"></i>Show list</button></Row>
                    <Row label="Show all chord types" hint="Keep the keypad's More row open. The keypad also remembers your last choice." scope="device"><Tog tid="kpmore-toggle" on={(() => { try { return localStorage.getItem('ccs_kp_more') !== '0'; } catch (e) { return true; } })()} onChange={v => { try { localStorage.setItem('ccs_kp_more', v ? '1' : '0'); } catch (e) {} setDialog(d => d); showToast(v ? 'Keypad opens with all chord types' : 'Keypad opens with the short list'); }} /></Row>
                    <div className="py-2 border-b border-gray-100"><div className="flex items-baseline gap-2"><span className="text-[13px] font-bold text-gray-900">Keypad colours</span><span className="text-[10px] font-bold uppercase text-gray-400">this device</span></div><CcsKpThemePicker value={kpTheme} onChange={v => { setKpThemeS(v); try { localStorage.setItem('ccs_kp_theme', v); } catch (e) {} window.dispatchEvent(new Event('ccs-kptheme')); }} /></div>
                    <Row label="Auto jump to next bar" hint="After a short pause on the keypad" scope="device"><Tog tid="autojump-toggle" on={keypadAutoAdvance} onChange={setKeypadAutoAdvance} /></Row>
                    {keypadAutoAdvance && <Row label="Pause before jumping"><Seg tid="jumpdelay" value={String(keypadAutoJumpDelay)} onChange={v => changeKeypadAutoJumpDelay(Number(v))} opts={[['1', '1 s'], ['2', '2 s'], ['3', '3 s']]} /></Row>}
                    <Row label="MIDI input" hint="Play chords on a connected keyboard"><Tog tid="midi-toggle" on={midiEnabled} onChange={() => toolActs.midi()} /></Row>
                    <p className="text-[11px] text-gray-500 py-2">Typing: Space adds another chord to the bar, Tab goes to the next bar, Shift+Tab goes back, Enter moves to the next chord.</p>
                  </Card>

                  <Card id="about" icon="circle-info" title="App">
                    <CcsSyncRow user={user} Row={Row} />
                    <Row label="App colours" hint="Dark works well on stage and at night. Exports always print on white." scope="device"><Seg tid="uitheme" value={uiTheme} onChange={setUiTheme} opts={[['light', 'Light'], ['dark', 'Dark'], ['auto', 'Match device']]} /></Row>
                    <Row label="Quick tour" hint="One-minute walk through the main features"><button onClick={() => { setShowSettings(false); ccsOpenTour(); }} className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-xs font-bold">Start</button></Row>
                    <Row label="About Chord Chart Studio" hint={'Version ' + CCS_APP_VERSION}><button onClick={() => { setShowSettings(false); setShowAbout(true); }} className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-xs font-bold">Open</button></Row>
                  </Card>
                </div>
              </div>
            </div>);
          })()}

          {/* About Modal */}
          {showAbout && (
            <div className="fixed inset-0 bg-black/60 z-[70] flex items-center justify-center p-4">
                <div className="bg-white p-6 rounded shadow-2xl w-full max-w-sm flex flex-col border-4 border-black text-center relative">
                    <button onClick={()=>setShowAbout(false)} className="absolute top-4 right-4 p-1 hover:bg-gray-200 rounded"><Icons.X/></button>
                    <img src="chordchartstudio_logo_concept_1790526518580.jpg" alt="Chord Chart Studio Logo" className="w-24 h-24 object-contain mx-auto mb-4 rounded-md shadow-sm" />
                    <h3 className="font-black uppercase text-xl mb-1">Chord Chart Studio</h3>
                    <h4 className="font-bold text-blue-500 tracking-widest uppercase text-xs mb-4">Direct Edition</h4>
                    <p className="text-xs text-gray-600 mb-6 leading-relaxed">
                        A lightning-fast, zero-friction tool built for musicians to chart, transpose, and gig. No paywalls, no clutter—just drop in and start writing.
                    </p>
                    <div className="bg-gray-50 border border-gray-200 rounded p-4 mb-2">
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-1">Created By</p>
                        <p className="font-black text-sm uppercase">Sameer Patwardhan</p>
                    </div>
                    <div className="flex justify-between text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-4">
                        <span>Version {APP_VERSION}</span>
                        <span>© 2026</span>
                    </div>
                </div>
            </div>
          )}

          {/* All Tools & Functions Modal (Comprehensive Mobile & Desktop Action Hub - Item 1) */}
          {/* next 5: start screen */}
          {showHome && !isGigMode && (() => {
            const closeHome = () => { setShowHome(false); try { sessionStorage.setItem('ccs_home_seen', '1'); } catch (e) {} };
            const cloudRecent = (ccs.lib && ccs.lib.songs ? ccs.lib.songs : []).slice(0, 8).map(x => ({ k: 'c' + x.id, title: x.title, artist: x.artist, key: x.key, where: 'Cloud', open: () => { closeHome(); openCloudSong(x.id); } }));
            const localRecent = [...localLib].sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0)).slice(0, 8).map(x => ({ k: 'l' + x.localId, title: x.title, artist: x.artist, key: x.key, where: 'Device', open: () => { closeHome(); openLocalSong(x); } }));
            const recent = [...cloudRecent, ...localRecent].slice(0, 10);
            const cur = songRef.current; const hasCur = cur && !ccsIsPristine(cur);
            const Big = ({ icon, title, sub, onClick, tone, tid }) => <button data-testid={tid} onClick={onClick} className={'text-left rounded-2xl border p-4 flex items-start gap-3 transition-colors ' + (tone || 'bg-white border-gray-200 hover:border-gray-400')}><span className="w-10 h-10 rounded-xl bg-gray-900 text-white flex items-center justify-center shrink-0"><i className={'fas fa-' + icon}></i></span><span className="min-w-0"><span className="block font-black text-[15px] leading-tight">{title}</span><span className="block text-[12px] text-gray-500 mt-0.5 leading-snug">{sub}</span></span></button>;
            return (
            <div data-testid="home" className="no-print fixed inset-0 z-[60] bg-gray-50 overflow-y-auto">
              <div className="max-w-3xl mx-auto px-4 py-5" style={{ paddingBottom: 'calc(24px + env(safe-area-inset-bottom))' }}>
                <div className="flex items-center gap-3 mb-6">
                  <img src="chordchartstudio_logo_concept_1790526518580.jpg" alt="" className="w-10 h-10 rounded-xl object-contain bg-white border border-gray-200" />
                  <div className="flex-1 min-w-0"><div className="font-black text-lg leading-tight">Chord Chart Studio</div><div className="text-[12px] text-gray-500">{user ? 'Signed in as ' + (user.displayName || user.email || 'you') : 'Charts are saved on this device. Sign in to sync and share.'}</div></div>
                  <button onClick={() => setShowSettings(true)} className="w-10 h-10 rounded-xl hover:bg-gray-200 text-gray-600" aria-label="Settings"><i className="fas fa-gear"></i></button>
                  {hasCur && <button data-testid="home-close" onClick={closeHome} className="w-10 h-10 rounded-xl hover:bg-gray-200 text-gray-600" aria-label="Close"><i className="fas fa-xmark"></i></button>}
                </div>
                {hasCur && <button data-testid="home-continue" onClick={closeHome} className="w-full mb-4 text-left rounded-2xl bg-gray-900 text-white p-4 flex items-center gap-3"><i className="fas fa-pen-to-square text-amber-400"></i><span className="flex-1 min-w-0"><span className="block text-[11px] uppercase tracking-widest text-gray-400 font-black">Continue</span><span className="block font-black truncate">{cur.title && cur.title !== 'UNTITLED SONG' ? cur.title : 'Untitled song'}</span></span><i className="fas fa-arrow-right"></i></button>}
                <div className="text-[11px] font-black uppercase tracking-widest text-gray-400 mb-2">New chart</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-6">
                  {CCS_TEMPLATES.map(([k, t, sub, ic]) => <Big key={k} tid={'tpl-' + k} icon={ic} title={t} sub={sub} onClick={() => newFromTemplate(k)} />)}
                </div>
                <div className="text-[11px] font-black uppercase tracking-widest text-gray-400 mb-2">Bring charts in</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-6">
                  <Big tid="home-open" icon="file-arrow-up" title="Open a file" sub="PDF, photo, MusicXML, MIDI, .ccs" onClick={() => { closeHome(); setTimeout(() => fileInputRef.current && fileInputRef.current.click(), 50); }} />
                  <Big tid="home-paste" icon="paste" title="Paste text" sub="Chord sheets and iReal Pro links" onClick={() => { closeHome(); setShowImportModal(true); }} />
                  <Big tid="home-many" icon="layer-group" title="Import many" sub="Lots of files, or an iReal playlist" onClick={() => { closeHome(); setBulk({ entries: [] }); }} />
                </div>
                <div className="flex items-center justify-between mb-2"><div className="text-[11px] font-black uppercase tracking-widest text-gray-400">Recent songs</div><div className="flex gap-2">{user && <button onClick={() => { closeHome(); setShowSetlists(true); }} className="text-[12px] font-bold text-blue-700"><i className="fas fa-list-ol mr-1"></i>Setlists</button>}<button onClick={() => { closeHome(); setShowSetlistModal(true); }} className="text-[12px] font-bold text-blue-700"><i className="fas fa-folder-tree mr-1"></i>All songs</button></div></div>
                <div data-testid="home-recent" className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100 overflow-hidden">
                  {recent.length ? recent.map(r => <button key={r.k} onClick={r.open} className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-gray-50"><i className="fas fa-music text-gray-300"></i><span className="flex-1 min-w-0"><span className="block font-bold text-[14px] truncate">{r.title || 'Untitled'}</span><span className="block text-[12px] text-gray-500 truncate">{[r.artist && r.artist !== 'ARTIST NAME' ? r.artist : '', r.key && 'Key ' + r.key].filter(Boolean).join(' · ')}</span></span><span className="text-[10px] font-black uppercase text-gray-400">{r.where}</span></button>) : <div className="px-4 py-6 text-center text-[13px] text-gray-500">Songs you save will show up here.</div>}
                </div>
                {!user && <button onClick={() => { closeHome(); ccs.auth.leaveGuest && ccs.auth.leaveGuest(); }} className="mt-4 w-full py-3 rounded-2xl border border-blue-300 bg-blue-50 text-blue-800 font-black text-[13px]"><i className="fas fa-right-to-bracket mr-1"></i>Sign in to sync across devices and share with your band</button>}
              </div>
            </div>);
          })()}
          <CcsPrefSync user={user} />
          {showKeys && <CcsShortcuts onClose={() => setShowKeys(false)} />}
          {showMore && <MoreSheet onClose={() => setShowMore(false)} signedIn={!!user} hasCloud={!!cloudId} items={toolActs} />}
          {showSongInfo && (
            <div data-testid="songinfo" className="no-print fixed inset-0 bg-black/50 z-[70] flex items-end sm:items-center justify-center sm:p-4" onPointerDown={e => { if (e.target === e.currentTarget) setShowSongInfo(false); }}>
              <div className="bg-white w-full sm:max-w-md sm:rounded-2xl rounded-t-2xl shadow-2xl p-4" style={{ paddingBottom: 'calc(16px + env(safe-area-inset-bottom))' }}>
                <div className="flex items-center justify-between mb-3"><h3 className="font-black text-base">Song details</h3><button onClick={() => setShowSongInfo(false)} className="px-3 py-1.5 rounded-lg bg-gray-900 text-white text-xs font-black">Done</button></div>
                {[['title', 'Title', 'Untitled song'], ['artist', 'Artist / composer', 'Who wrote or recorded it']].map(([k, l, ph]) => <label key={k} className="block mb-3"><span className="block text-[11px] font-black uppercase tracking-wide text-gray-500 mb-1">{l}</span><input data-testid={'si-' + k} disabled={isReadOnly} value={song[k] || ''} placeholder={ph} onChange={e => { const v = e.target.value; setSong(p => ({ ...p, [k]: v })); }} className="w-full border border-gray-300 rounded-lg px-3 py-2 font-bold" style={{ fontSize: 16 }} /></label>)}
                <div className="grid grid-cols-3 gap-2">
                  <label className="block"><span className="block text-[11px] font-black uppercase tracking-wide text-gray-500 mb-1">Key</span><select data-testid="si-key" disabled={isReadOnly} value={song.key || 'C'} onChange={e => { const v = e.target.value; setSong(p => ({ ...p, key: v })); }} className="w-full border border-gray-300 rounded-lg px-2 py-2 font-bold bg-white" style={{ fontSize: 16 }}>{['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B', 'Cm', 'C#m', 'Dm', 'D#m', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'].concat(song.key && !['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B', 'Cm', 'C#m', 'Dm', 'D#m', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'].includes(song.key) ? [song.key] : []).map(k => <option key={k} value={k}>{k.replace(/#/g, '♯').replace(/b/g, '♭')}</option>)}</select></label>
                  <label className="block"><span className="block text-[11px] font-black uppercase tracking-wide text-gray-500 mb-1">Tempo</span><input data-testid="si-tempo" disabled={isReadOnly} inputMode="numeric" value={song.tempo || ''} placeholder="BPM" onChange={e => { const v = e.target.value.replace(/[^0-9]/g, '').slice(0, 3); setSong(p => ({ ...p, tempo: v })); }} className="w-full border border-gray-300 rounded-lg px-3 py-2 font-bold" style={{ fontSize: 16 }} /></label>
                  <label className="block"><span className="block text-[11px] font-black uppercase tracking-wide text-gray-500 mb-1">Time</span><select data-testid="si-time" disabled={isReadOnly} value={song.timeSignature || '4/4'} onChange={e => { const v = e.target.value; setSong(p => ({ ...p, timeSignature: v })); }} className="w-full border border-gray-300 rounded-lg px-2 py-2 font-bold bg-white" style={{ fontSize: 16 }}>{['4/4', '3/4', '2/4', '6/8', '5/4', '7/8', '12/8', '2/2'].map(t => <option key={t} value={t}>{t}</option>)}</select></label>
                  <label className="block xl:hidden"><span className="block text-[11px] font-black uppercase tracking-wide text-gray-500 mb-1">Capo</span><select data-testid="si-capo" value={capo} onChange={e => setCapo(Number(e.target.value))} className="w-full border border-gray-300 rounded-lg px-2 py-2 font-bold bg-white" style={{ fontSize: 16 }}>{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(n => <option key={n} value={n}>{n ? 'Capo ' + n : 'No capo'}</option>)}</select></label>
                </div>
                <p className="text-[11px] text-gray-500 mt-3">Transposing, capo and fonts are in <button onClick={() => { setShowSongInfo(false); setShowSettings(true); }} className="font-bold text-blue-700 underline">Settings</button>.</p>
              </div>
            </div>
          )}
          {showAllToolsModal && (
            <div data-testid="tools-modal" className="no-print fixed inset-0 bg-black/50 z-[70] flex items-end sm:items-center justify-center sm:p-4" onPointerDown={e => { if (e.target === e.currentTarget) setShowAllToolsModal(false); }}>
              <div className="bg-white w-full sm:max-w-4xl max-h-[92vh] sm:rounded-2xl rounded-t-2xl shadow-2xl flex flex-col overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
                  <div><h3 className="font-black text-base">Tools</h3><p className="text-[11px] text-gray-500">Things you can do with this chart. How it looks lives in Settings.</p></div>
                  <div className="flex items-center gap-1.5">
                    <button data-testid="tools-to-settings" onClick={() => { setShowAllToolsModal(false); setShowSettings(true); }} className="px-3 py-1.5 rounded-lg bg-gray-900 text-white text-xs font-black"><i className="fas fa-gear mr-1"></i>Settings</button>
                    <button onClick={() => setShowAllToolsModal(false)} aria-label="Close" className="w-9 h-9 rounded-full hover:bg-gray-100 text-gray-500"><i className="fas fa-xmark"></i></button>
                  </div>
                </div>
                <div className="overflow-y-auto p-4 space-y-5">
                  {[
                    ['New chart', CCS_TEMPLATES.map(([k, t, sub, ic]) => [ic, t, sub, () => toolActs.newTpl(k), k === 'blank' ? 'blue' : undefined])],
                    ['Song', [
                      ['house', 'Home', 'Recent songs, templates, import', toolActs.home],
                      ['folder-open', 'Open file', '.ccs, PDF, picture, MusicXML…', toolActs.openFile],
                      ['cloud-arrow-up', user ? 'Save to cloud' : 'Save on this device', user ? 'Your library, synced' : 'Keep it in My songs', toolActs.save],
                      ['download', 'Download backup', '.ccs file', toolActs.backup],
                      ['file-lines', 'Pages (' + pagesArray.length + ')', 'Page breaks and page list', toolActs.pages],
                      ['music', 'Load demo', 'A sample jazz standard', toolActs.demo],
                    ]],
                    ['Import & export', [
                      ['file-import', 'Import text', 'Chord sheets, iReal Pro links', toolActs.importText],
                      ['layer-group', 'Import many', 'Lots of files at once', toolActs.bulk],
                      ['file-pdf', 'Export PDF', 'Printable sheet', toolActs.pdf],
                      ['image', 'Export JPG', 'Picture of the sheet', toolActs.jpg],
                      ['file-export', 'Export text', 'ChordPro and plain text', toolActs.exportText],
                      ['book-open', 'PDF scores', 'Open PDFs as they are', toolActs.pdfLib],
                    ]],
                    ['Play & practise', [
                      ['guitar', 'Gig mode', 'Full-screen stage view', toolActs.gig, 'amber'],
                      ['keyboard', 'Chord keypad', showChordKeyboard ? 'Open now' : 'On-screen chord keys', toolActs.keys, showChordKeyboard ? 'blue' : ''],
                      ['plug', 'MIDI input', midiEnabled ? 'On: play chords in' : 'Play chords from a keyboard', toolActs.midi, midiEnabled ? 'blue' : ''],
                      ['headphones', 'Practice audio', 'Play along with a track', toolActs.audio],
                      ['expand', 'Focus mode', 'Hide the top bars', toolActs.focus],
                    ]],
                    ['Write & draw', [
                      ['pencil', 'Pencil', 'Draw on the chart', toolActs.pencil],
                      ['signature', 'Handwriting to chords', 'Write chords with a stylus', toolActs.handwriting],
                      ['eraser', 'Clear drawings', 'Remove all pencil marks', toolActs.clearDraw],
                    ]],
                    ['Library & band', [
                      ['folder-tree', 'My songs', 'Library and shared songs', toolActs.library],
                      ['user-plus', 'Share', 'View link, band editing', toolActs.share],
                      ...(user ? [['list-ol', 'Setlists', 'Order songs for a gig', toolActs.setlists]] : []),
                      ...(cloudId ? [['clock-rotate-left', 'History', 'Earlier versions', toolActs.history]] : []),
                    ]],
                    ['Help', [
                      ['keyboard', 'Keyboard shortcuts', (CCS_IS_MAC ? '⌘/' : 'Ctrl+/') + ' or ? · for a physical keyboard', toolActs.shortcuts],
                      ['circle-question', 'Quick tour', 'One-minute walk through', toolActs.tour],
                      ['circle-info', 'About', 'Version and credits', toolActs.about],
                    ]],
                  ].map(([g, list]) => (
                    <div key={g}>
                      <div className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1.5">{g}</div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                        {list.map(([ic, label, sub, fn, tone]) => (
                          <button key={label} data-tool={label} onClick={() => { setShowAllToolsModal(false); setTimeout(fn, 30); }} className={'flex items-start gap-2.5 p-2.5 rounded-xl border text-left transition-colors ' + (tone === 'amber' ? 'bg-amber-50 border-amber-300 hover:bg-amber-100' : tone === 'blue' ? 'bg-blue-50 border-blue-300' : 'bg-gray-50 border-gray-200 hover:bg-gray-100')}>
                            <i className={'fas fa-' + ic + ' text-sm mt-0.5 w-4 text-center text-gray-700'}></i>
                            <span className="min-w-0"><span className="block text-[13px] font-bold text-gray-900 leading-tight">{label}</span><span className="block text-[11px] text-gray-500 leading-tight mt-0.5">{sub}</span></span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Dialog Alert & Confirm Modal */}
          {dialog && (
            <div className="no-print fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[70] p-4">
              <div className="bg-white p-6 w-full max-w-md shadow-2xl border-4 border-black text-center">
                <p className={`font-bold text-sm mb-6 whitespace-pre-wrap ${dialog.message.includes('\n') ? 'text-left leading-relaxed' : 'text-center'}`}>{dialog.message}</p>
                <div className="flex gap-2 justify-center">
                  {dialog.type === 'confirm' && (
                    <button onClick={() => setDialog(null)} className="flex-1 px-4 py-2 font-bold text-gray-500 hover:text-black text-xs uppercase tracking-widest">CANCEL</button>
                  )}
                  <button 
                    onClick={() => {
                      if (dialog.onConfirm) dialog.onConfirm();
                      setDialog(null);
                    }} 
                    className="flex-1 px-4 py-2 bg-black text-white font-bold text-xs hover:bg-gray-800 uppercase tracking-widest rounded transition-colors"
                  >
                    {dialog.type === 'confirm' ? 'PROCEED' : 'OK'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      );
    }

    function App() {
      const auth = useAuth();
      const lib = useLibrary(auth.user);
      const ctx = { user: auth.user, auth, lib };
      const wantsLink = new URLSearchParams(window.location.search).get('song');
      const viewHash = /^#view=/.test(window.location.hash) ? window.location.hash.slice(6) : '';
      const [viewState, setViewState] = useState(viewHash ? 'loading' : 'none');
      useEffect(() => { if (!viewHash) return; ccsDecodeView(viewHash).then(sg => { ccsViewSnap = sg; setViewState('ready'); }).catch(() => { window.history.replaceState(null, '', window.location.pathname + window.location.search); setViewState('bad'); }); }, []);
      if (viewState === 'loading') return <Splash text="Opening shared chart…" />;
      if (viewState === 'ready' && auth.status !== 'loading') return <CCSCtx.Provider value={ctx}><ChordChartEditor key={'view' + (auth.user ? auth.user.uid : '')} /></CCSCtx.Provider>;
      if (auth.status === 'loading') return <Splash text="Signing you in…" />;
      if (auth.status === 'out' && !auth.guest) return <AuthScreen auth={auth} notice={wantsLink ? 'Sign in to open the shared song.' : null} />;
      return <CCSCtx.Provider value={ctx}><ChordChartEditor key={auth.user ? auth.user.uid : 'guest'} /></CCSCtx.Provider>;
    }
    const root = createRoot(document.getElementById('root'));
    root.render(<CCSErrorBoundary><App /></CCSErrorBoundary>);

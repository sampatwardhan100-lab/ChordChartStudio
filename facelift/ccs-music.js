/* Music helpers copied from Classic (transpose, key spelling) */
(function(){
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


/* ---- view options copied from Classic: notation styles, chord style, instrument transposition ---- */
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
    const CCS_INSTR = { C: { label: 'Concert pitch (C)', short: 'Concert', st: 0 }, Bb: { label: 'Bb instruments (trumpet, clarinet, tenor sax)', short: 'Bb', st: 2 }, Eb: { label: 'Eb instruments (alto / bari sax)', short: 'Eb', st: 9 }, F: { label: 'F instruments (horn)', short: 'F', st: 7 } };
        function ccsChordStyle(chord, style) {
      if (!chord || !style || style === 'std') return chord;
      const mods = ['_H', '_S', '_T', '_P', '.']; let found = '', c = chord; mods.forEach(m => { if (c.includes(m)) { found += m; c = c.replace(m, ''); } });
      const parts = c.split('/'); const mm = parts[0].match(/^([A-Ga-g][#b♯♭]?)(.*)$/); if (!mm) return chord;
      let r = mm[2];
      r = r.replace(/^(?:Δ|△|M(?=7|9|11|13|$))/, 'maj').replace(/^ø/, 'm7b5').replace(/^°/, 'dim').replace(/^min/i, 'm').replace(/^-/, 'm').replace(/^\+/, 'aug');
      if (style === 'jazz') {
        r = r.replace(/^m7b5/, 'ø7').replace(/^maj/, 'Δ').replace(/^dim/, '°').replace(/^aug/, '+').replace(/^m(?!aj)/, '-');
      } else if (style === 'words') {
        r = r.replace(/^m(?!aj|in)/, 'min');
      }
      parts[0] = mm[1] + r; return parts.join('/') + found;
    }
window.CCSM = { sharpKeys, flatKeys, getNoteIndex, transposeChordString, ccsKeyFlats, ccsTransposeKey, ccsShiftChord, CCS_NOTATIONS, CCS_INSTR, chordToStyle, ccsChordStyle, CCS_WORD_RE };
})();

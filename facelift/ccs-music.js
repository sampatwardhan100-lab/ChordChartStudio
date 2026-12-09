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
      const mods = ['_H', '_S', '_T', '.'];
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

window.CCSM = { sharpKeys, flatKeys, getNoteIndex, transposeChordString, ccsKeyFlats, ccsTransposeKey, ccsShiftChord };
})();

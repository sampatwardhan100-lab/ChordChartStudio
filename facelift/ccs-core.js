/* Chord Chart Studio core (data model, merge, helpers). Copied verbatim from Classic v11.1.4 so the facelift reads and writes the same songs. */
(function(){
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
      { const au = (Array.isArray(raw.audio) ? raw.audio : []).filter(a => a && typeof a === 'object' && typeof a.id === 'string' && (a.kind === 'file' || (a.kind === 'link' && /^https?:\/\//i.test(String(a.url || ''))))).slice(0, 8).map(a => ({ id: a.id.slice(0, 40), kind: a.kind, name: String(a.name || 'Audio').slice(0, 120), ...(a.kind === 'link' ? { url: String(a.url).slice(0, 600) } : { size: +a.size || 0, type: String(a.type || '').slice(0, 60) }), ...(a.bpm >= 20 && a.bpm <= 400 ? { bpm: +a.bpm } : {}), ...(a.start > 0 && a.start < 36000 ? { start: +a.start } : {}), ...(a.end > 0 && a.end < 36000 ? { end: +a.end } : {}), ...(Number.isInteger(a.pitch) && a.pitch >= -12 && a.pitch <= 12 && a.pitch !== 0 ? { pitch: a.pitch } : {}), ...(Array.isArray(a.marks) && a.marks.length > 1 ? { marks: a.marks.slice(0, 2000).map(Number).filter(n => isFinite(n) && n >= 0 && n < 36000) } : {}), ...(a.follow === true ? { follow: true } : {}) })); if (au.length) s.audio = au; else delete s.audio; }
      { const m = raw.midiPC; if (m && typeof m === 'object' && Number.isInteger(+m.prog) && +m.prog >= 0 && +m.prog <= 127) s.midiPC = { prog: +m.prog, ch: (Number.isInteger(+m.ch) && +m.ch >= 1 && +m.ch <= 16) ? +m.ch : 1 }; else delete s.midiPC; }
      { const ly = (Array.isArray(raw.layers) ? raw.layers : []).filter(l => l && typeof l === 'object' && Number.isInteger(+l.capo) && +l.capo >= 0 && +l.capo <= 11).slice(0, 12).map((l, i) => ({ id: String(l.id || 'l' + i).slice(0, 20), capo: +l.capo, ...(l.label ? { label: String(l.label).slice(0, 60) } : {}), ...(l.note ? { note: String(l.note).slice(0, 200) } : {}), ...(l.take ? { take: String(l.take).slice(0, 40) } : {}) })); if (ly.length) s.layers = ly; else delete s.layers; }
      { const seen = new Set(), tg = []; (Array.isArray(raw.tags) ? raw.tags : []).forEach(t => { const v = String(t == null ? '' : t).replace(/^#+/, '').trim().slice(0, 24), k = v.toLowerCase(); if (v && !seen.has(k) && tg.length < 12) { seen.add(k); tg.push(v); } }); if (tg.length) s.tags = tg; else delete s.tags; }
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
window.CCS = { ccsRid, ccsEq, ccsClamp, ensureIds, sanitizeSong, mergeSong, ccsStrip, getFreshSong, fbx, SONGS, cleanEmail, isEmail, friendlyError, userLabel, colorFor, initials };
})();

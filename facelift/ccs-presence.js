/* Chord Chart Studio · Facelift 8: who else is here. Same `presence` documents as Classic (name, colour, bar, time),
   so people on Classic and on the facelift see each other. Shows coloured name flags on the bars others have selected, and avatars at the top. */
(function () {
  'use strict';
  const F = window.__fl; if (!F) return; const { S, C, $, esc } = F; const SONGS = C.SONGS;
  const COL = ['#e11d48', '#2563eb', '#16a34a', '#d97706', '#7c3aed', '#0891b2', '#db2777', '#4d7c0f'];
  const colorFor = uid => { let h = 0; for (const ch of String(uid || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return COL[h % COL.length]; };
  const P = { id: null, uid: null, unsub: null, beat: null, last: '', others: [], t: null };
  const fb = () => { try { return C.fbx(); } catch (e) { return null; } };
  const label = () => C.userLabel(S.user);
  function put(bid) { const f = fb(); if (!f || !P.id || !P.uid) return; f.setDoc(f.doc(f.db, SONGS, P.id, 'presence', P.uid), { name: label(), color: colorFor(P.uid), bid: bid || '', ts: Date.now() }).catch(() => {}); }
  function stop() {
    const f = fb(); if (P.unsub) { try { P.unsub(); } catch (e) {} } clearInterval(P.beat); clearTimeout(P.t);
    if (f && P.id && P.uid) f.deleteDoc(f.doc(f.db, SONGS, P.id, 'presence', P.uid)).catch(() => {});
    P.id = P.uid = P.unsub = P.beat = null; P.others = []; P.last = ''; paint();
  }
  function start(id, uid) {
    const f = fb(); if (!f || !id || !uid) return; P.id = id; P.uid = uid; P.last = S.sel || ''; put(P.last); P.beat = setInterval(() => put(S.sel || ''), 20000);
    P.unsub = f.onSnapshot(f.collection(f.db, SONGS, id, 'presence'), snap => { const l = []; snap.forEach(d => { if (d.id !== uid) l.push(Object.assign({ uid: d.id }, d.data())); }); P.others = l; paint(); }, () => {});
  }
  const live = () => P.others.filter(o => Date.now() - (o.ts || 0) < 70000);
  function paint() {
    document.querySelectorAll('.pres').forEach(n => n.remove()); document.querySelectorAll('.bar.haspres').forEach(b => { b.classList.remove('haspres'); b.style.outline = ''; }); const o = live();
    o.forEach(x => { if (!x.bid) return; const bar = document.querySelector('.bar[data-bid="' + CSS.escape(x.bid) + '"]'); if (!bar) return; bar.classList.add('haspres'); bar.style.outline = '2px solid ' + (x.color || colorFor(x.uid)); bar.style.outlineOffset = '-2px'; const s = document.createElement('span'); s.className = 'pres'; s.style.setProperty('--pc', x.color || colorFor(x.uid)); s.textContent = String(x.name || '?').slice(0, 10); s.setAttribute('aria-label', (x.name || 'Someone') + ' is here'); bar.appendChild(s); });
    let r = document.getElementById('presRow'); if (!o.length) { if (r) r.remove(); return; }
    if (!r) { r = document.createElement('div'); r.id = 'presRow'; const v = document.getElementById('v-chart'); if (!v) return; v.insertBefore(r, v.firstChild); }
    r.innerHTML = o.slice(0, 6).map(x => '<span class="pav" style="background:' + esc(x.color || colorFor(x.uid)) + '" data-tip="' + esc(x.name || 'Someone') + '">' + esc(String(x.name || '?').trim().charAt(0).toUpperCase()) + '</span>').join('') + '<small>' + (o.length === 1 ? esc(o[0].name || 'Someone') + ' is here' : o.length + ' people here') + '</small>';
  }
  function sync() {
    const c = S.cur, id = c && c.mode === 'cloud' && c.id && c.role !== 'loading' ? c.id : null, uid = S.user ? S.user.uid : null;
    if ((id !== P.id || uid !== P.uid)) { if (P.id) stop(); if (id && uid) start(id, uid); }
    else if (P.id) { const b = S.sel || ''; if (b !== P.last) { P.last = b; clearTimeout(P.t); P.t = setTimeout(() => put(b), 400); } }
    paint();
  }
  const prev = F.onRender; F.onRender = function () { if (prev) prev(); sync(); };
  setInterval(() => { if (P.others.length) paint(); }, 15000);
  window.addEventListener('pagehide', () => { if (P.id) stop(); });
  F.__pres = P;
})();

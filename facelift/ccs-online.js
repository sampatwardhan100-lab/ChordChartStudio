/* Chord Chart Studio · Facelift 8: online audio (YouTube, YouTube Music, Spotify, SoundCloud) behind the same controls as a file.
   Each service is wrapped in a small object that behaves like an <audio> element (currentTime, duration, paused, playbackRate, play, pause, events),
   so the practice panel, loop, chart sync, follow, count-in and mini player work unchanged. */
(function () {
  'use strict';
  const LOAD = {};
  const script = (src, key, ready) => LOAD[key] || (LOAD[key] = new Promise((res, rej) => { if (ready()) return res(); const s = document.createElement('script'); s.src = src; s.async = true; s.onload = () => res(); s.onerror = () => { delete LOAD[key]; rej(new Error('load')); }; document.head.appendChild(s); }));
  /* ---- link detection ---- */
  function detect(raw) {
    const u0 = String(raw || '').trim(); let u; try { u = new URL(u0); } catch (e) { return null; } const h = u.hostname.replace(/^www\.|^m\./, '');
    if (h === 'youtu.be' || h === 'youtube.com' || h === 'music.youtube.com' || h === 'youtube-nocookie.com') {
      let id = ''; if (h === 'youtu.be') id = u.pathname.slice(1).split('/')[0]; else if (u.pathname === '/watch') id = u.searchParams.get('v') || ''; else { const m = /^\/(?:shorts|embed|live|v)\/([\w-]{11})/.exec(u.pathname); if (m) id = m[1]; }
      if (!/^[\w-]{11}$/.test(id)) return null; return { type: 'yt', id, music: h === 'music.youtube.com', url: 'https://www.youtube.com/watch?v=' + id, label: h === 'music.youtube.com' ? 'YouTube Music' : 'YouTube', icon: 'fa-youtube' };
    }
    if (h === 'open.spotify.com') { const m = /^\/(?:intl-[a-z]+\/)?(track|episode|album|playlist|show)\/(\w+)/.exec(u.pathname); if (!m) return null; return { type: 'sp', kind: m[1], id: m[2], uri: 'spotify:' + m[1] + ':' + m[2], url: 'https://open.spotify.com/' + m[1] + '/' + m[2], label: 'Spotify', icon: 'fa-spotify' }; }
    if (h === 'soundcloud.com' || h === 'on.soundcloud.com') return { type: 'sc', url: u.href.split('#')[0], label: 'SoundCloud', icon: 'fa-soundcloud' };
    return null;
  }
  const OEMB = { yt: i => 'https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(i.url), sp: i => 'https://open.spotify.com/oembed?url=' + encodeURIComponent(i.url), sc: i => 'https://soundcloud.com/oembed?format=json&url=' + encodeURIComponent(i.url) };
  async function title(info) { try { const r = await fetch(OEMB[info.type](info)); if (!r.ok) return ''; const j = await r.json(); return String(j.title || '').slice(0, 80); } catch (e) { return ''; } }
  /* ---- host box: the real player lives here, outside the panels that get redrawn ---- */
  function host() {
    let h = document.getElementById('olHost'); if (h) return h;
    h = document.createElement('div'); h.id = 'olHost'; h.innerHTML = '<div class="olbar"><span id="olName"></span><button id="olHide" aria-label="Hide or show the video" data-tip="Hide or show the video"><i class="fas fa-eye-slash"></i></button></div><div id="olBody"></div>'; document.body.appendChild(h);
    h.querySelector('#olHide').onclick = () => { h.classList.toggle('olmin'); h.querySelector('i').className = 'fas fa-' + (h.classList.contains('olmin') ? 'eye' : 'eye-slash'); };
    return h;
  }
  /* ---- the audio-element look-alike ---- */
  class Online {
    constructor(info, name) {
      this.info = info; this.name = name || info.label; this._l = {}; this._paused = true; this._d = NaN; this._pos = 0; this._at = performance.now(); this._rate = 1; this._playing = false; this._dead = false; this._ready = false; this._want = false; this._lock = 0; this.errMsg = ''; this.rateOk = info.type === 'yt'; this.preservesPitch = true;
      const h = host(); h.classList.remove('olmin', 'ol-yt', 'ol-sp', 'ol-sc'); h.classList.add('ol-' + info.type); h.hidden = false; h.querySelector('#olName').textContent = info.label; h.querySelector('i').className = 'fas fa-eye-slash'; this.body = h.querySelector('#olBody'); this.body.innerHTML = '<div id="olMount"></div>';
      this._tick = setInterval(() => this._poll(), 220); this._init().catch(() => this._fail('This service could not be loaded. Check the connection and try again.'));
    }
    addEventListener(t, f) { (this._l[t] = this._l[t] || []).push(f); }
    removeEventListener(t, f) { this._l[t] = (this._l[t] || []).filter(x => x !== f); }
    _emit(t) { (this._l[t] || []).slice().forEach(f => { try { f({ type: t, target: this }); } catch (e) { console.error(e); } }); }
    _fail(msg) { this.errMsg = msg; this._emit('error'); }
    get duration() { return this._d; }
    get paused() { return this._paused; }
    get currentTime() { return Math.max(0, this._pos + (this._playing ? (performance.now() - this._at) / 1000 * this._rate : 0)); }
    set currentTime(v) { v = Math.max(0, +v || 0); this._pos = v; this._at = performance.now(); this._lock = performance.now() + 700; this._seek(v); this._emit('timeupdate'); }
    get playbackRate() { return this._rate; }
    set playbackRate(v) { v = +v || 1; if (!this.rateOk) return; this._rate = v; this._setRate(v); }
    play() { this._grace = performance.now() + 1500; this._want = true; this._paused = false; this._playing = this._ready; this._at = performance.now(); if (this._ready) this._play(); this._emit('play'); return Promise.resolve(); }
    pause() { this._want = false; this._paused = true; this._pos = this.currentTime; this._playing = false; if (this._ready) this._pauseNow(); this._emit('pause'); }
    load() {} setAttribute() {}
    removeAttribute() { this.destroy(); }
    destroy() { if (this._dead) return; this._dead = true; clearInterval(this._tick); try { this._destroy(); } catch (e) {} const h = document.getElementById('olHost'); if (h) { h.hidden = true; const b = h.querySelector('#olBody'); if (b) b.innerHTML = ''; } }
    _sync(posSec, playing) { if (performance.now() < this._lock) return; this._pos = posSec; this._at = performance.now(); if (playing != null) this._playing = playing; }
    _dur(d) { if (d > 0 && !(this._d > 0)) { this._d = d; this._emit('loadedmetadata'); } else if (d > 0) this._d = d; }
    _poll() { if (this._dead) return; try { this._pollSvc(); } catch (e) {} this._emit('timeupdate'); }
    _ended() { this._paused = true; this._playing = false; this._pos = this._d > 0 ? this._d : this._pos; this._emit('ended'); this._emit('pause'); }
    _readyNow() { this._ready = true; this._emit('loadedmetadata'); if (this._want) { this._playing = true; this._at = performance.now(); this._play(); } }
    async _init() {
      const i = this.info;
      if (i.type === 'yt') {
        await script('https://www.youtube.com/iframe_api', 'yt', () => window.YT && window.YT.Player);
        if (!(window.YT && window.YT.Player)) await new Promise(r => { const p = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { if (p) p(); r(); }; setTimeout(r, 8000); });
        if (this._dead) return; const m = this.body.querySelector('#olMount');
        this.p = new window.YT.Player(m, { videoId: i.id, width: '100%', height: '100%', playerVars: { playsinline: 1, rel: 0, modestbranding: 1, origin: location.origin }, events: {
          onReady: () => { this._readyNow(); this._dur(this.p.getDuration()); if (this._rate !== 1) this.p.setPlaybackRate(this._rate); },
          onStateChange: ev => { const s = ev.data; if (s === 1) { this._paused = false; this._sync(this.p.getCurrentTime(), true); this._dur(this.p.getDuration()); } else if (s === 2) { this._playing = false; if (!this._paused) { this._paused = true; this._emit('pause'); } } else if (s === 0) this._ended(); },
          onError: ev => { const c = ev.data; this._fail(c === 101 || c === 150 ? 'The owner of this video does not allow playing it outside YouTube. Try another upload of the song.' : c === 100 ? 'This video was removed or is private.' : 'YouTube could not play this link.'); } } });
      } else if (i.type === 'sp') {
        await script('https://open.spotify.com/embed/iframe-api/v1', 'sp', () => !!window.__spApi);
        const api = window.__spApi || await new Promise((res, rej) => { const p = window.onSpotifyIframeApiReady; window.onSpotifyIframeApiReady = a => { window.__spApi = a; if (p) p(a); res(a); }; setTimeout(() => rej(new Error('sp')), 8000); });
        if (this._dead) return; const m = this.body.querySelector('#olMount');
        api.createController(m, { uri: i.uri, width: '100%', height: 152 }, c => {
          if (this._dead) { try { c.destroy(); } catch (e) {} return; } this.p = c;
          c.addListener('ready', () => this._readyNow());
          c.addListener('playback_update', ev => { const d = ev.data || {}; if (d.duration) this._dur(d.duration / 1000);
            if (d.isPaused) { if (performance.now() < (this._grace || 0)) return; this._playing = false; if (!this._paused) { this._paused = true; this._emit('pause'); } }
            else { if (this._paused) { this._paused = false; this._emit('play'); } this._playing = true; }
            this._sync((d.position || 0) / 1000, !d.isPaused); if (d.duration && d.isPaused && d.position >= d.duration - 300) this._ended(); });
          c.addListener('playback_started', () => { this._paused = false; this._emit('play'); });
          this._readyNow();
        });
      } else {
        await script('https://w.soundcloud.com/player/api.js', 'sc', () => window.SC && window.SC.Widget);
        if (this._dead) return; const f = document.createElement('iframe'); f.allow = 'autoplay'; f.src = 'https://w.soundcloud.com/player/?url=' + encodeURIComponent(i.url) + '&auto_play=false&visual=false&show_comments=false&hide_related=true'; f.style.cssText = 'width:100%;height:100%;border:0'; this.body.querySelector('#olMount').replaceWith(f);
        const w = this.p = window.SC.Widget(f), E = window.SC.Widget.Events; w.bind(E.READY, () => { w.getDuration(d => this._dur(d / 1000)); this._readyNow(); });
        w.bind(E.PLAY, () => { this._paused = false; this._playing = true; this._at = performance.now(); }); w.bind(E.PAUSE, () => { if (!this._paused) { this._paused = true; this._playing = false; this._emit('pause'); } });
        w.bind(E.FINISH, () => this._ended()); w.bind(E.PLAY_PROGRESS, d => this._sync(d.currentPosition / 1000, true)); w.bind(E.ERROR, () => this._fail('SoundCloud could not play this link.'));
      }
    }
    _pollSvc() { const i = this.info; if (!this.p || !this._ready) return; if (i.type === 'yt' && this.p.getCurrentTime) { const st = this.p.getPlayerState && this.p.getPlayerState(); this._dur(this.p.getDuration()); this._sync(this.p.getCurrentTime(), st === 1 ? true : st === 2 || st === 5 || st === -1 ? false : null); } }
    _play() { const p = this.p, t = this.info.type; if (!p) return; if (t === 'yt') p.playVideo(); else if (t === 'sp') p.resume ? p.resume() : p.play(); else p.play(); }
    _pauseNow() { const p = this.p, t = this.info.type; if (!p) return; if (t === 'yt') p.pauseVideo(); else p.pause(); }
    _seek(v) { const p = this.p, t = this.info.type; if (!p || !this._ready) return; if (t === 'yt') p.seekTo(v, true); else if (t === 'sp') p.seek(v); else p.seekTo(v * 1000); }
    _setRate(v) { if (this.p && this._ready && this.info.type === 'yt') this.p.setPlaybackRate(v); }
    _destroy() { const p = this.p; if (!p) return; if (this.info.type === 'yt') p.destroy(); else if (this.info.type === 'sp') p.destroy(); }
  }
  window.CCSOL = { detect, title, create: (info, name) => new Online(info, name) };
})();

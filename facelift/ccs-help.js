/* ccs-help.js — first-time tour, Help & guide, What's new */
(function () {
  'use strict';
  const F = window.__fl || (window.__fl = {}), $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const VER = () => (window.__ccsFacelift && window.__ccsFacelift.VERSION) || '';
  const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const mk = (id, cls) => F.mkSheet(id, cls);

  const NEWS = [
    ['8Ze: Apple Pencil pressure', ['Lines get thicker and thinner with how hard you press the Apple Pencil, and they show in PDF, picture and print exports too (exports use short segments).','Hold still at the end of a line for half a second and it snaps to a straight line. Keep dragging to aim it.','Undo and Redo buttons are on the pencil bar.']],
    ['8Zd: pencil rebuilt', ['Pencil is smoother and faster: smoother lines, no lag while drawing, and the tool bar moves without lag. Marks save without redrawing the whole chart.','The pencil switches off by itself when you leave the Chart tab, and turning it off always hides the bar.','The bar can shrink to a small movable pencil dot (the – button). Tap the dot to bring the tools back. New buttons: Undo last mark, and a fifth colour.','Ink colour follows your skin: white on dark skins, black on light ones, automatically. Exports (PDF, picture, print) always use black.','PDF and picture scores: Mark up uses the same ink, black on the page and white when the page is inverted.','Google Drive: the Reconnect bar no longer lingers after you connect.']],
    ['8Zc: print time signature, order, keyboard', ['Printed and exported charts now show the time signature next to the bar (first bar and wherever it changes).','Library: sort by Size, and My order: drag songs by the ≡ handle to put them where you want.','Typing box: a shortcut row above the phone keyboard (previous bar, next bar, split bar, m, 7, maj7, sus4, dim, add9, /, ♯, ♭).','With a physical keyboard attached the chord keypad panel no longer appears by itself. It opens when you ask for it (Settings → Chord typing → Chord keypad panel: Auto, Always, On request).','Settings regrouped: Playing & editing first, then Look, Files & storage (Drive, Bin, offline), Controls, Print & backup, App.']],
    ['8Zb: Bin, delete choices, Tab, offline', ['Deleted songs and score files go to a Bin (Settings → Bin and offline) and stay 30 days. Restore or delete them for good. The Bin lives on this device; a restored song comes back as a new copy.','Deleting a score file asks: free space on this device, delete in the app (Bin), or delete in the app and on Drive.','Tab now works like Classic: whole → half → quarter → eighth, each step keeping your chords on the same beats, then the next bar. Space still jumps to the next bar. Settings → Tab key has the old behaviour.','More bar divisions: sixteenth and triplets, in the bar tools.','Settings → Bin and offline: shows what works offline and has Save now to download all your Drive score files to this device.']],
    ['8Z: from your tracker', ['Note values: tap a bar, open the bar tools and pick Whole, Half, Quarter or Eighth to set 1, 2, 4 or 8 chords in the bar. Existing chords are kept. Settings → Tab key → Note value makes the Tab key cycle them like Classic.','Saved charts now open in Preview (scroll and zoom, no keyboard); tap Edit to change them. Settings → Open saved charts in → Edit turns this off. New songs still open for editing.','Library sort: Recently opened.','Installed app: .ccs files (and PDFs, pictures, ChordPro) can be opened with Chord Chart Studio from Files / Finder once the app is reinstalled.']],
    ['8Y: Drive stays connected', ['Google Drive now renews its sign-in quietly in the background. If Google asks again, a Reconnect bar appears (one tap).','Score details has Remove this file: frees space on the device and moves the Drive copy to the Drive bin.']],
    ['8Xg: Import, PDF reader, Invert', ['Import now has its own button at the start of the Library button row (Import, Select, Duplicates, Folders). It opens a sheet with Open file, Paste text and PDF or picture. The Download sheet now only downloads.','PDF scores: the top of the page is no longer hidden under the title bar, and the bottom buttons are easier to read.','New Invert button in the score reader gives light text on a dark page. Settings → PDF scores in dark mode: Auto follows the app theme, Inverted always, Normal never. Pen marks stay in their own colours.']],
    ['8Xf: updates reach you', ['Google Drive sign-in works with the new client.','When a newer version of the app is online, a bar offers Reload so you are never stuck on an old copy.']],
    ['8Xd: key, BPM, time signatures', ['Key: type any key you like, or tap the ▾ in the Key box for a scrollable list of major and minor keys.','Tempo now says BPM.','Time signatures: besides the presets you can set your own, any number of beats from 1 to 32 over a note value of 1, 2, 4, 8, 16 or 32 (for example 7/8 or 13/16).']],
    ['8Xc: tidy-up', ['One round + button: new song in Library, new setlist in Setlist. It no longer appears on the chart, and the old wide buttons at the top are gone.','The song row is balanced again: Key, Tempo, Capo and Time. Tap Time to change the meter.','The 4/4 marker sits inside the page edge, and the page margins are even.','The red dot on Settings means a new version arrived; Settings now says so at the top.']],
    ['8X: scores on every device', ['Settings → Cloud files: connect your own Google Drive and your PDF and picture scores follow you to every device. The files live in a hidden folder on YOUR Drive. Pencil marks and bookmarks sync through your account.','Score details → Share file with band: bandmates who open that song get the file automatically, with no Google login for them. Stop sharing any time.','Needs one more Firebase rule (it is in facelift/firestore.rules.txt on GitHub). Without it, files still upload to Drive but other devices cannot find them.']],
    ['8W: Preview, tiles, spacing', ['Preview (More → Preview): the chart exactly as it reads, with no tools and nothing to tap by accident. Tap Edit or press Esc to leave.', 'Library: switch between Details and Tiles (with thumbnails) and sort by tempo, shared first or oldest as well.', 'Settings → Sheet spacing: Tight, Normal, Classic (like the old app) or Roomy.']],
    ['8V: time signatures, importing, pencil', ['Time signature: tap the small fraction on a bar to change it. It carries forward, so you only set it where it changes. The old top control is gone.', 'Importing chords asks where they go: add to the end, make a new song or replace this chart. Plain lines default to 1 chord per bar, and | marks bar lines.', 'More → Split bars: put 1–4 chords in each bar for the whole song or the selected bars. Press | to start a bar before the selected chord.', 'Typing box: Space skips to the next bar, Backspace on an empty box steps back, Alt+1…4 sets chords per bar.', 'Pencil: drag the bar by its grip, shrink it to a circle, switch Draw / Type (Draw stops iPad Scribble typing into boxes). Fixed: tapping a pencil size or colour could blank the screen.', 'PDF, picture and Print now include your pencil notes (light ink prints black). Switch them off in the Download sheet.', 'Round + buttons for new songs and new setlists, and Settings → On launch, open.']],
    ['Colour themes, help and what’s new', ['Colours now sit in a dropdown in Settings → Look: 14 presets, your own accent colour and your own background colour (with a colour wheel).', 'New Help & guide, a first-time tour and this What’s new page.', 'Each preset now has its own clearly different background, in light and dark.']],
    ['Panes, capo and layout', ['Library, Setlists and Settings now show just the main pane; the side panes belong to the chart.', 'The left library pane can be hidden too, like the right tools pane: button, edge tab or swipe.', 'The capo “Change chords / Same chords” chips disappear 2 seconds after you use them.', 'The capo in a setlist row is now labelled “Capo”.', 'The time signature sits neatly against the bar at every screen size.']],
    ['Sync and customising', ['Settings can follow you across devices (needs one database rule, see Settings → App & help → Sync across devices).', 'Swipe actions are editable for the library, songs in a setlist, the list of setlists and comments.', 'Song thumbnails in the library; the tools panel can be hidden with a swipe.', 'The Pencil can be placed in the top bar; More and Settings were regrouped to be simpler.']],
    ['Library power tools', ['Select mode with bulk tag, add to setlist and delete; duplicate finder and merge; saved folders.', 'Recent songs, jazz voicings, bass shapes, many guitar and ukulele tunings.', 'Practice audio can be linked to a layer; booklets can include layer plan pages.']],
    ['App and devices', ['Install on your home screen (iPhone, iPad, Android) and keep working offline.', 'Diagnostics report to help find problems on your device.', 'Login screen with the app logo.']]
  ];

  const TOUR = [
    ['fa-music', 'Welcome to Chord Chart Studio', 'Write, play and share chord charts with your band. This quick tour takes under a minute. You can reopen it any time from Settings → App & help.'],
    ['fa-book-open', 'Library', 'Your songs live in the Library tab. Tap New song to start, or open one to see it in the Chart tab. Swipe a song to delete it or add it to a setlist (you can change what swipes do in Settings).'],
    ['fa-pen', 'Writing a chart', 'In the Chart tab open Chords to type with the on-screen keypad. Capo, key and bar options are in the top bar and the ⋯ More menu.'],
    ['fa-list-ol', 'Setlists and Gig mode', 'Put songs in a Setlist, set a capo per song, then use Gig mode (More menu) for a clean, big view on stage.'],
    ['fa-users', 'Share with the band', 'Share a song or setlist from the More menu. People you invite can view or edit and leave comments.'],
    ['fa-palette', 'Make it yours', 'Settings → Look has colour presets plus your own accent and background. Settings → Controls & devices has the top bar and swipe actions.'],
    ['fa-mobile-screen', 'Install it', 'On iPhone or iPad: Share → Add to Home Screen. On Android: Settings → App & help → Install app. Help & guide has answers to the common questions.']
  ];

  const HELP = [
    ['Getting started', ['The four tabs: Library (your songs), Setlist, Chart (the open song) and Settings.', 'Tap the ⋯ button for everything else: save, share, Gig mode, practice, chart tools.', 'New song is at the top of the Library.']],
    ['Typing chords', ['Open Chords (top bar or More → Chart tools) for the keypad.', 'Bar options changes the selected bar. View changes how the chart looks (size, style, paper).', 'Chord positions shows fretboard shapes; pick a tuning inside it (guitar, drop D, DADGAD, ukulele and more).']],
    ['Capo', ['Choose a capo in the song editor. For two seconds you can pick Change chords (shapes change, sound stays) or Same chords (sound changes). Then the chips tuck away.', 'In a setlist each song has its own Capo selector.']],
    ['Library tips', ['Swipe a song: by default left deletes, right adds to a setlist. Change this in Settings → Controls & devices → Swipe actions.', 'Select lets you tag, add to a setlist or delete many songs at once.', 'Duplicates finds copies and merges them. Folders saves a view (a filter) so you can jump back to it.']],
    ['Setlists and Gig mode', ['Create a setlist from the Setlist tab or from a song’s swipe/menu.', 'Gig mode shows one big chart at a time. Audio, a page-turner pedal and MIDI can be set in Settings → Controls & devices.']],
    ['Sharing and the band', ['Use Share to invite people. They need an account and the invite link.', 'Comments let the band leave notes on a song.']],
    ['Colours, top bar, panes', ['Settings → Look → Colours: presets, your own accent colour and background colour, and a colour wheel.', 'Settings → Controls & devices → Top bar lets you choose which buttons sit in the header.', 'On iPad the tools panel (right) and library panel (left) can be hidden with their button or a swipe. They only appear on the Chart tab.']],
    ['Backup and sync', ['Backup (Settings → Print, backup & setlists) saves your songs plus your settings, top bar and folders to a file; Restore brings them back.', 'Settings sync across devices needs a one-time database rule. The Sync card in Settings → App & help shows its status.']],
    ['Install on your device', ['iPhone / iPad: open in Safari, tap Share, then Add to Home Screen.', 'Android: Settings → App & help → Install app.', 'Once installed it opens full screen and keeps working offline for songs you have opened.']],
    ['Something not working?', ['Close and reopen the app to load the newest version.', 'Settings → App & help → Diagnostics → Copy report, then send that report along with what you tapped.']]
  ];

  const seen = () => LS.get('ccs_seen') === VER();
  { const prevSet = F.settingsHTML; F.settingsHTML = function () { return (seen() ? '' : '<div class="card newcard"><button data-help="new">✨ This is why Settings has a red dot: the app was updated. Tap to see what’s new.</button></div>') + (prevSet ? prevSet() : ''); }; }
  function paintDot() { const on = !seen(); document.querySelectorAll('[data-v=you]').forEach(b => b.classList.toggle('hasnew', on)); document.querySelectorAll('[data-help=new]').forEach(b => b.classList.toggle('hasnew', on)); }

  function newsSheet() {
    const el = mk('sheetNew', 'tall'); LS.set('ccs_seen', VER()); paintDot();
    el.innerHTML = '<div class="grab"></div><h2>What’s new</h2><div class="legend" style="padding:0 2px 8px">Version ' + esc(VER()) + '</div>' + NEWS.map((n, i) => '<div class="hlp-n' + (i ? '' : ' first') + '"><h4>' + esc(n[0]) + (i ? '' : ' <em>latest</em>') + '</h4><ul>' + n[1].map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>').join('') + '<div class="actions tact" style="grid-template-columns:1fr 1fr;margin-top:8px"><button data-help="guide"><span>Help &amp; guide</span></button><button data-help="close"><span>Done</span></button></div>';
    F.openSheet('#sheetNew');
  }
  function guideSheet() {
    const el = mk('sheetHelp', 'tall');
    el.innerHTML = '<div class="grab"></div><h2>Help &amp; guide</h2><input id="hlpQ" type="search" placeholder="Search help" aria-label="Search help" style="width:100%;margin:2px 0 8px"><div id="hlpList">' + HELP.map(h => '<details class="hlp"><summary>' + esc(h[0]) + '</summary><ul>' + h[1].map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></details>').join('') + '</div><div class="actions tact" style="grid-template-columns:1fr 1fr;margin-top:8px"><button data-help="tour"><span>Take the tour</span></button><button data-help="new"><span>What’s new</span></button></div>';
    F.openSheet('#sheetHelp');
  }
  let step = 0;
  function tourSheet(i) {
    step = Math.max(0, Math.min(TOUR.length - 1, i == null ? 0 : i)); const t = TOUR[step], last = step === TOUR.length - 1, el = mk('sheetTour');
    el.innerHTML = '<div class="grab"></div><div class="tour"><div class="tic"><i class="fas ' + t[0] + '"></i></div><h2>' + esc(t[1]) + '</h2><p>' + esc(t[2]) + '</p><div class="tdots">' + TOUR.map((_, k) => '<i class="' + (k === step ? 'on' : '') + '"></i>').join('') + '</div></div><div class="actions tact" style="grid-template-columns:1fr 1fr"><button data-help="' + (last ? 'guide' : 'skip') + '"><span>' + (last ? 'Open Help' : 'Skip') + '</span></button><button class="p" data-help="' + (last ? 'done' : 'next') + '"><span>' + (last ? 'Start' : 'Next') + '</span></button></div>' + (step ? '<button class="lnk" data-help="back" style="display:block;margin:8px auto 0">Back</button>' : '');
    F.openSheet('#sheetTour');
  }
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-help]'); if (!t) return; e.stopPropagation(); const k = t.dataset.help;
    if (k === 'guide') { F.closeSheets(); setTimeout(guideSheet, 160); }
    else if (k === 'new') { F.closeSheets(); setTimeout(newsSheet, 160); }
    else if (k === 'tour') { F.closeSheets(); setTimeout(() => tourSheet(0), 160); }
    else if (k === 'next') tourSheet(step + 1); else if (k === 'back') tourSheet(step - 1);
    else if (k === 'skip' || k === 'done' || k === 'close') { LS.set('ccs_tour', '1'); F.closeSheets(); }
  });
  document.addEventListener('input', e => { if (e.target && e.target.id === 'hlpQ') { const q = e.target.value.trim().toLowerCase(); document.querySelectorAll('#hlpList details').forEach(d => { const m = !q || d.textContent.toLowerCase().includes(q); d.style.display = m ? '' : 'none'; if (q && m) d.open = true; }); } });
  F.help = { tour: () => tourSheet(0), guide: guideSheet, news: newsSheet, paintDot };

  /* first run: show the tour once to brand-new users; for everyone else just flag what's new */
  const brandNew = !LS.get('ccs_tour') && !LS.get('ccs_set');
  if (brandNew) LS.set('ccs_seen', VER());
  let tried = 0; const iv = setInterval(() => { tried++; paintDot(); if (brandNew && !LS.get('ccs_tour') && window.__ccsFacelift && window.__ccsFacelift.S.user) { clearInterval(iv); setTimeout(() => { if (!LS.get('ccs_tour')) tourSheet(0); }, 800); } if (tried > 40) clearInterval(iv); }, 1500);
  document.addEventListener('DOMContentLoaded', paintDot); setTimeout(paintDot, 600);
})();

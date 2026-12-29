# Facelift roadmap (agreed order: 2, 3, 4, 1)

Goal: reference-audio practice with chart sync (not a playback band), OnSong-style sets and stage tools, forScore-style score tools, then a faster way to build the song library. Re-rate with the same scorecard after each step. Last rating: Classic 7.1, Facelift 8.0.

## From Classic v12: to bring into the facelift (list started Dec 20 2026)
Things the main (Classic v12) app has now that the facelift doesn't, or does differently. Tick them off as they come over.

Already brought over in 9A: chord history chips, song-wide bar/line in the keypad header, templates, view links, chord text / font / section colours / bar numbers, auto-fit of long chords, Gig clock + song timer, guest start, Page view (A4 sheets).

Brought over in 10A (Dec 21 2026): keypad colours + keypad settings button, bar widths with drag handles, line start/end, chord B/I/U (all + per bar), section look by holding the name, keyboard shortcuts (Mac + Windows, Ctrl+/ for the list), push mark, light theme default, 4-tile More sheet, solid iPhone top strip. The facelift's own Spacing setting covers line gaps.

Still to do:
- [x] Keypad colour themes (Classic, Light, Midnight, Ocean, Warm, Forest, High contrast) — Settings → Keypad & typing and the keypad's own settings button
- [x] Keypad settings button on the keypad itself (colours, size, all chord types, auto jump + delay, clear history, MIDI, All settings)
- [x] Keypad Compact / Full size and a two-column layout on a phone turned sideways
- [x] Bar widths: drag the handle between two bars to give one more room; "Equal bar widths" in the line tools; saved with the song (bar.w; the facelift must at least keep this field when it saves)
- [x] Bar lines after adding or removing bars (10F): the last bar of a line always closes it; a plain line between bars is drawn once (Classic's insert-before/after, delete and "add bar at the end" now do this)
- [x] (already there as the Bars / Lines switch in the bar menu, page break in line tools) Grouped bar menu with a "Whole line" group: move line up/down, copy, cut, paste below, add a bar at the end, page break, delete line
- [x] (10G: as a Start card on an empty draft; '+ New' already in the library) Start screen (Home) with New chart templates, Open / Paste / Import many and recent songs; "New chart" group at the top of the Menu; "+ New" button in the top bar on iPad/computer
- [x] Menu and Tools at 4 tiles per row
- [x] Light app colours by default (dark only when picked)
- [x] Home Screen app on iPhone: solid status-bar area (viewport-fit=cover + safe-area padding; theme colour white) — check the facelift for the same blurred top edge
- [x] (10H) Song details sheet from the title (title, artist, key, tempo, time, capo)
- [x] (10H) One-time tips instead of the auto tour; fewer routine pop-ups
- [x] Chord text style: Bold / Italic / Underline for all chords (Settings) and per bar (bar.fmt {b,i,u}); the facelift must keep bar.fmt when it saves
- [x] Section settings by holding a section name (or its ⋯): name chips, colour (section.color), size (section.size px), bold/italic/underline (section.fmt), move, duplicate, delete
- [x] (already in the facelift) Time signature tap opens only a time-signature picker (common meters, other n/d, remove); no second "all options" bar window
- [x] Line start/end: green handles on the first bar's left edge and last bar's right edge (bar.lead on the first bar, bar.tail on the last, in bar-widths, snapping to quarters and whole bars); line tools "Start a bar later / earlier" and "Fill the line" — e.g. a 2-bar line that starts under bar 3
- [x] Bar menu stays open for a run of edits (second action within 15 s), with Done (10F)
- [x] Space between lines setting (Normal / More / Most), page breaks follow it
- [x] Settings sync across devices for the main app's look/keypad/chord settings (ccs_users/<uid> mainPrefs/mainMs; the facelift now writes its own prefs with merge so both live in one document)
- [x] (checked 320–1180 px, fits) Top bar that fits every width (iPad portrait showed no account button before 12.1); labels drop to icons below 1024 px
- [x] Keyboard shortcuts for a physical keyboard (Classic 12.2: save/open/new/PDF/share/settings, copy-cut-paste-duplicate-delete bars and lines, insert bars/lines, move, widths, line start, chords per bar, repeats, hold/stop/dot/tie/push, B/I/U, transpose, capo, keypad, focus; ⌘/ shows the list)
- [x] Push mark `_P` (off-beat: chord comes in just before the beat, drawn as ^ ); the facelift must at least keep it when it saves and not show it as text
- [ ] Later (left as is on purpose: left/right swipe turns pages in Gig, up/down changes song): swipe left/right between songs in Gig mode too (Preview has it since 10D: list order from the Library or setlist the song was opened from)
- [x] Gig mode: tap left/right edge to turn pages (outer 30% each side, as Classic), next-song name in the info strip on every page (10E)

## 2. Reference audio synced to the chart (7C: first version done)
- [x] Repeat-aware bar timeline (repeats, endings, D.S./Coda) from BPM plus first bar, or from tapped bar marks
- [x] Moving playhead with sweeping cursor, auto-scroll, mini player, count-in, loop selected bars, jump to selected bar
- [x] Follow in Gig mode: page turns with the playhead (7E)
- [ ] Waveform view, count-in using tapped tempo
- [ ] Tempo-follow (match audio speed to the song tempo), BPM detection, YouTube

## 3. OnSong-style sets and stage
- [x] Set structure (Set 1, Encore, breaks), per-song notes and length, set times (7D)
- [x] Tags (#Pop, #Fest2026): add in Song details, filter chips and #search in the library (7F); stored in the song, so they sync. [ ] Smart folders, add all songs with a tag to a setlist
- [x] Band sync: leader moves the chart, followers follow (7E; needs one database rule, see FIRESTORE_RULES_NOTE.md)
- [x] Backup of all songs to one file, restore by import (7D; setlists are listed in the file but not rebuilt on restore yet)
- [ ] MIDI program change out, setlist booklet PDF, Gig page-turn that follows the audio
- [ ] More imports (OnSong, ChordPro folders and zips, Word)

## 4. forScore-style scores
- [ ] Annotations (pen, highlighter, text, stamps), bookmarks and page ranges
- [ ] Half-page turns, links between pages, score metadata, merge and reorder pages

## 1. Building the library
- [ ] Import assistant (paste any chart, preview, bar split, key and tempo guess, tags, duplicates, batch)
- [ ] iReal Pro import, AI scan of photos, batch MusicXML/MIDI, public-domain songbooks
- [ ] Keep copyrighted charts private to the band (no bulk copying from third-party sites)

## Done outside the plan
- [x] Capo modes (shapes / number only), view-only transpose, Gig uses the right song's capo (7G)
- [x] Tag results actions: add all shown songs to a setlist (or a new one named after the tag), practice them back to back in Gig, Match all/any, tag chips and #search in the setlist song picker (7H)
- [x] Smart setlists: Settings toggle; ON = one setlist per tag kept in sync (song with 2 tags in both); OFF = suggestions in the Setlist tab only (7I)
- [x] Setlist booklet PDF with contents page, set headers, notes and minutes (7J)
- [x] Imports: zip folders, OnSong, Word (.docx), iReal Pro links/files (7K; iReal checked only against a synthetic chart)
- [x] Small things: swipe up/down in Gig = next/previous song, swipe a sheet down to close, MIDI program change out (per song + Settings), setlists rebuilt on backup/setlist restore, backup no longer forces capo 0 (7L)
- [x] Scores: bookmarks, pen and highlighter markings saved per file, half-page turn, score details (title, composer, key, tags) and page range (7M). Not done: links between pages, merging scores, reordering pages.
- [x] Scores: links between pages, arrange pages (merge several scores, reorder, remove) as a non-destructive page list, also used by Gig (7N)
- [x] Audio: waveform with tap-to-seek and synced-bar lines, tempo and first-beat detection, "fill the rest of the bars from my taps", count-in tempo from tapped bars (7O)
- [x] Fixes (7P): "Type a chord" keeps the phone keyboard open; backspace (keypad and keyboard) steps back through bars and keeps erasing; ties are arcs from the tied chord across the bar line to the next chord, also in PDF/JPG/print

## 7Q
- No more chart→library flash on open/refresh: signed-in users start on Library directly (remembered via `ccs_wasin`).
- Open setlist: action area is now one row of icon-only buttons; labels appear on hover (computer) or press-and-hold (phone). Song rows: "⋯" and capo chip compacted.

## 7T
- Top bar icon-only and customisable (Settings → Top bar): default Share, Download, Undo, Save; options add Redo, Perform, Song details; reorder/remove, up to 5; stored in ccs_bar.

## 7U
- Auto jump now works after the % (repeat previous chord) key.
- Top bar: up to 9 icons; new options Chords, View, Practice, Notes, Practice audio, History, Save as, New song.
- Capo: clear "Change chords" / "Same chords" switch under the key row with sounding-key hint.

## 7V
- Chord positions (CAGED): More menu / top-bar option; shapes up the neck with diagrams, tap to hear. ccs-pos.js

## 8A (iteration 8)
- Online audio: YouTube, YouTube Music, Spotify, SoundCloud links behind the same panel (play/pause, ±5 s, back to start, seek bar, speed on YouTube, loop, chart sync, follow, count-in). ccs-online.js. A small video box sits top right with a hide toggle.
- Layering planner: every capo position with shapes + easy score, saved layers on the song (song.layers), session sheet (copy / print). ccs-layer.js
- Who is here: coloured name flags on bars others have selected and avatars, same `presence` docs as Classic. ccs-presence.js
- 7V is frozen at /facelift-7v/.

## 8C
- Hold on a bar: small finger drift no longer starts range selection or auto-scroll (needs a deliberate drag). New "Delete line" button in the line toolbar (undoable).
- Proofing pass: search box and sort menu 16px (no iOS zoom), small tap targets enlarged, layer planner selects 16px. Audit scripts in the session: no JS errors across all views and sheets, phone / small phone / iPad / landscape / desktop, light and dark.

## 8D
- Settings → Top bar: 9 dropdown slots (pick an icon or Empty for each); picking an icon already used elsewhere moves it.

## Next (proposed after 8D)
A. Needs you: Firestore rule for band sync; the 15-tap phone check (PHONE_CHECKLIST.md); try a real YouTube / YouTube Music / Spotify / SoundCloud link.
B. Quick wins: pull to refresh; swipe a comment to resolve; tie at line end joins the next line; top-bar and settings sync across devices and go into the backup file.
C. Audio: auto-play a song's track when it opens in Gig; A-B loop quick buttons; tap tempo for online tracks; remember the last speed per track.
D. Layers and positions: alternate tunings (drop D, DADGAD), ukulele / bass shapes, jazz voicings, link a layer to an audio take, layer plan inside the booklet PDF.
E. Library: duplicate finder and merge, bulk select (tags, add to setlist, delete), smart folders.
F. Shipping: offline service worker and install prompt for the facelift, Android APK wrapper, then a plan to replace Classic with the facelift.

## 8E (B and C from Next)
- Pull to refresh in Library and Setlist; swipe a comment left to resolve; a tie at the end of a line now carries to the first chord of the next line (screen and PDF).
- Backup file now carries settings and top bar (asked before applying on restore). Syncing them live between devices still needs a Firestore rule.
- Audio: optional Settings → Audio in Gig (track starts when a song opens in Gig, off by default); A / B / clear loop buttons on the mini player; each track remembers its last speed. Tap tempo already works for online tracks (Sync with the chart).

## 8F — D and E from the Next list
**D · Positions** (`ccs-pos.js`): tuning/instrument picker (remembered in `ccs_tuning`): standard (CAGED, unchanged), drop D, DADGAD, open G, open D, half step down, ukulele GCEA, baritone uke DGBE. Non-standard tunings use generated voicings (all chord tones present, ≤4-fret span, ≤4 fingers, root in the bass preferred), diagrams draw 4 or 6 strings, tapping plays with that tuning's pitches.
Scoped out of D (not done): bass shapes, jazz voicings, linking a layer to an audio take, layer plan inside the booklet PDF.
**E · Library** (`ccs-lib.js`, new): Select mode (tap rows, bottom bar: Tag / Setlist / Delete (owner only) / All / Done); bulk add/remove tag (uses the normal rev+1 song update, skips songs you cannot edit); Duplicates finder (same title+artist ignoring case/"copy"), merge = union tags into the kept song, repoint your setlists, delete your extra copies (never anyone else's); Smart folders = saved views (search, tags, filter, sort) in `ccs_folders`, included in backup/restore. No Firestore rule changes needed.

## 8G — Android check + Diagnostics
More menu → Diagnostics: device/browser report (UA, screen, features, storage), errors captured from page start (`window.__ccsLog`, inline script in index.html), Copy report, test sound / vibrate. Emulated Android Chrome (Pixel 7, Galaxy S9+/S5/Tab S4, landscape): no JS errors, no overflow.

## 8H — Offline + install (F, first part)
`sw.js` (scope /facelift/, cache `ccsfl-v1`: app files precached from index.html, pages network-first, others cached copy + background refresh, plus icon font and Firebase code), `manifest.webmanifest` (own id, so it installs next to Classic), `ccs-pwa.js` + More → Install app (native prompt on Android/desktop Chrome, step-by-step help on iPhone/iPad). Classic's own sw.js/manifest untouched. Songs still come from Firebase (no offline cloud cache yet). Not done: Android APK, replacing Classic.

## 8I — rest of D + extras (no Firestore changes)
Positions: bass (4/5 string) grips, Jazz voicings toggle (3rd+7th based, extensions) for guitar tunings. Layers: each layer can link to an audio take (`layer.take`, "Hear this take"); session sheet names it. Booklet: optional "Layer plan pages" (one extra page after songs that have layers). Library: "Recent" chips (this device). Shipping: experimental workflow `android-apk-facelift.yml` (separate app id), `REPLACE_CLASSIC_PLAN.md`.

## 8J — hidden "Script error." no longer pops the red bar
Browsers hide the details of errors raised by scripts from other sites (YouTube/Spotify/SoundCloud players, CDN). Those are now only noted in Diagnostics, not shown as a red bar. Errors from the app's own files still show.

## 8K — iPhone feedback
Login screen: app icon + "Chord Chart Studio" above "Welcome back". Time signature box no longer a white block in dark mode. Skins: Ocean, Violet, Teal, Rose, Amber, Forest, Sunset, Graphite (Settings → Appearance → Skin; works in light and dark; included in backup). Local copies of the icons in /facelift/ (manifest, home-screen icon, login).

## 8L — More and Settings regrouped
More (song-level actions) is now three labelled groups: Song (New, Save, Save as, Details, History, Notes), Share & perform (Download & import, Share, Gig mode, Practice audio), Chart tools (Chords, Bar options, View, Practice, Chord positions, Layering, Pencil, MIDI) + a Settings shortcut. Install app and Diagnostics moved to Settings → App & help.
Settings is Account + five collapsible groups (remembered open/closed): Look · Playing & editing · Controls & devices · Print, backup & setlists · App & help.

## 8M — Pencil on the top bar
Pencil (draw on chart) is now a top-bar option (Settings → Controls & devices → Top bar). Highlights while on; viewers get a notice instead.

## 8N — collapsible right panel
Right tools panel has "Hide panel" and an edge handle to bring it back (remembered, ccs_right). Starts hidden on portrait tablets and landscape phones, open on landscape tablets/desktop. When hidden the chord keypad uses the floating button, as on phone.

## 8O — gestures + library
Right panel: swipe it right to hide, swipe in from the right edge to show. Library: chart thumbnails instead of letters (made on the phone from the song, cached, redrawn when the song changes). Swipe actions on songs are editable (Settings → Controls & devices → Swipe actions): left default Delete (asks first, own songs only), right default Add to setlist; options Delete / Options / Setlist / Tag / Duplicate / Select / Nothing; long swipe runs it. The ⋯ button stays.

## 8P — all swipe actions editable
Settings → Controls & devices → Swipe actions now covers four places, left and right each: Library songs, songs inside a setlist (Remove / Move up / Move down / Open), the list of setlists (Delete or Leave / Open / Rename / Share), comments (Resolve / Jump to bar). One Reset button.

## 8Q — settings sync + capo label
Settings sync across devices (ccs_users/<uid>, needs the second rule in FIRESTORE_RULES_NOTE.md; shows "Waiting for one database rule" until then). Synced: ccs_set, ccs_bar, ccs_folders, ccs_tuning, ccs_posjazz. Last change wins; device B applies and reloads once. Setlist capo chip now reads "Capo" + number or "none", no icon.

## 8U
Colours in a dropdown (Settings > Look); Help & guide (searchable), first-time tour (new users only), What's new with a red dot after updates (ccs-help.js). Update NEWS in ccs-help.js each release.

## 8V (shipped)
Time signature per bar (tap the fraction), import destination prompt, chords-per-bar import and Split bars, typing-box Space/Backspace, draggable/collapsible pencil bar with Draw/Type switch, pencil notes in PDF/JPG/print/share, round New song / New setlist buttons, On-launch setting. Fixed pencil size/colour taps switching view.
Next (8W): Preview mode, Library Details/Tiles + sort, Classic-style sheet spacing. Needs decision: PDF/media sync storage.

## 8W (shipped)
Preview mode, Library Details/Tiles + tempo/shared/oldest sort, Sheet spacing (Tight/Normal/Classic/Roomy).
Next (8X): Google Drive storage for PDFs/JPGs, PDF annotations in Firestore.

## 8X (shipped)
Google Drive storage for PDF/picture scores (own hidden app folder), score records + pencil marks in Firebase (ccs_scoremeta), "Share file with band" via link access stored on the song. Needs the ccs_scoremeta rule.
Next: practice audio on the same provider, score delete, Picker for private sharing, Dropbox provider.

## 8Xb–8Xf (shipped)
Single round + button (Library = new song, Setlist = new setlist, hidden on Chart and Settings); four equal Key / Tempo (BPM) / Capo / Time boxes; typeable Key with scrollable picker; custom time signatures (1–32 over 1/2/4/8/16/32); Drive sign-in on the new client ID; "new version ready" bar and service worker cache v2.

## 8Xg (shipped)
Import button at the start of the Library button row with its own sheet (Open file, Paste text, PDF or picture); the Download sheet only downloads. PDF reader: page no longer hidden under the header, readable bottom buttons. Invert for scores (button + Settings: Auto / Inverted / Normal).

## 8Y (shipped)
Drive: automatic quiet sign-in refresh, one-tap "Reconnect" bar when Google asks again; Score details → "Remove this file" (frees the device and moves the Drive copy to the bin).

## Still open
- Practice audio files on Drive (links and local files already work); Picker for private sharing; Dropbox provider.
- Real-device checks: Drive iPad → iPhone, Share with band, pencil (CCS-05) on iPad, band sync (Gig → Sync).
- Android APK wrapper for the facelift; decision on when the facelift replaces Classic; developer name.
- Guitar Pro import (needs sample files); import assistant with scan to chords.
- Roles beyond owner / editor / viewer (drummer, singer…), layered role notes, co-host permissions.

## 8Z (shipped, from the Master Notes tracker)
CCS-13 note values (Whole/Half/Quarter/Eighth in bar tools, optional Tab cycling); CCS-17 saved charts open in Preview by default (setting); CCS-19 Recently opened sort; CCS-04 file handler for .ccs and launchQueue (reinstall the app to register).

## 8Zb (shipped)
App Bin (songs: on-device copy; score files: bin_ records), 3-way file delete (free space / app+Bin / app+Drive), Tab splits the bar whole→half→quarter→eighth then next bar (regrid keeps beats), sixteenth and triplet divisions, Offline card with Save now.

## 8Zc (shipped)
Print/PDF time-signature markers; Library Size sort and drag "My order"; typing-box shortcut row; keypad panel hidden when a keyboard is detected (setting Auto/Always/On request); Settings groups reordered with a Files & storage group.

## 8Zd (shipped)
Pencil engine: path smoothing, coalesced events, rAF drawing, strokes saved without a full re-render, transform-based palette drag, Undo, closes on tab change; adaptive ink colour (white on dark skins, black on light, black in exports); score reader pen uses the same adaptive ink; Drive reconnect bar only when the sign-in has really expired.

## 8Ze (shipped)
Pressure-sensitive strokes (filled outline on screen, segmented widths in exports), hold-to-straighten, Redo button.

## 8Zf (shipped)
- Ink colour was always black on real devices because the app never worked out the page was dark: it now reads the real paper colour (skins included) and watches theme changes. Black, white and "auto" ink are one adaptive ink; coloured ink stays as chosen. Exports print everything dark.
- Notes are anchored: bar-tied strokes (bar id, position as fractions of the bar) and free notes (nearest line, top or bottom edge). Screen, Gig mode, PDF, JPG and print use the same anchors; the PDF layout makes rows taller and reserves space so handwriting never collides. Strokes from older versions are tied to their bars automatically once the page settles; exports still place un-migrated ones proportionally.
- Palm and thumb protection: taps while the pencil is on are swallowed, a palm touching soon after the Apple Pencil is ignored, two fingers scroll, controls still work, the keypad and selection are closed when drawing starts.
- Blank space below the chart while the pencil is on, for handwritten notes.
- Audit pass: strokes are simplified on save (about 4x fewer points, same line, pressure kept) which shrinks the song and speeds redraws; the eraser now hits the whole length of a line, not just its points; theme watcher no longer reacts to style changes. Measured with 320 bars and 600 strokes: render 70 ms, PDF layout 11 ms, pencil move under 0.2 ms.

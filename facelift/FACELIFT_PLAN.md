# Facelift plan

## Rules
1. Nothing from Classic is dropped. A phase is finished only when every item in the checklist below still works in the facelift.
2. Same data: the facelift reads and writes the same Firebase collections as Classic (`ccs_songs`, `ccs_setlists`, `ccs_invites`), so both stay usable side by side.
3. The Classic layout stays one switch away until the facelift passes every item.
4. Phone first (360, 390, 412 px), then tablet, then desktop. Margins on all sides, 44 px touch targets, nothing under system bars.
5. Each phase runs the existing regression tests plus an overflow scan at the three phone widths before it is published.

## Direction (changed 8 Dec 2026)
The facelift is the new design from `index.html`, with Classic's real features wired into it one stage at a time. Re-skinning the old screens (`retrofit/`) was tried and dropped because it still looked and behaved like Classic.

## Stages
| Stage | What gets real | Done when |
| --- | --- | --- |
| S1 ✅ built (alpha.4, mock-tested) | Sign-in (email, Google, guest, show password) and your real library from the cloud | Your own songs appear in the new Library tab |
| S2 ✅ built (alpha.4, mock-tested) | Open and edit a real chart: bars, chords, sections, save, live sync | An edit made in the facelift appears in Classic and the reverse |
| S3 | Real chord keypad and bar menu (tempo, time signature, key, copy, cut, paste, move, delete), undo and redo | Every keypad key and bar action works |
| S4 | Real setlists, Gig mode, pedal keys, notes, sharing and roles | A full gig can be run from the facelift |
| S5 | Real PDF reader (single, pairs, book), imports (PDF, picture, MusicXML, MIDI, Guitar Pro, ChordPro) and export | Checklist sections 3, 4 and 7 pass |
| S6 | Practice audio, metronome, waveform, loops; offline build; Android and Google Play | Beta with band testers |

## Feature checklist (from the real app)
### 1. Account and sync
- [ ] Email, Google and guest sign-in; remember me; password reset; show password
- [ ] Delete account; account menu; first-run tour (replayable)
- [ ] Live shared songs; roles (owner, can edit, view only); invites; link access
- [ ] Private notes and comments; version history
### 2. Chart editing
- [ ] Bars, chords, slots, sections, repeats, tempo, time signature, key, capo, transpose
- [ ] On-screen chord keypad (roots, qualities, slash, hold, stop, dot, tie, clear, bar and slot navigation, auto jump)
- [ ] Bar long-press / right-click menu: tempo, time signature, key, copy, cut, paste, move, insert, delete
- [ ] Line tools: move up and down, copy, cut, add or remove bar, delete
- [ ] Undo and redo; stylus writing; speech input; MIDI input
- [ ] Layout tiles and half-page toggle; Classic and tidy layout
### 3. Import
- [ ] PDF, picture and scan (OCR), MusicXML, MIDI, Guitar Pro .gp, ChordPro and text, .ccs, bulk import
- [ ] PDF choice: keep as is or import and convert; AI read panel
### 4. Export and share
- [ ] PDF, JPG, text, ChordPro; share modal; print layout
### 5. Library
- [ ] Song list, search, filters, shared with me, setlists modal, PDF library
### 6. Setlists and performance
- [ ] Setlist bar and jump, Perform (Gig) mode, dark theme, half-page turns
- [ ] Pedal keys (custom), offline setlist
### 7. PDF reader
- [ ] Single, pairs, book and slide views; crop; night mode; bookmarks; Apple Pencil notes; reference panel
### 8. Practice
- [ ] Metronome with count-in; tap tempo; auto-scroll
- [ ] Practice audio, YouTube link, waveform editor, loops, tempo trainer, bar follow (playhead)
### 9. Packaging
- [ ] Offline support; Android build; Google Play; privacy and terms pages


## Status: 12.0.0-alpha.4 (8 Dec 2026)
Built and tested against an in-memory Firebase mock only: sign-in/up/reset, show password, guest, Google (web), cloud library with search/filters/invites/delete/leave, open real songs with live sync and the same merge-on-save as Classic, keypad, bar copy/cut/paste/insert/move/delete, add line/section, song details, undo/redo, viewer read-only, local draft. Setlist and Reader tabs are honest placeholders. NOT yet tried on a real phone or against the real Firebase project.

## alpha.5 (9 Dec 2026)
Compact chord dock showing only the line being edited (follows you to the next line), split screen on wide landscape (chart left, keypad right), physical-keyboard typing, MIDI keyboard input, direct Apple Pencil/stylus drawing with ink bar, Save and Save as (copy to library, download file). Mock/desktop-browser tested only: pencil pressure/hover, MIDI hardware and iPad Safari still need a real-device try. Pencil ink is stored in the song as `strokes` but positioned for the facelift layout, so it will not line up in Classic.

## alpha.6 (9 Dec 2026)
Rebuilt on Classic's real data and tools. Fixes: bars were `div`s that iPhone Safari does not treat as tappable (added pointer cursor), first snapshot of a song with pending writes no longer leaves the chart empty, and an on-screen error banner shows any script error. Added: tap-to-edit title/artist/section names; per-line bar count (− / + under the selected line, in the keypad, and a Line options sheet: 1-12 bars, same for whole song, insert/duplicate/clear/delete line); bar options (time signature, text above bar, repeat barlines + plays, left/right barlines, chords per bar); type with the device keyboard from the keypad; % repeat previous chord; transpose and default bars per line in Song details; library `⋯` menu (open, rename, duplicate, share with roles/invites/link, add to setlist, delete/leave) and sorting; New song sheet; setlists (create, add, reorder, capo, rename, delete/leave, Perform); real Gig mode (read-only, light/dark, screen wake lock, tap zones + swipe for pages and songs, hold-to-exit, text size/Fit, pedal keys incl. learn, shared with Classic); Reader tab removed (PDFs will live inside the song sheet in S5); Save on a draft while signed in saves it to the library.
Still not in the facelift: setlist sharing, PDF-in-sheet, imports/export formats, practice audio, comments/history/notes, NNS display.

## alpha.7 status
- Keypad dock: drag/tap the handle to expand (full shows 3-line preview, all qualities and bass row); half hides the preview. Ghost-click guard after drag.
- Selection: bars, ranges (Extend / Shift+click / mouse drag / Shift+arrows), lines, section; copy/cut/paste before/after/replace, duplicate, clear chords, delete, move; repeat start/end, double bar.
- Library: ⋯ and long-press menu for the device draft; cloud menu adds Edit details, Copy, Download; Paste song.
- Front-of-chart editing of key/tempo/time/capo; header title focuses title.
- Gig: start sheet (song or setlist), GIG toggle (hold to exit), song prev/next/list, wake-lock re-request, multi-touch guard.
- Cache-busting query strings on all assets; version shown in More sheet.

## New direction (alpha.7 → step 1)
Rebuilding features in a new codebase kept missing Classic's behaviour. The facelift is now **Classic's own code** (`index.html`, version `11.1.4-facelift.N`) restyled step by step. alpha.7 is kept in `alpha7/` as a reference for pieces worth porting (drag-expand keypad, range/line selection, Gig mode). See `PARITY.md`.
Steps: 1 base copy ✔ · 2 design tokens + tab bar + header · 3 library/setlists · 4 chart screen + keypad · 5 Gig · 6 port alpha.7 improvements.

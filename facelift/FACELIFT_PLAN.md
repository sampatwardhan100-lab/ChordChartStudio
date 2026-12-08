# Facelift plan

## Rules
1. Nothing from Classic is dropped. A phase is finished only when every item in the checklist below still works in the facelift.
2. Same data: the facelift reads and writes the same Firebase collections as Classic (`ccs_songs`, `ccs_setlists`, `ccs_invites`), so both stay usable side by side.
3. The Classic layout stays one switch away until the facelift passes every item.
4. Phone first (360, 390, 412 px), then tablet, then desktop. Margins on all sides, 44 px touch targets, nothing under system bars.
5. Each phase runs the existing regression tests plus an overflow scan at the three phone widths before it is published.

## Phases
| Phase | What | Done when |
| --- | --- | --- |
| F0 | Project folder, working copy, design sample, this plan | Done |
| F1 | Skin: App Core colours, type, spacing, safe areas; every pop-up becomes a bottom sheet on phones | **Started (alpha.2):** pop-ups are bottom sheets on phones, chord keypad wraps and has safe-area margins, touch and motion polish. Still to do: full colour pass and checklist run on a real phone |
| F2 | Navigation: bottom tab bar on phones (Library, Setlist, Chart, Reader, You); side rail on tablets | **Phone tab bar done (alpha.3).** Tablet side rail moves into F4 with the three-pane layout |
| F3 | Bar and keypad sheets: the real bar menu, chord keypad and More menu in sheet form | Every bar action and keypad key present |
| F4 | Wide screens: three panes (setlist/library, chart, tools) with a bottom play bar | Works on 1024 and 1440 px |
| F5 | Library, Setlist, Reader and Account screens rebuilt on the new layout | Checklist sections 5 to 8 pass |
| F6 | Polish: animations, haptics, offline build, Android and Play packaging | Beta with band testers |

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

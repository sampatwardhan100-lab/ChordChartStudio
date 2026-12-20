# Chord Chart Studio source (v12.0.0)

The website at the repo root is built from the files in this folder.

| File | What it is |
| --- | --- |
| `app.jsx` | The whole app (React, JSX) |
| `shell.html` | The page around it: head, styles, Firebase setup, the built-in PDF reader library |
| `extra.css` | Real Book look, chord fonts, dark app colours |
| `mk.mjs` | Puts the three together into one single-file app (used by the Android build) |
| `build.mjs` | Turns that single file into the fast website files: `app.js`, `app.css`, `firebase.js` |
| `build.sh` | Runs both. From the repo root: `sh src/build.sh ccs-v12-0-1` (the last part is a new offline-cache name; change it every release so phones pick up the update) |

The old Classic app (v11.1.4) is kept unchanged in `/classic/` (live at `/ChordChartStudio/classic/`).

## History
v12.0.0 (20 Dec 2026): the /next test build became the main app. Old test copies (`next-4`, `facelift-7v`, `facelift-7x`) were removed; they are in git history. `/next/` now forwards to the main app.

What the /next rounds added over Classic:


**Faster chord entry**
- New keypad: tap a root (A–G) first. ♯/♭, the quality row (m, maj7, m7, 7, dim, aug, sus4) and extensions (6, 9, 11, 13, add9, /) work on the chord you are on. "More" has m7b5, dim7, 7sus4, 7b9, 7#9, alt and others, plus Hold / Stop / Dot / Tie.
- Chord chips: every chord already used in the song sits on top of the keypad. One tap puts it in and moves on.
- Big **Next bar** and **Split bar** (adds another chord to the bar) buttons.
- Keyboard: **Space** adds another chord to the bar (up to 4), **Tab** goes to the next bar, Shift+Tab goes back, Enter goes to the next chord.
- Auto jump is now off by default (the Auto button on the keypad turns it on; the setting is remembered).

**Chord look** (Tools > Chord style / Appearance). The Even chord text option was removed; chord text keeps the Classic look.
- New chord styles: `C△7 Cm7 Cø7` (default) and `C△7 C−7` (Real Book).
- **Sheet look: Real Book** (Tools > Appearance): handwritten jazz chart look with the free Petaluma Script font (Steinberg, SIL Open Font License, see fonts/OFL.txt). Big root, small raised ♭/♯, small low chord types, pen-drawn △ and °, slash bass below, boxed section names, no bar numbers. Gig mode, PDF and JPG follow it. Pairs well with the C△7 chord style.
- Chord size −/+ (70–150%), bar numbers (start of line / every bar / off), section colours (verse, chorus, bridge…).

**Bar menu** (tap a bar, then the blue ••• button; or double-click, right-click, long-press)
- One panel of grouped tiles: repeats & jumps (repeat start/end, plays x2…, repeat previous %, Segno, Coda, To Coda, Fine, every D.C./D.S. variant, 1st/2nd/3rd endings), bar lines & rows (single/double line, **start new row here**, **join row above**, insert, move), meter/tempo/key from this bar, text above the bar, copy/cut/paste/clear/delete, and "All options" for the old dialog.

**Easier start and sharing**
- Opens straight into the editor without signing in (sign in from the Sign in button when you want the cloud). Shared `?song=` links still ask you to sign in.
- **View link, no sign-in needed** (Share dialog): the chart travels inside the link, so anyone can open, transpose, print or use Gig mode, with no account. It is a snapshot; send a new link after changes. "Edit a copy" turns it into your own chart (your previous chart is kept in My songs).
- **iReal Pro import**: Import many accepts iReal Pro playlist .html files; Import text accepts pasted irealb:// links. Anything that could not be shown (fermatas, rhythm slashes, long text, small alternate chords) is listed next to the song before you add it.

### Update 4 (Settings and Tools reorganised)

- **Tools** (top bar "Tools", phone menu "All tools") now only holds actions, in groups: Song, Import & export, Play & practise, Write & draw, Library & band, Help. It links to Settings.
- **Settings** (gear) is one window with sections: Chords, Chord text, Sheet & fonts, Page & layout, Keypad & typing, App. Each row says whether it applies to **this song** or **this device**. The old Preferences window and the settings inside Tools are gone.
- **Chord text**: number fields in px for main letter, flat/sharp, chord type letters (m, maj, sus, add, dim, aug), numbers and bass note, with Low / On line / Raised for flat/sharp, chord type and numbers. Presets: Classic, Balanced, Even, Book. Live preview.
- **Fonts**: Automatic, Clean (Inter), Real Book pen (Petaluma Script), Marker (MuseJazz Text, SIL OFL, fonts/OFL-MuseJazzText.txt), Printed (serif).
- **Section colours**: pick a colour for each section type (14 colours).
- **Keypad**: all rows always shown (greyed until you pick a root); More stays open by default and remembers your choice. The header counts lines and bars through the whole song (e.g. "Chorus · Line 9 · Bar 33"). Chord history adds new chords at the right end, scrolls to the newest, and has a Clear button.

### Update 5 (easier to use)
- One-row top bar. Tap the song title to edit title, artist, key, tempo, time and capo. Save chip shows where the chart is kept.
- Chart: empty bars show a light dot, one small ••• button for the bar menu, sidebar off by default, the bar you edit stays above the keypad. Bar menu shows song-wide line and bar numbers and has a "Whole line" group (move, copy, cut, paste, add bar, page break, delete).
- Keypad: Compact / Full size (remembered), bigger keys on iPad, two columns in landscape, hold a history chord to remove it.
- Fewer pop-up messages; small one-time hints instead of the auto tour.
- Gig mode: tap the left or right edge to turn pages; a strip shows the clock, song timer, page and next song. Long chords shrink to fit their slot. App colours can be Light, Dark or Match device.
- Start screen with templates (blank, song form, 12-bar blues, 32-bar AABA, ii–V–I), open/paste/import and recent songs.


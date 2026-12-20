# Chord Chart Studio

A chord chart editor and score reader that runs in the browser: https://sampatwardhan100-lab.github.io/ChordChartStudio/

- Start from a template (song form, 12-bar blues, 32-bar AABA, ii–V–I) or open, paste and import charts (PDF, MusicXML, Guitar Pro, MIDI, text, pictures, iReal Pro)
- Fast chord keypad with chord history, Real Book look, chord text sizes and fonts
- PDF scores: full-screen reader with two-page view, crop, night mode, bookmarks and Apple Pencil notes
- Setlists and Gig mode with tap-to-turn pages, page-turn pedals, clock and song timer
- Practice audio with loops, a tempo trainer and a waveform editor
- Share charts by link (no sign-in) or sign in to edit live with your band
- Export to PDF, JPG, text and ChordPro

Version 12.0.0

## Folders
- Root: the website (built files: `index.html`, `app.js`, `app.css`, `firebase.js`, `sw.js`, `fonts/`, `vendor/`, icons, privacy and terms pages)
- `src/`: the source and build tools (see `src/README.md`)
- `classic/`: the previous main version (v11.1.4), unchanged, as a fallback
- `facelift/`: the separate redesign, to be combined later
- `android-app/`: the Android (Capacitor) project; see `PLAY_STORE.md`
- `next/`: forwards old /next links to the main app

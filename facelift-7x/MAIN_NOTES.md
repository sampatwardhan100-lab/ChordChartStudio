# Notes for the main (Classic) version

Things found while building the facelift. Classic is **not** changed. Ask for any of these when you want them in main.

## Bugs found in Classic
1. **EZ mode turns major-seventh chords into minor.** `Fmaj7` becomes `Fm` (and `Cmaj9` becomes `Cm`) because the simplify pattern matches the "m" in "maj".
   Where: `index.html`, in `formatAndRenderChord`, the line `const match = p.match(/^([A-G][#b♯♭]?)(m|min|dim|aug|sus)?/i)`.
   Fix (already used in the facelift): `(min|m(?!aj)|dim|aug|sus)?`.

## Differences by design (not bugs)
- Capo: Classic keeps capo as a view setting per setlist song. The facelift stores it with the song (Capo box on the chart page) and also uses it for capo shapes in View.

## Facelift ideas that could be brought to main (only if wanted)
- Tap or hold on a bar: tap opens the keypad, long-press or right-click shows line tools (Line − / +, Select line, Line options), tapping empty space clears the selection.
- Hold and drag on touch to select a range of bars, across lines and sections, with edge auto-scroll like Photos.
- "New section here": split a section at the selected bar (cuts the line if needed).
- Bar options: endings, Segno/Coda/D.S./D.C. toggles with one-tap chips (Classic has these in NavChips).
- Hold, Stop, Dot and Tie buttons in the keypad.
- View sheet that groups notation, instrument, chord style and easy mode in one place.

(Add new findings below, newest last.)

- 7k: comments and private notes in the facelift use the same Firestore paths as Classic (`comments`, `private/<uid>`, `versions`), so notes written in one show in the other. Private notes for an unsaved draft use a separate local key (`ccs_pn_l:draft`).

## 7l (import / export)
- Classic's own "Export as text" output starts a section with a lone `[Verse]` line, but Classic's `parseChordPro` reads a lone `[Name]` as a chord called "Name", and ignores the `Key/Tempo/Time` header. So text exported from Classic does not read back into the same sections. The facelift's `ccs-io.js` turns a lone non-chord `[Name]` into a section name and reads the header first. Same fix could go into Classic's `parseChordPro`.

## 7o (setlist extras)
- Classic's `ccsNorm` (setlist "Build from a list of titles") turns an apostrophe into a space, so a pasted "whats going on" does not match the song "What's Going On" (curly ’ too). Fix: strip `'`, `’`, `‘` before the other replacements. Facelift's `ccs-io.js` already does.

## 7r (MIDI / MusicXML)
- Classic has no "export chart as MIDI". Facelift 7r adds one (`songToMidi` in `ccs-io.js`: block chords + bass, tempo, time signature, section markers, repeats expanded). Classic's MIDI/MusicXML importers were copied unchanged into `ccs-imp.js`.
- Classic's MIDI reader splits a 3/4 bar with two chords into eight slots instead of two (the 1.5-beat grid does not fit its 1/2/4/8 slot search). Minor; seen only on odd divisions.

## 7t / 7u (PDF scores, Gig auto-turn)
- Facelift reads the same IndexedDB `ccs_pdfscores` as Classic (same origin), so scores added in Classic appear in the facelift and the reverse. Score songs use Classic's `pdfRef {id,name,from,to,pages}`. pdf.js is shipped as `facelift/vendor/pdf.min.mjs` + `pdf.worker.min.mjs` (extracted from Classic's inline copy).
- Classic could offer an "auto-turn page" in Gig mode as the facelift now does (page time from tempo x bars on the page, or a fixed 20-60 seconds).

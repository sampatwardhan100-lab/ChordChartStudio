# /next test build of Classic (v11.2.0-next)

`next/` is a fast, pre-built copy of the Classic app with a few ideas taken from ChordCharter.
The main Classic app (`/index.html` at the root) is not changed by any of this.

Live: https://sampatwardhan100-lab.github.io/ChordChartStudio/next/

## What is new in this test build

**Faster chord entry**
- New keypad: tap a root (A–G) first. ♯/♭, the quality row (m, maj7, m7, 7, dim, aug, sus4) and extensions (6, 9, 11, 13, add9, /) work on the chord you are on. "More" has m7b5, dim7, 7sus4, 7b9, 7#9, alt and others, plus Hold / Stop / Dot / Tie.
- Chord chips: every chord already used in the song sits on top of the keypad. One tap puts it in and moves on.
- Big **Next bar** and **Split bar** (adds another chord to the bar) buttons.
- Keyboard: **Space** adds another chord to the bar (up to 4), **Tab** goes to the next bar, Shift+Tab goes back, Enter goes to the next chord.
- Auto jump is now off by default (the Auto button on the keypad turns it on; the setting is remembered).

**Chord look** (Tools > Chord style / Appearance)
- New chord styles: `C△7 Cm7 Cø7` (default in this build) and `C△7 C−7` (Real Book).
- Chord text: **Even** (default) draws m, maj, sus, add, dim, aug and the numbers one size, raised after the root; **Classic** keeps the old look (small letters on the line, bigger raised numbers).
- Chord size −/+ (70–150%), bar numbers (start of line / every bar / off), section colours (verse, chorus, bridge…).

**Bar menu** (tap a bar, then the blue ••• button; or double-click, right-click, long-press)
- One panel of grouped tiles: repeats & jumps (repeat start/end, plays x2…, repeat previous %, Segno, Coda, To Coda, Fine, every D.C./D.S. variant, 1st/2nd/3rd endings), bar lines & rows (single/double line, **start new row here**, **join row above**, insert, move), meter/tempo/key from this bar, text above the bar, copy/cut/paste/clear/delete, and "All options" for the old dialog.

**Easier start and sharing**
- Opens straight into the editor without signing in (sign in from the Sign in button when you want the cloud). Shared `?song=` links still ask you to sign in.
- **View link, no sign-in needed** (Share dialog): the chart travels inside the link, so anyone can open, transpose, print or use Gig mode, with no account. It is a snapshot; send a new link after changes. "Edit a copy" turns it into your own chart (your previous chart is kept in My songs).
- **iReal Pro import**: Import many accepts iReal Pro playlist .html files; Import text accepts pasted irealb:// links. Anything that could not be shown (fermatas, rhythm slashes, long text, small alternate chords) is listed next to the song before you add it.

## How to rebuild

The source is `next-src/ccs-next.jsx` (Classic's app code with the changes above). The page head, styles and Firebase setup are read from the root `index.html`.

```
(cd next-src && npm i --no-save @babel/core @babel/preset-react esbuild tailwindcss@3)
node next-src/mk.mjs index.html next-src/ccs-next.jsx /tmp/src.html
node next-src/build.mjs /tmp/src.html next ccs-v11-2-0-next2   # last value = new cache name for sw.js
```

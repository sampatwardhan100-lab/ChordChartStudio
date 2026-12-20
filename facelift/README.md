# Chord Chart Studio · Facelift project

Separate from the main app (repo root = Classic, which stays complete and keeps getting fixes).

- `index.html` + `app.js`, `extra.js`, `style.css`, `ccs-*.js` : the facelift (alpha.7 design). Classic's features are ported in step by step; see PARITY.md.

Live: `/ChordChartStudio/facelift/` (the main app v12 is at `/ChordChartStudio/`, old Classic at `/ChordChartStudio/classic/`).

## 9A (Dec 20 2026): ideas from main v12
`ccs-v12.js` adds: chord history row in the keypad, song-wide bar/line in the keypad header, templates for new songs (cloud and draft), view links (`#view=`, same format as main), Chord text / font / section colour / bar number settings (Settings → Look), auto-shrink of long chords, Gig clock and song timer, guest start on a first visit. Backup of 8Zh: ChordChartStudio-Facelift-8Zh-backup-2026-12-20.zip (sent in chat) and git history.

## Update (alpha.7c)
`/facelift/` is the alpha.7 design (bottom tab bar, bottom sheets, drag-expand keypad). The Classic copy was removed; Classic stays untouched at the repo root.
Bar interaction: tap = keypad; long-press / right-click = line tools (Line −/+, Bar menu, Select line, Line options); tapping elsewhere dismisses them.

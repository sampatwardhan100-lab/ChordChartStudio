
## Beat positions and audio (facelift 7A/7B)
- Facelift stores optional `bar.pos[]` (beats from bar start, e.g. 2.5 = "&" of 3). Classic ignores it and may drop it when it re-saves a song. Idea for Classic: draw chords at their beat and keep `pos`.
- Classic's chart packs chords at the left of the bar; the facelift uses equal-width slots so chart, Gig and exports agree.
- Practice audio in the facelift shares Classic's IndexedDB (`ccs_audio_v1`) and `song.audio` (id, kind, name, start, end, pitch, bpm). YouTube links are not played in the facelift yet.
- Audio sync (facelift 7C): marks[] on a track = start time (s) of each played bar, for drifting tempos; bpm + start still work as in Classic. Idea for Classic: tap-to-sync bars and the sweeping playhead.
- Tags (facelift 7F): `song.tags` (array of strings, up to 12) lives inside the song content, so rules and sync already allow it. Classic's own save may drop it. Idea for Classic: show and filter by tags.
- Fixed in 7F: the facelift's save cleanup used to drop `marks` on audio tracks (tap-synced bar times). `pos` on bars was already kept.
- Capo vs transpose (facelift 7G): `song.capoMode` = 'shapes' (capo number plus shapes, like Classic) or 'label' (number only, chords unchanged); app default in Settings. View-only transpose is per song per device (`ccs_vtr`). Idea for Classic: add the same Number-only capo option; Classic always shows shapes.
- Facelift Gig used the open chart song's capo for every setlist song; fixed in 7G.
- Tags (7H): library results bar when a tag filter or #search is active: Add all to setlist / Practice back to back (Gig with a temporary queue, no setlist saved). Idea for Classic: same.
- Smart setlists (7I): setlist doc field smartTag; items carry auto:true. Idea for Classic: ignore/keep unknown fields.
- Facelift 7J-7L: setlist booklet PDF (CCSPDF.booklet); imports of zip/OnSong/docx/iReal (ccs-imp.js: ccsZipAll, ccsDocxText, ccsSheetToCho, ccsIrealSongs); song.midiPC {prog, ch}; backup restore rebuilds setlists by title+artist. Backup bug fixed: items without a capo were saved with capo 0, which would override the song's capo on restore.
- Facelift 7M: score markings are stored in the Classic 'ccs_pdfscores' DB, 'ann' store under key fl_<fileId> (Classic's own ann records are untouched). Bookmarks go in the file record's bookmarks array (same field Classic reserved).
- Facelift 7N/7O: pdfRef.order = [{f:fileId,p:pageIndex}] (custom page list); links stored in the score file record's links array; audio analysis is device-local (not saved).
- Facelift 7P: tie (_T) is drawn as an arc to the next chord across the bar line (screen via drawTies, PDF via arc ops). Classic shows a small glyph only.

7Q: startup view no longer flashes chart; setlist actions icon-only with hover / long-press labels (data-tip).

8A: iteration 8 starts here. Backup of 7V: /facelift-7v/ (do not modify).

8F: new file ccs-lib.js (library select/duplicates/folders); ccs-pos.js gained tunings + ukulele. Classic untouched.

# Plan: making the facelift the main app (Classic stays untouched until you say so)

1. **Trial (now).** Band members install the new app next to Classic (More → Install app, or the experimental Android APK). Same songs, same login, same Firebase.
2. **Checklist.** Everyone runs PHONE_CHECKLIST.md once on their device (use More → Diagnostics → Copy report for anything odd).
3. **Gaps to close first.** Anything Classic does that the facelift does not (list them here as found). Band Sync needs the one Firestore rule from FIRESTORE_RULES_NOTE.md.
4. **Switch.** Copy facelift/ over the repo root (keep the old root as /classic/), keep the same sw.js scope rules, and update the manifest/icon paths.
5. **Fallback.** /classic/ and /facelift-7v/ stay as frozen backups. Rolling back is copying the folder back.
Nothing in steps 1-3 changes Classic.

# One database rule needed for Band sync

Band sync (Gig → Sync) writes a small `live` field on the setlist document: which song and bar the leader is on.
The current rules only let editors change `items`, `title`, `rev`, `updatedAt` and `updatedByName`, so the write is refused
and the app shows "Band sync is not allowed by the database rules yet." Nothing else is affected.

Add this to the `ccs_setlists` update rules in the Firebase console (Firestore Database → Rules), next to the existing editor rule.
Adapt the helper names to the ones your rules already use:

```
// Band sync: owners and editors may write only the `live` field
allow update: if request.auth != null
  && (resource.data.members[request.auth.uid].role in ['owner', 'editor'])
  && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['live']);
```

Followers only read the setlist, which they can already do. Classic ignores the `live` field.

---

# Second optional rule: sync settings across devices

Settings sync keeps one small document per person, `ccs_users/<your uid>`, holding theme, skin, top bar, folders, swipe actions and similar preferences.
Until this rule exists the app shows "Waiting for one database rule" in Settings → App & help → Sync across devices, and keeps everything on the device as before.

Add this next to the other `match` blocks (inside `match /databases/{database}/documents { ... }`):

```
match /ccs_users/{uid} {
  allow read, write: if request.auth != null && request.auth.uid == uid;
}
```

Only the signed-in person can read or write their own document. Classic does not use this collection.

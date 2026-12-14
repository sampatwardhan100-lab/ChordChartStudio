# Firestore rules for the Facelift (published 14 Dec 2026)

The full, current rules are kept in `facelift/firestore.rules.txt` (Classic v9.1 rules plus the two additions below).
Paste that file into Firebase console → Firestore Database → Rules → Publish.

## 1. Band sync (Gig → Sync)
Inside `ccs_setlists` → `allow update`, one extra branch:

```
|| ( resource.data.members[me()].role in ['owner', 'editor']
  && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['live']) )
```
Owners and editors write only the small `live` field (which song and bar the leader is on). Viewers only read. Classic ignores `live`.

## 2. Settings sync across devices
A new block before the final "closed" rule:

```
match /ccs_users/{uid} {
  allow read, write: if signedIn() && me() == uid;
}
```
One document per person (`ccs_users/<uid>`): theme, skin, top bar, folders, swipe actions, tuning. Only that person can read or write it.

## How to check
- Settings → App & help → Sync across devices → Sync now: should say "In sync".
- Gig mode → Sync on a setlist should no longer say "not allowed by the database rules".


## 8X: score sync (one more block)
Paste this next to the `ccs_users` block (it is already in `firestore.rules.txt`):

```
match /ccs_scoremeta/{docId} {
  allow read: if signedIn() && (resource == null || resource.data.ownerUid == me());
  allow create: if signedIn() && request.resource.data.ownerUid == me();
  allow update: if signedIn() && resource.data.ownerUid == me() && request.resource.data.ownerUid == me();
  allow delete: if signedIn() && resource.data.ownerUid == me();
}
```
Holds each score's details and pencil marks (the PDF/picture itself lives in the person's own Google Drive). Only the owner can read or write.

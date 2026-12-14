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

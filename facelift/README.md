# Chord Chart Studio · Facelift project

The facelift is a separate project from the main app. The main app (the repo root, "Classic") stays complete and keeps receiving fixes. The facelift re-skins and re-organises the same app with the Mobile Core / App Core design system, and **must keep every existing feature** before it can replace anything.

- `index.html` is the working copy of the app (starts at Classic v11.1.4, labelled 12.0.0-alpha.1). It uses the same Firebase project, so the same account, songs and setlists appear in both.
- `design-sample/` is the clickable design reference (made-up songs). It is a picture of the goal, not the app.
- `FACELIFT_PLAN.md` holds the feature checklist and the phases.

Live: `/ChordChartStudio/facelift/` (Classic is at `/ChordChartStudio/`).

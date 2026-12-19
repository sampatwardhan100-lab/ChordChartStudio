# Publishing Chord Chart Studio on Google Play

The Play version is a **Trusted Web Activity (TWA)**: a small Android app that opens
`https://sampatwardhan100-lab.github.io/ChordChartStudio/` full screen, with no browser bar.
Whenever you update this repository, the Play app updates too. You only upload a new
Android build if you change the app's name, icon or package settings.

The website is already set up for this: it has an install manifest, icons, a service worker
(`sw.js`) so the app opens offline, a privacy policy and an in-app account deletion option.

---

## 1. Make the Android package (PWABuilder, about 10 minutes)

1. Go to **https://www.pwabuilder.com** and enter
   `https://sampatwardhan100-lab.github.io/ChordChartStudio/`.
2. Click **Package for stores**, then **Android**, then **Generate Package** (pick the Google Play option, not "Other Android").
3. Check these options:
   - **Package ID**: something permanent, e.g. `io.github.sampatwardhan100lab.chordchartstudio`.
     You can never change it after publishing.
   - **App name** `Chord Chart Studio`, **Launcher name** `Chord Chart`.
   - **Version** `1` / version name `11.1.1`. Each new upload needs a higher version number.
   - **Signing key**: "Create new".
4. Download the zip. It contains:
   - `*.aab`: the file you upload to Play.
   - `*.apk`: for installing on your own phone to test.
   - `signing.keystore` and `signing-key-info.txt`: **back these up somewhere safe and private,
     and never commit them to GitHub.** You need them to sign every future update.
   - `assetlinks.json`: used in step 2.

## 2. Prove you own the website (removes the browser bar)

Android looks for this file at the **root** of the domain:
`https://sampatwardhan100-lab.github.io/.well-known/assetlinks.json`

Your app lives in a sub-folder (`/ChordChartStudio/`), so the file can't go in this repository.
You need a second repository for the domain root:

1. On GitHub, create a **public** repository named exactly `sampatwardhan100-lab.github.io`.
2. Add these files to it:
   - `.well-known/assetlinks.json`: the file from the PWABuilder zip.
   - `.nojekyll`: an empty file. Without it, GitHub Pages hides folders that start with a dot.
3. In that repository: **Settings → Pages → Deploy from branch → main / root**.
4. After a minute, open the URL above in a browser and check you see the JSON.

You add a second fingerprint to this file in step 4.

## 3. Google Play Console

1. Sign up at **https://play.google.com/console** (one-time US$25 fee, plus ID verification).
2. **Create app**: name *Chord Chart Studio*, type *App*, *Free*.
3. Fill in **App content**:
   - **Privacy policy**: `https://sampatwardhan100-lab.github.io/ChordChartStudio/privacy.html`
   - **Ads**: No ads.
   - **App access**: some features need sign-in. Give reviewers a test account email and password,
     or explain that guest mode works without an account.
   - **Content rating**: fill in the questionnaire (a music utility with user-generated content shared only with people you invite).
   - **Target audience**: 13 and over (the privacy policy says the app is not for children under 13).
   - **Data safety** (based on `privacy.html`):
     - Collected: **Name**, **Email address** (account management), **Other user-generated content** (song charts, notes, setlists: app functionality).
     - Not shared with third parties, no ads, no analytics.
     - Data is encrypted in transit: **Yes**.
     - Users can request deletion: **Yes**. Deletion URL:
       `https://sampatwardhan100-lab.github.io/ChordChartStudio/privacy.html#delete-account`
       (users can also sign in on the website and choose account menu → Delete account).
     - Account creation is optional (guest mode).
4. **Store listing**: short description (up to 80 characters), full description (the feature list
   in `readme.md` works well), 512×512 icon (`icon-512.png`), a 1024×500 feature graphic and at least
   2 phone screenshots. Tablet screenshots are recommended, since the PDF reader and Pencil notes suit tablets.

## 4. Upload and link the signing key

1. **Test and release → Testing → Closed testing → Create release** and upload the `.aab`.
   Accept **Play App Signing** when asked.
2. Go to **Test and release → Setup → App signing** (sometimes labelled *App integrity*) and copy the
   **SHA-256 certificate fingerprint** of the *App signing key*.
3. Add it to `assetlinks.json` in the `sampatwardhan100-lab.github.io` repository, next to the
   PWABuilder fingerprint that's already there:
   ```json
   "sha256_cert_fingerprints": ["<PWABuilder fingerprint>", "<Play app signing fingerprint>"]
   ```
   Without this, people who install from Play see a browser address bar at the top of the app.

## 5. Testing requirement, then production

New **personal** developer accounts must run a closed test with **at least 12 testers opted in
for 14 days in a row** before production access is unlocked. Invite friends or bandmates by email
in the closed-testing track, then ask them to keep the app installed for the two weeks.
After that, apply for production access in the Console, then promote the release to **Production**.
Google's review usually takes a few days.

## Updating later

- **App changes** (anything in `index.html`): push to this repository as usual. Play users get them automatically.
  If an update seems slow to appear, change `CACHE = 'ccs-v1'` in `sw.js` to `ccs-v2` (and so on).
- **Name, icon, package or Android settings**: rebuild in PWABuilder with the **same package ID and your
  saved `signing.keystore`**, raise the version number, and upload the new `.aab`.


## Just want an APK to try on your phone?
Run the **Build Android APK** workflow (GitHub -> Actions). It builds `android-app/` and gives you an installable `app-debug.apk`. It is for testing only; use PWABuilder above for the Play Store file.


## Faster, offline-ready version (`next/`)
The folder `next/` holds a pre-built test copy of the app (version 11.2.0-next, with the ChordCharter-inspired changes listed in `next-src/README.md`) that starts faster and opens offline after
the first visit. Try it at https://sampatwardhan100-lab.github.io/ChordChartStudio/next/ on your phone. If it works for you,
ask Claude to "promote next to the main site"; then run PWABuilder on the main address.
Libraries (React, jsPDF, html2canvas, Firebase, icons) are still downloaded from public CDNs the first time, then saved on the device.

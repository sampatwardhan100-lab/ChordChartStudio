# Chord Chart Studio: Android app (Capacitor)

This folder is a **template**, not a ready-to-open Android Studio project. The `android/` folder that
Android Studio needs is created by the steps below. Opening this folder in Android Studio directly will not work.

## Easiest: let GitHub build it
1. On GitHub open **Actions -> Build Android APK -> Run workflow**.
2. Wait about 3 minutes, then open the repository **Releases** page and tap `ChordChartStudio-test.apk` (it is also attached to the run as a zip).
3. Copy `app-debug.apk` to the phone, open it and allow "install from this source" when asked.

The debug APK is for your own phones and testers. For Google Play, follow `PLAY_STORE.md` in the main folder.

## On your own computer (Android Studio)
You need: Node 20 or newer, JDK 21 (Android Studio Ladybug or newer includes one), Android Studio.

1. Copy `ccs-single.html` from the main folder into this folder as `ccs.html`, then delete the one line containing
   `navigator.serviceWorker.register` (the app is stored inside the Android app, so it doesn't need it).
2. In a terminal inside this folder:
       npm install
       npm run build
       npx cap add android
       npx capacitor-assets generate --android
       npm run sync
3. In Android Studio choose **File -> Open** and pick the new **`android`** folder inside this folder (not this folder itself).
4. Wait for "Gradle sync" to finish, plug in the phone with USB debugging on, and press Run.

## Notes
- Sign in with email and password works in the app. Google sign-in is hidden in the native app.
- In the Firebase console, Authentication -> Settings -> Authorized domains, make sure `localhost` is listed.
- Songs and PDF scores are stored on the phone.

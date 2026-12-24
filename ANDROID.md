# Android app: how to finish the APK

`android/` is the whole app. It opens https://pshr-franchise-manager.netlify.app full screen through the phone's Chrome, and opens WhatsApp joining links directly. Nothing is built yet.

GitHub's build job (`.github/workflows/android.yml`, this branch only) has never run: on 24 December 2026 GitHub refused it because the account's billing was locked.

To build without GitHub, the workspace must be able to reach `dl.google.com` and `repo.maven.apache.org`. Then:

1. Install the Android command line tools, `platforms;android-36` and `build-tools;35.0.0`. JDK 17 or newer.
2. In `android/`: `gradle assembleRelease` with Gradle 8.14.3. The result is `app/build/outputs/apk/release/app-release-unsigned.apk`.
3. Make a signing key, or use the owner's if there is one. Never put it in this repository. Give the owner a copy to keep: updates must be signed with the same key.
4. Put the key's SHA-256 fingerprint in `online/web/.well-known/assetlinks.json` and `site/.well-known/assetlinks.json` on `main`, or the app shows an address bar. No APK has been given out yet, so replacing the fingerprint there is safe.
5. Sign with `apksigner`, check with `apksigner verify --print-certs`, and test on a real phone: open the app, then open a joining link.

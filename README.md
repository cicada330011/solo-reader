# Solo Reader (personal build of Folio, GPL-3.0)
App by Solo AIR.
Based on https://github.com/proclus381/folio . Keep LICENSE and COPYRIGHT.

Setup (Node 22+): `npm ci && npm run sync`

Android APK: `npm run android` (Android Studio > Build > Build APK), or push to a private
GitHub repo and download `apk` from the Actions run.
Note: a GitHub-built debug APK gets a new signing key each run, so updating means
uninstalling first. Back up inside the app before that.

iPhone (needs a Mac with Xcode; iOS has no APK): `npm run ios`, choose your Team under
Signing & Capabilities, then Run. A free Apple ID install expires after 7 days.

Rename: `sh rename.sh "MyName"`. App code is in `www/`; run `npm run sync` after changes.

## Web version (GitHub Pages)

The web app is the static site in `www/`. The `Web` GitHub Actions workflow deploys
that directory to GitHub Pages when changes are pushed to the `main` branch (or
when the workflow is run manually). In the repository settings, set **Pages → Build
and deployment → Source** to **GitHub Actions**.

Books, reading positions and annotations are stored locally by the browser in
IndexedDB; they are not uploaded to GitHub. Reopen the same Pages URL in the same
browser profile to use the same local library. Clearing that site's browser data,
using a different browser/profile/device, or browser storage eviction can remove or
separate that local library. Use the in-app ZIP backup to move or protect a library.
Browser storage quota is controlled by the browser/device and is not a guaranteed
10 GB allocation.

## Private Android signing

Do not use the automatically generated debug APK as the long-term update channel:
GitHub-hosted debug builds may have different signing certificates. A release build
uses the persistent key configured locally in `android/keystore.properties`.

On Windows, create a folder outside this repository and generate the key once:

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\Documents\SoloReaderSigning"
keytool -genkeypair -v -keystore "$env:USERPROFILE\Documents\SoloReaderSigning\solo-reader-release.p12" -storetype PKCS12 -keyalg RSA -keysize 4096 -validity 10000 -alias solo-reader
```

Copy `android/keystore.properties.example` to `android/keystore.properties`, then
replace its path and password placeholders with the values you chose. Use forward
slashes in the Windows path. Build future personal updates with
`cd android; .\gradlew.bat assembleRelease`. The release build is intentionally
signed with this same key each time; do not generate a replacement key for updates.

Keep at least two secure backups of the `.p12` file and remember both passwords.
If the key is lost, Android will not accept a differently signed APK as an update;
you would have to uninstall the app, which risks losing its local books. Never commit
the key or `keystore.properties` to GitHub.

Web / GitHub Pages: run `npm run build:sw` after any change in `www/`, then deploy the contents of `www/`.

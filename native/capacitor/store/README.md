# Store release guide

Nothing here uploads by itself. Every submission needs the owner's go-ahead.

## Android upload key (once)

Make it on your own computer, outside the repository. Google must reset it if it is lost.

```bash
keytool -genkeypair -v -keystore C:/Users/ramcs/keys/swara-upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
```

Keep the file and its password in a password manager, with an offline copy. For CI builds, add the GitHub secrets
listed in [docs/RELEASING.md](../../../docs/RELEASING.md).

## Build the bundle on Windows

Set the four `SWARA_KEY…` variables in your own terminal, then run the script from `native/capacitor`:

```powershell
$env:SWARA_KEYSTORE_PATH = 'C:/Users/ramcs/keys/swara-upload.jks'
$env:SWARA_KEY_ALIAS = 'upload'
$env:SWARA_KEYSTORE_PASSWORD = Read-Host 'Key password' -MaskInput
$env:SWARA_KEY_PASSWORD = $env:SWARA_KEYSTORE_PASSWORD
./scripts/build-android.ps1 -VersionCode 1
```

`VersionCode` must be higher than every version code already uploaded to Google Play.

## Google Play forms

| Form                                      | Answer                                                                                    |
| ----------------------------------------- | ----------------------------------------------------------------------------------------- |
| App ID                                    | `com.architonixlabs.swara` (permanent after the first upload)                             |
| App or game, price                        | App, free                                                                                 |
| Category                                  | Music & Audio                                                                             |
| Privacy policy                            | https://swara.arxlabs.app/privacy.html (deploy the website first)                         |
| Trader status, Terms of Service           | Trader; https://swara.arxlabs.app/terms.html                                              |
| Data safety: collects or shares user data | No. The app has no internet permission                                                    |
| Ads                                       | None                                                                                      |
| App access                                | All parts work without special access                                                     |
| Content rating                            | No to violence, sexual content, language, drugs, gambling, location sharing and purchases |
| Target audience                           | 13 and over, so the rules for children's apps don't apply                                 |
| Financial, health, news, government       | No                                                                                        |
| Advertising ID                            | Not used                                                                                  |

Upload to **Internal testing** first, install it from Google Play on a real phone, and check: sound, Share, "Set as
ringtone" (refuse once, then allow), the Back button and an incoming call. Then ask for the production release.

## Files

- `text/`: title (30 characters), short description (80) and full description (4000)
- `android/`: icon, banner and phone pictures. `node store/frame.mjs <folder with raw pictures>` makes them again.

## iOS

Needs a paid Apple Developer account for Architonix Labs LLP. Until then CI only checks that the app compiles.

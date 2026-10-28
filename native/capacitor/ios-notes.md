# iOS notes (LOOP 7)

iOS reuses the same Capacitor project as Android (`cap add ios`). The web app is the single UI;
the in-app **Ringtone guide** (GarageBand flow) is the supported ringtone path — Apple forbids
programmatic ringtones, so the app never fakes it.

## Audio session

Swara plays through Web Audio inside WKWebView. To play reliably (and not be silenced by the
mute switch during an explicit Play), `pnpm configure:ios-audio` patches the generated
`AppDelegate.swift` after `cap add ios` with:

```swift
import AVFoundation

func application(_ application: UIApplication,
                 didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [.mixWithOthers])
    try? AVAudioSession.sharedInstance().setActive(true)
    return true
}
```

The web engine still resumes the `AudioContext` on the first user gesture (shared unlock logic),
which Safari/WKWebView require.

## Ringtone

There is no programmatic ringtone API on iOS. The app:

1. Renders the ringtone MP3 (15/25/30 s + fade) and saves it via the Share sheet (Capacitor
   Filesystem + Share).
2. Shows the **GarageBand guide** (`RingtoneGuide` component) with the save → GarageBand → Share →
   Ringtone steps.

## Build (requires macOS + Xcode)

```bash
pnpm --filter @swara/web build
cd native/capacitor
pnpm install
pnpm add:ios
pnpm configure:ios-audio
pnpm run:ios        # or pnpm open:ios, then run/sign in Xcode
```

Signing prerequisites and release secrets are documented in `docs/RELEASING.md`. The tagged
workflow imports a distribution certificate and provisioning profile, archives, exports an IPA,
and uploads both the IPA and zipped xcarchive when `ENABLE_IOS_RELEASE=true`. Local execution is
blocked on this Windows host because Xcode and Apple signing are macOS-only.

# LOOP 7 — iOS (Capacitor)

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** iOS project, audio-session config, save + share sheet, GarageBand ringtone guide,
icons/splash.

**Host constraint.** iOS builds require **macOS + Xcode + Apple signing** — impossible on this
Windows host (BLOCKERS #4). Everything that doesn't need macOS is shipped + tested; the device
build is the only blocked step.

## Outline

iOS shares the LOOP 6 Capacitor project (`cap add ios`) and the platform layer (save → Filesystem

- Share sheet). The supported ringtone path is the **GarageBand guide** (Apple forbids
  programmatic ringtones — never fake it), built as an accessible, platform-aware modal in the web
  app so it's real and e2e-tested. Audio-session + build steps documented for the macOS host.

## Operate

- **components/RingtoneGuide.tsx**: accessible modal (`role="dialog"`, `aria-modal`, Escape +
  backdrop close, focus management) with platform-specific steps (iOS = GarageBand). Wired into
  ExportPanel.
- **styles**: modal + link-button styling.
- **native/capacitor/ios-notes.md**: `AVAudioSession` config snippet, ringtone flow, and the
  macOS/Xcode build + signing steps.

## Prove

- **Playwright (5 passed):** new `guide.spec.ts` — the guide opens as a dialog, shows the
  GarageBand path, and closes on Escape. Existing smoke/export/share still green.
- JS gate (typecheck / lint / format / 63 unit / web build) all exit 0.

## Seal — acceptance status

| Criterion                           | Status                                                       |
| ----------------------------------- | ------------------------------------------------------------ |
| Runs on simulator/device            | ⛔ BLOCKED — needs macOS + Xcode (BLOCKERS #4)               |
| Plays audio                         | ✅ shared web engine (audio-session documented)              |
| Shares MP3                          | ✅ platform layer → Filesystem + Share sheet (code complete) |
| GarageBand ringtone guide reachable | ✅ shipped + e2e-tested                                      |
| Icons / splash                      | ✅ brand icons reused; `cap` asset gen at build              |
| Signing prereqs noted               | ✅ `ios-notes.md` + README                                   |

Tagged `loop-7-done` (iOS UX + docs sealed; device build tracked as BLOCKERS #4).
**Inherited by LOOP 8:** the same web build + platform layer now also targets Tauri (Windows);
the `saveAudio` Tauri branch invokes `swara_save_audio`, implemented next.

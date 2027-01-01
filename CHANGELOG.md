# Changelog

All notable changes to Swara. Format loosely follows [Keep a Changelog]; LOOPS are the unit of
delivery. Each sealed LOOP adds an entry.

## [Unreleased]

### Added

- **3D flower:** petals with veins and lacquer, lit by the sky of their scene, in low fog over a floor that
  mirrors the flower and the friends. Notes throw sparks. The video and the saved pictures show it too. It is on
  where the device can draw it well, and can be switched under Fine-tune (LOOP 29, ADR-0016).
- **Wishes:** choose an occasion on the first screen, type a name, and send. The message says the wish, both
  names and the link, and "Wish someone else" keeps everything but the name (LOOP 28, ADR-0015).
- **Greetings:** a wish is now a 12 to 20 second piece: an opening, the name, a melody for the occasion, the
  name again and a landing. Links made before this keep their tune.
- **Scenes:** fifteen drawn worlds around the flower, such as fireworks, lamps, kites, snow and a river. The
  same scene is in the video, the saved picture and the link preview.
- **Friends:** two small animals in every scene dance to the beat, sing, and jump when the name returns.
- **Note shapes:** an arch over the flower with one shape for each note, which hops when its note sounds.
- **Your own voice:** in the browser, record up to six seconds and it is laid over the tune in the video.
- **My people:** names and dates kept on the device, with a reminder on the page when a day is near.
- **Odia** translation, not offered on the page yet: it waits for a check by a native speaker.
- **Tune shape:** every name's melody gets a label read from its notes (Climber, Hill, Zigzag and five
  more), with a small drawing of its line (LOOP 27, ADR-0014).
- **Duet fit:** two names show on how many beats their tunes agree. A count, with no score. When fewer than
  six in ten beats agree the count is left out and a plain, kind sentence stands in its place.
- **Answer a tune:** the person who opens a link can add a name, hear the duet and send it back, without
  leaving that screen. Links can say who sent them.
- **Send video** as a main button on phones, and a preview of the exact message before sending.
- **Thirteen occasions** (New Year, Good morning, Good night, Congratulations, Get well soon, Good luck,
  Sorry, Miss you, Best friend, Holi, Raksha Bandhan, Makar Sankranti, Rath Yatra), a ready wish for each,
  and two sounds: Night raga and Spring raga.
- **Terms of service** page (`/terms.html`), linked from the privacy policy and from Google Play.

### Changed

- Sending the video is the main action where the phone can share files.
- Greetings are mixed with headroom, so that stacked bells and drums are no longer cut off flat.
- The occasion picker shows six, with the one in season first.
- Eid uses the Evening flute sound. "Indian ragas" is now "Raga scales".
- A duet keepsake shows both names.

## [1.2.0] — 2026-12-25

### Added

- **Send:** one large button opens the phone's share sheet, or WhatsApp on a computer, with a line that
  fits the occasion (LOOP 26, ADR-0013).
- **A greeting view for shared links:** the wish, Play and the flower, then "Make one with your name".
- **Small Play bar** while the main Play is out of sight, **Undo** after Surprise me and Random name, and
  **Escape** to stop.
- **Sound portrait:** every tune grows its own flower, one ring of petals per note, coloured by the
  mood. It opens in time with playback and can be saved as a looping GIF, a picture, or a portrait
  video with the tune (LOOP 25, ADR-0012).
- **Google Play release setup:** signed bundle script, store texts and pictures, real app icon and
  splash, and CI builds for the Play bundle and the iOS simulator.
- **Privacy policy** page for the website and apps, linked in the footer.

### Changed

- **New layout:** field, Play and the flower fit on the first screen of a phone; every other save format is
  under "More ways to save". Plainer words in English and Hindi, 44 px buttons, line icons instead of emoji.
- **Only pressing Play counts as a play;** restarts after a change do not.
- **Native apps are fully offline:** no internet permission, no counter requests, no service worker,
  and no cloud backup of saved tunes.
- **The melodic circuit draws only when something changes.** It redrew every frame, which kept a CPU
  core busy on Android.
- **Exports add notes to the renderer as it goes** instead of all at once. With the change above, a
  WAV export on the Android emulator went from 8.3 s to 4.0 s.

### Fixed

- **A shared link cut in the middle of an emoji** opened a blank page. Such text is now trimmed cleanly.
- **Sound that never starts** (for example during a call) now shows an error after 4 seconds.
- **Save to My tunes** no longer claims success when the browser blocks storage.
- **Server error log** could have recorded words from a link when something failed.
- **Ringtone plugin did not compile** (missing AndroidX dependency).
- **Links shared from the apps** pointed to `https://localhost`; they now use swara.arxlabs.app.
- **Share card in the apps** did nothing; it now opens the share sheet.
- **Share card and keepsake could stall for seconds** while the browser waited for idle time.
- **iOS release job** built a workspace that Capacitor 8 no longer generates.
- **Android Back button** left the app from the privacy page.

## [1.1.1] — 2026-10-29

### Fixed

- **Fonts blocked by the production CSP:** Vite inlined 7 small font subsets (e.g. Fredoka's
  extended Latin for ā, ś, ł) as `data:` URIs, which `font-src 'self'` rejects, so those letters
  fell back to a system font. Fonts are now never inlined. Found by a console check of the live
  v1.1.0 site.
- **E2E now runs under production's CSP:** `vite preview` serves the exact CSP from
  `deploy/nginx.conf` (single source of truth), and a new suite fails on any CSP violation.

### Note

- The live console also showed Cloudflare's edge-injected Web Analytics beacon
  (`static.cloudflareinsights.com`) being blocked by the CSP. Swara does not include it; it was
  running unblocked on v1.0. Disable Web Analytics' automatic setup for the zone in Cloudflare to
  stop the injection — the CSP is deliberately not loosened for it (see `docs/PRIVACY.md`).

## [1.1.0] — 2026-10-29

Swara learns to speak Indian scripts and ragas, becomes a gift, and ships to more places — video,
print, embeds and a Hindi UI. Live at **[swara.arxlabs.app](https://swara.arxlabs.app)**.

### LOOP 24 — Hindi UI

- **हिन्दी:** the whole app in Hindi — chosen automatically for Hindi browsers, switchable in the
  footer and remembered. Gift greetings appear in the recipient's language (ADR-0011).

### Fixed (deploy verification)

- **Embeds broke once the PWA service worker was active:** it answered `/embed/…` from the cached
  app shell, whose headers forbid framing. `/embed/` is now excluded from the navigation fallback,
  and `vite preview` mirrors production's framing headers so the e2e suite catches this class of
  bug. Found by running the e2e suite against the staged Docker stack.
- The anonymous analytics log classified the home page, `/embed/…`, `/share` and missed assets as
  `/other`: its route map keyed on `$uri`, which `try_files /index.html` rewrites. It now keys on
  `$request_uri` (never written to the log), found while staging v1.1 on the Docker host.

### Security

- Bumped `@capacitor/android`, `@capacitor/ios`, `@capacitor/core` and `@capacitor/cli` to 8.5.3
  for GHSA-rvm3-566m-v7fv (critical: remote content loadable at the app origin via the internal
  HTTP proxy path), which affected the pinned 8.5.0.

### LOOP 23 — Printable keepsake

- **📄 Keepsake:** an A4 sheet of your tune — the name, the melody written on a staff with each
  letter and its sargam beneath, and a QR code that plays it. Save it or print it (ADR-0010).

### LOOP 22 — Embed player, share target & shortcuts

- **`</>` Copy embed code:** put a playable tune on a wedding site or blog — `/embed/t/…` is a
  compact player, and only that path may be framed (ADR-0009).
- **Share into Swara:** on Android, share any text from another app to the installed Swara app.
- **App shortcuts:** Surprise me, Birthday song, My tunes (long-press the app icon).

### LOOP 21 — My tunes & compare names

- **♡ My tunes:** save tunes on this device (no account) and reopen them later, exactly as they
  were — vibe, gift and all.
- **⚖️ Compare names:** hear up to four names side by side in the same vibe, with a contour for
  each — made for choosing a baby's name.

### LOOP 20 — Video export

- **🎬 Save video:** a portrait (720×1280) clip of your circuit lighting up in time with the
  tune — MP4 where supported (else WebM), recorded on-device with the exact exported soundtrack.
  On phones it opens the share sheet, straight to WhatsApp Status or Reels (ADR-0008).

### LOOP 19 — Gifts, typing sounds, MIDI, alert tone

- **🎁 Make it a gift:** pick an occasion (birthday, wedding, anniversary, new baby, love, thank
  you, Diwali, Eid, Christmas) and add a message. Both travel inside the share link; the recipient
  is greeted with "🎂 A birthday song for Priya" and your words, and the preview card shows them
  too. The occasion suggests a fitting vibe (ADR-0007).
- **Save MIDI:** a Standard MIDI File with a track per voice — open it in GarageBand, FL Studio
  or MuseScore.
- **🎹 Typing sounds:** hear each new note as you type.
- **5-second alert tone** alongside the 15/25/30 s ringtones; Indic names now give real filenames
  (`ram.mid`, not `swara.mid`).

### LOOP 18 — Ragas, tanpura & tabla, sargam, twelve keys

- **Seven ragas** (Bhupali, Yaman, Bhairav, Bhairavi, Kafi, Malkauns, Hamsadhwani) in a grouped
  Mood menu. In a raga, _Chords_ becomes a **tanpura drone** and _Drums_ a **tabla Keherwa
  theka** with the dayan tuned to Sa; the song resolves on the tanpura (ADR-0006).
- **Sitar** and **bansuri** melody instruments; two raga vibes — _Raga dawn_ 🪔 and _Evening
  flute_ 🌆.
- **Sargam note names** (Sa re Re ga Ga Ma Ma′ Pa …, octave dots) or Western names in a synced
  note line and on the circuit — a device-local "Note names" setting, switched on by ragas.
- **All twelve keys** (C … B, with C#/Eb/F#/Ab/Bb); share links carry them.
- New voices are level-tuned so a full raga mix never clips (locked by an e2e).

### LOOP 17 — Swara speaks Indic

- **Indian-script names sound like themselves:** Devanagari, Bengali, Gurmukhi, Gujarati, Odia,
  Tamil, Telugu, Kannada and Malayalam are romanized phonetically (with Hindi-style schwa
  deletion), so `राम` plays note-for-note like `ram`, long vowels keep their long beat, and
  conjuncts no longer collapse into one note. A "Plays as …" hint shows the spelling; the ribbon
  lights the original glyph while its letters play (ADR-0005).
- Indic tunes are now identical on every browser — previously they depended on the engine's
  Unicode-version grapheme rules.
- **Share cards render Indic names** (nine Noto Sans families bundled in the OG image) instead of
  tofu boxes. The danda (`।` `॥`) now rests like a full stop.

### Fixed

- Hardened shared-link decoding against non-finite/out-of-range timing, invalid keys, and oversized
  lead/partner text; expanded the deterministic core suite to 102 tests.
- Made live audio startup/restarts latest-request-wins with accessible failure recovery, and made
  the ringtone guide a focus-contained native dialog with reliable focus restoration.
- Repaired Tauri bundle inputs and integrated the Android ringtone bridge as a buildable Capacitor
  workspace plugin with permission-aware MediaStore assignment.

### Security and privacy

- Replaced identifying access logs with anonymous route classes, added counter rate limits,
  security headers/CSP, atomic counter persistence, graceful shutdown, and an explicit privacy
  policy plus historical-log migration instructions.
- Added strict HTTP method contracts for counter routes and a repeatable production dependency
  audit using the operating-system CA store.

### CI and release

- Added formatting, OG build/tests, production audit, Android debug compile, and Tauri Cargo checks;
  capped Playwright concurrency for a stable 20-test browser gate.
- Replaced the placeholder iOS release with a credential-gated signed archive/export flow and kept
  all package, native, runtime, and Sonar versions in lockstep.

## [1.0.0] — 2026-06-30

First public release. Swara is live at **[swara.arxlabs.app](https://swara.arxlabs.app)** — the
web/PWA is fully built, tested (75 unit + 17 e2e, WCAG 2.1 AA), and shipped; native shells
(Android/iOS/Windows) are scaffolded and code-complete (installers gated on signing).

### Share, SEO & growth

- **Clean text share links:** the default share URL is a readable, query-less path — `/t/<name>`
  (duet `/t/<name>/<partner>`) — with non-default settings encoded as a readable delta segment, so
  links survive social networks intact (no base64 blob). Legacy `?s=` links still decode.
- **Dynamic per-tune Open Graph cards:** a small `apps/og` service (Node + `@napi-rs/canvas`)
  renders a per-tune share image and per-tune meta for social scrapers, so Facebook/WhatsApp
  previews show the actual melody. Humans and search crawlers get the static SPA (no cloaking).
- **Play-styled card + one-tap-play landing:** shared cards read as playable; opening a link greets
  the visitor with a focused Play.
- **SEO:** richer meta + `WebApplication`/`MusicComposition` JSON-LD, canonical, `robots.txt`,
  `sitemap.xml`, a real `favicon.ico`, `.well-known/security.txt`, `browserconfig.xml`, and real
  404s for missing files (no SPA soft-404s).

### Ops — quality & analytics

- **SonarQube** static analysis wired in (`sonar-project.properties`, `deploy/sonar-scan.*`, a gated
  CI job) with unit-test coverage (lcov); project quality gate is green.
- **Self-hosted analytics:** a centralized, privacy-friendly GoAccess dashboard built from server
  logs (no client-side tracker), plus an anonymous, cookieless visit/play counter in the footer.
- **Public domain** `swara.arxlabs.app` wired through the host's Cloudflare Tunnel.

### Deploy — self-hosted Docker (Ubuntu host)

- Added a Docker deploy for the static PWA: multi-stage `deploy/Dockerfile` (pnpm build → nginx),
  `deploy/nginx.conf` (SPA fallback, immutable hashed assets, no-cache entry/SW), base + prod
  compose, and `deploy.ps1`/`deploy.sh` (SSH Docker context, `dev`/`prod`, auto-creates the
  context; prod is confirm-gated). Reserved port-registry **block 5**: dev `8050` / prod `9050`.
  Dev is live at `http://192.168.1.8:8050`. See `deploy/REMOTE-UBUNTU.md`.

### LOOP 16 — Playful redesign (claymorphism)

- Reskinned Swara as a fun music **toy**: **Fredoka + Nunito** fonts, chunky rounded "clay" panels,
  pill buttons with squishy spring press, a bouncy wordmark, a **coral** delight accent, and warm
  first-person copy throughout. Keeps the signature dark board + teal/violet melodic circuit (the
  active note is now coral). See ADR-0004 (supersedes the §6 premium brand).
- WCAG 2.1 AA preserved (fixed one `--fg-dim` contrast regression; axe stays 0 serious/critical),
  `prefers-reduced-motion` respected. UI-only — `core` + 72 golden/audio tests untouched; 14 e2e green.
- **Duet now reads clearly** as a second voice in the circuit (bigger, glowing violet nodes + a
  bold dashed line); the share card matches.
- **Duet highlights in sync:** the partner voice now lights up its own node while playing (its own
  `onPartnerStep` channel on the same audio clock + `currentPartnerStep`), so both voices glow
  together. New e2e asserts the partner highlight fires (15 e2e total).
- **Duet text is now visible:** the partner name shows as its own violet "🎤" ribbon below the lead
  text, with its glyphs highlighting in sync (coral lead + violet duet).
- **Clean share URLs:** the deep-link moved from `#s=…` to **`?s=…`** (no `#`); legacy `#s=` links
  still decode. A celebratory **confetti burst** pops from the Play button on start (reduced-motion
  aware).

### Branding — production domain & org

- Production web home is now **swara.arxlabs.app** (Architonix Labs LLP). Updated the Pages
  `CNAME`, canonical/OG meta + `og:url`/`og:image`, the share-card footer, README, RELEASING, the
  release workflow, and the deep-link decode test. Org name set to **Architonix Labs LLP** across
  the manifest, window title, Tauri publisher, and package authors.
- Native bundle id left as `com.architonixlabs.swara` for now (valid under the same LLP; realigning
  to `app.arxlabs.swara` touches Kotlin package paths / App Groups — separate change on request).

### LOOP 15 — Phase 3: Curation (vibes)

- Added six hand-tuned **"vibe" presets** (Moonlit, Sunrise, Lo-fi night, Music box, Cinematic,
  Festival) — one tap applies a complete, pleasing sound to your own text. Chip row above the
  controls; `applyPreset` in the store (typed against the core enums).
- **Surprise** is now genuinely curated: a beautiful phrase paired with the vibe that suits it
  (replaces the ad-hoc list). 1 new e2e (13 total). Completes the roadmap's Phase 3.

### LOOP 14 — Phase 2: the native moment (haptics)

- **Haptics:** `haptic()` pulses a light tick on every note while playing — prefers the Capacitor
  Haptics plugin (native iOS/Android), falls back to the Web Vibration API (Android web; no-op on
  desktop/iOS Safari). Device-local "Haptics" toggle. On a phone, your name plays into your hand.
- Documented the iOS home-screen widget (WidgetKit + App Group + `swara://` deep-link) and the
  Android quick-tile (`native/capacitor/widget-notes.md`) — gated on the native toolchains.
- New `native.spec` e2e (12 total) verifying haptics fires per note.

### LOOP 13 — Duet + Share card (Phase 1 finish)

- **Duet:** a second name interweaves as a counter-melody — `buildArrangement(seq, settings,
  partner?)` emits a voice-2 melody (deterministic; the song spans the longer voice); the circuit
  overlays the partner in violet. New "Duet partner" input; share links carry it (wire key `t2`).
- **Share card:** `renderShareCard` draws an OG-sized branded PNG (wordmark + name(s) + the melodic
  circuit) entirely client-side; a "Share card" button shares/downloads it. Every share is now a
  remixable visual artifact (no backend).
- 3 new unit tests (72 total) + 2 e2e (share-card PNG validity, duet label). `docs/share-card.png`.

### LOOP 12 — Song structure (musical depth)

- `buildArrangement` now shapes a song when `structure` is on (default): an intro→build→resolve
  **dynamic arc** (gain envelope), **lighter intro/outro drums** (intro drops the snare, outro
  thins to one kick + soft hats), and a **cadence to the tonic** appended as a half-measure ending.
  Deterministic and gated — `structure: false` reproduces the original flat arrangement + goldens.
- Threaded through the store (a "Structure" toggle, on by default) and the share hash (optional key
  `x`; links predating it default structure on). 6 new tests (69 total); 9 e2e green.

### LOOP 11 — Design pass (look & feel)

- Reframed the home view so it explains itself: a plain-language hero **thesis** ("hear it become
  music") and a **How it works** section whose 3 steps encode the real algorithm.
- New signature visualization: the piano-roll is now a **"melodic circuit"** — notes as nodes
  wired by teal→violet signal traces with a glowing, eased playhead pulse (reduced-motion aware).
- Self-hosted brand fonts (Montserrat / Inter / JetBrains Mono via `@fontsource`, offline), a
  deepened board palette + ambient background, the `SWARA` gradient wordmark, and button/input
  micro-interactions. All accessible names preserved; 9 e2e (incl. axe AA + perf) still green.

### LOOP 10 — Polish, a11y, docs

- Added an automated **axe** accessibility scan (`@axe-core/playwright`) + keyboard + perf
  assertions to the e2e suite (9 e2e total): **0 serious/critical WCAG 2.1 AA violations**, first
  interaction < 2.5 s.
- Added `docs/ACCESSIBILITY.md` (signed-off checklist) and `docs/screenshot.png`; expanded
  ARCHITECTURE (as-built subsystems, testing, perf-budget table) and the README (status,
  screenshot, links). Brand pass verified.

### LOOP 9 — Release & CI/CD

- Added `.github/workflows/release.yml`: tagging `vX.Y.Z` builds the web deploy (GitHub Pages →
  `<APP_DOMAIN>` via `apps/web/public/CNAME`), Tauri installers (Win/macOS/Linux matrix), an
  Android APK, and an iOS archive (Apple-secret-gated).
- Added `scripts/version.mjs` (`pnpm version:set`) to bump every target in lockstep, and
  `docs/RELEASING.md` (release flow + all signing secrets).

### LOOP 8 — Windows (Tauri 2)

- Scaffolded `native/tauri`: `tauri.conf.json` (frontendDist → apps/web/dist, withGlobalTauri,
  MSI/NSIS bundle), `Cargo.toml`/`build.rs`/`main.rs` with the `swara_save_audio` native
  save-dialog command, capabilities, and seeded brand icons.
- The platform layer's Tauri branch already invokes `swara_save_audio`; the desktop save path is
  code-complete. `tauri build` blocked on this host (no Rust — BLOCKERS #2); JS gate unchanged.

### LOOP 7 — iOS (Capacitor)

- Added the accessible, platform-aware **RingtoneGuide** modal (iOS = GarageBand flow; Apple
  forbids programmatic ringtones). Wired into the Export panel; new Playwright guide test (5 e2e).
- Documented the iOS `AVAudioSession` config and the macOS/Xcode build + signing steps
  (`native/capacitor/ios-notes.md`). Device build blocked on this Windows host (BLOCKERS #4).

### LOOP 6 — Android (Capacitor)

- Added `apps/web/src/platform/index.ts`: one save/share/ringtone surface that feature-detects the
  Capacitor/Tauri runtime via global bridges (no native packages imported by the web build).
- ExportPanel now saves via the platform layer with platform-specific guidance and an Android-only
  "Set as ringtone" button.
- Scaffolded `native/capacitor` (Capacitor 8 config + deps) and a custom **Ringtone** plugin (TS +
  Android Kotlin via MediaStore/RingtoneManager) + manifest additions + build README.
- APK build itself is blocked on this host (no Android SDK — BLOCKERS #3); JS gate + 4 e2e green.

### LOOP 5 — Share + PWA

- Added `core/share.ts`: pure, portable `#s=…` deep-link encode/decode (hand-rolled UTF-8 +
  base64url, enum-validated). 6 new tests (63 total).
- Two-way hash sync (`useShareSync`): hydrate on load, `replaceState` on change; `ShareBar`
  Copy-link with clipboard fallback; store `selectShareState`/`applyShareState`.
- Installable offline PWA: full manifest + 192/512/maskable icons + OG card (generated by
  `scripts/gen-icons.mjs`), workbox precache of the engine + vendored lamejs. Playwright share +
  service-worker tests added (4 e2e total).

### LOOP 4 — Export: WAV + MP3 + ringtone

- Added pure encoders to core: `encode-wav.ts` (16-bit PCM WAV) and `encode-mp3.ts` (128 kbps via
  the vendored `@breezystack/lamejs`, ADR-0003) + frame-sync/duration helpers.
- Added `web/audio/offlineRender.ts` (OfflineAudioContext WAV/MP3 + ringtone loop & fade) sharing
  the live synthesis, `web/io/download.ts` (download + Web Share), and the Export UI panel.
- Determinism (§0): seeded mulberry32 reverb/drum noise + WaveShaper soft-limiter so renders are
  reproducible. 6 new unit tests (57 total) + a Playwright export suite (WAV duration, MP3 sync,
  ≤1-LSB render determinism, 15 s ringtone).

### LOOP 3 — arrangement + live web engine + piano-roll UI

- Added `core/arrangement.ts`: pure `buildArrangement(sequence, settings)` → deterministic
  `Score` of timed melody/harmony/chord/drum events (§4 measures, swing, mood chord sets).
- Added the web app: shared Web-Audio `synth.ts` (five §4 instruments + reverb/compressor master
  chain), `LiveEngine` (unlock/play/stop/loop + ribbon highlight), Zustand store, canvas
  `PianoRoll`, `Controls`/`Ribbon`/`Toast`, and the full `App` on brand tokens.
- 12 new arrangement tests (51 total) + a Playwright smoke (load → type → play → settings change)
  and a CI e2e job. See ADR-0002 for the pure-core / web-synthesis audio boundary.

### LOOP 2 — core/sequence (the mapping)

- Added `packages/core/src/sequence.ts`: `buildSequence(text, scale, root)` — the deterministic
  text→note model (letter→note with smoothing + range clamp, diatonic-third harmony, vowel/
  consonant/rest rhythm units), exactly per §4. Tempo-free; re-exported from `@swara/core`.
- 15 new tests (39 total) including the golden `"Ram Chandra Samal" @ D / pentatonic-major`
  fixture asserting exact MIDI/harmony/units arrays, plus determinism and boundary coverage.

### LOOP 1 — core/theory

- Added `packages/core/src/theory.ts`: the eight scales (exact §4 semitone tables + minor-ish
  flags), six key roots, defaults (D / pentatonic-major), `midiToFreq`, `noteName`, `octaveOf`,
  `noteLabel`, plus `getScale`/`rootForKey` helpers.
- 24 unit tests covering every scale, all key roots, frequency anchors, and note-label
  boundaries (MIDI 0 → C-1 … 127 → G9). Re-exported from `@swara/core`.

### LOOP 0 — Foundation

- Initialised the Swara pnpm monorepo: `packages/core` (pure TS) + `apps/web` (Vite + React 19).
- TypeScript 6 strict, ESLint 10 (flat) + Prettier, Vitest, Playwright, Husky pre-commit.
- GitHub Actions CI: typecheck + lint + test + web build.
- Docs skeleton: README, ARCHITECTURE, BLOCKERS; `docs/adr/ADR-0001` (stack & tooling).
- Green gate established: `pnpm i && pnpm build && pnpm test && pnpm lint`.

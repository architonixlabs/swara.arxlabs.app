# Architecture

Swara is a **local-first, offline-capable** app. The engine is Web Audio + Canvas, so the **web
build is the engine for every platform**; native targets wrap the same compiled `dist/`. Hosted web
deployments also run a small Open-Graph/counter service; core music generation never depends on it.

```
                       ┌──────────────────────────┐
                       │      packages/core        │  pure TS · no DOM · no React
                       │  theory · sequence ·      │  the ONLY home of the audio algorithm
                       │  arrangement · render ·   │  deterministic + golden-tested
                       │  encode-wav/mp3 · share   │
                       └────────────┬─────────────┘
                                    │ workspace:* (built to dist/)
                       ┌────────────▼─────────────┐
                       │        apps/web           │  Vite + React 19 — the single UI
                       │  LiveEngine (Web Audio) · │  consumed identically by every shell
                       │  PianoRoll (Canvas) · PWA │
                       └─────┬───────────┬─────────┘
            dist/  ──────────┘           └────────── dist/
        ┌───────────────────┐     ┌─────────────────────┐
        │ native/capacitor  │     │    native/tauri      │
        │  Android · iOS    │     │  Windows (+mac/linux)│
        └───────────────────┘     └─────────────────────┘
```

## Principles

1. **`core` is platform-agnostic.** Zero DOM, zero React, zero Web-Audio _nodes_ — only pure
   models and math. The live web engine and the offline renderers both consume the same
   `core` output, so the UI never re-implements music theory.
2. **Determinism is sacred.** Identical input + settings ⇒ identical audio bytes. Guarded by
   golden tests from LOOP 2 onward.
3. **Offline / local-first / data minimisation.** No CDN or backend is required for core function
   (`lamejs` is vendored). The PWA caches the engine + encoder. Hosted counters store only two
   aggregate integers; the coarse operations log excludes client identifiers and tune content.
4. **One UI, four shells.** Capacitor and Tauri wrap the exact `apps/web` build.

## Package boundaries

| Package         | May import                         | Must NOT import                             |
| --------------- | ---------------------------------- | ------------------------------------------- |
| `packages/core` | std TS only                        | DOM, React, Web Audio nodes, Node-only APIs |
| `apps/web`      | `@swara/core`, React, browser APIs | native shell internals                      |
| `native/*`      | the built `dist/`                  | `packages/core` source directly             |

## Build flow

`pnpm build` → `tsc` emits `packages/core` to `dist/` (with `.d.ts`) → `apps/web` typechecks
and `vite build` produces `apps/web/dist` → `apps/og` compiles. Native shells consume
`apps/web/dist`.

## Determinism & testing strategy

- **Unit** (Vitest): theory + pure helpers, 100% of `core` logic.
- **Golden** (Vitest): fixed input/settings → exact MIDI/duration arrays and stable PCM hashes.
- **E2E** (Playwright): web load → type → play → settings-change smoke (from LOOP 3).
- **CI** runs typecheck + lint + test + web build on every push.

## Subsystems (as built)

**`packages/core` (pure, Node-tested):**

- `theory.ts` — 8 scales + 7 ragas (with tanpura tuning), 12 key roots, `midiToFreq`, note
  labelling, sargam (`sargamName`/`sargamLabel`) and treble-staff placement (`staffNote`).
- `indic.ts` — code-point-level romanizer for nine Indic scripts (ISCII offsets, schwa deletion),
  so Indic text plays its phonetic spelling (ADR-0005).
- `sequence.ts` — `buildSequence(text, scale, root)`: text → note/rest model (smoothing, clamp,
  diatonic-third harmony, vowel/consonant/rest rhythm units). Tempo-free; golden-tested.
- `arrangement.ts` — `buildArrangement(sequence, settings)` → `Score`: time-ordered melody /
  harmony / chord / drum events (8-unit measures, swing, mood-driven chord set).
- `encode-wav.ts` / `encode-mp3.ts` — pure 16-bit WAV and 128 kbps MP3 (vendored
  `@breezystack/lamejs`, ADR-0003). `encode-midi.ts` — format-1 Standard MIDI File (ADR-0007).
- `portrait.ts` — sound portrait geometry from a `Score`; `encode-gif.ts` — looping GIF89a
  (ADR-0012).
- `occasion.ts` — gift occasions (presentation only; never changes the notes).
- `share.ts` — portable `?s=…` deep-link codec (clean query, no `#`; hand-rolled UTF-8 + base64url; also decodes legacy `#s=` links).

**`apps/web` (Web-Audio + React):**

- `audio/synth.ts` — `scheduleScore` against any `BaseAudioContext` (five instruments + reverb +
  WaveShaper soft-limiter master chain; **seeded** noise for determinism). Shared by live + offline.
- `audio/LiveEngine.ts` — `AudioContext` ownership, unlock-on-gesture, play/stop/loop, ribbon
  highlight. `audio/offlineRender.ts` — `OfflineAudioContext` WAV/MP3 + ringtone loop & fade.
- `state/store.ts` (Zustand) derives the `Score`; `viz/PianoRoll.tsx` canvas; `components/*`;
  `hooks/useShareSync.ts` (deep links, PWA share target, shortcuts); `platform/index.ts`
  (web/Android/iOS/Tauri save dispatch); `io/download.ts`, `io/print.ts`.
- `video/recordVideo.ts` — portrait MP4/WebM via `MediaRecorder` over the offline render
  (ADR-0008). `viz/keepsake.ts` — A4 keepsake with staff, sargam and QR (ADR-0010).
- `viz/portrait.ts` — paints the sound portrait on screen and into its PNG, GIF and video;
  `components/SoundPortrait.tsx` — the live flower (ADR-0012).
- `components/Stage.tsx` (flower + letters) and `components/SendPanel.tsx` (send and every save) make up
  the page with `App.tsx`, which also holds the view for people opening a shared link (ADR-0013).
- `state/library.ts` — device-local "My tunes". `components/Embed.tsx` — `/embed/t/…` player
  (ADR-0009). `i18n/` — typed English/Hindi dictionary (ADR-0011).

**`native/*`:** Capacitor (Android + iOS, custom Ringtone plugin) and Tauri 2 (Windows desktop,
`swara_save_audio`) — each wraps `apps/web/dist`. See `docs/adr/` for boundary decisions
(ADR-0002 pure-core/web-synthesis, ADR-0003 MP3 encoder).

## Testing (as built)

- **Unit/service**: 190 Vitest core tests plus 8 dependency-free Node tests for the OG service.
- **Golden** (Vitest): fixed input/settings → exact MIDI/duration arrays; byte-exact encoders.
- **E2E** (Playwright): smoke, export (≤1-LSB render determinism, WAV duration, MP3 sync,
  ringtone length), share deep-link, ringtone guide, the redesign's release checks, and an axe a11y +
  perf scan.
- **CI** runs audit + format + typecheck + lint + test + web/OG build + e2e, Android debug compile,
  and Tauri `cargo check` on every push; tags cut credential-enabled artifacts.

## Performance budgets (LOOP 10)

| Budget                                                      | Target   | Result                                                                              |
| ----------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------- |
| First interaction (mid-range mobile)                        | < 2.5 s  | ✅ `domInteractive` + FCP asserted < 2.5 s in e2e; main JS ≈ 403 KB (≈ 134 KB gzip) |
| No audio glitching at 120-char input + drums/harmony/chords | hold     | ✅ events pre-scheduled on the audio clock (no per-frame work)                      |
| Piano-roll                                                  | 60 fps   | ✅ canvas redraws only on state change; DPR-aware, no layout thrash                 |
| Offline core function / minimised hosted operations data    | required | ✅ PWA precache; aggregate counters + anonymous coarse routes only                  |

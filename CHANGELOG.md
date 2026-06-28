# Changelog

All notable changes to Swara. Format loosely follows [Keep a Changelog]; LOOPS are the unit of
delivery. Each sealed LOOP adds an entry.

## [Unreleased]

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

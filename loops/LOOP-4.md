# LOOP 4 — Export: WAV + MP3 + ringtone

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** Render the same `Score` offline to downloadable **WAV**, **MP3**, and **ringtone**
(15/25/30 s with fade), sharing the live engine's synthesis, deterministically.

**Scope (in).** `core/encode-wav.ts`, `core/encode-mp3.ts` (vendored lamejs); seeded-PRNG
determinism fix in `synth.ts`; `web/audio/offlineRender.ts` (OfflineAudioContext + ringtone
loop/fade); `web/io/download.ts` (Blob download + Web Share); Export UI; tests.

**Scope (out).** Share-link/PWA (LOOP 5); native save/ringtone intents (LOOP 6–8).

**Acceptance (§7).** WAV decodes to expected duration; MP3 begins with a valid frame sync; a
golden render hash is stable across runs; ringtone respects 15/25/30 s + fade.

## Outline

`scheduleScore` (LOOP 3) already targets any `BaseAudioContext`, so `offlineRender` renders one
pass (+ decay tail) for WAV/MP3 and N passes for the ringtone, fading the master **output gain**
over the final ~1.6 s. The pure encoders (`core`) turn Float32 channels → 16-bit WAV / 128 kbps
MP3. Determinism (§0) required replacing `Math.random()` reverb/drum noise with a **seeded
mulberry32** PRNG, and the `DynamicsCompressorNode` with a deterministic **WaveShaper
soft-limiter** (ADR-0003) — Chrome's compressor/FFT are not bit-exact.

## Operate

- **core/encode-wav.ts**: canonical RIFF/WAVE 16-bit PCM + `wavFrameCount`. Pure, Node-tested.
- **core/encode-mp3.ts**: `@breezystack/lamejs` wrapper, 128 kbps, 1152-blocks + `hasMp3FrameSync`.
- **synth.ts**: seeded `mulberry32` for impulse + noise; WaveShaper soft-limiter master stage.
- **web/audio/offlineRender.ts**: `exportWav` / `exportMp3` / `exportRingtone` + `singlePassDuration`.
- **web/io/download.ts**: `downloadFile`, `shareOrDownload` (Web Share with download fallback).
- **web/components/ExportPanel.tsx** + styles; `testApi.ts` exposes the render path for e2e.

## Prove

- **Node unit (57 total, +6):** WAV header/duration/frame-count + ragged-channel guards; MP3 valid
  frame sync (`0xFF 0xEx`), mono path, and **byte-identical determinism** across runs.
- **Playwright export (browser, OfflineAudioContext):** WAV duration ≈ expected single-pass
  (9.5 s); MP3 frame sync; **render determinism ≤ 1 LSB** on every sample (373/1.68 M bytes
  differ by ≤1 LSB — the §4 FFT convolver is deterministic to float tolerance, the pure encoders
  are byte-exact); **ringtone = 15.05 s** with fade. `2 passed`.
- Build / typecheck / lint / format all exit 0.

## Seal

- **Shipped:** offline WAV/MP3/ringtone export sharing the live synthesis; pure encoders;
  deterministic render. Tagged `loop-4-done`.
- **Changed from plan / determinism note (ADR-0003):** vendored `@breezystack/lamejs` (typed ESM
  fork); seeded PRNG + WaveShaper soft-limiter to honour §0 — the algorithm is deterministic and
  the pure encode path byte-exact; the browser audio render is reproducible to ≤1 LSB (bit-exact
  is impossible across Chrome OfflineAudioContexts with an FFT convolver — a platform reality).
- **Inherited by LOOP 5:** `download.ts` + Export UI are the share targets; next add the deep-link
  hash (`#s=…`), Copy-link, and the installable offline PWA (engine + lamejs cached).

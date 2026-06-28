# ADR-0002 — Audio boundary: pure arrangement in `core`, Web-Audio synthesis in `web`

- **Status:** Accepted
- **Date:** 2026-06-28
- **Context LOOP:** 3

## Context

CLAUDE.md §3 sketches `packages/core` holding `arrangement.ts` **and** `render.ts` (offline
render orchestration). But §9 guardrails require `packages/core` to be **DOM-free and
framework-free** so every shell can share it, and §2 mandates Vitest-testable pure logic.
`OfflineAudioContext` and all Web-Audio nodes are browser APIs — not available in a Node/Vitest
run, and not "pure."

## Decision

Split the audio responsibilities by purity:

- **`packages/core` (pure, Node-testable):**
  - `arrangement.ts` — `buildArrangement(sequence, settings)` returns a **`Score`**: a plain,
    deterministic list of timed events (melody, harmony, chord, drum) with absolute times,
    frequencies, durations, gains. No audio nodes.
  - `encode-wav.ts`, `encode-mp3.ts` (LOOP 4) — pure byte encoders (PCM→WAV; Float32→MP3 via
    vendored lamejs).
  - `share.ts` (LOOP 5) — pure hash encode/decode.
- **`apps/web/src/audio` (Web-Audio):**
  - `synth.ts` — `scheduleScore(ctx, score, destination, …)` builds the actual oscillators /
    envelopes / master chain (reverb + compressor) from a `Score`. Works against **any**
    `BaseAudioContext`, so it is shared by the live `AudioContext` engine and the offline
    `OfflineAudioContext` renderer (LOOP 4) — satisfying §4's "offline render path shared with
    live engine".
  - `LiveEngine.ts` — owns the live `AudioContext`, play/stop/loop, and the ribbon-highlight
    callback.

The §3 `core/render.ts` becomes `apps/web/src/audio/offlineRender.ts` (LOOP 4), because it needs
`OfflineAudioContext`. This is the "adjust names via ADR" path §3 explicitly allows.

## Consequences

- The audio **algorithm** (note/timing/score) remains 100% in `core`, deterministic and
  golden-tested — determinism is guarded where it matters.
- Every shell runs the same web build, so "Web-Audio in `web`" is still shared by Android, iOS,
  and Windows.
- The `Score` is the stable contract between pure logic and platform synthesis, and the single
  thing LOOP 4 re-renders offline — guaranteeing live and exported audio match.

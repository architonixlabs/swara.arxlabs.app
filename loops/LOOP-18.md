# LOOP 18 — Ragas, tanpura & tabla, sargam, twelve keys

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** Give Swara its namesake: Indian ragas with authentic accompaniment, Indian melody
instruments, notes named in sargam, and every key so a tune can sit on anyone's Sa.

**Acceptance.** Ragas play with a tanpura drone and tabla theka; sitar and bansuri are
selectable; sargam labels are correct relative to the key; twelve keys round-trip through share
links; no §4 golden changes; new voices are audible and never clip.

## Outline

Additive to §4 (ADR-0006): ragas are scale-table entries carrying a drone tuning; the
arrangement swaps chord progression → tanpura cycle and kit → Keherwa theka when the scale is a
raga, behind the existing Chords/Drums toggles. Sargam is a pure `core` helper; the note-name
display is a device-local preference.

## Operate

- **core/theory:** 7 ragas, `isRaga`, `sargamName`/`sargamLabel`, 12 chromatic keys.
- **core/arrangement:** `sitar`, `bansuri` (+ accompaniment-only `tanpura`); tabla strokes
  `ge`/`na`/`ti` with a tuned dayan; `TANPURA_CYCLE`, `KEHERWA`, structure-shaped theka, tanpura
  resolve.
- **web/synth:** sitar (buzzing saw + sympathetic partials, settling pitch), bansuri (breathy tone,
  delayed vibrato), tanpura (long buzzing pluck), tabla (gliding bayan, harmonic dayan, damped ti);
  per-voice pre-gain for headroom.
- **web/UI:** Mood menu grouped into Western moods / Indian ragas; Sitar/Bansuri; 12 keys; a
  "Note names" setting with a synced `NoteNames` line and sargam on the circuit; two raga vibes
  (Raga dawn 🪔, Evening flute 🌆) and two curated phrases (one in Hindi).

## Prove

- **Core:** 175 tests (+19): exact raga swaras/drone tunings, 12 roots, sargam names and octave
  marks, the tanpura cycle (exact times/MIDI), theka stroke counts flat and with structure, tanpura
  resolve, determinism, and share round-trips for raga/key/instrument (tanpura rejected).
- **Audio quality:** a level probe found the sitar pinning the limiter. After tuning, every raga mix
  (Yaman/sitar, Bhairav/bansuri, Malkauns/sitar with drone + tabla) renders with **0 samples ≥ 0.99**
  (peaks 0.88–0.99). Locked by a new e2e.
- **E2E:** 28 green: raga vibe → sitar/tanpura/tabla + sargam line "Ma Sa dha" (hand-derived),
  Western relabel, a `/t/…key=70` link restoring B♭/Kafi/bansuri, and all existing suites incl. axe.
- **Finding (left unchanged):** the existing default Western mix has ≈20k flat-topped samples;
  recorded in ADR-0006 as a product decision.

## Seal

- **Shipped:** Swara speaks raga. Tagged `loop-18-done`.
- **Decision recorded:** ADR-0006.

# ADR-0006 — Ragas, Indian accompaniment, sargam and twelve keys

- **Status:** Accepted
- **Date:** 2026-10-29
- **Context LOOP:** 18

## Context

The product is named for the Indian swara, yet its theory was purely Western: eight scales,
chord progressions, a drum kit, and note names in letters. Only six keys (C D E F G A) existed,
so a singer could not move the tune to their own Sa, and B or any sharp/flat root was impossible.
§4 fixes the eight scales, the chord sets and the drum pattern; this ADR **adds to** §4 without
changing any of them.

## Decision

1. **Seven ragas join the scale table** after the eight §4 moods: Bhupali, Yaman, Bhairav,
   Bhairavi, Kafi, Malkauns (Hindustani) and Hamsadhwani (Carnatic), each an ascending swara set
   with a minor-ish flag (for harmony) and a `raga.drone` — the tanpura's first string (Pa = 7;
   Ma = 5 for Malkauns, which omits Pa). Ragas are treated as scales: the letter→note mapping,
   smoothing, clamp and diatonic-third harmony apply unchanged. (Real ragas also have
   characteristic phrases and asymmetric movement; Swara does not attempt these.)
2. **Raga accompaniment replaces Western accompaniment**, gated by the same toggles:
   - _Chords_ → a **tanpura drone**: plucks Pa/Ma · Sa · Sa · kharaj Sa on units 0/2/4/6 of
     each measure, 4 units each, at `TANPURA_GAIN` × the dynamic arc. The I–V–vi–IV progression
     would clash with komal swaras (e.g. vi = natural Dha against Bhairav's komal dha).
   - _Drums_ → the **Keherwa theka** (`dha ge na ti | na ti dhi na`) as tabla strokes `ge`
     (bayan), `na` (dayan, tuned to Sa via `DrumEvent.freq`) and `ti` (damped). With structure,
     the intro keeps the dayan plus dha on sam; the outro thins to dha on sam + one na.
   - The structured ending resolves on the tanpura (kharaj Sa + Sa) instead of a tonic chord.
3. **Instruments:** `sitar` and `bansuri` become selectable melody voices. `tanpura` exists in
   the `Instrument` type for accompaniment only; it is not in `INSTRUMENTS`, so share links can
   never select it as a melody voice.
4. **Sargam:** `sargamName`/`sargamLabel` name notes relative to the key's Sa (komal lower-case,
   tivra Ma′, combining dots for mandra/taar octaves). A device-local "Note names" setting
   (hidden / Western / sargam) shows a synchronized note line and relabels the circuit's grid and
   node names. Choosing a raga turns sargam on when names are hidden.
5. **Twelve keys:** `KEY_ROOTS` covers C … B (60–71) chromatically. The §4 roots keep their exact
   values, and the share codec already carries the root as MIDI, so links stay compatible.
6. **Headroom:** the new voices use a pre-envelope level (sitar 0.27, bansuri 0.34, tanpura 0.35)
   and tabla levels chosen so a full raga mix (melody + drone + theka) never pins the
   soft-limiter. An e2e regression asserts zero samples ≥ 0.99 full scale.

## Consequences

- No §4 constant changed: every Western golden and the default-render determinism test pass
  untouched. The raga drone/theka and sargam are covered by hand-derived tests.
- A v1.0 client receiving a link with a raga, a new key or a new instrument falls back to that
  setting's default (validated decode), rather than failing.
- **Finding, not changed here:** the _existing_ Western mix flat-tops. A default render
  (pentatonic-major, pluck, chords + drums) has ≈20k samples pinned at full scale, because two
  full-level oscillators × the 0.82 bus exceed the WaveShaper curve's ±1 input range. Fixing it
  changes the sound and bytes of every existing tune, so it is left as a product decision.

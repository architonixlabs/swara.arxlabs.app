# LOOP 13 — Duet + Share card (Phase 1 finish)

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal
> Completes the roundtable's Phase 1: make the music worth sharing, and make every share a
> remixable, beautiful artifact.

## Locate

**Goal.** Two features: **Duet** — a second name interweaves as a counter-melody; **Share card**
— a client-side branded PNG of the tune (wordmark + name(s) + the melodic circuit). No backend.

**Acceptance.** Duet is deterministic + tested; the share card is a valid PNG; share links carry
the partner; full gate + e2e green; a11y names preserved.

## Outline

`buildArrangement(seq, settings, partner?)` emits the partner's notes as a **voice-2** melody
(gain 0.72, no ribbon step); the song spans the longer voice. The circuit overlays voice 2 in
violet. `renderShareCard(lead, partner?)` draws an OG-sized (1200×630) card to a canvas → PNG
bytes, shared/downloaded via the platform layer. Share state gains `partnerText` (wire key `t2?`,
back-compat empty).

## Operate

- **core/arrangement.ts**: `ToneEvent.voice?`, `DUET_GAIN`, optional `partner` param → voice-2
  events; length = max of both voices.
- **core/share.ts**: `ShareState.partnerText` + wire `t2?` (old links → '').
- **web**: `viz/shareCard.ts` (`renderShareCard`); `viz/PianoRoll.tsx` overlays the partner voice;
  `io/download.ts` gains `png`; `ShareBar` adds **Share card**; `state/store.ts` `partnerText` +
  `setPartnerText` + `selectPartnerSequence`, threaded into score/share; App adds the duet input.

## Prove

- Unit **72 green** (+3 duet): partner → voice-2 events (no step, gain ≤ 0.72); song spans the
  longer voice; no partner → no voice-2. Share round-trips `partnerText` (incl. unicode).
- **11 e2e green** (+2): the share card renders a **valid PNG** (magic `89 50 4E 47…`, > 1 KB); a
  second name adds the partner to the circuit's accessible label. Export determinism + a11y hold.
- Visual: `docs/share-card.png` — gradient wordmark, duet title, teal lead + violet dashed partner,
  domain + note count.

## Seal

- **Shipped:** the duet (interweaving second voice, audible + visible) and the share card (the
  viral artifact, fully client-side). **Phase 1 complete.** Tagged `loop-13-done`.
- **Roadmap:** Phase 1 ✅ (structure + duet + card). Next — Phase 2: the native moment (iPhone
  widget + **haptics** + ringtone); then Phase 3: curation.

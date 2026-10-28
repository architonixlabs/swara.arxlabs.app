# LOOP 19 — Gifts, typing sounds, MIDI, alert tone

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** Turn a tune into a gift that greets its recipient; let people hear notes as they type;
let musicians take the notes into a DAW; offer a short alert tone.

**Acceptance.** Occasion + message survive both link forms and show on the landing and OG card;
MIDI is byte-exact against a hand-derived golden and parses in a third-party library; the alert
tone renders to 5 s; typing sounds fire per letter; gate + e2e + axe green.

## Outline

Gift data is optional share metadata, presentation-only (ADR-0007). MIDI is a pure `core` encoder
over the existing `Score`. Typing sounds reuse the engine's single-note audition.

## Operate

- **core:** `occasion.ts` (9 occasions, titles, suggested vibes); `share.ts` gift keys (`o`/`g`,
  `for=`/`msg=`); `encode-midi.ts` (SMF format 1, GM programs and drum map).
- **web:** `GiftPanel` (occasion chips + message); gift-aware share landing; "🎹 Typing sounds"
  toggle; Save MIDI; `5s · alert` ringtone length; phonetic filenames.
- **og:** gift title/message on the card and in crawler meta.

## Prove

- **Core:** 188 tests: MIDI golden bytes (hand-derived from the SMF spec), VLQ spec vectors,
  track layout, balanced note on/off, tabla → congas, determinism; gift round-trips incl. commas,
  `&`, `/`, `?`; unknown occasions ignored; message cap/trim.
- **Independent check:** a Bhairav duet export parsed by `mido`: format 1, 480 PPQ, six named
  tracks, balanced notes per track, correct programs.
- **OG service:** 8 tests (+3): gift meta title, escaped dedication, gift card is a valid PNG.
- **E2E:** 32 green. The a11y suite caught that a "Play as I type" name made the main **Play**
  button ambiguous for assistive tech — renamed to "Typing sounds". Visual review fixed a cramped
  quick-start row on phones.

## Seal

- **Shipped:** gifts, typing sounds, MIDI, alert tone. Tagged `loop-19-done`.
- **Decision recorded:** ADR-0007.

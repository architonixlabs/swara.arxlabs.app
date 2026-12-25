# LOOP 25 — Sound portrait

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** An animated image that is unique to the words and the sound, to watch and to send.

**Acceptance.** Same words and settings give the same picture; it moves with the tune; it saves as
GIF, picture and video on every shell; reduced motion is respected; Hindi and axe AA; gate green.

## Outline

A flower: one ring of petals per note, from the first letter at the centre outwards. A pure model
in core, one painter in the web app (ADR-0012).

## Operate

- Core: `portrait.ts`, `encode-gif.ts`.
- Web: `viz/portrait.ts`, `components/SoundPortrait.tsx`, `LiveEngine.position()` (audio clock).
  `recordVideo.ts` now takes any painter, so the circuit and the flower share one recorder.
- `gif` added to the save formats and to the Windows save dialog.

## Prove

- **Unit:** golden model, duet, long text, Indic glyphs; GIF round trip through an independent
  decoder at 80 image sizes and with a code table that overflows.
- **E2E** `portrait.spec` (10): repeatable, blooms with playback, still under reduced motion, GIF
  decodes as 60 looping frames, 1080 px PNG, video, phone share sheet, and no overflow or axe
  violations at 1280, 375 and 320 px in English and Hindi.
- **Not proven here:** a real phone, and the Windows and iOS builds.

## Seal

- **Shipped:** the sound portrait. Decision: ADR-0012.

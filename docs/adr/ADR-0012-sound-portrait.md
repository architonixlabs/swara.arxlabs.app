# ADR-0012 — Sound portrait: a pure flower model and a hand-rolled GIF encoder

- **Status:** Accepted
- **Date:** 2026-12-25
- **Context LOOP:** 25

## Context

Swara gave people a sound for their words but no picture of it that they could send. We wanted an
animated image that is unique to the words and the tune, and that works offline in every shell.

## Decision

- **The picture is a pure model in `packages/core`** (`portrait.ts`). `buildPortrait(score, lead,
partner?)` returns one ring of petals per sung note, first note at the centre. Pitch picks the
  colour, note length and letter pick the petal shape, and a hash of the whole text picks the
  symmetry (6 to 10 petals). No randomness or clock, so the same words and settings always give the
  same flower. A duet's two voices share one flower, in the order they are sung.
- **At most 40 rings.** Longer texts are sampled evenly, so the flower still spans the whole tune.
- **One painter in `apps/web/src/viz/portrait.ts`** serves the screen, the PNG, the GIF and the
  video. Palettes follow the mood.
- **GIF is encoded by our own `encode-gif.ts`**, like the WAV and MIDI encoders: no dependency, no
  worker and no change to the CSP. One 255-colour palette is shared by all frames, and unchanged
  pixels are written as transparent. A 400 px, 60-frame flower for a five-letter name is about
  0.8 MB.
- **GIF has no sound**, so the panel also offers a video, using the recorder from ADR-0008.
- **The panel draws only when it must:** about 30 fps while the tune plays and the canvas is on
  screen, otherwise once. With reduced motion it stays in full bloom.

## Consequences

- The model has golden tests, and the encoder is round-tripped through an independent decoder.
  Changing the geometry changes everyone's flower, so treat it like the tune algorithm.
- PNG and GIF pixels depend on the browser's canvas and fonts and are not byte-identical across
  devices. The model is.

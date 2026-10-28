# ADR-0010 — Printable keepsake with staff notation and a QR code

- **Status:** Accepted
- **Date:** 2026-10-29
- **Context LOOP:** 23

## Context

A name-song is a natural gift to frame or put in a card. Nothing in Swara could be printed, and
the melody was never written down in a form musicians (or sargam readers) recognise.

## Decision

- Render an **A4 portrait PNG at 150 dpi (1240×1754)** client-side, paper-white and ink-light:
  wordmark, gift title or "The song of", the name, dedication, the circuit, **the melody on a
  treble staff** with each written glyph and its **sargam** beneath as lyrics, the sound's
  details, and a **QR code** that opens the tune.
- Notation rules: 8 units per measure → 4/4; a 1-unit consonant is an eighth (flagged), a 2-unit
  vowel a quarter; rests drawn as eighth/quarter rests; sharp spelling (`staffNote` in `core`,
  hand-tested); ledger lines above/below; the final system ends where the tune ends. The
  appended structured cadence is not notated (the sheet shows the letters' melody). Duet partners
  are not notated.
- Layout scales: up to four measures on one line; longer tunes spread over at most three lines,
  and short tunes are drawn up to 1.45× larger. Dense lines stagger sargam labels.
- QR: `qrcode-generator` (MIT, zero dependencies, bundled — no CDN). Level L, and multi-byte
  percent-escapes are written as raw UTF-8 (`compactUrl`) — a Devanagari name is a third of the
  length — while ASCII escapes (`%20`) stay so the link never breaks at a space. The library's
  2.x ESM build encodes Latin-1 only, so a `TextEncoder` UTF-8 encoder is installed.
- "📄 Save keepsake" saves through the platform layer; on the web, "🖨 Print keepsake" prints only
  the sheet (`body.printing` print stylesheet, `@page` A4, no margins).

## Consequences

- Verified by decoding the rendered QR codes with OpenCV at 100% and 60% scale: the Hindi gift
  link and a 90-character English sentence both decode exactly.
- Flat keys are spelled with sharps (B♭ shows as A♯); a key-aware speller is a possible follow-up.

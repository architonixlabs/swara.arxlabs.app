# ADR-0007 — Gift links and MIDI export

- **Status:** Accepted
- **Date:** 2026-10-29
- **Context LOOP:** 19

## Context

Most people use Swara to make something _for someone_ — a birthday, a wedding, a new baby. A
shared link said only "X was shared with you". Separately, musicians had no way to take a tune
into a DAW: exports were rendered audio only.

## Decision

1. **Gift metadata rides in the share link**, never on a server. `ShareState` gains optional
   `occasion` (one of nine ids in `core/occasion.ts`) and `message` (≤ 80 chars, trimmed). Wire
   keys `o`/`g` in `?s=`; readable `for=`/`msg=` deltas on the `/t/…` path (`msg` is
   `encodeURIComponent`-encoded, so commas and slashes are safe). Both keys are omitted when
   unset, so plain tunes keep their exact shape and existing tests stay valid.
2. **Presentation only.** An occasion never changes the notes; choosing one in the UI applies a
   suggested vibe preset, which the user can change. Unknown occasion ids are ignored on decode
   (the tune still plays), so newer links degrade gracefully on older clients.
3. The recipient's landing shows the occasion title ("🎂 A birthday song for Priya") and the
   message; the OG card replaces its tagline with the title and quotes the message, and the
   crawler meta uses them (HTML-escaped, as before).
4. **MIDI export** (`core/encode-midi.ts`): a pure, deterministic format-1 SMF at 480 PPQ — a
   conductor track (name, tempo, 4/4) plus one track per present voice (melody, duet, harmony,
   chords/tanpura, GM drums on channel 10 with congas standing in for tabla). Velocities scale
   within each voice. Locked by a byte-exact, hand-derived golden and validated with an
   independent parser (mido).
5. Small exports alongside: a **5-second alert tone** length, and filenames use the phonetic
   spelling for Indic names (`राम` → `ram.mid` instead of `swara.mid`).

## Consequences

- Privacy is unchanged: the message lives in the URL exactly like the tune text; the anonymous
  nginx log records route classes only, never paths.
- The message is user-controlled text rendered on the OG card and meta; it is escaped in HTML
  and clipped on the card, the same treatment as the tune text.

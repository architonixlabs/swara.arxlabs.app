# ADR-0015: Wishes, scenes and friends

- **Status:** Accepted
- **Date:** 2027-01-01
- **Context LOOP:** 28
- **Amends:** ADR-0007 (occasions), ADR-0012 (sound portrait), ADR-0013 (one stage)

## Context

Four simulated reviewers and Codex each tried to wish someone a Happy New Year with the live site. All found the
same gap: the site made a tune from a name, but sending a wish took too many choices, the message did not
read like a wish, the tune was over in three seconds, and every occasion looked the same. The owner asked for
all of it to be built, for more than "a flower with music", and then for characters and geometry.

## Decision

- **Occasions come first.** Six tiles and "More occasions" stand above the name field. Choosing one sets the
  sound, the wish and the scene. The occasion with a fixed date in season leads. Moon-based festivals are
  still never guessed.
- **A greeting is its own arrangement** (`core/greeting.ts`): opening, name, the occasion's melody, name with
  everyone, tihai, landing on Sa. Nine original melodies serve all occasions. The name's notes, order and
  lengths never change. Names over four measures keep the plain tune.
- **Links say so.** `arr=1` (`a:1` on the wire) marks a greeting. A link without it plays exactly as before.
- **Greetings carry a mix level** (`Score.level`). The limiter's curve ends at 1, and stacked bells reached 3.6
  times that. The level was measured per instrument over 540 greetings; none now reaches full scale. Plain
  tunes have the same fault to a smaller degree. They are left alone, because changing them changes every
  tune already sent. That is the owner's decision.
- **Everything is drawn, nothing is downloaded.** Scenes, friends, note shapes and the greeting card use
  `Painter`, a small part of the canvas interface. The page, the video, the saved picture and the link preview
  server share them, so what is sent looks the same everywhere.
- **Friends** (`core/friends.ts`): two animals per scene, from ten kinds and four hats. They are animals and not
  people or deities, so that they suit any family and festival.
- **Note shapes:** one per note, in order; pitch decides the shape. They are information, like the petals.
- **Motion follows the music.** A scene makes one entrance of 2.6 seconds, moves while the tune plays, then
  rests. With reduced motion it does not move at all.
- **Voice** is recorded in the browser only, six seconds at most, and exists only in memory and in the video.
  The Android app would need a microphone permission and a new Play data declaration.
- **My people** is a list on the device (`swara.people.v1`). There are no notifications: they need a native
  plugin and a permission.
- **Odia** is translated in full but not offered (`LANGS` in `i18n/lang.ts`) until a native speaker has read
  it. The layout and accessibility tests still run in it.

## Consequences

- The keyboard passes seven tiles before the name field, matching the order on the page.
- `microphone=(self)` replaces `microphone=()` in the site's permissions policy.
- Scenes, friends, hooks and levels are golden, like the flower: a change alters what people have sent.

# LOOP 28: Wishes and scenes

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** Make "I want to wish someone a Happy New Year" quick, personal and good to look at.

**Acceptance.** Wish and send from the first screen; links sent before this unchanged; gate green.

## Outline

Four simulated reviewers and Codex agreed a list of ten items in three steps (ADR-0015).

## Operate

- Core: `greeting`, `scene`, `friends`, `card`, `paint`, `dates`, `voice`; `Score.level`; `greeting` in links.
- Web: `OccasionTiles`, `People`, `VoiceRow`, `SceneThumb`, `state/wish`, `state/people`, Odia, greeting video.
- Link preview: draws the greeting card with the scene.

## Prove

- **Clipping found by a test:** greetings with bells went 3.6 times over the limiter. Fixed with a mix level per
  instrument; 540 greetings measured, none at full scale.
- **Changed on purpose in older tests:** the tab order now passes Odia and the occasion tiles before the field.
- **Local test runs:** on the build computer local connections freeze for 10 to 30 seconds when six or more test
  browsers connect at once, with any server. Two workers, the setting in `playwright.config.ts`, do not stall.

## Seal

See CHANGELOG, Unreleased. Open: a native check of the Odia text.

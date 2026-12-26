# LOOP 27: Readings and replies

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** Give a person something to say about a name, and give the person who receives a tune a way to
answer it.

**Acceptance.** The five reviewers' agreed shortlist (ADR-0014); every existing link, export and tune
unchanged; gate green.

## Outline

Five simulated reviewers evaluated the site, then voted on one shortlist. Their conditions shaped the build:
counts instead of a score, kind words only, the message shown before sending, six occasions in view.

## Operate

- Core: `shape.ts`, `fit.ts`, `occasionsFor`, thirteen occasions, `from` in both link formats.
- Web: `Reading`, `tell.ts`, `useSend`, `state/sender.ts`; the reply form in `App`; the sender name, message
  preview, Send video and occasion picker in `SendPanel`; two raga sounds; duet keepsake.
- Link preview: the title says who sent it.

## Prove

- **Unit:** shape, fit, season order and sender name, each derived by hand.
- **E2E:** `readings.spec` covers the reading, the message, the reply in both directions, the picker and the
  accessibility scan of the recipient screen.
- **Measured before building:** across 100 names the first shape rules gave two labels to 73% of names. The
  rules in ADR-0014 give the commonest label about a third.
- **Changed on purpose in older tests:** Send is seven tab stops from Play; Diwali is under "More occasions";
  a link with one name offers the reply box in place of "Add my name as a duet".

- **Sign-off round, ten reviewers on the built site:** seven agreed and three blocked. The music teacher: one
  tune in six had a sentence its drawn line contradicted. The gift-giver: a love song could open with "1 of 4
  beats". The accessibility auditor: choosing an occasion from the longer list dropped keyboard focus. All
  three are fixed and tested (`readings.spec`, "sign-off fixes"). Also fixed from their notes: a reply no
  longer carries the sender's wish back, an untouched ready wish follows the occasion, the preview says the
  wish and name show when the link opens, and seven Hindi wording corrections.

## Seal

See CHANGELOG, Unreleased.

# ADR-0013: One stage, and a separate view for people who open a link

- **Status:** Accepted
- **Date:** 2026-12-25
- **Context LOOP:** 26
- **Amends:** ADR-0004 (look), ADR-0012 (where the flower lives)

## Context

On a phone the flower sat 1,351 px below the top and Play 1,700 px above the settings. Fifteen equal save
buttons were spread over three places, nothing said "send", and someone opening a birthday link lost the
greeting as soon as they pressed Play. The full analysis, the decisions (D1 to D20) and the release checks are
in [the design plan](../design/UX-REDESIGN-PLAN.md).

## Decision

- **The page is one stage:** field, Play, flower, Send, in that order. From 960 px wide the flower and Send
  sit in a second column, pinned only while they fit the window.
- **A shared link opens its own small view:** greeting, Play, flower. The next steps appear after the tune, in
  space kept from the start. The page that made a tune marks its history entry (`history.state.swaraOwn`), so
  its owner gets the full page back on reload. No new storage.
- **Send first:** the phone's share sheet, or WhatsApp on a computer. Four everyday saves stay visible; every
  other format is under one "More ways to save".
- **ADR-0004's clay is replaced by flat cards.** The palette and typefaces stay. The gradient is only on Play,
  the wordmark and the note line; the glow is only on Play. Swara's own line icons replace emoji on buttons.
- **One disclosure pattern:** native `<details>`, so the browser's "find in page" opens it.
- **Play keeps focus.** Buttons that must not work yet use `aria-disabled`, so keyboard users keep their place.
  One status line announces start, end and results.
- **Only pressing Play counts as a play.** A restart after a change does not. Tempo and swing wait 250 ms.
- **The note line never crowds:** dots are at least 28 px apart, and long tunes page with buttons, because a
  sideways sweep already means "play these notes".
- **nginx logs only critical errors.** Its normal error lines include the full request path, which holds the
  words people typed.

## Consequences

- `e2e/redesign.spec.ts` holds the measurable promises: what the first screen shows at five sizes, nothing
  moving on Play, 44 px targets, focus, announcements and the recipient view.
- Links, tunes, exports and golden tests are unchanged.
- Upstream failures no longer leave details in the nginx log. The access log still shows the status and type of
  page.

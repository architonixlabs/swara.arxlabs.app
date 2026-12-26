# ADR-0014: Readings from the notes, and a reply that needs no editor

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context LOOP:** 27
- **Amends:** ADR-0007 (occasions), ADR-0013 (the view for people who open a link)

## Context

Five simulated reviewers (a student, a family greeter who reads Hindi, a music teacher, a growth critic and an
engaged gift-giver) judged the 1.2.0 site. They agreed on three faults. After one play there was nothing left
to do. Nothing on the page said anything about the name that was typed. A person who opened a link could not
answer it: every button led into the full editor, and the link did not say who sent it.

They disagreed on a "match score" for two names. The student wanted it most; the critic rejected any invented
number. The music teacher's method settled it: count, do not score.

## Decision

- **Tune shape** (`core/shape.ts`). Every melody of three or more notes gets one of eight labels (Hoverer,
  Climber, Slider, Hill, Valley, Zigzag, Leaper, Walker) from fixed rules on its note list, tested in a fixed
  order. The label describes the tune, never the person. It depends on the mood, and the page says so beside it.
- **Duet fit** (`core/fit.ts`). On each eighth-note unit where both names sound, the interval mod 12 either
  agrees (0, 3, 4, 5, 7, 8, 9) or not. The page shows the count ("agree on 14 of 18 beats") and how often the
  two meet on one note. A word for the blend (smooth from 85%, sweet from 60%, bold below) appears only from
  six shared beats. **No percentage, and no word about the two people.** All three words are kind.
  **The count is shown only when at least 60% of beats agree.** Under a love song "1 of 4 beats" reads as a
  verdict on two people, so below that line the page and the message say only that the tunes meet on some
  beats and go their own way on others. Nothing is invented; a number is withheld.
- **A shape's sentence is checked against the line** (`web/tell.ts`). A Climber or Slider is said to "keep"
  rising or falling only when no step goes the other way; otherwise it rises or falls "overall".
- **Both are golden**, like the tune and the flower: changing a threshold changes what people were told about
  their names. Tests are derived by hand from the rules.
- **The reading may go into the message**, and the sender sees the exact message before sending and can leave
  the reading out (`tellReading`, device-local, not stored).
- **Sender name.** A link may carry `from` (at most 24 characters; `~from=` in the path, `f` on the wire). It
  is optional, never changes the notes, is remembered on the device (`swara.from`) and is left out of My tunes.
  The link preview and the recipient's screen say "From …".
- **Reply in place.** On the recipient's screen, after the tune. When the tune is not the sender's own name
  it is usually the recipient's, so one button plays the two together ("Play Priya + Ram together") with
  nothing to type; "Use another name" opens a box. With no sender, or a sender who sent their own name, the
  box shows at once ("Add a name to play with …"). Then "Send it to …", with the exact message and a line
  saying nothing is sent until the person sends it in WhatsApp or the share menu. "Change the name" goes one
  step back. The added name is never signed as the recipient's own: it may be anyone's. The entry becomes the
  recipient's own, so a reload shows the full page.
- **A second review, of the built screens,** by five more simulated reviewers (UX, accessibility, a walkthrough
  as an older recipient and an impatient sender, visual design, Hindi and English wording) changed this flow,
  the order of the send panel (the message is read before Send), the melody drawing and much of the wording.
- **Occasions.** Thirteen more, each on a sound that suits it (Good morning on Raga Bhairav, Good night on
  Malkauns, Holi on Kafi). Eid moves from the Hirajoshi sound to Evening flute. The picker shows six; an
  occasion with a fixed date leads in its season (`occasionsFor(month, day)`: pure, the caller passes the
  date). **Festivals that follow the moon are never date-guessed.** Each occasion has one ready wish.
- **Send video.** Where a file can be shared, the flower video is a second large button and its message holds
  the link, so a forwarded file still leads back.
- **Honest labels.** "Indian ragas" becomes "Raga scales": these are note-sets with a drone and tabla, without
  a raga's phrases. "Structure" says what it does: starts softly, grows, ends on the home note.

## Consequences

- Links stay backward compatible: old links decode unchanged, and older builds ignore `from` and unknown
  occasions.
- Send is seven tab stops from Play, two more than in ADR-0013: the sender name and the message line come
  before it, so the message is read before it is sent.
- A duet keepsake shows both names' note lines, and both staves when each tune fits one line.

## Not done, and why

- **Guess whose name**, a **family garland** of many names and a **wedding invite video**: wanted by three or
  more reviewers; each needs a new link or arrangement format. Next.
- **Removing** Share card, GIF, note-line video, WAV, embed code and the visit counter: every reviewer called
  them clutter, but removing a feature is the owner's decision.

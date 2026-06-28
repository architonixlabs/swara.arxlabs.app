/** How it works — three steps that encode the actual algorithm (not decoration). */

const STEPS = [
  {
    n: '01',
    title: 'Every letter becomes a note',
    body: 'Each a–z is mapped onto the notes of the scale you pick, then nudged to sit close to the note before it — so your text traces a singable melody.',
    tag: 'a → b → c  ●─●─●',
  },
  {
    n: '02',
    title: 'Vowels ring, punctuation breathes',
    body: 'Vowels hold twice as long; spaces and punctuation turn into rests. That gives your words natural phrasing instead of a flat run of notes.',
    tag: 'a e i o u → long',
  },
  {
    n: '03',
    title: 'Choose a mood, press play',
    body: 'Key, scale and instrument set the colour; chords and drums arrange it into a loop. Then export a WAV, MP3, or a phone ringtone.',
    tag: 'mood + voices → song',
  },
] as const;

export function HowItWorks(): React.JSX.Element {
  return (
    <section className="how" aria-labelledby="how-title">
      <p className="eyebrow">How it works</p>
      <h2 id="how-title" className="section-head">
        Words in, music out.
      </h2>
      <div className="how-grid">
        {STEPS.map((s) => (
          <article className="how-step" key={s.n}>
            <span className="step-num" aria-hidden="true">
              {s.n}
            </span>
            <h3>{s.title}</h3>
            <p>{s.body}</p>
            <code className="mono-tag">{s.tag}</code>
          </article>
        ))}
      </div>
    </section>
  );
}

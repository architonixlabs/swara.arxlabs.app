/** How it works — three steps that encode the actual algorithm (not decoration). */

const STEPS = [
  {
    n: '01',
    title: 'Letters become notes',
    body: 'Every a–z hops onto the scale you pick and snuggles up to the note before it — so your text turns into a melody you can actually hum.',
    tag: 'a → b → c  ●─●─●',
  },
  {
    n: '02',
    title: 'Vowels sing, spaces breathe',
    body: 'Vowels hold twice as long and punctuation takes a little rest. That gives your words a real groove instead of a flat string of beeps.',
    tag: 'a e i o u → long',
  },
  {
    n: '03',
    title: 'Pick a vibe, hit play',
    body: 'Tap a vibe, add a friend for a duet, then keep it — download a WAV, an MP3, or a ringtone for your phone. 🎁',
    tag: 'vibe + voices → song',
  },
] as const;

export function HowItWorks(): React.JSX.Element {
  return (
    <section className="how" aria-labelledby="how-title">
      <p className="eyebrow">how it works</p>
      <h2 id="how-title" className="section-head">
        Words in, music out. ✨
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

/** How it works — three steps that encode the actual algorithm (not decoration). */

const STEPS = [
  {
    n: '01',
    title: 'Letters become notes',
    body: 'Letters from writing systems around the world hop onto the scale you pick and settle near the note before them — so the result feels melodic, not random.',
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
    <details className="how">
      <summary className="how-summary">
        <span>
          <span className="eyebrow">behind the melody</span>
          <strong id="how-title" className="section-head">
            How does Swara hear words?
          </strong>
        </span>
        <span className="how-summary-action" aria-hidden="true">
          Open the music box
        </span>
      </summary>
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
    </details>
  );
}

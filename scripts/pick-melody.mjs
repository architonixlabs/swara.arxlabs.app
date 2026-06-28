/**
 * Rank candidate sentences by how good a melody they produce in the default tuning
 * (D / pentatonic-major), using the real deterministic algorithm from @swara/core.
 * Run: node scripts/pick-melody.mjs   (build core first: pnpm build:core)
 */
import { buildSequence, melodyNotes, KEY_ROOTS, noteLabel } from '../packages/core/dist/index.js';

const ROOT = KEY_ROOTS.D; // 62
const SCALE = 'pentatonic-major';

const candidates = [
  'Moonlight spills across the quiet sea',
  'Let the morning carry you home',
  'Rain falls soft on sleeping stone',
  'A river remembers the mountain',
  'Stars unfold across the silent sky',
  'The wind writes songs in the tall grass',
  'Sing to me of distant shores',
  'Quiet snow over a sleeping town',
  'Fireflies drift through the warm dusk',
  'Sunlight dances on the open water',
  'Wander where the wild roses grow',
  'The tide returns to the waiting shore',
  'Whispers of spring in the morning air',
  'A gentle rain over green fields',
  'Light folds slowly into the evening',
  'Hold the music close to your heart',
  'Every name becomes a melody',
  'Listen as the evening turns to gold',
  'The ocean breathes beneath the moon',
  'Carry me home on a quiet tide',
  'Sing me the colour of the morning',
  'The river knows the way to the sea',
  'Slow rain over the sleeping city',
  'A melody hidden in your name',
];

const gauss = (x, mu, sigma) => Math.exp(-((x - mu) ** 2) / (2 * sigma * sigma));

function score(text) {
  const seq = buildSequence(text, SCALE, ROOT);
  const M = melodyNotes(seq);
  const n = M.length;
  if (n < 6) return { text, total: -1 };

  const iv = [];
  for (let i = 1; i < n; i++) iv.push(M[i] - M[i - 1]);
  const absI = iv.map(Math.abs);
  const range = Math.max(...M) - Math.min(...M);
  const distinct = new Set(M).size;
  const repeats = absI.filter((a) => a === 0).length;
  const steps = absI.filter((a) => a >= 1 && a <= 3).length;
  const bigLeaps = absI.filter((a) => a >= 8).length;

  let dirChanges = 0;
  let prevDir = 0;
  for (const d of iv) {
    const s = Math.sign(d);
    if (s !== 0) {
      if (prevDir !== 0 && s !== prevDir) dirChanges++;
      prevDir = s;
    }
  }

  const endDeg = (((M[n - 1] - ROOT) % 12) + 12) % 12;
  const startDeg = (((M[0] - ROOT) % 12) + 12) % 12;
  const stable = new Set([0, 7]); // tonic or fifth

  const rests = seq.steps.filter((s) => s.kind === 'rest').length;
  const vowels = seq.steps.filter((s) => s.kind === 'note' && s.units >= 2).length;
  const vowelRatio = vowels / n;

  const metrics = {
    rangeScore: gauss(range, 12, 5), // prefer ~octave
    variety: distinct / n, // melodic interest
    stepRatio: steps / (n - 1), // mostly singable steps
    contour: gauss(dirChanges / Math.max(1, n - 2), 0.5, 0.22), // ups & downs
    repeatPenalty: -(repeats / (n - 1)),
    bigLeapPenalty: -(bigLeaps / (n - 1)) * 1.5,
    endBonus: stable.has(endDeg) ? 1 : 0.25, // resolution
    startBonus: stable.has(startDeg) ? 0.5 : 0.2,
    phrasing: Math.min(1, rests / 3) * 0.6 + gauss(vowelRatio, 0.42, 0.18) * 0.4,
    lengthScore: gauss(n, 24, 10),
  };

  const W = {
    rangeScore: 1.0,
    variety: 1.4,
    stepRatio: 1.1,
    contour: 1.6,
    repeatPenalty: 1.2,
    bigLeapPenalty: 1.0,
    endBonus: 1.5,
    startBonus: 0.6,
    phrasing: 1.3,
    lengthScore: 0.8,
  };

  let total = 0;
  for (const k of Object.keys(metrics)) total += metrics[k] * W[k];

  return {
    text,
    total,
    n,
    range,
    distinct,
    repeats,
    dirChanges,
    end: noteLabel(M[n - 1]),
    start: noteLabel(M[0]),
    melody: M.map(noteLabel).join(' '),
  };
}

const ranked = candidates
  .map(score)
  .filter((r) => r.total > 0)
  .sort((a, b) => b.total - a.total);

console.log('Rank  Score  Notes  Range  Dist  End   Sentence');
ranked.forEach((r, i) => {
  console.log(
    `${String(i + 1).padStart(2)}.  ${r.total.toFixed(2)}   ${String(r.n).padStart(2)}    ` +
      `${String(r.range).padStart(2)}    ${String(r.distinct).padStart(2)}   ${r.end.padEnd(4)} ${r.text}`,
  );
});

console.log('\n=== Top 3 melodies ===');
ranked.slice(0, 3).forEach((r) => {
  console.log(`\n"${r.text}"  (start ${r.start} → end ${r.end})`);
  console.log(`  ${r.melody}`);
});

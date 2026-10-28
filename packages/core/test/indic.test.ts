import { describe, it, expect } from 'vitest';
import { romanizeIndic, romanizeIndicWord, isIndicCodePoint, indicScriptOf } from '../src/indic.js';
import { buildSequence, melodyNotes, type NoteStep } from '../src/sequence.js';

/** Hand-derived everyday spellings (IAST without marks + Hindi schwa deletion), per ADR-0005. */
const SPELLINGS: readonly (readonly [string, string, string])[] = [
  ['Devanagari', 'राम', 'ram'],
  ['Devanagari', 'सीता', 'sita'],
  ['Devanagari', 'कृष्ण', 'krishna'],
  ['Devanagari', 'प्रिया', 'priya'],
  ['Devanagari', 'लक्ष्मी', 'lakshmi'],
  ['Devanagari', 'रचना', 'rachna'],
  ['Devanagari', 'मनमोहन', 'manmohan'],
  ['Devanagari', 'रामचन्द्र', 'ramchandra'],
  ['Devanagari', 'आनंद', 'anand'],
  ['Devanagari', 'चंपा', 'champa'],
  ['Devanagari', 'संजय', 'sanjay'],
  ['Devanagari', 'ज़रा', 'zara'],
  ['Bengali', 'রবীন্দ্রনাথ', 'rabindranath'],
  ['Gurmukhi', 'ਸਿੰਘ', 'singh'],
  ['Gujarati', 'ગાંધી', 'gandhi'],
  ['Oriya', 'ଓଡ଼ିଶା', 'odisha'],
  ['Tamil', 'தமிழ்', 'tamizh'],
  ['Telugu', 'రాము', 'ramu'],
  ['Kannada', 'ಕನ್ನಡ', 'kannada'],
  ['Malayalam', 'മലയാളം', 'malayalam'],
];

describe('romanizeIndic — phonetic spelling', () => {
  it.each(SPELLINGS)('%s %s → %s', (_script, text, latin) => {
    expect(romanizeIndic(text)).toBe(latin);
  });

  it('keeps non-Indic text, spaces and punctuation untouched', () => {
    expect(romanizeIndic('राम Kumar, सीता!')).toBe('ram Kumar, sita!');
    expect(romanizeIndic('Ada Lovelace')).toBe('Ada Lovelace');
  });

  it('drops the schwa only at word ends and in the V C _ C V context', () => {
    expect(romanizeIndic('कमल')).toBe('kamal'); // final only
    expect(romanizeIndic('कमला')).toBe('kamla'); // medial V C _ C V
    expect(romanizeIndic('नरेन्द्र')).toBe('narendra'); // final conjunct keeps its vowel
    expect(romanizeIndic('म')).toBe('ma'); // a one-syllable word keeps it
  });

  it('keeps the inherent vowel in Dravidian scripts', () => {
    expect(romanizeIndic('కమల')).toBe('kamala');
  });

  it('assimilates the anusvara before labials, else sounds "n"', () => {
    expect(romanizeIndic('संभव')).toBe('sambhav');
    expect(romanizeIndic('संत')).toBe('sant');
  });

  it('is independent of grapheme segmentation, nukta encoding and joiners', () => {
    const precomposed = 'ज़रा'; // ज़रा with U+095B
    const decomposed = 'ज़रा'; // ज + combining nukta
    expect(romanizeIndic(decomposed)).toBe(romanizeIndic(precomposed));
    expect(romanizeIndic('क्‍ष')).toBe(romanizeIndic('क्ष'));
    expect(romanizeIndicWord('नमस्ते')).toEqual([
      { source: 'न', roman: 'na' },
      { source: 'म', roman: 'ma' },
      { source: 'स्ते', roman: 'ste' },
    ]);
  });
});

describe('Indic script detection', () => {
  it('classifies letters and signs, but not digits or the danda', () => {
    expect(isIndicCodePoint(0x0915)).toBe(true); // क
    expect(isIndicCodePoint(0x094d)).toBe(true); // virama
    expect(isIndicCodePoint(0x0966)).toBe(false); // ०
    expect(isIndicCodePoint(0x0964)).toBe(false); // ।
    expect(indicScriptOf('தமிழ்')).toBe('tamil');
    expect(indicScriptOf('Ram')).toBeNull();
  });
});

describe('buildSequence on Indic text', () => {
  it.each(SPELLINGS)('%s %s plays exactly like "%s"', (_script, text, latin) => {
    const indic = buildSequence(text, 'pentatonic-major', 62);
    const roman = buildSequence(latin, 'pentatonic-major', 62);
    const shape = (s: typeof indic) => s.steps.map((x) => [x.kind, x.units, x.startUnit]);
    expect(melodyNotes(indic)).toEqual(melodyNotes(roman));
    expect(shape(indic)).toEqual(shape(roman));
    expect(indic.totalUnits).toBe(roman.totalUnits);
  });

  it('groups the Latin letters of each syllable under its source glyph', () => {
    const seq = buildSequence('राम', 'pentatonic-major', 62);
    const notes = seq.steps as NoteStep[];
    expect(notes.map((s) => s.char)).toEqual(['r', 'a', 'm']);
    expect(notes.map((s) => s.source)).toEqual(['रा', 'रा', 'म']);
    expect(notes.map((s) => s.cluster)).toEqual([0, 0, 1]);
    // r(1) a(2) m(1): the long vowel keeps its long beat.
    expect(notes.map((s) => s.units)).toEqual([1, 2, 1]);
  });

  it('leaves Latin steps without syllable grouping (golden shape unchanged)', () => {
    const step = buildSequence('Ram', 'pentatonic-major', 62).steps[0]!;
    expect('source' in step).toBe(false);
    expect('cluster' in step).toBe(false);
  });

  it('treats the danda (। ॥) as sentence punctuation (2-unit rests)', () => {
    const seq = buildSequence('राम। सीता॥', 'major', 60);
    const rests = seq.steps.filter((s) => s.kind === 'rest');
    expect(rests.map((s) => [s.char, s.units])).toEqual([
      ['।', 2],
      [' ', 1],
      ['॥', 2],
    ]);
  });

  it('keeps a silent sign as a one-unit rest that still shows its glyph', () => {
    const seq = buildSequence('ऽ', 'major', 60);
    expect(seq.steps).toEqual([
      { kind: 'rest', char: 'ऽ', units: 1, startUnit: 0, source: 'ऽ', cluster: 0 },
    ]);
  });
});

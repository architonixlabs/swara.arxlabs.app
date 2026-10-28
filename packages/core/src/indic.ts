/**
 * Brahmic-script phonetics — a deterministic romanizer for the nine major Indic scripts, so a
 * name typed in its own script plays the tune of its everyday Latin spelling (राम ≡ "ram").
 *
 * Pure and segmenter-independent: it parses code points, not `Intl.Segmenter` graphemes, whose
 * Indic conjunct rules changed in Unicode 15.1 (engines on either side of that change would
 * otherwise disagree on the same name). All nine Unicode blocks share the ISCII-derived layout,
 * so one offset table serves every script. See ADR-0005.
 */

export type IndicScript =
  | 'devanagari'
  | 'bengali'
  | 'gurmukhi'
  | 'gujarati'
  | 'oriya'
  | 'tamil'
  | 'telugu'
  | 'kannada'
  | 'malayalam';

const BLOCKS: readonly (readonly [number, IndicScript])[] = [
  [0x0900, 'devanagari'],
  [0x0980, 'bengali'],
  [0x0a00, 'gurmukhi'],
  [0x0a80, 'gujarati'],
  [0x0b00, 'oriya'],
  [0x0b80, 'tamil'],
  [0x0c00, 'telugu'],
  [0x0c80, 'kannada'],
  [0x0d00, 'malayalam'],
];

const BLOCK_START = 0x0900;
const BLOCK_END = 0x0d7f;

/** Languages that drop the inherent vowel (Hindi, Marathi, Bengali, Punjabi, Gujarati, Odia). */
const SCHWA_DELETING: ReadonlySet<IndicScript> = new Set([
  'devanagari',
  'bengali',
  'gurmukhi',
  'gujarati',
  'oriya',
]);

/** Dravidian scripts write a word-final anusvara as "m" (മലയാളം → malayalam). */
const FINAL_M_ANUSVARA: ReadonlySet<IndicScript> = new Set(['telugu', 'kannada', 'malayalam']);

/** Consonants by block offset — a plain, diacritic-free romanization (IAST without marks). */
const CONSONANTS: Readonly<Record<number, string>> = {
  0x15: 'k',
  0x16: 'kh',
  0x17: 'g',
  0x18: 'gh',
  0x19: 'n',
  0x1a: 'ch',
  0x1b: 'chh',
  0x1c: 'j',
  0x1d: 'jh',
  0x1e: 'n',
  0x1f: 't',
  0x20: 'th',
  0x21: 'd',
  0x22: 'dh',
  0x23: 'n',
  0x24: 't',
  0x25: 'th',
  0x26: 'd',
  0x27: 'dh',
  0x28: 'n',
  0x29: 'n',
  0x2a: 'p',
  0x2b: 'ph',
  0x2c: 'b',
  0x2d: 'bh',
  0x2e: 'm',
  0x2f: 'y',
  0x30: 'r',
  0x31: 'r',
  0x32: 'l',
  0x33: 'l',
  0x34: 'zh',
  0x35: 'v',
  0x36: 'sh',
  0x37: 'sh',
  0x38: 's',
  0x39: 'h',
  // Precomposed nukta letters (क़ ख़ ग़ ज़ ड़ ढ़ फ़ य़ and their sister-script forms).
  0x58: 'q',
  0x59: 'kh',
  0x5a: 'gh',
  0x5b: 'z',
  0x5c: 'd',
  0x5d: 'dh',
  0x5e: 'f',
  0x5f: 'y',
};

/** A consonant + combining nukta (U+093C and siblings) shifts to the Perso-Arabic sound. */
const NUKTA_FORMS: Readonly<Record<number, string>> = {
  0x15: 'q',
  0x16: 'kh',
  0x17: 'gh',
  0x1c: 'z',
  0x21: 'd',
  0x22: 'dh',
  0x2b: 'f',
  0x2f: 'y',
};

/** Script-specific letters outside the shared layout. */
const SCRIPT_CONSONANTS: Readonly<Partial<Record<IndicScript, Readonly<Record<number, string>>>>> =
  {
    gurmukhi: { 0x72: '', 0x73: '', 0x75: 'y' }, // vowel bearers ੲ ੳ carry a following sign
    oriya: { 0x71: 'w' },
    telugu: { 0x58: 'ts', 0x59: 'dz', 0x5a: 'r' },
    kannada: { 0x5e: 'zh' },
  };

/** Letters that are a complete, vowel-less consonant (Malayalam chillus, Bengali khanda ta). */
const SCRIPT_DEAD_CONSONANTS: Readonly<
  Partial<Record<IndicScript, Readonly<Record<number, string>>>>
> = {
  bengali: { 0x4e: 't' },
  malayalam: { 0x4e: 'r', 0x7a: 'n', 0x7b: 'n', 0x7c: 'r', 0x7d: 'l', 0x7e: 'l', 0x7f: 'k' },
};

const INDEPENDENT_VOWELS: Readonly<Record<number, string>> = {
  0x05: 'a',
  0x06: 'a',
  0x07: 'i',
  0x08: 'i',
  0x09: 'u',
  0x0a: 'u',
  0x0b: 'ri',
  0x0c: 'li',
  0x0d: 'e',
  0x0e: 'e',
  0x0f: 'e',
  0x10: 'ai',
  0x11: 'o',
  0x12: 'o',
  0x13: 'o',
  0x14: 'au',
  0x50: 'om',
  0x60: 'ri',
  0x61: 'li',
};

const VOWEL_SIGNS: Readonly<Record<number, string>> = {
  0x3e: 'a',
  0x3f: 'i',
  0x40: 'i',
  0x41: 'u',
  0x42: 'u',
  0x43: 'ri',
  0x44: 'ri',
  0x45: 'e',
  0x46: 'e',
  0x47: 'e',
  0x48: 'ai',
  0x49: 'o',
  0x4a: 'o',
  0x4b: 'o',
  0x4c: 'au',
  0x62: 'li',
  0x63: 'li',
};

const NASAL_OFFSETS: ReadonlySet<number> = new Set([0x00, 0x01, 0x02]);
const VISARGA = 0x03;
const NUKTA = 0x3c;
const VIRAMA = 0x4d;
const GURMUKHI_TIPPI = 0x70;
/** Labial stops (p ph b bh m): an anusvara before them is pronounced "m" (चंपा → champa). */
const LABIAL_FIRST = 0x2a;
const LABIAL_LAST = 0x2e;

const ZWNJ = 0x200c;
const ZWJ = 0x200d;

function scriptOf(cp: number): IndicScript | null {
  if (cp < BLOCK_START || cp > BLOCK_END) return null;
  let found: IndicScript | null = null;
  for (const [start, script] of BLOCKS) if (cp >= start) found = script;
  return found;
}

/**
 * True for an Indic letter/sign code point. Digits and the danda punctuation (।, ॥) are
 * excluded: they keep the ordinary rest semantics.
 */
export function isIndicCodePoint(cp: number): boolean {
  const script = scriptOf(cp);
  if (!script) return false;
  const offset = cp & 0x7f;
  return !(offset >= 0x64 && offset <= 0x6f);
}

/** The Indic script of the first code point of `text`, or null when it is not Indic. */
export function indicScriptOf(text: string): IndicScript | null {
  const cp = text.codePointAt(0);
  return cp !== undefined && isIndicCodePoint(cp) ? scriptOf(cp) : null;
}

type Vowel =
  { readonly kind: 'inherent' } | { readonly kind: 'none' } | { kind: 'sign'; v: string };

interface Aksara {
  text: string;
  script: IndicScript;
  cons: string[];
  /** Block offset of the first consonant (for anusvara place-assimilation). */
  firstOffset: number | null;
  /** Block offset of the most recent consonant (for a following nukta). */
  lastOffset: number | null;
  vowel: Vowel;
  /** A pending virama joins the next consonant into this conjunct. */
  joining: boolean;
  /** `N` marks an anusvara whose n/m is resolved after the whole word is parsed. */
  coda: string;
}

/** One romanized syllable: the source text it came from and the Latin letters it sounds. */
export interface IndicSyllable {
  readonly source: string;
  readonly roman: string;
}

const INHERENT: Vowel = { kind: 'inherent' };
const NONE: Vowel = { kind: 'none' };

function newAksara(script: IndicScript, text: string): Aksara {
  return {
    text,
    script,
    cons: [],
    firstOffset: null,
    lastOffset: null,
    vowel: NONE,
    joining: false,
    coda: '',
  };
}

function consonantFor(script: IndicScript, offset: number): string | undefined {
  return SCRIPT_CONSONANTS[script]?.[offset] ?? CONSONANTS[offset];
}

function parseAksaras(word: string): Aksara[] {
  const out: Aksara[] = [];
  let cur: Aksara | null = null;

  for (const ch of word) {
    const cp = ch.codePointAt(0)!;
    if (cp === ZWJ || cp === ZWNJ) {
      if (cur) cur.text += ch;
      continue;
    }
    const script = scriptOf(cp);
    if (!script) continue;
    const offset = cp & 0x7f;

    const dead = SCRIPT_DEAD_CONSONANTS[script]?.[offset];
    const consonant = dead === undefined ? consonantFor(script, offset) : undefined;

    if (dead !== undefined) {
      if (cur?.joining) {
        cur.cons.push(dead);
        cur.joining = false;
        cur.text += ch;
      } else {
        cur = newAksara(script, ch);
        cur.cons.push(dead);
        out.push(cur);
      }
      cur.vowel = NONE;
    } else if (consonant !== undefined) {
      if (cur?.joining) {
        cur.cons.push(consonant);
        cur.joining = false;
        cur.text += ch;
      } else {
        cur = newAksara(script, ch);
        cur.cons.push(consonant);
        cur.firstOffset = offset;
        out.push(cur);
      }
      cur.lastOffset = offset;
      cur.vowel = INHERENT;
    } else if (offset === NUKTA) {
      if (cur && cur.lastOffset !== null && cur.cons.length > 0) {
        const form = NUKTA_FORMS[cur.lastOffset];
        if (form !== undefined) cur.cons[cur.cons.length - 1] = form;
        cur.text += ch;
      }
    } else if (offset === VIRAMA) {
      if (cur) {
        cur.vowel = NONE;
        cur.joining = cur.cons.length > 0;
        cur.text += ch;
      }
    } else if (VOWEL_SIGNS[offset] !== undefined) {
      const v = VOWEL_SIGNS[offset]!;
      if (cur && cur.vowel.kind === 'inherent' && cur.coda === '') {
        cur.vowel = { kind: 'sign', v };
        cur.text += ch;
      } else if (cur && cur.vowel.kind === 'sign' && cur.cons.length === 0 && cur.coda === '') {
        // Vowel bearer + sign (Gurmukhi ੲ/ੳ): the sign is the vowel.
        cur.vowel = { kind: 'sign', v };
        cur.text += ch;
      } else {
        cur = newAksara(script, ch);
        cur.vowel = { kind: 'sign', v };
        out.push(cur);
      }
    } else if (INDEPENDENT_VOWELS[offset] !== undefined) {
      cur = newAksara(script, ch);
      cur.vowel = { kind: 'sign', v: INDEPENDENT_VOWELS[offset]! };
      out.push(cur);
    } else if (
      NASAL_OFFSETS.has(offset) ||
      offset === VISARGA ||
      (script === 'gurmukhi' && offset === GURMUKHI_TIPPI)
    ) {
      if (!cur || cur.joining) {
        cur = newAksara(script, '');
        out.push(cur);
      }
      cur.coda += offset === VISARGA ? 'h' : 'N';
      cur.joining = false;
      cur.text += ch;
    } else if (cur) {
      // Length marks, avagraha, addak and other silent signs ride along with their syllable.
      cur.text += ch;
    } else {
      cur = newAksara(script, ch);
      out.push(cur);
    }
  }
  return out;
}

const startsWithConsonantVowel = (a: Aksara | undefined): boolean =>
  !!a && a.cons.length === 1 && a.vowel.kind !== 'none';

const endsInVowel = (a: Aksara | undefined): boolean =>
  !!a && a.vowel.kind !== 'none' && a.coda === '';

/**
 * Schwa deletion for the North-Indian languages: drop the word-final inherent vowel (राम → ram),
 * then apply Ohala's medial rule right-to-left — an inherent vowel is silent in the context
 * V C _ C V (रचना → rachna, मनमोहन → manmohan). Conjuncts and nasalised syllables keep theirs.
 */
function deleteSchwas(word: Aksara[]): void {
  const n = word.length;
  if (n < 2) return;
  const last = word[n - 1]!;
  if (last.vowel.kind === 'inherent' && last.cons.length === 1 && last.coda === '') {
    last.vowel = NONE;
  }
  for (let i = n - 2; i >= 1; i--) {
    const a = word[i]!;
    if (a.vowel.kind !== 'inherent' || a.cons.length !== 1 || a.coda !== '') continue;
    if (endsInVowel(word[i - 1]) && startsWithConsonantVowel(word[i + 1])) a.vowel = NONE;
  }
}

function romanOf(a: Aksara, next: Aksara | undefined, wordFinal: boolean): string {
  const vowel = a.vowel.kind === 'sign' ? a.vowel.v : a.vowel.kind === 'inherent' ? 'a' : '';
  const nextOffset = next?.firstOffset ?? null;
  const labialNext = nextOffset !== null && nextOffset >= LABIAL_FIRST && nextOffset <= LABIAL_LAST;
  const nasal = labialNext || (wordFinal && FINAL_M_ANUSVARA.has(a.script)) ? 'm' : 'n';
  // A bare nasal sign (no consonant or vowel) still sounds its own letter.
  return a.cons.join('') + vowel + a.coda.replaceAll('N', nasal);
}

/**
 * Romanize one run of Indic text from a single script (a "word") into syllables. Each syllable
 * keeps its source text so a UI can light the original glyphs while the Latin letters play.
 */
export function romanizeIndicWord(word: string): IndicSyllable[] {
  const aksaras = parseAksaras(word);
  const script = aksaras[0]?.script;
  if (script && SCHWA_DELETING.has(script)) deleteSchwas(aksaras);
  return aksaras.map((a, i) => ({
    source: a.text,
    roman: romanOf(a, aksaras[i + 1], i === aksaras.length - 1),
  }));
}

/**
 * Romanize every Indic run in `text`, leaving everything else untouched — the spelling Swara
 * actually plays, e.g. `"राम Kumar"` → `"ram Kumar"`.
 */
export function romanizeIndic(text: string): string {
  let out = '';
  let run = '';
  let runScript: IndicScript | null = null;
  const flush = (): void => {
    if (run)
      out += romanizeIndicWord(run)
        .map((s) => s.roman)
        .join('');
    run = '';
    runScript = null;
  };
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    const script = isIndicCodePoint(cp) ? scriptOf(cp) : null;
    const joiner = (cp === ZWJ || cp === ZWNJ) && run !== '';
    if (script && (runScript === null || script === runScript)) {
      run += ch;
      runScript = script;
    } else if (joiner) {
      run += ch;
    } else {
      flush();
      if (script) {
        run = ch;
        runScript = script;
      } else {
        out += ch;
      }
    }
  }
  flush();
  return out;
}

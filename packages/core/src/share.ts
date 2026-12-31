/**
 * Deep-link share param — pure, portable encode/decode of the full tune state into
 * `?s=<base64url(JSON)>` (a clean query string, no `#`). Decode also accepts legacy `#s=`/`&s=`
 * links. No DOM; works identically in Node and the browser. A decoded link reproduces the tune.
 */

import type { ScaleName, Instrument } from './index.js';
import { SCALE_NAMES, KEY_ROOTS, DEFAULT_KEY, DEFAULT_SCALE } from './theory.js';
import { INSTRUMENTS, DEFAULT_INSTRUMENT } from './arrangement.js';
import { isOccasionId, MAX_GIFT_MESSAGE_LENGTH, type OccasionId } from './occasion.js';

/** The shareable tune state (UI-facing values: root MIDI + swing percent). */
export interface ShareState {
  text: string;
  /** Optional duet partner name ('' = none). */
  partnerText: string;
  scale: ScaleName;
  /** Root MIDI note (key). */
  root: number;
  tempo: number;
  instrument: Instrument;
  chords: boolean;
  drums: boolean;
  harmony: boolean;
  loop: boolean;
  /** Swing as the 0–36 percent UI value. */
  swingPercent: number;
  /** Song structure (intro→build→resolve). */
  structure: boolean;
  /** Gift: the occasion it celebrates (presentation only — never changes the notes). */
  occasion?: OccasionId;
  /** Gift: a short dedication shown with the tune (≤ 80 characters). */
  message?: string;
  /** Who sent it: a first name the recipient can answer (≤ 24 characters). Never changes the notes. */
  from?: string;
  /** Play the occasion's full greeting around the name. Absent in older links, which keep their tune. */
  greeting?: true;
}

/** Wire shape, per §4: short keys to keep links compact. `x` is optional for back-compat. */
interface Wire {
  t: string;
  m: string;
  k: number;
  b: number;
  i: string;
  c: boolean;
  d: boolean;
  h: boolean;
  l: boolean;
  s: number;
  x?: boolean | undefined;
  t2?: string | undefined;
  /** Gift occasion id (unknown ids are ignored, so newer links still play). */
  o?: string | undefined;
  /** Gift message. */
  g?: string | undefined;
  /** Sender's name. */
  f?: string | undefined;
  /** Arrangement: 1 is the full greeting. */
  a?: number | undefined;
}

/** Public tune-setting bounds, matching the web controls/store contract. */
export const MIN_TEMPO = 40;
export const MAX_TEMPO = 220;
export const MIN_SWING_PERCENT = 0;
export const MAX_SWING_PERCENT = 36;
export const MAX_SHARE_TEXT_LENGTH = 120;
/** Longest sender name carried by a share link. */
export const MAX_FROM_LENGTH = 24;

const VALID_ROOTS: readonly number[] = Object.values(KEY_ROOTS);

function clampRounded(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function finiteNumber(value: string): number | null {
  if (value.trim() === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function normalizeTempo(value: number): number {
  return clampRounded(value, MIN_TEMPO, MAX_TEMPO);
}

function normalizeSwingPercent(value: number): number {
  return clampRounded(value, MIN_SWING_PERCENT, MAX_SWING_PERCENT);
}

function normalizeRoot(value: number): number {
  return Number.isFinite(value) && VALID_ROOTS.includes(value) ? value : KEY_ROOTS[DEFAULT_KEY];
}

/** Half an emoji (a length cut can leave one) cannot be put in a URL: `encodeURIComponent` throws. */
function dropHalfCharacters(value: string): string {
  return value.replace(/\p{Cs}/gu, '');
}

/** Cut text to the shareable length without splitting an emoji. */
export function clipShareText(value: string): string {
  return dropHalfCharacters(value.slice(0, MAX_SHARE_TEXT_LENGTH));
}

function normalizeMessage(value: string): string {
  return dropHalfCharacters(value.slice(0, MAX_GIFT_MESSAGE_LENGTH)).trim();
}

/** A sender name fit for a link: one line, trimmed, capped, with no half emoji. */
export function normalizeFrom(value: string): string {
  return dropHalfCharacters(value.replace(/\s+/g, ' ').trim().slice(0, MAX_FROM_LENGTH)).trim();
}

/** The optional sender key, present only when set. */
function fromOf(from: unknown): Pick<ShareState, 'from'> {
  const name = typeof from === 'string' ? normalizeFrom(from) : '';
  return name ? { from: name } : {};
}

/** The optional gift keys, present only when set (so plain tunes keep their exact shape). */
function giftOf(occasion: unknown, message: unknown): Pick<ShareState, 'occasion' | 'message'> {
  const msg = typeof message === 'string' ? normalizeMessage(message) : '';
  return {
    ...(isOccasionId(occasion) ? { occasion } : {}),
    ...(msg ? { message: msg } : {}),
  };
}

// Manual UTF-8 ↔ bytes so `core` stays lib-free (no `dom`/`node` types for TextEncoder).
function utf8Encode(str: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < str.length; i++) {
    const c = str.codePointAt(i)!;
    if (c > 0xffff) i++; // a surrogate pair was consumed
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else {
      out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
  }
  return Uint8Array.from(out);
}

function utf8Decode(bytes: Uint8Array): string {
  let out = '';
  let i = 0;
  while (i < bytes.length) {
    const b = bytes[i++]!;
    let c: number;
    if (b < 0x80) c = b;
    else if ((b & 0xe0) === 0xc0) c = ((b & 31) << 6) | (bytes[i++]! & 63);
    else if ((b & 0xf0) === 0xe0)
      c = ((b & 15) << 12) | ((bytes[i++]! & 63) << 6) | (bytes[i++]! & 63);
    else
      c =
        ((b & 7) << 18) |
        ((bytes[i++]! & 63) << 12) |
        ((bytes[i++]! & 63) << 6) |
        (bytes[i++]! & 63);
    out += String.fromCodePoint(c);
  }
  return out;
}

const B64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function bytesToBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i]!;
    const b1 = i + 1 < bytes.length ? bytes[i + 1]! : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2]! : 0;
    out += B64URL[b0 >> 2];
    out += B64URL[((b0 & 3) << 4) | (b1 >> 4)];
    if (i + 1 < bytes.length) out += B64URL[((b1 & 15) << 2) | (b2 >> 6)];
    if (i + 2 < bytes.length) out += B64URL[b2 & 63];
  }
  return out;
}

function base64UrlToBytes(str: string): Uint8Array {
  const lookup = new Int16Array(128).fill(-1);
  for (let i = 0; i < B64URL.length; i++) lookup[B64URL.charCodeAt(i)] = i;
  const clean = str.replace(/[^A-Za-z0-9\-_]/g, '');
  const out: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = lookup[clean.charCodeAt(i)] ?? -1;
    const c1 = lookup[clean.charCodeAt(i + 1)] ?? -1;
    const c2 = i + 2 < clean.length ? (lookup[clean.charCodeAt(i + 2)] ?? -1) : -1;
    const c3 = i + 3 < clean.length ? (lookup[clean.charCodeAt(i + 3)] ?? -1) : -1;
    if (c0 < 0 || c1 < 0) break;
    out.push((c0 << 2) | (c1 >> 4));
    if (c2 >= 0) out.push(((c1 & 15) << 4) | (c2 >> 2));
    if (c3 >= 0) out.push(((c2 & 3) << 6) | c3);
  }
  return Uint8Array.from(out);
}

/** Encode tune state into the `?s=…` query string (including the leading `?`, no `#`). */
export function encodeShareHash(state: ShareState): string {
  const wire: Wire = {
    t: state.text,
    m: state.scale,
    k: state.root,
    b: state.tempo,
    i: state.instrument,
    c: state.chords,
    d: state.drums,
    h: state.harmony,
    l: state.loop,
    s: state.swingPercent,
    x: state.structure,
    t2: state.partnerText || undefined,
    o: state.occasion,
    g: state.message || undefined,
    f: state.from || undefined,
    a: state.greeting ? 1 : undefined,
  };
  const json = JSON.stringify(wire);
  return `?s=${bytesToBase64Url(utf8Encode(json))}`;
}

function isScaleName(v: unknown): v is ScaleName {
  return typeof v === 'string' && (SCALE_NAMES as readonly string[]).includes(v);
}
function isInstrument(v: unknown): v is Instrument {
  return typeof v === 'string' && (INSTRUMENTS as readonly string[]).includes(v);
}

/**
 * Decode a `?s=…` query (or a full URL, or a legacy `#s=` link) back into a ShareState.
 * Returns `null` if absent or malformed. Validates enums/numeric finiteness and normalizes public
 * numeric settings to the same integer bounds enforced by the UI store.
 */
export function decodeShareHash(hashOrUrl: string): ShareState | null {
  const match = /[?#&]s=([A-Za-z0-9\-_]+)/.exec(hashOrUrl);
  if (!match) return null;
  try {
    const bytes = base64UrlToBytes(match[1]!);
    const wire = JSON.parse(utf8Decode(bytes)) as Partial<Wire>;
    if (
      typeof wire.t !== 'string' ||
      !isScaleName(wire.m) ||
      typeof wire.k !== 'number' ||
      typeof wire.b !== 'number' ||
      !Number.isFinite(wire.b) ||
      !isInstrument(wire.i) ||
      typeof wire.c !== 'boolean' ||
      typeof wire.d !== 'boolean' ||
      typeof wire.h !== 'boolean' ||
      typeof wire.l !== 'boolean' ||
      typeof wire.s !== 'number' ||
      !Number.isFinite(wire.s) ||
      (wire.x !== undefined && typeof wire.x !== 'boolean') ||
      (wire.t2 !== undefined && typeof wire.t2 !== 'string') ||
      (wire.g !== undefined && typeof wire.g !== 'string') ||
      (wire.f !== undefined && typeof wire.f !== 'string')
    ) {
      return null;
    }
    return {
      text: clipShareText(wire.t),
      partnerText: clipShareText(wire.t2 ?? ''),
      scale: wire.m,
      root: normalizeRoot(wire.k),
      tempo: normalizeTempo(wire.b),
      instrument: wire.i,
      chords: wire.c,
      drums: wire.d,
      harmony: wire.h,
      loop: wire.l,
      swingPercent: normalizeSwingPercent(wire.s),
      // Back-compat: links predating song structure default it on.
      structure: wire.x ?? true,
      ...giftOf(wire.o, wire.g),
      ...fromOf(wire.f),
      ...(wire.a === 1 ? { greeting: true as const } : {}),
    };
  } catch {
    return null;
  }
}

function safeDecode(seg: string): string {
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
}

/** Default non-text tune settings — the single source of truth for the clean-path delta encoding. */
export const DEFAULT_SHARE: Omit<ShareState, 'text' | 'partnerText'> = {
  scale: DEFAULT_SCALE,
  root: KEY_ROOTS[DEFAULT_KEY],
  tempo: 96,
  instrument: DEFAULT_INSTRUMENT,
  chords: true,
  drums: true,
  harmony: false,
  loop: false,
  swingPercent: 0,
  structure: true,
};

const b01 = (v: boolean): string => (v ? '1' : '0');

/**
 * Encode a full tune as a clean, readable URL path — no query string and no base64, so social
 * networks can't strip it and humans can read it. Solo default = `/t/<text>`; a duet adds the
 * partner segment; any non-default setting is appended as a readable delta segment, e.g.
 * `/t/<text>/<partner>/~inst=bells,scale=lydian,bpm=120`. Lossless: `decodeTunePath` reverses it.
 */
export function encodeTunePath(s: ShareState): string {
  let path = `/t/${encodeURIComponent(dropHalfCharacters(s.text))}`;
  if (s.partnerText.trim()) path += `/${encodeURIComponent(dropHalfCharacters(s.partnerText))}`;

  const d: string[] = [];
  if (s.scale !== DEFAULT_SHARE.scale) d.push(`scale=${s.scale}`);
  if (s.root !== DEFAULT_SHARE.root) d.push(`key=${s.root}`);
  if (s.instrument !== DEFAULT_SHARE.instrument) d.push(`inst=${s.instrument}`);
  if (s.tempo !== DEFAULT_SHARE.tempo) d.push(`bpm=${s.tempo}`);
  if (s.swingPercent !== DEFAULT_SHARE.swingPercent) d.push(`swing=${s.swingPercent}`);
  if (s.chords !== DEFAULT_SHARE.chords) d.push(`chords=${b01(s.chords)}`);
  if (s.drums !== DEFAULT_SHARE.drums) d.push(`drums=${b01(s.drums)}`);
  if (s.harmony !== DEFAULT_SHARE.harmony) d.push(`harmony=${b01(s.harmony)}`);
  if (s.structure !== DEFAULT_SHARE.structure) d.push(`struct=${b01(s.structure)}`);
  if (s.loop !== DEFAULT_SHARE.loop) d.push(`loop=${b01(s.loop)}`);
  if (s.occasion) d.push(`for=${s.occasion}`);
  if (s.greeting) d.push('arr=1');
  if (s.message) d.push(`msg=${encodeURIComponent(dropHalfCharacters(s.message))}`);
  if (s.from) d.push(`from=${encodeURIComponent(dropHalfCharacters(s.from))}`);
  if (d.length > 0) path += `/~${d.join(',')}`;

  return path;
}

function applyDelta(out: ShareState, token: string): void {
  for (const pair of token.split(',')) {
    const eq = pair.indexOf('=');
    if (eq < 0) continue;
    const k = pair.slice(0, eq);
    const v = safeDecode(pair.slice(eq + 1));
    const n = finiteNumber(v);
    const integer = Number.parseInt(v, 10);
    if (k === 'scale' && isScaleName(v)) out.scale = v;
    else if (k === 'inst' && isInstrument(v)) out.instrument = v;
    else if (k === 'key' && Number.isFinite(integer)) out.root = normalizeRoot(integer);
    else if (k === 'bpm' && n !== null) out.tempo = normalizeTempo(n);
    else if (k === 'swing' && n !== null) out.swingPercent = normalizeSwingPercent(n);
    else if (k === 'chords') out.chords = v === '1';
    else if (k === 'drums') out.drums = v === '1';
    else if (k === 'harmony') out.harmony = v === '1';
    else if (k === 'struct') out.structure = v === '1';
    else if (k === 'loop') out.loop = v === '1';
    else if (k === 'for' || k === 'msg') {
      const gift = k === 'for' ? giftOf(v, undefined) : giftOf(undefined, v);
      Object.assign(out, gift);
    } else if (k === 'arr' && v === '1') out.greeting = true;
    else if (k === 'from') Object.assign(out, fromOf(v));
  }
}

/**
 * Decode a `/t/<text>[/<partner>][/~<deltas>]` path back into a full ShareState (defaults filled
 * in). Works on a full URL, a bare path, or the image variant (`/og/t/…`). Returns null if no text
 * is present. `?s=` takes precedence: callers should try `decodeShareHash` first.
 */
export function decodeTunePath(hashOrUrl: string): ShareState | null {
  const m = /\/t\/([^?#]*)/.exec(hashOrUrl);
  if (!m) return null;
  const segs = m[1]!.split('/').filter((seg) => seg.length > 0);
  if (segs.length === 0) return null;
  const text = clipShareText(safeDecode(segs[0]!));
  if (text.trim() === '') return null;

  const out: ShareState = { ...DEFAULT_SHARE, text, partnerText: '' };
  for (const seg of segs.slice(1)) {
    if (seg.startsWith('~')) applyDelta(out, seg.slice(1));
    else out.partnerText = clipShareText(safeDecode(seg));
  }
  return out;
}

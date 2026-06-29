/**
 * Deep-link share param — pure, portable encode/decode of the full tune state into
 * `?s=<base64url(JSON)>` (a clean query string, no `#`). Decode also accepts legacy `#s=`/`&s=`
 * links. No DOM; works identically in Node and the browser. A decoded link reproduces the tune.
 */

import type { ScaleName, Instrument } from './index.js';
import { SCALE_NAMES } from './theory.js';
import { INSTRUMENTS } from './arrangement.js';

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
 * Returns `null` if absent or malformed. Validates enums and clamps nothing (caller clamps).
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
      !isInstrument(wire.i) ||
      typeof wire.c !== 'boolean' ||
      typeof wire.d !== 'boolean' ||
      typeof wire.h !== 'boolean' ||
      typeof wire.l !== 'boolean' ||
      typeof wire.s !== 'number' ||
      (wire.x !== undefined && typeof wire.x !== 'boolean') ||
      (wire.t2 !== undefined && typeof wire.t2 !== 'string')
    ) {
      return null;
    }
    return {
      text: wire.t,
      partnerText: wire.t2 ?? '',
      scale: wire.m,
      root: wire.k,
      tempo: wire.b,
      instrument: wire.i,
      chords: wire.c,
      drums: wire.d,
      harmony: wire.h,
      loop: wire.l,
      swingPercent: wire.s,
      // Back-compat: links predating song structure default it on.
      structure: wire.x ?? true,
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

/**
 * A friendly plain-text share link: the words live in the URL path under `/t/…` (no query string,
 * so Facebook/WhatsApp can't strip them). Solo = `/t/<text>`, duet = `/t/<text>/<partner>`. This is
 * the default share form; `?s=` remains for tunes whose settings differ from the defaults.
 */
export function encodeTextPath(text: string, partnerText = ''): string {
  const base = `/t/${encodeURIComponent(text)}`;
  return partnerText.trim() ? `${base}/${encodeURIComponent(partnerText)}` : base;
}

/**
 * Decode a `/t/<text>[/<partner>]` path back into its words. Works on a full URL, a path, or the
 * image variant (`/og/t/…`). Returns null if absent or empty. `?s=` takes precedence: callers
 * should try `decodeShareHash` first.
 */
export function decodeTextPath(hashOrUrl: string): { text: string; partnerText: string } | null {
  const m = /\/t\/([^/?#]+)(?:\/([^/?#]+))?/.exec(hashOrUrl);
  if (!m) return null;
  const text = safeDecode(m[1]!);
  if (text.trim() === '') return null;
  return { text, partnerText: m[2] ? safeDecode(m[2]) : '' };
}

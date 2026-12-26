/**
 * Open Graph card service for Swara share links. Renders a per-tune card image and serves
 * per-tune SEO/OG HTML to social crawlers, so Facebook/WhatsApp/etc. previews show the actual
 * melody instead of a generic image. Stores only two aggregate counters: no identifiers or tune
 * text. Runs behind nginx (which routes social-scraper requests, `/og`, and `/api` here).
 */

import { createServer } from 'node:http';
import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { GlobalFonts } from '@napi-rs/canvas';
import {
  decodeShareHash,
  decodeTunePath,
  buildSequence,
  encodeTunePath,
  occasionTitle,
  type ShareState,
  type Sequence,
} from '@swara/core';
import { renderCardPng, type CardGift } from './render.js';
import { metaHtml } from './html.js';
import { bump, getCounts, stopCounterPersistence } from './counter.js';
import { resolveCounterRequest } from './counter-http.js';

const PORT = Number(process.env.PORT ?? 80);
const BASE_URL = (process.env.BASE_URL ?? 'https://swara.arxlabs.app').replace(/\/+$/, '');
const FONTS_DIR = process.env.FONTS_DIR ?? join(process.cwd(), 'fonts');

const FONT_FAMILY: Record<string, string> = {
  fredoka: 'Fredoka',
  nunito: 'Nunito',
  'jetbrains-mono': 'JetBrains Mono',
  'noto-sans-devanagari': 'Noto Sans Devanagari',
  'noto-sans-bengali': 'Noto Sans Bengali',
  'noto-sans-gurmukhi': 'Noto Sans Gurmukhi',
  'noto-sans-gujarati': 'Noto Sans Gujarati',
  'noto-sans-oriya': 'Noto Sans Oriya',
  'noto-sans-tamil': 'Noto Sans Tamil',
  'noto-sans-telugu': 'Noto Sans Telugu',
  'noto-sans-kannada': 'Noto Sans Kannada',
  'noto-sans-malayalam': 'Noto Sans Malayalam',
};

function registerFonts(): void {
  if (!existsSync(FONTS_DIR)) {
    console.warn(`[og] fonts dir not found (${FONTS_DIR}) — cards will use a fallback font`);
    return;
  }
  for (const file of readdirSync(FONTS_DIR)) {
    if (!file.endsWith('.woff2')) continue;
    const key = Object.keys(FONT_FAMILY).find((k) => file.startsWith(k));
    if (!key) continue;
    try {
      GlobalFonts.registerFromPath(join(FONTS_DIR, file), FONT_FAMILY[key]!);
    } catch (err) {
      console.warn(`[og] could not register font ${file}:`, err);
    }
  }
}

// Default hero tune for the no-`?s=` card (base URL): the app's shipped demo sentence, so the
// default share card is a full, pretty melody rather than a sparse one.
const DEFAULT_DEMO_TEXT = 'Moonlight spills across the quiet sea';
const DEFAULT_DEMO = (): Sequence => buildSequence(DEFAULT_DEMO_TEXT, 'pentatonic-major', 62);

/** Gift dressing for a decoded tune, when it carries an occasion. */
function giftFor(state: ShareState, display: string): { gift?: CardGift } {
  if (!state.occasion) return {};
  return { gift: { title: occasionTitle(state.occasion, display), message: state.message } };
}

function sequencesFor(state: ShareState): { lead: Sequence; partner?: Sequence } {
  const lead = buildSequence(state.text, state.scale, state.root);
  if (state.partnerText.trim()) {
    return { lead, partner: buildSequence(state.partnerText, state.scale, state.root) };
  }
  return { lead };
}

interface ResolvedCard {
  lead: Sequence;
  partner?: Sequence;
  display: string;
  gift?: CardGift;
  from?: string;
  appUrl: string;
  imgUrl: string;
}

/**
 * Resolve a request URL to a card. Supports the full base64 link (`?s=…`), the friendly plain-text
 * link (`?text=…`, optional `?duet=…`), and the no-param default (the demo hero card). The app/img
 * URLs are echoed back in the same param form so previews and clicks stay consistent.
 */
function resolveCard(rawUrl: string): ResolvedCard {
  const state = decodeShareHash(rawUrl);
  if (state) {
    const sParam = new URL(rawUrl, BASE_URL).searchParams.get('s') ?? '';
    const { lead, partner } = sequencesFor(state);
    const display = state.partnerText ? `${state.text} × ${state.partnerText}` : state.text;
    return {
      lead,
      ...(partner ? { partner } : {}),
      display,
      ...giftFor(state, display),
      ...(state.from ? { from: state.from } : {}),
      appUrl: `${BASE_URL}/?s=${sParam}`,
      imgUrl: `${BASE_URL}/og?s=${sParam}`,
    };
  }

  const tune = decodeTunePath(rawUrl);
  if (tune) {
    const { lead, partner } = sequencesFor(tune);
    const display = tune.partnerText ? `${tune.text} × ${tune.partnerText}` : tune.text;
    const path = encodeTunePath(tune); // /t/<text>[/<partner>][/~<deltas>]
    return {
      lead,
      ...(partner ? { partner } : {}),
      display,
      ...giftFor(tune, display),
      ...(tune.from ? { from: tune.from } : {}),
      appUrl: `${BASE_URL}${path}`,
      imgUrl: `${BASE_URL}/og${path}`,
    };
  }

  return {
    lead: DEFAULT_DEMO(),
    display: '',
    appUrl: `${BASE_URL}/`,
    imgUrl: `${BASE_URL}/og.png?v=2`,
  };
}

registerFonts();

const server = createServer((req, res) => {
  const rawUrl = req.url ?? '/';
  const url = new URL(rawUrl, BASE_URL);

  if (url.pathname === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok');
    return;
  }

  // Anonymous global counter (no cookies, no IPs, no per-user data — just two integers).
  const counterRequest = resolveCounterRequest(url.pathname, req.method);
  if (counterRequest) {
    if (!counterRequest.allowed) {
      res.writeHead(405, {
        Allow: counterRequest.allow,
        'Content-Type': 'text/plain',
        'Cache-Control': 'no-store',
      });
      res.end(counterRequest.sendBody ? 'method not allowed' : undefined);
      return;
    }

    const counts =
      counterRequest.action === 'visit'
        ? bump('visit')
        : counterRequest.action === 'play'
          ? bump('play')
          : getCounts();
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    });
    res.end(counterRequest.sendBody ? JSON.stringify(counts) : undefined);
    return;
  }

  const card = resolveCard(rawUrl);

  // Dynamic card image: /og (default), /og.png, or the text variant /og/t/<text>[/<partner>].
  if (url.pathname === '/og' || url.pathname === '/og.png' || url.pathname.startsWith('/og/')) {
    try {
      const png = renderCardPng(card.lead, card.partner, card.gift);
      res.writeHead(200, {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=86400',
        'Content-Length': png.length,
      });
      res.end(png);
    } catch (err) {
      console.error('[og] card render failed:', err);
      res.writeHead(500, { 'Content-Type': 'text/plain' }).end('render error');
    }
    return;
  }

  // Per-tune SEO + OG HTML for crawlers.
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'public, max-age=300',
  });
  res.end(
    metaHtml({
      display: card.display,
      gift: card.gift,
      from: card.from,
      appUrl: card.appUrl,
      imgUrl: card.imgUrl,
      baseUrl: BASE_URL,
    }),
  );
});

server.listen(PORT, () => {
  console.log(`[og] listening on :${PORT} — base=${BASE_URL}, fonts=${FONTS_DIR}`);
});

let shuttingDown = false;
function shutdown(signal: NodeJS.Signals): void {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[og] ${signal} received — draining requests`);

  server.close((err) => {
    stopCounterPersistence();
    if (err) {
      console.error('[og] graceful shutdown failed:', err);
      process.exitCode = 1;
    }
  });

  // Do not hang deployment forever on a stuck keep-alive connection.
  setTimeout(() => server.closeAllConnections(), 5000).unref();
}

process.once('SIGTERM', () => shutdown('SIGTERM'));
process.once('SIGINT', () => shutdown('SIGINT'));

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
  DEFAULT_SHARE,
  encodeTunePath,
  occasionTitle,
  type ShareState,
} from '@swara/core';
import { cardFor, displayName, renderCardPng } from './render.js';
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

/** The preview of the front page: the app's own sample, the flower for "Swara". */
const DEFAULT_CARD: ShareState = { ...DEFAULT_SHARE, text: 'Swara', partnerText: '' };

/** The words of a gift link, for the page a crawler reads. */
function giftFor(state: ShareState): Pick<ResolvedCard, 'gift'> {
  if (!state.occasion) return {};
  const title = occasionTitle(state.occasion, displayName(state));
  return { gift: { title, message: state.message } };
}

interface ResolvedCard {
  tune: ShareState;
  display: string;
  gift?: { title: string; message?: string | undefined };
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
    return {
      tune: state,
      display: displayName(state),
      ...giftFor(state),
      ...(state.from ? { from: state.from } : {}),
      appUrl: `${BASE_URL}/?s=${sParam}`,
      imgUrl: `${BASE_URL}/og?s=${sParam}`,
    };
  }

  const tune = decodeTunePath(rawUrl);
  if (tune) {
    const path = encodeTunePath(tune); // /t/<text>[/<partner>][/~<deltas>]
    return {
      tune,
      display: displayName(tune),
      ...giftFor(tune),
      ...(tune.from ? { from: tune.from } : {}),
      appUrl: `${BASE_URL}${path}`,
      imgUrl: `${BASE_URL}/og${path}`,
    };
  }

  return {
    tune: DEFAULT_CARD,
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
      const png = renderCardPng(cardFor(card.tune));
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

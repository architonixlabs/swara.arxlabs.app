/**
 * Open Graph card service for Swara share links. Renders a per-tune card image and serves
 * per-tune SEO/OG HTML to social crawlers, so Facebook/WhatsApp/etc. previews show the actual
 * melody instead of a generic image. Stateless, no telemetry. Runs behind nginx (which routes
 * only social-scraper requests + `/og` here; humans and JS-rendering bots get the static SPA).
 */

import { createServer } from 'node:http';
import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { GlobalFonts } from '@napi-rs/canvas';
import { decodeShareHash, buildSequence, type ShareState, type Sequence } from '@swara/core';
import { renderCardPng } from './render.js';
import { metaHtml } from './html.js';

const PORT = Number(process.env.PORT ?? 80);
const BASE_URL = (process.env.BASE_URL ?? 'https://swara.arxlabs.app').replace(/\/+$/, '');
const FONTS_DIR = process.env.FONTS_DIR ?? join(process.cwd(), 'fonts');

const FONT_FAMILY: Record<string, string> = {
  fredoka: 'Fredoka',
  nunito: 'Nunito',
  'jetbrains-mono': 'JetBrains Mono',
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

function sequencesFor(state: ShareState): { lead: Sequence; partner?: Sequence } {
  const lead = buildSequence(state.text, state.scale, state.root);
  if (state.partnerText.trim()) {
    return { lead, partner: buildSequence(state.partnerText, state.scale, state.root) };
  }
  return { lead };
}

registerFonts();

const server = createServer((req, res) => {
  const rawUrl = req.url ?? '/';
  const url = new URL(rawUrl, BASE_URL);

  if (url.pathname === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok');
    return;
  }

  const sParam = url.searchParams.get('s');
  const state = decodeShareHash(rawUrl);

  // Dynamic card image.
  if (url.pathname === '/og' || url.pathname === '/og.png') {
    const { lead, partner } = state ? sequencesFor(state) : { lead: DEFAULT_DEMO() };
    try {
      const png = renderCardPng(lead, partner);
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
  res.end(metaHtml({ state, sParam, baseUrl: BASE_URL }));
});

server.listen(PORT, () => {
  console.log(`[og] listening on :${PORT} — base=${BASE_URL}, fonts=${FONTS_DIR}`);
});

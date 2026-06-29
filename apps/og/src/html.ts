/**
 * Per-tune HTML for link crawlers (Facebook/WhatsApp/Twitter/etc.): SEO meta + Open Graph +
 * Twitter card + JSON-LD, all derived from the decoded tune. Points og:image at the dynamic
 * `/og?s=...` endpoint so previews show the actual melody. Humans get the SPA (nginx routes only
 * non-JS social scrapers here); this page still links to the app and sets a canonical.
 */

import type { ShareState } from '@swara/core';

/** Escape for an HTML attribute / text context. */
function esc(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
}

// Characters that could break out of a <script> block: < > & and the JS line separators
// U+2028/U+2029. Built from char codes so the source stays free of literal separators and
// fragile escape sequences.
const BACKSLASH = String.fromCharCode(92);
const SCRIPT_UNSAFE = new RegExp('[' + String.fromCharCode(60, 62, 38, 8232, 8233) + ']', 'g');

/**
 * Escape a JSON string for safe embedding in a `<script>` element. `display` is
 * attacker-controllable (via ?s=), so this neutralises `</script>` and U+2028/U+2029 while
 * keeping the JSON valid (each replaced char becomes a unicode escape).
 */
function escScriptJson(json: string): string {
  return json.replace(
    SCRIPT_UNSAFE,
    (c) => BACKSLASH + 'u' + c.charCodeAt(0).toString(16).padStart(4, '0'),
  );
}

export interface MetaInput {
  state: ShareState | null;
  /** Raw base64url value from `?s=...` (URL-safe; reused verbatim in the image URL). */
  sParam: string | null;
  /** Absolute site origin, e.g. https://swara.arxlabs.app */
  baseUrl: string;
}

export function metaHtml({ state, sParam, baseUrl }: MetaInput): string {
  const display = state ? (state.partnerText ? `${state.text} × ${state.partnerText}` : state.text) : '';
  const title = display ? `${display} — as music on Swara` : 'Swara — hear your name as music';
  const desc = display
    ? `Hear “${display}” turned into a melody on Swara. Type any name or sentence and play it as music — free, offline, no sign-up.`
    : 'Type any name or sentence and hear it become music. Free, offline, installable, no sign-up. By Architonix Labs LLP.';
  const appUrl = sParam ? `${baseUrl}/?s=${sParam}` : `${baseUrl}/`;
  // `?v=` busts Facebook's per-URL image cache when the default card changes (the per-tune /og
  // URL is already unique, so it never goes stale).
  const imgUrl = sParam ? `${baseUrl}/og?s=${sParam}` : `${baseUrl}/og.png?v=2`;

  const T = esc(title);
  const D = esc(desc);
  const U = esc(appUrl);
  const I = esc(imgUrl);
  const N = esc(display || 'Swara');

  const jsonld = escScriptJson(
    JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'MusicComposition',
      name: display || 'Swara',
      url: appUrl,
      image: imgUrl,
      creator: { '@type': 'Organization', name: 'Architonix Labs LLP', url: baseUrl },
      isAccessibleForFree: true,
    }),
  );

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${T}</title>
<meta name="description" content="${D}">
<link rel="canonical" href="${U}">
<meta name="robots" content="index,follow">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Swara">
<meta property="og:title" content="${T}">
<meta property="og:description" content="${D}">
<meta property="og:url" content="${U}">
<meta property="og:image" content="${I}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${N} drawn as a melody on Swara">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${T}">
<meta name="twitter:description" content="${D}">
<meta name="twitter:image" content="${I}">
<script type="application/ld+json">${jsonld}</script>
</head>
<body style="background:#0b0f1a;color:#f4f7fb;font-family:system-ui,sans-serif;text-align:center;padding:3rem 1rem">
<h1 style="font-size:2rem;margin:0 0 .5rem">${N}</h1>
<p style="color:#aebed2;max-width:40rem;margin:0 auto 1.5rem">${D}</p>
<p><a href="${U}" style="color:#25d6b0;font-weight:700;text-decoration:none">▶ Play it on Swara</a></p>
</body>
</html>`;
}

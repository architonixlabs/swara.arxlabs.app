/**
 * Per-tune HTML for link crawlers (Facebook/WhatsApp/Twitter/etc.): SEO meta + Open Graph +
 * Twitter card + JSON-LD, all derived from the decoded tune. Points og:image at the dynamic
 * `/og?s=...` endpoint so previews show the actual melody. Humans get the SPA (nginx routes only
 * non-JS social scrapers here); this page still links to the app and sets a canonical.
 */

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
  /** Display name of the tune ('' for the generic/default card). */
  display: string;
  /** Absolute canonical app URL for this tune (already param-encoded). */
  appUrl: string;
  /** Absolute card image URL for this tune (already param-encoded). */
  imgUrl: string;
  /** Absolute site origin, e.g. https://swara.arxlabs.app */
  baseUrl: string;
  /** Gift title ("A birthday song for Priya") and optional dedication. */
  gift?: { title: string; message?: string | undefined } | undefined;
  /** The sender's name, when the link carries one. */
  from?: string | undefined;
}

export function metaHtml({ display, appUrl, imgUrl, baseUrl, gift, from }: MetaInput): string {
  const sender = from ? `From ${from}: ` : '';
  const title =
    sender +
    (gift
      ? `${gift.title} on Swara`
      : display
        ? `${display} as music on Swara`
        : 'Swara: hear your name as music');
  const desc = gift
    ? `${gift.message ? `“${gift.message}” ` : ''}Tap to hear “${display}” turned into a melody on Swara.`
    : display
      ? `Hear “${display}” turned into a melody on Swara. Type any name or sentence and play it as music. Free, offline, no sign-up.`
      : 'Type any name or sentence and hear it become music. Free, offline, installable, no sign-up. By Architonix Labs LLP.';

  const T = esc(title);
  const D = esc(desc);
  const U = esc(appUrl);
  const I = esc(imgUrl);
  const N = esc(display || 'Swara');
  const A = esc(
    `${gift?.message ? `“${gift.message}” ` : ''}The flower grown from ${display || 'Swara'}${from ? `, from ${from}` : ''}.`,
  );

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
<meta property="og:image:alt" content="${A}">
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

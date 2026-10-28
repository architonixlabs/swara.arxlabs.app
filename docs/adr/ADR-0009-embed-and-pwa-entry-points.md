# ADR-0009 — Embeddable player and PWA entry points

- **Status:** Accepted
- **Date:** 2026-10-29
- **Context LOOP:** 22

## Context

People want a tune on a wedding site or blog, and Android users share text _into_ apps. The site
sent `frame-ancestors 'none'` + `X-Frame-Options: DENY` everywhere, and the PWA manifest had no
share target or shortcuts.

## Decision

1. **`/embed/t/…`** renders a compact player (title/gift, ribbon, circuit, Play/Stop, "Make your
   own on Swara ↗" opening the full app in a new tab). It hydrates from its own path and never
   rewrites the URL. No share-sync, no visit beacon; a play counts like any play.
2. **Framing is allowed for `/embed/` only.** nginx `map`s on `$request_uri` set
   `frame-ancestors *` and omit `X-Frame-Options` for that prefix; every other path keeps
   `'none'`/`DENY`. Headers stay at server scope (no location-level `add_header`, so nothing is
   lost to nginx's inheritance rule). `$request_uri` is used because `try_files /index.html`
   rewrites `$uri`. The embed page itself has no forms and no credentials, so being framed by any
   origin carries no clickjacking risk beyond starting a sound the user chose.
3. **"Copy embed code"** in the share bar produces an `<iframe>` snippet with an escaped title.
4. **Web Share Target** (`GET /share?title&text&url`): shared text (or title) becomes the tune,
   with URLs stripped and whitespace collapsed, capped at 120 characters.
5. **App shortcuts:** Surprise me (`/?surprise=1`), Birthday song (`/?gift=birthday`), My tunes
   (`/#my-tunes`).
6. Analytics route classes gain `/embed` and `/share` (still path-free and anonymous).

## Consequences

- The service worker must not serve `/embed/` from the cached app shell (its headers forbid
  framing): `navigateFallbackDenylist: [/^\/embed\//]`. `vite preview` mirrors the framing
  headers so e2e exercises this; the suite waits for an active worker before framing.

- The nginx change could not be validated locally (no Docker/nginx on the dev host): run
  `nginx -t` and check `curl -I /embed/t/x` (no `X-Frame-Options`, `frame-ancestors *`) and
  `curl -I /` (unchanged) on the next deploy.
- E2E covers the player, a real cross-document iframe, the snippet, the share target, shortcuts
  and an axe AA scan of the embed page.

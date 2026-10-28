# LOOP 22 — Embed player, share target & shortcuts

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** Let a tune live on other sites, let other apps share text into Swara, and give the
installed app quick shortcuts.

**Acceptance.** `/embed/t/…` plays inside a third-party iframe and links out; an embed snippet is
one tap away; the share target and shortcuts work; framing stays denied everywhere else; gate +
e2e + axe green.

## Outline

A separate `Embed` root chosen in `main.tsx`; framing relaxed per-path with nginx maps; manifest
`share_target` + `shortcuts` handled in the existing URL-hydration hook (ADR-0009).

## Operate

- `components/Embed.tsx`, `main.tsx` routing, "Copy embed code" in `ShareBar`.
- `vite.config.ts` manifest: `share_target`, three `shortcuts`; `useShareSync` handles `/share`,
  `?surprise=1`, `?gift=<occasion>`, and keeps `#my-tunes`; `MyTunes` scrolls itself into view.
- `deploy/nginx.conf`: `$request_uri` maps for `frame-ancestors`/`X-Frame-Options`, `/embed/`
  location, analytics + cache classes for `/embed` and `/share`.

## Prove

- **E2E** `embed.spec` (6): embed renders gift title + message without the composer and keeps its
  URL; Play/Stop; outbound link; **plays inside a real iframe**; axe AA clean; snippet copied with
  escaped `<`/`>` in the title; `/share` text → tune with the URL stripped; manifest fields;
  `?gift=birthday` and `?surprise=1`. Suite 42 green.
- **Not verified locally:** nginx (`nginx -t` + header checks listed in ADR-0009) — no Docker here.

## Seal

- **Shipped:** embeddable tunes and PWA entry points. Tagged `loop-22-done`. Decision: ADR-0009.

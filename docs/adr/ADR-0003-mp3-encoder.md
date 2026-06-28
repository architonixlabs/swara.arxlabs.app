# ADR-0003 — MP3 encoder: vendored `@breezystack/lamejs`

- **Status:** Accepted
- **Date:** 2026-06-28
- **Context LOOP:** 4

## Context

§2 / §9 require MP3 export bundled **locally** (vendored, MIT/LGPL) with **no CDN at runtime**,
working fully offline. The canonical `lamejs@1.2.1` (LGPL-3.0) is unmaintained, ships no types,
and has known ESM/bundler friction (global `MPEGMode` etc.).

## Decision

Use **`@breezystack/lamejs@1.2.7`** — a maintained, actively-published fork of lamejs:

- Same `Mp3Encoder` API and algorithm; **LGPL-3.0** (compatible with the §2 requirement).
- Ships an **ESM module** and **TypeScript types** (`type.d.ts`) — clean import, no ambient `.d.ts`.
- Installed as a dependency of `@swara/core` and **bundled by Vite** into the app. "Bundled
  locally" satisfies "vendored / no CDN at runtime / works offline": the bytes ship inside
  `dist/`, nothing is fetched at runtime.

`encode-mp3.ts` lives in `packages/core` (pure: Float32 → Int16 → MP3 bytes, 128 kbps,
1152-sample blocks) so it is Node-testable and shared by every shell.

## Consequences

- LGPL-3.0 obligations apply to the bundled encoder; recorded for the LOOP 9 licensing/NOTICE pass.
- If a fully self-hosted copy is ever required (e.g. to drop the npm dependency entirely), the
  fork's source can be copied under `packages/core/vendor/` without API changes.
- The encoder is deterministic; combined with the seeded synth noise (LOOP 3 fix), offline
  renders are byte-reproducible, satisfying §0 determinism and the golden-render-hash acceptance.

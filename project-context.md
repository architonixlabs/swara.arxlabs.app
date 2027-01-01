---
project_name: 'Swara'
user_name: 'Ram'
date: '2026-06-28'
sections_completed:
  [
    'technology_stack',
    'language_rules',
    'framework_rules',
    'audio_determinism',
    'testing_rules',
    'code_quality',
    'native_shells',
    'workflow_rules',
    'dont_miss',
  ]
existing_patterns_found: 14
status: 'complete'
rule_count: 56
optimized_for_llm: true
---

# Project Context for AI Agents

_Critical, unobvious rules for implementing code in Swara — a text→music app shipping one codebase to Web (PWA), Android, iOS, and Windows. Read before editing. Authority order: this file → CLAUDE.md (§4 algorithm is the behavioural source of truth) → ADRs in `docs/adr/`._

---

## Technology Stack & Versions

- **Monorepo:** pnpm 10.20 workspaces — `packages/core` (pure TS lib) + `apps/web` (UI) + `native/{capacitor,tauri}`. Node ≥ 24.
- **Core:** TypeScript ^6.0 strict, built with `tsc` → `packages/core/dist` (emits `.d.ts`). Vitest ^4.1.
- **Web:** Vite ^8.1, React ^19.2, Zustand ^5.0, vite-plugin-pwa ^1.3. Playwright ^1.61 (+ `@axe-core/playwright`).
- **Audio:** Web Audio API; MP3 via **vendored** `@breezystack/lamejs` (bundled, no CDN).
- **Native:** Capacitor 8 (Android/iOS) + Tauri 2 wrap `apps/web/dist`. (Rust / Android SDK / macOS toolchains are not on the dev host — see `BLOCKERS.md`.)
- **Quality:** ESLint ^10 flat config, Prettier ^3.9, Husky pre-commit. Fonts self-hosted via `@fontsource/*`.

## Critical Implementation Rules

### Determinism (the #1 rule — guarded by golden tests)

- **`packages/core` must be 100% deterministic.** NEVER use `Math.random()`, `Date.now()`, `new Date()`, or any ambient/IO state in `core`. Identical input + settings MUST produce identical output bytes (§0).
- Any "random" audio texture (reverb impulse, drum noise) uses a **seeded `mulberry32`** PRNG with fixed seeds (`apps/web/src/audio/synth.ts`: `IMPULSE_SEED`, `NOISE_SEED`). Do not reintroduce `Math.random` there.
- The master chain uses a **WaveShaper soft-limiter, not `DynamicsCompressorNode`** — Chrome's compressor/FFT are not bit-exact across renders (ADR-0003). Don't swap it back.
- Don't change scale tables, the letter→note mapping, harmony, rhythm units, chord sets, or drum patterns without updating the **golden tests** and writing an ADR. Golden expected values are **hand-derived from §4**, never echoed from the implementation.

### `packages/core` purity boundary (ADR-0002)

- `core` is **DOM-free, React-free, Web-Audio-free, Node-API-free.** tsconfig sets `lib: ["ES2023"]`, `types: []` — so `TextEncoder`/`TextDecoder`/`Buffer`/`btoa`/`window` are NOT available. Implement primitives by hand (see `share.ts`: manual UTF-8 + base64url).
- Web-Audio synthesis lives in `apps/web/src/audio/` (`synth.ts` works against any `BaseAudioContext`, shared by the live engine and the offline renderer). The `Score` object (pure, in `core/arrangement.ts`) is the contract between them.

### Language-specific (TypeScript 6 strict)

- **ESM import specifiers use the `.js` extension** for relative imports (`verbatimModuleSyntax` + bundler resolution): `import { x } from './theory.js'`. Use `import type { … }` for type-only imports.
- `noUncheckedIndexedAccess` is on: `arr[i]` is `T | undefined`. Use `!` only when provably in range (e.g. a validated scale-degree index); otherwise narrow.
- `exactOptionalPropertyTypes` is on — don't pass `undefined` where a key is optional-but-not-`| undefined`.
- TS6 typed-array generics: `WaveShaperNode.curve` needs `Float32Array<ArrayBuffer>`. Construct via `new Float32Array(new ArrayBuffer(n * 4))` AND annotate the return type `: Float32Array<ArrayBuffer>` (a bare `: Float32Array` widens back to `ArrayBufferLike`).

### Framework-specific (React 19 + Vite + Zustand)

- **Stable singletons (e.g. the audio `LiveEngine`) via `const [x] = useState(() => new X())`** — NEVER `useRef` written/read during render (the `react-hooks/refs` rule errors on accessing `.current` during render).
- Don't access a ref's `.current` during render; only in effects/handlers. Canvas/raf state lives in refs read inside the effect/loop, updated in effects.
- Zustand: actions live in the store; derive the `Sequence`/`Score` via `selectSequence`/`selectScore` (pure `@swara/core` calls). Read fresh state in async paths with `useStore.getState()` to avoid stale closures.
- **Fonts: import `@fontsource/*` CSS through the JS module graph** (`apps/web/src/styles/fonts.ts`, imported from `main.tsx`) — NOT CSS `@import`, which `postcss-import` mis-resolves under pnpm (ENOENT on `apps/web/@fontsource/...`).
- Audio must unlock on the **first user gesture** (`LiveEngine.unlock()` resumes the `AudioContext`) — mobile Safari/Chrome require it.
- Brand (ADR-0004 palette and type, ADR-0013 look): every colour/font comes from CSS custom properties in `styles/tokens.css`. **Fredoka** display + **Nunito** body + **JetBrains Mono** data. Flat cards on a dark page; teal for actions, **coral** only for the note sounding now and errors. The gradient is only on Play, the wordmark and the note line; glow only on Play. One disclosure (`Disclosure.tsx`), one icon set (`Icon.tsx`), no emoji on buttons, text ≥14px, targets ≥44px. Keep AA + reduced-motion. Don't revert to the old premium Montserrat/Inter brand.

### Build order (easy to miss)

- `apps/web` consumes `@swara/core` from its **built `dist/`** (package `exports` → `./dist`). After editing `packages/core`, run **`pnpm build:core`** or web typecheck/build/dev fails on stale or missing exports. The Vite dev server does NOT rebuild core.
- Canonical local green gate: `pnpm i && pnpm audit:prod && pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build && pnpm test:e2e`. Husky runs format + lint + typecheck + unit/service tests; CI also compiles generated Android and checks Tauri/Rust.

### Testing

- **Unit/golden:** Vitest in `packages/core/test/*.test.ts` (node env, no globals). Cover all `core` logic; assert exact MIDI/duration/byte arrays for golden cases (fixture: `"Ram Chandra Samal" @ D / pentatonic-major`). Never weaken a golden assertion to make it pass — fix the code.
- **E2E:** Playwright in `apps/web/e2e/*.spec.ts`. The `webServer` runs `pnpm build && pnpm preview` (always tests current source); run `pnpm --filter @swara/web exec playwright install chromium` once. Browser-only checks (OfflineAudioContext render, axe a11y) live here, exposed via `window.__swara` (`src/testApi.ts`).
- **Preserve accessible names** — e2e + axe assert them: heading "Swara", label "Name or sentence", buttons (Play/Stop, Surprise me, Random name, Copy link, How to set it, Save WAV/MP3, Save ringtone), "Mood"/"Key"/"Instrument" labels, voice checkboxes, the note line's group label "Note line for …" and the flower's `role="img"` label. The tagged WCAG 2.1 A/AA axe scan must stay at **zero violations at every impact level**. Respect `prefers-reduced-motion`.

### Code quality & style

- ESLint flat config (`eslint.config.js`) + Prettier (single quotes, semicolons, `trailingComma: all`, `printWidth: 100`, LF). Run `pnpm format` before committing.
- Generated native platform trees remain excluded from ESLint/Prettier. Committed Capacitor config
  and the ringtone plugin are pnpm workspace packages and participate in TypeScript/CI checks;
  Android Gradle and Tauri/Rust compile in dedicated CI jobs. `reference/**`, `.remember/**`, and
  build output stay excluded.
- Layout: `core/src/<domain>.ts` (pure modules, re-exported from `index.ts`); `web/src/{audio,components,viz,state,hooks,io,platform,styles}`. PascalCase components; tests `test/<name>.test.ts`.
- Match surrounding comment density/idiom. SonarQube/markdownlint IDE warnings are informational — only ESLint/Prettier/tsc are gating.

### Native shells

- The web app stays **dependency-free of native packages**: the platform layer (`apps/web/src/platform/index.ts`) **feature-detects runtime global bridges** (`window.Capacitor`, `window.__TAURI__`) — never `import '@capacitor/...'` or `'@tauri-apps/...'` into the web build.
- iOS has **no programmatic ringtone** (Apple forbids it) — ship the GarageBand guide (`RingtoneGuide`), never fake it. Android uses the custom Ringtone Capacitor plugin; Tauri uses the Rust `swara_save_audio` command.

### Development workflow

- Work on `loop/<n>-<slug>` (or `fix/…`, `feat/…`) branches; `main` is always releasable + green. Squash/merge `--no-ff`.
- **Conventional commits**, and every commit message ends with the trailer: `Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>`.
- Per LOOP: update `CHANGELOG.md` under `## [Unreleased]`, write a `loops/LOOP-<n>.md` journal, add a `docs/adr/ADR-####` for any real decision, and tag `loop-<n>-done`.
- Versioning: `pnpm version:set X.Y.Z` bumps all packages, runtime/Sonar metadata, native configs,
  and `Cargo.toml` in lockstep. Tagging `vX.Y.Z` publishes web/native artifacts; the live web site
  remains the separately deployed Docker stack behind a Cloudflare Tunnel.
- Don't pin invented versions — verify against the npm registry before adding a dependency.

### Features added since v1.1 (LOOPs 17–25)

- **Indic text** is romanized in `core/indic.ts` at the code-point level, never via
  `Intl.Segmenter` (its conjunct rules vary by engine). Latin steps carry no `source`/`cluster`;
  keep it that way so golden shapes stay stable (ADR-0005).
- **Ragas** live in `SCALES` with `raga.drone`; in a raga the Chords/Drums toggles mean tanpura and
  tabla. Never change a §4 scale/chord/drum constant to suit a raga (ADR-0006). New synth voices
  need headroom: the raga e2e asserts **zero samples ≥ 0.99 full scale**.
- **UI copy goes through `i18n/`** (`useT`). English values in `en.ts` are the exact accessible
  names the e2e/axe suites assert; `hi.ts` and `or.ts` must cover every key (the type enforces it). Don't put
  letter-spacing on text that may be Devanagari or Odia.
- **Device-local storage** (`swara.library.v1`, `swara.lang`, `swara.from`, `swara.people.v1`, `swara.depth`) is always wrapped in try/catch and
  re-validated on read; nothing else is persisted. Gift data lives only in share links.
- **Sound portrait** geometry (`core/portrait.ts`) is golden, like the tune: changing it changes
  everyone's flower. Paint it only through `viz/portrait.ts` so screen, PNG, GIF and video match (ADR-0012).
- **Framing** is allowed only for `/embed/` via nginx `$request_uri` maps — never add a
  location-level `add_header` (inheritance drops the security headers).

### Readings and replies (LOOP 27, ADR-0014)

- **Tune shape and duet fit are golden** (`core/shape.ts`, `core/fit.ts`), like the tune: a changed
  threshold changes what people were told about their names. Fit is a **count**, never a score or a
  percentage, and its words describe the two tunes, never the two people. No unkind word.
- **`from` is who sent a link.** In the store, `from` is the name the next link will carry and `sentBy` is who
  sent the link this visit opened. My tunes and the keepsake use `selectTunePath` (no sender).
- **Occasions with moving dates are never date-guessed.** `occasionsFor(month, day)` takes the date from the
  caller; `core` never reads the clock.
- Every occasion needs `occasion.*`, `occasionTitle.*` and `wish.*` in all three languages, a scene and a melody, and a `vibe` that is
  a preset name.

### Wishes, scenes and friends (LOOP 28, ADR-0015)

- **A link without `arr=1` must keep its plain tune.** Only `buildGreeting` makes greetings; the name's notes
  inside one never change.
- **Everything that adds sound to a greeting needs headroom.** Set `LEVEL` in `core/greeting.ts` from a
  measurement; the e2e asserts that no greeting reaches full scale. Never change the level of plain tunes.
- **Draw through `Painter`** (`core/scene.ts`, `friends.ts`, `card.ts`), never the DOM canvas type, so the page,
  the video, the picture and the link preview stay the same. No image files.
- **Friends are animals**, never people or deities. They move only when `beat` is given.
- **Nothing moves for ever:** one entrance, then only while the tune plays, and never with reduced motion.
- **A recorded voice** lives in memory and in the video only: never in storage, a link or a request.

### The flower in depth (LOOP 29, ADR-0016)

- **Two painters, one flower.** `core/paint.ts` is the reference; `web/src/viz/depth/` draws the same rings in
  WebGL 2. Both take their pose from `flowerMoment`. Change a petal outline in both, or they drift apart.
- **WebGL is never required.** `DepthStage.paint` returns false when it cannot draw, and the caller paints flat. It
  draws onto the stage's own 2D canvas, so there is still one canvas, one label and one picture to test.
- **No clock and no random number in the renderer:** the same frame gives the same picture on one device.
- **No image files and no 3D library.** The sky panorama and the petal maps are computed.
- Test browsers have no graphics chip, so the suite sees the flat flower unless a test sets `swara.depth` to `on`.

### Critical don't-miss rules

- ❌ Don't add a **runtime CDN dependency** for core function — vendor it (lamejs is bundled; PWA precaches the engine).
- ❌ Don't break determinism or a sealed LOOP. ❌ Don't leak DOM/Web-Audio into `core`. ❌ Don't import native packages into the web build.
- ❌ Don't forget `pnpm build:core` after editing `core`. ❌ Don't rename accessible labels without updating e2e. ❌ Don't reintroduce `Math.random`/`Date.now` anywhere determinism matters.
- ✅ When unsure, write an ADR and proceed; keep the gate green.

---

## Usage Guidelines

**For AI agents**

- Read this file before implementing any code in Swara; follow every rule exactly.
- When in doubt, choose the more restrictive option (determinism and the `core` purity boundary win).
- If a new durable pattern emerges, add it here in the same lean style and note it in the relevant ADR.

**For humans**

- Keep this lean and agent-focused; update it when the stack or a convention changes.
- Review periodically and delete rules that have become obvious or obsolete.

_Last updated: 2027-01-01 (LOOP 29)._

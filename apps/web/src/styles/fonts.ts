/**
 * Self-hosted brand fonts. Imported through the JS module graph (not CSS `@import`) so Vite's
 * resolver finds them in node_modules under pnpm's layout. Bundled — no CDN, works fully offline.
 */

// Montserrat — display / wordmark (used with restraint, heavy + wide).
import '@fontsource/montserrat/600.css';
import '@fontsource/montserrat/700.css';
import '@fontsource/montserrat/800.css';

// Inter — body.
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';

// JetBrains Mono — data / note labels / the "instrument" voice.
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';

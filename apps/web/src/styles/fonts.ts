/**
 * Self-hosted fonts. Imported through the JS module graph (not CSS `@import`) so Vite's resolver
 * finds them in node_modules under pnpm's layout. Bundled — no CDN, works fully offline.
 *
 * Fredoka = rounded, friendly display (the playful wordmark + headings); Nunito = warm, readable
 * body; JetBrains Mono = data/note labels.
 */

// Fredoka — display / wordmark (rounded, chunky, fun).
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';

// Nunito — body (warm, friendly, rounded).
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';

// JetBrains Mono — data / note labels.
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';

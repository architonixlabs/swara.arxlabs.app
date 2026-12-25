/**
 * Copies apps/web/dist to www/, the bundle packed into the Android and iOS apps, without the
 * website-only parts. The service worker matters most: inside an app it would keep serving the
 * previous version's files after a store update.
 */
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, '..', '..', 'apps', 'web', 'dist');
const www = join(root, 'www');

if (!existsSync(join(dist, 'index.html'))) {
  throw new Error('Web build missing; run `pnpm build` first.');
}

const WEBSITE_ONLY =
  /^(?:sw\.js|registerSW\.js|workbox-.*\.js|manifest\.webmanifest|CNAME|robots\.txt|sitemap\.xml|browserconfig\.xml|og\.png|\.well-known)$/;

rmSync(www, { recursive: true, force: true });
cpSync(dist, www, { recursive: true, filter: (source) => !source.endsWith('.map') });
for (const name of readdirSync(www)) {
  if (WEBSITE_ONLY.test(name)) rmSync(join(www, name), { recursive: true });
}

const indexPath = join(www, 'index.html');
const html = readFileSync(indexPath, 'utf8')
  .replace(/<script[^>]*registerSW\.js[^>]*><\/script>/, '')
  .replace(/<link rel="manifest"[^>]*>/, '');
if (/registerSW|rel="manifest"/.test(html)) {
  throw new Error('Could not remove the PWA tags from index.html.');
}
writeFileSync(indexPath, html);
console.log('Prepared www/ for the native apps.');

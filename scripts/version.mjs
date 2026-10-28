/**
 * Bump the Swara version across every target in one shot:
 *   node scripts/version.mjs 1.2.3
 * Updates root + workspace package.json, native shells, tauri.conf.json, and Cargo.toml.
 * Validates semver; does not touch git (commit/tag yourself, per RELEASING.md).
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const version = process.argv[2];

if (!version || !/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) {
  console.error('Usage: node scripts/version.mjs <semver>  (e.g. 1.2.3)');
  process.exit(1);
}

function bumpJson(rel, key = 'version') {
  const p = join(root, rel);
  if (!existsSync(p)) return false;
  const json = JSON.parse(readFileSync(p, 'utf8'));
  json[key] = version;
  writeFileSync(p, JSON.stringify(json, null, 2) + '\n');
  console.log('updated', rel);
  return true;
}

function bumpRegex(rel, regex, replacement) {
  const p = join(root, rel);
  if (!existsSync(p)) return false;
  const text = readFileSync(p, 'utf8');
  const next = text.replace(regex, replacement);
  if (next !== text) {
    writeFileSync(p, next);
    console.log('updated', rel);
  }
  return true;
}

bumpJson('package.json');
bumpJson('packages/core/package.json');
bumpJson('apps/web/package.json');
bumpJson('apps/og/package.json');
bumpJson('native/capacitor/package.json');
bumpJson('native/capacitor/plugins/ringtone/package.json');
bumpJson('native/tauri/package.json');
bumpJson('native/tauri/src-tauri/tauri.conf.json');
// Keep the pure core's runtime identity and Sonar metadata aligned with package releases.
bumpRegex(
  'packages/core/src/index.ts',
  /export const CORE_VERSION = '[^']*' as const;/,
  `export const CORE_VERSION = '${version}' as const;`,
);
bumpRegex(
  'sonar-project.properties',
  /^sonar\.projectVersion=.*$/m,
  `sonar.projectVersion=${version}`,
);
// Cargo.toml: only the [package] version line.
bumpRegex(
  'native/tauri/src-tauri/Cargo.toml',
  /(^\[package\][\s\S]*?\nversion\s*=\s*")[^"]*(")/m,
  `$1${version}$2`,
);

console.log(`\nAll targets set to ${version}. Now: update CHANGELOG, commit, and tag v${version}.`);

/** Applies Swara's icon, splash and manifest to the generated Android project. Safe to run again. */
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const main = join(root, 'android', 'app', 'src', 'main');
const res = join(main, 'res');

if (!existsSync(res)) {
  throw new Error('Android project missing; run `cap add android` first.');
}

// Capacitor's placeholder artwork. The replacements are vectors, which need Android 8 (API 26).
for (const directory of readdirSync(res)) {
  if (/^mipmap-(?:m|h|x+)dpi$/.test(directory) || /^drawable-(?:land|port)-/.test(directory)) {
    rmSync(join(res, directory), { recursive: true });
  }
}
rmSync(join(res, 'drawable', 'splash.png'), { force: true });
rmSync(join(res, 'drawable', 'ic_launcher_background.xml'), { force: true });
rmSync(join(res, 'drawable-v24'), { recursive: true, force: true });
rmSync(join(res, 'values', 'ic_launcher_background.xml'), { force: true });
cpSync(join(root, 'resources', 'android', 'res'), res, { recursive: true });

function edit(path, replacements) {
  let text = readFileSync(path, 'utf8');
  for (const [pattern, value, done] of replacements) {
    if (done.test(text)) continue;
    if (!pattern.test(text)) throw new Error(`${path}: ${pattern} not found.`);
    text = text.replace(pattern, value);
  }
  writeFileSync(path, text);
}

// Everything runs on the device: without INTERNET the app cannot send data anywhere. Saved tunes
// stay on the phone too, so they are kept out of Google's cloud backup.
edit(join(main, 'AndroidManifest.xml'), [
  [
    /[ \t]*<uses-permission android:name="android\.permission\.INTERNET"\s*\/>/,
    '    <uses-permission android:name="android.permission.INTERNET" tools:node="remove" />',
    /tools:node="remove"/,
  ],
  [
    /xmlns:android="http:\/\/schemas\.android\.com\/apk\/res\/android"/,
    '$&\n    xmlns:tools="http://schemas.android.com/tools"',
    /xmlns:tools/,
  ],
  [/android:allowBackup="true"/, 'android:allowBackup="false"', /android:allowBackup="false"/],
]);
edit(join(root, 'android', 'variables.gradle'), [
  [/minSdkVersion = \d+/, 'minSdkVersion = 26', /minSdkVersion = 26/],
]);
console.log('Configured the Android project.');

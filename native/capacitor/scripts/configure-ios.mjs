/** Applies Swara's icon, splash, audio session and Info.plist to the generated iOS project. */
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const app = join(root, 'ios', 'App', 'App');
const appDelegatePath = join(app, 'AppDelegate.swift');
const marker = '// Swara: explicit playback should work with the mute switch enabled.';

if (!existsSync(appDelegatePath)) {
  throw new Error('iOS project missing; run `cap add ios` first.');
}

let source = readFileSync(appDelegatePath, 'utf8');
if (!source.includes('import AVFoundation')) {
  source = source.replace('import Capacitor', 'import Capacitor\nimport AVFoundation');
}
if (!source.includes(marker)) {
  source = source.replace(
    /([ \t]*)return true/,
    `$1${marker}
$1try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [.mixWithOthers])
$1try? AVAudioSession.sharedInstance().setActive(true)
$1return true`,
  );
}

writeFileSync(appDelegatePath, source);

const artwork = join(root, 'resources', 'ios');
const assets = join(app, 'Assets.xcassets');
copyFileSync(
  join(artwork, 'icon-1024.png'),
  join(assets, 'AppIcon.appiconset', 'AppIcon-512@2x.png'),
);
for (const name of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) {
  copyFileSync(join(artwork, 'splash-2732.png'), join(assets, 'Splash.imageset', name));
}

// Swara contains no encryption, so App Store Connect need not ask at every upload.
const plistPath = join(app, 'Info.plist');
let plist = readFileSync(plistPath, 'utf8');
if (!plist.includes('ITSAppUsesNonExemptEncryption')) {
  plist = plist.replace(
    /<\/dict>\s*<\/plist>/,
    '\t<key>ITSAppUsesNonExemptEncryption</key>\n\t<false/>\n</dict>\n</plist>',
  );
}
writeFileSync(plistPath, plist);
console.log('Configured the iOS project.');

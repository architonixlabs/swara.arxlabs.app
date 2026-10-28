import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const appDelegatePath = join(root, 'ios', 'App', 'App', 'AppDelegate.swift');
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
console.log('Configured the iOS playback audio session.');

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const gradlePath = join(root, 'android', 'app', 'build.gradle');
const versionName = process.env.SWARA_VERSION;
const versionCode = Number.parseInt(process.env.SWARA_VERSION_CODE ?? '', 10);

if (!existsSync(gradlePath)) {
  throw new Error('Android project missing; run `cap add android` first.');
}
if (!versionName || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(versionName)) {
  throw new Error('SWARA_VERSION must be a SemVer value without a leading v.');
}
if (!Number.isSafeInteger(versionCode) || versionCode < 1) {
  throw new Error('SWARA_VERSION_CODE must be a positive integer.');
}

let gradle = readFileSync(gradlePath, 'utf8');
if (!/buildTypes\s*\{[\s\S]*?release\s*\{/.test(gradle)) {
  throw new Error('Could not find the generated Android release build type.');
}

if (gradle.includes('SWARA_KEYSTORE_PATH')) {
  throw new Error('Already configured; regenerate the Android project first.');
}

gradle = gradle
  .replace(/versionCode\s+\d+/, `versionCode ${versionCode}`)
  .replace(/versionName\s+["'][^"']+["']/, `versionName "${versionName}"`)
  .replace(
    /(buildTypes\s*\{[\s\S]*?release\s*\{)/,
    '$1\n            signingConfig signingConfigs.release',
  )
  .replace(
    /android\s*\{/,
    `android {
    signingConfigs {
        release {
            storeFile file(System.getenv("SWARA_KEYSTORE_PATH"))
            storePassword System.getenv("SWARA_KEYSTORE_PASSWORD")
            keyAlias System.getenv("SWARA_KEY_ALIAS")
            keyPassword System.getenv("SWARA_KEY_PASSWORD")
        }
    }`,
  );

writeFileSync(gradlePath, gradle);
console.log(`Configured Android release ${versionName} (${versionCode}) with environment signing.`);

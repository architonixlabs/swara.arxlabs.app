/**
 * Puts a caption above each app picture and draws the Google Play banner:
 * `node store/frame.mjs <folder with name.png, circuit.png, raga.png, export.png>` writes to store/android/.
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const store = dirname(fileURLToPath(import.meta.url));
const web = resolve(store, '../../../apps/web');
const require = createRequire(join(web, 'package.json'));
const { chromium } = require('@playwright/test');
const from = process.argv[2];
if (!from) throw new Error('Usage: node store/frame.mjs <folder with raw pictures>');

const CAPTIONS = [
  ['name', 'Hear your name as music', 'And watch it bloom as a flower.'],
  ['circuit', 'Play it yourself', 'Tap a letter to hear its note.'],
  ['raga', 'Type in Hindi, play a raga', 'With sitar, tanpura and tabla.'],
  ['export', 'Send it to someone', 'Or keep it as a ringtone, video or GIF.'],
];
const data = (file, type) => `data:${type};base64,${readFileSync(file).toString('base64')}`;
const font = (family, weight) =>
  `@font-face{font-family:${family};font-weight:${weight};src:url(${data(
    join(
      web,
      `node_modules/@fontsource/${family.toLowerCase()}/files/${family.toLowerCase()}-latin-${weight}-normal.woff2`,
    ),
    'font/woff2',
  )})}`;
const base = `${font('Fredoka', 700)}${font('Nunito', 600)}*{box-sizing:border-box;margin:0}
  body{height:100vh;overflow:hidden;color:#f4f7fb;font-family:Nunito;font-weight:600;
  background:radial-gradient(circle at 85% 0,#123b3f,transparent 45%),radial-gradient(circle at 0 25%,#2a2150,transparent 45%),#0b0f1a}
  h1{font-family:Fredoka;font-weight:700;line-height:1.1;text-wrap:balance}p{color:#aebed2}`;

const browser = await chromium.launch();
async function render(name, width, height, css, body) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>${base}${css}</style>${body}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(store, 'android', name) });
  await page.close();
}

await Promise.all([
  ...CAPTIONS.map(([name, title, line], i) =>
    render(
      `${i + 1}-${name}.png`,
      1080,
      1920,
      `body{text-align:center}header{height:330px;padding:0 60px;display:flex;flex-direction:column;justify-content:center}
      h1{font-size:76px}p{font-size:40px;margin-top:16px}
      img{display:block;margin:auto;width:800px;border-radius:52px;border:10px solid #33405e}`,
      `<header><h1>${title}</h1><p>${line}</p></header><img src="${data(join(from, `${name}.png`), 'image/png')}">`,
    ),
  ),
  render(
    'banner-1024x500.png',
    1024,
    500,
    `body{display:flex;align-items:center;gap:60px;padding:0 90px}img{width:250px;border-radius:56px}
    h1{font-size:104px;letter-spacing:.02em;background:linear-gradient(90deg,#25d6b0,#8b7bff 60%,#ff7a9c);background-clip:text;color:transparent}
    p{font-size:40px;line-height:1.25;margin-top:8px;color:#f4f7fb}`,
    `<img src="${data(join(store, 'android/icon-512.png'), 'image/png')}"><div><h1>SWARA</h1><p>Hear your name as music</p></div>`,
  ),
]);
await browser.close();

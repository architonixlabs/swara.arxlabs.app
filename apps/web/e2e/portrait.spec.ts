import { test, expect, type Page } from '@playwright/test';
import { openMore } from './helpers.js';
import AxeBuilder from '@axe-core/playwright';

/** Capture saved files through the desktop shell's save hook. */
async function stubSave(page: Page): Promise<void> {
  await page.addInitScript(() => {
    (window as unknown as { __TAURI__: unknown }).__TAURI__ = {
      core: {
        invoke: (_cmd: string, args: { filename: string; bytes: number[] }) => {
          (window as unknown as { __saved: unknown }).__saved = args;
          return Promise.resolve(`C:/Pictures/${args.filename}`);
        },
      },
    };
  });
}

const savedFile = (page: Page): Promise<{ filename: string; bytes: number[] }> =>
  page.evaluate(
    () => (window as unknown as { __saved: { filename: string; bytes: number[] } }).__saved,
  );

const canvasUrl = (page: Page): Promise<string> =>
  page.locator('.portrait-canvas').evaluate((c) => (c as HTMLCanvasElement).toDataURL());

/** The canvas once two looks in a row agree (fonts loaded, resizing over). */
async function restingCanvas(page: Page): Promise<string> {
  let last = '';
  await expect
    .poll(async () => {
      const now = await canvasUrl(page);
      const same = now === last;
      last = now;
      return same;
    })
    .toBe(true);
  return last;
}

test.describe('sound portrait (LOOP 25)', () => {
  test('grows a repeatable flower from the words, and shows a sample without them', async ({
    page,
  }) => {
    await page.goto('/');
    const input = page.getByLabel('Name or sentence');
    await input.fill('Priya');
    await expect(
      page.getByRole('img', { name: 'Flower grown from Priya, with 5 rings of petals' }),
    ).toBeVisible();
    const priya = await restingCanvas(page);

    await input.fill('Rahul');
    await expect.poll(() => canvasUrl(page)).not.toBe(priya);
    await input.fill('Priya');
    await expect.poll(() => canvasUrl(page)).toBe(priya);

    await input.fill('');
    await expect(
      page.getByRole('img', { name: 'Sample flower, grown from the word Swara' }),
    ).toBeVisible();
  });

  test('opens in time with the tune, then rests in full bloom', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Priya');
    const bloom = await restingCanvas(page);
    await page.locator('.portrait-canvas').scrollIntoViewIfNeeded();
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.locator('.portrait-canvas').scrollIntoViewIfNeeded();
    await expect.poll(() => canvasUrl(page)).not.toBe(bloom);
    const early = await canvasUrl(page);
    await expect.poll(() => canvasUrl(page)).not.toBe(early);
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await expect.poll(() => canvasUrl(page)).toBe(bloom);
  });

  test('stays still when reduced motion is requested', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Priya');
    const bloom = await restingCanvas(page);
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
    for (let i = 0; i < 4; i++) {
      await page.waitForTimeout(150);
      expect(await canvasUrl(page)).toBe(bloom);
    }
  });

  test('saves a looping GIF that the browser can play', async ({ page }) => {
    await stubSave(page);
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Priya');
    await openMore(page);
    await page.getByRole('button', { name: 'Save GIF' }).click();
    await expect(page.getByRole('status')).toHaveText('Saved GIF', { timeout: 30_000 });
    const { filename, bytes } = await savedFile(page);
    expect(filename).toBe('priya-flower.gif');
    expect(String.fromCharCode(...bytes.slice(0, 6))).toBe('GIF89a');
    expect(bytes.length).toBeLessThan(6_000_000);

    const info = await page.evaluate(async (data) => {
      const decoder = new ImageDecoder({ data: new Uint8Array(data), type: 'image/gif' });
      await decoder.completed;
      await decoder.tracks.ready;
      const track = decoder.tracks.selectedTrack!;
      const last = await decoder.decode({ frameIndex: track.frameCount - 1 });
      return {
        frames: track.frameCount,
        loops: track.repetitionCount === Infinity,
        width: last.image.displayWidth,
        height: last.image.displayHeight,
      };
    }, bytes);
    expect(info).toEqual({ frames: 60, loops: true, width: 400, height: 400 });

    const out = process.env.SWARA_PORTRAIT_OUT;
    if (out) (await import('node:fs')).writeFileSync(`${out}/priya.gif`, Buffer.from(bytes));
  });

  test('saves a 1080-pixel picture', async ({ page }) => {
    await stubSave(page);
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Priya');
    await openMore(page);
    await page.getByRole('button', { name: 'Save picture' }).click();
    await expect(page.getByRole('status')).toHaveText('Saved picture');
    const { filename, bytes } = await savedFile(page);
    expect(filename).toBe('priya-flower.png');
    const size = Buffer.from(bytes.slice(16, 24));
    expect([size.readUInt32BE(0), size.readUInt32BE(4)]).toEqual([1080, 1080]);

    const out = process.env.SWARA_PORTRAIT_OUT;
    if (out) (await import('node:fs')).writeFileSync(`${out}/priya.png`, Buffer.from(bytes));
  });

  test('records the flower as a video with the tune', async ({ page }) => {
    test.setTimeout(60_000);
    await stubSave(page);
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Ram');
    await page.getByRole('button', { name: 'Save video' }).click();
    await expect(page.getByRole('button', { name: /Recording… \d+%/ })).toBeVisible();
    await expect(page.getByRole('status')).toHaveText('Saved video', { timeout: 30_000 });
    const { filename, bytes } = await savedFile(page);
    expect(filename).toMatch(/^ram-flower\.(mp4|webm)$/);
    expect(bytes.length).toBeGreaterThan(10_000);

    const out = process.env.SWARA_PORTRAIT_OUT;
    if (out) (await import('node:fs')).writeFileSync(`${out}/${filename}`, Buffer.from(bytes));
  });

  test('goes through the share sheet in the phone apps', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { Capacitor: unknown; __written: string[] };
      w.__written = [];
      w.Capacitor = {
        getPlatform: () => 'android',
        Plugins: {
          Filesystem: {
            writeFile: (o: { path: string }) => {
              w.__written.push(o.path);
              return Promise.resolve({ uri: `file:///cache/${o.path}` });
            },
          },
          Share: { share: () => Promise.resolve({}) },
        },
      };
    });
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Ada');
    await openMore(page);
    await page.getByRole('button', { name: 'Save GIF' }).click();
    await expect(page.getByRole('status')).toHaveText('Shared GIF', { timeout: 30_000 });
    expect(
      await page.evaluate(() => (window as unknown as { __written: string[] }).__written),
    ).toEqual(['ada-flower.gif']);
  });

  for (const width of [1280, 375, 320]) {
    test(`fits and is accessible at ${width}px, in Hindi too`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      await page.getByLabel('Name or sentence').fill('Priya');
      for (const lang of ['English', 'हिन्दी']) {
        await page.getByRole('button', { name: lang }).click();
        await restingCanvas(page);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        expect(results.violations).toEqual([]);
        const out = process.env.SWARA_PORTRAIT_OUT;
        if (out) {
          const code = lang === 'English' ? 'en' : 'hi';
          await page.locator('.stage').screenshot({ path: `${out}/panel-${width}-${code}.png` });
        }
      }
    });
  }
});

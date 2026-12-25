import { test, expect } from '@playwright/test';
import { openMore } from './helpers.js';

test.describe('video export (LOOP 20)', () => {
  test('records a portrait video of the tune with its soundtrack', async ({ page }) => {
    test.setTimeout(60_000);
    await page.addInitScript(() => {
      (window as unknown as { __TAURI__: unknown }).__TAURI__ = {
        core: {
          invoke: (_cmd: string, args: { filename: string; bytes: number[] }) => {
            (window as unknown as { __saved: unknown }).__saved = args;
            return Promise.resolve(`C:/Videos/${args.filename}`);
          },
        },
      };
    });
    await page.goto('/');
    const format = await page.evaluate(() => window.__swara.videoFormat());
    expect(format, 'this browser can record video').not.toBeNull();

    await page.getByLabel('Name or sentence').fill('Ram');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await openMore(page);
    await page.getByRole('button', { name: 'Save note-line video' }).click();
    await expect(page.getByRole('button', { name: /Recording… \d+%/ })).toBeVisible();
    await expect(page.getByRole('status')).toHaveText('Saved note-line video', { timeout: 30_000 });

    const saved = await page.evaluate(
      () => (window as unknown as { __saved: { filename: string; bytes: number[] } }).__saved,
    );
    expect(saved.filename).toBe(`ram.${format!.ext}`);
    expect(saved.bytes.length).toBeGreaterThan(10_000);
    if (format!.ext === 'webm') {
      expect(saved.bytes.slice(0, 4)).toEqual([0x1a, 0x45, 0xdf, 0xa3]); // EBML
    } else {
      expect(String.fromCharCode(...saved.bytes.slice(4, 8))).toBe('ftyp');
    }

    // The browser can decode it, as a portrait clip.
    const meta = await page.evaluate(
      async ({ bytes, ext }) => {
        const blob = new Blob([new Uint8Array(bytes)], { type: `video/${ext}` });
        const video = document.createElement('video');
        video.muted = true;
        video.src = URL.createObjectURL(blob);
        await new Promise((resolve, reject) => {
          video.onloadedmetadata = resolve;
          video.onerror = reject;
        });
        return { width: video.videoWidth, height: video.videoHeight };
      },
      { bytes: saved.bytes, ext: format!.ext },
    );
    expect(meta).toEqual({ width: 720, height: 1280 });

    const out = process.env.SWARA_VIDEO_OUT;
    if (out) (await import('node:fs')).writeFileSync(out, Buffer.from(saved.bytes));
  });
});

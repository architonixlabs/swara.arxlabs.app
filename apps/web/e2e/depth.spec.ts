import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** The flower in depth (ADR-0016). Test browsers draw it on the processor, so it is asked for. */

const canvasUrl = (page: Page): Promise<string> =>
  page.locator('.portrait-canvas').evaluate((c) => (c as HTMLCanvasElement).toDataURL());

async function resting(page: Page): Promise<string> {
  let last = '';
  await expect
    .poll(
      async () => {
        const now = await canvasUrl(page);
        const same = now === last;
        last = now;
        return same;
      },
      { intervals: [400], timeout: 20_000 },
    )
    .toBe(true);
  return last;
}

const inDepth = (page: Page) => page.locator('.portrait-box[data-depth=on]');

test.describe('flower in depth (LOOP 29)', () => {
  test.describe.configure({ timeout: 60_000 });
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
  });

  test('can be switched on and off, and the choice is kept', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Priya');
    const flat = await resting(page);
    await page.getByText('Fine-tune', { exact: true }).click();
    await page.getByLabel('3D flower').check();
    await expect(inDepth(page)).toBeVisible({ timeout: 20_000 });
    expect(await resting(page)).not.toBe(flat);
    await page.reload();
    await expect(inDepth(page)).toBeVisible({ timeout: 20_000 });
    await page.getByText('Fine-tune', { exact: true }).click();
    await page.getByLabel('3D flower').uncheck();
    await expect(inDepth(page)).toHaveCount(0);
    await page.getByLabel('Name or sentence').fill('Priya');
    expect(await resting(page)).toBe(flat);
  });

  test.describe('when on', () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('swara.depth', 'on'));
    });

    test('the same words give the same picture, and other words another', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      await expect(inDepth(page)).toBeVisible({ timeout: 20_000 });
      const input = page.getByLabel('Name or sentence');
      await input.fill('Priya');
      const priya = await resting(page);
      await input.fill('Rahul');
      expect(await resting(page)).not.toBe(priya);
      await input.fill('Priya');
      expect(await resting(page)).toBe(priya);
    });

    test('falls back to the flat flower when the graphics chip is lost, and returns', async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.addInitScript(() => {
        const real = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: never[]) {
          const made = (real as (...x: never[]) => unknown).apply(this, a);
          if ((a[0] as string) === 'webgl2') {
            (window as unknown as { __gl: unknown }).__gl = made;
          }
          return made;
        } as never;
      });
      await page.goto('/');
      await expect(inDepth(page)).toBeVisible({ timeout: 20_000 });
      const input = page.getByLabel('Name or sentence');
      await input.fill('Priya');
      const deep = await resting(page);
      await page.evaluate(() => {
        const w = window as unknown as { __gl: WebGL2RenderingContext; __ext: WEBGL_lose_context };
        w.__ext = w.__gl.getExtension('WEBGL_lose_context')!;
        w.__ext.loseContext();
      });
      await expect.poll(() => canvasUrl(page)).not.toBe(deep);
      await page.evaluate(() =>
        (window as unknown as { __ext: WEBGL_lose_context }).__ext.restoreContext(),
      );
      await expect.poll(() => canvasUrl(page), { timeout: 20_000 }).toBe(deep);
    });

    test('draws flat when the graphics chip has no room for the buffers', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      await expect(inDepth(page)).toBeVisible({ timeout: 20_000 });
      const input = page.getByLabel('Name or sentence');
      await input.fill('Priya');
      const canvasWidth = (): Promise<number> =>
        page.locator('.portrait-canvas').evaluate((c) => (c as HTMLCanvasElement).width);
      // Wait for each size to arrive: two quick changes can merge into none.
      const resize = async (width: number): Promise<string> => {
        const before = await canvasWidth();
        await page.setViewportSize({ width, height: 844 });
        await expect.poll(canvasWidth).not.toBe(before);
        return resting(page);
      };
      const deep = await resize(420);
      await resize(390);
      await page.evaluate(() => {
        WebGL2RenderingContext.prototype.checkFramebufferStatus = () => 0;
      });
      const flat = await resize(420); // asks for new buffers
      expect(flat).not.toBe(deep);
      await input.fill('Rahul');
      expect(await resting(page)).not.toBe(flat); // still drawn, not frozen
    });

    test('still arrives when the chip is lost while it is being prepared', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.addInitScript(() => {
        const real = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: never[]) {
          const made = (real as (...x: never[]) => unknown).apply(this, a);
          if ((a[0] as string) === 'webgl2' && localStorage.getItem('test.lose')) {
            const ext = (made as WebGL2RenderingContext).getExtension('WEBGL_lose_context')!;
            setTimeout(() => ext.loseContext(), 0);
            setTimeout(() => ext.restoreContext(), 400);
          }
          return made;
        } as never;
      });
      await page.goto('/t/Priya');
      await expect(inDepth(page)).toBeVisible({ timeout: 20_000 });
      const deep = await resting(page);
      await page.evaluate(() => localStorage.setItem('test.lose', '1'));
      await page.reload();
      await expect.poll(() => canvasUrl(page), { timeout: 20_000 }).toBe(deep);
    });

    test('saving a picture does not change the one on the page', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      await expect(inDepth(page)).toBeVisible({ timeout: 20_000 });
      const input = page.getByLabel('Name or sentence');
      await input.fill('Priya');
      const before = await resting(page);
      // The saved picture has another ground and size, and shares the renderer.
      const save = (): Promise<string> =>
        page.evaluate(async () => (await window.__swara.renderPortrait('png')).join());
      const first = await save();
      await input.fill('Rahul');
      await resting(page);
      await input.fill('Priya');
      expect(await resting(page)).toBe(before);
      expect(await save()).toBe(first);
    });

    test('shows the page flat when the browser has no WebGL', async ({ page }) => {
      await page.addInitScript(() => {
        const real = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: never[]) {
          return (a[0] as string) === 'webgl2'
            ? null
            : (real as (...x: never[]) => unknown).apply(this, a);
        } as never;
      });
      await page.goto('/');
      await page.getByLabel('Name or sentence').fill('Priya');
      await resting(page);
      await expect(inDepth(page)).toHaveCount(0);
    });

    for (const [width, height, share] of [
      [390, 844, 0.6],
      [360, 640, 0.4],
      [1366, 768, 0.6],
    ] as const) {
      test(`the floor fits at ${width}x${height}, and the page stays accessible`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height });
        await page.goto('/t/Riya/~for=birthday');
        await expect(inDepth(page)).toBeVisible({ timeout: 20_000 });
        const seen = await page.locator('.flower-spot').evaluate((el) => {
          const { top, bottom } = el.getBoundingClientRect();
          return (Math.min(innerHeight, bottom) - Math.max(0, top)) / (bottom - top);
        });
        expect(seen).toBeGreaterThanOrEqual(share);
        const next = await page.locator('.your-turn .send-btn').boundingBox();
        expect(next!.y + next!.height).toBeLessThanOrEqual(height);
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        expect(violations).toEqual([]);
      });
    }
  });
});

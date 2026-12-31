import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** Wishes, scenes, My people and the spoken wish (LOOP 28). */

const play = (page: Page) => page.getByRole('button', { name: 'Play', exact: true });
const stop = (page: Page) => page.getByRole('button', { name: 'Stop', exact: true });
const scene = (page: Page): Promise<string | null> =>
  page.locator('.portrait-box').getAttribute('data-scene');
const waText = async (page: Page): Promise<string> => {
  const href = await page.getByRole('link', { name: 'Send on WhatsApp' }).getAttribute('href');
  return new URL(href!).searchParams.get('text')!;
};
const axe = async (page: Page): Promise<unknown[]> =>
  (
    await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze()
  ).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
const newYear = new Date('2027-01-01T10:00:00');

test.describe('wishing someone', () => {
  test('a New Year wish takes one press, two names and Send', async ({ page }) => {
    await page.clock.setFixedTime(newYear);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    expect(await scene(page)).toBe('garden');
    await page.getByRole('button', { name: 'Send a New Year wish' }).click();
    expect(await scene(page)).toBe('fireworks');
    await page.getByLabel('Name or sentence').fill('Priya');
    await page.getByLabel('From (optional)').fill('Ram');
    await expect(page.getByLabel('Your wish')).toHaveValue('Happy New Year!');
    expect(await waText(page)).toMatch(
      /^Happy New Year, Priya! I made this tune from your name\. – Ram http.*for=newyear,arr=1/,
    );
    expect(await axe(page)).toEqual([]);
    // The clutter of a plain tune is away.
    await expect(page.getByTestId('reading')).toHaveCount(0);
    await expect(page.getByLabel('Ringtone length')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Surprise me' })).toHaveCount(0);

    const friend = await page.context().newPage();
    await friend.setViewportSize({ width: 390, height: 844 });
    await friend.goto(page.url());
    await expect(friend.getByTestId('sent-by')).toHaveText('From Ram');
    await expect(friend.getByTestId('gift-message')).toHaveText('“Happy New Year!”');
    expect(await scene(friend)).toBe('fireworks');
    expect(await axe(friend)).toEqual([]);
  });

  test('a wish is worded for its name, its writer and a pair', async ({ page }) => {
    await page.goto('/t/Priya/~for=thanks,arr=1');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await stop(page).click();
    await page.getByRole('button', { name: 'Change this tune' }).click();
    const preview = page.getByTestId('message-preview');
    const wish = page.getByLabel('Your wish');
    await wish.fill('Thank you so much.');
    await expect(preview).toContainText('“For Priya: Thank you so much. I made this tune');
    await wish.fill('Lunch on Sunday');
    await expect(preview).toContainText('“For Priya: Lunch on Sunday. I made this tune');
    await wish.fill('Priya, you are the best!');
    await expect(preview).toContainText('“Priya, you are the best! I made this tune');
    await page.locator('#partner').fill('Ravi');
    await expect(preview).toContainText('from your names.');
  });

  test('“Wish someone else” keeps the wish and the sender, and asks for the next name', async ({
    page,
  }) => {
    await page.goto('/');
    await page.locator('[data-occasion=birthday]').click();
    const name = page.getByLabel('Name or sentence');
    await name.fill('Mita');
    await page.getByLabel('From (optional)').fill('Ram');
    await page.getByLabel('Your wish').fill('Have a wonderful year!');
    await page.getByRole('button', { name: 'Wish someone else' }).click();
    await expect(name).toBeFocused();
    await expect(name).toHaveValue('');
    await name.fill('Mohanty family');
    expect(await waText(page)).toMatch(/^Have a wonderful year, Mohanty family! .* – Ram http/);
  });

  test('“Just a tune” leaves the wish and brings the plain page back', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Priya');
    await page.locator('[data-occasion=birthday]').click();
    await page.getByRole('button', { name: 'Just a tune' }).click();
    await expect(page.getByLabel('Name or sentence')).toBeFocused();
    await expect(page).not.toHaveURL(/for=|arr=|msg=/);
    await expect(page.getByTestId('reading')).toBeVisible();
  });

  test('a greeting is several times longer than the bare tune; old links keep theirs', async ({
    page,
  }) => {
    const seconds = (): Promise<number> =>
      page.evaluate(() => window.__swara.currentScore().durationSec);
    await page.goto('/t/Priya/~inst=marimba,bpm=126,for=newyear');
    const old = await seconds();
    await page.goto('/t/Priya/~inst=marimba,bpm=126,for=newyear,arr=1');
    const greeting = await seconds();
    expect(old).toBeLessThan(4);
    expect(greeting).toBeGreaterThan(12);
    expect(greeting).toBeLessThan(20);
  });

  test('greetings render without clipping', async ({ page }) => {
    await page.goto('/');
    const peaks = await page.evaluate(async () => {
      const out: Record<string, number> = {};
      for (const [id, more] of [
        ['newyear', 'inst=marimba,bpm=126,key=67'],
        ['diwali', 'scale=bhairav,inst=sitar,bpm=92'],
        ['love', 'scale=lydian,inst=bells,bpm=70'],
      ]) {
        const tune = window.__swara.decodeTunePath(`/t/Ananya/~${more},for=${id},arr=1`)!;
        window.__swara.open(tune);
        const wav = await window.__swara.exportWav(window.__swara.currentScore());
        const pcm = new Int16Array(wav.slice(44).buffer);
        out[id!] = pcm.reduce((m, v) => Math.max(m, Math.abs(v)), 0) / 32768;
      }
      return out;
    });
    for (const [id, peak] of Object.entries(peaks)) {
      expect(peak, id).toBeGreaterThan(0.2);
      expect(peak, id).toBeLessThan(0.99);
    }
  });

  test('the scene settles by itself, and stays still with reduced motion', async ({ page }) => {
    const look = (): Promise<string> =>
      page.locator('.portrait-canvas').evaluate((c) => (c as HTMLCanvasElement).toDataURL());
    await page.goto('/');
    await page.waitForTimeout(3500);
    const rest = await look();
    await page.waitForTimeout(600);
    expect(await look()).toBe(rest);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await expect.poll(look).toBe(rest);
  });

  test('saves the wish as a picture, and as a video with its greeting', async ({ page }) => {
    test.setTimeout(60_000);
    await page.addInitScript(() => {
      (window as unknown as { __TAURI__: unknown }).__TAURI__ = {
        core: {
          invoke: (_c: string, args: { filename: string; bytes: number[] }) => {
            (window as unknown as { __saved: unknown }).__saved = args;
            return Promise.resolve(`C:/${args.filename}`);
          },
        },
      };
    });
    const saved = (): Promise<{ filename: string; bytes: number[] }> =>
      page.evaluate(
        () => (window as unknown as { __saved: { filename: string; bytes: number[] } }).__saved,
      );
    await page.goto('/');
    await page.locator('[data-occasion=birthday]').click();
    await page.getByLabel('Name or sentence').fill('Priya');
    await page.getByLabel('From (optional)').fill('Ram');
    await page.getByRole('button', { name: 'Save picture' }).click();
    await expect(page.getByRole('status')).toHaveText('Saved picture');
    const picture = await saved();
    expect(picture.filename).toBe('priya-wish.png');
    expect(Buffer.from(picture.bytes.slice(16, 24)).readUInt32BE(0)).toBe(1080);
    await page.getByRole('button', { name: 'Save video' }).click();
    await expect(page.getByRole('status')).toHaveText('Saved video', { timeout: 40_000 });
    const video = await saved();
    expect(video.bytes.length).toBeGreaterThan(100_000);
    const out = process.env.SWARA_PORTRAIT_OUT;
    if (out) {
      const fs = await import('node:fs');
      fs.writeFileSync(`${out}/${picture.filename}`, Buffer.from(picture.bytes));
      fs.writeFileSync(`${out}/${video.filename}`, Buffer.from(video.bytes));
    }
  });
});

test.describe('My people', () => {
  test('a birthday tomorrow is offered at the top, with its wish one press away', async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date('2027-03-09T10:00:00'));
    await page.goto('/');
    await page.getByText('My people', { exact: true }).click();
    await page.getByRole('button', { name: 'Add to My people' }).click();
    await expect(page.getByRole('alert')).toHaveText('Type a name first.');
    await page.getByLabel('Whose day is it?').fill('Mita');
    await page.getByLabel('Month').selectOption({ label: 'March' });
    await page.getByLabel('Day', { exact: true }).selectOption('10');
    await page.getByRole('button', { name: 'Add to My people' }).click();
    await expect(page.getByRole('status')).toHaveText('Mita is saved on this device.');
    expect(await axe(page)).toEqual([]);

    await page.goto('/');
    const soon = page.getByRole('region', { name: 'Coming up' });
    await expect(soon).toContainText('Mita’s birthday is tomorrow. The flower is ready.');
    await soon.getByRole('button', { name: 'Wish Mita' }).click();
    await expect(page.getByLabel('Name or sentence')).toHaveValue('Mita');
    await expect(page.getByLabel('Your wish')).toHaveValue('Happy birthday!');
    await expect(play(page)).toBeFocused();
    // The date never leaves the device: it is not in the link.
    expect(page.url()).not.toMatch(/Mar|10/);

    await page.getByText('My people', { exact: true }).click();
    await page.getByRole('button', { name: 'Remove Mita' }).click();
    await expect(soon).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('swara.people.v1'))).toBe('[]');
  });

  test('damaged storage is ignored', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        'swara.people.v1',
        '[null,{"name":"X","month":13,"day":1},{"name":"  ","month":1,"day":1},{"name":"Asha","kind":"zzz","month":2,"day":29},7]',
      );
    });
    await page.goto('/');
    await page.getByText('My people', { exact: true }).click();
    await expect(page.locator('.people li')).toHaveCount(1);
    await expect(page.locator('.people li')).toContainText('Asha');
  });
});

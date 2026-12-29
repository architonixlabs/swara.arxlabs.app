import { test, expect } from '@playwright/test';
import { openMore } from './helpers.js';

test('haptics: pulses the Vibration API on each note while playing', async ({ page }) => {
  // Spy on navigator.vibrate before the app loads (the web haptics fallback path).
  await page.addInitScript(() => {
    (window as unknown as { __vibes: number }).__vibes = 0;
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: () => {
        (window as unknown as { __vibes: number }).__vibes++;
        return true;
      },
    });
  });

  await page.goto('/');
  await page.getByLabel('Name or sentence').fill('Ada Lovelace');
  await page.getByText('Fine-tune', { exact: true }).click();
  await page.getByLabel('Haptics').check();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.waitForTimeout(700);

  const vibes = await page.evaluate(() => (window as unknown as { __vibes: number }).__vibes);
  expect(vibes).toBeGreaterThan(0);
});

test('curation: a vibe preset applies a hand-tuned sound', async ({ page }) => {
  await page.goto('/');
  // "Lo-fi night" = minor / E / pluck / 82 bpm / 25% swing.
  const preset = page.getByRole('button', { name: 'Lo-fi night' });
  await expect(preset).toHaveAttribute('aria-pressed', 'false');
  await preset.click();
  await expect(preset).toHaveAttribute('aria-pressed', 'true');
  await expect(preset).toHaveAccessibleDescription(/Laid-back pluck with swing/);

  await page.getByText('Fine-tune', { exact: true }).click();
  await expect(page.locator('details.fine-tune')).toHaveAttribute('open', '');
  await expect(page.getByLabel('Mood')).toHaveValue('minor');
  await expect(page.getByLabel('Key')).toHaveValue('E');
  await expect(page.getByLabel('Instrument')).toHaveValue('pluck');
});

test('Android ringtone actions wrap inside a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.addInitScript(() => {
    (window as unknown as { Capacitor: unknown }).Capacitor = {
      getPlatform: () => 'android',
      Plugins: { Ringtone: {} },
    };
  });
  await page.goto('/');
  await page.getByLabel('Name or sentence').fill('Ada');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: 'Stop', exact: true }).click();

  await expect(page.getByRole('button', { name: 'Set as ringtone' })).toBeVisible();
  const layout = await page.locator('.ringtone-group').evaluate((element) => {
    const box = element.getBoundingClientRect();
    return {
      flexWrap: getComputedStyle(element).flexWrap,
      left: box.left,
      right: box.right,
      viewport: document.documentElement.clientWidth,
    };
  });
  expect(layout.flexWrap).toBe('wrap');
  expect(layout.left).toBeGreaterThanOrEqual(0);
  expect(layout.right).toBeLessThanOrEqual(layout.viewport);
});

test.describe('inside a native app', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { Capacitor: unknown; __written: string[]; __copied: string };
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
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: (text: string) => {
            w.__copied = text;
            return Promise.resolve();
          },
        },
      });
    });
  });

  test('makes no counter requests and copies links to the public site', async ({ page }) => {
    const counterRequests: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/api/')) counterRequests.push(r.url());
    });
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Ada');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await page.getByRole('button', { name: 'Copy link' }).click();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __copied?: string }).__copied))
      .toMatch(/^https:\/\/swara\.arxlabs\.app\/t\/Ada/);
    expect(counterRequests).toEqual([]);
  });

  test('sends the share card through the native share sheet', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Ada');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await openMore(page);
    await page.getByRole('button', { name: /share card/i }).click();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __written: string[] }).__written))
      .toEqual(['ada-swara.png']);
  });
});

test('the footer opens the privacy policy, which links back', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Privacy policy' }).click();
  await expect(page.getByRole('heading', { name: 'Swara privacy policy' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to Swara' }).click();
  await expect(page.getByLabel('Name or sentence')).toBeVisible();
});

test('the privacy policy opens the terms of service, which link back', async ({ page }) => {
  await page.goto('/privacy.html');
  await page.getByRole('link', { name: 'terms of service' }).click();
  await expect(page.getByRole('heading', { name: 'Swara terms of service' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to Swara' }).click();
  await expect(page.getByLabel('Name or sentence')).toBeVisible();
});

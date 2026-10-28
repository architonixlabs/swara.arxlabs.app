import { test, expect } from '@playwright/test';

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
  await page.getByRole('button', { name: 'Play' }).click();
  await page.waitForTimeout(700);

  const vibes = await page.evaluate(() => (window as unknown as { __vibes: number }).__vibes);
  expect(vibes).toBeGreaterThan(0);
});

test('curation: a vibe preset applies a hand-tuned sound', async ({ page }) => {
  await page.goto('/');
  // "Lo-fi night" = minor / E / pluck / 82 bpm / 25% swing.
  const preset = page.getByRole('button', { name: /Lo-fi night.*laid-back pluck with swing/i });
  await expect(preset).toHaveAttribute('aria-pressed', 'false');
  await preset.click();
  await expect(preset).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Vibe · Lo-fi night', { exact: true })).toBeVisible();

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

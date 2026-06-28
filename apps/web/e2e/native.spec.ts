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
  await page.getByRole('button', { name: 'Play' }).click();
  await page.waitForTimeout(700);

  const vibes = await page.evaluate(() => (window as unknown as { __vibes: number }).__vibes);
  expect(vibes).toBeGreaterThan(0);
});

test('curation: a vibe preset applies a hand-tuned sound', async ({ page }) => {
  await page.goto('/');
  // "Lo-fi night" = minor / E / pluck / 82 bpm / 25% swing.
  await page.getByRole('button', { name: /Lo-fi night/ }).click();
  await expect(page.getByLabel('Mood')).toHaveValue('minor');
  await expect(page.getByLabel('Key')).toHaveValue('E');
  await expect(page.getByLabel('Instrument')).toHaveValue('pluck');
});

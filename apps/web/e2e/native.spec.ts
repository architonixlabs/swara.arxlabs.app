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

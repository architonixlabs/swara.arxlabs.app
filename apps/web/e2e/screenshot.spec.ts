import { test } from '@playwright/test';

/** Regenerates the README screenshot. Run: `pnpm --filter @swara/web exec playwright test screenshot`. */
test('capture docs screenshot', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 820 });
  await page.goto('/');
  await page.getByLabel('Name or sentence').fill('Ram Chandra Samal');
  await page.getByLabel('Harmony').check();
  await page.waitForTimeout(150);
  await page.screenshot({ path: '../../docs/screenshot.png', fullPage: false });
});

import { test } from '@playwright/test';

/** Regenerates the README screenshot. Run: `pnpm --filter @swara/web exec playwright test screenshot`. */
test('capture docs screenshot', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  await page.goto('/');
  // Showcase the default sentence (chosen by scripts/pick-melody.mjs).
  // Play briefly so the circuit shows a live (glowing) node, then capture the hero.
  await page.getByRole('button', { name: 'Play' }).click();
  await page.waitForTimeout(500);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(150);
  await page.screenshot({ path: '../../docs/screenshot.png', fullPage: false });
});

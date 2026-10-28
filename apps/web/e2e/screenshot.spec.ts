import { test } from '@playwright/test';
import { writeFileSync } from 'node:fs';

/** Regenerates the README screenshot. Run: `pnpm --filter @swara/web exec playwright test screenshot`. */
test('capture docs screenshot', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  await page.goto('/');
  // Showcase the optional house example while keeping the real product default empty.
  await page.getByRole('button', { name: 'Try “Moonlight”' }).click();
  // Play briefly so the circuit shows a live (glowing) node, then capture the hero.
  await page.getByRole('button', { name: 'Play' }).click();
  await page.waitForTimeout(500);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(150);
  await page.screenshot({ path: '../../docs/screenshot.png', fullPage: false });

  // Also export the share card (with a duet partner) for the docs.
  await page.getByLabel('Duet partner').fill('Ada Lovelace');
  await page.waitForTimeout(100);
  const b64 = await page.evaluate(async () => {
    const bytes = await window.__swara.renderCard();
    let bin = '';
    for (const x of bytes) bin += String.fromCharCode(x);
    return btoa(bin);
  });
  writeFileSync('../../docs/share-card.png', Buffer.from(b64, 'base64'));
});

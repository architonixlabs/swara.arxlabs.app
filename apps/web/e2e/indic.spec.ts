import { test, expect } from '@playwright/test';

test.describe('Indic scripts (LOOP 17)', () => {
  test('a Hindi name plays its phonetic spelling and lights its own glyphs', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('राम');

    await expect(page.getByTestId('phonetic-hint')).toContainText('“ram”');
    // r · a · m — three nodes, each labelled with the syllable it sounds.
    await expect(page.locator('.circuit-node')).toHaveCount(3);
    await expect(page.getByRole('button', { name: /^Hear a \(रा\)/ })).toBeVisible();
    // The ribbon shows the source glyphs, not the romanization.
    await expect(page.locator('.ribbon:not(.duet) .glyph')).toHaveText(['रा', 'म']);

    // Same tune as typing it in Latin.
    const indic = await page.evaluate(() =>
      window.__swara.currentScore().events.filter((e) => e.type === 'melody'),
    );
    await page.getByLabel('Name or sentence').fill('ram');
    await expect(page.getByTestId('phonetic-hint')).toHaveCount(0);
    const latin = await page.evaluate(() =>
      window.__swara.currentScore().events.filter((e) => e.type === 'melody'),
    );
    expect(indic).toEqual(latin);
  });

  test('the playing syllable stays lit while each of its letters sounds', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('राम');
    await page.getByRole('button', { name: /^Hear a \(रा\)/ }).click();
    await expect(page.locator('.ribbon:not(.duet) .glyph.active')).toHaveText('रा');
  });
});

import { test, expect } from '@playwright/test';

test.describe('ringtone guide (iOS GarageBand flow)', () => {
  test('opens an accessible guide and closes on Escape', async ({ page }) => {
    await page.goto('/');

    await page.getByRole('button', { name: 'Ringtone guide' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    // The web guide references the GarageBand path (the iOS ringtone route).
    await expect(dialog).toContainText(/GarageBand/i);

    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
  });
});

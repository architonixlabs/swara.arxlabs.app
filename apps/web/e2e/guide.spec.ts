import { test, expect } from '@playwright/test';

test.describe('ringtone guide (iOS GarageBand flow)', () => {
  test('traps focus and restores it after every close path', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Ada');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.getByRole('button', { name: 'Stop', exact: true }).click();

    const trigger = page.getByRole('button', { name: 'Ringtone guide' });
    const dialog = page.getByRole('dialog');
    const close = page.getByRole('button', { name: 'Got it' });

    // The trigger and dialog must not be nested inside the export hint's former <p> wrapper.
    expect(await trigger.evaluate((element) => element.closest('p'))).toBeNull();

    await trigger.click();
    await expect(dialog).toBeVisible();
    // The web guide references the GarageBand path (the iOS ringtone route).
    await expect(dialog).toContainText(/GarageBand/i);
    await expect(close).toBeFocused();

    // Native modal dialogs keep keyboard focus inside, in both directions.
    await page.keyboard.press('Tab');
    await expect
      .poll(() => dialog.evaluate((element) => element.contains(document.activeElement)))
      .toBe(true);
    await page.keyboard.press('Shift+Tab');
    await expect
      .poll(() => dialog.evaluate((element) => element.contains(document.activeElement)))
      .toBe(true);

    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();

    await trigger.click();
    await close.click();
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();

    await trigger.click();
    await dialog.click({ position: { x: 4, y: 4 } });
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();
  });
});

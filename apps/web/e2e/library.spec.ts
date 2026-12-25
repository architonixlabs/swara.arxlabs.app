import { test, expect } from '@playwright/test';

test.describe('My tunes & compare names (LOOP 21)', () => {
  test('a saved tune survives a reload and reopens exactly', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Ada Lovelace');
    await page.getByRole('button', { name: 'Raga dawn', exact: false }).click();
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.getByRole('button', { name: 'Stop', exact: true }).click();

    const save = page.getByRole('button', { name: /Save to My tunes/ });
    await save.click();
    await expect(page.getByRole('button', { name: 'Saved in My tunes' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await page.goto('/');
    const mine = page.getByRole('region', { name: 'My tunes' });
    await expect(mine.getByText('Ada Lovelace')).toBeVisible();
    await expect(mine.getByText(/Raga Bhairav, Sitar, 76 beats a minute/)).toBeVisible();

    await mine.getByRole('button', { name: 'Open Ada Lovelace' }).click();
    await expect(page.getByLabel('Name or sentence')).toHaveValue('Ada Lovelace');
    await expect(page.getByRole('button', { name: 'Raga dawn' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeFocused();

    await mine.getByRole('button', { name: 'Remove Ada Lovelace' }).click();
    await expect(page.getByRole('region', { name: 'My tunes' })).toHaveCount(0);
  });

  test('corrupt or foreign storage never breaks the app', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        'swara.library.v1',
        JSON.stringify([{ path: '/nope', savedAt: 1 }, { path: '/t/Ok', savedAt: 2 }, 42]),
      );
    });
    await page.goto('/');
    const mine = page.getByRole('region', { name: 'My tunes' });
    await expect(mine.getByRole('listitem')).toHaveCount(1);
    await expect(mine.getByText('Ok', { exact: true })).toBeVisible();
  });

  test('compares names in turn and can adopt one', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Compare names' }).click();
    await page.getByLabel('Name 1 to compare').fill('Aarav');
    await page.getByLabel('Name 2 to compare').fill('Vihaan');
    await page.getByLabel('Name 3 to compare').fill('आरव');

    const rows = page.locator('.compare-list li');
    await expect(rows.nth(0).locator('.compare-count')).toHaveText('5 notes');
    // आरव sounds "arav" — the same tune as typing it in Latin, a note shorter than "Aarav".
    await expect(rows.nth(2).locator('.compare-count')).toHaveText('4 notes');

    await page.getByRole('button', { name: 'Listen to all' }).click();
    await expect(rows.nth(0)).toHaveClass(/is-playing/);
    await expect(rows.nth(1)).toHaveClass(/is-playing/, { timeout: 10_000 });
    await page.getByRole('button', { name: 'Stop comparing' }).click();
    await expect(page.locator('.compare-list li.is-playing')).toHaveCount(0);

    await page.getByRole('button', { name: 'Use Vihaan' }).click();
    await expect(page.getByLabel('Name or sentence')).toHaveValue('Vihaan');
    await expect(page.getByLabel('Name or sentence')).toBeFocused();
    await expect(page.getByRole('status')).toHaveText('Vihaan is in the name box.');
  });
});

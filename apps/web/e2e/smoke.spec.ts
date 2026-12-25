import { test, expect } from '@playwright/test';

test('load → type → play → settings change (LOOP 3 smoke)', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto('/');

  // Loads with the brand wordmark.
  await expect(page.getByRole('heading', { name: 'Swara', exact: true })).toBeVisible();

  // Type a name.
  const input = page.getByLabel('Name or sentence');
  await input.fill('Ada Lovelace');
  await expect(input).toHaveValue('Ada Lovelace');

  // The playable note line renders for the input.
  await expect(page.getByRole('group', { name: /Note line for/ })).toBeVisible();

  // The circuit is an instrument: one tab stop enters it, arrows move, and Space auditions.
  const nodes = page.locator('.circuit-node');
  await nodes.first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(nodes.nth(1)).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.locator('.glyph.active')).toHaveCount(1);

  // Play (user gesture unlocks audio).
  const play = page.getByRole('button', { name: 'Play', exact: true });
  await play.click();
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();

  // Change a setting mid-play — must not crash and must restart cleanly.
  await page.getByText('Fine-tune', { exact: true }).click();
  await page.getByLabel('Mood').selectOption('lydian');
  await page.getByLabel('Key').selectOption('A');

  // Stop.
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();

  expect(errors, `page errors: ${errors.join('\n')}`).toEqual([]);
});

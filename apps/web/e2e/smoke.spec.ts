import { test, expect } from '@playwright/test';

test('load → type → play → settings change (LOOP 3 smoke)', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto('/');

  // Loads with the brand wordmark.
  await expect(page.getByRole('heading', { name: 'Swara' })).toBeVisible();

  // Type a name.
  const input = page.getByLabel('Name or sentence');
  await input.fill('Ada Lovelace');
  await expect(input).toHaveValue('Ada Lovelace');

  // The melodic-circuit visualization renders for the input.
  await expect(page.getByRole('img', { name: /Melodic circuit/ })).toBeVisible();

  // Play (user gesture unlocks audio).
  const play = page.getByRole('button', { name: 'Play' });
  await play.click();
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();

  // Change a setting mid-play — must not crash and must restart cleanly.
  await page.getByLabel('Mood').selectOption('lydian');
  await page.getByLabel('Key').selectOption('A');

  // Stop.
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();

  expect(errors, `page errors: ${errors.join('\n')}`).toEqual([]);
});

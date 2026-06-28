import { test, expect } from '@playwright/test';

test('app loads and shows the Swara wordmark', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Swara' })).toBeVisible();
});

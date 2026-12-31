import { expect, type Page } from '@playwright/test';

/** Open "More ways to save", which holds every format beyond the four everyday ones. */
export async function openMore(page: Page): Promise<void> {
  await page.getByText('More ways to save', { exact: true }).click();
}

/** From a shared link: hear the tune, then choose "Change this tune" to reach the full page. */
export async function changeSharedTune(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await page.getByRole('button', { name: 'Change this tune' }).click();
}

/** Odia is complete but not offered in the switcher (ADR-0015), so tests choose it by hand. */
export async function switchToOdia(page: Page): Promise<void> {
  await page.evaluate(() => localStorage.setItem('swara.lang', 'or'));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'or');
}

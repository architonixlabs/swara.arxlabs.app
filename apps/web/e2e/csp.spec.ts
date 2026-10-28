import { test, expect, type Page } from '@playwright/test';

/** Collect every CSP violation the page reports (preview serves production's CSP). */
async function watchViolations(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { __csp: string[] }).__csp = seen;
    document.addEventListener('securitypolicyviolation', (e) => {
      seen.push(`${e.effectiveDirective} ← ${e.blockedURI.slice(0, 60)}`);
    });
  });
  return () => page.evaluate(() => (window as unknown as { __csp: string[] }).__csp);
}

test.describe('production CSP (v1.1.1)', () => {
  test('the app runs without a single CSP violation', async ({ page }) => {
    const violations = await watchViolations(page);
    await page.goto('/');
    // Text that needs the extended-Latin and other font subsets.
    await page.getByLabel('Name or sentence').fill('Āryā Łucja Nguyễn Жанна राम');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await page.getByText('Fine-tune', { exact: true }).click();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    expect(await violations()).toEqual([]);
  });

  test('the embed player runs without a CSP violation', async ({ page }) => {
    const violations = await watchViolations(page);
    await page.goto('/embed/t/%C4%80ry%C4%81/~for=diwali');
    await expect(page.getByRole('heading', { name: /Diwali/ })).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    expect(await violations()).toEqual([]);
  });
});

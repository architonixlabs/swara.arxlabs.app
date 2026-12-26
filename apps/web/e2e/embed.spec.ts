import { test, expect } from '@playwright/test';
import { openMore } from './helpers.js';
import AxeBuilder from '@axe-core/playwright';

test.describe('embed, share target & shortcuts (LOOP 22)', () => {
  test('the embed player plays one tune and links to the full app', async ({ page }) => {
    await page.goto('/embed/t/Priya/~for=birthday,msg=Love%2C%20Ram');
    await expect(page.getByRole('heading', { name: /A birthday song for Priya/ })).toBeVisible();
    await expect(page.getByText('“Love, Ram”')).toBeVisible();
    // It is the compact player, not the full app — and it never rewrites its own URL.
    await expect(page.getByLabel('Name or sentence')).toHaveCount(0);
    await expect(page).toHaveURL(/\/embed\/t\/Priya\/~for=birthday/);

    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Stop', exact: true }).click();

    const link = page.getByRole('link', { name: /Make your own on Swara/ });
    await expect(link).toHaveAttribute('href', /\/t\/Priya\/~for=birthday,msg=Love%2C%20Ram$/);
    await expect(link).toHaveAttribute('target', '_blank');
  });

  test('the embed player has no WCAG A/AA axe violations', async ({ page }) => {
    await page.goto('/embed/t/Ram/~scale=yaman,for=wedding');
    await expect(page.getByRole('heading', { name: /A wedding song for Ram/ })).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(results.violations).toEqual([]);
  });

  test('works inside a third-party iframe, even once the service worker is active', async ({
    page,
  }) => {
    await page.goto('/');
    // A returning visitor has the PWA service worker active; it must not serve the embed from the
    // app shell (whose headers forbid framing) — production regression found while staging v1.1.
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    const origin = new URL(page.url()).origin;
    await page.setContent(
      `<iframe title="Swara: Ram" src="${origin}/embed/t/Ram" width="600" height="380"></iframe>`,
    );
    const frame = page.frameLocator('iframe[title="Swara: Ram"]');
    await expect(frame.getByRole('heading', { name: 'Ram' })).toBeVisible();
    await frame.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(frame.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
  });

  test('copies an embed snippet for the current tune', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Ada <Lovelace>');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await openMore(page);
    await page.getByRole('button', { name: /Copy embed code/ }).click();
    await expect(page.getByRole('status')).toHaveText(/Embed code copied/);
    const html = await page.evaluate(() => navigator.clipboard.readText());
    expect(html).toMatch(/^<iframe src="http[^"]+\/embed\/t\/Ada%20%3CLovelace%3E" /);
    expect(html).toContain('title="Swara: Ada &#60;Lovelace&#62;"');
  });

  test('text shared from another app becomes the tune (links dropped)', async ({ page }) => {
    await page.goto('/share?title=Hi&text=Happy%20Diwali%20https%3A%2F%2Fexample.com%2Fx');
    await expect(page.getByLabel('Name or sentence')).toHaveValue('Happy Diwali');
    await expect(page).toHaveURL(/\/t\/Happy%20Diwali$/);
  });

  test('app shortcuts and the manifest', async ({ page, request }) => {
    const manifest = await (await request.get('/manifest.webmanifest')).json();
    expect(manifest.share_target).toMatchObject({ action: '/share', method: 'GET' });
    expect(manifest.shortcuts.map((s: { url: string }) => s.url)).toEqual([
      '/?surprise=1',
      '/?gift=birthday',
      '/#my-tunes',
    ]);

    await page.goto('/?gift=birthday');
    await expect(page.getByRole('button', { name: 'Birthday', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await page.goto('/?surprise=1');
    await expect(page.getByLabel('Name or sentence')).not.toHaveValue('');
  });
});

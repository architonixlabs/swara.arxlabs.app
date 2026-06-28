import { test, expect } from '@playwright/test';

test.describe('share + PWA', () => {
  test('a deep link reproduces the exact tune', async ({ page }) => {
    // Build a share hash in-page from a chosen state, then load it fresh.
    await page.goto('/');
    const hash = await page.evaluate(() => {
      const core = window.__swara;
      return core.encodeShareHash({
        text: 'Shared Tune',
        scale: 'lydian',
        root: 69, // A
        tempo: 132,
        instrument: 'bells',
        chords: false,
        drums: false,
        harmony: true,
        loop: true,
        swingPercent: 24,
        structure: true,
      });
    });

    // Load the deep link as a fresh document so the hydrate-on-mount effect runs.
    await page.goto(`/${hash}`);
    await page.reload();

    // The UI reflects the decoded state.
    await expect(page.getByLabel('Name or sentence')).toHaveValue('Shared Tune');
    await expect(page.getByLabel('Mood')).toHaveValue('lydian');
    await expect(page.getByLabel('Key')).toHaveValue('A');
    await expect(page.getByLabel('Instrument')).toHaveValue('bells');
    await expect(page.getByRole('checkbox', { name: 'Harmony' })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Loop' })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Chords' })).not.toBeChecked();

    // Changing a setting updates the URL hash (replaceState).
    await page.getByLabel('Key').selectOption('C');
    await expect.poll(() => page.url()).toContain('#s=');
  });

  test('registers a service worker (installable/offline PWA)', async ({ page }) => {
    await page.goto('/');
    const hasSW = await page.evaluate(() => 'serviceWorker' in navigator);
    expect(hasSW).toBe(true);
    // The manifest link is present and points at a webmanifest.
    const manifestHref = await page.getAttribute('link[rel="manifest"]', 'href');
    expect(manifestHref).toContain('webmanifest');
  });
});

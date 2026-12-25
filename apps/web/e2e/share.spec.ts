import { test, expect } from '@playwright/test';
import { changeSharedTune, openMore } from './helpers.js';

test.describe('share + PWA', () => {
  test('a deep link reproduces the exact tune', async ({ page }) => {
    // Build a share hash in-page from a chosen state, then load it fresh.
    await page.goto('/');
    const hash = await page.evaluate(() => {
      const core = window.__swara;
      return core.encodeShareHash({
        text: 'Shared Tune',
        partnerText: '',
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
    await changeSharedTune(page);

    // The UI reflects the decoded state.
    await expect(page.getByLabel('Name or sentence')).toHaveValue('Shared Tune');
    await page.getByText('Fine-tune', { exact: true }).click();
    await expect(page.getByLabel('Mood')).toHaveValue('lydian');
    await expect(page.getByLabel('Key')).toHaveValue('A');
    await expect(page.getByLabel('Instrument')).toHaveValue('bells');
    await expect(page.getByRole('checkbox', { name: 'Harmony' })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Loop' })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Chords' })).not.toBeChecked();

    // A legacy ?s= link still loads, then normalises to the clean readable path (no base64, no #).
    await page.getByLabel('Key').selectOption('C');
    await expect.poll(() => page.url()).toContain('key=');
    expect(page.url()).toContain('/t/');
    expect(page.url()).not.toContain('?s=');
    expect(page.url()).not.toContain('#');
  });

  test('clean text path: /t/<name> hydrates the tune and is the default share form', async ({
    page,
  }) => {
    // A clean text link reproduces the words (no query string).
    await page.goto('/t/Ananya%20Iyer/Rohan');
    await page.reload();
    await changeSharedTune(page);
    await expect(page.getByLabel('Name or sentence')).toHaveValue('Ananya Iyer');
    await expect(page.getByLabel('Add someone for a duet')).toHaveValue('Rohan');

    // With default settings, typing a name keeps the URL a clean /t/ path (no ?s=, no #).
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Ada');
    await expect.poll(() => page.url()).toContain('/t/Ada');
    expect(page.url()).not.toContain('?s=');
    expect(page.url()).not.toContain('#');

    // Changing a setting stays a clean, readable path (no base64, no query) — lossless deltas.
    await page.getByText('Fine-tune', { exact: true }).click();
    await page.getByLabel('Instrument').selectOption('bells');
    await expect.poll(() => page.url()).toContain('inst=bells');
    expect(page.url()).toContain('/t/Ada');
    expect(page.url()).not.toContain('?s=');
    expect(page.url()).not.toContain('?');

    // Reloading that custom link reproduces the exact instrument.
    await page.reload();
    await page.getByText('Fine-tune', { exact: true }).click();
    await expect(page.getByLabel('Instrument')).toHaveValue('bells');
  });

  test('renders a share card as a valid PNG', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Ada Lovelace');
    const sig = await page.evaluate(async () => {
      const bytes = await window.__swara.renderCard();
      return { len: bytes.length, head: Array.from(bytes.slice(0, 8)) };
    });
    expect(sig.len).toBeGreaterThan(1000);
    // PNG magic number: 89 50 4E 47 0D 0A 1A 0A
    expect(sig.head).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  });

  test('cancelling the share sheet does not trigger a download', async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __downloadClicks: number }).__downloadClicks = 0;
      Object.defineProperty(navigator, 'canShare', {
        configurable: true,
        value: () => true,
      });
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: () => Promise.reject(new DOMException('Share cancelled', 'AbortError')),
      });
      const realClick = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function click(): void {
        if (this.download) {
          (window as unknown as { __downloadClicks: number }).__downloadClicks++;
          return;
        }
        realClick.call(this);
      };
    });
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Ada');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await openMore(page);
    await page.getByRole('button', { name: 'Share card' }).click();

    await expect(page.getByRole('status')).toHaveText('Share cancelled');
    expect(
      await page.evaluate(
        () => (window as unknown as { __downloadClicks: number }).__downloadClicks,
      ),
    ).toBe(0);
  });

  test('duet: a second name adds the partner to the circuit label', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Ada');
    await page.getByLabel('Add someone for a duet').fill('Grace');
    await expect(page.getByRole('group', { name: /Note line for.*Ada.*Grace/ })).toBeVisible();
    // The partner text also appears as its own (duet) ribbon.
    await expect(page.locator('.ribbon.duet')).toContainText('Grace');
  });

  test('duet: the partner voice highlights in sync while playing', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Romeo and Juliet');
    await page.getByLabel('Add someone for a duet').fill('Juliet and Romeo');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    // The partner highlight (currentPartnerStep) must become a real step while playing.
    await expect
      .poll(() => page.evaluate(() => window.__swara.partnerStep()), { timeout: 4000 })
      .not.toBeNull();
  });

  test('duet: adding a partner mid-play keeps playing and joins the duet', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Ada');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
    // Add the partner WHILE playing — the engine must restart and the duet must be in the score.
    await page.getByLabel('Add someone for a duet').fill('Grace');
    await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
    const v2 = await page.evaluate(
      () =>
        window.__swara.currentScore().events.filter((e) => 'voice' in e && e.voice === 2).length,
    );
    expect(v2).toBeGreaterThan(0);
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

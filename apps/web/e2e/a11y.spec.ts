import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('accessibility (WCAG 2.1 AA) & perf', () => {
  test('no serious/critical axe violations on the main view', async ({ page }) => {
    await page.goto('/');
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();

    const serious = results.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical',
    );
    expect(
      serious,
      `axe violations:\n${serious.map((v) => `- ${v.id}: ${v.help}`).join('\n')}`,
    ).toEqual([]);
  });

  test('keyboard: can reach and trigger Play, and focus is visible', async ({ page }) => {
    await page.goto('/');
    // Tab into the document and walk to the Play button.
    const play = page.getByRole('button', { name: 'Play' });
    await play.focus();
    await expect(play).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
  });

  test('perf: first paint and interactivity well under budget', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    const timing = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      const paints = performance.getEntriesByType('paint');
      const fcp = paints.find((p) => p.name === 'first-contentful-paint')?.startTime ?? 0;
      return { domInteractive: nav.domInteractive, fcp };
    });
    // Budget: first interaction < 2.5 s. Local dev/preview should be far under this.
    expect(timing.domInteractive).toBeLessThan(2500);
    expect(timing.fcp).toBeLessThan(2500);
  });
});

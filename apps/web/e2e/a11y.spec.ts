import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const WCAG_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function expectNoWcagViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_AA_TAGS).analyze();
  const detail = results.violations
    .map(
      (violation) =>
        `- ${violation.id} (${violation.impact ?? 'unknown'}): ${violation.help}\n${violation.nodes
          .map((node) => `  ${node.target.join(' ')}`)
          .join('\n')}`,
    )
    .join('\n');
  expect(results.violations, `WCAG A/AA axe violations:\n${detail}`).toEqual([]);
}

test.describe('accessibility (WCAG 2.1 AA) & perf', () => {
  test('has no WCAG A/AA axe violations on the main view', async ({ page }) => {
    await page.goto('/');
    await expectNoWcagViolations(page);
  });

  test('has no WCAG A/AA axe violations on mobile or with the guide open', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await expectNoWcagViolations(page);

    await page.getByText('Fine-tune', { exact: true }).click();
    await expect(page.getByRole('region', { name: 'Music settings' })).toBeVisible();
    await expectNoWcagViolations(page);

    await page.getByLabel('Name or sentence').fill('Ada');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await page.getByRole('button', { name: 'How to set it' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.evaluate(async (element) => {
      await Promise.all(
        element
          .getAnimations({ subtree: true })
          .map((animation) => animation.finished.catch(() => undefined)),
      );
    });
    await expectNoWcagViolations(page);
  });

  test('share landing: greets a deep link with an accessible one-tap Play', async ({ page }) => {
    await page.goto('/');
    const hash = await page.evaluate(() =>
      window.__swara.encodeShareHash({
        text: 'Ada',
        partnerText: 'Grace',
        scale: 'lydian',
        root: 69,
        tempo: 120,
        instrument: 'bells',
        chords: true,
        drums: true,
        harmony: true,
        loop: false,
        swingPercent: 12,
        structure: true,
      }),
    );
    await page.goto(`/${hash}`);
    await page.reload();

    // The landing appears, names the shared tune, and focuses its Play button.
    const landing = page.getByRole('region', { name: 'Shared tune' });
    await expect(landing).toBeVisible();
    await expect(landing).toContainText('Ada × Grace');
    const playIt = landing.getByRole('button', { name: 'Play', exact: true });
    await expect(playIt).toBeFocused();

    await expectNoWcagViolations(page);

    // One tap plays; the greeting stays, and the next steps appear once the tune has been heard.
    await playIt.click();
    await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
    await expect(landing).toBeVisible();
    await expect(page.getByRole('button', { name: 'Make one with your name' })).toBeHidden();
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await expect(landing.getByRole('button', { name: 'Replay' })).toBeFocused();
    await expect(page.getByRole('button', { name: 'Make one with your name' })).toBeVisible();
    await expectNoWcagViolations(page);
  });

  test('keyboard: follows the real tab order and shows focus before triggering Play', async ({
    page,
  }) => {
    await page.goto('/');
    const input = page.getByRole('textbox', { name: 'Name or sentence' });
    const play = page.getByRole('button', { name: 'Play', exact: true });

    await expect(input).toBeVisible();
    for (const target of [
      page.getByRole('link', { name: 'Compare names' }),
      page.getByRole('button', { name: 'English' }),
      page.getByRole('button', { name: 'हिन्दी' }),
      page.getByRole('button', { name: 'ଓଡ଼ିଆ' }),
    ]) {
      await page.keyboard.press('Tab');
      await expect(target).toBeFocused();
    }
    // Six occasions and "More occasions" stand before the field, on the page and for the keyboard.
    for (const tile of await page
      .getByRole('group', { name: 'Occasion' })
      .getByRole('button')
      .all()) {
      await page.keyboard.press('Tab');
      await expect(tile).toBeFocused();
    }
    await page.keyboard.press('Tab');
    await expect(input).toBeFocused();
    await input.fill('Ada');
    expect(await input.evaluate((element) => getComputedStyle(element).outlineStyle)).toBe('solid');

    await page.keyboard.press('Tab');
    await expect(play).toBeFocused();
    const focusRing = await play.evaluate((element) => {
      const style = getComputedStyle(element);
      return { style: style.outlineStyle, width: style.outlineWidth };
    });
    expect(focusRing.style).toBe('solid');
    expect(Number.parseFloat(focusRing.width)).toBeGreaterThanOrEqual(3);

    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
  });

  test('playback failure is announced, resets cleanly, and can be retried', async ({ page }) => {
    await page.addInitScript(() => {
      const RealAudioContext = window.AudioContext;
      let failNextConstruction = true;
      Object.defineProperty(window, 'AudioContext', {
        configurable: true,
        get: () => {
          if (!failNextConstruction) return RealAudioContext;
          failNextConstruction = false;
          return class FailingAudioContext {
            constructor() {
              throw new Error('Forced audio startup failure');
            }
          };
        },
      });
    });
    await page.goto('/');
    await page.getByRole('textbox', { name: 'Name or sentence' }).fill('Ada');

    await page.getByRole('button', { name: 'Play', exact: true }).click();
    const error = page.getByRole('alert');
    await expect(error).toContainText('Check that this tab is allowed to play sound');
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Stop', exact: true })).toHaveCount(0);
    await expect(page.locator('.glyph.active')).toHaveCount(0);
    await expectNoWcagViolations(page);

    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
    await expect(error).toHaveCount(0);
  });

  test('reduced motion removes the wordmark reveal delay', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    const letters = page.locator('.wordmark span');
    await expect(letters).toHaveCount(5);
    const styles = await letters.evaluateAll((elements) =>
      elements.map((element) => {
        const style = getComputedStyle(element);
        return { delay: style.animationDelay, opacity: style.opacity };
      }),
    );
    expect(styles.every(({ delay, opacity }) => delay === '0s' && opacity === '1')).toBe(true);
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

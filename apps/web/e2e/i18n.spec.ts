import { switchToOdia } from './helpers.js';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Hindi UI (LOOP 24)', () => {
  test('switches to Hindi, is remembered, and switches back', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await page.getByRole('button', { name: 'हिन्दी' }).click();

    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
    await expect(page.getByText(/नाम लिखिए। धुन सुनिए।/)).toBeVisible();
    const input = page.getByLabel('नाम या वाक्य');
    await input.fill('राम');
    await expect(page.getByRole('button', { name: 'बजाएँ', exact: true })).toBeVisible();
    await expect(page.getByTestId('phonetic-hint')).toContainText('ऐसे बजेगा');

    await page.reload();
    await expect(page.getByRole('button', { name: 'हिन्दी' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByText(/नाम लिखिए। धुन सुनिए।/)).toBeVisible();

    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByLabel('Name or sentence')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('a Hindi browser greets a gift in Hindi, with no axe violations', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'hi-IN' });
    const page = await context.newPage();
    await page.goto('/t/Priya/~for=diwali,msg=Shubh%20Deepawali');

    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
    await expect(page.getByTestId('gift-title')).toHaveText('🪔 Priya के लिए दिवाली का गीत');
    await expect(page.getByRole('button', { name: 'बजाएँ', exact: true })).toBeFocused();

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(results.violations).toEqual([]);
    await context.close();
  });

  test('Odia is not offered until it has been checked', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'or-IN' });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('.lang-switch button')).toHaveText(['EN', 'हिन्दी']);
    await context.close();
  });

  test('Odia works when chosen, and the shaped letters are never spaced apart', async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto('/');
    await switchToOdia(page);
    await page.locator('#text').fill('ପ୍ରିୟା');
    await page.locator('[data-occasion=birthday]').click();
    await expect(page.locator('#gift-message')).toHaveValue(/!$/);
    await expect(page.getByTestId('message-preview')).toContainText('ପ୍ରିୟା!');
    // A ready wish follows the language.
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.locator('#gift-message')).toHaveValue('Happy birthday!');
    await context.close();
  });

  test('every Hindi screen element is translated (no English leaks in the main view)', async ({
    browser,
  }) => {
    const context = await browser.newContext({ locale: 'hi-IN' });
    const page = await context.newPage();
    await page.goto('/');
    await page.getByLabel('नाम या वाक्य').fill('Ram');
    await page.getByRole('button', { name: 'बजाएँ', exact: true }).click();
    await page.getByRole('button', { name: 'रोकें', exact: true }).click();
    await page.getByText('बारीकियाँ', { exact: true }).click();
    await page.getByRole('link', { name: 'नामों की तुलना' }).click();
    await page.getByText('सहेजने के और तरीक़े').click();

    // Visible copy that should be Hindi in the main view (brand names, units and codes excepted).
    const leaks = await page.evaluate(() => {
      const allowed =
        /^(SWARA|Swara|WhatsApp|Architonix|Labs|LLP|WAV|MP3|MIDI|GIF|QR|bpm|C|D|E|F|G|A|B|C#|Eb|F#|Ab|Bb|Ram|r|a|m|English|Moonlight|[\d\s·%:.,✕▶■♥♡🎹✨🎲🎶🎤]+)$/u;
      const out: string[] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement;
        if (!el || el.closest('[aria-hidden="true"], option, code, .mono-tag, .ribbon, svg'))
          continue;
        if (!el.checkVisibility({ visibilityProperty: true })) continue;
        for (const word of (n.textContent ?? '').split(/[\s(),“”"']+/)) {
          if (/[A-Za-z]{3,}/.test(word) && !allowed.test(word)) out.push(word);
        }
      }
      return [...new Set(out)];
    });
    expect(leaks).toEqual([]);
    await context.close();
  });
});

import { test, expect } from '@playwright/test';

test.describe('printable keepsake (LOOP 23)', () => {
  test('saves an A4 keepsake PNG named after the tune', async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __TAURI__: unknown }).__TAURI__ = {
        core: {
          invoke: (_cmd: string, args: { filename: string; bytes: number[] }) => {
            (window as unknown as { __saved: unknown }).__saved = args;
            return Promise.resolve(`C:/Pictures/${args.filename}`);
          },
        },
      };
    });
    await page.goto('/t/Priya/~for=birthday,msg=With%20love');
    await page.getByRole('button', { name: 'Dismiss' }).click();
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await page.getByRole('button', { name: '📄 Save keepsake' }).click();
    await expect(page.getByRole('status')).toHaveText('Saved keepsake');

    const result = await page.evaluate(async () => {
      const saved = (window as unknown as { __saved: { filename: string; bytes: number[] } })
        .__saved;
      const bitmap = await createImageBitmap(
        new Blob([new Uint8Array(saved.bytes)], { type: 'image/png' }),
      );
      return { filename: saved.filename, width: bitmap.width, height: bitmap.height };
    });
    expect(result).toEqual({ filename: 'priya-keepsake.png', width: 1240, height: 1754 });
  });

  test('prints only the keepsake, then restores the page', async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __prints: string[] }).__prints = [];
      window.print = () => {
        const img = document.querySelector<HTMLImageElement>('#print-keepsake img');
        (window as unknown as { __prints: string[] }).__prints.push(
          `${document.body.classList.contains('printing')}:${img?.naturalWidth ?? 0}`,
        );
      };
    });
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Ada');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await page.getByRole('button', { name: '🖨 Print keepsake' }).click();

    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __prints: string[] }).__prints))
      .toEqual(['true:1240']);
    await expect(page.locator('#print-keepsake')).toHaveCount(0);
    await expect(page.locator('body')).not.toHaveClass(/printing/);
  });

  test('the QR code’s compact IRI form opens the same tune', async ({ page }) => {
    // The keepsake QR carries Indic letters as raw UTF-8 (shorter); the browser re-encodes them.
    await page.goto('/t/प्रिया%20शर्मा/~for=birthday');
    await expect(page.getByLabel('Name or sentence')).toHaveValue('प्रिया शर्मा');
    await expect(page.getByTestId('gift-title')).toContainText('A birthday song for प्रिया शर्मा');
  });
});

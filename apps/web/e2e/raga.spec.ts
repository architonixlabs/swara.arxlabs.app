import { test, expect } from '@playwright/test';
import { changeSharedTune } from './helpers.js';

test.describe('ragas, sargam & twelve keys (LOOP 18)', () => {
  test('a raga vibe brings sitar, tanpura, tabla and sargam note names', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Ram');
    await page.getByRole('button', { name: /Raga dawn/ }).click();

    // Bhairav on C# (Sa = 61): r → 66 (Ma), a → 61 (Sa), m → 81 → 57 → clamped 69 (komal dha).
    await expect(page.getByTestId('note-names')).toBeVisible();
    await expect(page.getByTestId('note-names').locator('span')).toHaveText(['Ma', 'Sa', 'dha']);
    await expect(page.getByRole('button', { name: /^Hear a, Sa/ })).toBeVisible();

    await page.getByText('Fine-tune', { exact: true }).click();
    await expect(page.getByLabel('Mood')).toHaveValue('bhairav');
    await expect(page.getByLabel('Key')).toHaveValue('C#');
    await expect(page.getByLabel('Instrument')).toHaveValue('sitar');
    await expect(page.getByLabel('Note names')).toHaveValue('sargam');

    const kinds = await page.evaluate(() => {
      const events = window.__swara.currentScore().events;
      return {
        tanpura: events.some((e) => e.type === 'chord' && e.instrument === 'tanpura'),
        pad: events.some((e) => e.type === 'chord' && e.instrument === 'pad'),
        tabla: [...new Set(events.filter((e) => e.type === 'drum').map((e) => e.drum))].sort(),
      };
    });
    expect(kinds).toEqual({ tanpura: true, pad: false, tabla: ['ge', 'na', 'ti'] });

    // Switching back to Western notation relabels the line in letters.
    await page.getByLabel('Note names').selectOption('western');
    await expect(page.getByTestId('note-names').locator('span').first()).toHaveText('F#4');
  });

  test('every new voice renders audible audio without flat-topping in a full raga mix', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Ada Lovelace');
    await page.getByText('Fine-tune', { exact: true }).click();

    // Chords (tanpura) and drums (tabla) are on by default: the loudest raga arrangement.
    for (const [mood, instrument] of [
      ['yaman', 'sitar'],
      ['bhairav', 'bansuri'],
      ['malkauns', 'sitar'],
    ] as const) {
      await page.getByLabel('Mood').selectOption(mood);
      await page.getByLabel('Instrument').selectOption(instrument);
      const { clipped, rms } = await page.evaluate(async () => {
        const wav = await window.__swara.exportWav(window.__swara.currentScore());
        const pcm = new Int16Array(wav.buffer.slice(44, wav.byteLength - (wav.byteLength % 2)));
        let pinned = 0;
        let sum = 0;
        for (const v of pcm) {
          const x = Math.abs(v) / 32768;
          if (x >= 0.99) pinned++;
          sum += x * x;
        }
        return { clipped: pinned, rms: Math.sqrt(sum / pcm.length) };
      });
      expect(rms, `${mood}/${instrument} is audible`).toBeGreaterThan(0.01);
      expect(clipped, `${mood}/${instrument} samples pinned at full scale`).toBe(0);
    }
  });

  test('all twelve keys are offered and a chromatic key survives a share link', async ({
    page,
  }) => {
    await page.goto('/t/Ram/~scale=kafi,key=70,inst=bansuri');
    await changeSharedTune(page);
    await page.getByText('Fine-tune', { exact: true }).click();
    await expect(page.getByLabel('Key').locator('option')).toHaveText([
      'C',
      'C#',
      'D',
      'Eb',
      'E',
      'F',
      'F#',
      'G',
      'Ab',
      'A',
      'Bb',
      'B',
    ]);
    await expect(page.getByLabel('Key')).toHaveValue('Bb');
    await expect(page.getByLabel('Mood')).toHaveValue('kafi');
    await expect(page.getByLabel('Instrument')).toHaveValue('bansuri');
  });
});

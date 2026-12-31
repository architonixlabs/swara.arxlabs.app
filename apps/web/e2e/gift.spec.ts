import { test, expect } from '@playwright/test';
import { openMore } from './helpers.js';

test.describe('gifts, MIDI, alert tone & play-as-you-type (LOOP 19)', () => {
  test('an occasion and message travel in the link and greet the recipient', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Priya');
    await page.getByRole('button', { name: 'Birthday' }).click();

    // The occasion applies its vibe, which is one press away in "Change the sound".
    await page.getByText('Change the sound').click();
    await expect(page.getByRole('button', { name: 'Festival' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.getByLabel('Your wish').fill('With love, Ram');

    await expect(page).toHaveURL(/\/t\/Priya\/~.*for=birthday,arr=1,msg=With%20love%2C%20Ram/);
    const link = page.url();

    // The recipient opens the link: a gift landing, not the generic one.
    const recipient = await page.context().newPage();
    await recipient.goto(link);
    await expect(recipient.getByTestId('gift-title')).toHaveText('🎂 A birthday song for Priya');
    await expect(recipient.getByTestId('gift-message')).toHaveText('“With love, Ram”');
    await expect(recipient.getByRole('button', { name: 'Play', exact: true })).toBeFocused();
  });

  test('Save MIDI writes a Standard MIDI File named after the tune', async ({ page }) => {
    // A fake desktop bridge captures exactly what would be written to disk.
    await page.addInitScript(() => {
      (window as unknown as { __TAURI__: unknown }).__TAURI__ = {
        core: {
          invoke: (_cmd: string, args: { filename: string; bytes: number[] }) => {
            (window as unknown as { __saved: unknown }).__saved = args;
            return Promise.resolve(`C:/Music/${args.filename}`);
          },
        },
      };
    });
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('राम');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await openMore(page);
    await page.getByRole('button', { name: 'Save MIDI' }).click();

    await expect(page.getByRole('status')).toHaveText('Saved MIDI');
    const saved = await page.evaluate(
      () => (window as unknown as { __saved: { filename: string; bytes: number[] } }).__saved,
    );
    expect(saved.filename).toBe('ram.mid'); // Indic names use their phonetic spelling
    expect(saved.bytes.slice(0, 4)).toEqual([0x4d, 0x54, 0x68, 0x64]); // "MThd"
  });

  test('a 5-second alert tone renders to length', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Ada');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await expect(page.getByLabel('Ringtone length')).toContainText('5 s, alert');

    const seconds = await page.evaluate(async () => {
      const mp3 = await window.__swara.exportRingtone(window.__swara.currentScore(), 5);
      const ctx = new OfflineAudioContext(2, 44100, 44100);
      const buf = await ctx.decodeAudioData(mp3.slice().buffer);
      return buf.duration;
    });
    expect(seconds).toBeGreaterThan(4.5);
    expect(seconds).toBeLessThanOrEqual(5.5);
  });

  test('typing sounds play each new note', async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __vibes: number }).__vibes = 0;
      Object.defineProperty(navigator, 'vibrate', {
        configurable: true,
        value: () => {
          (window as unknown as { __vibes: number }).__vibes++;
          return true;
        },
      });
    });
    await page.goto('/');
    await page.getByText('Fine-tune', { exact: true }).click();
    await page.getByLabel('Haptics').check();

    const toggle = page.getByRole('button', { name: /Typing sounds/ });
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');

    // Each typed letter auditions (the haptic tick fires on the same path); a space does not.
    await page.getByLabel('Name or sentence').pressSequentially('Ra m');
    const vibes = await page.evaluate(() => (window as unknown as { __vibes: number }).__vibes);
    expect(vibes).toBe(3);
  });
});

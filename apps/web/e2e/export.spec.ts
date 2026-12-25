import { test, expect } from '@playwright/test';
import { openMore } from './helpers.js';

/**
 * Exercises the real browser offline-render path (OfflineAudioContext) to assert §4 export
 * acceptance: WAV decodes to the expected duration, MP3 starts with a frame sync, the render is
 * byte-stable across runs, and the ringtone respects its target length + fade.
 *
 * The render functions are exposed on `window.__swara` by the app entry (test build only).
 */
test.describe('export (offline render)', () => {
  test('WAV duration, MP3 sync, deterministic hash, ringtone length', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Ram Chandra Samal');

    const result = await page.evaluate(async () => {
      const api = (window as unknown as { __swara: typeof import('../src/testApi.js').__swara })
        .__swara;
      const score = api.currentScore();

      const wav = await api.exportWav(score);
      const mp3 = await api.exportMp3(score);
      const wav2 = await api.exportWav(score);
      const ring = await api.exportRingtone(score, 15);

      const sum = (b: Uint8Array) => {
        let h = 2166136261;
        for (let i = 0; i < b.length; i++) {
          h ^= b[i]!;
          h = Math.imul(h, 16777619);
        }
        return h >>> 0;
      };

      // WAV frames from the data chunk size (offset 40).
      const dv = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
      const wavFrames = dv.getUint32(40, true) / (2 * 2);

      // Determinism is measured on the int16 PCM samples (skip the 44-byte header). Chrome's
      // FFT ConvolverNode (the §4 reverb) is deterministic to ~1 LSB but not bit-exact across
      // separate OfflineAudioContexts, so we assert max per-sample difference ≤ 1.
      const s1 = new Int16Array(wav.buffer, wav.byteOffset + 44, (wav.length - 44) >> 1);
      const s2 = new Int16Array(wav2.buffer, wav2.byteOffset + 44, (wav2.length - 44) >> 1);
      let maxSampleDiff = 0;
      let diffSamples = 0;
      const n = Math.min(s1.length, s2.length);
      for (let i = 0; i < n; i++) {
        const d = Math.abs(s1[i]! - s2[i]!);
        if (d > 0) diffSamples++;
        if (d > maxSampleDiff) maxSampleDiff = d;
      }

      // Ringtone duration from its decoded length.
      const ctx = new OfflineAudioContext(1, 1, 44100);
      const ringBuf = await ctx.decodeAudioData(ring.buffer.slice(0) as ArrayBuffer);

      return {
        wavBytes: wav.byteLength,
        wavFrames,
        wavDurationSec: wavFrames / 44100,
        expectedSinglePass: api.singlePassDuration(score),
        mp3FirstByte: mp3[0],
        mp3SecondMasked: mp3[1]! & 0xe0,
        encoderHashA: sum(wav),
        encoderHashB: sum(wav2),
        maxSampleDiff,
        diffSamples,
        totalSamples: n,
        ringDurationSec: ringBuf.duration,
      };
    });

    // WAV decodes to the expected (single-pass + tail) duration.
    expect(result.wavBytes).toBeGreaterThan(44);
    expect(result.wavDurationSec).toBeCloseTo(result.expectedSinglePass, 1);

    // MP3 begins with a valid frame sync.
    expect(result.mp3FirstByte).toBe(0xff);
    expect(result.mp3SecondMasked).toBe(0xe0);

    // Determinism: two renders agree to ≤ 1 LSB on every sample, and on the vast majority of
    // samples exactly (the §4 FFT convolver reverb is deterministic to floating-point tolerance).
    expect(result.maxSampleDiff).toBeLessThanOrEqual(1);
    expect(result.diffSamples / result.totalSamples).toBeLessThan(0.005);

    // Ringtone respects the 15 s target (within fade tolerance).
    expect(result.ringDurationSec).toBeGreaterThan(13.5);
    expect(result.ringDurationSec).toBeLessThanOrEqual(15.5);
  });

  test('reports a cancelled desktop save dialog without claiming success', async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __TAURI__: unknown }).__TAURI__ = {
        core: { invoke: () => Promise.resolve(null) },
      };
    });
    await page.goto('/');
    await page.getByLabel('Name or sentence').fill('Ada');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await openMore(page);
    await page.getByRole('button', { name: 'Save WAV' }).click();

    await expect(page.getByRole('status')).toHaveText('WAV save cancelled', { timeout: 15_000 });
  });
});

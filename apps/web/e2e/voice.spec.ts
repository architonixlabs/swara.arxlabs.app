import { test, expect, type Page } from '@playwright/test';

/** The spoken wish (LOOP 28), with Chromium's pretend microphone, which beeps. */

const play = (page: Page) => page.getByRole('button', { name: 'Play', exact: true });
const stop = (page: Page) => page.getByRole('button', { name: 'Stop', exact: true });

test.use({
  permissions: ['microphone'],
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
  },
});

test('a spoken wish is recorded, heard with the tune, removable, and never in the link', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('[data-occasion=birthday]').click();
  await page.getByLabel('Name or sentence').fill('Priya');
  const link = page.url();
  await page.getByRole('button', { name: 'Add your voice' }).click();
  const stopRecording = page.getByRole('button', { name: /^Stop recording/ });
  await expect(stopRecording).toBeVisible();
  await page.waitForTimeout(1500);
  await stopRecording.click();
  await expect(
    page.locator('#voice-hint', { hasText: 'Your voice is in the video.' }),
  ).toBeVisible();
  expect(page.url()).toBe(link);
  await play(page).click();
  await expect(stop(page)).toBeVisible();
  await stop(page).click();
  await page.getByRole('button', { name: 'Remove my voice' }).click();
  await expect(page.getByRole('button', { name: 'Add your voice' })).toBeFocused();
});

test('a refused microphone says what to do', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException('no', 'NotAllowedError'));
  });
  await page.goto('/');
  await page.locator('[data-occasion=birthday]').click();
  await page.getByLabel('Name or sentence').fill('Priya');
  await page.getByRole('button', { name: 'Add your voice' }).click();
  await expect(page.getByRole('alert')).toContainText('Swara could not use the microphone.');
  await expect(page.getByRole('button', { name: 'Add your voice' })).toBeVisible();
});

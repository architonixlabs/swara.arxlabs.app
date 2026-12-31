import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { switchToOdia } from './helpers.js';

/** The checks agreed in docs/design/UX-REDESIGN-PLAN.md. */

const NAME = 'Name or sentence';
const play = (page: Page) => page.getByRole('button', { name: 'Play', exact: true });
const stop = (page: Page) => page.getByRole('button', { name: 'Stop', exact: true });
// The longest message a link can carry.
const GIFT = `/t/Riya/~for=birthday,msg=${encodeURIComponent('With love from all of us at home, '.repeat(9).slice(0, 80))}`;

async function choose(page: Page, lang: string): Promise<void> {
  if (lang === 'ଓଡ଼ିଆ') return switchToOdia(page);
  await page.locator(`.lang-switch [lang=${lang === 'हिन्दी' ? 'hi' : 'en'}]`).click();
}

async function box(page: Page, selector: string): Promise<{ top: number; bottom: number }> {
  return page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const { top, bottom } = el.getBoundingClientRect();
      return { top, bottom };
    });
}

/** How much of the flower is on screen, 0 to 1. */
async function flowerSeen(page: Page): Promise<number> {
  await expect
    .poll(
      () =>
        page.locator('.portrait-canvas').evaluate((el) => {
          const canvas = el as HTMLCanvasElement;
          const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
          const colours = new Set<number>();
          for (let i = 0; i < data.length; i += 40) {
            if (data[i + 3]! > 0)
              colours.add((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!);
          }
          return colours.size;
        }),
      { message: 'the flower is drawn, not blank' },
    )
    .toBeGreaterThan(8);
  const { top, bottom } = await box(page, '.flower-spot');
  const height = page.viewportSize()!.height;
  return Math.max(0, Math.min(height, bottom) - Math.max(0, top)) / (bottom - top);
}

const sidewaysScroll = (page: Page): Promise<number> =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function countPlays(page: Page): Promise<() => number> {
  let plays = 0;
  await page.route('**/api/**', (route) => {
    if (route.request().url().endsWith('/api/play')) plays++;
    return route.fulfill({ json: { visits: 1, plays: 1 } });
  });
  return () => plays;
}

test.describe('first screen', () => {
  for (const [width, height, share] of [
    [390, 844, 0.6],
    [393, 727, 0.6],
    [360, 640, 0.4],
    [1366, 768, 0.6],
    [195, 422, 0],
  ] as const) {
    test(`field, Play and the flower at ${width}x${height}, with nothing moving`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready.then(() => true));
      const empty = await box(page, '.input-row');
      expect(empty.bottom).toBeLessThanOrEqual(height);
      expect(await flowerSeen(page)).toBeGreaterThanOrEqual(share);

      await page.getByLabel(NAME).fill('Ada');
      const where = async (): Promise<unknown> => [
        await box(page, '.input-row'),
        await box(page, '.flower-spot'),
        await page.evaluate(() => scrollY),
      ];
      const typed = await where();
      expect(await box(page, '.input-row')).toEqual(empty);
      await play(page).click();
      await expect(stop(page)).toBeFocused();
      expect(await where()).toEqual(typed);
      await stop(page).click();
      await expect(play(page)).toBeFocused();
      expect(await where()).toEqual(typed);
    });

    test(`shared link at ${width}x${height}: greeting, Play and flower first`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(GIFT);
      await page.evaluate(() => document.fonts.ready.then(() => true));
      expect((await box(page, '.btn.play')).bottom).toBeLessThanOrEqual(height);
      expect(await flowerSeen(page)).toBeGreaterThanOrEqual(share);
      const flower = await box(page, '.flower-spot');
      await play(page).click();
      await expect(stop(page)).toBeVisible();
      expect(await box(page, '.flower-spot')).toEqual(flower);
      await stop(page).click();
      expect(await box(page, '.flower-spot')).toEqual(flower);
      if (share > 0) {
        expect((await box(page, '.your-turn .send-btn')).bottom).toBeLessThanOrEqual(height);
      }
    });
  }

  test('no sideways scroll at 320 px or at 200% zoom with everything open', async ({ page }) => {
    for (const [width, lang] of [
      [320, 'English'],
      [320, 'हिन्दी'],
      [320, 'ଓଡ଼ିଆ'],
      [195, 'English'],
      [195, 'हिन्दी'],
      [195, 'ଓଡ଼ିଆ'],
    ] as const) {
      await page.setViewportSize({ width, height: 640 });
      await page.goto('/');
      await choose(page, lang);
      await page.locator('#text').fill('Happy birthday dear Riya, may the year be full of music');
      await page.locator('#partner').fill('Aarav');
      await page.evaluate(() =>
        document.querySelectorAll('details').forEach((d) => (d.open = true)),
      );
      expect(await sidewaysScroll(page), `${width} ${lang}`).toBeLessThanOrEqual(0);
      const clipped = await page.evaluate(() =>
        [...document.querySelectorAll('button, summary, label, .hint, h2, h3, h4')]
          .filter((el) => !el.matches('.visually-hidden, .circuit-node'))
          .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1)
          .map((el) => el.textContent),
      );
      expect(clipped, `${width} ${lang}`).toEqual([]);
    }
  });

  test('every control has a 44 px touch area; note dots stay apart', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.getByLabel(NAME).fill('Ada Lovelace and friends');
    await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
    const small = await page.evaluate(() =>
      [...document.querySelectorAll('button, a[href], select, summary, input, .toggle label')]
        .filter((el) => !el.matches('.circuit-node, .toggle input') && el.checkVisibility())
        .map((el) => ({ el: el.outerHTML.slice(0, 80), h: el.getBoundingClientRect().height }))
        .filter(({ h }) => h < 44),
    );
    expect(small).toEqual([]);

    const dots = await page
      .locator('.circuit-node:visible')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().x + el.clientWidth / 2));
    expect(dots.length).toBeGreaterThan(3);
    dots.slice(1).forEach((x, i) => expect(x - dots[i]!).toBeGreaterThanOrEqual(24));
  });
});

test.describe('playing', () => {
  test('Play with nothing typed says what to do, beside the field', async ({ page }) => {
    await page.goto('/');
    await play(page).click();
    const input = page.getByLabel(NAME);
    await expect(input).toBeFocused();
    await expect(input).toHaveAccessibleDescription('Type a name first, then press Play.');
    await expect(page.getByRole('button', { name: 'Surprise me' })).toBeVisible();
    await input.fill('2026');
    await play(page).click();
    await expect(input).toHaveAccessibleDescription('Add some letters. They make the tune.');
    await input.fill('A');
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  test('is announced from start to end, and focus stays on Play', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel(NAME).fill('Al');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status')).toHaveText('Playing Al');
    await expect(stop(page)).toBeFocused();
    await expect(page.getByRole('status')).toHaveText('Finished. You can send or save it.', {
      timeout: 25_000,
    });
    await expect(play(page)).toBeFocused();
  });

  test('Escape stops the music, also in Compare', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel(NAME).fill('Ada');
    await page.keyboard.press('Enter');
    await expect(stop(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(play(page)).toBeVisible();

    await page.getByRole('link', { name: 'Compare names' }).click();
    await page.getByLabel('Name 1 to compare').fill('Aarav');
    await page.getByRole('button', { name: 'Play Aarav' }).click();
    const bar = page.getByRole('region', { name: 'Player' });
    await expect(bar).toContainText('Aarav');
    await page.keyboard.press('Escape');
    await expect(page.locator('.compare-list li.is-playing')).toHaveCount(0);
  });

  test('ten tempo steps restart once and never count as plays', async ({ page }) => {
    const plays = await countPlays(page);
    // Every start builds one reverb, so this counts real restarts.
    await page.addInitScript(() => {
      const counted = window as unknown as { starts: number };
      counted.starts = 0;
      const original = BaseAudioContext.prototype.createConvolver;
      BaseAudioContext.prototype.createConvolver = function (this: BaseAudioContext) {
        counted.starts++;
        return original.call(this);
      };
    });
    const starts = (): Promise<number> =>
      page.evaluate(() => (window as unknown as { starts: number }).starts);
    await page.goto('/');
    await page.getByLabel(NAME).fill('Ada Lovelace');
    await page.getByText('Fine-tune', { exact: true }).click();
    await play(page).click();
    await expect(stop(page)).toBeVisible();
    await page.getByLabel(/Tempo/).focus();
    expect(await starts()).toBe(1);
    for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(700);
    await expect(stop(page)).toBeVisible();
    expect(await starts()).toBe(2);
    expect(plays()).toBe(1);
  });

  test('the small Play bar appears only while Play is out of sight', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await page.goto('/');
    const bar = page.getByRole('region', { name: 'Player' });
    await page.getByLabel(NAME).fill('Ada');
    await expect(bar).toHaveCount(0);
    await page.getByRole('button', { name: 'Evening flute' }).click();
    await expect(bar).toBeVisible();

    // It hides while typing, and hands keyboard focus back when it goes.
    await page.getByLabel('Add someone for a duet').focus();
    await expect(bar).toHaveCount(0);
    await page.locator('.fine-tune > summary').focus();
    await bar.getByRole('button', { name: 'Play Ada' }).focus();
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(bar).toHaveCount(0);
    await expect(play(page)).toBeFocused();

    // It never covers the end of the page.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(bar).toBeVisible();
    const privacy = await box(page, '.foot a');
    expect(privacy.bottom).toBeLessThanOrEqual((await box(page, '.mini-bar')).top);
  });

  test('a long note line pages with buttons and by arrow key', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.getByLabel(NAME).fill('Every name becomes a melody');
    const first = page.locator('.circuit-node').first();
    const last = page.locator('.circuit-node').last();
    await expect(last).toBeHidden();
    await page.getByRole('button', { name: 'Later notes' }).click();
    await expect(first).toBeHidden();
    await page.getByRole('button', { name: 'Earlier notes' }).click();
    await first.focus();
    await page.keyboard.press('End');
    await expect(last).toBeFocused();
    await expect(last).toBeInViewport();
  });
});

test.describe('sending', () => {
  test('Send is within seven tab stops of Play and carries the words and the link', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByLabel(NAME).fill('Riya');
    await page.getByRole('button', { name: 'Birthday', exact: true }).click();
    await play(page).focus();
    // Four stops: "Just a tune", the wish, the sender's name, then Send.
    for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
    const send = page.getByRole('link', { name: 'Send on WhatsApp' });
    await expect(send).toBeFocused();
    const href = new URL((await send.getAttribute('href'))!);
    expect(href.origin).toMatch(/whatsapp\.com$|wa\.me$/);
    expect(href.searchParams.get('text')).toMatch(
      /^Happy birthday, Riya! I made this tune from your name\.\s+http.*\/t\/Riya\/~.*for=birthday,arr=1/,
    );
  });

  test('a phone gets its own share sheet', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { Capacitor: unknown; __shared: unknown };
      w.Capacitor = {
        getPlatform: () => 'android',
        Plugins: {
          Share: {
            share: (o: unknown) => {
              w.__shared = o;
              return Promise.resolve({});
            },
          },
        },
      };
    });
    await page.goto('/');
    await page.getByLabel(NAME).fill('Riya');
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect
      .poll(() =>
        page.evaluate(() => JSON.stringify((window as unknown as { __shared: unknown }).__shared)),
      )
      .toContain('https://swara.arxlabs.app/t/Riya');
  });

  test('Surprise me and Random name can be undone; an occasion can give the sound back', async ({
    page,
  }) => {
    await page.goto('/');
    const input = page.getByLabel(NAME);
    await input.fill('Priya');
    await page.getByRole('button', { name: 'Surprise me' }).click();
    await expect(input).not.toHaveValue('Priya');
    await page.getByRole('button', { name: /^Undo/ }).click();
    await expect(input).toHaveValue('Priya');
    await expect(page.getByRole('button', { name: 'Surprise me' })).toBeFocused();

    await page.getByText('Fine-tune', { exact: true }).click();
    await page.getByLabel('Mood').selectOption('blues');
    await page.getByRole('button', { name: 'More occasions' }).click();
    await page.getByRole('button', { name: 'Diwali', exact: true }).click();
    await page.getByText('Change the sound').click();
    await page.getByText('Fine-tune', { exact: true }).click();
    await expect(page.getByLabel('Mood')).not.toHaveValue('blues');
    await page.getByRole('button', { name: 'Undo, bring back my sound' }).click();
    await expect(page.getByLabel('Mood')).toHaveValue('blues');
  });
});

test.describe('opened from a shared link', () => {
  for (const [button, id] of [
    ['Make one with your name', 'text'],
    ['Change this tune', 'sound-title'],
  ] as const) {
    test(`“${button}” moves to the right place`, async ({ page }) => {
      await page.goto('/t/Riya/~inst=bells,for=birthday,msg=Hi');
      await play(page).click();
      await stop(page).click();
      await page.getByRole('button', { name: button }).click();
      await expect(page.locator(`#${id}`)).toBeFocused();
      const mine = id === 'text';
      await expect(page.getByLabel(NAME)).toHaveValue(mine ? '' : 'Riya');
      if (mine) {
        // A fresh start: neither their sound nor their wish comes along.
        await expect(page.getByRole('button', { name: 'Swara classic' })).toHaveAttribute(
          'aria-pressed',
          'true',
        );
        await page.getByLabel(NAME).fill('Asha');
        await expect(page).toHaveURL(/\/t\/Asha$/);
      }
    });
  }

  test('the maker keeps the full page on reload; others get the greeting', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel(NAME).fill('Riya');
    await expect(page).toHaveURL(/\/t\/Riya$/);
    await page.reload();
    await expect(page.getByLabel(NAME)).toHaveValue('Riya');

    const other = await page.context().newPage();
    await other.goto(page.url());
    await expect(other.getByRole('region', { name: 'Shared tune' })).toContainText(
      'Hear Riya as a tune',
    );
    await other.reload();
    await expect(other.getByRole('region', { name: 'Shared tune' })).toBeVisible();
  });
});

test('no axe violations while playing, finished, and with everything open', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByLabel(NAME).fill('Priya');
  const check = async (state: string): Promise<void> => {
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze();
    expect(
      violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
      state,
    ).toEqual([]);
  };
  await play(page).click();
  await check('playing');
  await stop(page).click();
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
  await page.getByRole('button', { name: 'Save to My tunes' }).click();
  await check('everything open');
  await page.getByRole('button', { name: 'हिन्दी' }).click();
  await check('Hindi');
  await switchToOdia(page);
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
  await check('Odia');
});

test.describe('when things go wrong', () => {
  for (const [what, breakIt] of [
    [
      'sound cannot start',
      () => {
        window.AudioContext = class {
          constructor() {
            throw new Error('no audio');
          }
        } as unknown as typeof AudioContext;
      },
    ],
    [
      'sound never answers',
      () => {
        Object.defineProperty(AudioContext.prototype, 'state', { get: () => 'suspended' });
        AudioContext.prototype.resume = () => new Promise<void>(() => {});
      },
    ],
  ] as const) {
    test(`a shared link still offers the next steps if ${what}`, async ({ page }) => {
      await page.addInitScript(breakIt);
      await page.goto('/t/Riya');
      await play(page).click();
      await expect(page.getByRole('alert')).toBeVisible({ timeout: 8000 });
      await expect(play(page)).toBeEnabled();
      await page.getByRole('button', { name: 'Make one with your name' }).click();
      await expect(page.getByLabel(NAME)).toBeFocused();
    });
  }

  test('a text cut through an emoji still opens', async ({ page }) => {
    const wish = `${'x'.repeat(79)}😀 more`;
    for (const path of [
      `/share?text=${encodeURIComponent(`${'a'.repeat(119)}😀 more`)}`,
      `/t/${encodeURIComponent(`${'a'.repeat(119)}😀 more`)}`,
      `/t/Riya/~for=birthday,msg=${encodeURIComponent(wish)}`,
    ]) {
      await page.goto(path);
      await expect(play(page)).toBeVisible();
    }
  });

  test('saving says so when the browser refuses to store', async ({ page }) => {
    await page.addInitScript(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('blocked', 'SecurityError');
      };
    });
    await page.goto('/');
    await page.getByLabel(NAME).fill('Riya');
    await page.getByRole('button', { name: 'Save to My tunes' }).click();
    await expect(page.getByRole('status')).toContainText('This browser would not save it');
    await expect(page.getByRole('button', { name: 'Save to My tunes' })).toBeVisible();
  });
});

test('a looping shared tune offers the next steps after one pass', async ({ page }) => {
  await page.goto('/t/Al/~loop=1');
  await play(page).click();
  await expect(page.getByRole('button', { name: 'Make one with your name' })).toBeVisible({
    timeout: 20_000,
  });
  await expect(stop(page)).toBeVisible();
});

test('adding a name to a duet link replaces the second name', async ({ page }) => {
  await page.goto('/t/Riya/Aarav');
  await play(page).click();
  await stop(page).click();
  await page.getByRole('button', { name: 'Add my name as a duet' }).click();
  await page.keyboard.type('Asha');
  await expect(page).toHaveURL(/\/t\/Riya\/Asha$/);
});

test('typed words can be brought back even after choosing an occasion', async ({ page }) => {
  await page.goto('/');
  const input = page.getByLabel(NAME);
  await input.fill('Priya');
  await page.getByRole('button', { name: 'Random name' }).click();
  await expect(page.getByRole('status')).toContainText(await input.inputValue());
  await page.getByRole('button', { name: 'More occasions' }).click();
  await page.getByRole('button', { name: 'Diwali', exact: true }).click();
  await page.getByRole('button', { name: /^Undo/ }).click();
  await expect(input).toHaveValue('Priya');
});

test('a name fits in the field at 200% zoom, in every language', async ({ page }) => {
  await page.setViewportSize({ width: 195, height: 422 });
  await page.goto('/');
  for (const lang of ['EN', 'हिन्दी', 'ଓଡ଼ିଆ']) {
    await choose(page, lang);
    const input = page.locator('#text');
    await input.fill('Priyanka');
    expect(await input.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect((await box(page, '.input-row')).bottom).toBeLessThanOrEqual(422);
  }
});

test('the small Play bar never hides the control that gets focus', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto('/');
  await page.getByLabel(NAME).fill('Riya');
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
  await page.locator('#compare-0').fill('Riya');
  await page.locator('#compare-1').fill('Meera');
  await page.locator('#compare-3').focus();
  await page.keyboard.press('Tab');
  const all = page.getByRole('button', { name: 'Listen to all' });
  await expect(all).toBeFocused();
  await expect(page.locator('.mini-bar')).toBeVisible();
  expect((await box(page, '.compare .btn:focus')).bottom).toBeLessThanOrEqual(
    (await box(page, '.mini-bar')).top,
  );
});

test('saving a first tune does not move the page on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  for (const lang of ['EN', 'हिन्दी', 'ଓଡ଼ିଆ']) {
    await page.goto('/');
    await page.evaluate(() => localStorage.removeItem('swara.library.v1'));
    await page.reload();
    await choose(page, lang);
    await page.locator('#text').fill('Riya');
    const top = (): Promise<number> =>
      page.locator('#text').evaluate((el) => el.getBoundingClientRect().top + scrollY);
    const before = await top();
    await page.locator('.send-grid button').nth(1).click();
    await expect(page.locator('.page-nav.has-tunes')).toBeVisible();
    expect(await top()).toBe(before);
  }
});

test.describe('ringtone help in an Android browser', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36',
  });
  test('gives steps for this phone only', async ({ page }) => {
    await page.goto('/t/Riya');
    await play(page).click();
    await stop(page).click();
    await page.getByRole('button', { name: 'Change this tune' }).click();
    await page.getByRole('button', { name: 'How to set it' }).click();
    await expect(page.getByRole('dialog')).toContainText('Open Settings');
    await expect(page.getByRole('dialog')).not.toContainText(/iPhone|Transfer/);
  });
});

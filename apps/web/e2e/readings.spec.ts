import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const NAME = 'Name or sentence';
const play = (page: Page) => page.getByRole('button', { name: 'Play', exact: true });
const stop = (page: Page) => page.getByRole('button', { name: 'Stop', exact: true });
const heard = async (page: Page): Promise<void> => {
  await play(page).click();
  await stop(page).click();
};
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

/** A phone app shell whose share menu records what it was given. */
async function fakePhone(page: Page): Promise<void> {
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
}
const shared = (page: Page): Promise<{ text?: string; url?: string }> =>
  page.evaluate(
    () => (window as unknown as { __shared: { text?: string; url?: string } }).__shared,
  );

test.describe('tune shape and duet fit (LOOP 27)', () => {
  test('a name gets its shape, with the facts and the note that it depends on the sound', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByTestId('reading')).toHaveCount(0);
    await page.getByLabel(NAME).fill('Priya');
    const reading = page.getByRole('group', { name: 'About this tune' });
    await expect(reading).toContainText('Climber');
    await expect(reading).toContainText(
      'It keeps rising. 5 notes, ending 12 piano keys higher than it starts.',
    );
    await expect(reading).toContainText('This changes with the sound you choose.');
    // Two letters are too few to have a shape.
    await page.getByLabel(NAME).fill('Om');
    await expect(page.getByTestId('reading')).toHaveCount(0);
  });

  test('the message says the shape, and the sender can leave it out', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel(NAME).fill('Priya');
    const preview = page.getByTestId('message-preview');
    await expect(preview).toHaveText(
      'This will be sent: “Priya’s tune is a Climber. What is yours?”',
    );
    // The message is read before the button that sends it.
    const order = await page.evaluate(() => {
      const preview = document.querySelector('[data-testid="message-preview"]')!;
      const send = document.querySelector('.send .send-btn')!;
      return preview.compareDocumentPosition(send) & Node.DOCUMENT_POSITION_FOLLOWING;
    });
    expect(order).toBeTruthy();
    const send = page.getByRole('link', { name: 'Send on WhatsApp' });
    expect(new URL((await send.getAttribute('href'))!).searchParams.get('text')).toMatch(
      /^Priya’s tune is a Climber\. What is yours\? http.*\/t\/Priya$/,
    );
    await page.getByLabel('Include the line about the tune').uncheck();
    await expect(preview).toHaveText('This will be sent: “Hear Priya as a tune”');
    expect(new URL((await send.getAttribute('href'))!).searchParams.get('text')).toMatch(
      /^Hear Priya as a tune http/,
    );
  });

  test('a duet is counted beat by beat, the same whichever name is first', async ({ page }) => {
    const counts = async (first: string, second: string): Promise<string> => {
      await page.goto('/');
      await page.getByLabel(NAME).fill(first);
      await page.getByLabel('Add someone for a duet').fill(second);
      const text = await page.getByTestId('reading').innerText();
      return /blend on \d+ of \d+ beats/.exec(text)![0];
    };
    const one = await counts('Rohan', 'Ananya');
    expect(await counts('Ananya', 'Rohan')).toBe(one);
    await expect(page.getByTestId('reading')).toContainText(
      'Ananya’s tune: Leaper. Rohan’s tune: Leaper.',
    );
    await expect(page.getByTestId('message-preview')).toContainText(`Ananya × Rohan: `);
    await expect(page.getByTestId('message-preview')).toContainText(one);
  });

  test('a name sung with itself is a smooth blend on every beat', async ({ page }) => {
    await page.goto('/t/Ananya/Ananya');
    const text = await page.getByTestId('reading').innerText();
    const [, agree, total] = /blend on (\d+) of (\d+) beats/.exec(text)!;
    expect(agree).toBe(total);
    await expect(page.getByTestId('reading')).toContainText('Smooth blend');
  });
});

test.describe('sender name and replies (LOOP 27)', () => {
  test('the sender name goes in the link, is remembered, and stays out of My tunes', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByLabel(NAME).fill('Priya');
    await page.getByRole('button', { name: 'Save to My tunes' }).click();
    await page.getByLabel('From (optional)').fill('Ram');
    await expect(page).toHaveURL(/\/t\/Priya\/~from=Ram$/);
    // The same tune: saving it did not depend on who sends it.
    await expect(page.getByRole('button', { name: 'Saved in My tunes' })).toBeVisible();
    await page.goto('/');
    await page.getByLabel(NAME).fill('Asha');
    await expect(page.getByLabel('From (optional)')).toHaveValue('Ram');
    await expect(page).toHaveURL(/\/t\/Asha\/~from=Ram$/);
  });

  test('a recipient sees who sent it and answers with a duet in one step', async ({ page }) => {
    await fakePhone(page);
    await page.goto('/t/Priya/~from=Ram');
    await expect(page.getByTestId('sent-by')).toHaveText('From Ram');
    await heard(page);
    // The tune is Priya's own name, so one button plays it with the sender's: nothing to type.
    await page.getByRole('button', { name: 'Play Priya + Ram together' }).click();
    await expect(page.getByRole('heading', { name: 'Hear Priya × Ram as a tune' })).toBeVisible();
    await expect(page).toHaveURL(/\/t\/Priya\/Ram$/);
    const back = page.getByRole('button', { name: 'Send it to Ram' });
    await expect(back).toBeFocused();
    await expect(page.getByTestId('reading')).toContainText(/blend on \d+ of \d+ beats/);
    // She is told that nothing goes anywhere yet, and what the message will say.
    await expect(page.locator('#reply-hint')).toContainText('Nothing is sent until you choose.');
    await expect(page.locator('#reply-hint')).toContainText('This will be sent: “Priya × Ram: ');
    await stop(page).click();
    await back.click();
    await expect.poll(() => shared(page)).toBeTruthy();
    const sent = await shared(page);
    expect(sent.text).toMatch(/^Priya × Ram: .*blend on \d+ of \d+ beats\.$/);
    expect(sent.url).toMatch(/\/t\/Priya\/Ram$/);
  });

  test('a wrong name is changed on the same screen', async ({ page }) => {
    await page.goto('/t/Priya/~from=Ram');
    await heard(page);
    await page.getByRole('button', { name: 'Use another name' }).click();
    const box = page.getByLabel('Add a name to play with Priya');
    await expect(box).toBeFocused();
    await box.fill('Asha');
    await box.press('Enter');
    // The name she added may be anyone's, so the link does not sign it as hers.
    await expect(page).toHaveURL(/\/t\/Priya\/Asha$/);
    await stop(page).click();
    await page.getByRole('button', { name: 'Change the name' }).click();
    await expect(box).toBeFocused();
    await expect(page).toHaveURL(/\/t\/Priya\/~from=Ram$/);
    await expect(page.getByTestId('sent-by')).toHaveText('From Ram');
    // The tune's own name again is no duet, and the one-button way is still there.
    await box.fill('priya');
    await box.press('Enter');
    await expect(page.getByRole('alert')).toHaveText('Type a name other than Priya.');
    await page.getByRole('button', { name: 'Play with Ram instead' }).click();
    await expect(page.getByRole('button', { name: 'Play Priya + Ram together' })).toBeFocused();
  });

  test('a sender who sent their own name is answered with the recipient’s', async ({ page }) => {
    await page.goto('/t/Ram/~from=Ram');
    await heard(page);
    const box = page.getByLabel('Add a name to play with Ram');
    await expect(box).toHaveValue('');
    await page.getByRole('button', { name: 'Play them together' }).click();
    await expect(page.getByRole('alert')).toHaveText('Type a name first.');
    await expect(box).toBeFocused();
    await box.fill('Priya');
    await box.press('Enter');
    await expect(page).toHaveURL(/\/t\/Ram\/Priya$/);
    await expect(page.getByRole('link', { name: 'Send it to Ram' })).toBeVisible();
    await stop(page).click();
    // It is their tune now: a reload shows the whole page, signed by nobody until they say who.
    await page.reload();
    await expect(page.getByLabel(NAME)).toHaveValue('Ram');
    await expect(page.getByLabel('From (optional)')).toHaveValue('');
  });

  test('without a share menu the answer is a real WhatsApp link, as Send is', async ({ page }) => {
    await page.goto('/t/Priya/~from=Ram');
    await heard(page);
    await page.getByRole('button', { name: 'Play Priya + Ram together' }).click();
    const back = page.getByRole('link', { name: 'Send it to Ram' });
    await expect(back).toBeFocused();
    await stop(page).click();
    const href = new URL((await back.getAttribute('href'))!);
    expect(href.origin).toMatch(/whatsapp\.com$|wa\.me$/);
    expect(href.searchParams.get('text')).toMatch(/^Priya × Ram: .* http.*\/t\/Priya\/Ram$/);
    await expect(page.locator('#reply-hint')).toContainText(
      'WhatsApp opens. Nothing is sent until you press send there.',
    );
  });

  test('a link without a sender still lets the recipient add their name and send', async ({
    page,
  }) => {
    await page.goto('/t/Riya');
    await expect(page.getByTestId('sent-by')).toHaveCount(0);
    await heard(page);
    await page.getByLabel('Add a name to play with Riya').fill('Aarav');
    await page.getByRole('button', { name: 'Play them together' }).click();
    await expect(page.getByRole('link', { name: 'Send this duet' })).toBeFocused();
    await stop(page).click();
  });

  test('a duet link keeps “Add my name as a duet”; leaving drops the sender’s name', async ({
    page,
  }) => {
    await page.goto('/t/Riya/Aarav/~from=Ram');
    await heard(page);
    await expect(page.getByRole('button', { name: /together$/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Add my name as a duet' }).click();
    await expect(page.locator('#partner')).toBeFocused();
    await expect(page.getByLabel('From (optional)')).toHaveValue('');
    await expect(page).toHaveURL(/\/t\/Riya\/Aarav$/);
  });

  test('the recipient screen passes the accessibility scan before and after the answer', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/t/Priya/~from=Ram');
    await heard(page);
    expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
    await page.getByRole('button', { name: 'Play Priya + Ram together' }).click();
    await stop(page).click();
    expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
  });

  test('nothing is cut off or scrolls sideways for a recipient on a small phone', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/t/Venkatesh%20Subramaniam/~from=Christopher%20Alexander');
    await heard(page);
    await page.getByRole('button', { name: /together$/ }).click();
    await stop(page).click();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
    const cut = await page.evaluate(() => {
      const stage = document.querySelector('.stage')!.getBoundingClientRect();
      const words = document.querySelector('.reading')!.getBoundingClientRect();
      return words.bottom - stage.bottom;
    });
    expect(cut).toBeLessThanOrEqual(0);
  });
});

test.describe('zoom and screen readers (LOOP 27)', () => {
  const sideways = (page: Page): Promise<number> =>
    page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

  test('at 200% zoom the reply box and its button stay on screen, in both languages', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 195, height: 640 });
    for (const lang of ['English', 'हिन्दी']) {
      await page.goto('/t/Ram/~from=Ram');
      await heard(page);
      await page.getByRole('button', { name: lang }).click();
      expect(await sideways(page), lang).toBeLessThanOrEqual(0);
      const button = await page.locator('.reply .send-btn').boundingBox();
      expect(button!.x + button!.width, lang).toBeLessThanOrEqual(195);
    }
  });

  test('a long ready wish wraps and never widens the page', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-06-15T10:00:00'));
    for (const width of [390, 320, 195]) {
      await page.setViewportSize({ width, height: 640 });
      await page.goto('/');
      await page.getByLabel(NAME).fill('Priya');
      await page.getByText('Special day? Add a wish').click();
      await page.getByRole('button', { name: 'Wedding', exact: true }).click();
      await expect(page.getByRole('button', { name: /^Use “Wishing you both/ })).toBeVisible();
      expect(await sideways(page), `${width}`).toBeLessThanOrEqual(0);
      const overrun = await page.evaluate(() => {
        const wish = document.querySelector('.use-wish')!.getBoundingClientRect();
        const panel = document.querySelector('.gift')!.getBoundingClientRect();
        return wish.right - panel.right;
      });
      expect(overrun, `${width}`).toBeLessThanOrEqual(0);
    }
  });

  test('the answer is announced with both names, and stopping says it is their turn', async ({
    page,
  }) => {
    await page.goto('/t/Priya/~from=Ram');
    await play(page).click();
    await stop(page).click();
    await expect(page.getByRole('status')).toHaveText('Your turn');
    await page.getByRole('button', { name: 'Play Priya + Ram together' }).click();
    await expect(page.getByRole('status')).toHaveText(
      /^Playing Priya × Ram\. .+ The two tunes blend on \d+ of \d+ beats\.$/,
    );
    await stop(page).click();
  });

  test('a new sound says the new shape; typing does not', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel(NAME).fill('Priya');
    await expect(page.getByRole('status')).toHaveText('');
    const before = await page.locator('.reading-title').innerText();
    await page.getByRole('button', { name: 'Raga dawn' }).click();
    const after = await page.locator('.reading-title').innerText();
    expect(after).not.toBe(before);
    await expect(page.getByRole('status')).toHaveText(`About this tune: ${after}`);
  });
});

test.describe('occasions and sending the video (LOOP 27)', () => {
  test('six occasions show, the rest open, and a ready wish can be used', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-06-15T10:00:00'));
    await page.goto('/');
    await page.getByLabel(NAME).fill('Priya');
    await page.getByText('Special day? Add a wish').click();
    const chips = page.getByRole('group', { name: 'Occasion' }).getByRole('button');
    await expect(chips).toHaveCount(7); // six occasions and "More occasions"
    await expect(chips.first()).toHaveText(/Birthday/);
    await page.getByRole('button', { name: 'More occasions' }).click();
    await expect(chips).toHaveCount(23);
    await page.getByRole('button', { name: 'Good night', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Night raga' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // The toggle keeps its name; its state says whether the rest are open.
    const more = page.getByRole('button', { name: 'More occasions' });
    await expect(more).toHaveAttribute('aria-expanded', 'true');
    await more.click();
    await expect(more).toHaveAttribute('aria-expanded', 'false');
    // The chosen one stays in view.
    await expect(chips).toHaveCount(8);
    await page.getByRole('button', { name: 'Use “Good night, sleep well.”' }).click();
    await expect(page.getByLabel('Your wish')).toHaveValue('Good night, sleep well.');
    await expect(page.getByLabel('Your wish')).toBeFocused();
    await expect(page).toHaveURL(/for=goodnight,msg=Good%20night%2C%20sleep%20well\./);
  });

  test('New Year leads the occasions in its season', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-28T10:00:00'));
    await page.goto('/');
    await page.getByLabel(NAME).fill('Priya');
    await page.getByText('Special day? Add a wish').click();
    const chips = page.getByRole('group', { name: 'Occasion' }).getByRole('button');
    await expect(chips.first()).toHaveText(/New Year/);
    await chips.first().click();
    await expect(page.getByRole('heading', { name: 'A New Year song for Priya' })).toBeVisible();
    const recipient = await page.context().newPage();
    await recipient.goto(page.url());
    await expect(recipient.getByTestId('gift-title')).toHaveText('🎆 A New Year song for Priya');
  });

  test('where a file can be shared, the video is sent, not only saved', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel(NAME).fill('Priya');
    await expect(page.getByRole('button', { name: 'Save video' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send video' })).toHaveCount(0);

    const phone = await page.context().newPage();
    await fakePhone(phone);
    await phone.goto('/');
    await phone.getByLabel(NAME).fill('Priya');
    await expect(phone.getByRole('button', { name: 'Send video' })).toBeVisible();
    await expect(phone.getByRole('button', { name: 'Save video' })).toHaveCount(0);
  });

  test('a duet keepsake draws both names', async ({ page }) => {
    await page.goto('/t/Rohan/Ananya');
    await heard(page);
    await page.getByRole('button', { name: 'Add my name as a duet' }).click();
    const sizes = await page.evaluate(async () => {
      const solo = await window.__swara.keepsakeOfCurrent(false);
      const duet = await window.__swara.keepsakeOfCurrent(true);
      const same = solo.length === duet.length && solo.every((byte, i) => byte === duet[i]);
      return { solo: solo.length, duet: duet.length, same };
    });
    expect(sizes.same).toBe(false);
    // A second note line and a second staff are more ink.
    expect(sizes.duet).toBeGreaterThan(sizes.solo);
  });
});

test.describe('sign-off fixes (LOOP 27)', () => {
  test('a climber with dips is not said to keep rising', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel(NAME).fill('Subramanian');
    const reading = page.getByTestId('reading');
    await expect(reading).toContainText('Climber');
    await expect(reading).toContainText('It rises overall, with dips on the way.');
    await expect(reading).not.toContainText('It keeps rising.');
  });

  test('a duet that blends on few beats gets kind words and no count, here and for the recipient', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByLabel(NAME).fill('Isha');
    await page.getByLabel('Add someone for a duet').fill('Dev');
    const reading = page.getByTestId('reading');
    await expect(reading).toContainText('meet on some beats and go their own way on others');
    await expect(reading).not.toContainText(/\d+ of \d+ beats/);
    await expect(page.getByTestId('message-preview')).not.toContainText(/\d+ of \d+/);
    await page.goto('/t/Isha/Dev/~from=Isha');
    await expect(page.getByTestId('reading')).not.toContainText(/\d+ of \d+ beats/);
  });

  test('choosing an occasion from the longer list keeps keyboard focus on it', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-06-15T10:00:00'));
    await page.goto('/');
    await page.getByLabel(NAME).fill('Asha');
    await page.getByText('Special day? Add a wish').click();
    await page.getByRole('button', { name: 'More occasions' }).click();
    const chip = page.getByRole('button', { name: 'Good night', exact: true });
    await chip.focus();
    await page.keyboard.press('Space');
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    await expect(chip).toBeFocused();
    await page.keyboard.press('Space');
    await expect(chip).toHaveAttribute('aria-pressed', 'false');
    await expect(chip).toBeFocused();
    // Un-chosen with the list closed, the chip goes: focus lands on "More occasions".
    await page.keyboard.press('Space');
    const more = page.getByRole('button', { name: 'More occasions' });
    await more.click();
    await chip.focus();
    await page.keyboard.press('Enter');
    await expect(chip).toHaveCount(0);
    await expect(more).toBeFocused();
  });

  test('an untouched ready wish follows the occasion; a written one stays', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-06-15T10:00:00'));
    await page.goto('/');
    await page.getByLabel(NAME).fill('Priya');
    await page.getByText('Special day? Add a wish').click();
    await page.getByRole('button', { name: 'More occasions' }).click();
    const wish = page.getByLabel('Your wish');
    await page.getByRole('button', { name: 'Good night', exact: true }).click();
    await page.getByRole('button', { name: 'Use “Good night, sleep well.”' }).click();
    await page.getByRole('button', { name: 'Best friend', exact: true }).click();
    await expect(wish).toHaveValue('For my best friend.');
    // The note under the preview says where the wish will be seen.
    await expect(page.getByTestId('preview-inside')).toBeVisible();
    await wish.fill('See you on Sunday');
    await page.getByRole('button', { name: 'Good night', exact: true }).click();
    await expect(wish).toHaveValue('See you on Sunday');
  });

  test('the sender’s wish does not travel back with the answer', async ({ page }) => {
    await page.goto('/t/Priya/~from=Ram,for=birthday,msg=Happy%20birthday');
    await expect(page.getByTestId('gift-message')).toContainText('Happy birthday');
    await heard(page);
    await page.getByRole('button', { name: 'Play Priya + Ram together' }).click();
    await expect(page).toHaveURL(/\/t\/Priya\/Ram/);
    await expect(page).not.toHaveURL(/msg=/);
  });
});

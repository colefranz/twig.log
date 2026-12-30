import { expect, test, type Page } from '@playwright/test';
import { mockAi } from './ai';
import { seed } from './seed';

const catalogItem = {
  name: 'Oats',
  calories: 300,
  protein: 10,
  carbs: 54,
  isFavorite: true,
};

async function logOats(page: Page) {
  await page.getByRole('button', { name: /Oats · 300/ }).click();
  await page.getByRole('button', { name: 'Log food' }).click();
}

test('dismisses a logged item toast with its close button', async ({
  page,
}) => {
  await seed(page, { catalogItems: [catalogItem] });
  await logOats(page);

  const toast = page.getByRole('status', { name: 'Logged: Oats' });

  await expect(toast).toBeVisible();
  await expect(toast.locator('[data-testid="AutoAwesomeIcon"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Dismiss Oats' }).click();
  await expect(toast).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Edit Oats' })).toBeVisible();
});

test('dismisses a logged item toast with a swipe', async ({ page }) => {
  await seed(page, { catalogItems: [catalogItem] });
  await logOats(page);

  const toast = page.getByRole('status', { name: 'Logged: Oats' });
  await expect(toast).toBeVisible();
  const box = await toast.boundingBox();
  if (!box) {
    throw new Error('Toast is not visible');
  }
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 140, y, { steps: 8 });
  await page.mouse.up();

  await expect(toast).toHaveCount(0);
});

test('auto-dismisses a logged item toast after 10 seconds', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await seed(page, { catalogItems: [catalogItem] });
  await logOats(page);

  const toast = page.getByRole('status', { name: 'Logged: Oats' });
  await expect(toast).toBeVisible();
  await page.clock.fastForward(10_000);
  await expect(toast).toHaveCount(0);
});

test('queues logged item toasts and shows one at a time', async ({ page }) => {
  await mockAi(page, {
    parseMeals: {
      items: [
        {
          name: 'Oats',
          calories: 300,
          protein: 10,
          carbs: 54,
          rationale: 'Estimated one standard bowl of oats.',
        },
        {
          name: 'Apple',
          calories: 95,
          protein: 0,
          carbs: 25,
          rationale: 'Estimated one medium apple.',
        },
      ],
    },
  });
  await seed(page);
  await page.getByRole('textbox', { name: 'Food log' }).click();
  await page.keyboard.type('oats and apple');
  await page.getByRole('button', { name: 'Log food' }).click();

  const first = page.getByRole('status', { name: 'Logged: Oats' });
  const second = page.getByRole('status', { name: 'Logged: Apple' });

  await expect(first).toBeVisible();
  await expect(second).toHaveCount(0);
  await page.getByRole('button', { name: 'Dismiss Oats' }).click();
  await expect(second).toBeVisible();
});

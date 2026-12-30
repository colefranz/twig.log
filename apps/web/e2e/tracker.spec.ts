import { expect, test } from '@playwright/test';
import { seed } from './seed';
import {
  nutrientProgress,
  openDay,
  returnToToday,
  TEST_TARGETS,
} from './support';

test('deletes a logged entry and clears its totals', async ({ page }) => {
  await seed(page, {
    logEntries: [{ name: 'Banana', calories: 105, protein: 1, carbs: 27 }],
  });

  await page.getByRole('button', { name: 'Delete Banana' }).click();

  await expect(page.getByRole('button', { name: 'Edit Banana' })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole('progressbar', {
      name: nutrientProgress('Calories', 0, TEST_TARGETS.calories, 'kcal'),
    }),
  ).toBeVisible();
});

test('shows a toast when logging an item as new', async ({ page }) => {
  await seed(page, {
    logEntries: [{ name: 'Banana', calories: 105, protein: 1, carbs: 27 }],
  });

  await page.getByRole('button', { name: 'Edit Banana' }).click();
  await page.getByRole('button', { name: 'Log as new item' }).click();

  await expect(
    page.getByRole('status', { name: 'Logged: Banana' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit Banana' })).toHaveCount(
    2,
  );
});

test('keeps a previous day log out of today', async ({ page }) => {
  await seed(page, {
    catalogItems: [
      {
        name: 'Oats',
        calories: 300,
        protein: 10,
        carbs: 54,
        isFavorite: true,
      },
    ],
  });

  await openDay(page, -1);
  await page.getByRole('button', { name: /Oats/ }).click();
  await page.getByRole('button', { name: 'Log food' }).click();
  await expect(page.getByRole('button', { name: 'Edit Oats' })).toBeVisible();

  await returnToToday(page);

  await expect(page.getByRole('button', { name: 'Edit Oats' })).toHaveCount(0);
  await expect(
    page.getByText('No meals logged for this day yet.'),
  ).toBeVisible();
  await expect(
    page.getByRole('progressbar', {
      name: nutrientProgress('Calories', 0, TEST_TARGETS.calories, 'kcal'),
    }),
  ).toBeVisible();

  await openDay(page, -1);
  await expect(page.getByRole('button', { name: 'Edit Oats' })).toBeVisible();
});

import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('logs a quick-add item and updates the macro summary', async ({
  page,
}) => {
  await seed(page, {
    catalogItems: [{ name: 'Oats', calories: 300, protein: 10, carbs: 54 }],
  });

  await page.getByRole('button', { name: /Oats/ }).click();
  await page.getByRole('button', { name: 'Log food' }).click();

  await expect(page.getByRole('button', { name: 'Edit Oats' })).toBeVisible();
  await expect(
    page.getByRole('progressbar', {
      name: /Calories: 300 of 2200 kcal eaten/,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('progressbar', { name: /Protein: 10 of 160 g eaten/ }),
  ).toBeVisible();
  await expect(
    page.getByRole('progressbar', { name: /Carbs: 54 of 220 g eaten/ }),
  ).toBeVisible();
});

test('edits a logged entry and updates the macro summary', async ({ page }) => {
  await seed(page, {
    logEntries: [{ name: 'Banana', calories: 105, protein: 1, carbs: 27 }],
  });

  await page.getByRole('button', { name: 'Edit Banana' }).click();
  await page.getByLabel('Calories (kcal)').fill('200');
  await page.getByRole('button', { name: 'Save', exact: true }).click();

  await expect(
    page.getByRole('progressbar', {
      name: /Calories: 200 of 2200 kcal eaten/,
    }),
  ).toBeVisible();
});

test('plans an item and marks it eaten', async ({ page }) => {
  await seed(page, {
    catalogItems: [{ name: 'Soup', calories: 400, protein: 20, carbs: 40 }],
  });

  await page.getByLabel('Planning').check();
  await page.getByRole('button', { name: /Soup/ }).click();
  await page.getByRole('button', { name: 'Add planned food' }).click();

  await expect(
    page.getByRole('button', { name: 'Mark Soup as eaten' }),
  ).toBeVisible();
  await expect(page.getByText('(+400 planned)')).toBeVisible();

  await page.getByRole('button', { name: 'Mark Soup as eaten' }).click();

  await expect(page.getByRole('button', { name: 'Edit Soup' })).toBeVisible();
  await expect(
    page.getByRole('progressbar', {
      name: /Calories: 400 of 2200 kcal eaten/,
    }),
  ).toBeVisible();
  await expect(page.getByText('(+400 planned)')).toHaveCount(0);
});

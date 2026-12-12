import { expect, test } from '@playwright/test';
import { seed } from './seed';
import {
  DAY_SCENARIOS,
  nutrientProgress,
  openDay,
  TEST_TARGETS,
} from './support';

for (const { label, offset } of DAY_SCENARIOS) {
  test.describe(label, () => {
    test('logs a quick-add item and updates the nutrient summary', async ({
      page,
    }) => {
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
      await openDay(page, offset);

      await page.getByRole('button', { name: /Oats/ }).click();
      await page.getByRole('button', { name: 'Log food' }).click();

      await expect(
        page.getByRole('button', { name: 'Edit Oats' }),
      ).toBeVisible();
      await expect(
        page.getByRole('progressbar', {
          name: nutrientProgress(
            'Calories',
            300,
            TEST_TARGETS.calories,
            'kcal',
          ),
        }),
      ).toBeVisible();
      await expect(
        page.getByRole('progressbar', {
          name: nutrientProgress('Protein', 10, TEST_TARGETS.protein, 'g'),
        }),
      ).toBeVisible();
      await expect(
        page.getByRole('progressbar', {
          name: nutrientProgress('Carbs', 54, TEST_TARGETS.carbs, 'g'),
        }),
      ).toBeVisible();
    });

    test('edits a logged entry and updates the nutrient summary', async ({
      page,
    }) => {
      await seed(page, {
        logEntries: [
          {
            name: 'Banana',
            calories: 105,
            protein: 1,
            carbs: 27,
            dayOffset: offset,
          },
        ],
      });
      await openDay(page, offset);

      await page.getByRole('button', { name: 'Edit Banana' }).click();
      await page.getByLabel('Calories (kcal)').fill('200');
      await page.getByRole('button', { name: 'Save', exact: true }).click();

      await expect(
        page.getByRole('progressbar', {
          name: nutrientProgress(
            'Calories',
            200,
            TEST_TARGETS.calories,
            'kcal',
          ),
        }),
      ).toBeVisible();
    });

    test('plans an item and marks it eaten', async ({ page }) => {
      await seed(page, {
        catalogItems: [
          {
            name: 'Soup',
            calories: 400,
            protein: 20,
            carbs: 40,
            isFavorite: true,
          },
        ],
      });
      await openDay(page, offset);

      await page.getByLabel('Planning').check();
      await page.getByRole('button', { name: /Soup/ }).click();
      await page.getByRole('button', { name: 'Add planned food' }).click();

      await expect(
        page.getByRole('button', { name: 'Mark Soup as eaten' }),
      ).toBeVisible();
      await expect(page.getByText('(+400 planned)')).toBeVisible();

      await page.getByRole('button', { name: 'Mark Soup as eaten' }).click();

      await expect(
        page.getByRole('button', { name: 'Edit Soup' }),
      ).toBeVisible();
      await expect(
        page.getByRole('progressbar', {
          name: nutrientProgress(
            'Calories',
            400,
            TEST_TARGETS.calories,
            'kcal',
          ),
        }),
      ).toBeVisible();
      await expect(page.getByText('(+400 planned)')).toHaveCount(0);
    });
  });
}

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

test('shows target and range details on hover and tap', async ({
  page,
  browser,
  baseURL,
}) => {
  await seed(page, {
    logEntries: [{ name: 'Oats', calories: 300, protein: 10, carbs: 54 }],
  });

  await expect(page.getByText('300 / 2200 kcal')).toBeVisible();

  const caloriesBar = page.getByRole('progressbar', {
    name: nutrientProgress('Calories', 300, TEST_TARGETS.calories, 'kcal'),
  });
  await caloriesBar.hover();

  const tooltip = page.getByRole('tooltip');
  await expect(tooltip.getByText('2200 kcal', { exact: true })).toBeVisible();
  await expect(
    tooltip.getByText('2090–2310 kcal', { exact: true }),
  ).toBeVisible();

  const context = await browser.newContext({ hasTouch: true, baseURL });
  const touchPage = await context.newPage();
  await seed(touchPage, {
    logEntries: [{ name: 'Oats', calories: 300, protein: 10, carbs: 54 }],
  });

  await touchPage
    .getByRole('progressbar', {
      name: nutrientProgress('Calories', 300, TEST_TARGETS.calories, 'kcal'),
    })
    .tap();

  const touchTooltip = touchPage.getByRole('tooltip');
  await expect(
    touchTooltip.getByText('2090–2310 kcal', { exact: true }),
  ).toBeVisible();
  await context.close();
});

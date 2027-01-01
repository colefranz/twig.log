import { expect, test } from '@playwright/test';
import { mockAi } from './ai';
import { seed } from './seed';
import { nutrientProgress, TEST_TARGETS } from './support';

test('logs a typed query through AI and updates the summary', async ({
  page,
}) => {
  const ai = await mockAi(page, {
    parseMeals: {
      items: [
        {
          name: 'Oats',
          calories: 300,
          protein: 10,
          carbs: 54,
          confidence: 8,
          thoughts: 'Based on known nutritional values of oats.',
        },
      ],
    },
  });

  await seed(page);
  await page.getByRole('textbox', { name: 'Food log' }).click();
  await page.keyboard.type('bowl of oats');
  await page.getByRole('button', { name: 'Log food' }).click();

  await expect(page.getByRole('button', { name: 'Edit Oats' })).toBeVisible();
  const confidence = page.getByLabel('Confidence: 80% for Oats');
  await expect(confidence).toBeVisible();
  await expect(confidence).toContainText('Confidence: 80%');
  await confidence.click();
  await expect(page.getByRole('tooltip')).toHaveText(
    'Based on known nutritional values of oats.',
  );
  await expect(
    page.getByRole('progressbar', {
      name: nutrientProgress('Calories', 300, TEST_TARGETS.calories, 'kcal'),
    }),
  ).toBeVisible();
  expect(ai.callsFor('parseMeals')).toHaveLength(1);
  expect(ai.callsFor('parseMeals')[0].prompt).toContain('bowl of oats');
});

test('plans a typed query submitted with Enter', async ({ page }) => {
  await mockAi(page, {
    parseMeals: {
      items: [
        {
          name: 'Soup',
          calories: 400,
          protein: 20,
          carbs: 40,
          confidence: 6,
          thoughts: 'Estimated a bowl of miso soup.',
        },
      ],
    },
  });

  await seed(page);
  await page.getByLabel('Planning').check();
  await page.getByRole('textbox', { name: 'Plan food' }).click();
  await page.keyboard.type('miso soup');
  await page.keyboard.press('Enter');

  await expect(
    page.getByRole('button', { name: 'Mark Soup as eaten' }),
  ).toBeVisible();
  await expect(page.getByText('(+400 planned)')).toBeVisible();
  await expect(
    page.getByRole('progressbar', {
      name: nutrientProgress('Calories', 0, TEST_TARGETS.calories, 'kcal'),
    }),
  ).toBeVisible();
});

test('adds a catalog item from search', async ({ page }) => {
  await seed(page, {
    catalogItems: [
      { name: 'Oats', calories: 300, protein: 10, carbs: 54 },
      { name: 'Banana', calories: 105, protein: 1, carbs: 27 },
    ],
  });

  const search = page.getByRole('textbox', { name: 'Search catalog' });
  const results = page.getByRole('list', { name: 'Catalog search results' });

  await search.fill('ban');
  await results.getByRole('button', { name: /Banana/ }).click();

  await expect(
    page.getByRole('button', { name: /Banana · 105/ }),
  ).toBeVisible();
  await expect(results).toHaveCount(0);
  await expect(search).toHaveValue('');

  await search.fill('ban');
  await results.getByRole('button', { name: /Banana/ }).click();

  await expect(page.getByRole('button', { name: /Banana · 105/ })).toHaveCount(
    2,
  );
});

test.describe('catalog search on mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('closes on back navigation without leaving the page', async ({
    page,
  }) => {
    await seed(page, {
      catalogItems: [
        { name: 'Oats', calories: 300, protein: 10, carbs: 54 },
        { name: 'Banana', calories: 105, protein: 1, carbs: 27 },
      ],
    });
    await page.getByRole('link', { name: 'Catalog' }).click();
    await expect(
      page.getByRole('heading', { name: 'Food Catalog' }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Home' }).click();
    await expect(page.getByText('Daily Nutrients')).toBeVisible();

    const search = page.getByRole('textbox', { name: 'Search catalog' });
    const results = page.getByRole('list', { name: 'Catalog search results' });

    await search.click();
    await expect(results).toBeVisible();

    await page.goBack();
    await expect(results).toHaveCount(0);
    await expect(page).toHaveURL(/\/home\/?$/);

    await page.goBack();
    await expect(page).toHaveURL(/\/catalog\/?$/);
  });

  test('closes with the close button and leaves no history entry', async ({
    page,
  }) => {
    await seed(page, {
      catalogItems: [{ name: 'Banana', calories: 105, protein: 1, carbs: 27 }],
    });
    await page.getByRole('link', { name: 'Catalog' }).click();
    await expect(
      page.getByRole('heading', { name: 'Food Catalog' }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Home' }).click();
    await expect(page.getByText('Daily Nutrients')).toBeVisible();

    const search = page.getByRole('textbox', { name: 'Search catalog' });
    const results = page.getByRole('list', { name: 'Catalog search results' });

    await search.fill('ban');
    await expect(results).toBeVisible();
    await page.getByRole('button', { name: 'Close search' }).click();

    await expect(results).toHaveCount(0);
    await expect(search).toHaveValue('');

    await page.goBack();
    await expect(page).toHaveURL(/\/catalog\/?$/);
  });
});

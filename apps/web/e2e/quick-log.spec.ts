import { expect, test } from '@playwright/test';
import { mockAi } from './ai';
import { seed } from './seed';
import { nutrientProgress, TEST_TARGETS } from './support';

test('logs a typed query through AI and updates the summary', async ({
  page,
}) => {
  const ai = await mockAi(page, {
    parseMeals: {
      items: [{ name: 'Oats', calories: 300, protein: 10, carbs: 54 }],
    },
  });

  await seed(page);
  await page.getByRole('combobox', { name: 'Food log' }).click();
  await page.keyboard.type('bowl of oats');
  await page.getByRole('button', { name: 'Log food' }).click();

  await expect(page.getByRole('button', { name: 'Edit Oats' })).toBeVisible();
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
      items: [{ name: 'Soup', calories: 400, protein: 20, carbs: 40 }],
    },
  });

  await seed(page);
  await page.getByLabel('Planning').check();
  await page.getByRole('combobox', { name: 'Plan food' }).click();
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

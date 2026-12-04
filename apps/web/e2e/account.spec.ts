import { expect, test } from '@playwright/test';
import { seed } from './seed';
import { macroProgress } from './support';

test('updates macro targets from the account page', async ({ page }) => {
  await seed(page, {
    logEntries: [{ name: 'Oats', calories: 300, protein: 10, carbs: 54 }],
  });

  await page.goto('/account');
  await page.getByLabel('Calories (kcal)').fill('3000');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Targets saved.')).toBeVisible();

  await page.goto('/');
  await expect(
    page.getByRole('progressbar', {
      name: macroProgress('Calories', 300, 3000, 'kcal'),
    }),
  ).toBeVisible();
});

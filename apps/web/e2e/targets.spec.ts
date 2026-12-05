import { expect, test } from '@playwright/test';
import { seed } from './seed';
import { nutrientProgress } from './support';

test('updates nutrient targets from the account page', async ({ page }) => {
  await seed(page, {
    logEntries: [{ name: 'Oats', calories: 300, protein: 10, carbs: 54 }],
  });

  await page.goto('/account');
  await page
    .getByRole('textbox', { name: 'Calories target', exact: true })
    .fill('3000');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Nutrient settings saved.')).toBeVisible();

  await page.goto('/');
  await expect(
    page.getByRole('progressbar', {
      name: nutrientProgress('Calories', 300, 3000, 'kcal'),
    }),
  ).toBeVisible();
});

test('hides and untargets nutrients from the account page', async ({
  page,
}) => {
  await seed(page, {
    logEntries: [{ name: 'Oats', calories: 300, protein: 10, carbs: 54 }],
  });

  await page.goto('/account');
  await page.getByRole('button', { name: 'Protein Track' }).click();
  await page.getByRole('button', { name: 'Carbs Hide' }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Nutrient settings saved.')).toBeVisible();

  await page.goto('/');
  await expect(page.getByText('Protein', { exact: true })).toBeVisible();
  await expect(page.getByRole('progressbar', { name: /Protein/ })).toHaveCount(
    0,
  );
  await expect(page.getByText('Carbs', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Salt', { exact: true })).toBeVisible();
  await expect(page.getByRole('progressbar', { name: /Salt/ })).toHaveCount(0);
});

test('edits nutrient targets from the today card', async ({ page }) => {
  await seed(page, {
    logEntries: [{ name: 'Oats', calories: 300, protein: 10, carbs: 54 }],
  });

  await page.getByRole('button', { name: 'Edit nutrient targets' }).click();
  await page
    .getByRole('textbox', { name: 'Protein target', exact: true })
    .fill('200');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(
    page.getByRole('progressbar', {
      name: nutrientProgress('Protein', 10, 200, 'g'),
    }),
  ).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole('progressbar', {
      name: nutrientProgress('Protein', 10, 200, 'g'),
    }),
  ).toBeVisible();
});

import { expect, test } from '@playwright/test';
import { seed } from './seed';
import { nutrientProgress } from './support';

test('edits nutrient targets from the today card', async ({ page }) => {
  await seed(page, {
    logEntries: [{ name: 'Oats', calories: 300, protein: 10, carbs: 54 }],
  });

  await page.getByRole('button', { name: 'Edit nutrient targets' }).click();
  await page
    .getByRole('textbox', { name: 'Calories target', exact: true })
    .fill('3000');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(
    page.getByRole('progressbar', {
      name: nutrientProgress('Calories', 300, 3000, 'kcal'),
    }),
  ).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole('progressbar', {
      name: nutrientProgress('Calories', 300, 3000, 'kcal'),
    }),
  ).toBeVisible();
});

test('moves a nutrient into the tracked section', async ({ page }) => {
  await seed(page, {
    logEntries: [{ name: 'Oats', calories: 300, protein: 10, carbs: 54 }],
  });

  await page.getByRole('button', { name: 'Edit nutrient targets' }).click();
  await expect(page.getByText('Targets', { exact: true })).toBeVisible();
  await expect(page.getByText('Tracked', { exact: true })).toBeVisible();
  await expect(page.getByText('Hidden', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Move Fibre down' }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();

  await expect(page.getByText('Fibre', { exact: true })).toBeVisible();
  await expect(page.getByRole('progressbar', { name: /Fibre/ })).toHaveCount(0);

  await page.reload();
  await expect(page.getByText('Fibre', { exact: true })).toBeVisible();
  await expect(page.getByRole('progressbar', { name: /Fibre/ })).toHaveCount(0);
});

test('moves a nutrient into and out of the hidden section', async ({
  page,
}) => {
  await seed(page, {
    logEntries: [{ name: 'Oats', calories: 300, protein: 10, carbs: 54 }],
  });

  await page.getByRole('button', { name: 'Edit nutrient targets' }).click();
  await page.getByRole('button', { name: 'Move Sugar down' }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Sugar', { exact: true })).toHaveCount(0);

  await page.reload();
  await expect(page.getByText('Sugar', { exact: true })).toHaveCount(0);

  await page.getByRole('button', { name: 'Edit nutrient targets' }).click();
  await page.getByRole('button', { name: 'Move Sugar up' }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Sugar', { exact: true })).toBeVisible();
});

test('reorders nutrient rows from the today card', async ({ page }) => {
  await seed(page, {
    logEntries: [{ name: 'Oats', calories: 300, protein: 10, carbs: 54 }],
  });

  const visibleLabels = () =>
    page
      .locator('p')
      .filter({ hasText: /^(Calories|Protein|Carbs|Fat|Fibre)$/ })
      .allTextContents();

  await page.getByRole('button', { name: 'Edit nutrient targets' }).click();
  const expectOrder = () =>
    expect
      .poll(async () => (await visibleLabels()).slice(0, 2))
      .toEqual(['Protein', 'Calories']);

  await page.getByRole('button', { name: 'Move Calories down' }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expectOrder();

  await page.reload();
  await expectOrder();
});

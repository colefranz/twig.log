import { expect, test } from '@playwright/test';
import { seed } from './seed';
import { nutrientProgress } from './support';

test('edits nutrient targets from the today card', async ({ page }) => {
  await seed(page, {
    logEntries: [{ name: 'Oats', calories: 300, protein: 10, carbs: 54 }],
  });

  await page.getByRole('link', { name: 'Edit nutrient targets' }).click();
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

test('treats salt and sugar targets as upper limits', async ({ page }) => {
  await seed(page, {
    logEntries: [{ name: 'Oats', calories: 300, protein: 10, carbs: 54 }],
  });

  await page.getByRole('link', { name: 'Edit nutrient targets' }).click();
  for (let step = 0; step < 5; step += 1) {
    await page.getByRole('button', { name: 'Move Sugar up' }).click();
  }
  await page
    .getByRole('textbox', { name: 'Sugar target', exact: true })
    .fill('25');
  await page.getByRole('button', { name: 'Save', exact: true }).click();

  await expect(page.getByText('0 / 25 g')).toBeVisible();

  const sugarBar = page.getByRole('progressbar', {
    name: nutrientProgress('Sugar', 0, 25, 'g'),
  });
  await sugarBar.hover();
  await expect(
    page.getByRole('tooltip').getByText('0–25 g', { exact: true }),
  ).toBeVisible();
});

test('moves a nutrient into the tracked section', async ({ page }) => {
  await seed(page, {
    logEntries: [{ name: 'Oats', calories: 300, protein: 10, carbs: 54 }],
  });

  await page.getByRole('link', { name: 'Edit nutrient targets' }).click();
  await expect(page.getByRole('heading', { name: 'Targets' })).toBeVisible();
  await expect(page.getByText('Tracked', { exact: true })).toBeVisible();
  await expect(page.getByText('Hidden', { exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Move Carbs down' }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();

  await expect(page.getByText('Carbs', { exact: true })).toBeVisible();
  await expect(page.getByRole('progressbar', { name: /Carbs/ })).toHaveCount(0);

  await page.reload();
  await expect(page.getByText('Carbs', { exact: true })).toBeVisible();
  await expect(page.getByRole('progressbar', { name: /Carbs/ })).toHaveCount(0);
});

test('moves a nutrient into and out of the hidden section', async ({
  page,
}) => {
  await seed(page, {
    logEntries: [{ name: 'Oats', calories: 300, protein: 10, carbs: 54 }],
  });

  await page.getByRole('link', { name: 'Edit nutrient targets' }).click();
  await page.getByRole('button', { name: 'Move Fibre down' }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(page.getByText('Fibre', { exact: true })).toHaveCount(0);

  await page.reload();
  await expect(page.getByText('Fibre', { exact: true })).toHaveCount(0);

  await page.getByRole('link', { name: 'Edit nutrient targets' }).click();
  await page.getByRole('button', { name: 'Move Fibre up' }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Fibre', { exact: true })).toBeVisible();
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

  await page.getByRole('link', { name: 'Edit nutrient targets' }).click();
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

test('resets draft changes without leaving the targets page', async ({
  page,
}) => {
  await seed(page, {
    logEntries: [{ name: 'Oats', calories: 300, protein: 10, carbs: 54 }],
  });

  await page.getByRole('link', { name: 'Edit nutrient targets' }).click();
  const target = page.getByRole('textbox', {
    name: 'Calories target',
    exact: true,
  });
  await target.fill('2000');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();

  await expect(target).toHaveValue('2200');
  await expect(
    page.getByRole('button', { name: 'Save', exact: true }),
  ).toBeDisabled();

  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(
    page.getByRole('progressbar', {
      name: nutrientProgress('Calories', 300, 2200, 'kcal'),
    }),
  ).toBeVisible();
});

test('applies TDEE targets and keeps the profile', async ({ page }) => {
  await seed(page, {
    logEntries: [{ name: 'Oats', calories: 300, protein: 10, carbs: 54 }],
  });

  await page.getByRole('link', { name: 'Edit nutrient targets' }).click();
  await page.getByRole('button', { name: 'Metric' }).click();
  await page.getByLabel('Age', { exact: true }).fill('22');
  await page.getByRole('combobox', { name: 'Sex assigned at birth' }).click();
  await page.getByRole('option', { name: 'Female' }).click();
  await page.getByLabel('Height', { exact: true }).fill('165');
  await page.getByLabel('Weight', { exact: true }).fill('63');
  await page.getByRole('combobox', { name: 'Activity level' }).click();
  await page.getByRole('option', { name: 'Some extra movement' }).click();

  await expect(page.getByText('Maintenance', { exact: true })).toBeVisible();
  await expect(page.getByText('Goal Target', { exact: true })).toBeVisible();
  await expect(page.getByText('≈ 2275 kcal/day')).toHaveCount(1);
  await expect(page.getByText('≈ 2161–2389 kcal/day')).toBeVisible();
  await page.getByRole('button', { name: 'Apply to targets' }).click();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();

  await expect(
    page.getByRole('progressbar', {
      name: nutrientProgress('Calories', 300, 2275, 'kcal'),
    }),
  ).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole('progressbar', {
      name: nutrientProgress('Calories', 300, 2275, 'kcal'),
    }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Edit nutrient targets' }).click();
  await expect(page.getByLabel('Age', { exact: true })).toHaveValue('22');
});

test('applies a weight-loss goal', async ({ page }) => {
  await seed(page, {
    logEntries: [{ name: 'Oats', calories: 300, protein: 10, carbs: 54 }],
  });

  await page.getByRole('link', { name: 'Edit nutrient targets' }).click();
  await page.getByRole('button', { name: 'Metric' }).click();
  await page.getByLabel('Age', { exact: true }).fill('22');
  await page.getByRole('combobox', { name: 'Sex assigned at birth' }).click();
  await page.getByRole('option', { name: 'Female' }).click();
  await page.getByLabel('Height', { exact: true }).fill('165');
  await page.getByLabel('Weight', { exact: true }).fill('63');
  await page.getByRole('combobox', { name: 'Activity level' }).click();
  await page.getByRole('option', { name: 'Some extra movement' }).click();
  await page.getByRole('combobox', { name: 'Weekly goal' }).click();
  await page.getByRole('option', { name: 'Lose 0.5 kg/week' }).click();

  await expect(page.getByText('≈ 1686–1864 kcal/day')).toBeVisible();
  await page.getByRole('button', { name: 'Apply to targets' }).click();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();

  await expect(page.getByText('From plan', { exact: true })).toBeHidden();
  await expect(
    page.getByRole('progressbar', {
      name: nutrientProgress('Calories', 300, 1775, 'kcal'),
    }),
  ).toBeVisible();
});

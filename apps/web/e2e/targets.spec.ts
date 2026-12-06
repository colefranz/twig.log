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

  await page.getByRole('button', { name: 'Edit nutrient targets' }).click();
  await page.getByRole('button', { name: 'Move Fibre down' }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Fibre', { exact: true })).toHaveCount(0);

  await page.reload();
  await expect(page.getByText('Fibre', { exact: true })).toHaveCount(0);

  await page.getByRole('button', { name: 'Edit nutrient targets' }).click();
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

test('saves when leaving edit mode with the tune button', async ({ page }) => {
  await seed(page, {
    logEntries: [{ name: 'Oats', calories: 300, protein: 10, carbs: 54 }],
  });

  await page.getByRole('button', { name: 'Edit nutrient targets' }).click();
  await page
    .getByRole('textbox', { name: 'Calories target', exact: true })
    .fill('2000');
  await page.getByRole('button', { name: 'Save and stop editing' }).click();

  const progress = page.getByRole('progressbar', {
    name: nutrientProgress('Calories', 300, 2000, 'kcal'),
  });
  await expect(progress).toBeVisible();

  await page.reload();
  await expect(progress).toBeVisible();
});

test('resets draft changes without leaving edit mode', async ({ page }) => {
  await seed(page, {
    logEntries: [{ name: 'Oats', calories: 300, protein: 10, carbs: 54 }],
  });

  await page.getByRole('button', { name: 'Edit nutrient targets' }).click();
  const target = page.getByRole('textbox', {
    name: 'Calories target',
    exact: true,
  });
  await target.fill('2000');
  await page.getByRole('button', { name: 'Reset nutrient changes' }).click();

  await expect(target).toHaveValue('2200');
  await expect(
    page.getByRole('button', { name: 'Save', exact: true }),
  ).toBeDisabled();

  await page.getByRole('button', { name: 'Save and stop editing' }).click();
  await expect(
    page.getByRole('progressbar', {
      name: nutrientProgress('Calories', 300, 2200, 'kcal'),
    }),
  ).toBeVisible();
});

test('submits suggested targets on the first click', async ({ page }) => {
  await page.route('https://generativelanguage.googleapis.com/**', (route) =>
    route.fulfill({
      json: {
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    targetCalories: 2600,
                    targetProtein: 170,
                    targetCarbs: 260,
                    targetFat: 80,
                    targetFibre: 32,
                    targetSalt: 6,
                    targetSugar: 40,
                    rationale: 'Steady lean bulk.',
                  }),
                },
              ],
            },
          },
        ],
      },
    }),
  );

  await seed(page, {
    logEntries: [{ name: 'Oats', calories: 300, protein: 10, carbs: 54 }],
  });
  await page.evaluate(() =>
    localStorage.setItem('branz_gemini_api_key', 'test-key'),
  );
  await page.getByRole('button', { name: 'Edit nutrient targets' }).click();
  await page
    .getByPlaceholder(/Describe yourself/)
    .fill(
      Array.from(
        { length: 8 },
        (_, index) => `Line ${index + 1} of profile`,
      ).join('\n'),
    );

  const request = page.waitForRequest(
    'https://generativelanguage.googleapis.com/**',
  );
  await page.getByRole('button', { name: 'Suggest Targets' }).click();

  await request;
  await expect(page.getByText('Steady lean bulk.')).toBeVisible();
});

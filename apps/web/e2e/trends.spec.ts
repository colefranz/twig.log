import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { seed } from './seed';

const CSV_HEADER =
  'date,calories_kcal,calorie_target,protein_g,protein_target,carbs_g,carb_target,fat_g,fat_target,fibre_g,fibre_target,sugar_g,salt_g,meals_logged';

test('shows nutrient trends and exports the selected timeframe as CSV', async ({
  page,
}) => {
  await seed(page, {
    logEntries: [
      { name: 'Oatmeal', calories: 700, protein: 30, carbs: 90 },
      {
        name: 'Eggs',
        calories: 500,
        protein: 40,
        carbs: 10,
        dayOffset: -1,
      },
      {
        name: 'Rice',
        calories: 300,
        protein: 10,
        carbs: 60,
        dayOffset: -9,
      },
    ],
  });

  await page.getByRole('tab', { name: 'Trends' }).click();
  await expect(page.getByRole('heading', { name: 'Trends' })).toBeVisible();
  await expect(page.getByText('Last 7 days')).toBeVisible();

  const caloriesCard = page
    .locator('.MuiCard-root')
    .filter({ hasText: 'Calories' });
  await expect(caloriesCard).toContainText('Average 600 kcal / 2090–2310');
  const caloriesChart = page.getByRole('img', { name: 'Calories trend' });
  await expect(caloriesChart).toBeVisible();

  const fatCard = page.locator('.MuiCard-root').filter({ hasText: 'Fat' });
  await expect(fatCard).toContainText('No data in this range');

  const chartBox = await caloriesChart.boundingBox();
  if (!chartBox) {
    throw new Error('Chart not rendered');
  }
  await page.mouse.move(
    chartBox.x + chartBox.width / 2,
    chartBox.y + chartBox.height / 2,
  );
  await expect(page.getByText('Target 2090–2310 kcal')).toBeVisible();

  const today = new Date().toLocaleDateString('en-CA');

  await page.getByRole('button', { name: '1M' }).click();
  await expect(page.getByText('Last month')).toBeVisible();
  await expect(caloriesCard).toContainText('Average 500 kcal / 2090–2310');

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  const download = await downloadPromise;
  const path = await download.path();

  expect(download.suggestedFilename()).toMatch(
    /^twig-log-e2e-user-\d{4}-\d{2}-\d{2}\.csv$/,
  );
  if (!path) {
    throw new Error('Download failed');
  }

  const rows = readFileSync(path, 'utf8').trim().split('\n');
  const todayRow = rows.find((row) => row.startsWith(`${today},`));

  expect(rows[0]).toBe(CSV_HEADER);
  expect(rows.length).toBeGreaterThan(28);
  expect(rows.length).toBeLessThan(33);
  expect(todayRow).toContain(`${today},700,2200,30,160,90,220`);
  expect(todayRow).toContain('Oatmeal');
});

import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import dayjs from 'dayjs';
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
    ],
  });

  await page.getByRole('tab', { name: 'Insights' }).click();
  await expect(page.getByRole('heading', { name: 'Insights' })).toBeVisible();
  await expect(page.getByText('Last 7 days')).toBeVisible();

  const caloriesCard = page
    .locator('.MuiCard-root')
    .filter({ hasText: 'Calories' });
  await expect(caloriesCard).toContainText('Daily avg');
  await expect(caloriesCard).toContainText('171 kcal');
  await expect(caloriesCard).toContainText('8% of target');
  await expect(page.getByRole('img', { name: 'Calories trend' })).toBeVisible();

  const today = new Date().toLocaleDateString('en-CA');
  const monthDays =
    dayjs(today).diff(dayjs(today).subtract(1, 'month').add(1, 'day'), 'day') +
    1;

  await page.getByRole('button', { name: '1M' }).click();
  await expect(page.getByText('Last month')).toBeVisible();
  await expect(caloriesCard).toContainText(
    `${Math.round(1200 / monthDays)} kcal`,
  );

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
  expect(rows).toHaveLength(monthDays + 1);
  expect(todayRow).toContain(`${today},700,2200,30,160,90,220`);
  expect(todayRow).toContain('Oatmeal');
});

import { expect, test } from '@playwright/test';
import { seed, TEST_USER } from './seed';

test('recreating a deleted profile name starts clean', async ({ page }) => {
  await seed(page, {
    catalogItems: [{ name: 'Oats', calories: 300, protein: 10, carbs: 50 }],
    logEntries: [{ name: 'Oats', calories: 300, protein: 10, carbs: 50 }],
  });

  await page.goto('/account');
  await page.getByRole('button', { name: 'Delete user' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Get started here', level: 1 }),
  ).toBeVisible();

  await page.getByLabel('Create a new profile').click();
  await page.getByRole('button', { name: 'Continue in browser' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Name').fill(TEST_USER);
  await page.getByRole('button', { name: 'Create profile' }).click();

  await expect(
    page.getByRole('heading', { name: 'Add your free AI key', level: 1 }),
  ).toBeVisible();
  await page.getByRole('textbox', { name: 'API key' }).fill('test-gemini-key');
  await page.getByRole('button', { name: 'Save and continue' }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Start logging' }).click();

  await expect(
    page.getByRole('heading', { name: 'Today', level: 1 }),
  ).toBeVisible();
  await expect(page.getByText('Oats')).toHaveCount(0);
});

import { expect, test } from '@playwright/test';
import { nutrientProgress, TEST_TARGETS } from './support';

test('registers a new user and opens their tracker', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByLabel('Register new user').click();

  const dialog = page.getByRole('dialog', { name: 'Register User' });
  await dialog.getByLabel('Name').fill('New User');
  await dialog.getByRole('button', { name: 'Create' }).click();

  await expect(
    page.getByRole('heading', { name: 'Today', level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole('progressbar', {
      name: nutrientProgress('Calories', 0, TEST_TARGETS.calories, 'kcal'),
    }),
  ).toBeVisible();
});

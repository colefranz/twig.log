import { expect, test } from '@playwright/test';

test('opens onboarding from the create-profile action', async ({ page }) => {
  await page.goto('/sign-in');

  await expect(
    page.getByRole('heading', { name: 'Get started here', level: 1 }),
  ).toBeVisible();

  await page.getByLabel('Create a new profile').click();

  await expect(
    page.getByRole('heading', { name: 'Keep twig.log one tap away', level: 1 }),
  ).toBeVisible();
});

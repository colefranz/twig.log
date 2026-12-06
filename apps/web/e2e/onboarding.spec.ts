import { expect, test } from '@playwright/test';
import { seed } from './seed';
import { nutrientProgress, TEST_TARGETS } from './support';

test.describe('onboarding', () => {
  test('creates a profile and opens the tracker', async ({ page }) => {
    await page.goto('/sign-in');
    await page.getByLabel('Create a new profile').click();

    await expect(
      page.getByRole('heading', {
        name: 'Keep twig.log one tap away',
        level: 1,
      }),
    ).toBeVisible();
    await expect(page.getByText('Step 1 of 4')).toBeVisible();
    await page.getByRole('button', { name: 'Continue in browser' }).click();

    await expect(
      page.getByRole('heading', { name: 'Welcome to twig.log', level: 1 }),
    ).toBeVisible();
    await expect(page.getByText('Step 2 of 4')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(
      page.getByRole('heading', {
        name: 'What should we call you?',
        level: 1,
      }),
    ).toBeVisible();
    await expect(page.getByText('Step 3 of 4')).toBeVisible();
    await page.getByLabel('Name').fill('New User');
    await page.getByRole('button', { name: 'Create profile' }).click();

    await expect(
      page.getByRole('heading', { name: 'Add your free AI key', level: 1 }),
    ).toBeVisible();
    await expect(page.getByText('Step 4 of 4')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Continue', exact: true }),
    ).toBeDisabled();

    await page
      .getByRole('textbox', { name: 'API key' })
      .fill('test-gemini-key');
    await page.getByRole('button', { name: 'Save and continue' }).click();

    await expect(
      page.getByRole('heading', { name: 'Today', level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByRole('progressbar', {
        name: nutrientProgress('Calories', 0, TEST_TARGETS.calories, 'kcal'),
      }),
    ).toBeVisible();
  });

  test('resumes the current step after a refresh', async ({ page }) => {
    await page.goto('/sign-in');
    await page.getByLabel('Create a new profile').click();
    await page.getByRole('button', { name: 'Continue in browser' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(
      page.getByRole('heading', {
        name: 'What should we call you?',
        level: 1,
      }),
    ).toBeVisible();
    await expect(page.getByText('Step 3 of 4')).toBeVisible();

    await page.reload();

    await expect(
      page.getByRole('heading', {
        name: 'What should we call you?',
        level: 1,
      }),
    ).toBeVisible();
    await expect(page.getByText('Step 3 of 4')).toBeVisible();
  });

  test('replays the welcome step from Account', async ({ page }) => {
    await seed(page);

    await page.goto('/account');
    await page.getByRole('link', { name: 'Replay the intro' }).click();

    await expect(
      page.getByRole('heading', { name: 'Welcome to twig.log', level: 1 }),
    ).toBeVisible();
    await expect(page.getByText('Step 1 of 1')).toBeVisible();

    await page.getByRole('button', { name: 'Done' }).click();

    await expect(page.getByRole('heading', { name: 'Account' })).toBeVisible();
  });
});

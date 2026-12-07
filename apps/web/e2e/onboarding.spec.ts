import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';
import { nutrientProgress, TEST_TARGETS } from './support';

async function openTargetsStep(page: Page) {
  await page.goto('/sign-in');
  await page.getByLabel('Create a new profile').click();
  await page.getByRole('button', { name: 'Continue in browser' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Name').fill('New User');
  await page.getByRole('button', { name: 'Create profile' }).click();
  await page.getByRole('textbox', { name: 'API key' }).fill('test-gemini-key');
  await page.getByRole('button', { name: 'Save and continue' }).click();

  await expect(
    page.getByRole('heading', { name: 'Set your daily targets', level: 1 }),
  ).toBeVisible();
}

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
    await expect(page.getByText('Step 1 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Continue in browser' }).click();

    await expect(
      page.getByRole('heading', { name: 'Welcome to twig.log', level: 1 }),
    ).toBeVisible();
    await expect(page.getByText('Step 2 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(
      page.getByRole('heading', {
        name: 'What should we call you?',
        level: 1,
      }),
    ).toBeVisible();
    await expect(page.getByText('Step 3 of 6')).toBeVisible();
    await page.getByLabel('Name').fill('New User');
    await page.getByRole('button', { name: 'Create profile' }).click();

    await expect(
      page.getByRole('heading', { name: 'Add your free AI key', level: 1 }),
    ).toBeVisible();
    await expect(page.getByText('Step 4 of 6')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Continue', exact: true }),
    ).toBeDisabled();

    await page
      .getByRole('textbox', { name: 'API key' })
      .fill('test-gemini-key');
    await page.getByRole('button', { name: 'Save and continue' }).click();

    await expect(
      page.getByRole('heading', { name: 'Set your daily targets', level: 1 }),
    ).toBeVisible();
    await expect(page.getByText('Step 5 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();

    await expect(
      page.getByRole('heading', { name: /all set/, level: 1 }),
    ).toBeVisible();
    await expect(page.getByText('Step 6 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Start logging' }).click();

    await expect(
      page.getByRole('heading', { name: 'Today', level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByRole('progressbar', {
        name: nutrientProgress('Calories', 0, TEST_TARGETS.calories, 'kcal'),
      }),
    ).toBeVisible();

    await page.goto('/onboarding');
    await expect(
      page.getByRole('heading', { name: 'Today', level: 1 }),
    ).toBeVisible();
  });

  test('starts fresh from the create-profile action', async ({ page }) => {
    await page.goto('/onboarding');
    await page.getByRole('button', { name: 'Continue in browser' }).click();

    await expect(
      page.getByRole('heading', { name: 'Welcome to twig.log', level: 1 }),
    ).toBeVisible();

    await page.goto('/sign-in');
    await page.getByLabel('Create a new profile').click();

    await expect(page.getByText('Step 1 of 6')).toBeVisible();
  });

  test('discards the new profile when going back from the AI key step', async ({
    page,
  }) => {
    await page.goto('/sign-in');
    await page.getByLabel('Create a new profile').click();
    await page.getByRole('button', { name: 'Continue in browser' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByLabel('Name').fill('Temp User');
    await page.getByRole('button', { name: 'Create profile' }).click();

    await expect(
      page.getByRole('heading', { name: 'Add your free AI key', level: 1 }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Back' }).click();

    await expect(
      page.getByRole('heading', {
        name: 'What should we call you?',
        level: 1,
      }),
    ).toBeVisible();
    await expect(page.getByLabel('Name')).toHaveValue('');

    await page.goto('/sign-in');
    await expect(
      page.getByRole('heading', { name: 'Get started here', level: 1 }),
    ).toBeVisible();
    await expect(page.getByText('Temp User')).toHaveCount(0);
  });

  test('exits onboarding from the first step', async ({ page }) => {
    await page.goto('/sign-in');
    await page.getByLabel('Create a new profile').click();

    await expect(page.getByText('Step 1 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Exit onboarding' }).click();

    await expect(
      page.getByRole('heading', { name: 'Get started here', level: 1 }),
    ).toBeVisible();
  });

  test('saves edited targets', async ({ page }) => {
    await openTargetsStep(page);

    await page
      .getByRole('textbox', { name: 'Calories target', exact: true })
      .fill('3000');
    await page.getByRole('button', { name: 'Continue', exact: true }).click();

    await page.getByRole('button', { name: 'Start logging' }).click();

    await expect(
      page.getByRole('progressbar', {
        name: nutrientProgress('Calories', 0, 3000, 'kcal'),
      }),
    ).toBeVisible();
  });

  test('runs the flow with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/sign-in');
    await page.getByLabel('Create a new profile').click();

    await expect(
      page.getByRole('heading', {
        name: 'Keep twig.log one tap away',
        level: 1,
      }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Continue in browser' }).click();

    await expect(
      page.getByRole('heading', { name: 'Welcome to twig.log', level: 1 }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(
      page.getByRole('heading', {
        name: 'What should we call you?',
        level: 1,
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
    await expect(page.getByText('Step 3 of 6')).toBeVisible();

    await page.reload();

    await expect(
      page.getByRole('heading', {
        name: 'What should we call you?',
        level: 1,
      }),
    ).toBeVisible();
    await expect(page.getByText('Step 3 of 6')).toBeVisible();
  });

  test('skips Profile when a person is already active', async ({ page }) => {
    await seed(page);
    await page.evaluate(() => {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith('branz_onboarding_done_')) {
          localStorage.removeItem(key);
        }
      }
    });

    await page.goto('/onboarding');
    await page.getByRole('button', { name: 'Continue in browser' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(
      page.getByRole('heading', { name: 'Add your free AI key', level: 1 }),
    ).toBeVisible();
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

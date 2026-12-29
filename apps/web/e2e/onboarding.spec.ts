import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';
import { IOS_USER_AGENT, nutrientProgress, TEST_TARGETS } from './support';

async function fillProfile(page: Page, name = 'New User') {
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Metric' }).click();
  await page.getByLabel('Age', { exact: true }).fill('22');
  await page.getByRole('combobox', { name: 'Sex assigned at birth' }).click();
  await page.getByRole('option', { name: 'Female' }).click();
  await page.getByLabel('Height', { exact: true }).fill('165');
  await page.getByLabel('Weight', { exact: true }).fill('63');
  await page.getByRole('combobox', { name: 'Activity level' }).click();
  await page.getByRole('option', { name: 'Some extra movement' }).click();
  await expect(
    page.getByRole('combobox', { name: 'Weekly goal' }),
  ).toBeVisible();
}

test.describe('onboarding', () => {
  test('creates a profile and opens the tracker', async ({ page }) => {
    await page.goto('/sign-in');
    await page.getByLabel('Create a new profile').click();

    await expect(
      page.getByRole('heading', {
        name: 'What should we call you?',
        level: 1,
      }),
    ).toBeVisible();
    await expect(page.getByText('Step 1 of 3')).toBeVisible();

    await fillProfile(page);
    await expect(page.getByText('≈ 2275 kcal/day')).toHaveCount(1);
    await expect(page.getByText('≈ 2161–2389 kcal/day')).toBeVisible();
    await page.getByRole('button', { name: 'Create profile' }).click();

    await expect(
      page.getByRole('heading', { name: 'Add your free AI key', level: 1 }),
    ).toBeVisible();
    await expect(page.getByText('Step 2 of 3')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Continue', exact: true }),
    ).toBeDisabled();

    await page
      .getByRole('textbox', { name: 'API key' })
      .fill('test-gemini-key');
    await page.getByRole('button', { name: 'Save and continue' }).click();

    await expect(
      page.getByRole('heading', { name: /all set/, level: 1 }),
    ).toBeVisible();
    await expect(page.getByText('Step 3 of 3')).toBeVisible();
    await page.getByRole('button', { name: 'Start logging' }).click();

    await expect(
      page.getByRole('heading', { name: 'Today', level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByRole('progressbar', {
        name: nutrientProgress('Calories', 0, 2275, 'kcal'),
      }),
    ).toBeVisible();

    await page.goto('/onboarding');
    await expect(
      page.getByRole('heading', { name: 'Today', level: 1 }),
    ).toBeVisible();
  });

  test('shows field errors only after leaving an invalid value', async ({
    page,
  }) => {
    await page.goto('/sign-in');
    await page.getByLabel('Create a new profile').click();

    const age = page.getByLabel('Age', { exact: true });
    const error = page.getByText('Enter 19–120');

    await age.fill('3');
    await expect(error).toBeHidden();

    await age.blur();
    await expect(error).toBeVisible();

    await age.focus();
    await expect(error).toBeHidden();

    await age.press('2');
    await age.blur();
    await expect(error).toBeHidden();
  });

  test('explains each activity level with everyday examples', async ({
    page,
  }) => {
    await page.goto('/sign-in');
    await page.getByLabel('Create a new profile').click();

    await page.getByRole('button', { name: 'Compare activity levels' }).click();

    await expect(
      page.getByRole('heading', { name: 'Choosing your activity level' }),
    ).toBeVisible();
    for (const label of [
      'Mostly sitting',
      'Some extra movement',
      'Moving for much of the day',
      'Hard physical work or training',
    ]) {
      await expect(page.getByRole('heading', { name: label })).toBeVisible();
    }
    await expect(
      page.getByText(
        'Construction, farming, or warehouse work with heavy lifting all day.',
      ),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Got it' }).click();
    await expect(
      page.getByRole('heading', { name: 'Choosing your activity level' }),
    ).toBeHidden();
  });

  test('skips the estimate and keeps default targets', async ({ page }) => {
    await page.goto('/sign-in');
    await page.getByLabel('Create a new profile').click();
    await page.getByLabel('Name').fill('New User');

    const createProfile = page.getByRole('button', {
      name: 'Create profile',
    });
    await expect(createProfile).toBeDisabled();
    await page.getByRole('button', { name: 'Skip the estimate' }).click();

    await page
      .getByRole('textbox', { name: 'API key' })
      .fill('test-gemini-key');
    await page.getByRole('button', { name: 'Save and continue' }).click();
    await page.getByRole('button', { name: 'Start logging' }).click();

    await expect(
      page.getByRole('progressbar', {
        name: nutrientProgress('Calories', 0, TEST_TARGETS.calories, 'kcal'),
      }),
    ).toBeVisible();
  });

  test('starts fresh from the create-profile action', async ({ page }) => {
    await page.goto('/onboarding');

    await expect(
      page.getByRole('heading', {
        name: 'What should we call you?',
        level: 1,
      }),
    ).toBeVisible();

    await page.goto('/sign-in');
    await page.getByLabel('Create a new profile').click();

    await expect(page.getByText('Step 1 of 3')).toBeVisible();
  });

  test('discards the new profile when going back from the AI key step', async ({
    page,
  }) => {
    await page.goto('/sign-in');
    await page.getByLabel('Create a new profile').click();
    await fillProfile(page, 'Temp User');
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

    await expect(page.getByText('Step 1 of 3')).toBeVisible();
    await page.getByRole('button', { name: 'Exit onboarding' }).click();

    await expect(
      page.getByRole('heading', { name: 'Get started here', level: 1 }),
    ).toBeVisible();
  });

  test('runs the flow with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/sign-in');
    await page.getByLabel('Create a new profile').click();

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

    await expect(
      page.getByRole('heading', {
        name: 'What should we call you?',
        level: 1,
      }),
    ).toBeVisible();
    await expect(page.getByText('Step 1 of 3')).toBeVisible();

    await page.reload();

    await expect(
      page.getByRole('heading', {
        name: 'What should we call you?',
        level: 1,
      }),
    ).toBeVisible();
    await expect(page.getByText('Step 1 of 3')).toBeVisible();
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

    await expect(
      page.getByRole('heading', { name: 'Add your free AI key', level: 1 }),
    ).toBeVisible();
  });

  test('frames installation around data continuity on iOS', async ({
    browser,
  }) => {
    const context = await browser.newContext({ userAgent: IOS_USER_AGENT });
    const page = await context.newPage();

    await page.goto('/sign-in');
    await page.getByLabel('Create a new profile').click();

    await expect(
      page.getByRole('heading', {
        name: 'Keep twig.log one tap away',
        level: 1,
      }),
    ).toBeVisible();
    await expect(page.getByText('Step 1 of 4')).toBeVisible();
    await expect(
      page.getByText(/one tap to open, full screen, and available offline/),
    ).toBeVisible();
    await expect(
      page.getByText(/Apple keeps Safari data separate/),
    ).toBeVisible();
    await expect(page.getByText(/Share → Add to Home Screen/)).toBeVisible();
    await expect(page.getByText(/no App Store download/)).toBeVisible();
    await expect(page.getByText(/transfer or import your data/)).toBeVisible();

    await page.getByRole('button', { name: 'Try in browser first' }).click();
    await expect(
      page.getByRole('heading', {
        name: 'What should we call you?',
        level: 1,
      }),
    ).toBeVisible();

    await context.close();
  });
});

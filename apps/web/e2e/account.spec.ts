import { expect, test } from '@playwright/test';
import { seed, TEST_USER } from './seed';
import { IOS_USER_AGENT } from './support';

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

test('creates a Home Screen transfer code on iOS in Safari', async ({
  browser,
}) => {
  const context = await browser.newContext({ userAgent: IOS_USER_AGENT });
  const page = await context.newPage();
  await seed(page);

  await page.goto('/account');
  await expect(
    page.getByRole('heading', { name: 'Move data to Home Screen app' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Restore browser session' }),
  ).toHaveCount(0);

  await page.getByRole('button', { name: 'Create transfer code' }).click();

  await expect(page.getByLabel('Transfer code')).toHaveValue(/^twiglog1\./);
  await expect(page.getByRole('button', { name: 'Copy code' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy link' })).toBeVisible();

  await context.close();
});

test('restores a browser session from a transfer link', async ({ browser }) => {
  const context = await browser.newContext({ userAgent: IOS_USER_AGENT });
  const page = await context.newPage();
  await seed(page);

  await page.goto('/account');
  await page.getByRole('button', { name: 'Create transfer code' }).click();
  const code = await page.getByLabel('Transfer code').inputValue();

  await page.goto(`/account#import=${encodeURIComponent(code)}`);

  await expect(
    page.getByRole('heading', { name: 'Restore browser session?' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Replace data' }).click();
  await expect(page.getByText('Browser session restored.')).toBeVisible();

  await context.close();
});

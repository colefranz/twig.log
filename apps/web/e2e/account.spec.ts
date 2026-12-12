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
  await page.getByLabel('Name').fill(TEST_USER);
  await page.getByRole('button', { name: 'Skip the estimate' }).click();

  await expect(
    page.getByRole('heading', { name: 'Add your free AI key', level: 1 }),
  ).toBeVisible();
  await page.getByRole('textbox', { name: 'API key' }).fill('test-gemini-key');
  await page.getByRole('button', { name: 'Save and continue' }).click();
  await page.getByRole('button', { name: 'Start logging' }).click();

  await expect(
    page.getByRole('heading', { name: 'Today', level: 1 }),
  ).toBeVisible();
  await expect(page.getByText('Oats')).toHaveCount(0);
});

test('opens one backup accordion at a time', async ({ page }) => {
  await seed(page);

  await page.goto('/account');

  const automatic = page.getByRole('button', { name: /Automatic backup/ });
  const portable = page.getByRole('button', { name: /Portable file/ });

  await expect(automatic).toHaveAttribute('aria-expanded', 'false');
  await expect(portable).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('img', { name: 'Not set up' })).toBeVisible();

  await portable.click();
  await expect(portable).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('button', { name: 'Import Data' })).toBeVisible();

  await automatic.click();
  await expect(automatic).toHaveAttribute('aria-expanded', 'true');
  await expect(portable).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('button', { name: 'Import Data' })).toBeHidden();
  await expect(page.getByLabel('Personal access token')).toBeVisible();
});

test('copies a transfer code on the account page', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await seed(page);

  await page.goto('/account');
  await expect(
    page.getByRole('heading', {
      name: 'Bring your data into the installed app',
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Restore transfer' }),
  ).toHaveCount(0);

  await page.getByRole('button', { name: 'Copy code' }).click();

  await expect(page.getByText('Transfer code copied.')).toBeVisible();
  await expect(page.getByLabel('Transfer code')).toHaveCount(0);

  const code = await page.evaluate(() => navigator.clipboard.readText());
  expect(code).toMatch(/^twiglog1\./);
});

test('restores from the clipboard on a fresh device', async ({ browser }) => {
  const source = await browser.newContext();
  await source.grantPermissions(['clipboard-read', 'clipboard-write']);
  const sourcePage = await source.newPage();
  await seed(sourcePage);

  await sourcePage.goto('/account');
  await sourcePage
    .getByLabel('API key', { exact: true })
    .fill('test-gemini-key');
  await sourcePage.getByRole('button', { name: 'Save key' }).click();
  await expect(
    sourcePage.getByText('Gemini API key saved on this device.'),
  ).toBeVisible();
  await sourcePage.getByRole('button', { name: 'Copy code' }).click();
  const code = await sourcePage.evaluate(() => navigator.clipboard.readText());
  expect(code).toMatch(/^twiglog1\./);

  const target = await browser.newContext();
  await target.grantPermissions(['clipboard-read', 'clipboard-write']);
  const targetPage = await target.newPage();
  await targetPage.goto('/sign-in');
  await targetPage.getByRole('button', { name: /Switching devices\?/ }).click();
  await targetPage.bringToFront();
  await targetPage.evaluate(
    (text) => navigator.clipboard.writeText(text),
    code,
  );

  await targetPage
    .getByRole('button', { name: 'Restore from clipboard' })
    .click();

  await expect(
    targetPage.getByRole('heading', { name: 'Restore transfer?' }),
  ).toBeVisible();
  await expect(
    targetPage.getByText('It also includes your Gemini API key.'),
  ).toBeVisible();
  await targetPage.getByRole('button', { name: 'Replace data' }).click();

  await expect(
    targetPage.getByRole('heading', { name: 'Today', level: 1 }),
  ).toBeVisible();
  await expect(targetPage.getByText(TEST_USER)).toBeVisible();

  await targetPage.goto('/account');
  await expect(targetPage.getByLabel('API key', { exact: true })).toHaveValue(
    'test-gemini-key',
  );

  await source.close();
  await target.close();
});

test('explains when the clipboard cannot be read', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByRole('button', { name: /Switching devices\?/ }).click();

  await page.getByRole('button', { name: 'Restore from clipboard' }).click();

  await expect(page.getByText(/Couldn’t read the clipboard/)).toBeVisible();
  await expect(page.getByLabel('Transfer code or link')).toHaveCount(0);
});

import { expect, test } from '@playwright/test';
import { FakeGistApi } from './fake-gist';
import { createBackup, RESTORED_USER } from './fixtures';

test('restores a backup and signs in without onboarding', async ({ page }) => {
  await page.goto('/sign-in');

  await expect(page.getByText('Switching devices?')).toBeVisible();
  const restoreToggle = page.getByRole('button', { name: /Switching devices/ });
  await expect(restoreToggle).toHaveAttribute('aria-expanded', 'false');
  await restoreToggle.click();

  await page.locator('input[type="file"]').setInputFiles({
    name: 'twiglog-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(createBackup())),
  });

  await expect(
    page.getByRole('heading', { name: 'Replace local data?' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Replace data' }).click();

  await expect(
    page.getByRole('heading', { name: 'Today', level: 1 }),
  ).toBeVisible();
  await expect(page.getByText('Oats')).toBeVisible();

  await page.goto('/onboarding');
  await expect(
    page.getByRole('heading', { name: 'Today', level: 1 }),
  ).toBeVisible();
});

test('restores a gist backup and signs in without onboarding', async ({
  page,
}) => {
  const api = new FakeGistApi();
  api.setContent(createBackup());
  await api.install(page);

  await page.goto('/sign-in');
  await page.getByRole('button', { name: /Switching devices/ }).click();
  await page.getByLabel('GitHub token').fill('ghp_test_token');
  await page.getByRole('button', { name: 'Connect', exact: true }).click();

  await expect(
    page.getByRole('heading', { name: 'Today', level: 1 }),
  ).toBeVisible();
  await expect(page.getByText('Oats')).toBeVisible();
});

test('migrates legacy sync keys and syncs automatically when the app opens', async ({
  page,
}) => {
  const api = new FakeGistApi();
  api.setContent(createBackup());
  await api.install(page);

  await page.addInitScript(() => {
    localStorage.setItem(
      'branz_gist_backup',
      JSON.stringify({
        enabled: true,
        fileId: 'gist-e2e-1',
        lastSyncedAt: '2026-12-01T00:00:00.000Z',
        pendingChanges: false,
      }),
    );
    localStorage.setItem(
      'branz_gist_token',
      JSON.stringify({ token: 'ghp_test_token' }),
    );
  });

  await page.goto('/sign-in');
  await expect(
    page.getByRole('heading', { name: 'Today', level: 1 }),
  ).toBeVisible();
  await expect(page.getByText('Oats')).toBeVisible();

  const stored = await page.evaluate(() => ({
    connection: localStorage.getItem('branz_gist_connection'),
    token: localStorage.getItem('branz_gist_token'),
    backup: localStorage.getItem('branz_gist_backup'),
  }));
  expect(stored.connection).toContain('ghp_test_token');
  expect(stored.token).toBeNull();
  expect(stored.backup).toBeNull();

  api.addRemoteEntry('Synced Roll');
  await page.reload();
  await expect(page.getByText('Synced Roll')).toBeVisible();
});

test('auto-syncs with a stored connection and signs in without a profile', async ({
  page,
}) => {
  const api = new FakeGistApi();
  api.setContent(createBackup());
  await api.install(page);

  await page.addInitScript(() => {
    localStorage.setItem(
      'branz_gist_connection',
      JSON.stringify({ token: 'ghp_test_token', gistId: 'gist-e2e-1' }),
    );
  });

  await page.goto('/sign-in');
  await expect(
    page.getByRole('heading', { name: 'Today', level: 1 }),
  ).toBeVisible();
  await expect(page.getByText('Oats')).toBeVisible();
  await expect(page.getByText(RESTORED_USER)).toBeVisible();
});

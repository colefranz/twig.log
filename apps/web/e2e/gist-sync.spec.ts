import { expect, test } from '@playwright/test';
import { FakeGistApi, TOKEN } from './fake-gist';
import { seed } from './seed';

test('connects to a Gist, pushes local changes, and merges on reopen', async ({
  page,
}) => {
  const api = new FakeGistApi();
  await api.install(page);
  await seed(page, {
    logEntries: [{ name: 'Banana', calories: 105, protein: 1, carbs: 27 }],
  });

  await page.goto('/account');
  await page.getByRole('button', { name: /Automatic backup/ }).click();
  await page.getByLabel('GitHub token').fill(TOKEN);
  await page.getByRole('button', { name: 'Connect', exact: true }).click();

  await expect(page.getByText('Status: Synced')).toBeVisible();
  await expect(page.getByLabel('GitHub token')).toHaveCount(0);
  expect(api.reads).toBe(1);
  expect(api.creates).toBe(1);
  expect(api.patches).toBe(0);

  await page.goto('/home');
  await expect.poll(() => api.reads).toBe(2);
  await page.getByRole('button', { name: 'Delete Banana' }).click();

  await expect.poll(() => api.patches).toBe(1);
  expect(api.writes).toBe(2);
  expect(api.reads).toBe(2);

  api.addRemoteEntry('Remote Roll');
  await page.reload();
  await expect(page.getByText('Remote Roll')).toBeVisible();
  await expect.poll(() => api.reads).toBe(3);

  await page.waitForTimeout(600);
  expect(api.writes).toBe(2);
  expect(api.creates).toBe(1);
  expect(api.patches).toBe(1);
});

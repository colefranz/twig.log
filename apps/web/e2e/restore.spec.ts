import { expect, test } from '@playwright/test';
import { TEST_TARGETS } from './support';

const PERSON_ID = '11111111-1111-4111-8111-111111111111';
const LOG_ENTRY_ID = '22222222-2222-4222-8222-222222222222';
const RESTORED_USER = 'Restored User';

function createBackup() {
  const now = new Date().toISOString();
  const today = new Date().toLocaleDateString('en-CA');

  return {
    version: 1,
    exportedAt: now,
    people: [
      {
        id: PERSON_ID,
        name: RESTORED_USER,
        nameKey: RESTORED_USER.toLowerCase(),
        targetCalories: TEST_TARGETS.calories,
        targetProtein: TEST_TARGETS.protein,
        targetCarbs: TEST_TARGETS.carbs,
        targetFat: TEST_TARGETS.fat,
        targetFibre: TEST_TARGETS.fibre,
        targetSalt: 0,
        targetSugar: 0,
        nutrientStates: {
          calories: { targeted: true, hidden: false },
          protein: { targeted: true, hidden: false },
          carbs: { targeted: true, hidden: false },
          fat: { targeted: false, hidden: false },
          fibre: { targeted: false, hidden: false },
          salt: { targeted: false, hidden: true },
          sugar: { targeted: false, hidden: true },
        },
        nutrientOrder: [
          'calories',
          'protein',
          'carbs',
          'fat',
          'fibre',
          'salt',
          'sugar',
        ],
        tdeeProfile: null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      },
    ],
    logEntries: [
      {
        id: LOG_ENTRY_ID,
        personId: PERSON_ID,
        loggedDate: today,
        loggedAt: now,
        name: 'Oats',
        calories: 300,
        protein: 10,
        carbs: 50,
        fat: 5,
        fibre: 8,
        salt: 0,
        sugar: 1,
        status: 'eaten',
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      },
    ],
    catalogItems: [],
  };
}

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
  const gist = {
    id: '33333333-3333-4333-8333-333333333333',
    updated_at: new Date().toISOString(),
    files: {
      'twig-log-snapshot.json': {
        filename: 'twig-log-snapshot.json',
        content: JSON.stringify(createBackup()),
      },
    },
  };

  await page.route('https://api.github.com/**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/gists') {
      await route.fulfill({ json: [gist] });
      return;
    }
    if (url.pathname === `/gists/${gist.id}`) {
      await route.fulfill({ json: gist });
      return;
    }
    await route.fulfill({ status: 404, json: {} });
  });

  await page.goto('/sign-in');
  await page.getByRole('button', { name: /Switching devices/ }).click();
  await page.getByLabel('Personal access token').fill('ghp_test_token');
  await page.getByRole('button', { name: 'Connect GitHub Gist' }).click();

  await expect(
    page.getByRole('heading', { name: 'Today', level: 1 }),
  ).toBeVisible();
  await expect(page.getByText('Oats')).toBeVisible();
});

test('syncs automatically when the app opens', async ({ page }) => {
  const gist = {
    id: '44444444-4444-4444-8444-444444444444',
    updated_at: '2026-12-12T00:00:00.000Z',
    files: {
      'twig-log-snapshot.json': {
        filename: 'twig-log-snapshot.json',
        content: JSON.stringify(createBackup()),
      },
    },
  };

  await page.route('https://api.github.com/**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    const url = new URL(route.request().url());
    if (url.pathname === `/gists/${gist.id}`) {
      await route.fulfill({ json: gist });
      return;
    }
    await route.fulfill({ status: 404, json: {} });
  });

  await page.addInitScript(
    ({ fileId }) => {
      localStorage.setItem(
        'branz_gist_backup',
        JSON.stringify({
          enabled: true,
          fileId,
          lastSyncedAt: '2026-12-01T00:00:00.000Z',
          pendingChanges: false,
        }),
      );
      localStorage.setItem(
        'branz_gist_token',
        JSON.stringify({ token: 'ghp_test_token' }),
      );
    },
    { fileId: gist.id },
  );

  await page.goto('/sign-in');
  await page.getByText(RESTORED_USER).click();
  await expect(page.getByText('Oats')).toBeVisible();

  const updated = createBackup();
  updated.logEntries.push({
    ...updated.logEntries[0],
    id: '55555555-5555-4555-8555-555555555555',
    name: 'Synced Roll',
    updatedAt: new Date().toISOString(),
  });
  gist.updated_at = new Date().toISOString();
  gist.files['twig-log-snapshot.json'].content = JSON.stringify(updated);

  await page.reload();
  await expect(page.getByText('Syncing backup…')).toBeVisible();
  await expect(page.getByText('Synced Roll')).toBeVisible();
});

import { expect, test } from '@playwright/test';
import { mockAi, TEST_GEMINI_KEY } from './ai';
import { seed } from './seed';

test('queues an offline AI submission and logs it on reconnect', async ({
  page,
  context,
}) => {
  await mockAi(page, {
    parseMeals: {
      items: [
        {
          name: 'Oats',
          calories: 300,
          protein: 10,
          carbs: 54,
          rationale: 'Estimated one standard bowl of oats.',
        },
      ],
    },
  });
  await seed(page);

  await context.setOffline(true);
  await page.getByRole('textbox', { name: 'Food log' }).fill('bowl of oats');
  await page.getByRole('button', { name: 'Log food' }).click();

  await expect(
    page.getByText('1 queued — tap to view and retry.'),
  ).toBeVisible();
  await page.getByRole('button', { name: /1 queued/ }).click();

  await expect(page.getByRole('heading', { name: 'Queue' })).toBeVisible();
  await expect(page.getByText(/You are offline/)).toBeVisible();
  await expect(page.getByText('bowl of oats')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove' })).toBeVisible();

  await context.setOffline(false);

  await expect(page.getByText('Nothing queued.')).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('button', { name: 'Edit Oats' })).toBeVisible();
  const toast = page.getByRole('status', { name: 'Logged: Oats' });
  await expect(toast).toBeVisible();
  await expect(
    toast.getByText('Estimated one standard bowl of oats.'),
  ).toBeVisible();
});

test('queues a failed online AI request with a countdown and allows removal', async ({
  page,
}) => {
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    ['branz_gemini_api_key', TEST_GEMINI_KEY] as const,
  );
  await page.route('https://generativelanguage.googleapis.com/**', (route) =>
    route.fulfill({ status: 500, body: 'Gemini failure' }),
  );
  await seed(page);

  await page.getByRole('textbox', { name: 'Food log' }).fill('bowl of oats');
  await page.getByRole('button', { name: 'Log food' }).click();

  await expect(
    page.getByText('1 queued — tap to view and retry.'),
  ).toBeVisible();
  await page.getByRole('button', { name: /1 queued/ }).click();

  await expect(page.getByText(/Retrying in \d+s/)).toBeVisible();
  await expect(page.getByText('bowl of oats')).toBeVisible();

  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText('Nothing queued.')).toBeVisible();
});

test('shows queued photo and food attachments', async ({ page, context }) => {
  await mockAi(page, {
    parseMeals: {
      items: [
        {
          name: 'Snack',
          calories: 105,
          protein: 1,
          carbs: 27,
          rationale: 'Estimated one small snack.',
        },
      ],
    },
  });
  await seed(page, {
    catalogItems: [{ name: 'Banana', calories: 105, protein: 1, carbs: 27 }],
  });

  await context.setOffline(true);
  await page.locator('input[type="file"][multiple]').setInputFiles({
    name: 'meal.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64',
    ),
  });
  await expect(page.getByRole('img', { name: 'Attachment 1' })).toBeVisible();

  await page.getByRole('textbox', { name: 'Food log' }).fill('snack');
  await page.getByRole('textbox', { name: 'Search catalog' }).fill('ban');
  await page
    .getByRole('list', { name: 'Catalog search results' })
    .getByRole('button', { name: /Banana/ })
    .click();
  await expect(
    page.getByRole('button', { name: /Banana · 105/ }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Log food' }).click();

  await page.getByRole('button', { name: /1 queued/ }).click();

  await expect(page.getByRole('img', { name: 'Attachment 1' })).toBeVisible();
  await expect(page.getByText('Banana · 105')).toBeVisible();
  await expect(page.getByText('snack')).toBeVisible();
});

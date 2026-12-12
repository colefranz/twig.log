import { expect, test } from '@playwright/test';
import { seed } from './seed';

test('shows the welcome landing with get-started CTAs and a legal footer', async ({
  page,
}) => {
  await page.goto('/');

  await expect(
    page.getByRole('heading', { name: 'Welcome to twig.log', level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole('img', { name: 'twig.log' })).toBeVisible();
  await expect(
    page.getByRole('group', { name: 'twig.log demo screenshots' }),
  ).toBeVisible();
  await expect(page.getByText('The sparkle means AI')).toBeVisible();
  await expect(page.getByText('Your data stays with you')).toBeVisible();
  await expect(page.getByText('Open source, in plain English')).toBeVisible();

  const getStarted = page.getByRole('link', { name: 'Get started' });
  await expect(getStarted).toHaveCount(2);
  await expect(getStarted.first()).toBeVisible();
  await expect(getStarted.last()).toBeVisible();

  const footer = page.locator('footer');
  await expect(
    footer.getByRole('link', { name: 'Privacy Policy' }),
  ).toBeVisible();
  await expect(
    footer.getByRole('link', { name: 'Terms of Service' }),
  ).toBeVisible();

  await getStarted.first().click();

  await expect(
    page.getByRole('heading', { name: 'Get started here', level: 1 }),
  ).toBeVisible();
});

test('redirects a signed-in visitor from / to /home', async ({ page }) => {
  await seed(page);

  await page.goto('/');

  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(
    page.getByRole('heading', { name: 'Today', level: 1 }),
  ).toBeVisible();
});

test('shows the landing at /info to a signed-in visitor via the header brand', async ({
  page,
}) => {
  await seed(page);

  await page.getByRole('link', { name: 'twig.log' }).click();

  await expect(page).toHaveURL(/\/info\/?$/);
  await expect(
    page.getByRole('heading', { name: 'Welcome to twig.log', level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Home' })).toHaveAttribute(
    'aria-selected',
    'false',
  );
});

test('redirects a signed-out visitor from /home to sign-in', async ({
  page,
}) => {
  await page.goto('/home');

  await expect(page).toHaveURL(/\/sign-in\/?$/);
  await expect(
    page.getByRole('heading', { name: 'Get started here', level: 1 }),
  ).toBeVisible();
});

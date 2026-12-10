import { expect, type Page } from '@playwright/test';

export const TEST_USER = 'E2E User';

export const IOS_USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

export const TEST_TARGETS = {
  calories: 2200,
  protein: 160,
  carbs: 220,
  fat: 70,
  fibre: 30,
} as const;

export interface DayScenario {
  label: string;
  offset: number;
}

export const DAY_SCENARIOS: readonly DayScenario[] = [
  { label: 'today', offset: 0 },
  { label: 'the previous day', offset: -1 },
];

export function nutrientProgress(
  label: string,
  current: number,
  target: number,
  unit: string,
): RegExp {
  return new RegExp(`${label}: ${current} of ${target} ${unit} eaten`);
}

export async function openDay(page: Page, offset: number): Promise<void> {
  const heading = page.getByRole('heading', { level: 1 });
  const previousDay = page.getByRole('button', { name: 'Previous day' });

  for (let step = 0; step < -offset; step += 1) {
    const before = await heading.textContent();
    await previousDay.click();
    await expect(heading).not.toHaveText(before ?? '');
  }

  if (offset < 0) {
    await expect(page.getByRole('button', { name: 'Next day' })).toBeEnabled();
  }
}

export async function returnToToday(page: Page): Promise<void> {
  const heading = page.getByRole('heading', { level: 1 });
  const nextDay = page.getByRole('button', { name: 'Next day' });

  while (await nextDay.isEnabled()) {
    const before = await heading.textContent();
    await nextDay.click();
    await expect(heading).not.toHaveText(before ?? '');
  }
}

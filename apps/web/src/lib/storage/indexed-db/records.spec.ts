import type { LogEntry } from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import { sumTotals } from './records';

function entry(overrides: Partial<LogEntry> = {}): LogEntry {
  return {
    id: crypto.randomUUID(),
    personId: crypto.randomUUID(),
    loggedDate: '2026-11-29',
    loggedAt: '2026-11-29T08:00:00.000Z',
    name: 'Oats',
    calories: 100,
    protein: 10,
    carbs: 20,
    status: 'eaten',
    createdAt: '2026-11-29T08:00:00.000Z',
    ...overrides,
  };
}

describe('sumTotals', () => {
  it('sums every nutrient field', () => {
    const totals = sumTotals([
      entry(),
      entry({ calories: 250, protein: 25, carbs: 50 }),
    ]);

    expect(totals).toEqual({ calories: 350, protein: 35, carbs: 70 });
  });

  it('returns zero totals for an empty log', () => {
    expect(sumTotals([])).toEqual({ calories: 0, protein: 0, carbs: 0 });
  });
});

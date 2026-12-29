import {
  defaultNutrientStates,
  defaultNutrientTargets,
  emptyNutrientValues,
  NUTRIENT_KEYS,
  type LogEntry,
  type LogEntryStatus,
} from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import {
  buildNutrientTrends,
  trendCsvFilename,
  TRENDS_RANGE_LABELS,
  trendsWindow,
  toTrendCsv,
} from './trends';

interface EntryOptions {
  readonly date: string;
  readonly calories?: number;
  readonly protein?: number;
  readonly name?: string;
  readonly status?: LogEntryStatus;
}

function logEntry({
  date,
  calories = 0,
  protein = 0,
  name = 'Meal',
  status = 'eaten',
}: EntryOptions): LogEntry {
  return {
    id: crypto.randomUUID(),
    personId: crypto.randomUUID(),
    loggedDate: date,
    loggedAt: `${date}T12:00:00.000Z`,
    name,
    ...emptyNutrientValues(),
    calories,
    protein,
    status,
    createdAt: `${date}T12:00:00.000Z`,
  };
}

describe('trendsWindow', () => {
  it('spans calendar days ending today', () => {
    expect(trendsWindow('7D', '2026-12-07')).toEqual({
      from: '2026-12-01',
      to: '2026-12-07',
      days: 7,
      bucket: 'day',
    });
  });

  it('spans one calendar month ending today', () => {
    expect(trendsWindow('1M', '2026-12-07')).toEqual({
      from: '2026-11-08',
      to: '2026-12-07',
      days: 30,
      bucket: 'day',
    });
    expect(trendsWindow('1M', '2026-03-31')).toEqual({
      from: '2026-03-01',
      to: '2026-03-31',
      days: 31,
      bucket: 'day',
    });
  });

  it('buckets three months into 13 full weeks', () => {
    expect(trendsWindow('3M', '2026-12-07')).toEqual({
      from: '2026-09-08',
      to: '2026-12-07',
      days: 91,
      bucket: 'week',
    });
  });

  it('names each range for the subtitle', () => {
    expect(TRENDS_RANGE_LABELS).toEqual({
      '7D': 'Last 7 days',
      '1M': 'Last month',
      '3M': 'Last 3 months',
      '1Y': 'Last 12 months',
    });
  });

  it('buckets a year into calendar months', () => {
    expect(trendsWindow('1Y', '2026-12-07')).toEqual({
      from: '2025-12-09',
      to: '2026-12-07',
      days: 364,
      bucket: 'month',
    });
  });
});

describe('buildNutrientTrends', () => {
  const states = defaultNutrientStates();
  const targets = defaultNutrientTargets();

  it('ignores untracked days and planned and out-of-range entries', () => {
    const [calories] = buildNutrientTrends({
      entries: [
        logEntry({ date: '2026-12-07', calories: 700 }),
        logEntry({ date: '2026-12-06', calories: 999, status: 'planned' }),
        logEntry({ date: '2026-11-01', calories: 500 }),
      ],
      window: trendsWindow('7D', '2026-12-07'),
      targets,
      states,
      order: NUTRIENT_KEYS,
    });

    expect(calories).toMatchObject({
      key: 'calories',
      points: [{ slot: 6, value: 700 }],
      average: 700,
      targetRange: { min: 2090, max: 2310 },
      hasTarget: true,
    });
    expect(calories?.slots).toHaveLength(7);
    expect(calories?.slots[6]).toEqual({
      label: '7',
      title: 'Mon, 7 Dec',
    });
  });

  it('ignores zero totals per nutrient instead of untracked days', () => {
    const trends = buildNutrientTrends({
      entries: [
        logEntry({ date: '2026-12-06', protein: 20 }),
        logEntry({ date: '2026-12-07', calories: 700, protein: 10 }),
      ],
      window: trendsWindow('7D', '2026-12-07'),
      targets,
      states,
      order: NUTRIENT_KEYS,
    });
    const calories = trends.find((trend) => trend.key === 'calories');
    const protein = trends.find((trend) => trend.key === 'protein');

    expect(calories?.points).toEqual([{ slot: 6, value: 700 }]);
    expect(calories?.average).toBe(700);
    expect(protein?.points).toEqual([
      { slot: 5, value: 20 },
      { slot: 6, value: 10 },
    ]);
    expect(protein?.average).toBe(15);
  });

  it('keeps slot positions across gaps in the data', () => {
    const [calories] = buildNutrientTrends({
      entries: [
        logEntry({ date: '2026-12-01', calories: 800 }),
        logEntry({ date: '2026-12-03', calories: 600 }),
      ],
      window: trendsWindow('7D', '2026-12-07'),
      targets,
      states,
      order: NUTRIENT_KEYS,
    });

    expect(calories?.points).toEqual([
      { slot: 0, value: 800 },
      { slot: 2, value: 600 },
    ]);
    expect(calories?.average).toBe(700);
  });

  it('averages calendar months and omits hidden nutrients', () => {
    const trends = buildNutrientTrends({
      entries: [
        logEntry({ date: '2026-12-07', calories: 700 }),
        logEntry({ date: '2026-06-10', calories: 1300 }),
      ],
      window: trendsWindow('1Y', '2026-12-07'),
      targets,
      states,
      order: NUTRIENT_KEYS,
    });
    const calories = trends.find((trend) => trend.key === 'calories');

    expect(calories?.slots).toHaveLength(13);
    expect(calories?.slots[6]).toEqual({
      label: 'Jun',
      title: 'June 2026',
    });
    expect(calories?.slots[12]).toEqual({
      label: 'Dec',
      title: 'December 2026',
    });
    expect(calories?.points).toEqual([
      { slot: 6, value: 1300 },
      { slot: 12, value: 700 },
    ]);
    expect(calories?.average).toBe(1000);
    expect(trends.map((trend) => trend.key)).toContain('salt');
    expect(trends.map((trend) => trend.key)).toContain('sugar');
  });

  it('labels weekly buckets with their start day and span', () => {
    const [calories] = buildNutrientTrends({
      entries: [],
      window: trendsWindow('3M', '2026-12-07'),
      targets,
      states,
      order: NUTRIENT_KEYS,
    });

    expect(calories?.slots).toHaveLength(13);
    expect(calories?.slots[0]).toEqual({
      label: '8',
      title: '8 Sep – 14 Sep',
    });
    expect(calories?.slots[12]).toEqual({
      label: '1',
      title: '1 Dec – 7 Dec',
    });
  });

  it('averages only days with nonzero values within a bucket', () => {
    const trends = buildNutrientTrends({
      entries: [
        logEntry({ date: '2026-09-08', calories: 800 }),
        logEntry({ date: '2026-12-01', calories: 200 }),
        logEntry({ date: '2026-12-02', calories: 200 }),
      ],
      window: trendsWindow('3M', '2026-12-07'),
      targets,
      states,
      order: NUTRIENT_KEYS,
    });
    const calories = trends.find((trend) => trend.key === 'calories');

    expect(calories?.points).toEqual([
      { slot: 0, value: 800 },
      { slot: 12, value: 200 },
    ]);
    expect(calories?.average).toBe(400);
  });
});

describe('toTrendCsv', () => {
  const states = defaultNutrientStates();
  const targets = defaultNutrientTargets();

  it('writes daily rows with blank untargeted cells and escaped meals', () => {
    const csv = toTrendCsv({
      entries: [
        logEntry({
          date: '2026-12-07',
          calories: 700,
          protein: 20,
          name: 'Eggs, "fried"',
        }),
        logEntry({ date: '2026-12-07', calories: 50, name: 'Toast' }),
        logEntry({
          date: '2026-12-06',
          calories: 300,
          name: 'Planned',
          status: 'planned',
        }),
      ],
      window: trendsWindow('7D', '2026-12-07'),
      targets,
      states,
    });
    const rows = csv.split('\n');

    expect(rows[0]).toBe(
      'date,calories_kcal,calorie_target,protein_g,protein_target,carbs_g,carb_target,fat_g,fat_target,fibre_g,fibre_target,sugar_g,salt_g,meals_logged',
    );
    expect(rows).toHaveLength(8);
    expect(rows.at(-1)).toBe(
      '2026-12-07,750,2200,20,160,0,220,0,70,0,30,0,0,"Eggs, ""fried""; Toast"',
    );
    expect(rows[1]).toBe('2026-12-01,0,2200,0,160,0,220,0,70,0,30,0,0,');
  });

  it('keeps one daily row per day across a year', () => {
    const csv = toTrendCsv({
      entries: [],
      window: trendsWindow('1Y', '2026-12-07'),
      targets,
      states,
    });

    expect(csv.split('\n')).toHaveLength(365);
  });
});

describe('trendCsvFilename', () => {
  it('slugs the person name', () => {
    expect(trendCsvFilename(' Cole Smith ', '2026-12-07')).toBe(
      'twig-log-cole-smith-2026-12-07.csv',
    );
  });
});

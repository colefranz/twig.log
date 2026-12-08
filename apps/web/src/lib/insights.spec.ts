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
  insightCsvFilename,
  INSIGHTS_RANGE_LABELS,
  insightsWindow,
  toInsightCsv,
} from './insights';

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

describe('insightsWindow', () => {
  it('spans calendar days ending today', () => {
    expect(insightsWindow('7D', '2026-12-07')).toEqual({
      from: '2026-12-01',
      to: '2026-12-07',
      days: 7,
      bucket: 'day',
    });
  });

  it('spans one calendar month ending today', () => {
    expect(insightsWindow('1M', '2026-12-07')).toEqual({
      from: '2026-11-08',
      to: '2026-12-07',
      days: 30,
      bucket: 'day',
    });
    expect(insightsWindow('1M', '2026-03-31')).toEqual({
      from: '2026-03-01',
      to: '2026-03-31',
      days: 31,
      bucket: 'day',
    });
  });

  it('buckets three months into 13 full weeks', () => {
    expect(insightsWindow('3M', '2026-12-07')).toEqual({
      from: '2026-09-08',
      to: '2026-12-07',
      days: 91,
      bucket: 'week',
    });
  });

  it('names each range for the subtitle', () => {
    expect(INSIGHTS_RANGE_LABELS).toEqual({
      '7D': 'Last 7 days',
      '1M': 'Last month',
      '3M': 'Last 3 months',
      '1Y': 'Last 12 months',
    });
  });

  it('buckets a year into calendar months', () => {
    expect(insightsWindow('1Y', '2026-12-07')).toEqual({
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

  it('zero-fills missing days and ignores planned and out-of-range entries', () => {
    const [calories] = buildNutrientTrends({
      entries: [
        logEntry({ date: '2026-12-07', calories: 700 }),
        logEntry({ date: '2026-12-06', calories: 999, status: 'planned' }),
        logEntry({ date: '2026-11-01', calories: 500 }),
      ],
      window: insightsWindow('7D', '2026-12-07'),
      targets,
      states,
      order: NUTRIENT_KEYS,
    });

    expect(calories).toMatchObject({
      key: 'calories',
      points: [0, 0, 0, 0, 0, 0, 700],
      average: 700,
      target: 2200,
      hasTarget: true,
    });
  });

  it('averages calendar months and omits hidden nutrients', () => {
    const trends = buildNutrientTrends({
      entries: [
        logEntry({ date: '2026-12-07', calories: 700 }),
        logEntry({ date: '2026-06-10', calories: 1300 }),
      ],
      window: insightsWindow('1Y', '2026-12-07'),
      targets,
      states,
      order: NUTRIENT_KEYS,
    });
    const calories = trends.find((trend) => trend.key === 'calories');

    expect(calories?.points).toHaveLength(13);
    expect(calories?.points[0]).toBe(0);
    expect(calories?.points[6]).toBe(1300);
    expect(calories?.points.at(-1)).toBe(700);
    expect(calories?.average).toBe(1000);
    expect(trends.map((trend) => trend.key)).not.toContain('salt');
    expect(trends.map((trend) => trend.key)).not.toContain('sugar');
  });

  it('averages only tracked days within a bucket', () => {
    const trends = buildNutrientTrends({
      entries: [
        logEntry({ date: '2026-09-08', calories: 800 }),
        logEntry({ date: '2026-12-01', calories: 200 }),
        logEntry({ date: '2026-12-02', calories: 200 }),
      ],
      window: insightsWindow('3M', '2026-12-07'),
      targets,
      states,
      order: NUTRIENT_KEYS,
    });
    const calories = trends.find((trend) => trend.key === 'calories');

    expect(calories?.points[0]).toBe(800);
    expect(calories?.points.at(-1)).toBe(200);
    expect(calories?.average).toBe(400);
  });
});

describe('toInsightCsv', () => {
  const states = defaultNutrientStates();
  const targets = defaultNutrientTargets();

  it('writes daily rows with blank untargeted cells and escaped meals', () => {
    const csv = toInsightCsv({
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
      window: insightsWindow('7D', '2026-12-07'),
      targets,
      states,
    });
    const rows = csv.split('\n');

    expect(rows[0]).toBe(
      'date,calories_kcal,calorie_target,protein_g,protein_target,carbs_g,carb_target,fat_g,fat_target,fibre_g,fibre_target,sugar_g,salt_g,meals_logged',
    );
    expect(rows).toHaveLength(8);
    expect(rows.at(-1)).toBe(
      '2026-12-07,750,2200,20,160,0,220,0,,0,,0,0,"Eggs, ""fried""; Toast"',
    );
    expect(rows[1]).toBe('2026-12-01,0,2200,0,160,0,220,0,,0,,0,0,');
  });

  it('keeps one daily row per day across a year', () => {
    const csv = toInsightCsv({
      entries: [],
      window: insightsWindow('1Y', '2026-12-07'),
      targets,
      states,
    });

    expect(csv.split('\n')).toHaveLength(365);
  });
});

describe('insightCsvFilename', () => {
  it('slugs the person name', () => {
    expect(insightCsvFilename(' Cole Smith ', '2026-12-07')).toBe(
      'twig-log-cole-smith-2026-12-07.csv',
    );
  });
});

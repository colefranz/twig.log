import {
  emptyNutrientValues,
  NUTRIENT_KEYS,
  nutrientMode,
  orderedNutrientKeys,
  pickNutrients,
  type LogEntry,
  type NutrientKey,
  type NutrientStates,
  type NutrientTargets,
  type NutrientValues,
} from '@branz/contracts';
import dayjs from 'dayjs';

export const INSIGHT_RANGES = ['7D', '1M', '3M', '1Y'] as const;

export type InsightsRange = (typeof INSIGHT_RANGES)[number];

export const INSIGHTS_RANGE_LABELS: Record<InsightsRange, string> = {
  '7D': 'Last 7 days',
  '1M': 'Last month',
  '3M': 'Last 3 months',
  '1Y': 'Last 12 months',
};

export const DEFAULT_INSIGHTS_RANGE: InsightsRange = '7D';

type InsightsBucket = 'day' | 'week' | 'month';

export interface InsightsWindow {
  readonly from: string;
  readonly to: string;
  readonly days: number;
  readonly bucket: InsightsBucket;
}

interface DailyRollup {
  readonly totals: NutrientValues[];
  readonly tracked: readonly boolean[];
}

export interface NutrientTrend {
  readonly key: NutrientKey;
  readonly points: readonly number[];
  readonly average: number;
  readonly target: number;
  readonly hasTarget: boolean;
}

interface TrendInput {
  readonly entries: readonly LogEntry[];
  readonly window: InsightsWindow;
  readonly targets: NutrientTargets;
  readonly states: NutrientStates;
  readonly order: readonly NutrientKey[];
}

interface CsvInput {
  readonly entries: readonly LogEntry[];
  readonly window: InsightsWindow;
  readonly targets: NutrientTargets;
  readonly states: NutrientStates;
}

interface CsvNutrientColumn {
  readonly key: NutrientKey;
  readonly value: string;
  readonly target: string | null;
}

const CSV_NUTRIENTS: readonly CsvNutrientColumn[] = [
  { key: 'calories', value: 'calories_kcal', target: 'calorie_target' },
  { key: 'protein', value: 'protein_g', target: 'protein_target' },
  { key: 'carbs', value: 'carbs_g', target: 'carb_target' },
  { key: 'fat', value: 'fat_g', target: 'fat_target' },
  { key: 'fibre', value: 'fibre_g', target: 'fibre_target' },
  { key: 'sugar', value: 'sugar_g', target: null },
  { key: 'salt', value: 'salt_g', target: null },
];

export function insightsWindow(
  range: InsightsRange,
  today: string,
): InsightsWindow {
  switch (range) {
    case '7D':
      return windowOf(today, 7, 'day');
    case '1M':
      return monthWindow(today);
    case '3M':
      return windowOf(today, 13 * 7, 'week');
    case '1Y':
      return windowOf(today, 52 * 7, 'month');
  }
}

export function buildNutrientTrends({
  entries,
  window,
  targets,
  states,
  order,
}: TrendInput): NutrientTrend[] {
  const { totals, tracked } = dailyNutrientTotals(entries, window);
  const trackedDays = tracked.filter(Boolean).length;

  return orderedNutrientKeys(order, states).map((key) => {
    const values = totals.map((day) => day[key]);
    const hasTarget = nutrientMode(states[key]) === 'target';
    const target = hasTarget ? targets[key] : 0;

    return {
      key,
      points: bucketAverages(values, tracked, window),
      average:
        trackedDays === 0
          ? 0
          : Math.round(
              values.reduce((sum, value) => sum + value, 0) / trackedDays,
            ),
      target,
      hasTarget: hasTarget && target > 0,
    };
  });
}

export function toInsightCsv({
  entries,
  window,
  targets,
  states,
}: CsvInput): string {
  const { totals: dailies } = dailyNutrientTotals(entries, window);
  const meals = mealNamesByDate(entries, window);
  const header = [
    'date',
    ...CSV_NUTRIENTS.flatMap((column) =>
      column.target ? [column.value, column.target] : [column.value],
    ),
    'meals_logged',
  ];
  const rows = dailies.map((totals, index) => {
    const date = dayjs(window.from).add(index, 'day').format('YYYY-MM-DD');
    const cells = [date];

    for (const column of CSV_NUTRIENTS) {
      cells.push(String(totals[column.key]));
      if (column.target) {
        cells.push(
          nutrientMode(states[column.key]) === 'target'
            ? String(targets[column.key])
            : '',
        );
      }
    }

    cells.push((meals.get(date) ?? []).join('; '));

    return cells.map(csvCell).join(',');
  });

  return [header.join(','), ...rows].join('\n');
}

export function insightCsvFilename(personName: string, today: string): string {
  const slug =
    personName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'person';

  return `twig-log-${slug}-${today}.csv`;
}

function windowOf(
  today: string,
  days: number,
  bucket: InsightsBucket,
): InsightsWindow {
  return {
    from: dayjs(today)
      .subtract(days - 1, 'day')
      .format('YYYY-MM-DD'),
    to: today,
    days,
    bucket,
  };
}

function monthWindow(today: string): InsightsWindow {
  const from = dayjs(today).subtract(1, 'month').add(1, 'day');
  const days = dayjs(today).diff(from, 'day') + 1;

  return { from: from.format('YYYY-MM-DD'), to: today, days, bucket: 'day' };
}

function dailyNutrientTotals(
  entries: readonly LogEntry[],
  window: InsightsWindow,
): DailyRollup {
  const totals = Array.from({ length: window.days }, emptyNutrientValues);
  const tracked: boolean[] = Array.from({ length: window.days }, () => false);
  const slots = new Map<string, number>();

  for (let index = 0; index < window.days; index += 1) {
    slots.set(dayjs(window.from).add(index, 'day').format('YYYY-MM-DD'), index);
  }

  for (const entry of entries) {
    if (entry.status !== 'eaten') {
      continue;
    }

    const slot = slots.get(entry.loggedDate);
    if (slot === undefined) {
      continue;
    }

    tracked[slot] = true;
    const values = pickNutrients(entry);
    for (const key of NUTRIENT_KEYS) {
      totals[slot][key] += values[key];
    }
  }

  return { totals, tracked };
}

function bucketAverages(
  values: readonly number[],
  tracked: readonly boolean[],
  window: InsightsWindow,
): number[] {
  if (window.bucket === 'day') {
    return [...values];
  }

  return bucketIndices(window).map((indices) => {
    const total = indices.reduce((sum, index) => sum + values[index], 0);
    const days = indices.filter((index) => tracked[index]).length;

    return days === 0 ? 0 : total / days;
  });
}

function bucketIndices(window: InsightsWindow): number[][] {
  const buckets: number[][] = [];
  let current: string | null = null;

  for (let index = 0; index < window.days; index += 1) {
    const key =
      window.bucket === 'week'
        ? String(Math.floor(index / 7))
        : dayjs(window.from).add(index, 'day').format('YYYY-MM');

    if (key !== current) {
      buckets.push([]);
      current = key;
    }

    buckets[buckets.length - 1].push(index);
  }

  return buckets;
}

function mealNamesByDate(
  entries: readonly LogEntry[],
  window: InsightsWindow,
): Map<string, string[]> {
  const meals = new Map<string, string[]>();

  for (const entry of entries) {
    if (
      entry.status !== 'eaten' ||
      entry.loggedDate < window.from ||
      entry.loggedDate > window.to
    ) {
      continue;
    }

    const names = meals.get(entry.loggedDate) ?? [];
    names.push(entry.name);
    meals.set(entry.loggedDate, names);
  }

  return meals;
}

function csvCell(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

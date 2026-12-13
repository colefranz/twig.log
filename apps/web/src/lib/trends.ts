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

export const TREND_RANGES = ['7D', '1M', '3M', '1Y'] as const;

export type TrendsRange = (typeof TREND_RANGES)[number];

export const TRENDS_RANGE_LABELS: Record<TrendsRange, string> = {
  '7D': 'Last 7 days',
  '1M': 'Last month',
  '3M': 'Last 3 months',
  '1Y': 'Last 12 months',
};

export const DEFAULT_TRENDS_RANGE: TrendsRange = '7D';

type TrendsBucket = 'day' | 'week' | 'month';

export interface TrendsWindow {
  readonly from: string;
  readonly to: string;
  readonly days: number;
  readonly bucket: TrendsBucket;
}

interface DailyRollup {
  readonly totals: NutrientValues[];
  readonly tracked: readonly boolean[];
}

interface BucketRollup {
  readonly totals: NutrientValues;
  readonly days: number;
}

export interface TrendPoint {
  readonly slot: number;
  readonly value: number;
}

export interface TrendSlot {
  readonly label: string;
  readonly title: string;
}

export interface NutrientTrend {
  readonly key: NutrientKey;
  readonly points: readonly TrendPoint[];
  readonly slots: readonly TrendSlot[];
  readonly average: number;
  readonly target: number;
  readonly hasTarget: boolean;
}

interface TrendInput {
  readonly entries: readonly LogEntry[];
  readonly window: TrendsWindow;
  readonly targets: NutrientTargets;
  readonly states: NutrientStates;
  readonly order: readonly NutrientKey[];
}

interface CsvInput {
  readonly entries: readonly LogEntry[];
  readonly window: TrendsWindow;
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

export function trendsWindow(range: TrendsRange, today: string): TrendsWindow {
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
  const daily = dailyNutrientTotals(entries, window);
  const buckets = bucketIndices(window);
  const slots = buckets.map((indices) => trendSlot(window, indices));
  const rollups = bucketRollups(daily, buckets);
  const trackedDays = rollups.reduce((days, bucket) => days + bucket.days, 0);

  return orderedNutrientKeys(order, states).map((key) => {
    const hasTarget = nutrientMode(states[key]) === 'target';
    const target = hasTarget ? targets[key] : 0;
    const total = rollups.reduce((sum, bucket) => sum + bucket.totals[key], 0);

    return {
      key,
      points: bucketPoints(rollups, key),
      slots,
      average: trackedDays === 0 ? 0 : Math.round(total / trackedDays),
      target,
      hasTarget: hasTarget && target > 0,
    };
  });
}

export function toTrendCsv({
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

export function trendCsvFilename(personName: string, today: string): string {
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
  bucket: TrendsBucket,
): TrendsWindow {
  return {
    from: dayjs(today)
      .subtract(days - 1, 'day')
      .format('YYYY-MM-DD'),
    to: today,
    days,
    bucket,
  };
}

function monthWindow(today: string): TrendsWindow {
  const from = dayjs(today).subtract(1, 'month').add(1, 'day');
  const days = dayjs(today).diff(from, 'day') + 1;

  return { from: from.format('YYYY-MM-DD'), to: today, days, bucket: 'day' };
}

function dailyNutrientTotals(
  entries: readonly LogEntry[],
  window: TrendsWindow,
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

function bucketRollups(
  daily: DailyRollup,
  buckets: readonly (readonly number[])[],
): BucketRollup[] {
  return buckets.map((indices) => {
    const totals = emptyNutrientValues();
    let days = 0;

    for (const index of indices) {
      if (!daily.tracked[index]) {
        continue;
      }

      days += 1;
      const values = daily.totals[index];
      for (const key of NUTRIENT_KEYS) {
        totals[key] += values[key];
      }
    }

    return { totals, days };
  });
}

function trendSlot(
  window: TrendsWindow,
  indices: readonly number[],
): TrendSlot {
  const start = dayjs(window.from).add(indices[0], 'day');
  const end = dayjs(window.from).add(indices[indices.length - 1], 'day');

  switch (window.bucket) {
    case 'day':
      return { label: start.format('D'), title: start.format('ddd, D MMM') };
    case 'week':
      return {
        label: start.format('D'),
        title: `${start.format('D MMM')} – ${end.format('D MMM')}`,
      };
    case 'month':
      return { label: start.format('MMM'), title: start.format('MMMM YYYY') };
  }
}

function bucketPoints(
  rollups: readonly BucketRollup[],
  key: NutrientKey,
): TrendPoint[] {
  return rollups.flatMap((bucket, slot) =>
    bucket.days === 0
      ? []
      : [{ slot, value: bucket.totals[key] / bucket.days }],
  );
}

function bucketIndices(window: TrendsWindow): number[][] {
  const buckets: number[][] = [];
  let current: string | null = null;

  for (let index = 0; index < window.days; index += 1) {
    const key = bucketKey(window, index);

    if (key !== current) {
      buckets.push([]);
      current = key;
    }

    buckets[buckets.length - 1].push(index);
  }

  return buckets;
}

function bucketKey(window: TrendsWindow, index: number): string {
  switch (window.bucket) {
    case 'day':
      return String(index);
    case 'week':
      return String(Math.floor(index / 7));
    case 'month':
      return dayjs(window.from).add(index, 'day').format('YYYY-MM');
  }
}

function mealNamesByDate(
  entries: readonly LogEntry[],
  window: TrendsWindow,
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

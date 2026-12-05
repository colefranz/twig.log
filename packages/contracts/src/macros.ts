import { z } from 'zod';

export interface MacroBounds {
  readonly min: number;
  readonly max: number;
}

export interface MacroDefinition {
  readonly label: string;
  readonly unit: string;
  readonly compactUnit: string;
  readonly step: number;
  readonly entry: MacroBounds;
  readonly target: MacroBounds;
  readonly targetKey: string;
}

export const MACRO_DEFINITIONS = {
  calories: {
    label: 'Calories',
    unit: 'kcal',
    compactUnit: 'kcal',
    step: 1,
    entry: { min: 0, max: 6000 },
    target: { min: 800, max: 6000 },
    targetKey: 'targetCalories',
  },
  protein: {
    label: 'Protein',
    unit: 'g',
    compactUnit: 'P',
    step: 1,
    entry: { min: 0, max: 500 },
    target: { min: 20, max: 500 },
    targetKey: 'targetProtein',
  },
  carbs: {
    label: 'Carbs',
    unit: 'g',
    compactUnit: 'C',
    step: 1,
    entry: { min: 0, max: 800 },
    target: { min: 0, max: 800 },
    targetKey: 'targetCarbs',
  },
} as const satisfies Record<string, MacroDefinition>;

export type MacroKey = keyof typeof MACRO_DEFINITIONS;

export type MacroTargetKey = (typeof MACRO_DEFINITIONS)[MacroKey]['targetKey'];

export const MACRO_KEYS = Object.keys(MACRO_DEFINITIONS) as readonly MacroKey[];

export type MacroTotals = { [Key in MacroKey]: number };

export type MacroFieldBounds = 'entry' | 'target';

interface MacroShapeOptions {
  bounds?: MacroFieldBounds;
  defaultZero?: boolean;
}

type MacroFieldSchema = z.ZodNumber | z.ZodDefault<z.ZodNumber>;

export function macroShape(
  options: MacroShapeOptions = {},
): Record<MacroKey, MacroFieldSchema> {
  const shape = {} as Record<MacroKey, MacroFieldSchema>;

  for (const key of MACRO_KEYS) {
    let field = z.number().int();

    if (options.bounds) {
      const { min, max } = MACRO_DEFINITIONS[key][options.bounds];
      field = field.min(min).max(max);
    }

    shape[key] = options.defaultZero ? field.default(0) : field;
  }

  return shape;
}

export function macroTargetShape(
  options: Omit<MacroShapeOptions, 'bounds'> & { bounded?: boolean } = {},
): Record<MacroTargetKey, MacroFieldSchema> {
  const shape = {} as Record<MacroTargetKey, MacroFieldSchema>;

  for (const key of MACRO_KEYS) {
    const definition = MACRO_DEFINITIONS[key];
    const { min, max } = definition.target;
    const field = options.bounded
      ? z.number().int().min(min).max(max)
      : z.number().int();

    shape[definition.targetKey] = options.defaultZero
      ? field.default(0)
      : field;
  }

  return shape;
}

export function emptyMacroTotals(): MacroTotals {
  const totals = {} as MacroTotals;

  for (const key of MACRO_KEYS) {
    totals[key] = 0;
  }

  return totals;
}

export function pickMacros(source: MacroTotals): MacroTotals {
  const totals = {} as MacroTotals;

  for (const key of MACRO_KEYS) {
    totals[key] = source[key];
  }

  return totals;
}

export function pickTargets(
  source: Record<MacroTargetKey, number>,
): MacroTotals {
  const totals = {} as MacroTotals;

  for (const key of MACRO_KEYS) {
    totals[key] = source[MACRO_DEFINITIONS[key].targetKey];
  }

  return totals;
}

export function pickTargetFields(
  source: Record<MacroTargetKey, number>,
): Record<MacroTargetKey, number> {
  const fields = {} as Record<MacroTargetKey, number>;

  for (const key of MACRO_KEYS) {
    const targetKey = MACRO_DEFINITIONS[key].targetKey;
    fields[targetKey] = source[targetKey];
  }

  return fields;
}

export function toTargetFields(
  totals: MacroTotals,
): Record<MacroTargetKey, number> {
  const fields = {} as Record<MacroTargetKey, number>;

  for (const key of MACRO_KEYS) {
    fields[MACRO_DEFINITIONS[key].targetKey] = totals[key];
  }

  return fields;
}

export function remainingMacros(
  targets: MacroTotals,
  totals: MacroTotals,
): MacroTotals {
  const remaining = {} as MacroTotals;

  for (const key of MACRO_KEYS) {
    remaining[key] = Math.max(0, targets[key] - totals[key]);
  }

  return remaining;
}

export function macroTotalsEqual(
  left: MacroTotals,
  right: MacroTotals,
): boolean {
  return MACRO_KEYS.every((key) => left[key] === right[key]);
}

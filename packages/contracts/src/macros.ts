import { z } from 'zod';

export interface MacroBounds {
  readonly min: number;
  readonly max: number;
}

interface MacroDefinitionBase {
  readonly label: string;
  readonly unit: string;
  readonly compactUnit: string;
  readonly step: number;
  readonly entry: MacroBounds;
}

export interface MacroTargetDefinition extends MacroDefinitionBase {
  readonly target: MacroBounds;
  readonly targetKey: string;
}

export interface MacroDisplayDefinition extends MacroDefinitionBase {
  readonly target?: never;
  readonly targetKey?: never;
}

export type MacroDefinition = MacroTargetDefinition | MacroDisplayDefinition;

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

type MacroDefinitionFor<Key extends MacroKey> = (typeof MACRO_DEFINITIONS)[Key];

export type MacroTargetMacroKey = {
  [Key in MacroKey]: MacroDefinitionFor<Key> extends { targetKey: string }
    ? Key
    : never;
}[MacroKey];

export type MacroTargetKey =
  MacroDefinitionFor<MacroTargetMacroKey>['targetKey'];

export const MACRO_KEYS = Object.keys(MACRO_DEFINITIONS) as readonly MacroKey[];

export const MACRO_TARGET_KEYS = MACRO_KEYS.filter(
  (key): key is MacroTargetMacroKey => 'targetKey' in MACRO_DEFINITIONS[key],
);

export function isTargetMacroKey(key: MacroKey): key is MacroTargetMacroKey {
  return 'targetKey' in MACRO_DEFINITIONS[key];
}

export type MacroTotals = { [Key in MacroKey]: number };

export type MacroTargets = { [Key in MacroTargetMacroKey]: number };

interface MacroShapeOptions {
  bounds?: 'entry';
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

  for (const key of MACRO_TARGET_KEYS) {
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

export function macroTargetsShape(
  options: Omit<MacroShapeOptions, 'bounds'> = {},
): Record<MacroTargetMacroKey, MacroFieldSchema> {
  const shape = {} as Record<MacroTargetMacroKey, MacroFieldSchema>;

  for (const key of MACRO_TARGET_KEYS) {
    const field = z.number().int();

    shape[key] = options.defaultZero ? field.default(0) : field;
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
): MacroTargets {
  const totals = {} as MacroTargets;

  for (const key of MACRO_TARGET_KEYS) {
    totals[key] = source[MACRO_DEFINITIONS[key].targetKey];
  }

  return totals;
}

export function pickTargetFields(
  source: Record<MacroTargetKey, number>,
): Record<MacroTargetKey, number> {
  const fields = {} as Record<MacroTargetKey, number>;

  for (const key of MACRO_TARGET_KEYS) {
    const targetKey = MACRO_DEFINITIONS[key].targetKey;
    fields[targetKey] = source[targetKey];
  }

  return fields;
}

export function toTargetFields(
  totals: MacroTargets,
): Record<MacroTargetKey, number> {
  const fields = {} as Record<MacroTargetKey, number>;

  for (const key of MACRO_TARGET_KEYS) {
    fields[MACRO_DEFINITIONS[key].targetKey] = totals[key];
  }

  return fields;
}

export function remainingMacros(
  targets: MacroTargets,
  totals: MacroTotals,
): MacroTotals {
  const remaining = {} as MacroTotals;

  for (const key of MACRO_KEYS) {
    remaining[key] = isTargetMacroKey(key)
      ? Math.max(0, targets[key] - totals[key])
      : 0;
  }

  return remaining;
}

export function macroTotalsEqual(
  left: MacroTotals,
  right: MacroTotals,
): boolean {
  return MACRO_KEYS.every((key) => left[key] === right[key]);
}

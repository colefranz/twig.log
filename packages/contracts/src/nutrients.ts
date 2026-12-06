import { z } from 'zod';

export interface NutrientBounds {
  readonly min: number;
  readonly max: number;
}

export interface NutrientState {
  readonly targeted: boolean;
  readonly hidden: boolean;
}

export const DEFAULT_NUTRIENT_STATE: NutrientState = {
  targeted: false,
  hidden: false,
};

function normalizeLegacyNutrientState(value: unknown): unknown {
  switch (value) {
    case 'targeted':
      return { targeted: true, hidden: false };
    case 'secondary':
      return { targeted: false, hidden: false };
    case 'hidden':
      return { targeted: false, hidden: true };
    default:
      return value;
  }
}

export const nutrientStateSchema = z.preprocess(
  normalizeLegacyNutrientState,
  z.object({
    targeted: z.boolean(),
    hidden: z.boolean(),
  }),
);

export interface NutrientDefinition {
  readonly label: string;
  readonly unit: string;
  readonly compactUnit: string;
  readonly step: number;
  readonly targetStep: number;
  readonly entry: NutrientBounds;
  readonly target: NutrientBounds;
  readonly targetKey: string;
  readonly defaultState: Partial<NutrientState>;
  readonly defaultTarget: number;
}

export const NUTRIENT_DEFINITIONS = {
  calories: {
    label: 'Calories',
    unit: 'kcal',
    compactUnit: 'kcal',
    step: 1,
    targetStep: 50,
    entry: { min: 0, max: 6000 },
    target: { min: 800, max: 6000 },
    targetKey: 'targetCalories',
    defaultState: { targeted: true },
    defaultTarget: 2200,
  },
  protein: {
    label: 'Protein',
    unit: 'g',
    compactUnit: 'P',
    step: 1,
    targetStep: 5,
    entry: { min: 0, max: 500 },
    target: { min: 20, max: 500 },
    targetKey: 'targetProtein',
    defaultState: { targeted: true },
    defaultTarget: 160,
  },
  carbs: {
    label: 'Carbs',
    unit: 'g',
    compactUnit: 'C',
    step: 1,
    targetStep: 5,
    entry: { min: 0, max: 800 },
    target: { min: 0, max: 800 },
    targetKey: 'targetCarbs',
    defaultState: { targeted: true },
    defaultTarget: 220,
  },
  fat: {
    label: 'Fat',
    unit: 'g',
    compactUnit: 'F',
    step: 1,
    targetStep: 5,
    entry: { min: 0, max: 300 },
    target: { min: 0, max: 300 },
    targetKey: 'targetFat',
    defaultState: { targeted: false },
    defaultTarget: 70,
  },
  fibre: {
    label: 'Fibre',
    unit: 'g',
    compactUnit: 'Fibre',
    step: 1,
    targetStep: 1,
    entry: { min: 0, max: 100 },
    target: { min: 0, max: 100 },
    targetKey: 'targetFibre',
    defaultState: { targeted: false },
    defaultTarget: 30,
  },
  salt: {
    label: 'Salt',
    unit: 'g',
    compactUnit: 'Salt',
    step: 1,
    targetStep: 1,
    entry: { min: 0, max: 30 },
    target: { min: 0, max: 30 },
    targetKey: 'targetSalt',
    defaultState: { hidden: true },
    defaultTarget: 0,
  },
  sugar: {
    label: 'Sugar',
    unit: 'g',
    compactUnit: 'Sugar',
    step: 1,
    targetStep: 1,
    entry: { min: 0, max: 500 },
    target: { min: 0, max: 500 },
    targetKey: 'targetSugar',
    defaultState: { hidden: true },
    defaultTarget: 0,
  },
} as const satisfies Record<string, NutrientDefinition>;

export type NutrientKey = keyof typeof NUTRIENT_DEFINITIONS;

type NutrientDefinitionFor<Key extends NutrientKey> =
  (typeof NUTRIENT_DEFINITIONS)[Key];

export type NutrientTargetKey = NutrientDefinitionFor<NutrientKey>['targetKey'];

export const NUTRIENT_KEYS = Object.keys(
  NUTRIENT_DEFINITIONS,
) as readonly NutrientKey[];

export const nutrientKeySchema = z.enum(
  NUTRIENT_KEYS as [NutrientKey, ...NutrientKey[]],
);

export const nutrientOrderSchema = z
  .array(nutrientKeySchema)
  .default(defaultNutrientOrder);

export function defaultNutrientOrder(): NutrientKey[] {
  return [...NUTRIENT_KEYS];
}

export type NutrientValues = { [Key in NutrientKey]: number };

export type NutrientTargets = { [Key in NutrientKey]: number };

export type NutrientStates = { [Key in NutrientKey]: NutrientState };

interface NutrientShapeOptions {
  readonly bounds?: 'entry';
  readonly defaultZero?: boolean;
}

type NutrientFieldSchema = z.ZodNumber | z.ZodDefault<z.ZodNumber>;

export function nutrientShape(
  options: NutrientShapeOptions = {},
): Record<NutrientKey, NutrientFieldSchema> {
  const shape = {} as Record<NutrientKey, NutrientFieldSchema>;

  for (const key of NUTRIENT_KEYS) {
    let field = z.number().int();

    if (options.bounds) {
      const { min, max } = NUTRIENT_DEFINITIONS[key][options.bounds];
      field = field.min(min).max(max);
    }

    shape[key] = options.defaultZero ? field.default(0) : field;
  }

  return shape;
}

interface NutrientTargetShapeOptions {
  readonly defaultZero?: boolean;
}

export function nutrientTargetShape(
  options: NutrientTargetShapeOptions = {},
): Record<NutrientTargetKey, NutrientFieldSchema> {
  const shape = {} as Record<NutrientTargetKey, NutrientFieldSchema>;

  for (const key of NUTRIENT_KEYS) {
    const { targetKey, target } = NUTRIENT_DEFINITIONS[key];
    const field = z.number().int().min(0).max(target.max);

    shape[targetKey] = options.defaultZero ? field.default(0) : field;
  }

  return shape;
}

export function nutrientStatesShape(): Record<
  NutrientKey,
  z.ZodDefault<typeof nutrientStateSchema>
> {
  const shape = {} as Record<
    NutrientKey,
    z.ZodDefault<typeof nutrientStateSchema>
  >;

  for (const key of NUTRIENT_KEYS) {
    shape[key] = nutrientStateSchema.default(defaultNutrientState(key));
  }

  return shape;
}

export function defaultNutrientTargets(): NutrientTargets {
  const targets = {} as NutrientTargets;

  for (const key of NUTRIENT_KEYS) {
    targets[key] = NUTRIENT_DEFINITIONS[key].defaultTarget;
  }

  return targets;
}

export function defaultNutrientStates(): NutrientStates {
  const states = {} as NutrientStates;

  for (const key of NUTRIENT_KEYS) {
    states[key] = defaultNutrientState(key);
  }

  return states;
}

function defaultNutrientState(key: NutrientKey): NutrientState {
  return {
    ...DEFAULT_NUTRIENT_STATE,
    ...NUTRIENT_DEFINITIONS[key].defaultState,
  };
}

export function emptyNutrientValues(): NutrientValues {
  const values = {} as NutrientValues;

  for (const key of NUTRIENT_KEYS) {
    values[key] = 0;
  }

  return values;
}

export function pickNutrients(source: NutrientValues): NutrientValues {
  const values = {} as NutrientValues;

  for (const key of NUTRIENT_KEYS) {
    values[key] = source[key];
  }

  return values;
}

export function pickTargets(
  source: Record<NutrientTargetKey, number>,
): NutrientTargets {
  const targets = {} as NutrientTargets;

  for (const key of NUTRIENT_KEYS) {
    targets[key] = source[NUTRIENT_DEFINITIONS[key].targetKey];
  }

  return targets;
}

export function pickTargetFields(
  source: Record<NutrientTargetKey, number>,
): Record<NutrientTargetKey, number> {
  const fields = {} as Record<NutrientTargetKey, number>;

  for (const key of NUTRIENT_KEYS) {
    const targetKey = NUTRIENT_DEFINITIONS[key].targetKey;
    fields[targetKey] = source[targetKey];
  }

  return fields;
}

export function toTargetFields(
  targets: NutrientTargets,
): Record<NutrientTargetKey, number> {
  const fields = {} as Record<NutrientTargetKey, number>;

  for (const key of NUTRIENT_KEYS) {
    fields[NUTRIENT_DEFINITIONS[key].targetKey] = targets[key];
  }

  return fields;
}

export const NUTRIENT_MODES = ['target', 'track', 'hide'] as const;

export type NutrientMode = (typeof NUTRIENT_MODES)[number];

export function nutrientMode(state: NutrientState): NutrientMode {
  if (state.hidden) return 'hide';
  return state.targeted ? 'target' : 'track';
}

export function nutrientStateForMode(mode: NutrientMode): NutrientState {
  switch (mode) {
    case 'target':
      return { targeted: true, hidden: false };
    case 'track':
      return { targeted: false, hidden: false };
    case 'hide':
      return { targeted: false, hidden: true };
  }
}

export function isTargetedNutrient(state: NutrientState): boolean {
  return nutrientMode(state) === 'target';
}

export function remainingNutrients(
  targets: NutrientTargets,
  values: NutrientValues,
  states: NutrientStates,
): Partial<NutrientValues> {
  const remaining: Partial<NutrientValues> = {};

  for (const key of NUTRIENT_KEYS) {
    if (isTargetedNutrient(states[key])) {
      remaining[key] = Math.max(0, targets[key] - values[key]);
    }
  }

  return remaining;
}

export function visibleNutrientKeys(
  states: NutrientStates,
): readonly NutrientKey[] {
  return NUTRIENT_KEYS.filter((key) => !states[key].hidden);
}

export function groupedNutrientOrder(
  order: readonly NutrientKey[],
  states: NutrientStates,
): readonly NutrientKey[] {
  return NUTRIENT_MODES.flatMap((mode) =>
    order.filter((key) => nutrientMode(states[key]) === mode),
  );
}

export function orderedNutrientKeys(
  order: readonly NutrientKey[],
  states?: NutrientStates,
): readonly NutrientKey[] {
  if (!states) {
    return order;
  }

  return groupedNutrientOrder(order, states).filter(
    (key) => !states[key].hidden,
  );
}

interface ReorderResult {
  order: readonly NutrientKey[];
  states: NutrientStates;
}

export function reorderNutrient(
  order: readonly NutrientKey[],
  states: NutrientStates,
  key: NutrientKey,
  offset: -1 | 1,
): ReorderResult | null {
  const grouped = groupedNutrientOrder(order, states);
  const index = grouped.indexOf(key);

  if (index < 0) {
    return null;
  }

  const section = grouped.filter(
    (candidate) =>
      nutrientMode(states[candidate]) === nutrientMode(states[key]),
  );
  const position = section.indexOf(key);

  if (offset < 0 && position > 0) {
    return { order: swap(grouped, index, index - 1), states };
  }

  if (offset > 0 && position < section.length - 1) {
    return { order: swap(grouped, index, index + 1), states };
  }

  const modeIndex = NUTRIENT_MODES.indexOf(nutrientMode(states[key]));
  const nextMode = NUTRIENT_MODES[modeIndex + offset];

  if (!nextMode) {
    return null;
  }

  const nextModeIndex = modeIndex + offset;
  const remaining = grouped.filter((candidate) => candidate !== key);
  const insertion = remaining.filter((candidate) => {
    const candidateMode = NUTRIENT_MODES.indexOf(
      nutrientMode(states[candidate]),
    );

    return offset > 0
      ? candidateMode < nextModeIndex
      : candidateMode <= nextModeIndex;
  }).length;

  return {
    order: [
      ...remaining.slice(0, insertion),
      key,
      ...remaining.slice(insertion),
    ],
    states: { ...states, [key]: nutrientStateForMode(nextMode) },
  };
}

function swap(
  keys: readonly NutrientKey[],
  left: number,
  right: number,
): readonly NutrientKey[] {
  const next = [...keys];
  [next[left], next[right]] = [next[right], next[left]];
  return next;
}

export function nutrientOrderEqual(
  left: readonly NutrientKey[],
  right: readonly NutrientKey[],
): boolean {
  return (
    left.length === right.length &&
    left.every((key, index) => key === right[index])
  );
}

export function targetedNutrientKeys(
  states: NutrientStates,
): readonly NutrientKey[] {
  return NUTRIENT_KEYS.filter((key) => isTargetedNutrient(states[key]));
}

export function nutrientValuesEqual(
  left: NutrientValues,
  right: NutrientValues,
): boolean {
  return NUTRIENT_KEYS.every((key) => left[key] === right[key]);
}

export function nutrientStatesEqual(
  left: NutrientStates,
  right: NutrientStates,
): boolean {
  return NUTRIENT_KEYS.every(
    (key) =>
      left[key].targeted === right[key].targeted &&
      left[key].hidden === right[key].hidden,
  );
}

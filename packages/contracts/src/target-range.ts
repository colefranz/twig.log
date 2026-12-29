import { NUTRIENT_DEFINITIONS, type NutrientKey } from './nutrients.js';

export interface TargetRange {
  readonly min: number;
  readonly max: number;
}

interface TargetSpread {
  readonly below: number;
  readonly above: number;
}

export const TARGET_RANGE_SPREADS = {
  calories: { below: 0.05, above: 0.05 },
  protein: { below: 0, above: 0.3 },
  carbs: { below: 0.15, above: 0.15 },
  fat: { below: 0.1, above: 0.1 },
  fibre: { below: 0, above: 0.25 },
  salt: { below: 1, above: 0 },
  sugar: { below: 1, above: 0 },
} as const satisfies Partial<Record<NutrientKey, TargetSpread>>;

const NO_SPREAD: TargetSpread = { below: 0, above: 0 };
const SPREADS: Partial<Record<NutrientKey, TargetSpread>> =
  TARGET_RANGE_SPREADS;

export function targetRange(key: NutrientKey, target: number): TargetRange {
  if (target <= 0) {
    return { min: 0, max: 0 };
  }

  const spread = SPREADS[key] ?? NO_SPREAD;
  const { max } = NUTRIENT_DEFINITIONS[key].target;
  const min = clamp(Math.round(target * (1 - spread.below)), 0, max);
  const upper = clamp(Math.round(target * (1 + spread.above)), min, max);

  return { min, max: upper };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

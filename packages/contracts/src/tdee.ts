import { z } from 'zod';
import {
  defaultNutrientTargets,
  NUTRIENT_DEFINITIONS,
  type NutrientTargets,
} from './nutrients.js';

export const TDEE_SEXES = ['female', 'male'] as const;
export type TdeeSex = (typeof TDEE_SEXES)[number];

export const ACTIVITY_LEVELS = [
  'inactive',
  'low-active',
  'active',
  'very-active',
] as const;
export type ActivityLevel = (typeof ACTIVITY_LEVELS)[number];

export const UNIT_SYSTEMS = ['imperial', 'metric'] as const;
export type UnitSystem = (typeof UNIT_SYSTEMS)[number];

export const TDEE_PROFILE_LIMITS = {
  ageYears: { min: 19, max: 120 },
  heightCm: { min: 120, max: 250 },
  weightKg: { min: 30, max: 300 },
} as const;

export const tdeeSexSchema = z.enum(TDEE_SEXES);
export const activityLevelSchema = z.enum(ACTIVITY_LEVELS);
export const unitSystemSchema = z.enum(UNIT_SYSTEMS);

export const tdeeProfileSchema = z.object({
  ageYears: z
    .number()
    .int()
    .min(TDEE_PROFILE_LIMITS.ageYears.min)
    .max(TDEE_PROFILE_LIMITS.ageYears.max),
  sex: tdeeSexSchema,
  heightCm: z
    .number()
    .min(TDEE_PROFILE_LIMITS.heightCm.min)
    .max(TDEE_PROFILE_LIMITS.heightCm.max),
  weightKg: z
    .number()
    .min(TDEE_PROFILE_LIMITS.weightKg.min)
    .max(TDEE_PROFILE_LIMITS.weightKg.max),
  activityLevel: activityLevelSchema,
  unitSystem: unitSystemSchema,
});
export type TdeeProfile = z.infer<typeof tdeeProfileSchema>;

interface EnergyEquation {
  readonly intercept: number;
  readonly ageYears: number;
  readonly heightCm: number;
  readonly weightKg: number;
}

/**
 * Estimated energy requirement coefficients for adults 19 years and older,
 * by sex assigned at birth and physical activity level.
 */
const ENERGY_EQUATIONS: Record<
  TdeeSex,
  Record<ActivityLevel, EnergyEquation>
> = {
  female: {
    inactive: {
      intercept: 584.9,
      ageYears: -7.01,
      heightCm: 5.72,
      weightKg: 11.71,
    },
    'low-active': {
      intercept: 575.77,
      ageYears: -7.01,
      heightCm: 6.6,
      weightKg: 12.14,
    },
    active: {
      intercept: 710.25,
      ageYears: -7.01,
      heightCm: 6.54,
      weightKg: 12.34,
    },
    'very-active': {
      intercept: 511.83,
      ageYears: -7.01,
      heightCm: 9.07,
      weightKg: 12.56,
    },
  },
  male: {
    inactive: {
      intercept: 753.07,
      ageYears: -10.83,
      heightCm: 6.5,
      weightKg: 14.1,
    },
    'low-active': {
      intercept: 581.47,
      ageYears: -10.83,
      heightCm: 8.3,
      weightKg: 14.94,
    },
    active: {
      intercept: 1004.82,
      ageYears: -10.83,
      heightCm: 6.52,
      weightKg: 15.91,
    },
    'very-active': {
      intercept: -517.88,
      ageYears: -10.83,
      heightCm: 15.61,
      weightKg: 19.11,
    },
  },
};

const KCAL_PER_GRAM = {
  protein: 4,
  carbs: 4,
  fat: 9,
} as const;

/**
 * Share of maintenance calories for each macronutrient, inside the acceptable
 * adult distribution ranges.
 */
export const TDEE_MACRO_SPLIT = {
  protein: 0.2,
  carbs: 0.5,
  fat: 0.3,
} as const;

export const FIBRE_GRAMS_PER_1000_KCAL = 14;

export type TdeeTargets = Pick<
  NutrientTargets,
  'calories' | 'protein' | 'carbs' | 'fat' | 'fibre'
>;

export function estimateMaintenanceCalories(profile: TdeeProfile): number {
  const equation = ENERGY_EQUATIONS[profile.sex][profile.activityLevel];

  return Math.round(
    equation.intercept +
      equation.ageYears * profile.ageYears +
      equation.heightCm * profile.heightCm +
      equation.weightKg * profile.weightKg,
  );
}

export function tdeeTargets(profile: TdeeProfile): TdeeTargets {
  const calories = estimateMaintenanceCalories(profile);

  return {
    calories: clampTarget('calories', calories),
    protein: clampTarget('protein', calculateMacroGrams(calories, 'protein')),
    carbs: clampTarget('carbs', calculateMacroGrams(calories, 'carbs')),
    fat: clampTarget('fat', calculateMacroGrams(calories, 'fat')),
    fibre: clampTarget(
      'fibre',
      Math.round((calories / 1000) * FIBRE_GRAMS_PER_1000_KCAL),
    ),
  };
}

function clampTarget(key: keyof TdeeTargets, value: number): number {
  const { min, max } = NUTRIENT_DEFINITIONS[key].target;

  return Math.min(max, Math.max(min, value));
}

export function nutrientTargetsFromTdee(profile: TdeeProfile): NutrientTargets {
  return { ...defaultNutrientTargets(), ...tdeeTargets(profile) };
}

function calculateMacroGrams(
  calories: number,
  macro: keyof typeof TDEE_MACRO_SPLIT,
): number {
  return Math.round(
    (calories * TDEE_MACRO_SPLIT[macro]) / KCAL_PER_GRAM[macro],
  );
}

export function tdeeProfileEqual(
  left: TdeeProfile | null,
  right: TdeeProfile | null,
): boolean {
  if (left === null || right === null) {
    return left === right;
  }

  return (
    left.ageYears === right.ageYears &&
    left.sex === right.sex &&
    left.heightCm === right.heightCm &&
    left.weightKg === right.weightKg &&
    left.activityLevel === right.activityLevel &&
    left.unitSystem === right.unitSystem
  );
}

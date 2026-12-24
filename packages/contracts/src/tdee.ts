import { z } from 'zod';
import {
  defaultNutrientTargets,
  NUTRIENT_DEFINITIONS,
  type NutrientTargets,
} from './nutrients.js';

export const TDEE_SEXES = ['female', 'male'] as const;
export type TdeeSex = (typeof TDEE_SEXES)[number];

export const TDEE_WEEKLY_RATES_LB = [-1, -0.5, 0, 0.5] as const;
export type TdeeWeeklyRateLb = (typeof TDEE_WEEKLY_RATES_LB)[number];

export const TARGET_SOURCES = ['plan', 'manual'] as const;
export type TargetSource = (typeof TARGET_SOURCES)[number];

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
export const tdeeWeeklyRateLbSchema = z.union([
  z.literal(-1),
  z.literal(-0.5),
  z.literal(0),
  z.literal(0.5),
]);
export const activityLevelSchema = z.enum(ACTIVITY_LEVELS);
export const unitSystemSchema = z.enum(UNIT_SYSTEMS);

export const targetMetaSchema = z.object({
  source: z.enum(TARGET_SOURCES).default('manual'),
  planAppliedAt: z.string().nullable().default(null),
  calorieDelta: z.number().int().default(0),
});
export type TargetMeta = z.infer<typeof targetMetaSchema>;

export const DEFAULT_TARGET_META: TargetMeta = {
  source: 'manual',
  planAppliedAt: null,
  calorieDelta: 0,
};

export const tdeeProfileSchema = z.object({
  ageYears: z
    .number()
    .int()
    .min(TDEE_PROFILE_LIMITS.ageYears.min)
    .max(TDEE_PROFILE_LIMITS.ageYears.max),
  sex: tdeeSexSchema,
  weeklyRateLb: tdeeWeeklyRateLbSchema.default(0),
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
export const TDEE_GOAL_CALORIE_FLOOR = 1000;

const KCAL_PER_POUND = 3500;
const DAYS_PER_WEEK = 7;
const PROTEIN_MAX_ENERGY_SHARE = 0.3;

interface GoalConfig {
  readonly proteinPerKg: number | null;
  readonly fatShare: number | null;
}

const MAINTAIN_CONFIG: GoalConfig = { proteinPerKg: null, fatShare: null };
const LOSE_CONFIG: GoalConfig = { proteinPerKg: 2, fatShare: 0.25 };
const GAIN_CONFIG: GoalConfig = { proteinPerKg: 1.8, fatShare: 0.25 };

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

export function tdeeTargets(
  profile: TdeeProfile,
  calorieDelta = 0,
): TdeeTargets {
  const maintenance = estimateMaintenanceCalories(profile);
  const dailyAdjustment =
    (profile.weeklyRateLb * KCAL_PER_POUND) / DAYS_PER_WEEK;
  const calories = clampGoalCalories(
    Math.round(maintenance + dailyAdjustment) + calorieDelta,
  );
  const macros = allocateMacros(
    profile,
    calories,
    goalConfigForRate(profile.weeklyRateLb),
  );

  return {
    calories,
    protein: clampTarget('protein', macros.protein),
    carbs: clampTarget('carbs', macros.carbs),
    fat: clampTarget('fat', macros.fat),
    fibre: clampTarget(
      'fibre',
      Math.round((calories / 1000) * FIBRE_GRAMS_PER_1000_KCAL),
    ),
  };
}

export function tdeeTargetsEqual(
  left: TdeeTargets,
  right: TdeeTargets,
): boolean {
  return (
    left.calories === right.calories &&
    left.protein === right.protein &&
    left.carbs === right.carbs &&
    left.fat === right.fat &&
    left.fibre === right.fibre
  );
}

export function targetMetaEqual(left: TargetMeta, right: TargetMeta): boolean {
  return (
    left.source === right.source &&
    left.planAppliedAt === right.planAppliedAt &&
    left.calorieDelta === right.calorieDelta
  );
}

export function normalizeTargetMeta(
  meta: TargetMeta,
  tdeeProfile: TdeeProfile | null,
): TargetMeta {
  if (
    meta.source === 'manual' &&
    meta.planAppliedAt === null &&
    tdeeProfile !== null
  ) {
    return { ...meta, source: 'plan' };
  }

  return meta;
}

function goalConfigForRate(rateLb: TdeeWeeklyRateLb): GoalConfig {
  if (rateLb < 0) {
    return LOSE_CONFIG;
  }

  if (rateLb > 0) {
    return GAIN_CONFIG;
  }

  return MAINTAIN_CONFIG;
}

function clampGoalCalories(value: number): number {
  const { max } = NUTRIENT_DEFINITIONS.calories.target;

  return Math.min(max, Math.max(TDEE_GOAL_CALORIE_FLOOR, value));
}

function allocateMacros(
  profile: TdeeProfile,
  calories: number,
  config: GoalConfig,
): Pick<TdeeTargets, 'protein' | 'carbs' | 'fat'> {
  if (config.proteinPerKg === null || config.fatShare === null) {
    return {
      protein: calculateMacroGrams(calories, 'protein'),
      carbs: calculateMacroGrams(calories, 'carbs'),
      fat: calculateMacroGrams(calories, 'fat'),
    };
  }

  const proteinCap =
    (calories * PROTEIN_MAX_ENERGY_SHARE) / KCAL_PER_GRAM.protein;
  const protein = Math.round(
    Math.min(profile.weightKg * config.proteinPerKg, proteinCap),
  );
  const fat = Math.round((calories * config.fatShare) / KCAL_PER_GRAM.fat);
  const carbs = Math.max(
    0,
    Math.round(
      (calories - protein * KCAL_PER_GRAM.protein - fat * KCAL_PER_GRAM.fat) /
        KCAL_PER_GRAM.carbs,
    ),
  );

  return { protein, carbs, fat };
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
    left.weeklyRateLb === right.weeklyRateLb &&
    left.heightCm === right.heightCm &&
    left.weightKg === right.weightKg &&
    left.activityLevel === right.activityLevel &&
    left.unitSystem === right.unitSystem
  );
}

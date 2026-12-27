import {
  tdeeProfileSchema,
  type ActivityLevel,
  type TdeeProfile,
  type TdeeSex,
  type TdeeWeeklyRateLb,
  type UnitSystem,
} from '@branz/contracts';

const CM_PER_INCH = 2.54;
const INCHES_PER_FOOT = 12;
const DECIMAL_FACTOR = 10;
const KG_PER_POUND = 0.45359237;

export interface ImperialHeight {
  readonly feet: number;
  readonly inches: number;
}

export function imperialHeightFromCm(heightCm: number): ImperialHeight {
  const totalInches = Math.round(heightCm / CM_PER_INCH);

  return {
    feet: Math.floor(totalInches / INCHES_PER_FOOT),
    inches: totalInches % INCHES_PER_FOOT,
  };
}

export function wholePoundsFromKg(weightKg: number): number {
  return Math.round(weightKg / KG_PER_POUND);
}

export function formatImperialHeight(heightCm: number): string {
  const { feet, inches } = imperialHeightFromCm(heightCm);

  return `${feet} ft ${inches} in`;
}

export interface TdeeDraft {
  readonly unitSystem: UnitSystem;
  readonly age: string;
  readonly sex: TdeeSex | '';
  readonly weeklyRateLb: TdeeWeeklyRateLb;
  readonly activityLevel: ActivityLevel | '';
  readonly feet: string;
  readonly inches: string;
  readonly centimetres: string;
  readonly pounds: string;
  readonly kilograms: string;
}

export function emptyTdeeDraft(): TdeeDraft {
  return {
    unitSystem: 'imperial',
    age: '',
    sex: '',
    weeklyRateLb: 0,
    activityLevel: '',
    feet: '',
    inches: '',
    centimetres: '',
    pounds: '',
    kilograms: '',
  };
}

export function tdeeDraftFromProfile(profile: TdeeProfile | null): TdeeDraft {
  if (!profile) {
    return emptyTdeeDraft();
  }

  const { feet, inches } = imperialHeightFromCm(profile.heightCm);

  return {
    unitSystem: profile.unitSystem,
    age: String(profile.ageYears),
    sex: profile.sex,
    weeklyRateLb: profile.weeklyRateLb,
    activityLevel: profile.activityLevel,
    feet: String(feet),
    inches: String(inches),
    centimetres: formatDecimal(profile.heightCm),
    pounds: String(wholePoundsFromKg(profile.weightKg)),
    kilograms: formatDecimal(profile.weightKg),
  };
}

export function tdeeDraftInUnitSystem(
  draft: TdeeDraft,
  unitSystem: UnitSystem,
): TdeeDraft {
  if (draft.unitSystem === unitSystem) {
    return draft;
  }

  const heightCm = readHeightCm(draft);
  const weightKg = readWeightKg(draft);
  const shared = { ...draft, unitSystem };

  if (unitSystem === 'metric') {
    return {
      ...shared,
      centimetres: heightCm === null ? '' : formatDecimal(heightCm),
      kilograms: weightKg === null ? '' : formatDecimal(weightKg),
    };
  }

  const height = heightCm === null ? null : imperialHeightFromCm(heightCm);

  return {
    ...shared,
    feet: height === null ? '' : String(height.feet),
    inches: height === null ? '' : String(height.inches),
    pounds: weightKg === null ? '' : String(wholePoundsFromKg(weightKg)),
  };
}

export function readHeightCm(draft: TdeeDraft): number | null {
  if (draft.unitSystem === 'metric') {
    return parseTdeeNumber(draft.centimetres);
  }

  const feet = parseTdeeNumber(draft.feet);
  const inches = parseTdeeNumber(draft.inches) ?? 0;

  if (feet === null || feet < 1) {
    return null;
  }

  return roundTo(
    (feet * INCHES_PER_FOOT + inches) * CM_PER_INCH,
    DECIMAL_FACTOR,
  );
}

export function readWeightKg(draft: TdeeDraft): number | null {
  if (draft.unitSystem === 'metric') {
    return parseTdeeNumber(draft.kilograms);
  }

  const pounds = parseTdeeNumber(draft.pounds);

  return pounds === null
    ? null
    : roundTo(pounds * KG_PER_POUND, DECIMAL_FACTOR);
}

export function tdeeProfileFromDraft(draft: TdeeDraft): TdeeProfile | null {
  const age = parseTdeeNumber(draft.age);
  const heightCm = readHeightCm(draft);
  const weightKg = readWeightKg(draft);

  if (
    age === null ||
    heightCm === null ||
    weightKg === null ||
    !draft.sex ||
    !draft.activityLevel
  ) {
    return null;
  }

  const parsed = tdeeProfileSchema.safeParse({
    ageYears: age,
    sex: draft.sex,
    weeklyRateLb: draft.weeklyRateLb,
    heightCm,
    weightKg,
    activityLevel: draft.activityLevel,
    unitSystem: draft.unitSystem,
  });

  return parsed.success ? parsed.data : null;
}

export function formatWeeklyRate(
  rateLb: TdeeWeeklyRateLb,
  unitSystem: UnitSystem,
): string {
  if (rateLb === 0) {
    return 'Maintain weight';
  }

  const direction = rateLb < 0 ? 'Lose' : 'Gain';
  const magnitude = Math.abs(rateLb);

  if (unitSystem === 'imperial') {
    return `${direction} ${formatRateNumber(magnitude)} lb/week`;
  }

  return `${direction} ${formatRateNumber(magnitude * KG_PER_POUND)} kg/week`;
}

function formatRateNumber(value: number): string {
  return String(roundTo(value, DECIMAL_FACTOR));
}

function parseTdeeNumber(text: string): number | null {
  const trimmed = text.trim();
  const value = Number(trimmed);

  return trimmed === '' || !Number.isFinite(value) ? null : value;
}

function roundTo(value: number, factor: number): number {
  return Math.round(value * factor) / factor;
}

function formatDecimal(value: number): string {
  return String(roundTo(value, DECIMAL_FACTOR));
}

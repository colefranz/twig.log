import {
  NUTRIENT_DEFINITIONS,
  NUTRIENT_KEYS,
  type NutrientBounds,
  type NutrientKey,
  type TargetRange,
} from '@branz/contracts';
import { fromEntries } from './typed-object';

export interface NutrientFormatOptions {
  readonly compact?: boolean;
}

export interface NutrientPresentation {
  readonly key: NutrientKey;
  readonly label: string;
  readonly unit: string;
  readonly compactLabel: string;
  readonly color: NutrientKey;
  readonly entry: NutrientBounds;
  readonly target: NutrientBounds;
  readonly step: number;
  readonly targetStep: number;
  format(value: number, options?: NutrientFormatOptions): string;
  formatWithTarget(value: number, target: number): string;
  formatRange(range: TargetRange): string;
}

export function formatTargetRange(range: TargetRange): string {
  return range.min === range.max ? `${range.max}` : `${range.min}–${range.max}`;
}

function createPresentation(key: NutrientKey): NutrientPresentation {
  const { label, unit, compactUnit, step, targetStep, entry, target } =
    NUTRIENT_DEFINITIONS[key];
  const compactLabel = compactUnit;
  const namesUnit = compactUnit !== unit;

  return {
    key,
    label,
    unit,
    compactLabel,
    color: key,
    entry,
    target,
    step,
    targetStep,
    format(value, { compact = false } = {}) {
      if (!namesUnit) {
        return `${value} ${unit}`;
      }

      return `${value}${unit} ${compact ? compactLabel : label.toLowerCase()}`;
    },
    formatWithTarget(value, targetValue) {
      return targetValue > 0
        ? `${value} / ${targetValue} ${unit}`
        : `${value} ${unit}`;
    },
    formatRange(range) {
      return range.max > 0 ? `${formatTargetRange(range)} ${unit}` : '';
    },
  };
}

const PRESENTATIONS = fromEntries(
  NUTRIENT_KEYS.map((key) => [key, createPresentation(key)] as const),
);

export function nutrientPresentation(key: NutrientKey): NutrientPresentation {
  return PRESENTATIONS[key];
}

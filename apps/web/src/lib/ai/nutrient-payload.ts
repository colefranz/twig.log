import {
  NUTRIENT_DEFINITIONS,
  NUTRIENT_KEYS,
  type NutrientKey,
  type NutrientTargets,
  type NutrientValues,
} from '@branz/contracts';
import { Type } from '@google/genai';
import { nutrientPresentation } from '../nutrient-presentation';
import { fromEntries } from '../typed-object';

export interface NutrientPayload<T> {
  readonly properties: Record<string, { readonly type: Type }>;
  readonly required: readonly string[];
  readonly nutrients: string;
  readonly bounds: string;
  read(source: object): T;
}

interface NutrientField {
  readonly jsonKey: string;
  readonly resultKey: NutrientKey;
  readonly promptLabel: string;
  readonly boundsLabel: string;
  readonly min: number;
  readonly max: number;
}

function clamp(value: number | undefined, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value ?? 0)));
}

function createPayload<T>(
  fields: readonly NutrientField[],
): NutrientPayload<T> {
  return {
    properties: fromEntries(
      fields.map((field) => [field.jsonKey, { type: Type.INTEGER }] as const),
    ),
    required: fields.map((field) => field.jsonKey),
    nutrients: fields.map((field) => field.promptLabel).join(', '),
    bounds: fields.map((field) => field.boundsLabel).join(', '),
    read(source) {
      const raw = source as Partial<Record<string, number>>;
      const values: Partial<Record<NutrientKey, number>> = {};

      for (const field of fields) {
        values[field.resultKey] = clamp(
          raw[field.jsonKey],
          field.min,
          field.max,
        );
      }

      return values as T;
    },
  };
}

function createEntryPayload(): NutrientPayload<NutrientValues> {
  return createPayload(
    NUTRIENT_KEYS.map((key) => {
      const { label, unit, entry } = nutrientPresentation(key);

      return {
        jsonKey: key,
        resultKey: key,
        promptLabel: `${label.toLowerCase()} (${unit})`,
        boundsLabel: `${key} ${entry.min}-${entry.max}`,
        min: entry.min,
        max: entry.max,
      };
    }),
  );
}

const ENTRY_PAYLOAD = createEntryPayload();

export function nutrientPayload(): NutrientPayload<NutrientValues> {
  return ENTRY_PAYLOAD;
}

export function nutrientTargetPayload(
  keys: readonly NutrientKey[],
): NutrientPayload<Partial<NutrientTargets>> {
  return createPayload(
    keys.map((key) => {
      const { label, unit } = nutrientPresentation(key);
      const { targetKey, target } = NUTRIENT_DEFINITIONS[key];

      return {
        jsonKey: targetKey,
        resultKey: key,
        promptLabel: `${label.toLowerCase()} (${unit})`,
        boundsLabel: `${targetKey} ${target.min}-${target.max}`,
        min: target.min,
        max: target.max,
      };
    }),
  );
}

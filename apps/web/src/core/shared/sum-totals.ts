import {
  emptyNutrientValues,
  NUTRIENT_KEYS,
  type NutrientValues,
} from '@branz/contracts';

export function sumTotals(entries: readonly NutrientValues[]): NutrientValues {
  return entries.reduce<NutrientValues>((totals, entry) => {
    const next = {} as NutrientValues;

    for (const key of NUTRIENT_KEYS) {
      next[key] = totals[key] + entry[key];
    }

    return next;
  }, emptyNutrientValues());
}

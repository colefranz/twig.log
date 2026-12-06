import {
  NUTRIENT_DEFINITIONS,
  NUTRIENT_KEYS,
  emptyNutrientValues,
} from '@branz/contracts';
import { Type } from '@google/genai';
import { describe, expect, it } from 'vitest';
import { nutrientPayload, nutrientTargetPayload } from './nutrient-payload';

describe('nutrientPayload', () => {
  it('derives schema, required list, prompt line, and bounds from every registry entry', () => {
    const payload = nutrientPayload();

    expect(payload.required).toEqual([...NUTRIENT_KEYS]);
    expect(Object.keys(payload.properties)).toEqual([...NUTRIENT_KEYS]);
    expect(payload.properties.calories).toEqual({ type: Type.INTEGER });
    expect(payload.nutrients).toBe(
      NUTRIENT_KEYS.map((key) => {
        const { label, unit } = NUTRIENT_DEFINITIONS[key];

        return `${label.toLowerCase()} (${unit})`;
      }).join(', '),
    );
    expect(payload.bounds).toBe(
      NUTRIENT_KEYS.map((key) => {
        const { entry } = NUTRIENT_DEFINITIONS[key];

        return `${key} ${entry.min}-${entry.max}`;
      }).join(', '),
    );
  });

  it('rounds and clamps a read to entry bounds', () => {
    const payload = nutrientPayload();

    expect(payload.read({ calories: 9000, protein: -2, carbs: 54.2 })).toEqual({
      ...emptyNutrientValues(),
      calories: 6000,
      protein: 0,
      carbs: 54,
    });
  });

  it('reads targets under their registry target keys', () => {
    const payload = nutrientTargetPayload(['calories', 'protein']);

    expect(payload.required).toEqual(['targetCalories', 'targetProtein']);
    expect(payload.nutrients).toBe('calories (kcal), protein (g)');
    expect(payload.bounds).toBe(
      `targetCalories ${NUTRIENT_DEFINITIONS.calories.target.min}-${NUTRIENT_DEFINITIONS.calories.target.max}, ` +
        `targetProtein ${NUTRIENT_DEFINITIONS.protein.target.min}-${NUTRIENT_DEFINITIONS.protein.target.max}`,
    );
    expect(payload.read({ targetCalories: 100, targetProtein: 900 })).toEqual({
      calories: 800,
      protein: 500,
    });
  });
});

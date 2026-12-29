import { NUTRIENT_DEFINITIONS, NUTRIENT_KEYS } from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import { nutrientPresentation } from './nutrient-presentation';

describe('nutrientPresentation', () => {
  it.each([...NUTRIENT_KEYS])('describes %s from the registry', (key) => {
    const definition = NUTRIENT_DEFINITIONS[key];

    expect(nutrientPresentation(key)).toMatchObject({
      key,
      label: definition.label,
      unit: definition.unit,
      compactLabel: definition.compactUnit,
      color: key,
      entry: definition.entry,
      target: definition.target,
      step: definition.step,
      targetStep: definition.targetStep,
    });
  });

  it('names gram nutrients and shows unit-only nutrients without a label', () => {
    const protein = nutrientPresentation('protein');
    const calories = nutrientPresentation('calories');

    expect(protein.format(12)).toBe('12g protein');
    expect(protein.format(12, { compact: true })).toBe('12g P');
    expect(calories.format(420)).toBe('420 kcal');
    expect(calories.format(420, { compact: true })).toBe('420 kcal');
  });

  it('pairs a value with its target only when one is set', () => {
    expect(nutrientPresentation('protein').formatWithTarget(12, 160)).toBe(
      '12 / 160 g',
    );
    expect(nutrientPresentation('salt').formatWithTarget(2, 0)).toBe('2 g');
  });

  it('formats a target range only when one is set', () => {
    expect(
      nutrientPresentation('protein').formatRange({ min: 160, max: 208 }),
    ).toBe('160–208 g');
    expect(nutrientPresentation('salt').formatRange({ min: 0, max: 0 })).toBe(
      '',
    );
  });
});

import {
  defaultNutrientOrder,
  defaultNutrientStates,
  defaultNutrientTargets,
  toTargetFields,
  type PersonSummary,
} from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import {
  initialNutrientSettingsState,
  isNutrientSettingsDirty,
  nutrientSettingsReducer,
} from './nutrient-settings-session';

function createPerson(overrides: Partial<PersonSummary> = {}): PersonSummary {
  return {
    id: '6f1c7c2e-2b0b-4b0e-9a7c-1c2d3e4f5a6b',
    name: 'Ada',
    ...toTargetFields(defaultNutrientTargets()),
    nutrientStates: defaultNutrientStates(),
    nutrientOrder: defaultNutrientOrder(),
    nutritionProfile: null,
    ...overrides,
  };
}

describe('nutrientSettingsReducer', () => {
  it('starts closed and clean', () => {
    const state = initialNutrientSettingsState(createPerson());

    expect(state.isEditing).toBe(false);
    expect(isNutrientSettingsDirty(state)).toBe(false);
  });

  it('tracks a changed target and clears it on save', () => {
    let state = initialNutrientSettingsState(createPerson());
    state = nutrientSettingsReducer(state, { type: 'begin' });
    state = nutrientSettingsReducer(state, {
      type: 'setTarget',
      key: 'protein',
      value: 180,
    });

    expect(state.isEditing).toBe(true);
    expect(isNutrientSettingsDirty(state)).toBe(true);

    state = nutrientSettingsReducer(state, {
      type: 'saved',
      person: createPerson({ targetProtein: 180 }),
    });

    expect(state.isEditing).toBe(false);
    expect(isNutrientSettingsDirty(state)).toBe(false);
    expect(state.draft.targets.protein).toBe(180);
    expect(state.formVersion).toBe(1);
  });

  it('applies suggested targets and the persisted profile', () => {
    let state = initialNutrientSettingsState(createPerson());
    state = nutrientSettingsReducer(state, { type: 'begin' });
    state = nutrientSettingsReducer(state, {
      type: 'applySuggestions',
      targets: { calories: 3000, protein: 200 },
      rationale: 'Bulk.',
      profile: 'bulk',
    });

    expect(state.draft.targets.calories).toBe(3000);
    expect(state.draft.states.protein.targeted).toBe(true);
    expect(state.rationale).toBe('Bulk.');
    expect(state.baseline.profileText).toBe('bulk');
    expect(isNutrientSettingsDirty(state)).toBe(true);

    state = nutrientSettingsReducer(state, {
      type: 'saved',
      person: createPerson({ targetCalories: 3000, nutritionProfile: 'bulk' }),
    });

    expect(state.isEditing).toBe(false);
    expect(isNutrientSettingsDirty(state)).toBe(false);
  });

  it('keeps tracked and hidden nutrients in their state when targets are suggested', () => {
    const person = createPerson({
      nutrientStates: {
        ...defaultNutrientStates(),
        protein: { targeted: false, hidden: false },
        fat: { targeted: false, hidden: true },
      },
    });
    let state = initialNutrientSettingsState(person);
    state = nutrientSettingsReducer(state, { type: 'begin' });
    state = nutrientSettingsReducer(state, {
      type: 'applySuggestions',
      targets: { calories: 3000, protein: 200, fat: 90 },
      rationale: 'Bulk.',
      profile: 'bulk',
    });

    expect(state.draft.targets.protein).toBe(200);
    expect(state.draft.targets.fat).toBe(90);
    expect(state.draft.states.protein).toEqual({
      targeted: false,
      hidden: false,
    });
    expect(state.draft.states.fat).toEqual({ targeted: false, hidden: true });
  });

  it('resets the draft to the baseline and remounts the form', () => {
    let state = initialNutrientSettingsState(createPerson());
    state = nutrientSettingsReducer(state, { type: 'begin' });
    state = nutrientSettingsReducer(state, {
      type: 'setTarget',
      key: 'calories',
      value: 3000,
    });
    state = nutrientSettingsReducer(state, { type: 'reset' });

    expect(state.draft.targets.calories).toBe(2200);
    expect(state.isEditing).toBe(true);
    expect(state.formVersion).toBe(1);
    expect(isNutrientSettingsDirty(state)).toBe(false);
  });

  it('cancels back to the saved draft', () => {
    let state = initialNutrientSettingsState(createPerson());
    state = nutrientSettingsReducer(state, { type: 'begin' });
    state = nutrientSettingsReducer(state, {
      type: 'setTarget',
      key: 'calories',
      value: 3000,
    });
    state = nutrientSettingsReducer(state, { type: 'cancel' });

    expect(state.isEditing).toBe(false);
    expect(state.draft.targets.calories).toBe(2200);
    expect(isNutrientSettingsDirty(state)).toBe(false);
  });

  it('moves a nutrient within its mode group', () => {
    let state = initialNutrientSettingsState(createPerson());
    state = nutrientSettingsReducer(state, { type: 'begin' });
    state = nutrientSettingsReducer(state, {
      type: 'move',
      key: 'protein',
      offset: 1,
    });

    expect(state.draft.order.indexOf('carbs')).toBeLessThan(
      state.draft.order.indexOf('protein'),
    );
  });
});

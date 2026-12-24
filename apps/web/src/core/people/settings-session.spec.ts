import {
  defaultNutrientOrder,
  defaultNutrientStates,
  defaultNutrientTargets,
  toTargetFields,
  type PersonSummary,
  type TdeeProfile,
} from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import {
  initialNutrientSettingsState,
  isNutrientSettingsDirty,
  nutrientSettingsReducer,
} from './settings-session';

const TDEE_PROFILE: TdeeProfile = {
  ageYears: 22,
  sex: 'female',
  weeklyRateLb: 0,
  heightCm: 165,
  weightKg: 63,
  activityLevel: 'low-active',
  unitSystem: 'metric',
};

function createPerson(overrides: Partial<PersonSummary> = {}): PersonSummary {
  return {
    id: '6f1c7c2e-2b0b-4b0e-9a7c-1c2d3e4f5a6b',
    name: 'Ada',
    ...toTargetFields(defaultNutrientTargets()),
    nutrientStates: defaultNutrientStates(),
    nutrientOrder: defaultNutrientOrder(),
    tdeeProfile: null,
    targetMeta: { source: 'manual', planAppliedAt: null, calorieDelta: 0 },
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

  it('applies calculated TDEE targets and keeps the profile', () => {
    let state = initialNutrientSettingsState(createPerson());
    state = nutrientSettingsReducer(state, { type: 'begin' });
    state = nutrientSettingsReducer(state, {
      type: 'applyTdee',
      profile: TDEE_PROFILE,
      appliedAt: '2026-11-29T08:00:00.000Z',
    });

    expect(state.draft.targets).toMatchObject({
      calories: 2275,
      protein: 114,
      carbs: 284,
      fat: 76,
      fibre: 32,
    });
    expect(state.draft.tdeeProfile).toEqual(TDEE_PROFILE);
    expect(state.draft.targetMeta).toEqual({
      source: 'plan',
      planAppliedAt: '2026-11-29T08:00:00.000Z',
      calorieDelta: 0,
    });
    expect(isNutrientSettingsDirty(state)).toBe(true);

    state = nutrientSettingsReducer(state, {
      type: 'saved',
      person: createPerson({
        tdeeProfile: TDEE_PROFILE,
        targetMeta: {
          source: 'plan',
          planAppliedAt: '2026-11-29T08:00:00.000Z',
          calorieDelta: 0,
        },
      }),
    });

    expect(state.isEditing).toBe(false);
    expect(state.draft.tdeeProfile).toEqual(TDEE_PROFILE);
  });

  it('preserves the calorie delta and marks manual edits', () => {
    let state = initialNutrientSettingsState(
      createPerson({
        tdeeProfile: TDEE_PROFILE,
        targetMeta: {
          source: 'plan',
          planAppliedAt: '2026-11-01T08:00:00.000Z',
          calorieDelta: -150,
        },
      }),
    );
    state = nutrientSettingsReducer(state, { type: 'begin' });
    state = nutrientSettingsReducer(state, {
      type: 'applyTdee',
      profile: TDEE_PROFILE,
      appliedAt: '2026-11-29T08:00:00.000Z',
    });

    expect(state.draft.targets.calories).toBe(2125);
    expect(state.draft.targetMeta).toEqual({
      source: 'plan',
      planAppliedAt: '2026-11-29T08:00:00.000Z',
      calorieDelta: -150,
    });

    state = nutrientSettingsReducer(state, {
      type: 'setTarget',
      key: 'protein',
      value: 150,
    });

    expect(state.draft.targetMeta).toEqual({
      source: 'manual',
      planAppliedAt: '2026-11-29T08:00:00.000Z',
      calorieDelta: -150,
    });
  });

  it('keeps tracked and hidden nutrients in their state when TDEE targets apply', () => {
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
      type: 'applyTdee',
      profile: TDEE_PROFILE,
      appliedAt: '2026-11-29T08:00:00.000Z',
    });

    expect(state.draft.targets.protein).toBe(114);
    expect(state.draft.targets.fat).toBe(76);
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

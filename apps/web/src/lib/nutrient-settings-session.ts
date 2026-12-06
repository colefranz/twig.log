import {
  NUTRIENT_KEYS,
  groupedNutrientOrder,
  nutrientOrderEqual,
  nutrientStateForMode,
  nutrientStatesEqual,
  nutrientValuesEqual,
  pickTargets,
  reorderNutrient,
  type NutrientKey,
  type NutrientStates,
  type NutrientTargets,
  type PersonSummary,
} from '@branz/contracts';

export interface NutrientSettingsDraft {
  readonly targets: NutrientTargets;
  readonly states: NutrientStates;
  readonly order: readonly NutrientKey[];
  readonly profileText: string;
}

export interface NutrientSettingsSessionState {
  readonly baseline: NutrientSettingsDraft;
  readonly draft: NutrientSettingsDraft;
  readonly rationale: string | null;
  readonly isEditing: boolean;
  readonly error: string | null;
  readonly formVersion: number;
}

export type NutrientSettingsEvent =
  | { readonly type: 'begin' }
  | { readonly type: 'cancel' }
  | { readonly type: 'reset' }
  | {
      readonly type: 'setTarget';
      readonly key: NutrientKey;
      readonly value: number;
    }
  | {
      readonly type: 'move';
      readonly key: NutrientKey;
      readonly offset: -1 | 1;
    }
  | { readonly type: 'setProfileText'; readonly text: string }
  | {
      readonly type: 'applySuggestions';
      readonly targets: Partial<NutrientTargets>;
      readonly rationale: string;
      readonly profile: string;
    }
  | { readonly type: 'saved'; readonly person: PersonSummary }
  | { readonly type: 'failed'; readonly message: string };

function draftFromPerson(person: PersonSummary): NutrientSettingsDraft {
  return {
    targets: pickTargets(person),
    states: person.nutrientStates,
    order: groupedNutrientOrder(person.nutrientOrder, person.nutrientStates),
    profileText: person.nutritionProfile ?? '',
  };
}

function applySuggestions(
  state: NutrientSettingsSessionState,
  targets: Partial<NutrientTargets>,
  rationale: string,
  profile: string,
): NutrientSettingsSessionState {
  const states = { ...state.draft.states };

  for (const key of NUTRIENT_KEYS) {
    if (targets[key] !== undefined) {
      states[key] = nutrientStateForMode('target');
    }
  }

  return {
    ...state,
    baseline: { ...state.baseline, profileText: profile },
    draft: {
      targets: { ...state.draft.targets, ...targets },
      states,
      order: groupedNutrientOrder(state.draft.order, states),
      profileText: profile,
    },
    rationale,
    error: null,
  };
}

export function initialNutrientSettingsState(
  person: PersonSummary,
): NutrientSettingsSessionState {
  const baseline = draftFromPerson(person);

  return {
    baseline,
    draft: baseline,
    rationale: null,
    isEditing: false,
    error: null,
    formVersion: 0,
  };
}

export function nutrientSettingsReducer(
  state: NutrientSettingsSessionState,
  event: NutrientSettingsEvent,
): NutrientSettingsSessionState {
  switch (event.type) {
    case 'begin':
      return {
        ...state,
        draft: state.baseline,
        rationale: null,
        isEditing: true,
        error: null,
      };
    case 'cancel':
      return {
        ...state,
        draft: state.baseline,
        rationale: null,
        isEditing: false,
        error: null,
      };
    case 'reset':
      return {
        ...state,
        draft: state.baseline,
        rationale: null,
        error: null,
        formVersion: state.formVersion + 1,
      };
    case 'setTarget':
      return {
        ...state,
        draft: {
          ...state.draft,
          targets: { ...state.draft.targets, [event.key]: event.value },
        },
      };
    case 'move': {
      const next = reorderNutrient(
        state.draft.order,
        state.draft.states,
        event.key,
        event.offset,
      );

      if (!next) {
        return state;
      }

      return {
        ...state,
        draft: {
          ...state.draft,
          order: next.order,
          states: next.states,
        },
      };
    }
    case 'setProfileText':
      return {
        ...state,
        draft: { ...state.draft, profileText: event.text },
      };
    case 'applySuggestions':
      return applySuggestions(
        state,
        event.targets,
        event.rationale,
        event.profile,
      );
    case 'saved': {
      const baseline = draftFromPerson(event.person);

      return {
        baseline,
        draft: baseline,
        rationale: null,
        isEditing: false,
        error: null,
        formVersion: state.formVersion + 1,
      };
    }
    case 'failed':
      return { ...state, error: event.message };
  }
}

export function isNutrientSettingsDirty(
  state: NutrientSettingsSessionState,
): boolean {
  const { baseline, draft } = state;

  return (
    !nutrientValuesEqual(draft.targets, baseline.targets) ||
    !nutrientStatesEqual(draft.states, baseline.states) ||
    !nutrientOrderEqual(draft.order, baseline.order) ||
    (draft.profileText.trim() || null) !== (baseline.profileText.trim() || null)
  );
}

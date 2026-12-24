import {
  groupedNutrientOrder,
  normalizeTargetMeta,
  nutrientOrderEqual,
  nutrientStatesEqual,
  nutrientValuesEqual,
  pickTargets,
  reorderNutrient,
  targetMetaEqual,
  tdeeProfileEqual,
  tdeeTargets,
  type NutrientKey,
  type NutrientStates,
  type NutrientTargets,
  type PersonSummary,
  type TargetMeta,
  type TdeeProfile,
} from '@branz/contracts';

export interface NutrientSettingsDraft {
  readonly targets: NutrientTargets;
  readonly states: NutrientStates;
  readonly order: readonly NutrientKey[];
  readonly tdeeProfile: TdeeProfile | null;
  readonly targetMeta: TargetMeta;
}

export interface NutrientSettingsSessionState {
  readonly baseline: NutrientSettingsDraft;
  readonly draft: NutrientSettingsDraft;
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
  | { readonly type: 'setTdeeProfile'; readonly profile: TdeeProfile }
  | {
      readonly type: 'applyTdee';
      readonly profile: TdeeProfile;
      readonly appliedAt: string;
    }
  | { readonly type: 'saved'; readonly person: PersonSummary }
  | { readonly type: 'failed'; readonly message: string };

function draftFromPerson(person: PersonSummary): NutrientSettingsDraft {
  return {
    targets: pickTargets(person),
    states: person.nutrientStates,
    order: groupedNutrientOrder(person.nutrientOrder, person.nutrientStates),
    tdeeProfile: person.tdeeProfile,
    targetMeta: normalizeTargetMeta(person.targetMeta, person.tdeeProfile),
  };
}

export function initialNutrientSettingsState(
  person: PersonSummary,
): NutrientSettingsSessionState {
  const baseline = draftFromPerson(person);

  return {
    baseline,
    draft: baseline,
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
        isEditing: true,
        error: null,
      };
    case 'cancel':
      return {
        ...state,
        draft: state.baseline,
        isEditing: false,
        error: null,
      };
    case 'reset':
      return {
        ...state,
        draft: state.baseline,
        error: null,
        formVersion: state.formVersion + 1,
      };
    case 'setTarget':
      return {
        ...state,
        draft: {
          ...state.draft,
          targets: { ...state.draft.targets, [event.key]: event.value },
          targetMeta: { ...state.draft.targetMeta, source: 'manual' },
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
    case 'setTdeeProfile':
      return {
        ...state,
        draft: {
          ...state.draft,
          tdeeProfile: event.profile,
        },
        error: null,
      };
    case 'applyTdee':
      return {
        ...state,
        draft: {
          ...state.draft,
          targets: {
            ...state.draft.targets,
            ...tdeeTargets(event.profile, state.draft.targetMeta.calorieDelta),
          },
          tdeeProfile: event.profile,
          targetMeta: {
            ...state.draft.targetMeta,
            source: 'plan',
            planAppliedAt: event.appliedAt,
          },
        },
        error: null,
      };
    case 'saved': {
      const baseline = draftFromPerson(event.person);

      return {
        baseline,
        draft: baseline,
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
    !tdeeProfileEqual(draft.tdeeProfile, baseline.tdeeProfile) ||
    !targetMetaEqual(draft.targetMeta, baseline.targetMeta)
  );
}

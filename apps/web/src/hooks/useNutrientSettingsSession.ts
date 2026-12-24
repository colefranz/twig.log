'use client';

import {
  toTargetFields,
  type NutrientKey,
  type NutrientStates,
  type NutrientTargets,
  type PersonSummary,
  type TargetMeta,
  type TdeeProfile,
  type UpdateNutrientSettingsInput,
} from '@branz/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useReducer } from 'react';
import {
  initialNutrientSettingsState,
  isNutrientSettingsDirty,
  nutrientSettingsReducer,
} from '@/core/people/settings-session';
import { storageKeys } from '@/lib/storage/query-keys';
import { useStorageAdapter } from '@/lib/storage/storage-context';

export interface NutrientSettingsSession {
  readonly draft: {
    readonly targets: NutrientTargets;
    readonly states: NutrientStates;
    readonly order: readonly NutrientKey[];
    readonly targetMeta: TargetMeta;
    readonly formVersion: number;
    setTarget(key: NutrientKey, value: number): void;
    moveNutrient(key: NutrientKey, offset: -1 | 1): void;
  };
  readonly tdee: {
    readonly profile: TdeeProfile | null;
    savePlan(profile: TdeeProfile): void;
    apply(profile: TdeeProfile): void;
  };
  readonly status: {
    readonly isEditing: boolean;
    readonly isDirty: boolean;
    readonly isSaving: boolean;
    readonly error: string | null;
  };
  begin(): void;
  cancel(): void;
  finish(): void;
  reset(): void;
  save(): Promise<boolean>;
}

export function useNutrientSettingsSession(
  person: PersonSummary,
): NutrientSettingsSession {
  const storage = useStorageAdapter();
  const queryClient = useQueryClient();
  const [state, dispatch] = useReducer(
    nutrientSettingsReducer,
    person,
    initialNutrientSettingsState,
  );
  const isDirty = isNutrientSettingsDirty(state);

  const saveMutation = useMutation({
    mutationFn: (input: UpdateNutrientSettingsInput) =>
      storage.updateNutrientSettings(person.id, input),
    onSuccess: (updated) => {
      queryClient.setQueryData(storageKeys.person(person.name), updated);
      void queryClient.invalidateQueries({
        queryKey: storageKeys.allMeals,
      });
      dispatch({ type: 'saved', person: updated });
    },
    onError: (error) => dispatch({ type: 'failed', message: error.message }),
  });

  const setTarget = (key: NutrientKey, value: number) =>
    dispatch({ type: 'setTarget', key, value });

  const moveNutrient = (key: NutrientKey, offset: -1 | 1) =>
    dispatch({ type: 'move', key, offset });

  const save = async (): Promise<boolean> => {
    try {
      await saveMutation.mutateAsync({
        ...toTargetFields(state.draft.targets),
        nutrientStates: state.draft.states,
        nutrientOrder: [...state.draft.order],
        tdeeProfile: state.draft.tdeeProfile,
        targetMeta: state.draft.targetMeta,
      });
      return true;
    } catch {
      return false;
    }
  };

  const finish = () => {
    if (isDirty) {
      void save();
      return;
    }

    dispatch({ type: 'cancel' });
  };

  return {
    draft: {
      targets: state.draft.targets,
      states: state.draft.states,
      order: state.draft.order,
      targetMeta: state.draft.targetMeta,
      formVersion: state.formVersion,
      setTarget,
      moveNutrient,
    },
    tdee: {
      profile: state.draft.tdeeProfile,
      savePlan: (profile) => dispatch({ type: 'setTdeeProfile', profile }),
      apply: (profile) =>
        dispatch({
          type: 'applyTdee',
          profile,
          appliedAt: new Date().toISOString(),
        }),
    },
    status: {
      isEditing: state.isEditing,
      isDirty,
      isSaving: saveMutation.isPending,
      error: state.error,
    },
    begin: () => dispatch({ type: 'begin' }),
    cancel: () => dispatch({ type: 'cancel' }),
    finish,
    reset: () => dispatch({ type: 'reset' }),
    save,
  };
}

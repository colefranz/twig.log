'use client';

import {
  targetedNutrientKeys,
  toTargetFields,
  type NutrientKey,
  type NutrientStates,
  type NutrientTargets,
  type PersonSummary,
  type UpdateNutrientSettingsInput,
} from '@branz/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useReducer } from 'react';
import { gemini } from '@/lib/ai/gemini';
import {
  initialNutrientSettingsState,
  isNutrientSettingsDirty,
  nutrientSettingsReducer,
} from '@/lib/nutrient-settings-session';
import { storageKeys } from '@/lib/storage/query-keys';
import { useStorageAdapter } from '@/lib/storage/storage-context';

export interface NutrientSettingsSession {
  readonly draft: {
    readonly targets: NutrientTargets;
    readonly states: NutrientStates;
    readonly order: readonly NutrientKey[];
    readonly formVersion: number;
    setTarget(key: NutrientKey, value: number): void;
    moveNutrient(key: NutrientKey, offset: -1 | 1): void;
  };
  readonly suggestion: {
    readonly profileText: string;
    readonly rationale: string | null;
    readonly isPending: boolean;
    readonly submitDisabled: boolean;
    setProfileText(text: string): void;
    submit(): void;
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
  const hasTargets = targetedNutrientKeys(state.draft.states).length > 0;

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

  const suggestMutation = useMutation({
    mutationFn: async (profileText: string) => {
      const response = await gemini.recommendTargets({
        profileText,
        nutrients: [...targetedNutrientKeys(state.draft.states)],
      });
      const updated = await storage.updateNutritionProfile(
        person.id,
        profileText,
      );
      queryClient.setQueryData(storageKeys.person(person.name), updated);
      return response;
    },
    onSuccess: (response, profile) =>
      dispatch({
        type: 'applySuggestions',
        targets: response.targets,
        rationale: response.rationale,
        profile,
      }),
    onError: (error) => dispatch({ type: 'failed', message: error.message }),
  });

  const setTarget = (key: NutrientKey, value: number) =>
    dispatch({ type: 'setTarget', key, value });

  const moveNutrient = (key: NutrientKey, offset: -1 | 1) =>
    dispatch({ type: 'move', key, offset });

  const setProfileText = (text: string) =>
    dispatch({ type: 'setProfileText', text });

  const save = async (): Promise<boolean> => {
    try {
      await saveMutation.mutateAsync({
        ...toTargetFields(state.draft.targets),
        nutrientStates: state.draft.states,
        nutrientOrder: [...state.draft.order],
        nutritionProfile: state.draft.profileText.trim() || null,
      });
      return true;
    } catch {
      return false;
    }
  };

  const submitProfile = () => {
    const profile = state.draft.profileText.trim();

    if (!profile || !hasTargets) {
      return;
    }

    suggestMutation.mutate(profile);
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
      formVersion: state.formVersion,
      setTarget,
      moveNutrient,
    },
    suggestion: {
      profileText: state.draft.profileText,
      rationale: state.rationale,
      isPending: suggestMutation.isPending,
      submitDisabled: !hasTargets,
      setProfileText,
      submit: submitProfile,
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

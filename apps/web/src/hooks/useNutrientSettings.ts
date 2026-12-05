'use client';

import {
  NUTRIENT_KEYS,
  nutrientStateForMode,
  nutrientStatesEqual,
  nutrientValuesEqual,
  pickTargets,
  toTargetFields,
  type NutrientKey,
  type NutrientState,
  type NutrientStates,
  type NutrientTargets,
  type PersonSummary,
  type UpdateNutrientSettingsInput,
} from '@branz/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { storageKeys } from '@/lib/storage/query-keys';
import { useStorageAdapter } from '@/lib/storage/storage-context';

interface NutrientSettingsDraft {
  targets: NutrientTargets;
  states: NutrientStates;
  isDirty: boolean;
  isSaving: boolean;
  savedNotice: boolean;
  saveError: string | null;
  setTarget: (key: NutrientKey, value: number) => void;
  setState: (key: NutrientKey, state: NutrientState) => void;
  applyRecommendedTargets: (targets: Partial<NutrientTargets>) => void;
  save: (nutritionProfile: string | null, onSaved?: () => void) => void;
  reset: () => void;
}

export function useNutrientSettings(
  person: PersonSummary,
): NutrientSettingsDraft {
  const storage = useStorageAdapter();
  const queryClient = useQueryClient();
  const [targets, setTargets] = useState<NutrientTargets>(() =>
    pickTargets(person),
  );
  const [states, setStates] = useState<NutrientStates>(person.nutrientStates);
  const [savedNotice, setSavedNotice] = useState(false);

  const saveMutation = useMutation({
    mutationFn: (input: UpdateNutrientSettingsInput) =>
      storage.updateNutrientSettings(person.id, input),
    onSuccess: (updated) => {
      queryClient.setQueryData(storageKeys.person(person.name), updated);
      void queryClient.invalidateQueries({
        queryKey: storageKeys.allMeals,
      });
      setTargets(pickTargets(updated));
      setStates(updated.nutrientStates);
      setSavedNotice(true);
    },
  });

  const setTarget = (key: NutrientKey, value: number) => {
    setTargets((current) => ({ ...current, [key]: value }));
    setSavedNotice(false);
  };

  const setState = (key: NutrientKey, state: NutrientState) => {
    setStates((current) => ({ ...current, [key]: state }));
    setSavedNotice(false);
  };

  const applyRecommendedTargets = (recommended: Partial<NutrientTargets>) => {
    setTargets((current) => ({ ...current, ...recommended }));
    setStates((current) => {
      const next = { ...current };

      for (const key of NUTRIENT_KEYS) {
        if (recommended[key] !== undefined) {
          next[key] = nutrientStateForMode('target');
        }
      }

      return next;
    });
    setSavedNotice(false);
  };

  const reset = () => {
    setTargets(pickTargets(person));
    setStates(person.nutrientStates);
    setSavedNotice(false);
  };

  const save = (nutritionProfile: string | null, onSaved?: () => void) => {
    saveMutation.mutate(
      {
        ...toTargetFields(targets),
        nutrientStates: states,
        nutritionProfile,
      },
      { onSuccess: onSaved },
    );
  };

  return {
    targets,
    states,
    isDirty:
      !nutrientValuesEqual(targets, pickTargets(person)) ||
      !nutrientStatesEqual(states, person.nutrientStates),
    isSaving: saveMutation.isPending,
    savedNotice,
    saveError: saveMutation.error?.message ?? null,
    setTarget,
    setState,
    applyRecommendedTargets,
    save,
    reset,
  };
}

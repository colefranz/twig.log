'use client';

import {
  NUTRIENT_KEYS,
  groupedNutrientOrder,
  nutrientOrderEqual,
  nutrientStateForMode,
  nutrientStatesEqual,
  nutrientValuesEqual,
  reorderNutrient,
  pickTargets,
  toTargetFields,
  type NutrientKey,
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
  order: readonly NutrientKey[];
  isDirty: boolean;
  isSaving: boolean;
  savedNotice: boolean;
  saveError: string | null;
  setTarget: (key: NutrientKey, value: number) => void;
  moveNutrient: (key: NutrientKey, offset: -1 | 1) => void;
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
  const [order, setOrder] = useState<readonly NutrientKey[]>(() =>
    groupedNutrientOrder(person.nutrientOrder, person.nutrientStates),
  );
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
      setOrder(
        groupedNutrientOrder(updated.nutrientOrder, updated.nutrientStates),
      );
      setSavedNotice(true);
    },
  });

  const setTarget = (key: NutrientKey, value: number) => {
    setTargets((current) => ({ ...current, [key]: value }));
    setSavedNotice(false);
  };

  const moveNutrient = (key: NutrientKey, offset: -1 | 1) => {
    const next = reorderNutrient(order, states, key, offset);

    if (!next) {
      return;
    }

    setOrder(next.order);
    setStates(next.states);
    setSavedNotice(false);
  };

  const applyRecommendedTargets = (recommended: Partial<NutrientTargets>) => {
    const nextStates = { ...states };

    for (const key of NUTRIENT_KEYS) {
      if (recommended[key] !== undefined) {
        nextStates[key] = nutrientStateForMode('target');
      }
    }

    setTargets((current) => ({ ...current, ...recommended }));
    setStates(nextStates);
    setOrder(groupedNutrientOrder(order, nextStates));
    setSavedNotice(false);
  };

  const reset = () => {
    setTargets(pickTargets(person));
    setStates(person.nutrientStates);
    setOrder(groupedNutrientOrder(person.nutrientOrder, person.nutrientStates));
    setSavedNotice(false);
  };

  const save = (nutritionProfile: string | null, onSaved?: () => void) => {
    saveMutation.mutate(
      {
        ...toTargetFields(targets),
        nutrientStates: states,
        nutrientOrder: [...order],
        nutritionProfile,
      },
      { onSuccess: onSaved },
    );
  };

  return {
    targets,
    states,
    order,
    isDirty:
      !nutrientValuesEqual(targets, pickTargets(person)) ||
      !nutrientStatesEqual(states, person.nutrientStates) ||
      !nutrientOrderEqual(
        order,
        groupedNutrientOrder(person.nutrientOrder, person.nutrientStates),
      ),
    isSaving: saveMutation.isPending,
    savedNotice,
    saveError: saveMutation.error?.message ?? null,
    setTarget,
    moveNutrient,
    applyRecommendedTargets,
    save,
    reset,
  };
}

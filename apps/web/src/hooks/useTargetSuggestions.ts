'use client';

import {
  targetedNutrientKeys,
  type NutrientStates,
  type NutrientTargets,
  type PersonSummary,
} from '@branz/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { gemini } from '@/lib/ai/gemini';
import { storageKeys } from '@/lib/storage/query-keys';
import { useStorageAdapter } from '@/lib/storage/storage-context';

interface TargetSuggestionsOptions {
  person: PersonSummary;
  states: NutrientStates;
  applyTargets: (targets: Partial<NutrientTargets>) => void;
}

export function useTargetSuggestions({
  person,
  states,
  applyTargets,
}: TargetSuggestionsOptions) {
  const storage = useStorageAdapter();
  const queryClient = useQueryClient();
  const [profileText, setProfileText] = useState(person.nutritionProfile ?? '');
  const [rationale, setRationale] = useState<string | null>(null);

  const recommendMutation = useMutation({
    mutationFn: async (text: string) => {
      const nutrients = [...targetedNutrientKeys(states)];
      const response = await gemini.recommendTargets({
        profileText: text,
        nutrients,
      });
      const updated = await storage.updateNutritionProfile(person.id, text);
      queryClient.setQueryData(storageKeys.person(person.name), updated);
      return response;
    },
    onSuccess: (response) => {
      applyTargets(response.targets);
      setRationale(response.rationale);
    },
  });

  const submit = () => {
    const trimmed = profileText.trim();
    if (!trimmed || targetedNutrientKeys(states).length === 0) return;
    recommendMutation.mutate(trimmed);
  };

  const reset = () => {
    setProfileText(person.nutritionProfile ?? '');
    setRationale(null);
    recommendMutation.reset();
  };

  return {
    profileText,
    setProfileText,
    rationale,
    error: recommendMutation.error?.message ?? null,
    isPending: recommendMutation.isPending,
    submitDisabled: targetedNutrientKeys(states).length === 0,
    normalizedProfile: profileText.trim() || null,
    submit,
    reset,
  };
}

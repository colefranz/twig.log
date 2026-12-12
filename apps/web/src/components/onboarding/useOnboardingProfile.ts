'use client';

import type { CreatePersonInput, PersonSummary } from '@branz/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { clearStoredUser, setStoredUser } from '@/lib/auth';
import {
  clearOnboardingSession,
  forgetOnboardingPerson,
} from '@/lib/onboarding/progress';
import { storageKeys } from '@/lib/storage/query-keys';
import { useStorageAdapter } from '@/lib/storage/storage-context';

interface OnboardingProfileParams {
  readonly person: PersonSummary | null;
  readonly isNewProfile: boolean;
}

export function useOnboardingProfile({
  person,
  isNewProfile,
}: OnboardingProfileParams) {
  const storage = useStorageAdapter();
  const queryClient = useQueryClient();
  const newProfile = isNewProfile ? person : null;
  const canDiscard = newProfile !== null;

  const create = useMutation({
    mutationFn: (input: CreatePersonInput) => storage.createPerson(input),
    onSuccess: (created) => {
      setStoredUser(created.name);
      queryClient.setQueryData(storageKeys.person(created.name), created);
      void queryClient.invalidateQueries({ queryKey: storageKeys.people });
      clearOnboardingSession();
    },
  });

  const discard = useMutation({
    mutationFn: async () => {
      if (newProfile) {
        await storage.deletePerson(newProfile.id);
      }
    },
    onSuccess: () => {
      if (!newProfile) {
        return;
      }

      forgetOnboardingPerson(newProfile.id);
      void queryClient.invalidateQueries({ queryKey: storageKeys.people });
      clearStoredUser();
    },
  });

  return { create, discard, canDiscard };
}

'use client';

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { OnboardingFlow } from '@/components/onboarding/OnboardingFlow';
import { clearStoredUser, useActiveUser } from '@/lib/auth';
import {
  isOnboardingComplete,
  readOnboardingSession,
} from '@/lib/onboarding/progress';
import { storageKeys } from '@/lib/storage/query-keys';
import { useStorageAdapter } from '@/lib/storage/storage-context';

export default function OnboardingPage() {
  const router = useRouter();
  const user = useActiveUser();
  const storage = useStorageAdapter();
  const [initialStepId] = useState(
    () => readOnboardingSession()?.stepId ?? null,
  );

  const personQuery = useQuery({
    queryKey: storageKeys.person(user),
    queryFn: () => storage.findPersonByName(user as string),
    enabled: typeof user === 'string',
  });

  useEffect(() => {
    if (typeof user !== 'string' || !personQuery.isSuccess) {
      return;
    }

    if (personQuery.data === null) {
      clearStoredUser();
      return;
    }

    if (isOnboardingComplete(personQuery.data.id)) {
      router.replace('/');
    }
  }, [user, personQuery.isSuccess, personQuery.data, router]);

  if (user === undefined) {
    return null;
  }

  return (
    <OnboardingFlow
      person={personQuery.data ?? null}
      hasActiveUser={typeof user === 'string'}
      initialStepId={initialStepId}
    />
  );
}

'use client';

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { OnboardingFlow } from '@/components/onboarding/OnboardingFlow';
import { clearStoredUser, getStoredUser, useActiveUser } from '@/lib/auth';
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
  const [initialSession] = useState(() => {
    const session = readOnboardingSession();
    const isStale = Boolean(session?.personId) && getStoredUser() === null;
    return isStale ? null : session;
  });
  const [startedSignedOut] = useState(() => getStoredUser() === null);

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
      router.replace('/home');
    }
  }, [user, personQuery.isSuccess, personQuery.data, router]);

  if (user === undefined) {
    return null;
  }

  if (typeof user === 'string' && personQuery.isPending) {
    return null;
  }

  return (
    <OnboardingFlow
      person={personQuery.data ?? null}
      hasActiveUser={Boolean(personQuery.data)}
      isNewProfile={startedSignedOut}
      initialStepId={initialSession?.stepId ?? null}
    />
  );
}

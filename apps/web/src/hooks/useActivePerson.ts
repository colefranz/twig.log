'use client';

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { clearStoredUser, useActiveUser } from '@/lib/auth';
import { storageKeys } from '@/lib/storage/query-keys';
import { useStorageAdapter } from '@/lib/storage/storage-context';

export function useActivePerson() {
  const router = useRouter();
  const user = useActiveUser();
  const storage = useStorageAdapter();

  const query = useQuery({
    queryKey: storageKeys.person(user),
    queryFn: () => storage.findPersonByName(user as string),
    enabled: typeof user === 'string',
  });

  useEffect(() => {
    if (user === null) {
      router.replace('/sign-in');
      return;
    }

    if (query.isSuccess && query.data === null) {
      clearStoredUser();
      router.replace('/sign-in');
    }
  }, [user, query.isSuccess, query.data, router]);

  return {
    person: query.data ?? null,
    isLoading: query.isLoading,
    error: query.error,
  };
}

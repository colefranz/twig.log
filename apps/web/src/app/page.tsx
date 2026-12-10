'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { AppLoadingOverlay } from '@/components/AppLoadingOverlay';
import { PublicLanding } from '@/components/PublicLanding';
import { useActivePerson } from '@/hooks/useActivePerson';
import { useActiveUser } from '@/lib/auth';

export default function LandingPage() {
  const router = useRouter();
  const user = useActiveUser();
  const { person, isLoading } = useActivePerson({ redirectToSignIn: false });

  useEffect(() => {
    if (person) {
      router.replace('/home');
    }
  }, [person, router]);

  if (person || user === undefined || (typeof user === 'string' && isLoading)) {
    return <AppLoadingOverlay />;
  }

  return <PublicLanding />;
}

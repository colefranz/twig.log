'use client';

import { Stack, Typography } from '@mui/material';
import { motion, useReducedMotion } from 'motion/react';
import { completeOnboarding } from '@/lib/onboarding/progress';
import { FinishedSprout } from './FinishedSprout';
import { OnboardingActions } from './OnboardingActions';
import { useOnboardingNavigation } from './navigation';
import type { OnboardingStepProps } from './steps';

export function FinishStep({ person }: OnboardingStepProps) {
  const { exit } = useOnboardingNavigation();
  const reduceMotion = useReducedMotion();

  const handleStart = () => {
    if (person) {
      completeOnboarding(person.id);
    }

    exit();
  };

  return (
    <Stack sx={{ flex: 1 }} spacing={3}>
      <Stack sx={{ flex: 1, justifyContent: 'center' }}>
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5, ease: 'easeOut' }}
        >
          <Stack spacing={2} sx={{ alignItems: 'center', textAlign: 'center' }}>
            <FinishedSprout />
            <Typography variant="h4" component="h1">
              You&rsquo;re all set
            </Typography>
            <Typography color="text.secondary">
              Nice work{person ? `, ${person.name}` : ''}. Your log is ready —
              add your first meal whenever you like.
            </Typography>
            <Typography variant="caption" color="text.secondary">
              You can revisit the intro any time from Account.
            </Typography>
          </Stack>
        </motion.div>
      </Stack>

      <OnboardingActions
        primaryLabel="Start logging"
        primaryDisabled={!person}
        hideBack
        onPrimary={handleStart}
      />
    </Stack>
  );
}

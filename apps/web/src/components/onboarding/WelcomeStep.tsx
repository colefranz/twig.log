'use client';

import { Stack, Typography } from '@mui/material';
import { OnboardingActions } from './OnboardingActions';
import { useOnboardingNavigation } from './navigation';

export function WelcomeStep() {
  const { next } = useOnboardingNavigation();

  return (
    <Stack sx={{ flex: 1 }}>
      <Stack spacing={2}>
        <Typography variant="h4" component="h1">
          Welcome to twig.log
        </Typography>
        <Typography color="text.secondary">
          A local-first nutrient tracker. Log meals in plain language or with a
          photo, and see how the day is going against your targets.
        </Typography>
        <Typography color="text.secondary">
          Next you will set up your profile and the AI key that powers logging.
        </Typography>
      </Stack>

      <OnboardingActions primaryLabel="Continue" onPrimary={next} />
    </Stack>
  );
}

'use client';

import { Stack, Typography } from '@mui/material';
import { InstallGuidance } from './InstallGuidance';
import { OnboardingActions } from './OnboardingActions';
import { useOnboardingNavigation } from './navigation';

export function InstallStep() {
  const { next } = useOnboardingNavigation();

  return (
    <Stack sx={{ flex: 1 }} spacing={3}>
      <Stack spacing={1.5}>
        <Typography variant="h4" component="h1">
          Keep twig.log one tap away
        </Typography>
        <Typography color="text.secondary">
          Adding twig.log to your home screen makes it feel like a regular app:
          one tap to open, full screen, and available offline. You can also
          install later from Account.
        </Typography>
      </Stack>

      <InstallGuidance />

      <OnboardingActions
        primaryLabel="Continue in browser"
        primaryVariant="outlined"
        onPrimary={next}
      />
    </Stack>
  );
}

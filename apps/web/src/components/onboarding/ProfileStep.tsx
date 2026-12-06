'use client';

import { Alert, Stack, TextField, Typography } from '@mui/material';
import { useState, type SubmitEventHandler } from 'react';
import { OnboardingActions } from './OnboardingActions';
import { useOnboardingNavigation } from './navigation';
import type { OnboardingStepProps } from './steps';
import { useOnboardingProfile } from './useOnboardingProfile';

export function ProfileStep({ person, isNewProfile }: OnboardingStepProps) {
  const { next } = useOnboardingNavigation();
  const { create } = useOnboardingProfile({ person, isNewProfile });
  const [name, setName] = useState('');

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = (event) => {
    event.preventDefault();
    const trimmed = name.trim();

    if (!trimmed || create.isPending) {
      return;
    }

    create.mutate(trimmed, { onSuccess: next });
  };

  return (
    <Stack
      component="form"
      onSubmit={handleSubmit}
      sx={{ flex: 1 }}
      spacing={3}
    >
      <Stack spacing={2}>
        <Typography variant="h4" component="h1">
          What should we call you?
        </Typography>
        <Typography color="text.secondary">
          This is for your eyes only.
        </Typography>
        <TextField
          autoFocus
          fullWidth
          label="Name"
          value={name}
          disabled={create.isPending}
          slotProps={{ htmlInput: { maxLength: 60 } }}
          onChange={(event) => {
            setName(event.target.value);
            if (create.error) {
              create.reset();
            }
          }}
        />
        {create.error && <Alert severity="error">{create.error.message}</Alert>}
      </Stack>

      <OnboardingActions
        primaryLabel="Create profile"
        primaryType="submit"
        primaryDisabled={!name.trim()}
        primaryPending={create.isPending}
      />
    </Stack>
  );
}

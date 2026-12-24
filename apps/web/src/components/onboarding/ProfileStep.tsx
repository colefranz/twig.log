'use client';

import type { TdeeProfile } from '@branz/contracts';
import {
  Alert,
  Button,
  Card,
  CardContent,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState, type SubmitEventHandler } from 'react';
import { TdeeForm } from '@/components/TdeeForm';
import { TdeeSummary } from '@/components/TdeeSummary';
import { OnboardingActions } from './OnboardingActions';
import { useOnboardingNavigation } from './navigation';
import type { OnboardingStepProps } from './steps';
import { useOnboardingProfile } from './useOnboardingProfile';

export function ProfileStep({ person, isNewProfile }: OnboardingStepProps) {
  const { next } = useOnboardingNavigation();
  const { create } = useOnboardingProfile({ person, isNewProfile });
  const [name, setName] = useState('');
  const [tdeeProfile, setTdeeProfile] = useState<TdeeProfile | null>(null);

  const submit = (profile: TdeeProfile | null) => {
    const trimmed = name.trim();

    if (!trimmed || create.isPending) {
      return;
    }

    create.mutate({ name: trimmed, tdeeProfile: profile }, { onSuccess: next });
  };

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = (event) => {
    event.preventDefault();
    submit(tdeeProfile);
  };

  return (
    <Stack
      component="form"
      onSubmit={handleSubmit}
      sx={{ flex: 1 }}
      spacing={3}
    >
      <Card variant="outlined">
        <CardContent>
          <Stack spacing={2}>
            <Typography variant="h4" component="h1">
              What should we call you?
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
          </Stack>
        </CardContent>
      </Card>

      <Card variant="outlined">
        <CardContent>
          <Stack spacing={2}>
            <Stack spacing={0.5}>
              <Typography variant="subtitle1">
                Your daily energy needs
              </Typography>
              <Typography variant="body2" color="text.secondary">
                We use these to estimate maintenance calories and starting
                targets. Everything is editable later on Home.
              </Typography>
            </Stack>

            <TdeeForm
              initialProfile={null}
              disabled={create.isPending}
              onChange={setTdeeProfile}
            />

            {tdeeProfile && <TdeeSummary profile={tdeeProfile} />}

            <Stack spacing={0.5} sx={{ alignItems: 'flex-start' }}>
              <Button
                type="button"
                size="small"
                disabled={!name.trim() || create.isPending}
                onClick={() => submit(null)}
              >
                Skip the estimate
              </Button>
              <Typography variant="caption" color="text.secondary">
                Creates the profile with default targets you can change by hand.
              </Typography>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      {create.error && <Alert severity="error">{create.error.message}</Alert>}

      <OnboardingActions
        primaryLabel="Create profile"
        primaryType="submit"
        primaryDisabled={!name.trim() || !tdeeProfile}
        primaryPending={create.isPending}
      />
    </Stack>
  );
}

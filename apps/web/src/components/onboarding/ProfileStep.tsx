'use client';

import { Alert, Stack, TextField, Typography } from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type SubmitEventHandler } from 'react';
import { setStoredUser } from '@/lib/auth';
import { clearOnboardingSession } from '@/lib/onboarding/progress';
import { storageKeys } from '@/lib/storage/query-keys';
import { useStorageAdapter } from '@/lib/storage/storage-context';
import { OnboardingActions } from './OnboardingActions';
import { useOnboardingNavigation } from './navigation';

export function ProfileStep() {
  const storage = useStorageAdapter();
  const queryClient = useQueryClient();
  const { next } = useOnboardingNavigation();
  const [name, setName] = useState('');

  const createPerson = useMutation({
    mutationFn: (value: string) => storage.createPerson({ name: value }),
    onSuccess: (person) => {
      setStoredUser(person.name);
      queryClient.setQueryData(storageKeys.person(person.name), person);
      void queryClient.invalidateQueries({ queryKey: storageKeys.people });
      clearOnboardingSession();
      next();
    },
  });

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = (event) => {
    event.preventDefault();
    const trimmed = name.trim();

    if (!trimmed || createPerson.isPending) {
      return;
    }

    createPerson.mutate(trimmed);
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
          disabled={createPerson.isPending}
          slotProps={{ htmlInput: { maxLength: 60 } }}
          onChange={(event) => {
            setName(event.target.value);
            if (createPerson.error) {
              createPerson.reset();
            }
          }}
        />
        {createPerson.error && (
          <Alert severity="error">{createPerson.error.message}</Alert>
        )}
      </Stack>

      <OnboardingActions
        primaryLabel="Create profile"
        primaryType="submit"
        primaryDisabled={!name.trim()}
        primaryPending={createPerson.isPending}
      />
    </Stack>
  );
}

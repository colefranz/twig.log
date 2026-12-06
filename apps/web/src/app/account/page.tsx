'use client';

import {
  Alert,
  Button,
  Card,
  CardContent,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BackupCard } from '@/components/BackupCard';
import { CloudBackupSection } from '@/components/CloudBackupSection';
import { DataBackupSection } from '@/components/DataBackupSection';
import { GeminiKeyCard } from '@/components/GeminiKeyCard';
import { InstallGuidance } from '@/components/onboarding/InstallGuidance';
import { useActivePerson } from '@/hooks/useActivePerson';
import { clearStoredUser } from '@/lib/auth';
import { useIsStandalone } from '@/lib/pwa/standalone';
import { useStorageAdapter } from '@/lib/storage/storage-context';

export default function AccountPage() {
  const router = useRouter();
  const { person, error } = useActivePerson();
  const storage = useStorageAdapter();
  const queryClient = useQueryClient();
  const isStandalone = useIsStandalone();
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const deleteUserMutation = useMutation({
    mutationFn: () => {
      if (!person) throw new Error('No active user');
      return storage.deletePerson(person.id);
    },
    onSuccess: () => {
      clearStoredUser();
      queryClient.clear();
      router.replace('/sign-in');
    },
  });

  if (!person) {
    return null;
  }

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Stack spacing={3}>
        <Typography variant="h5" sx={{ fontWeight: 600 }}>
          Account
        </Typography>

        <GeminiKeyCard />

        <BackupCard>
          <CloudBackupSection />
          <DataBackupSection />
        </BackupCard>

        {!isStandalone && (
          <Card variant="outlined">
            <CardContent>
              <Stack spacing={1.5}>
                <Typography variant="subtitle1">Install app</Typography>
                <InstallGuidance />
              </Stack>
            </CardContent>
          </Card>
        )}

        <Card variant="outlined">
          <CardContent>
            <Stack spacing={1.5}>
              <Typography variant="subtitle1">How twig.log works</Typography>
              <Typography variant="body2" color="text.secondary">
                Your log and targets live on this device. AI actions use your
                own Gemini key, and Drive backup is optional.
              </Typography>
              <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
                <Button component={Link} href="/onboarding/replay" size="small">
                  Replay the intro
                </Button>
              </Stack>
            </Stack>
          </CardContent>
        </Card>

        {error && <Alert severity="error">{error.message}</Alert>}

        <Card variant="outlined">
          <CardContent>
            <Stack spacing={1.5}>
              <Typography variant="subtitle1">Delete user</Typography>
              <Typography variant="body2" color="text.secondary">
                Delete &ldquo;{person.name}&rdquo; and all of their logged
                meals. This cannot be undone.
              </Typography>
              {deleteUserMutation.error && (
                <Alert severity="error">
                  {deleteUserMutation.error.message}
                </Alert>
              )}
              <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
                <Button
                  color="error"
                  variant="outlined"
                  disabled={deleteUserMutation.isPending}
                  onClick={() => {
                    deleteUserMutation.reset();
                    setConfirmDeleteOpen(true);
                  }}
                >
                  Delete user
                </Button>
              </Stack>
            </Stack>
          </CardContent>
        </Card>
      </Stack>

      <Dialog
        open={confirmDeleteOpen}
        onClose={() => {
          if (!deleteUserMutation.isPending) {
            setConfirmDeleteOpen(false);
          }
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Delete user</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Delete &ldquo;{person.name}&rdquo; and all of their logged meals?
            This cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setConfirmDeleteOpen(false)}
            disabled={deleteUserMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={deleteUserMutation.isPending}
            onClick={() => deleteUserMutation.mutate()}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}

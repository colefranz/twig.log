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
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BackupCard } from '@/components/BackupCard';
import { CloudBackupSection } from '@/components/CloudBackupSection';
import { DataBackupSection } from '@/components/DataBackupSection';
import { GeminiKeyCard } from '@/components/GeminiKeyCard';
import { NutrientSettingsEditor } from '@/components/NutrientSettingsEditor';
import { useActivePerson } from '@/hooks/useActivePerson';
import { clearStoredUser } from '@/lib/auth';
import { useStorageAdapter } from '@/lib/storage/storage-context';

export default function AccountPage() {
  const router = useRouter();
  const { person, error } = useActivePerson();
  const storage = useStorageAdapter();
  const queryClient = useQueryClient();
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [dataVersion, setDataVersion] = useState(0);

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

        <NutrientSettingsEditor
          key={`${person.id}-${dataVersion}`}
          person={person}
        />

        <BackupCard>
          <CloudBackupSection />
          <DataBackupSection
            onRestored={() => setDataVersion((version) => version + 1)}
          />
        </BackupCard>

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

'use client';

import { Add as AddIcon } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { setStoredUser, useActiveUser } from '@/lib/auth';
import { storageKeys } from '@/lib/storage/query-keys';
import { useStorageAdapter } from '@/lib/storage/storage-context';

export default function SignInPage() {
  const router = useRouter();
  const user = useActiveUser();
  const storage = useStorageAdapter();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newName, setNewName] = useState('');

  useEffect(() => {
    if (user) {
      router.replace('/');
    }
  }, [user, router]);

  const usersQuery = useQuery({
    queryKey: storageKeys.people,
    queryFn: () => storage.listPeople(),
    enabled: user === null,
  });

  const createUserMutation = useMutation({
    mutationFn: (name: string) => storage.createPerson({ name }),
    onSuccess: (person) => {
      setNewName('');
      setDialogOpen(false);
      setStoredUser(person.name);
      void queryClient.invalidateQueries({ queryKey: storageKeys.people });
    },
  });

  if (user === undefined || user) {
    return null;
  }

  const handleSelect = (name: string) => {
    setStoredUser(name);
    router.replace('/');
  };

  const handleCreateSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed || createUserMutation.isPending) return;
    createUserMutation.mutate(trimmed);
  };

  return (
    <Container maxWidth="sm" sx={{ py: 10 }}>
      <Stack spacing={3}>
        <Typography variant="h5" component="h1" sx={{ fontWeight: 600 }}>
          Who is logging?
        </Typography>

        {usersQuery.error && (
          <Alert severity="error">{usersQuery.error.message}</Alert>
        )}

        {usersQuery.isLoading ? (
          <Stack sx={{ alignItems: 'center', py: 4 }}>
            <CircularProgress />
          </Stack>
        ) : (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
              gap: 2,
            }}
          >
            {(usersQuery.data ?? []).map((person) => (
              <Card key={person.id} variant="outlined">
                <CardActionArea
                  onClick={() => handleSelect(person.name)}
                  sx={{ p: 3, textAlign: 'center', height: '100%' }}
                >
                  <CardContent sx={{ p: 0 }}>
                    <Typography variant="h6" sx={{ fontWeight: 600 }}>
                      {person.name}
                    </Typography>
                  </CardContent>
                </CardActionArea>
              </Card>
            ))}

            <Card
              variant="outlined"
              sx={{ borderStyle: 'dashed', borderColor: 'text.secondary' }}
            >
              <CardActionArea
                aria-label="Register new user"
                onClick={() => {
                  createUserMutation.reset();
                  setDialogOpen(true);
                }}
                sx={{
                  p: 3,
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <AddIcon color="action" fontSize="large" />
              </CardActionArea>
            </Card>
          </Box>
        )}
      </Stack>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <form onSubmit={handleCreateSubmit}>
          <DialogTitle>Register User</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              {createUserMutation.error && (
                <Alert severity="error">
                  {createUserMutation.error.message}
                </Alert>
              )}
              <TextField
                autoFocus
                fullWidth
                label="Name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                disabled={createUserMutation.isPending}
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button
              onClick={() => setDialogOpen(false)}
              disabled={createUserMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={!newName.trim() || createUserMutation.isPending}
            >
              Create
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Container>
  );
}

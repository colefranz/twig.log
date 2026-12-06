'use client';

import { Add as AddIcon } from '@mui/icons-material';
import {
  Alert,
  Box,
  Card,
  CardActionArea,
  CardContent,
  CircularProgress,
  Container,
  Stack,
  Typography,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { setStoredUser, useActiveUser } from '@/lib/auth';
import { clearOnboardingSession } from '@/lib/onboarding/progress';
import { storageKeys } from '@/lib/storage/query-keys';
import { useStorageAdapter } from '@/lib/storage/storage-context';

export default function SignInPage() {
  const router = useRouter();
  const user = useActiveUser();
  const storage = useStorageAdapter();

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

  if (user === undefined || user) {
    return null;
  }

  const handleSelect = (name: string) => {
    setStoredUser(name);
    router.replace('/');
  };

  const handleCreateProfile = () => {
    clearOnboardingSession();
    router.push('/onboarding');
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
                aria-label="Create a new profile"
                onClick={handleCreateProfile}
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
    </Container>
  );
}

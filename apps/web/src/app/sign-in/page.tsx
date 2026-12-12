'use client';

import {
  Add as AddIcon,
  ExpandMore as ExpandMoreIcon,
} from '@mui/icons-material';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Card,
  CardActionArea,
  CardContent,
  CircularProgress,
  Container,
  Divider,
  Stack,
  Typography,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { CloudBackupSection } from '@/components/CloudBackupSection';
import { DataBackupSection } from '@/components/DataBackupSection';
import { TransferImportSection } from '@/components/TransferImportSection';
import { setStoredUser, useActiveUser } from '@/lib/auth';
import {
  clearOnboardingSession,
  completeOnboarding,
} from '@/lib/onboarding/progress';
import { storageKeys } from '@/lib/storage/query-keys';
import { useStorageAdapter } from '@/lib/storage/storage-context';

export default function SignInPage() {
  const router = useRouter();
  const user = useActiveUser();
  const storage = useStorageAdapter();
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    if (user) {
      router.replace('/home');
    }
  }, [user, router]);

  const usersQuery = useQuery({
    queryKey: storageKeys.people,
    queryFn: () => storage.listPeople(),
    enabled: user === null,
  });

  const people = useMemo(() => usersQuery.data ?? [], [usersQuery.data]);

  useEffect(() => {
    if (!restored || !usersQuery.isSuccess) {
      return;
    }

    people.forEach((person) => completeOnboarding(person.id));

    if (people.length === 1) {
      setStoredUser(people[0].name);
      router.replace('/home');
    }
  }, [restored, usersQuery.isSuccess, people, router]);

  if (user === undefined || user) {
    return null;
  }

  const handleSelect = (name: string) => {
    setStoredUser(name);
    router.replace('/home');
  };

  const handleCreateProfile = () => {
    clearOnboardingSession();
    router.push('/onboarding');
  };

  return (
    <Container maxWidth="sm" sx={{ py: 10 }}>
      <Stack spacing={3}>
        {usersQuery.error && (
          <Alert severity="error">{usersQuery.error.message}</Alert>
        )}

        {restored && people.length > 1 && (
          <Alert severity="success">
            Backup restored. Choose a profile to continue.
          </Alert>
        )}

        {restored && usersQuery.isSuccess && people.length === 0 && (
          <Alert severity="warning">No profiles were restored.</Alert>
        )}

        <Card variant="outlined">
          <CardContent>
            <Stack spacing={3}>
              <Stack spacing={0.5}>
                <Typography variant="h4" component="h1">
                  Get started here
                </Typography>
                <Typography color="text.secondary">
                  Choose your profile or create a new one.
                </Typography>
              </Stack>

              {usersQuery.isLoading ? (
                <Stack sx={{ alignItems: 'center', py: 4 }}>
                  <CircularProgress />
                </Stack>
              ) : (
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns:
                      'repeat(auto-fill, minmax(140px, 1fr))',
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
                    sx={{
                      borderStyle: 'dashed',
                      borderColor: 'text.secondary',
                    }}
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
          </CardContent>
        </Card>

        {usersQuery.isSuccess && people.length === 0 && (
          <Accordion disableGutters variant="outlined">
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack spacing={0.5}>
                <Typography variant="h6">Switching devices?</Typography>
                <Typography variant="body2" color="text.secondary">
                  Restore your profiles and log from another device, a GitHub
                  Gist, or a backup file.
                </Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails>
              <Stack spacing={2} divider={<Divider />}>
                <TransferImportSection onRestored={() => setRestored(true)} />
                <CloudBackupSection onRestored={() => setRestored(true)} />
                <DataBackupSection
                  showExport={false}
                  onRestored={() => setRestored(true)}
                />
              </Stack>
            </AccordionDetails>
          </Accordion>
        )}
      </Stack>

      <Stack
        direction="row"
        spacing={2}
        sx={{ justifyContent: 'center', pt: 3 }}
      >
        <Typography
          component={Link}
          href="/privacy"
          variant="body2"
          sx={{ '&:hover': { color: 'primary.main' } }}
        >
          Privacy Policy
        </Typography>
        <Typography
          component={Link}
          href="/terms"
          variant="body2"
          sx={{ '&:hover': { color: 'primary.main' } }}
        >
          Terms of Service
        </Typography>
      </Stack>
    </Container>
  );
}

'use client';

import { ArrowBack as ArrowBackIcon } from '@mui/icons-material';
import {
  Alert,
  Button,
  CircularProgress,
  Container,
  Stack,
  Typography,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { MacroTargetsEditor } from '@/components/MacroTargetsEditor';
import { RecipesManager } from '@/components/RecipesManager';
import { useActiveUser } from '@/lib/auth';
import { mealsApi } from '@/lib/meals-api';

export default function PreferencesPage() {
  const router = useRouter();
  const user = useActiveUser();

  useEffect(() => {
    if (user === null) {
      router.replace('/sign-in');
    }
  }, [user, router]);

  const userQuery = useQuery({
    queryKey: ['currentUser', user],
    queryFn: () => mealsApi.getCurrentUser(),
    enabled: Boolean(user),
  });

  if (!user) {
    return null;
  }

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Stack spacing={3}>
        <Stack
          direction="row"
          sx={{ alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Button
            component={Link}
            href="/"
            size="small"
            startIcon={<ArrowBackIcon />}
          >
            Back
          </Button>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ textTransform: 'capitalize' }}
          >
            {user}
          </Typography>
        </Stack>

        <Typography variant="h5" sx={{ fontWeight: 600 }}>
          Preferences
        </Typography>

        {userQuery.error && (
          <Alert severity="error">{userQuery.error.message}</Alert>
        )}

        {userQuery.isLoading ? (
          <Stack sx={{ alignItems: 'center', py: 4 }}>
            <CircularProgress />
          </Stack>
        ) : userQuery.data ? (
          <>
            <MacroTargetsEditor
              key={userQuery.data.id}
              person={userQuery.data}
            />
            <RecipesManager userName={user} />
          </>
        ) : null}
      </Stack>
    </Container>
  );
}

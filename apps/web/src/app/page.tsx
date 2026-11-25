'use client';

import { Logout as LogoutIcon } from '@mui/icons-material';
import {
  Alert,
  Button,
  CircularProgress,
  Container,
  Stack,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { DailyMealLog } from '@/components/DailyMealLog';
import { DateNavigatorHeader } from '@/components/DateNavigatorHeader';
import { MacroSummaryCard } from '@/components/MacroSummaryCard';
import { MealSuggestionsPanel } from '@/components/MealSuggestionsPanel';
import { QuickLogInput } from '@/components/QuickLogInput';
import { clearStoredUser, useActiveUser } from '@/lib/auth';
import { mealsApi } from '@/lib/meals-api';

const emptySubscribe = () => () => {};
const getTodaySnapshot = () => dayjs().format('YYYY-MM-DD');
const getServerSnapshot = () => '';

export default function TrackerPage() {
  const router = useRouter();
  const user = useActiveUser();
  const today = useSyncExternalStore(
    emptySubscribe,
    getTodaySnapshot,
    getServerSnapshot,
  );
  const [selectedDateOverride, setSelectedDateOverride] = useState<
    string | null
  >(null);
  const selectedDate = selectedDateOverride ?? today;
  const queryClient = useQueryClient();

  useEffect(() => {
    if (user === null) {
      router.replace('/sign-in');
    }
  }, [user, router]);

  const mealsQuery = useQuery({
    queryKey: ['meals', user, selectedDate],
    queryFn: () => mealsApi.getMeals(selectedDate),
    enabled: Boolean(user && selectedDate),
  });

  const parseMutation = useMutation({
    mutationFn: (rawText: string) =>
      mealsApi.parseMeals({ date: selectedDate, rawText }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['meals', user, selectedDate],
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => mealsApi.deleteMeal(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['meals', user, selectedDate],
      });
    },
  });

  const suggestMutation = useMutation({
    mutationFn: () => mealsApi.suggestMeals(selectedDate),
  });

  if (!user) {
    return null;
  }

  const handleLogout = () => {
    clearStoredUser();
    queryClient.clear();
    router.replace('/sign-in');
  };

  const errorMessage =
    mealsQuery.error?.message ??
    parseMutation.error?.message ??
    deleteMutation.error?.message ??
    suggestMutation.error?.message;

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Stack spacing={3}>
        <Stack
          direction="row"
          sx={{ alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ textTransform: 'capitalize' }}
          >
            Signed in as {user}
          </Typography>
          <Button
            size="small"
            startIcon={<LogoutIcon />}
            onClick={handleLogout}
          >
            Logout
          </Button>
        </Stack>

        {selectedDate && (
          <DateNavigatorHeader
            selectedDate={selectedDate}
            onChangeDate={(nextDate) => {
              suggestMutation.reset();
              setSelectedDateOverride(nextDate);
            }}
          />
        )}

        <QuickLogInput
          isPending={parseMutation.isPending || !selectedDate}
          onSubmit={(rawText) => parseMutation.mutate(rawText)}
        />

        {errorMessage && <Alert severity="error">{errorMessage}</Alert>}

        {!selectedDate || mealsQuery.isLoading ? (
          <Stack sx={{ alignItems: 'center', py: 4 }}>
            <CircularProgress />
          </Stack>
        ) : mealsQuery.data ? (
          <>
            <MacroSummaryCard
              totals={mealsQuery.data.totals}
              targets={mealsQuery.data.targets}
            />
            <DailyMealLog
              entries={mealsQuery.data.entries}
              deletingId={
                deleteMutation.isPending ? deleteMutation.variables : undefined
              }
              onDelete={(id) => deleteMutation.mutate(id)}
            />
          </>
        ) : null}

        <MealSuggestionsPanel
          suggestions={suggestMutation.data?.suggestions ?? []}
          isPending={suggestMutation.isPending || !selectedDate}
          onSuggest={() => suggestMutation.mutate()}
        />
      </Stack>
    </Container>
  );
}

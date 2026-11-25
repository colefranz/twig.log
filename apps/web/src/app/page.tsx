'use client';

import { Alert, CircularProgress, Container, Stack } from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useState, useSyncExternalStore } from 'react';
import { DailyMealLog } from '@/components/DailyMealLog';
import { DateNavigatorHeader } from '@/components/DateNavigatorHeader';
import { MacroSummaryCard } from '@/components/MacroSummaryCard';
import { MealSuggestionsPanel } from '@/components/MealSuggestionsPanel';
import { QuickLogInput } from '@/components/QuickLogInput';
import { mealsApi } from '@/lib/meals-api';

const emptySubscribe = () => () => {};
const getTodaySnapshot = () => dayjs().format('YYYY-MM-DD');
const getServerSnapshot = () => '';

export default function TrackerPage() {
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

  const mealsQuery = useQuery({
    queryKey: ['meals', selectedDate],
    queryFn: () => mealsApi.getMeals(selectedDate),
    enabled: Boolean(selectedDate),
  });

  const parseMutation = useMutation({
    mutationFn: (rawText: string) =>
      mealsApi.parseMeals({ date: selectedDate, rawText }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['meals', selectedDate] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => mealsApi.deleteMeal(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['meals', selectedDate] });
    },
  });

  const suggestMutation = useMutation({
    mutationFn: () => mealsApi.suggestMeals(selectedDate),
  });

  const errorMessage =
    mealsQuery.error?.message ??
    parseMutation.error?.message ??
    deleteMutation.error?.message ??
    suggestMutation.error?.message;

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Stack spacing={3}>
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

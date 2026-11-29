'use client';

import { Alert, CircularProgress, Container, Stack } from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { DailyMealLog } from '@/components/DailyMealLog';
import { DateNavigatorHeader } from '@/components/DateNavigatorHeader';
import {
  FoodEditorSheet,
  type FoodEditorValue,
} from '@/components/FoodEditorSheet';
import { MacroSummaryCard } from '@/components/MacroSummaryCard';
import { MealSuggestionsPanel } from '@/components/MealSuggestionsPanel';
import { QuickAddChips } from '@/components/QuickAddChips';
import { QuickLogInput } from '@/components/QuickLogInput';
import { useActiveUser } from '@/lib/auth';
import { mealsApi } from '@/lib/meals-api';
import type { CatalogItem, ImageAttachment, LogEntry } from '@branz/contracts';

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
  const [editingEntry, setEditingEntry] = useState<LogEntry | null>(null);
  const [stagedChipIds, setStagedChipIds] = useState<string[]>([]);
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

  const chipsQuery = useQuery({
    queryKey: ['catalogChips', user],
    queryFn: () => mealsApi.getQuickAddChips(),
    enabled: Boolean(user),
  });

  const catalogQuery = useQuery({
    queryKey: ['catalog', user],
    queryFn: () => mealsApi.getCatalog(),
    enabled: Boolean(user),
  });

  const parseMutation = useMutation({
    mutationFn: ({
      rawText,
      images,
      catalogItemIds,
    }: {
      rawText: string;
      images: ImageAttachment[];
      catalogItemIds: string[];
    }) => mealsApi.parseMeals(selectedDate, rawText, images, catalogItemIds),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['meals', user, selectedDate],
      });
      void queryClient.invalidateQueries({
        queryKey: ['catalogChips', user],
      });
      void queryClient.invalidateQueries({
        queryKey: ['catalog', user],
      });
    },
  });

  const quickLogMutation = useMutation({
    mutationFn: (catalogItemIds: string[]) =>
      mealsApi.quickLogCatalogItems({ catalogItemIds, date: selectedDate }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['meals', user, selectedDate],
      });
      void queryClient.invalidateQueries({
        queryKey: ['catalogChips', user],
      });
      void queryClient.invalidateQueries({
        queryKey: ['catalog', user],
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => mealsApi.deleteLogEntry(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['meals', user, selectedDate],
      });
    },
  });

  const updateEntryMutation = useMutation({
    mutationFn: ({ id, value }: { id: string; value: FoodEditorValue }) =>
      mealsApi.updateLogEntry(id, value),
    onSuccess: () => {
      setEditingEntry(null);
      void queryClient.invalidateQueries({
        queryKey: ['meals', user, selectedDate],
      });
    },
  });

  const logAsNewMutation = useMutation({
    mutationFn: ({ date, value }: { date: string; value: FoodEditorValue }) =>
      mealsApi.createLogEntry({ ...value, date }),
    onSuccess: () => {
      setEditingEntry(null);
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

  const stagedChips = (catalogQuery.data ?? chipsQuery.data ?? []).filter(
    (item) => stagedChipIds.includes(item.id),
  );

  const toggleChip = (catalogItemId: string) => {
    setStagedChipIds((prev) =>
      prev.includes(catalogItemId)
        ? prev.filter((id) => id !== catalogItemId)
        : [...prev, catalogItemId],
    );
  };

  const stageChip = (item: CatalogItem) => {
    setStagedChipIds((prev) =>
      prev.includes(item.id) ? prev : [...prev, item.id],
    );
  };

  const handleSubmit = async (rawText: string, images: ImageAttachment[]) => {
    if (
      stagedChipIds.length > 0 &&
      rawText.length === 0 &&
      images.length === 0
    ) {
      await quickLogMutation.mutateAsync(stagedChipIds);
    } else {
      await parseMutation.mutateAsync({
        rawText,
        images,
        catalogItemIds: stagedChipIds,
      });
    }
    setStagedChipIds([]);
  };

  const errorMessage =
    mealsQuery.error?.message ??
    parseMutation.error?.message ??
    quickLogMutation.error?.message ??
    deleteMutation.error?.message;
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
          catalogItems={catalogQuery.data ?? []}
          chipAttachments={stagedChips}
          isPending={
            parseMutation.isPending ||
            quickLogMutation.isPending ||
            !selectedDate
          }
          onAddChipAttachment={stageChip}
          onRemoveChipAttachment={toggleChip}
          onSubmit={handleSubmit}
        />

        {chipsQuery.data && (
          <QuickAddChips
            items={chipsQuery.data}
            stagedIds={stagedChipIds}
            disabled={parseMutation.isPending || quickLogMutation.isPending}
            onSelect={toggleChip}
          />
        )}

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
              onEdit={(entry) => {
                updateEntryMutation.reset();
                logAsNewMutation.reset();
                setEditingEntry(entry);
              }}
              onDelete={(id) => deleteMutation.mutate(id)}
            />
          </>
        ) : null}

        <MealSuggestionsPanel
          suggestions={suggestMutation.data?.suggestions ?? []}
          isPending={suggestMutation.isPending}
          error={suggestMutation.error?.message}
          disabled={!selectedDate}
          onSuggest={() => suggestMutation.mutate()}
        />
      </Stack>

      {editingEntry && (
        <FoodEditorSheet
          open
          title="Edit meal"
          item={editingEntry}
          secondaryLabel="Log as new item"
          isSaving={updateEntryMutation.isPending}
          isSavingSecondary={logAsNewMutation.isPending}
          error={
            updateEntryMutation.error?.message ??
            logAsNewMutation.error?.message
          }
          onClose={() => setEditingEntry(null)}
          onSave={(value) =>
            updateEntryMutation.mutate({ id: editingEntry.id, value })
          }
          onSaveSecondary={(value) =>
            logAsNewMutation.mutate({ date: selectedDate, value })
          }
        />
      )}
    </Container>
  );
}

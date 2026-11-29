'use client';

import { Add as AddIcon } from '@mui/icons-material';
import {
  Alert,
  Button,
  CircularProgress,
  Container,
  Stack,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useState, useSyncExternalStore } from 'react';
import { DailyMealLog } from '@/components/DailyMealLog';
import { DateNavigatorHeader } from '@/components/DateNavigatorHeader';
import {
  FoodEditorSheet,
  type FoodEditorValue,
} from '@/components/FoodEditorSheet';
import { GeminiSetupNotice } from '@/components/GeminiSetupNotice';
import { MacroSummaryCard } from '@/components/MacroSummaryCard';
import { MealSuggestionsPanel } from '@/components/MealSuggestionsPanel';
import { QuickAddChips } from '@/components/QuickAddChips';
import { QuickLogInput } from '@/components/QuickLogInput';
import { useActivePerson } from '@/hooks/useActivePerson';
import { gemini } from '@/lib/ai/gemini';
import { useAiAvailability } from '@/lib/ai/useAiAvailability';
import { storageKeys } from '@/lib/storage/query-keys';
import { useStorageAdapter } from '@/lib/storage/storage-context';
import type { CatalogItem, ImageAttachment, LogEntry } from '@branz/contracts';

const emptySubscribe = () => () => {};
const getTodaySnapshot = () => dayjs().format('YYYY-MM-DD');
const getServerSnapshot = () => '';
const EMPTY_FOOD: FoodEditorValue = {
  name: '',
  calories: 0,
  protein: 0,
  carbs: 0,
};

export default function TrackerPage() {
  const { person } = useActivePerson();
  const storage = useStorageAdapter();
  const { reason: aiDisabledReason } = useAiAvailability();
  const today = useSyncExternalStore(
    emptySubscribe,
    getTodaySnapshot,
    getServerSnapshot,
  );
  const [selectedDateOverride, setSelectedDateOverride] = useState<
    string | null
  >(null);
  const [editingEntry, setEditingEntry] = useState<LogEntry | null>(null);
  const [isManualLogOpen, setIsManualLogOpen] = useState(false);
  const [stagedChipIds, setStagedChipIds] = useState<string[]>([]);
  const selectedDate = selectedDateOverride ?? today;
  const personId = person?.id;
  const queryClient = useQueryClient();

  const mealsQuery = useQuery({
    queryKey: storageKeys.meals(personId, selectedDate),
    queryFn: () => {
      if (!personId) throw new Error('No active user');
      return storage.getDailyMeals(personId, selectedDate);
    },
    enabled: Boolean(personId && selectedDate),
  });

  const chipsQuery = useQuery({
    queryKey: storageKeys.catalogChips(personId),
    queryFn: () => {
      if (!personId) throw new Error('No active user');
      return storage.listQuickAddChips(personId);
    },
    enabled: Boolean(personId),
  });

  const catalogQuery = useQuery({
    queryKey: storageKeys.catalog(personId),
    queryFn: () => {
      if (!personId) throw new Error('No active user');
      return storage.listCatalogItems(personId);
    },
    enabled: Boolean(personId),
  });

  const parseMutation = useMutation({
    mutationFn: async ({
      rawText,
      images,
      catalogItemIds,
    }: {
      rawText: string;
      images: ImageAttachment[];
      catalogItemIds: string[];
    }) => {
      if (!person) throw new Error('No active user');
      const catalogById = new Map(
        [...(catalogQuery.data ?? []), ...(chipsQuery.data ?? [])].map(
          (item) => [item.id, item],
        ),
      );
      const attachedFoods = catalogItemIds.flatMap((id) => {
        const item = catalogById.get(id);
        return item
          ? [
              {
                name: item.name,
                calories: item.calories,
                protein: item.protein,
                carbs: item.carbs,
              },
            ]
          : [];
      });
      const items = await gemini.parseMeals({
        rawText,
        images,
        attachedFoods,
      });
      return storage.createLogEntries(person.id, selectedDate, items);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: storageKeys.meals(personId, selectedDate),
      });
      void queryClient.invalidateQueries({
        queryKey: storageKeys.catalogChips(personId),
      });
      void queryClient.invalidateQueries({
        queryKey: storageKeys.catalog(personId),
      });
    },
  });

  const quickLogMutation = useMutation({
    mutationFn: (catalogItemIds: string[]) => {
      if (!person) throw new Error('No active user');
      return storage.quickLogCatalogItems(person.id, {
        catalogItemIds,
        date: selectedDate,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: storageKeys.meals(personId, selectedDate),
      });
      void queryClient.invalidateQueries({
        queryKey: storageKeys.catalogChips(personId),
      });
      void queryClient.invalidateQueries({
        queryKey: storageKeys.catalog(personId),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => {
      if (!person) throw new Error('No active user');
      return storage.deleteLogEntry(person.id, id);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: storageKeys.meals(personId, selectedDate),
      });
    },
  });

  const updateEntryMutation = useMutation({
    mutationFn: ({ id, value }: { id: string; value: FoodEditorValue }) => {
      if (!person) throw new Error('No active user');
      return storage.updateLogEntry(person.id, id, value);
    },
    onSuccess: () => {
      setEditingEntry(null);
      void queryClient.invalidateQueries({
        queryKey: storageKeys.meals(personId, selectedDate),
      });
    },
  });

  const logAsNewMutation = useMutation({
    mutationFn: ({ date, value }: { date: string; value: FoodEditorValue }) => {
      if (!person) throw new Error('No active user');
      return storage.createLogEntry(person.id, { ...value, date });
    },
    onSuccess: () => {
      setEditingEntry(null);
      void queryClient.invalidateQueries({
        queryKey: storageKeys.meals(personId, selectedDate),
      });
    },
  });

  const manualLogMutation = useMutation({
    mutationFn: ({ date, value }: { date: string; value: FoodEditorValue }) => {
      if (!person) throw new Error('No active user');
      return storage.createLogEntry(person.id, { ...value, date });
    },
    onSuccess: () => {
      setIsManualLogOpen(false);
      void queryClient.invalidateQueries({
        queryKey: storageKeys.meals(personId, selectedDate),
      });
    },
  });

  const suggestMutation = useMutation({
    mutationFn: async () => {
      if (!person) throw new Error('No active user');
      const meals = await storage.getDailyMeals(person.id, selectedDate);
      return gemini.suggestMeals({
        entries: meals.entries,
        remaining: {
          calories: Math.max(0, meals.targets.calories - meals.totals.calories),
          protein: Math.max(0, meals.targets.protein - meals.totals.protein),
          carbs: Math.max(0, meals.targets.carbs - meals.totals.carbs),
        },
      });
    },
  });

  if (!person) {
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

        {aiDisabledReason === 'missing-key' && <GeminiSetupNotice />}

        <QuickLogInput
          catalogItems={catalogQuery.data ?? []}
          chipAttachments={stagedChips}
          aiDisabledReason={aiDisabledReason}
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

        <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
          <Button
            size="small"
            startIcon={<AddIcon />}
            disabled={!selectedDate}
            onClick={() => {
              manualLogMutation.reset();
              setIsManualLogOpen(true);
            }}
          >
            Log food manually
          </Button>
        </Stack>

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
          aiDisabledReason={aiDisabledReason}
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
      {isManualLogOpen && (
        <FoodEditorSheet
          open
          title="Log food"
          item={EMPTY_FOOD}
          isSaving={manualLogMutation.isPending}
          error={manualLogMutation.error?.message}
          showAiPrompt={false}
          withScale={false}
          onClose={() => setIsManualLogOpen(false)}
          onSave={(value) =>
            manualLogMutation.mutate({ date: selectedDate, value })
          }
        />
      )}
    </Container>
  );
}

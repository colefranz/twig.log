'use client';

import { Alert, CircularProgress, Container, Stack } from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useRef, useState, useSyncExternalStore } from 'react';
import { DailyMealLog } from '@/components/DailyMealLog';
import { DateNavigatorHeader } from '@/components/DateNavigatorHeader';
import {
  FoodEditorSheet,
  type FoodEditorValue,
} from '@/components/FoodEditorSheet';
import { GeminiSetupNotice } from '@/components/GeminiSetupNotice';
import { NutrientSummaryCard } from '@/components/NutrientSummaryCard';
import { NutrientVisibilityProvider } from '@/components/NutrientVisibilityProvider';
import { MealSuggestionsPanel } from '@/components/MealSuggestionsPanel';
import { PlannedItemsSection } from '@/components/PlannedItemsSection';
import {
  QuickLogInput,
  type QuickLogInputHandle,
  type QuickLogSubmission,
} from '@/components/QuickLogInput';
import { useActivePerson } from '@/hooks/useActivePerson';
import { gemini } from '@/lib/ai/gemini';
import { useAiAvailability } from '@/lib/ai/useAiAvailability';
import { storageKeys } from '@/lib/storage/query-keys';
import { useStorageAdapter } from '@/lib/storage/storage-context';
import {
  pickNutrients,
  remainingNutrients,
  type CatalogItem,
  type ImageAttachment,
  type LogEntry,
  type MealSuggestion,
} from '@branz/contracts';

const emptySubscribe = () => () => {};
const getTodaySnapshot = () => dayjs().format('YYYY-MM-DD');
const getServerSnapshot = () => '';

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
  const [isPlanning, setIsPlanning] = useState(false);
  const composerRef = useRef<QuickLogInputHandle>(null);
  const selectedDate = selectedDateOverride ?? today;
  const personId = person?.id;
  const queryClient = useQueryClient();

  const invalidateLogData = () => {
    void queryClient.invalidateQueries({
      queryKey: storageKeys.meals(personId, selectedDate),
    });
    void queryClient.invalidateQueries({
      queryKey: storageKeys.catalogChips(personId),
    });
    void queryClient.invalidateQueries({
      queryKey: storageKeys.catalog(personId),
    });
  };

  const mealsQuery = useQuery({
    queryKey: storageKeys.meals(personId, selectedDate),
    queryFn: () => {
      if (!personId) throw new Error('No active user');
      return storage.getDailyMeals(personId, selectedDate);
    },
    enabled: Boolean(personId && selectedDate),
  });

  const catalogQuery = useQuery({
    queryKey: storageKeys.catalog(personId),
    queryFn: () => {
      if (!personId) throw new Error('No active user');
      return storage.listCatalogItems(personId);
    },
    enabled: Boolean(personId),
  });

  const chipsQuery = useQuery({
    queryKey: storageKeys.catalogChips(personId),
    queryFn: () => {
      if (!personId) throw new Error('No active user');
      return storage.listQuickAddChips(personId);
    },
    enabled: Boolean(personId),
  });

  const parseMutation = useMutation({
    mutationFn: async ({
      rawText,
      images,
      attachedFoods,
      isPlanned,
    }: {
      rawText: string;
      images: ImageAttachment[];
      attachedFoods: CatalogItem[];
      isPlanned: boolean;
    }) => {
      if (!person) throw new Error('No active user');
      const items = await gemini.parseMeals({
        rawText,
        images,
        isPlanned,
        attachedFoods: attachedFoods.map((item) => ({
          name: item.name,
          ...pickNutrients(item),
        })),
      });
      return storage.createLogEntries(
        person.id,
        selectedDate,
        items,
        isPlanned ? 'planned' : 'eaten',
      );
    },
    onSuccess: invalidateLogData,
  });

  const quickLogMutation = useMutation({
    mutationFn: ({
      catalogItemIds,
      isPlanned,
    }: {
      catalogItemIds: string[];
      isPlanned: boolean;
    }) => {
      if (!person) throw new Error('No active user');
      return storage.quickLogCatalogItems(person.id, {
        catalogItemIds,
        date: selectedDate,
        status: isPlanned ? 'planned' : 'eaten',
      });
    },
    onSuccess: invalidateLogData,
  });

  const markEatenMutation = useMutation({
    mutationFn: (id: string) => {
      if (!person) throw new Error('No active user');
      return storage.markLogEntryEaten(person.id, id);
    },
    onSuccess: invalidateLogData,
  });

  const addSuggestionToPlanMutation = useMutation({
    mutationFn: (suggestion: MealSuggestion) => {
      if (!person) throw new Error('No active user');
      return storage.createLogEntries(
        person.id,
        selectedDate,
        [
          {
            name: suggestion.name,
            ...pickNutrients(suggestion),
          },
        ],
        'planned',
      );
    },
    onSuccess: invalidateLogData,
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
      invalidateLogData();
    },
  });

  const suggestMutation = useMutation({
    mutationFn: async () => {
      if (!person) throw new Error('No active user');
      const meals = await storage.getDailyMeals(person.id, selectedDate);
      return gemini.suggestMeals({
        entries: meals.entries,
        remaining: remainingNutrients(
          meals.targets,
          meals.totals,
          meals.nutrientStates,
        ),
      });
    },
  });

  if (!person) {
    return null;
  }

  const handleSubmit = async ({
    rawText,
    images,
    attachedFoods,
    isCatalogOnly,
    isPlanning: submittedInPlanningMode,
  }: QuickLogSubmission) => {
    if (isCatalogOnly) {
      await quickLogMutation.mutateAsync({
        catalogItemIds: attachedFoods.map((item) => item.id),
        isPlanned: submittedInPlanningMode,
      });
      return;
    }
    await parseMutation.mutateAsync({
      rawText,
      images,
      attachedFoods,
      isPlanned: submittedInPlanningMode,
    });
  };

  const startEditing = (entry: LogEntry) => {
    updateEntryMutation.reset();
    logAsNewMutation.reset();
    setEditingEntry(entry);
  };

  const errorMessage =
    mealsQuery.error?.message ??
    parseMutation.error?.message ??
    quickLogMutation.error?.message ??
    markEatenMutation.error?.message ??
    addSuggestionToPlanMutation.error?.message ??
    deleteMutation.error?.message;
  return (
    <NutrientVisibilityProvider states={person.nutrientStates}>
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
            ref={composerRef}
            catalogItems={catalogQuery.data ?? []}
            quickAddItems={chipsQuery.data ?? []}
            aiDisabledReason={aiDisabledReason}
            isPending={
              parseMutation.isPending ||
              quickLogMutation.isPending ||
              !selectedDate
            }
            isPlanning={isPlanning}
            onPlanningChange={setIsPlanning}
            onSubmit={handleSubmit}
          />

          {errorMessage && <Alert severity="error">{errorMessage}</Alert>}

          {!selectedDate || mealsQuery.isLoading ? (
            <Stack sx={{ alignItems: 'center', py: 4 }}>
              <CircularProgress />
            </Stack>
          ) : mealsQuery.data ? (
            <>
              <NutrientSummaryCard
                person={person}
                totals={mealsQuery.data.totals}
                plannedTotals={mealsQuery.data.plannedTotals}
                targets={mealsQuery.data.targets}
                states={mealsQuery.data.nutrientStates}
              />
              <PlannedItemsSection
                entries={mealsQuery.data.plannedEntries}
                markingId={
                  markEatenMutation.isPending
                    ? markEatenMutation.variables
                    : undefined
                }
                deletingId={
                  deleteMutation.isPending
                    ? deleteMutation.variables
                    : undefined
                }
                onStartPlanning={() => {
                  setIsPlanning(true);
                  composerRef.current?.scrollIntoView();
                  composerRef.current?.focus();
                }}
                onMarkEaten={(id) => markEatenMutation.mutate(id)}
                onEdit={startEditing}
                onDelete={(id) => deleteMutation.mutate(id)}
              />

              <MealSuggestionsPanel
                suggestions={suggestMutation.data?.suggestions ?? []}
                isPending={suggestMutation.isPending}
                aiDisabledReason={aiDisabledReason}
                error={suggestMutation.error?.message}
                disabled={!selectedDate}
                onSuggest={() => suggestMutation.mutate()}
                onAddToPlan={(suggestion) =>
                  addSuggestionToPlanMutation.mutateAsync(suggestion)
                }
              />
              <DailyMealLog
                entries={mealsQuery.data.entries}
                deletingId={
                  deleteMutation.isPending
                    ? deleteMutation.variables
                    : undefined
                }
                onEdit={startEditing}
                onDelete={(id) => deleteMutation.mutate(id)}
              />
            </>
          ) : null}
        </Stack>

        {editingEntry && (
          <FoodEditorSheet
            open
            title="Edit meal"
            item={editingEntry}
            states={person.nutrientStates}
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
    </NutrientVisibilityProvider>
  );
}

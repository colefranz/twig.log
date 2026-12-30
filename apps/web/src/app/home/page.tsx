'use client';

import { Alert, CircularProgress, Container, Stack } from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { DailyMealLog } from '@/components/DailyMealLog';
import { DateNavigatorHeader } from '@/components/DateNavigatorHeader';
import {
  FoodEditorSheet,
  type FoodEditorValue,
} from '@/components/FoodEditorSheet';
import { GeminiSetupNotice } from '@/components/GeminiSetupNotice';
import { NutrientSummary } from '@/components/NutrientSummary';
import { NutrientVisibilityProvider } from '@/components/NutrientVisibilityProvider';
import { PlannedItemsSection } from '@/components/PlannedItemsSection';
import { QueueBanner } from '@/components/QueueBanner';
import {
  QuickLogInput,
  type QuickLogInputHandle,
  type QuickLogSubmission,
} from '@/components/QuickLogInput';
import { useActivePerson } from '@/hooks/useActivePerson';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useToday } from '@/hooks/useToday';
import { gemini } from '@/lib/ai/gemini';
import { useAiAvailability } from '@/lib/ai/useAiAvailability';
import { replaceCatalogItem, updateCatalogCache } from '@/lib/catalog-cache';
import { useOfflineQueue } from '@/lib/queue/offline-queue-context';
import { storageKeys } from '@/lib/storage/query-keys';
import { useStorageAdapter } from '@/lib/storage/storage-context';
import { useLoggedItemToasts } from '@/lib/toast/use-logged-item-toasts';
import {
  pickNutrients,
  type CatalogItem,
  type ImageAttachment,
  type LogEntry,
} from '@branz/contracts';

export default function TrackerPage() {
  const { person } = useActivePerson();
  const storage = useStorageAdapter();
  const queue = useOfflineQueue();
  const { notifyLoggedItems } = useLoggedItemToasts();
  const isOnline = useOnlineStatus();
  const { reason: aiDisabledReason } = useAiAvailability();
  const today = useToday();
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

  const markRecentMutation = useMutation({
    mutationFn: (id: string) => {
      if (!personId) throw new Error('No active user');
      return storage.markCatalogItemRecent(personId, id);
    },
    onSuccess: (updated) => {
      updateCatalogCache(queryClient, personId, (items) =>
        replaceCatalogItem(items, updated),
      );
    },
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
      const entries = await storage.createLogEntries(
        person.id,
        selectedDate,
        items.map((item) => ({
          name: item.name,
          ...pickNutrients(item),
        })),
        isPlanned ? 'planned' : 'eaten',
      );
      return entries.map((entry, index) => ({
        entry,
        rationale: items[index]?.rationale,
      }));
    },
    onSuccess: (items) => {
      invalidateLogData();
      notifyLoggedItems(items);
    },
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
    onSuccess: (entries) => {
      invalidateLogData();
      notifyLoggedItems(entries.map((entry) => ({ entry })));
    },
  });

  const markEatenMutation = useMutation({
    mutationFn: (id: string) => {
      if (!person) throw new Error('No active user');
      return storage.markLogEntryEaten(person.id, id);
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
    onSuccess: (entry) => {
      setEditingEntry(null);
      invalidateLogData();
      notifyLoggedItems([{ entry }]);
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
    if (!selectedDate) {
      return;
    }
    if (isCatalogOnly) {
      await quickLogMutation.mutateAsync({
        catalogItemIds: attachedFoods.map((item) => item.id),
        isPlanned: submittedInPlanningMode,
      });
      return;
    }

    const queuedMeal = {
      personId: person.id,
      date: selectedDate,
      rawText,
      images,
      attachedFoods: attachedFoods.map((item) => ({
        name: item.name,
        ...pickNutrients(item),
      })),
      isPlanned: submittedInPlanningMode,
    };

    if (!isOnline) {
      await queue.enqueue(queuedMeal);
      return;
    }

    try {
      await parseMutation.mutateAsync({
        rawText,
        images,
        attachedFoods,
        isPlanned: submittedInPlanningMode,
      });
    } catch {
      parseMutation.reset();
      await queue.enqueue(queuedMeal);
    }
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
    markRecentMutation.error?.message ??
    markEatenMutation.error?.message ??
    deleteMutation.error?.message;
  return (
    <NutrientVisibilityProvider states={person.nutrientStates}>
      <Container maxWidth="sm" sx={{ py: 4 }}>
        <Stack spacing={3}>
          {selectedDate && (
            <DateNavigatorHeader
              selectedDate={selectedDate}
              onChangeDate={(nextDate) => {
                setSelectedDateOverride(nextDate);
              }}
            />
          )}

          <QueueBanner />

          {aiDisabledReason === 'missing-key' && <GeminiSetupNotice />}

          <QuickLogInput
            ref={composerRef}
            catalogItems={catalogQuery.data ?? []}
            aiDisabledReason={aiDisabledReason}
            isPending={
              parseMutation.isPending ||
              quickLogMutation.isPending ||
              !selectedDate
            }
            isPlanning={isPlanning}
            onPlanningChange={setIsPlanning}
            onCatalogItemUsed={(item) => markRecentMutation.mutate(item.id)}
            onSubmit={handleSubmit}
          />

          {errorMessage && <Alert severity="error">{errorMessage}</Alert>}

          {!selectedDate || mealsQuery.isLoading ? (
            <Stack sx={{ alignItems: 'center', py: 4 }}>
              <CircularProgress />
            </Stack>
          ) : mealsQuery.data ? (
            <>
              <NutrientSummary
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

              <DailyMealLog
                entries={mealsQuery.data.entries}
                selectedDate={selectedDate}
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

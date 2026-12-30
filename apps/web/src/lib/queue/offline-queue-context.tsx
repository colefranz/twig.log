'use client';

import { pickNutrients } from '@branz/contracts';
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  OfflineQueueEngine,
  OFFLINE_QUEUE_SETTING_KEY,
  type OfflineQueueState,
  type QueuedMealInput,
} from '@/core/queue';
import { gemini } from '@/lib/ai/gemini';
import { useStorageAdapter } from '@/lib/storage/storage-context';
import { useLoggedItemToasts } from '@/lib/toast/use-logged-item-toasts';

export interface OfflineQueueApi extends OfflineQueueState {
  enqueue(input: QueuedMealInput): Promise<void>;
  retry(id: string): Promise<void>;
  remove(id: string): Promise<void>;
}

const OfflineQueueContext = createContext<OfflineQueueApi | null>(null);

export function OfflineQueueProvider({ children }: { children: ReactNode }) {
  const storage = useStorageAdapter();
  const queryClient = useQueryClient();
  const { notifyLoggedItems } = useLoggedItemToasts();
  const [engine] = useState(
    () =>
      new OfflineQueueEngine({
        store: {
          read: () => storage.readSetting(OFFLINE_QUEUE_SETTING_KEY),
          write: (value) =>
            storage.writeSetting(OFFLINE_QUEUE_SETTING_KEY, value),
        },
        process: async (item) => {
          const items = await gemini.parseMeals({
            rawText: item.rawText,
            images: item.images,
            isPlanned: item.isPlanned,
            attachedFoods: item.attachedFoods,
          });
          const entries = await storage.createLogEntries(
            item.personId,
            item.date,
            items.map((entry) => ({
              name: entry.name,
              ...pickNutrients(entry),
            })),
            item.isPlanned ? 'planned' : 'eaten',
          );
          notifyLoggedItems(
            entries.map((entry, index) => ({
              entry,
              rationale: items[index]?.rationale,
            })),
          );
          await queryClient.invalidateQueries();
        },
      }),
  );

  useEffect(() => {
    engine.start();
    return () => engine.stop();
  }, [engine]);

  const state = useSyncExternalStore(
    engine.subscribe,
    engine.getState,
    engine.getServerState,
  );

  const value: OfflineQueueApi = {
    ...state,
    enqueue: (input) => engine.enqueue(input).then(() => undefined),
    retry: (id) => engine.retry(id),
    remove: (id) => engine.remove(id),
  };

  return (
    <OfflineQueueContext.Provider value={value}>
      {children}
    </OfflineQueueContext.Provider>
  );
}

export function useOfflineQueue(): OfflineQueueApi {
  const value = useContext(OfflineQueueContext);
  if (!value) {
    throw new Error('useOfflineQueue must be used within OfflineQueueProvider');
  }
  return value;
}

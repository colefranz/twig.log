import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  OfflineQueueEngine,
  type OfflineQueueStore,
  type QueuedMeal,
  type QueuedMealInput,
} from './offline-queue';

class MemoryStore implements OfflineQueueStore {
  value: string | null = null;
  writes = 0;

  read(): Promise<string | null> {
    return Promise.resolve(this.value);
  }

  write(value: string): Promise<void> {
    this.writes += 1;
    this.value = value;
    return Promise.resolve();
  }
}

function mealInput(overrides: Partial<QueuedMealInput> = {}): QueuedMealInput {
  return {
    personId: '11111111-1111-4111-8111-111111111111',
    date: '2026-12-23',
    rawText: 'bowl of oats',
    images: [],
    attachedFoods: [],
    isPlanned: false,
    ...overrides,
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('OfflineQueueEngine', () => {
  it('persists queued meals across engine instances', async () => {
    const store = new MemoryStore();
    const first = new OfflineQueueEngine({
      store,
      process: () => Promise.resolve(),
      retryIntervalMs: 60_000,
    });
    first.start();
    try {
      const item = await first.enqueue(mealInput());
      expect(item.rawText).toBe('bowl of oats');
      expect(store.value).not.toBeNull();
    } finally {
      first.stop();
    }

    const second = new OfflineQueueEngine({
      store,
      process: () => Promise.resolve(),
    });
    second.start();
    try {
      await vi.waitFor(() => {
        expect(second.getState().items).toHaveLength(1);
      });
      expect(second.getState().items[0]).toMatchObject({
        rawText: 'bowl of oats',
        date: '2026-12-23',
      });
    } finally {
      second.stop();
    }
  });

  it('retries queued meals immediately on reconnect', async () => {
    const listeners = new Map<string, () => void>();
    vi.stubGlobal('window', {
      addEventListener: (type: string, listener: () => void) =>
        listeners.set(type, listener),
      removeEventListener: (type: string) => listeners.delete(type),
    });
    const processed: QueuedMeal[] = [];
    let online = false;
    const engine = new OfflineQueueEngine({
      store: new MemoryStore(),
      process: (item) => {
        processed.push(item);
        return Promise.resolve();
      },
      isOnline: () => online,
    });
    engine.start();
    try {
      await engine.enqueue(mealInput());
      expect(engine.getState()).toMatchObject({
        isOnline: false,
        nextRetryAt: null,
      });
      expect(processed).toHaveLength(0);

      online = true;
      listeners.get('online')?.();

      await vi.waitFor(() => {
        expect(engine.getState().items).toHaveLength(0);
      });
      expect(processed).toHaveLength(1);
      expect(engine.getState().nextRetryAt).toBeNull();
    } finally {
      engine.stop();
    }
  });

  it('keeps failed meals and retries on the interval while online', async () => {
    vi.useFakeTimers();
    let now = Date.parse('2026-12-23T12:00:00.000Z');
    let shouldFail = true;
    let attempts = 0;
    const engine = new OfflineQueueEngine({
      store: new MemoryStore(),
      process: () => {
        attempts += 1;
        return shouldFail
          ? Promise.reject(new Error('Gemini failed'))
          : Promise.resolve();
      },
      now: () => now,
      isOnline: () => true,
      retryIntervalMs: 60_000,
    });
    engine.start();
    try {
      await engine.enqueue(mealInput());
      expect(engine.getState().nextRetryAt).toBe(now + 60_000);

      await vi.advanceTimersByTimeAsync(60_000);
      expect(attempts).toBe(1);
      expect(engine.getState().items).toHaveLength(1);
      expect(engine.getState().nextRetryAt).toBe(now + 60_000);

      shouldFail = false;
      now += 60_000;
      await vi.advanceTimersByTimeAsync(60_000);
      expect(attempts).toBe(2);
      expect(engine.getState().items).toHaveLength(0);
      expect(engine.getState().nextRetryAt).toBeNull();
    } finally {
      engine.stop();
    }
  });

  it('removes items without retrying them', async () => {
    const process = vi.fn(() => Promise.resolve());
    const store = new MemoryStore();
    const engine = new OfflineQueueEngine({ store, process });
    engine.start();
    try {
      const item = await engine.enqueue(mealInput());
      await engine.remove(item.id);
      expect(engine.getState().items).toEqual([]);
      expect(process).not.toHaveBeenCalled();
    } finally {
      engine.stop();
    }
  });
});

import {
  dateParamSchema,
  imageAttachmentSchema,
  nutrientEntrySchema,
  type ImageAttachment,
  type NutrientEntryInput,
} from '@branz/contracts';
import { z } from 'zod';

export const DEFAULT_RETRY_INTERVAL_MS = 60_000;
export const OFFLINE_QUEUE_SETTING_KEY = 'offlineQueue';

export const queuedMealSchema = z.object({
  id: z.string().min(1),
  personId: z.uuid(),
  date: dateParamSchema,
  rawText: z.string().default(''),
  images: z.array(imageAttachmentSchema).default([]),
  attachedFoods: z.array(nutrientEntrySchema).default([]),
  isPlanned: z.boolean().default(false),
  createdAt: z.iso.datetime(),
});

export type QueuedMeal = z.infer<typeof queuedMealSchema>;

export interface QueuedMealInput {
  readonly personId: string;
  readonly date: string;
  readonly rawText: string;
  readonly images: readonly ImageAttachment[];
  readonly attachedFoods: readonly NutrientEntryInput[];
  readonly isPlanned: boolean;
}

export interface OfflineQueueStore {
  read(): Promise<string | null>;
  write(value: string): Promise<void>;
}

export interface OfflineQueueState {
  readonly items: readonly QueuedMeal[];
  readonly retryingIds: readonly string[];
  readonly isOnline: boolean;
  readonly nextRetryAt: number | null;
}

export interface OfflineQueueEngineOptions {
  readonly store: OfflineQueueStore;
  readonly process: (item: QueuedMeal) => Promise<void>;
  readonly createId?: () => string;
  readonly now?: () => number;
  readonly isOnline?: () => boolean;
  readonly retryIntervalMs?: number;
}

const storedQueueSchema = z.array(queuedMealSchema);

const INITIAL_STATE: OfflineQueueState = Object.freeze({
  items: [],
  retryingIds: [],
  isOnline: true,
  nextRetryAt: null,
});

function parseStoredItems(raw: string | null): QueuedMeal[] {
  if (!raw) {
    return [];
  }

  try {
    const parsed = storedQueueSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

function createDefaultId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function defaultIsOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine;
}

export class OfflineQueueEngine {
  private readonly store: OfflineQueueStore;
  private readonly process: (item: QueuedMeal) => Promise<void>;
  private readonly createId: () => string;
  private readonly now: () => number;
  private readonly isOnlineNow: () => boolean;
  private readonly retryIntervalMs: number;
  private readonly listeners = new Set<() => void>();

  private state: OfflineQueueState;
  private started = false;
  private running = false;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private loading: Promise<void> | null = null;
  private writeChain: Promise<void> = Promise.resolve();

  constructor(options: OfflineQueueEngineOptions) {
    this.store = options.store;
    this.process = options.process;
    this.createId = options.createId ?? createDefaultId;
    this.now = options.now ?? (() => Date.now());
    this.isOnlineNow = options.isOnline ?? defaultIsOnline;
    this.retryIntervalMs = options.retryIntervalMs ?? DEFAULT_RETRY_INTERVAL_MS;
    this.state = {
      ...INITIAL_STATE,
      isOnline: this.isOnlineNow(),
    };
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getState = (): OfflineQueueState => this.state;

  getServerState = (): OfflineQueueState => INITIAL_STATE;

  start(): void {
    if (this.started) {
      return;
    }

    this.started = true;
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.handleOnline);
      window.addEventListener('offline', this.handleOffline);
    }

    this.setState({ isOnline: this.isOnlineNow() });
    void this.ensureLoaded().then(() => {
      if (!this.started) {
        return;
      }

      const isOnline = this.isOnlineNow();
      this.setState({ isOnline });
      if (isOnline && this.state.items.length > 0) {
        this.scheduleRetry();
      } else {
        this.setState({ nextRetryAt: null });
      }
    });
  }

  stop(): void {
    this.started = false;
    this.clearRetryTimer();
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.handleOnline);
      window.removeEventListener('offline', this.handleOffline);
    }
    this.setState({ nextRetryAt: null, retryingIds: [] });
  }

  async enqueue(input: QueuedMealInput): Promise<QueuedMeal> {
    await this.ensureLoaded();
    const item: QueuedMeal = {
      id: this.createId(),
      personId: input.personId,
      date: input.date,
      rawText: input.rawText,
      images: [...input.images],
      attachedFoods: [...input.attachedFoods],
      isPlanned: input.isPlanned,
      createdAt: new Date(this.now()).toISOString(),
    };

    await this.setItems([...this.state.items, item]);

    const isOnline = this.isOnlineNow();
    this.setState({ isOnline });
    if (!isOnline) {
      this.clearRetryTimer();
      this.setState({ nextRetryAt: null });
    } else if (
      this.started &&
      !this.running &&
      this.state.nextRetryAt === null
    ) {
      this.scheduleRetry();
    }

    return item;
  }

  async remove(id: string): Promise<void> {
    await this.ensureLoaded();
    if (!this.state.items.some((item) => item.id === id)) {
      return;
    }

    const next = this.state.items.filter((item) => item.id !== id);
    await this.setItems(next);

    if (next.length === 0) {
      this.clearRetryTimer();
      this.setState({ nextRetryAt: null });
      return;
    }

    if (
      this.started &&
      !this.running &&
      this.isOnlineNow() &&
      this.state.nextRetryAt === null
    ) {
      this.scheduleRetry();
    }
  }

  async retry(id: string): Promise<void> {
    await this.runRetry(id);
  }

  private readonly handleOnline = (): void => {
    if (!this.started) {
      return;
    }

    this.setState({ isOnline: true });
    if (this.state.items.length > 0) {
      void this.runRetry();
    } else {
      this.setState({ nextRetryAt: null });
    }
  };

  private readonly handleOffline = (): void => {
    if (!this.started) {
      return;
    }

    this.clearRetryTimer();
    this.setState({ isOnline: false, nextRetryAt: null });
  };

  private ensureLoaded(): Promise<void> {
    this.loading ??= this.loadItems();
    return this.loading;
  }

  private async loadItems(): Promise<void> {
    try {
      const raw = await this.store.read();
      this.setState({ items: parseStoredItems(raw) });
    } catch {
      this.setState({ items: [] });
    }
  }

  private async runRetry(onlyId?: string): Promise<void> {
    await this.ensureLoaded();
    if (this.running || !this.started) {
      return;
    }

    const candidates = onlyId
      ? this.state.items.filter((item) => item.id === onlyId)
      : this.state.items;
    if (candidates.length === 0) {
      if (this.state.nextRetryAt !== null) {
        this.setState({ nextRetryAt: null });
      }
      return;
    }

    if (!this.isOnlineNow()) {
      this.clearRetryTimer();
      this.setState({ isOnline: false, nextRetryAt: null });
      return;
    }

    this.running = true;
    this.clearRetryTimer();
    this.setState({
      isOnline: true,
      nextRetryAt: null,
      retryingIds: candidates.map((item) => item.id),
    });

    try {
      for (const candidate of candidates) {
        if (!this.started) {
          break;
        }

        const item = this.state.items.find(
          (entry) => entry.id === candidate.id,
        );
        if (!item) {
          this.clearRetrying(candidate.id);
          continue;
        }

        try {
          await this.process(item);
        } catch {
          this.clearRetrying(candidate.id);
          continue;
        }

        try {
          await this.setItems(
            this.state.items.filter((entry) => entry.id !== candidate.id),
          );
        } catch {
          this.clearRetrying(candidate.id);
          continue;
        }
        this.clearRetrying(candidate.id);
      }
    } finally {
      this.running = false;
      this.setState({ retryingIds: [] });
      const isOnline = this.isOnlineNow();
      this.setState({ isOnline });
      if (this.started && isOnline && this.state.items.length > 0) {
        this.scheduleRetry();
      } else {
        this.setState({ nextRetryAt: null });
      }
    }
  }

  private clearRetrying(id: string): void {
    this.setState({
      retryingIds: this.state.retryingIds.filter((entry) => entry !== id),
    });
  }

  private scheduleRetry(): void {
    this.clearRetryTimer();
    const isOnline = this.isOnlineNow();
    if (
      !this.started ||
      !isOnline ||
      this.running ||
      this.state.items.length === 0
    ) {
      this.setState({ isOnline, nextRetryAt: null });
      return;
    }

    const nextRetryAt = this.now() + this.retryIntervalMs;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      void this.runRetry();
    }, this.retryIntervalMs);
    this.setState({ isOnline: true, nextRetryAt });
  }

  private clearRetryTimer(): void {
    if (this.retryTimer === null) {
      return;
    }
    clearTimeout(this.retryTimer);
    this.retryTimer = null;
  }

  private async setItems(items: QueuedMeal[]): Promise<void> {
    const previous = this.state.items;
    this.setState({ items });
    try {
      await this.persist(items);
    } catch (error) {
      this.setState({ items: previous });
      throw error;
    }
  }

  private persist(items: readonly QueuedMeal[]): Promise<void> {
    const payload = JSON.stringify(items);
    const write = this.writeChain.then(() => this.store.write(payload));
    this.writeChain = write.catch(() => undefined);
    return write;
  }

  private setState(patch: Partial<OfflineQueueState>): void {
    const next: OfflineQueueState = { ...this.state, ...patch };
    if (
      next.items === this.state.items &&
      next.retryingIds === this.state.retryingIds &&
      next.isOnline === this.state.isOnline &&
      next.nextRetryAt === this.state.nextRetryAt
    ) {
      return;
    }

    this.state = next;
    this.listeners.forEach((listener) => listener());
  }
}

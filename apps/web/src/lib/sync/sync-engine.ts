import type { StorageSnapshot } from '@branz/contracts';
import type { StorageAdapter } from '../storage/storage-adapter';
import {
  DISABLED_CLOUD_BACKUP,
  type CloudBackupSettings,
  type CloudBackupSettingsStore,
} from './cloud-backup-settings';
import {
  CloudAuthError,
  type CloudTokenSource,
  type RemoteSnapshotFile,
  type RemoteSnapshotStore,
} from './remote-snapshot-store';
import { mergeSnapshots, snapshotsEqual } from './snapshot-merge';

export type SyncStatus =
  'disconnected' | 'idle' | 'syncing' | 'offline' | 'error';

export interface SyncState {
  status: SyncStatus;
  hasLocalChanges: boolean;
  lastSyncedAt: string | null;
}

export interface SyncEngineOptions {
  storage: StorageAdapter;
  remote: RemoteSnapshotStore;
  auth: CloudTokenSource;
  settings: CloudBackupSettingsStore;
  onRemoteApplied?: () => void;
  isOnline?: () => boolean;
  autoSyncDelayMs?: number;
}

const DEFAULT_AUTO_SYNC_DELAY_MS = 2_000;

const DISCONNECTED_STATE: SyncState = Object.freeze({
  status: 'disconnected',
  hasLocalChanges: false,
  lastSyncedAt: null,
});

export class SyncEngine {
  private readonly storage: StorageAdapter;
  private readonly remote: RemoteSnapshotStore;
  private readonly auth: CloudTokenSource;
  private readonly settingsStore: CloudBackupSettingsStore;
  private readonly isOnline: () => boolean;
  private readonly onRemoteApplied?: () => void;
  private readonly autoSyncDelayMs: number;
  private readonly listeners = new Set<() => void>();

  private settings: CloudBackupSettings;
  private state: SyncState;
  private syncing = false;
  private applyingRemote = false;
  private dirtyGeneration = 0;
  private autoSyncStarted = false;
  private autoSyncTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(options: SyncEngineOptions) {
    this.storage = options.storage;
    this.remote = options.remote;
    this.auth = options.auth;
    this.onRemoteApplied = options.onRemoteApplied;
    this.autoSyncDelayMs =
      options.autoSyncDelayMs ?? DEFAULT_AUTO_SYNC_DELAY_MS;
    this.settingsStore = options.settings;
    this.isOnline =
      options.isOnline ??
      (() => (typeof navigator === 'undefined' ? true : navigator.onLine));

    this.settings = this.settingsStore.read();
    this.state = this.settings.enabled
      ? {
          status: this.isOnline() ? 'idle' : 'offline',
          hasLocalChanges: this.settings.pendingChanges,
          lastSyncedAt: this.settings.lastSyncedAt,
        }
      : DISCONNECTED_STATE;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getState = (): SyncState => this.state;

  getServerState = (): SyncState => DISCONNECTED_STATE;

  markDirty(): void {
    if (this.applyingRemote || !this.settings.enabled) {
      return;
    }

    this.dirtyGeneration += 1;
    this.persist({ pendingChanges: true });
    this.setState({
      hasLocalChanges: true,
      status: this.isOnline() ? this.state.status : 'offline',
    });
    this.scheduleAutoSync();
  }

  async connect(secret?: string): Promise<void> {
    const generation = this.dirtyGeneration;
    this.clearAutoSyncTimer();
    this.syncing = true;
    try {
      await this.auth.ensureToken({ interactive: true, secret });
      const file = await this.remote.findFile(this.settings.fileId);

      this.persist({
        enabled: true,
        fileId: file?.id ?? null,
        lastSyncedAt: null,
        pendingChanges: false,
      });
      this.setState({ status: 'syncing' });

      if (!file) {
        this.dirtyGeneration += 1;
        this.persist({ pendingChanges: true });
        this.setState({ hasLocalChanges: true });
        await this.push();
        return;
      }

      await this.mergeWithRemote(file);
    } catch (error) {
      if (this.settings.enabled) {
        this.handleSyncError(error);
      } else {
        this.settingsStore.clear();
        this.settings = DISABLED_CLOUD_BACKUP;
        this.setState(DISCONNECTED_STATE);
      }
      throw error;
    } finally {
      this.syncing = false;
      if (generation !== this.dirtyGeneration) {
        this.scheduleAutoSync();
      }
    }
  }

  async disconnect(): Promise<void> {
    this.clearAutoSyncTimer();
    await this.auth.signOut();
    this.settingsStore.clear();
    this.settings = DISABLED_CLOUD_BACKUP;
    this.setState(DISCONNECTED_STATE);
  }

  async syncNow(): Promise<void> {
    if (!this.settings.enabled || this.syncing) {
      return;
    }

    if (!this.isOnline()) {
      this.setState({ status: 'offline' });
      return;
    }

    await this.runSync(true);
  }

  startAutoSync(): void {
    if (this.autoSyncStarted) {
      return;
    }

    this.autoSyncStarted = true;
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.handleOnline);
    }
    void this.autoSync();
  }

  stopAutoSync(): void {
    this.autoSyncStarted = false;
    this.clearAutoSyncTimer();
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.handleOnline);
    }
  }

  private readonly handleOnline = (): void => {
    void this.autoSync();
  };

  private async autoSync(): Promise<void> {
    if (
      !this.autoSyncStarted ||
      !this.settings.enabled ||
      !this.auth.hasToken()
    ) {
      return;
    }

    if (!this.isOnline()) {
      this.setState({ status: 'offline' });
      return;
    }

    await this.runSync(false).catch(() => undefined);
  }

  private scheduleAutoSync(): void {
    if (!this.autoSyncStarted || this.autoSyncTimer !== null) {
      return;
    }

    this.autoSyncTimer = setTimeout(() => {
      this.autoSyncTimer = null;
      void this.autoSync();
    }, this.autoSyncDelayMs);
  }

  private clearAutoSyncTimer(): void {
    if (this.autoSyncTimer === null) {
      return;
    }

    clearTimeout(this.autoSyncTimer);
    this.autoSyncTimer = null;
  }

  private async runSync(interactive: boolean): Promise<void> {
    if (this.syncing) {
      return;
    }

    const generation = this.dirtyGeneration;
    this.clearAutoSyncTimer();
    this.syncing = true;
    this.setState({ status: 'syncing' });
    try {
      await this.auth.ensureToken({ interactive });
      try {
        await this.reconcile();
      } catch (error) {
        if (!(error instanceof CloudAuthError)) {
          throw error;
        }
        this.auth.invalidateToken();
        await this.auth.ensureToken({ interactive });
        await this.reconcile();
      }
    } catch (error) {
      this.handleSyncError(error);
      throw error;
    } finally {
      this.syncing = false;
      if (generation !== this.dirtyGeneration) {
        this.scheduleAutoSync();
      }
    }
  }

  private async reconcile(): Promise<void> {
    const file = await this.remote.findFile(this.settings.fileId);

    if (file && this.isRemoteNewerThanLastSync(file)) {
      await this.mergeWithRemote(file);
      return;
    }

    if (this.state.hasLocalChanges) {
      await this.push();
      return;
    }

    this.setState({ status: 'idle' });
  }

  private async push(): Promise<void> {
    const generation = this.dirtyGeneration;
    const snapshot = await this.storage.exportSnapshot();
    const file = await this.remote.upload(snapshot, this.settings.fileId);
    const hasLocalChanges = generation !== this.dirtyGeneration;

    this.persist({
      fileId: file.id,
      lastSyncedAt: file.modifiedTime,
      pendingChanges: hasLocalChanges,
    });
    this.setState({
      status: 'idle',
      hasLocalChanges,
      lastSyncedAt: file.modifiedTime,
    });
  }

  private async mergeWithRemote(file: RemoteSnapshotFile): Promise<void> {
    const generation = this.dirtyGeneration;
    const local = await this.storage.exportSnapshot();
    const remote = await this.remote.download(file.id);
    const merged = mergeSnapshots(local, remote);

    const uploaded = snapshotsEqual(merged, remote)
      ? null
      : await this.remote.upload(merged, this.settings.fileId);

    const current = await this.storage.exportSnapshot();
    await this.importRemote(
      generation === this.dirtyGeneration
        ? merged
        : mergeSnapshots(current, merged),
    );

    const hasLocalChanges = generation !== this.dirtyGeneration;
    const fileId = uploaded?.id ?? file.id;
    const modifiedTime = uploaded?.modifiedTime ?? file.modifiedTime;

    this.persist({
      fileId,
      lastSyncedAt: modifiedTime,
      pendingChanges: hasLocalChanges,
    });
    this.setState({
      status: 'idle',
      hasLocalChanges,
      lastSyncedAt: modifiedTime,
    });
    this.onRemoteApplied?.();
  }

  private async importRemote(snapshot: StorageSnapshot): Promise<void> {
    this.applyingRemote = true;
    try {
      await this.storage.importSnapshot(snapshot);
    } finally {
      this.applyingRemote = false;
    }
  }

  private isRemoteNewerThanLastSync(file: RemoteSnapshotFile): boolean {
    if (!this.settings.lastSyncedAt) {
      return true;
    }
    return (
      Date.parse(file.modifiedTime) > Date.parse(this.settings.lastSyncedAt)
    );
  }

  private handleSyncError(error: unknown): void {
    if (!this.isOnline() || error instanceof TypeError) {
      this.setState({ status: 'offline' });
      return;
    }
    this.setState({ status: 'error' });
  }

  private persist(patch: Partial<CloudBackupSettings>): void {
    this.settings = { ...this.settings, ...patch };
    this.settingsStore.write(this.settings);
  }

  private setState(patch: Partial<SyncState>): void {
    const next: SyncState = { ...this.state, ...patch };
    if (
      next.status === this.state.status &&
      next.hasLocalChanges === this.state.hasLocalChanges &&
      next.lastSyncedAt === this.state.lastSyncedAt
    ) {
      return;
    }

    this.state = next;
    this.listeners.forEach((listener) => listener());
  }
}

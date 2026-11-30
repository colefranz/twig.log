import type { StorageSnapshot } from '@branz/contracts';
import type { StorageAdapter } from '../storage/storage-adapter';
import { DriveAuthError, type DriveTokenSource } from './drive-auth';
import {
  DISABLED_DRIVE_SYNC,
  localDriveSyncSettings,
  type DriveSyncSettings,
  type DriveSyncSettingsStore,
} from './drive-settings';
import type {
  RemoteSnapshotFile,
  RemoteSnapshotStore,
} from './google-drive-sync-provider';

export type SyncStatus =
  | 'disconnected'
  | 'idle'
  | 'syncing'
  | 'offline'
  | 'conflict'
  | 'reconnect'
  | 'error';

export type ConflictResolution = 'local' | 'remote';

export interface SyncState {
  status: SyncStatus;
  hasLocalChanges: boolean;
  lastSyncedAt: string | null;
}

export interface SyncEngineOptions {
  storage: StorageAdapter;
  remote: RemoteSnapshotStore;
  auth: DriveTokenSource;
  onRemoteApplied?: () => void;
  settings?: DriveSyncSettingsStore;
  debounceMs?: number;
  isOnline?: () => boolean;
}

const DEFAULT_DEBOUNCE_MS = 8000;

const DISCONNECTED_STATE: SyncState = Object.freeze({
  status: 'disconnected',
  hasLocalChanges: false,
  lastSyncedAt: null,
});

function isEmptySnapshot(snapshot: StorageSnapshot): boolean {
  return (
    snapshot.people.length === 0 &&
    snapshot.logEntries.length === 0 &&
    snapshot.catalogItems.length === 0
  );
}

export class SyncEngine {
  private readonly storage: StorageAdapter;
  private readonly remote: RemoteSnapshotStore;
  private readonly auth: DriveTokenSource;
  private readonly settingsStore: DriveSyncSettingsStore;
  private readonly debounceMs: number;
  private readonly isOnline: () => boolean;
  private readonly onRemoteApplied?: () => void;
  private readonly listeners = new Set<() => void>();

  private settings: DriveSyncSettings;
  private state: SyncState;
  private syncing = false;
  private dirtyGeneration = 0;
  private pushTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(options: SyncEngineOptions) {
    this.storage = options.storage;
    this.remote = options.remote;
    this.auth = options.auth;
    this.onRemoteApplied = options.onRemoteApplied;
    this.settingsStore = options.settings ?? localDriveSyncSettings;
    this.debounceMs = options.debounceMs ?? DEFAULT_DEBOUNCE_MS;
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

  start(): () => void {
    if (typeof window === 'undefined') {
      return () => undefined;
    }

    if (this.settings.enabled) {
      void this.syncNow();
    }

    const wake = () => {
      void this.syncNow();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        wake();
      }
    };

    window.addEventListener('online', wake);
    window.addEventListener('focus', wake);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('online', wake);
      window.removeEventListener('focus', wake);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      this.cancelScheduledPush();
    };
  }

  markDirty(): void {
    if (!this.settings.enabled) {
      return;
    }

    this.dirtyGeneration += 1;
    this.persist({ pendingChanges: true });
    this.setState({ hasLocalChanges: true });

    if (this.state.status === 'conflict') {
      return;
    }

    if (!this.isOnline()) {
      this.setState({ status: 'offline' });
      return;
    }

    this.schedulePush();
  }

  async connect(): Promise<void> {
    this.setState({ status: 'syncing' });
    try {
      await this.auth.ensureToken({ interactive: true });
      const file = await this.remote.findFile();

      this.persist({
        enabled: true,
        fileId: file?.id ?? null,
        lastSyncedAt: null,
        pendingChanges: false,
      });

      if (!file) {
        this.dirtyGeneration += 1;
        this.persist({ pendingChanges: true });
        this.setState({ hasLocalChanges: true });
        await this.runSync();
        return;
      }

      const local = await this.storage.exportSnapshot();
      if (isEmptySnapshot(local)) {
        await this.runSync();
        return;
      }

      this.persist({ pendingChanges: true });
      this.setState({ status: 'conflict', hasLocalChanges: true });
    } catch (error) {
      this.settingsStore.clear();
      this.settings = DISABLED_DRIVE_SYNC;
      this.setState({
        status: 'disconnected',
        hasLocalChanges: false,
        lastSyncedAt: null,
      });
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    this.cancelScheduledPush();
    await this.auth.signOut();
    this.settingsStore.clear();
    this.settings = DISABLED_DRIVE_SYNC;
    this.setState({
      status: 'disconnected',
      hasLocalChanges: false,
      lastSyncedAt: null,
    });
  }

  async syncNow(): Promise<void> {
    if (!this.settings.enabled) {
      return;
    }

    if (this.state.status === 'conflict' || this.syncing) {
      return;
    }

    if (!this.isOnline()) {
      this.setState({ status: 'offline' });
      return;
    }

    await this.runSync();
  }

  async resolveConflict(choice: ConflictResolution): Promise<void> {
    if (!this.settings.enabled || this.state.status !== 'conflict') {
      return;
    }

    this.setState({ status: 'syncing' });
    try {
      if (choice === 'local') {
        await this.push();
        return;
      }

      const file = await this.remote.findFile();
      if (!file) {
        this.setState({ status: 'idle', hasLocalChanges: false });
        return;
      }
      await this.restoreFromRemote(file, true);
    } catch (error) {
      this.handleSyncError(error);
    }
  }

  private async runSync(): Promise<void> {
    if (this.syncing) {
      return;
    }

    this.syncing = true;
    this.setState({ status: 'syncing' });
    try {
      const file = await this.remote.findFile();
      const remoteChanged =
        file !== null && this.isRemoteNewerThanLastSync(file);

      if (remoteChanged && this.state.hasLocalChanges) {
        this.setState({ status: 'conflict' });
        return;
      }

      if (remoteChanged && file) {
        await this.restoreFromRemote(file, false);
        return;
      }

      if (this.state.hasLocalChanges) {
        await this.push();
        return;
      }

      this.setState({ status: 'idle' });
    } catch (error) {
      this.handleSyncError(error);
    } finally {
      this.syncing = false;
      if (this.state.status === 'syncing' && this.state.hasLocalChanges) {
        this.schedulePush();
      }
    }
  }

  private async push(): Promise<void> {
    const generation = this.dirtyGeneration;
    const snapshot = await this.storage.exportSnapshot();
    const file = await this.remote.upload(snapshot, this.settings.fileId);

    if (generation === this.dirtyGeneration) {
      this.persist({
        fileId: file.id,
        lastSyncedAt: file.modifiedTime,
        pendingChanges: false,
      });
      this.setState({
        status: 'idle',
        hasLocalChanges: false,
        lastSyncedAt: file.modifiedTime,
      });
      return;
    }

    this.persist({ fileId: file.id, lastSyncedAt: file.modifiedTime });
    this.setState({ lastSyncedAt: file.modifiedTime });
    this.schedulePush();
  }

  private async restoreFromRemote(
    file: RemoteSnapshotFile,
    force: boolean,
  ): Promise<void> {
    const snapshot = await this.remote.download(file.id);

    if (!force && this.state.hasLocalChanges) {
      this.setState({ status: 'conflict' });
      return;
    }

    await this.storage.importSnapshot(snapshot);
    this.persist({
      fileId: file.id,
      lastSyncedAt: file.modifiedTime,
      pendingChanges: false,
    });
    this.setState({
      status: 'idle',
      hasLocalChanges: false,
      lastSyncedAt: file.modifiedTime,
    });
    this.onRemoteApplied?.();
  }

  private isRemoteNewerThanLastSync(file: RemoteSnapshotFile): boolean {
    if (!this.settings.lastSyncedAt) {
      return true;
    }
    return (
      Date.parse(file.modifiedTime) > Date.parse(this.settings.lastSyncedAt)
    );
  }

  private schedulePush(): void {
    if (this.syncing) {
      return;
    }

    this.cancelScheduledPush();
    this.pushTimer = setTimeout(() => {
      this.pushTimer = null;
      void this.syncNow();
    }, this.debounceMs);
  }

  private cancelScheduledPush(): void {
    if (this.pushTimer !== null) {
      clearTimeout(this.pushTimer);
      this.pushTimer = null;
    }
  }

  private handleSyncError(error: unknown): void {
    if (error instanceof DriveAuthError && error.interactionRequired) {
      this.setState({ status: 'reconnect' });
      return;
    }

    if (!this.isOnline() || error instanceof TypeError) {
      this.setState({ status: 'offline' });
      return;
    }

    this.setState({ status: 'error' });
  }

  private persist(patch: Partial<DriveSyncSettings>): void {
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

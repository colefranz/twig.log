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
import { mergeSnapshots } from './snapshot-merge';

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
  auth: DriveTokenSource;
  onRemoteApplied?: () => void;
  settings?: DriveSyncSettingsStore;
  isOnline?: () => boolean;
}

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
  private readonly isOnline: () => boolean;
  private readonly onRemoteApplied?: () => void;
  private readonly listeners = new Set<() => void>();

  private settings: DriveSyncSettings;
  private state: SyncState;
  private syncing = false;
  private dirtyGeneration = 0;

  constructor(options: SyncEngineOptions) {
    this.storage = options.storage;
    this.remote = options.remote;
    this.auth = options.auth;
    this.onRemoteApplied = options.onRemoteApplied;
    this.settingsStore = options.settings ?? localDriveSyncSettings;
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
    if (!this.settings.enabled) {
      return;
    }

    this.dirtyGeneration += 1;
    this.persist({ pendingChanges: true });
    this.setState({
      hasLocalChanges: true,
      status: this.isOnline() ? this.state.status : 'offline',
    });
  }

  async connect(): Promise<void> {
    try {
      await this.auth.ensureToken({ interactive: true });
      const file = await this.remote.findFile();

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

      const local = await this.storage.exportSnapshot();
      if (isEmptySnapshot(local)) {
        await this.restoreFromRemote(file);
        return;
      }

      await this.mergeWithRemote(file);
    } catch (error) {
      if (this.settings.enabled) {
        this.handleSyncError(error);
      } else {
        this.settingsStore.clear();
        this.settings = DISABLED_DRIVE_SYNC;
        this.setState(DISCONNECTED_STATE);
      }
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    await this.auth.signOut();
    this.settingsStore.clear();
    this.settings = DISABLED_DRIVE_SYNC;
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

  private async runSync(interactive: boolean): Promise<void> {
    this.syncing = true;
    this.setState({ status: 'syncing' });
    try {
      await this.auth.ensureToken({ interactive });
      try {
        await this.reconcile();
      } catch (error) {
        if (!(error instanceof DriveAuthError)) {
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
    }
  }

  private async reconcile(): Promise<void> {
    const file = await this.remote.findFile();

    if (file && this.isRemoteNewerThanLastSync(file)) {
      if (this.state.hasLocalChanges) {
        await this.mergeWithRemote(file);
        return;
      }
      await this.restoreFromRemote(file);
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
    const uploaded = await this.remote.upload(merged, this.settings.fileId);

    const current = await this.storage.exportSnapshot();
    await this.storage.importSnapshot(mergeSnapshots(current, merged));

    const hasLocalChanges = generation !== this.dirtyGeneration;
    this.persist({
      fileId: uploaded.id,
      lastSyncedAt: uploaded.modifiedTime,
      pendingChanges: hasLocalChanges,
    });
    this.setState({
      status: 'idle',
      hasLocalChanges,
      lastSyncedAt: uploaded.modifiedTime,
    });
    this.onRemoteApplied?.();
  }

  private async restoreFromRemote(file: RemoteSnapshotFile): Promise<void> {
    const snapshot = await this.remote.download(file.id);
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

  private handleSyncError(error: unknown): void {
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

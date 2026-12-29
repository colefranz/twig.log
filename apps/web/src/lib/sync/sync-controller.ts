import {
  createGistRemote,
  isGistError,
  verifyGistToken,
} from '@branz/local-first/gist';
import { isSettingsError } from '@branz/local-first/settings';
import {
  createSnapshotSyncSession,
  type SnapshotSyncSession,
  type SnapshotSyncState,
} from '@branz/local-first/sync';
import { createSnapshotSyncPort, type Snapshot } from '../../core/snapshot';
import type { Storage } from '../../core/storage';
import {
  createGistConnectionStore,
  type GistConnection,
  type GistConnectionStore,
} from './gist-connection';
import {
  SYNC_AUTH_ERROR,
  SYNC_EMPTY_TOKEN_ERROR,
  SYNC_OFFLINE_ERROR,
  SYNC_SETTINGS_ERROR,
  SYNC_UNAVAILABLE_ERROR,
  gistSyncErrorMessage,
} from './messages';

export const GIST_SNAPSHOT_FILENAME = 'twig-log-snapshot.json';
export const GIST_DESCRIPTION = 'twig.log cloud backup';

export type GistSyncStatus =
  | 'disconnected'
  | 'connecting'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'needs-auth'
  | 'error';

export interface GistSyncState {
  readonly status: GistSyncStatus;
  readonly hasPendingChanges: boolean;
  readonly error: string | null;
}

export interface GistSyncController {
  start(): void;
  connect(token: string): Promise<void>;
  disconnect(): void;
  retry(): void;
  dispose(): void;
  getState(): GistSyncState;
  subscribe(listener: () => void): () => void;
}

export interface BrowserSyncControllerOptions {
  readonly storage: Storage;
  readonly snapshot: Snapshot;
  readonly connectionStore?: GistConnectionStore;
  readonly fetch?: typeof fetch;
  readonly verifyToken?: typeof verifyGistToken;
  readonly createRemote?: typeof createGistRemote;
  readonly debounceMs?: number;
  readonly onlineTarget?: Pick<
    Window,
    'addEventListener' | 'removeEventListener'
  > | null;
}

type OnlineTarget = Pick<Window, 'addEventListener' | 'removeEventListener'>;

const INITIAL_STATE: GistSyncState = Object.freeze({
  status: 'disconnected',
  hasPendingChanges: false,
  error: null,
});

function defaultOnlineTarget(): OnlineTarget | null {
  return typeof window === 'undefined' ? null : window;
}

export function createBrowserSyncController(
  options: BrowserSyncControllerOptions,
): GistSyncController {
  const {
    storage,
    snapshot,
    connectionStore = createGistConnectionStore(),
    verifyToken = verifyGistToken,
    createRemote = createGistRemote,
    onlineTarget = defaultOnlineTarget(),
  } = options;
  const listeners = new Set<() => void>();

  let state: GistSyncState = INITIAL_STATE;
  let started = false;
  let disposed = false;
  let generation = 0;
  let session: SnapshotSyncSession | null = null;
  let unsubscribeSession: (() => void) | null = null;
  let unsubscribeStorage: (() => void) | null = null;

  function publish(next: GistSyncState): void {
    if (
      next.status === state.status &&
      next.hasPendingChanges === state.hasPendingChanges &&
      next.error === state.error
    ) {
      return;
    }
    state = next;
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch {
        continue;
      }
    }
  }

  function disposeSession(): void {
    unsubscribeSession?.();
    unsubscribeSession = null;
    session?.dispose();
    session = null;
  }

  function handleOnline(): void {
    if (disposed) {
      return;
    }
    session?.retry();
  }

  function handleSessionState(next: SnapshotSyncState): void {
    if (disposed) {
      return;
    }
    if (isGistError(next.error) && next.error.reason === 'auth') {
      generation += 1;
      disposeSession();
      try {
        connectionStore.clear();
      } catch {
        // The token is unusable; reconnect will replace it.
      }
      publish({
        status: 'needs-auth',
        hasPendingChanges: next.hasPendingChanges,
        error: SYNC_AUTH_ERROR,
      });
      return;
    }
    if (
      next.status === 'idle' ||
      next.status === 'catching-up' ||
      next.status === 'syncing'
    ) {
      publish({
        status: 'syncing',
        hasPendingChanges: next.hasPendingChanges,
        error: null,
      });
      return;
    }
    if (next.status === 'synced') {
      publish({
        status: 'synced',
        hasPendingChanges: next.hasPendingChanges,
        error: null,
      });
      return;
    }
    if (isGistError(next.error) && next.error.reason === 'network') {
      publish({
        status: 'offline',
        hasPendingChanges: next.hasPendingChanges,
        error: SYNC_OFFLINE_ERROR,
      });
      return;
    }
    publish({
      status: 'error',
      hasPendingChanges: next.hasPendingChanges,
      error: gistSyncErrorMessage(next.error),
    });
  }

  function startSession(connection: GistConnection): void {
    const sessionGeneration = generation;
    const remote = createRemote({
      token: connection.token,
      fileName: GIST_SNAPSHOT_FILENAME,
      description: GIST_DESCRIPTION,
      gistId: connection.gistId,
      fetch: options.fetch,
      onGistId: async (gistId) => {
        if (disposed || generation !== sessionGeneration) {
          return;
        }
        connectionStore.write({ token: connection.token, gistId });
      },
    });
    const nextSession = createSnapshotSyncSession({
      snapshot: createSnapshotSyncPort(snapshot),
      remote,
      debounceMs: options.debounceMs,
    });
    session = nextSession;
    unsubscribeSession = nextSession.subscribe(() => {
      if (disposed || generation !== sessionGeneration) {
        return;
      }
      handleSessionState(nextSession.getState());
    });
    nextSession.start();
  }

  function start(): void {
    if (disposed) {
      disposed = false;
      started = false;
      generation = 0;
    }
    if (started) {
      return;
    }
    started = true;
    unsubscribeStorage = storage.onWrite((event) => {
      if (event.origin !== 'local') {
        return;
      }
      session?.markLocalChange();
    });
    onlineTarget?.addEventListener('online', handleOnline);
    const stored = connectionStore.read();
    if (!stored) {
      publish({
        status: 'disconnected',
        hasPendingChanges: false,
        error: null,
      });
      return;
    }
    generation += 1;
    publish({ status: 'syncing', hasPendingChanges: false, error: null });
    startSession(stored);
  }

  async function connect(rawToken: string): Promise<void> {
    if (disposed) {
      throw new Error(SYNC_UNAVAILABLE_ERROR);
    }
    const token = rawToken.trim();
    if (!token) {
      throw new Error(SYNC_EMPTY_TOKEN_ERROR);
    }

    const hadSession = session !== null;
    const previous = state;
    if (!hadSession) {
      publish({ status: 'connecting', hasPendingChanges: false, error: null });
    }
    const restorePrevious = () => {
      if (!disposed && !hadSession) {
        publish(previous);
      }
    };

    try {
      await verifyToken(token, { fetch: options.fetch });
    } catch (error) {
      restorePrevious();
      throw new Error(gistSyncErrorMessage(error));
    }
    if (disposed) {
      return;
    }

    try {
      connectionStore.write({ token, gistId: null });
    } catch (error) {
      restorePrevious();
      throw new Error(
        isSettingsError(error)
          ? SYNC_SETTINGS_ERROR
          : gistSyncErrorMessage(error),
      );
    }
    if (disposed) {
      return;
    }

    generation += 1;
    disposeSession();
    publish({ status: 'syncing', hasPendingChanges: false, error: null });
    startSession({ token, gistId: null });
  }

  function disconnect(): void {
    if (disposed) {
      return;
    }
    generation += 1;
    disposeSession();
    try {
      connectionStore.clear();
    } catch {
      publish({
        status: 'error',
        hasPendingChanges: false,
        error: SYNC_SETTINGS_ERROR,
      });
      return;
    }
    publish({ status: 'disconnected', hasPendingChanges: false, error: null });
  }

  function retry(): void {
    if (disposed) {
      return;
    }
    session?.retry();
  }

  function dispose(): void {
    if (disposed) {
      return;
    }
    disposed = true;
    generation += 1;
    unsubscribeStorage?.();
    unsubscribeStorage = null;
    onlineTarget?.removeEventListener('online', handleOnline);
    disposeSession();
  }

  return {
    start,
    connect,
    disconnect,
    retry,
    dispose,
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

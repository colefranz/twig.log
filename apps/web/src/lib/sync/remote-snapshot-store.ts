import type { StorageSnapshot } from '@branz/contracts';

export interface RemoteSnapshotFile {
  id: string;
  modifiedTime: string;
}

export interface RemoteSnapshotStore {
  findFile(fileId: string | null): Promise<RemoteSnapshotFile | null>;
  download(fileId: string): Promise<StorageSnapshot>;
  upload(
    snapshot: StorageSnapshot,
    fileId: string | null,
  ): Promise<RemoteSnapshotFile>;
}

export class CloudAuthError extends Error {
  readonly interactionRequired: boolean;

  constructor(
    message: string,
    options: { interactionRequired?: boolean } = {},
  ) {
    super(message);
    this.name = 'CloudAuthError';
    this.interactionRequired = options.interactionRequired ?? false;
  }
}

export interface CloudTokenSourceOptions {
  interactive?: boolean;
  secret?: string;
}

export interface CloudTokenSource {
  ensureToken(options?: CloudTokenSourceOptions): Promise<string>;
  hasToken(): boolean;
  invalidateToken(): void;
  signOut(): Promise<void>;
}

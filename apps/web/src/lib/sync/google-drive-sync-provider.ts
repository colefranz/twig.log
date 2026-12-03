import { storageSnapshotSchema, type StorageSnapshot } from '@branz/contracts';
import { DriveAuthError, type DriveTokenSource } from './drive-auth';
import { createUuid } from '../uuid';

const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files';
const SNAPSHOT_MIME_TYPE = 'application/json';
const FILE_FIELDS = 'id,modifiedTime';

export const DRIVE_SNAPSHOT_FILE_NAME = 'twig-log-snapshot.json';

export interface RemoteSnapshotFile {
  id: string;
  modifiedTime: string;
}

export interface RemoteSnapshotStore {
  findFile(): Promise<RemoteSnapshotFile | null>;
  download(fileId: string): Promise<StorageSnapshot>;
  upload(
    snapshot: StorageSnapshot,
    fileId: string | null,
  ): Promise<RemoteSnapshotFile>;
}

export class DriveRequestError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'DriveRequestError';
    this.status = status;
  }
}

interface DriveFileResponse {
  id?: string;
  modifiedTime?: string;
}

interface DriveFileListResponse {
  files?: DriveFileResponse[];
}

function buildMultipartBody(
  metadata: Record<string, unknown>,
  payload: string,
): Blob {
  const boundary = `branz-sync-${createUuid()}`;
  return new Blob(
    [
      `--${boundary}\r\n`,
      'Content-Type: application/json; charset=UTF-8\r\n\r\n',
      JSON.stringify(metadata),
      '\r\n',
      `--${boundary}\r\n`,
      'Content-Type: application/json\r\n\r\n',
      payload,
      '\r\n',
      `--${boundary}--`,
    ],
    { type: `multipart/related; boundary=${boundary}` },
  );
}

export class GoogleDriveSyncProvider implements RemoteSnapshotStore {
  private readonly tokens: DriveTokenSource;

  constructor(tokens: DriveTokenSource) {
    this.tokens = tokens;
  }

  async findFile(): Promise<RemoteSnapshotFile | null> {
    const query = new URLSearchParams({
      spaces: 'appDataFolder',
      q: `name='${DRIVE_SNAPSHOT_FILE_NAME}' and trashed=false`,
      fields: 'files(id,modifiedTime)',
      pageSize: '1',
    });
    const response = await this.send(`${DRIVE_FILES_URL}?${query}`, {
      method: 'GET',
    });
    const body = (await response.json()) as DriveFileListResponse;
    const file = body.files?.[0];
    return file?.id && file.modifiedTime
      ? { id: file.id, modifiedTime: file.modifiedTime }
      : null;
  }

  async download(fileId: string): Promise<StorageSnapshot> {
    const response = await this.send(
      `${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}?alt=media`,
      { method: 'GET' },
    );

    const parsed = storageSnapshotSchema.safeParse(await response.json());
    if (!parsed.success) {
      throw new Error('The cloud backup is not a valid twig.log snapshot.');
    }
    return parsed.data;
  }

  async upload(
    snapshot: StorageSnapshot,
    fileId: string | null,
  ): Promise<RemoteSnapshotFile> {
    const metadata = fileId
      ? { name: DRIVE_SNAPSHOT_FILE_NAME }
      : {
          name: DRIVE_SNAPSHOT_FILE_NAME,
          mimeType: SNAPSHOT_MIME_TYPE,
          parents: ['appDataFolder'],
        };

    try {
      return await this.writeFile(snapshot, metadata, fileId);
    } catch (error) {
      if (
        fileId &&
        error instanceof DriveRequestError &&
        error.status === 404
      ) {
        return this.writeFile(
          snapshot,
          {
            name: DRIVE_SNAPSHOT_FILE_NAME,
            mimeType: SNAPSHOT_MIME_TYPE,
            parents: ['appDataFolder'],
          },
          null,
        );
      }
      throw error;
    }
  }

  private async writeFile(
    snapshot: StorageSnapshot,
    metadata: Record<string, unknown>,
    fileId: string | null,
  ): Promise<RemoteSnapshotFile> {
    const body = buildMultipartBody(metadata, JSON.stringify(snapshot));
    const base = fileId
      ? `${DRIVE_UPLOAD_URL}/${encodeURIComponent(fileId)}`
      : DRIVE_UPLOAD_URL;
    const response = await this.send(
      `${base}?uploadType=multipart&fields=${FILE_FIELDS}`,
      {
        method: fileId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': body.type },
        body,
      },
    );

    const file = (await response.json()) as DriveFileResponse;
    if (!file.id || !file.modifiedTime) {
      throw new Error('Google Drive did not return file metadata.');
    }
    return { id: file.id, modifiedTime: file.modifiedTime };
  }

  private async send(url: string, init: RequestInit): Promise<Response> {
    const token = await this.tokens.ensureToken({ interactive: false });
    const response = await fetch(url, {
      ...init,
      headers: {
        ...(init.headers as Record<string, string> | undefined),
        Authorization: `Bearer ${token}`,
      },
    });

    if (response.status === 401) {
      throw new DriveAuthError('Google Drive access expired.', {
        interactionRequired: true,
      });
    }

    if (!response.ok) {
      throw new DriveRequestError(
        `Google Drive request failed (${response.status}).`,
        response.status,
      );
    }

    return response;
  }
}

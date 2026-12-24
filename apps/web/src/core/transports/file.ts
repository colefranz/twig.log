import {
  createFileSnapshotReader as createCoreFileSnapshotReader,
  createFileSnapshotWriter as createCoreFileSnapshotWriter,
} from '@branz/local-first/backup';
import type { StorageSnapshot } from '@branz/contracts';
import type { SnapshotReader, SnapshotWriter } from './types';

export const INVALID_BACKUP_FILE_MESSAGE =
  'This file is not a valid twig.log backup.';

export const INVALID_BACKUP_JSON_MESSAGE = 'This file is not valid JSON.';

export function createFileSnapshotReader(file: {
  text(): Promise<string>;
}): SnapshotReader {
  return createCoreFileSnapshotReader(file, {
    invalidJsonMessage: INVALID_BACKUP_JSON_MESSAGE,
    carriesSecrets: true,
  });
}

export function createFileSnapshotWriter(
  filename: string,
  save?: (filename: string, mimeType: string, contents: string) => void,
): SnapshotWriter {
  return createCoreFileSnapshotWriter<StorageSnapshot>({
    filename,
    save,
    carriesSecrets: true,
  });
}

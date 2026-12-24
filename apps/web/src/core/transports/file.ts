import {
  createFileSnapshotReader as createCoreFileSnapshotReader,
  createFileSnapshotWriter as createCoreFileSnapshotWriter,
} from '@branz/local-first/backup';
import type { StorageSnapshot } from '@branz/contracts';
import type { SnapshotReader, SnapshotWriter } from './types';

export const INVALID_BACKUP_FILE_MESSAGE =
  'This file is not a valid twig.log backup.';

export const INVALID_BACKUP_JSON_MESSAGE = 'This file is not valid JSON.';

export const FILE_READ_ERROR = 'Couldn’t read the backup file. Try again.';

export const FILE_WRITE_ERROR = 'Couldn’t export the backup file. Try again.';

export function createFileSnapshotReader(file: {
  text(): Promise<string>;
}): SnapshotReader {
  return createCoreFileSnapshotReader(file, {
    invalidJsonMessage: INVALID_BACKUP_JSON_MESSAGE,
    readErrorMessage: FILE_READ_ERROR,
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
    writeErrorMessage: FILE_WRITE_ERROR,
    carriesSecrets: true,
  });
}

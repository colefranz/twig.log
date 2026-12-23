import type { StorageSnapshot } from '@branz/contracts';
import { downloadTextFile } from '../platform/download';
import type { SnapshotReader, SnapshotWriter } from './types';

export const INVALID_BACKUP_FILE_MESSAGE =
  'This file is not a valid twig.log backup.';

export const INVALID_BACKUP_JSON_MESSAGE = 'This file is not valid JSON.';

export function createFileSnapshotReader(file: {
  text(): Promise<string>;
}): SnapshotReader {
  return {
    carriesGeminiKey: true,

    async readRaw() {
      const text = await file.text();
      try {
        return JSON.parse(text) as unknown;
      } catch {
        throw new Error(INVALID_BACKUP_JSON_MESSAGE);
      }
    },
  };
}

export function createFileSnapshotWriter(
  filename: string,
  save: (
    filename: string,
    mimeType: string,
    contents: string,
  ) => void = downloadTextFile,
): SnapshotWriter {
  return {
    carriesGeminiKey: true,

    async writeRaw(snapshot: StorageSnapshot) {
      save(filename, 'application/json', JSON.stringify(snapshot, null, 2));
    },
  };
}

import type { Snapshot } from '../../../core/snapshot';
import type { SnapshotStorage } from '../storage-adapter';

export function createSnapshotStorage(snapshot: Snapshot): SnapshotStorage {
  return {
    exportSnapshot: () => snapshot.exportLocal(),
    async importSnapshot(value) {
      await snapshot.replace(value);
    },
  };
}

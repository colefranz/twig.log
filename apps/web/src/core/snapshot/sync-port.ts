import type { StorageSnapshot } from '@branz/contracts';
import type { SnapshotSyncPort } from '@branz/local-first/sync';
import type { Snapshot } from './snapshot';

export function createSnapshotSyncPort(
  snapshot: Snapshot,
): SnapshotSyncPort<StorageSnapshot> {
  return {
    exportLocal: () => snapshot.exportLocal(),
    validate: (value) => snapshot.validate(value),
    normalize: (value) => snapshot.normalize(value),
    equal: (left, right) => snapshot.equal(left, right),
    reconcile: (local, remote) => snapshot.reconcile(local, remote),
    projectForTransport: (value, capability) =>
      snapshot.keyPolicy.forTransport(value, capability),
    applyRemote: async (value) => {
      await snapshot.apply(value, { dirty: false });
    },
  };
}

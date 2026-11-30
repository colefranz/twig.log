import type {
  StorageSnapshot,
  StoredCatalogItem,
  StoredLogEntry,
  StoredPerson,
} from '@branz/contracts';

interface VersionedRecord {
  id: string;
  updatedAt: string;
}

function mergeById<T extends VersionedRecord>(
  local: readonly T[],
  remote: readonly T[],
): T[] {
  const merged = new Map<string, T>();
  for (const record of remote) {
    merged.set(record.id, record);
  }
  for (const record of local) {
    const existing = merged.get(record.id);
    const wins =
      !existing ||
      Date.parse(record.updatedAt) >= Date.parse(existing.updatedAt);
    if (wins) {
      merged.set(record.id, record);
    }
  }
  return [...merged.values()];
}

export function mergeSnapshots(
  local: StorageSnapshot,
  remote: StorageSnapshot,
): StorageSnapshot {
  return {
    version: local.version,
    exportedAt: new Date().toISOString(),
    people: mergeById<StoredPerson>(local.people, remote.people),
    logEntries: mergeById<StoredLogEntry>(local.logEntries, remote.logEntries),
    catalogItems: mergeById<StoredCatalogItem>(
      local.catalogItems,
      remote.catalogItems,
    ),
  };
}

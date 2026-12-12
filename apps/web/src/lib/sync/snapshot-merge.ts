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

interface MergedPeople {
  people: StoredPerson[];
  remap: Map<string, string>;
}

function isNewer(
  candidate: VersionedRecord,
  current: VersionedRecord,
): boolean {
  return Date.parse(candidate.updatedAt) > Date.parse(current.updatedAt);
}

function mapPersonId(personId: string, remap: Map<string, string>): string {
  return remap.get(personId) ?? personId;
}

function mergePeople(
  local: readonly StoredPerson[],
  remote: readonly StoredPerson[],
): MergedPeople {
  const people = local.map((person) => ({ ...person }));
  const byId = new Map(people.map((person) => [person.id, person]));
  const byNameKey = new Map(people.map((person) => [person.nameKey, person]));
  const remap = new Map<string, string>();

  for (const incoming of remote) {
    const existing = byId.get(incoming.id) ?? byNameKey.get(incoming.nameKey);

    if (!existing) {
      const added = { ...incoming };
      people.push(added);
      byId.set(added.id, added);
      byNameKey.set(added.nameKey, added);
      continue;
    }

    if (existing.id !== incoming.id) {
      remap.set(incoming.id, existing.id);
    }

    if (!isNewer(incoming, existing)) {
      continue;
    }

    const nameKeyOwner = byNameKey.get(incoming.nameKey);
    const nameKey =
      nameKeyOwner && nameKeyOwner.id !== existing.id
        ? existing.nameKey
        : incoming.nameKey;

    byNameKey.delete(existing.nameKey);
    Object.assign(existing, incoming, { id: existing.id, nameKey });
    byNameKey.set(nameKey, existing);
  }

  return { people, remap };
}

function mergeLogEntries(
  local: readonly StoredLogEntry[],
  remote: readonly StoredLogEntry[],
  remap: Map<string, string>,
): StoredLogEntry[] {
  const merged = new Map<string, StoredLogEntry>();

  for (const entry of remote) {
    merged.set(entry.id, {
      ...entry,
      personId: mapPersonId(entry.personId, remap),
    });
  }

  for (const entry of local) {
    const candidate = {
      ...entry,
      personId: mapPersonId(entry.personId, remap),
    };
    const existing = merged.get(candidate.id);
    if (!existing || !isNewer(existing, candidate)) {
      merged.set(candidate.id, candidate);
    }
  }

  return [...merged.values()];
}

function mergeCatalogItems(
  local: readonly StoredCatalogItem[],
  remote: readonly StoredCatalogItem[],
  remap: Map<string, string>,
): StoredCatalogItem[] {
  const merged = new Map<string, StoredCatalogItem>();

  const keyOf = (item: StoredCatalogItem): string =>
    `${item.personId}::${item.normalizedName}`;

  for (const item of remote) {
    const candidate = {
      ...item,
      personId: mapPersonId(item.personId, remap),
    };
    merged.set(keyOf(candidate), candidate);
  }

  for (const item of local) {
    const candidate = {
      ...item,
      personId: mapPersonId(item.personId, remap),
    };
    const key = keyOf(candidate);
    const existing = merged.get(key);
    if (!existing || !isNewer(existing, candidate)) {
      merged.set(key, candidate);
    }
  }

  return [...merged.values()];
}

export function mergeSnapshots(
  local: StorageSnapshot,
  remote: StorageSnapshot,
): StorageSnapshot {
  const { people, remap } = mergePeople(local.people, remote.people);

  return {
    version: local.version,
    exportedAt: new Date().toISOString(),
    people,
    logEntries: mergeLogEntries(local.logEntries, remote.logEntries, remap),
    catalogItems: mergeCatalogItems(
      local.catalogItems,
      remote.catalogItems,
      remap,
    ),
    ...(local.geminiApiKey || remote.geminiApiKey
      ? { geminiApiKey: local.geminiApiKey ?? remote.geminiApiKey }
      : {}),
  };
}

export function normalizeSnapshot(snapshot: StorageSnapshot): StorageSnapshot {
  return mergeSnapshots(
    {
      version: snapshot.version,
      exportedAt: snapshot.exportedAt,
      people: [],
      logEntries: [],
      catalogItems: [],
    },
    snapshot,
  );
}

function recordVersions(
  records: readonly { id: string; updatedAt: string }[],
): string {
  return records
    .map((record) => `${record.id}@${record.updatedAt}`)
    .sort()
    .join('|');
}

export function snapshotsEqual(
  a: StorageSnapshot,
  b: StorageSnapshot,
): boolean {
  return (
    a.geminiApiKey === b.geminiApiKey &&
    recordVersions(a.people) === recordVersions(b.people) &&
    recordVersions(a.logEntries) === recordVersions(b.logEntries) &&
    recordVersions(a.catalogItems) === recordVersions(b.catalogItems)
  );
}

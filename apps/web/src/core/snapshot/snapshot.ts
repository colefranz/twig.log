import {
  normalizeTargetMeta,
  pickTargetFields,
  STORAGE_SNAPSHOT_VERSION,
  storageSnapshotSchema,
  type PersonSummary,
  type StorageSnapshot,
  type StoredCatalogItem,
  type StoredLogEntry,
  type StoredPerson,
} from '@branz/contracts';
import {
  createSnapshotEngine,
  type SnapshotAppliedListener as SnapshotEventAppliedListener,
  type SnapshotKeyPolicy as BaseSnapshotKeyPolicy,
  type SnapshotTransportCapability,
} from '@branz/local-first/snapshot';
import type { Storage } from '../storage';

export type { SnapshotTransportCapability };

export interface SnapshotCounts {
  readonly people: number;
  readonly logEntries: number;
  readonly catalogItems: number;
}

export interface StagedSnapshot {
  readonly snapshot: StorageSnapshot;
  readonly counts: SnapshotCounts;
  readonly hasKey: boolean;
}

export interface SnapshotKeyPolicy extends BaseSnapshotKeyPolicy<StorageSnapshot> {
  hasKey(snapshot: StorageSnapshot): boolean;
}

export interface SnapshotApplyOptions {
  readonly dirty: boolean;
}

export interface SnapshotApplyOutcome {
  readonly counts: SnapshotCounts;
  readonly hasKey: boolean;
  readonly dirty: boolean;
  readonly people: PersonSummary[];
}

export interface SnapshotAppliedEvent {
  readonly snapshot: StorageSnapshot;
  readonly outcome: SnapshotApplyOutcome;
  readonly dirty: boolean;
}

export type SnapshotAppliedListener =
  SnapshotEventAppliedListener<SnapshotAppliedEvent>;

export interface Snapshot {
  exportLocal(): Promise<StorageSnapshot>;
  validate(value: unknown): StorageSnapshot;
  normalize(snapshot: StorageSnapshot): StorageSnapshot;
  equal(left: StorageSnapshot, right: StorageSnapshot): boolean;
  keyPolicy: SnapshotKeyPolicy;
  stage(value: unknown): Promise<StagedSnapshot>;
  replace(snapshot: StorageSnapshot): Promise<SnapshotApplyOutcome>;
  reconcile(local: StorageSnapshot, remote: StorageSnapshot): StorageSnapshot;
  apply(
    snapshot: StorageSnapshot,
    options: SnapshotApplyOptions,
  ): Promise<SnapshotApplyOutcome>;
  subscribe(listener: SnapshotAppliedListener): () => void;
}

export interface SnapshotDependencies {
  readonly storage: Pick<Storage, 'snapshot' | 'settings' | 'clock'>;
}

export class InvalidSnapshotError extends Error {
  constructor(message = 'This is not a valid twig.log snapshot.') {
    super(message);
    this.name = 'InvalidSnapshotError';
  }
}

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

function recordVersions(
  records: readonly { id: string; updatedAt: string }[],
): string {
  return records
    .map((record) => `${record.id}@${record.updatedAt}`)
    .sort()
    .join('|');
}

function activePersonSummaries(
  people: readonly StoredPerson[],
): PersonSummary[] {
  return people
    .filter((person) => person.deletedAt === null)
    .map((person) => ({
      id: person.id,
      name: person.name,
      ...pickTargetFields(person),
      nutrientStates: person.nutrientStates,
      nutrientOrder: person.nutrientOrder,
      tdeeProfile: person.tdeeProfile,
      targetMeta: normalizeTargetMeta(person.targetMeta, person.tdeeProfile),
    }))
    .sort((left, right) => left.name.localeCompare(right.name));
}

function normalizePeopleTargetMeta(
  people: readonly StoredPerson[],
): StoredPerson[] {
  return people.map((person) => {
    const targetMeta = normalizeTargetMeta(
      person.targetMeta,
      person.tdeeProfile,
    );

    return targetMeta === person.targetMeta
      ? person
      : { ...person, targetMeta };
  });
}

function withoutGeminiKey(snapshot: StorageSnapshot): StorageSnapshot {
  const copy = { ...snapshot };
  delete copy.geminiApiKey;
  return copy;
}

export function validateSnapshot(value: unknown): StorageSnapshot {
  const parsed = storageSnapshotSchema.safeParse(value);
  if (!parsed.success) {
    throw new InvalidSnapshotError();
  }
  return parsed.data;
}

export function reconcileSnapshots(
  local: StorageSnapshot,
  remote: StorageSnapshot,
): StorageSnapshot {
  const { people, remap } = mergePeople(local.people, remote.people);

  return {
    version: local.version,
    exportedAt: new Date().toISOString(),
    people: normalizePeopleTargetMeta(people),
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
  return reconcileSnapshots(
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

export function snapshotsEqual(
  left: StorageSnapshot,
  right: StorageSnapshot,
): boolean {
  return (
    recordVersions(left.people) === recordVersions(right.people) &&
    recordVersions(left.logEntries) === recordVersions(right.logEntries) &&
    recordVersions(left.catalogItems) === recordVersions(right.catalogItems)
  );
}

export function snapshotCounts(snapshot: StorageSnapshot): SnapshotCounts {
  return {
    people: snapshot.people.length,
    logEntries: snapshot.logEntries.length,
    catalogItems: snapshot.catalogItems.length,
  };
}

export function snapshotHasGeminiKey(snapshot: StorageSnapshot): boolean {
  return Boolean(snapshot.geminiApiKey);
}

export function forTransport(
  snapshot: StorageSnapshot,
  transport: SnapshotTransportCapability,
): StorageSnapshot {
  if (transport.carriesSecrets) {
    return snapshot;
  }
  return withoutGeminiKey(snapshot);
}

export function createSnapshot({ storage }: SnapshotDependencies): Snapshot {
  const engine = createSnapshotEngine<
    StorageSnapshot,
    StagedSnapshot,
    SnapshotApplyOptions,
    SnapshotApplyOutcome,
    SnapshotAppliedEvent
  >({
    clock: storage.clock,
    parse: (value) => validateSnapshot(value),
    normalize: (snapshot) => normalizeSnapshot(snapshot),
    exportLocal: async (exportedAt) => {
      const contents = await storage.snapshot.readAll();
      return {
        version: STORAGE_SNAPSHOT_VERSION,
        exportedAt,
        people: contents.people,
        logEntries: contents.logEntries,
        catalogItems: contents.catalogItems,
        ...(contents.geminiApiKey
          ? { geminiApiKey: contents.geminiApiKey }
          : {}),
      };
    },
    equal: snapshotsEqual,
    reconcile: reconcileSnapshots,
    forTransport,
    writeOrigin: (options) => (options.dirty ? 'local' : 'remote'),
    replaceLocal: (snapshot, { origin }) =>
      storage.snapshot.writeAll(
        {
          people: snapshot.people,
          logEntries: snapshot.logEntries,
          catalogItems: snapshot.catalogItems,
          geminiApiKey: snapshot.geminiApiKey ?? null,
        },
        { origin },
      ),
    stage: (snapshot) => ({
      snapshot,
      counts: snapshotCounts(snapshot),
      hasKey: snapshotHasGeminiKey(snapshot),
    }),
    outcome: async (snapshot, options) => {
      const hasKey = (await storage.settings.readGeminiApiKey()) !== null;
      return {
        counts: snapshotCounts(snapshot),
        hasKey,
        dirty: options.dirty,
        people: activePersonSummaries(snapshot.people),
      };
    },
    event: (snapshot, outcome, options) => ({
      snapshot,
      outcome,
      dirty: options.dirty,
    }),
  });

  const keyPolicy: SnapshotKeyPolicy = {
    forTransport: engine.keyPolicy.forTransport,
    hasKey: snapshotHasGeminiKey,
  };

  return {
    exportLocal: engine.exportLocal,
    validate: engine.validate,
    normalize: engine.normalize,
    equal: engine.equal,
    keyPolicy,
    stage: engine.stage,
    replace: (snapshot) => engine.apply(snapshot, { dirty: true }),
    reconcile: engine.reconcile,
    apply: engine.apply,
    subscribe: engine.subscribe,
  };
}

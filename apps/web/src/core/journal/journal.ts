import {
  dateParamSchema,
  pickNutrients,
  type CatalogItem,
  type CreateCatalogItemInput,
  type CreateLogEntryInput,
  type LogEntry,
  type LogEntryMetadata,
  type LogEntryStatus,
  type LoggableItem,
  type NutrientEntryInput,
  type NutrientValues,
  type QuickLogCatalogItemsInput,
  type StoredCatalogItem,
  type StoredLogEntry,
  type UpdateCatalogItemInput,
  type UpdateLogEntryInput,
} from '@branz/contracts';
import dayjs from 'dayjs';
import { normalizeName } from '../shared/normalize-name';
import { sumTotals } from '../shared/sum-totals';
import type {
  CatalogReader,
  JournalReader,
  JournalWriter,
  LogEntriesReader,
  Storage,
  StorageClock,
} from '../storage';
import {
  bumpCatalogRecord,
  createCatalogRecord,
  projectCatalogRecord,
  reviveCatalogRecord,
} from './catalog-projection';

export interface JournalDay {
  readonly entries: LogEntry[];
  readonly plannedEntries: LogEntry[];
  readonly totals: NutrientValues;
  readonly plannedTotals: NutrientValues;
}

export interface Journal {
  day(personId: string, date: string): Promise<JournalDay>;
  range(personId: string, from: string, to: string): Promise<LogEntry[]>;
  catalog(personId: string): Promise<CatalogItem[]>;
  log(personId: string, input: CreateLogEntryInput): Promise<LogEntry>;
  plan(
    personId: string,
    input: Omit<CreateLogEntryInput, 'status'>,
  ): Promise<LogEntry>;
  logMany(
    personId: string,
    date: string,
    items: readonly LoggableItem[],
    status?: LogEntryStatus,
  ): Promise<LogEntry[]>;
  quickLog(
    personId: string,
    input: QuickLogCatalogItemsInput,
  ): Promise<LogEntry[]>;
  markEaten(personId: string, id: string): Promise<LogEntry>;
  edit(
    personId: string,
    id: string,
    input: UpdateLogEntryInput,
  ): Promise<LogEntry>;
  logAsNew(personId: string, input: CreateLogEntryInput): Promise<LogEntry>;
  delete(personId: string, id: string): Promise<void>;
  createCatalogItem(
    personId: string,
    input: CreateCatalogItemInput,
  ): Promise<CatalogItem>;
  updateCatalogItem(
    personId: string,
    id: string,
    input: UpdateCatalogItemInput,
  ): Promise<CatalogItem>;
  setCatalogFavorite(
    personId: string,
    id: string,
    isFavorite: boolean,
  ): Promise<CatalogItem>;
  deleteCatalogItem(personId: string, id: string): Promise<void>;
  markCatalogItemRecent(personId: string, id: string): Promise<CatalogItem>;
}

export type JournalDependencies = Pick<Storage, 'journal' | 'clock'>;

interface MealDraft extends NutrientValues, LogEntryMetadata {
  personId: string;
  loggedDate: string;
  loggedAt: string;
  name: string;
  status: LogEntryStatus;
  timestamp: string;
}

function parseDate(date: string): string {
  const parsed = dateParamSchema.safeParse(date);
  if (!parsed.success) {
    throw new Error('Invalid date format. Expected YYYY-MM-DD');
  }
  return parsed.data;
}

function toLoggedDate(loggedAt: string): string {
  return dayjs(loggedAt).format('YYYY-MM-DD');
}

function combineDateAndTime(date: string, now: Date): string {
  return dayjs(`${date}T${dayjs(now).format('HH:mm:ss')}`).toISOString();
}

function pickLogEntryMetadata(source: LogEntryMetadata): LogEntryMetadata {
  return {
    ...(source.confidence !== undefined
      ? { confidence: source.confidence }
      : {}),
    ...(source.thoughts !== undefined ? { thoughts: source.thoughts } : {}),
  };
}

function createStoredLogEntry(id: string, draft: MealDraft): StoredLogEntry {
  return {
    id,
    personId: draft.personId,
    loggedDate: draft.loggedDate,
    loggedAt: draft.loggedAt,
    name: draft.name.trim(),
    ...pickNutrients(draft),
    ...pickLogEntryMetadata(draft),
    status: draft.status,
    createdAt: draft.timestamp,
    updatedAt: draft.timestamp,
    deletedAt: null,
  };
}

function toLogEntry(entry: StoredLogEntry): LogEntry {
  return {
    id: entry.id,
    personId: entry.personId,
    loggedDate: entry.loggedDate,
    loggedAt: entry.loggedAt ?? entry.createdAt,
    name: entry.name,
    ...pickNutrients(entry),
    ...pickLogEntryMetadata(entry),
    status: entry.status,
    createdAt: entry.createdAt,
  };
}

function toCatalogItem(item: StoredCatalogItem): CatalogItem {
  return {
    id: item.id,
    personId: item.personId,
    name: item.name,
    ...pickNutrients(item),
    isFavorite: item.isFavorite,
    logCount: item.logCount,
    lastLoggedAt: item.lastLoggedAt,
  };
}

async function requireActivePerson(
  people: JournalReader['people'],
  personId: string,
): Promise<void> {
  const person = await people.get(personId);
  if (!person || person.deletedAt !== null) {
    throw new Error('User not found');
  }
}

async function requireLogEntry(
  logs: LogEntriesReader,
  id: string,
): Promise<StoredLogEntry> {
  const entry = await logs.get(id);
  if (!entry) {
    throw new Error('Log entry not found');
  }
  return entry;
}

async function requireCatalogItem(
  catalog: CatalogReader,
  personId: string,
  id: string,
): Promise<StoredCatalogItem> {
  const item = await catalog.get(id);
  if (!item || item.personId !== personId) {
    throw new Error('Catalog item not found');
  }
  return item;
}

async function requireActiveCatalogItem(
  catalog: CatalogReader,
  personId: string,
  id: string,
): Promise<StoredCatalogItem> {
  const item = await requireCatalogItem(catalog, personId, id);
  if (item.deletedAt !== null) {
    throw new Error('Catalog item not found');
  }
  return item;
}

async function projectEatenFood(
  writer: JournalWriter,
  clock: StorageClock,
  personId: string,
  item: NutrientEntryInput,
  timestamp: string,
): Promise<void> {
  const normalizedName = normalizeName(item.name);
  if (!normalizedName) {
    return;
  }

  const existing = await writer.catalog.getByName(personId, normalizedName);
  if (!existing) {
    const created = bumpCatalogRecord(
      createCatalogRecord({
        id: clock.createId(),
        personId,
        item,
        timestamp,
      }),
      item,
      timestamp,
    );
    await writer.catalog.add(created);
    return;
  }

  await writer.catalog.put(projectCatalogRecord(existing, item, timestamp));
}

async function commitMeal(
  writer: JournalWriter,
  clock: StorageClock,
  draft: MealDraft,
): Promise<StoredLogEntry> {
  const entry = createStoredLogEntry(clock.createId(), draft);
  await writer.logs.add(entry);
  if (draft.status === 'eaten') {
    await projectEatenFood(
      writer,
      clock,
      draft.personId,
      draft,
      draft.timestamp,
    );
  }
  return entry;
}

export function createJournal({
  journal,
  clock,
}: JournalDependencies): Journal {
  async function createEntry(
    personId: string,
    input: CreateLogEntryInput,
  ): Promise<LogEntry> {
    const date = parseDate(input.date);
    const loggedAt = input.loggedAt ?? combineDateAndTime(date, clock.now());
    const loggedDate = input.loggedAt ? toLoggedDate(input.loggedAt) : date;
    const status = input.status ?? 'eaten';

    return journal.write(async (writer) => {
      await requireActivePerson(writer.people, personId);
      const entry = await commitMeal(writer, clock, {
        personId,
        loggedDate,
        loggedAt,
        name: input.name,
        ...pickNutrients(input),
        status,
        timestamp: clock.nextTimestamp(),
      });
      return toLogEntry(entry);
    });
  }

  return {
    async day(personId, date) {
      const loggedDate = parseDate(date);

      return journal.read(async (reader) => {
        await requireActivePerson(reader.people, personId);
        const records = (
          await reader.logs.getByPersonDate(personId, loggedDate)
        ).filter((entry) => entry.deletedAt === null);
        const entries = records
          .filter((entry) => entry.status === 'eaten')
          .sort(
            (left, right) =>
              (left.loggedAt ?? left.createdAt).localeCompare(
                right.loggedAt ?? right.createdAt,
              ) || left.createdAt.localeCompare(right.createdAt),
          )
          .map(toLogEntry);
        const plannedEntries = records
          .filter((entry) => entry.status === 'planned')
          .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
          .map(toLogEntry);

        return {
          entries,
          plannedEntries,
          totals: sumTotals(entries),
          plannedTotals: sumTotals(plannedEntries),
        };
      });
    },

    async range(personId, from, to) {
      const start = parseDate(from);
      const end = parseDate(to);

      return journal.read(async (reader) => {
        const records = await reader.logs.getByPersonRange(
          personId,
          start,
          end,
        );
        return records
          .filter((entry) => entry.deletedAt === null)
          .sort(
            (left, right) =>
              left.loggedDate.localeCompare(right.loggedDate) ||
              (left.loggedAt ?? left.createdAt).localeCompare(
                right.loggedAt ?? right.createdAt,
              ) ||
              left.createdAt.localeCompare(right.createdAt),
          )
          .map(toLogEntry);
      });
    },

    catalog(personId) {
      return journal.read(async (reader) => {
        const records = await reader.catalog.getByPerson(personId);
        return records
          .filter((item) => item.deletedAt === null)
          .sort(
            (left, right) =>
              Number(right.isFavorite) - Number(left.isFavorite) ||
              right.logCount - left.logCount ||
              left.name.localeCompare(right.name),
          )
          .map(toCatalogItem);
      });
    },

    log(personId, input) {
      return createEntry(personId, input);
    },

    plan(personId, input) {
      return createEntry(personId, { ...input, status: 'planned' });
    },

    async logMany(personId, date, items, status = 'eaten') {
      const loggedDate = parseDate(date);
      if (items.length === 0) {
        return [];
      }

      return journal.write(async (writer) => {
        await requireActivePerson(writer.people, personId);

        const entries: StoredLogEntry[] = [];
        const loggedAt = combineDateAndTime(loggedDate, clock.now());

        for (const item of items) {
          const entry = await commitMeal(writer, clock, {
            personId,
            loggedDate,
            loggedAt,
            name: item.name,
            ...pickNutrients(item),
            ...pickLogEntryMetadata(item),
            status,
            timestamp: clock.nextTimestamp(),
          });
          entries.push(entry);
        }

        return entries.map(toLogEntry);
      });
    },

    async quickLog(personId, input) {
      const loggedDate = parseDate(input.date);
      const status = input.status ?? 'eaten';

      return journal.write(async (writer) => {
        await requireActivePerson(writer.people, personId);

        const entries: StoredLogEntry[] = [];
        const loggedAt = combineDateAndTime(loggedDate, clock.now());

        for (const catalogItemId of input.catalogItemIds) {
          const item = await requireActiveCatalogItem(
            writer.catalog,
            personId,
            catalogItemId,
          );
          const entry = await commitMeal(writer, clock, {
            personId,
            loggedDate,
            loggedAt,
            name: item.name,
            ...pickNutrients(item),
            status,
            timestamp: clock.nextTimestamp(),
          });
          entries.push(entry);
        }

        return entries.map(toLogEntry);
      });
    },

    markEaten(personId, id) {
      return journal.write(async (writer) => {
        const entry = await requireLogEntry(writer.logs, id);
        if (entry.personId !== personId || entry.deletedAt !== null) {
          throw new Error('Log entry not found');
        }
        if (entry.status === 'eaten') {
          return toLogEntry(entry);
        }

        const timestamp = clock.nextTimestamp();
        const loggedAt = combineDateAndTime(entry.loggedDate, clock.now());
        const updated: StoredLogEntry = {
          ...entry,
          status: 'eaten',
          loggedAt,
          loggedDate: toLoggedDate(loggedAt),
          updatedAt: timestamp,
        };

        await writer.logs.put(updated);
        await projectEatenFood(writer, clock, personId, updated, timestamp);
        return toLogEntry(updated);
      });
    },

    edit(personId, id, input) {
      return journal.write(async (writer) => {
        const entry = await requireLogEntry(writer.logs, id);
        if (entry.personId !== personId || entry.deletedAt !== null) {
          throw new Error('Log entry not found');
        }

        const timestamp = clock.nextTimestamp();
        const status = input.status ?? entry.status;
        const becomingEaten = entry.status === 'planned' && status === 'eaten';
        const loggedAt =
          input.loggedAt ??
          (becomingEaten
            ? combineDateAndTime(entry.loggedDate, clock.now())
            : entry.loggedAt);

        const updated: StoredLogEntry = {
          ...entry,
          name: input.name.trim(),
          ...pickNutrients(input),
          status,
          ...(loggedAt ? { loggedAt, loggedDate: toLoggedDate(loggedAt) } : {}),
          updatedAt: timestamp,
        };

        await writer.logs.put(updated);
        if (updated.status === 'eaten') {
          await projectEatenFood(writer, clock, personId, updated, timestamp);
        }
        return toLogEntry(updated);
      });
    },

    logAsNew(personId, input) {
      return createEntry(personId, input);
    },

    delete(personId, id) {
      return journal.write(async (writer) => {
        const entry = await requireLogEntry(writer.logs, id);
        if (entry.personId !== personId) {
          throw new Error('Log entry not found');
        }
        if (entry.deletedAt !== null) {
          return;
        }

        const timestamp = clock.nextTimestamp();
        await writer.logs.put({
          ...entry,
          updatedAt: timestamp,
          deletedAt: timestamp,
        });
      });
    },

    createCatalogItem(personId, input) {
      const normalizedName = normalizeName(input.name);

      return journal.write(async (writer) => {
        const existing = await writer.catalog.getByName(
          personId,
          normalizedName,
        );
        const timestamp = clock.nextTimestamp();

        if (existing) {
          if (existing.deletedAt === null) {
            throw new Error(
              `CatalogItem "${input.name.trim()}" already exists`,
            );
          }

          const revived = reviveCatalogRecord(existing, input, timestamp);
          await writer.catalog.put(revived);
          return toCatalogItem(revived);
        }

        const item = createCatalogRecord({
          id: clock.createId(),
          personId,
          item: input,
          timestamp,
        });
        await writer.catalog.add(item);
        return toCatalogItem(item);
      });
    },

    updateCatalogItem(personId, id, input) {
      const name = input.name.trim();
      const normalizedName = normalizeName(name);

      return journal.write(async (writer) => {
        const item = await requireActiveCatalogItem(
          writer.catalog,
          personId,
          id,
        );

        if (normalizedName !== item.normalizedName) {
          const existing = await writer.catalog.getByName(
            personId,
            normalizedName,
          );
          if (existing) {
            throw new Error(`CatalogItem "${name}" already exists`);
          }
        }

        const updated: StoredCatalogItem = {
          ...item,
          name,
          normalizedName,
          ...pickNutrients(input),
          updatedAt: clock.nextTimestamp(),
        };

        await writer.catalog.put(updated);
        return toCatalogItem(updated);
      });
    },

    setCatalogFavorite(personId, id, isFavorite) {
      return journal.write(async (writer) => {
        const item = await requireActiveCatalogItem(
          writer.catalog,
          personId,
          id,
        );
        const updated: StoredCatalogItem = {
          ...item,
          isFavorite,
          updatedAt: clock.nextTimestamp(),
        };

        await writer.catalog.put(updated);
        return toCatalogItem(updated);
      });
    },

    deleteCatalogItem(personId, id) {
      return journal.write(async (writer) => {
        const item = await requireCatalogItem(writer.catalog, personId, id);
        if (item.deletedAt !== null) {
          return;
        }

        const timestamp = clock.nextTimestamp();
        await writer.catalog.put({
          ...item,
          updatedAt: timestamp,
          deletedAt: timestamp,
        });
      });
    },

    markCatalogItemRecent(personId, id) {
      return journal.write(async (writer) => {
        const item = await requireActiveCatalogItem(
          writer.catalog,
          personId,
          id,
        );
        const timestamp = clock.nextTimestamp();
        const updated: StoredCatalogItem = {
          ...item,
          lastLoggedAt: timestamp,
          updatedAt: timestamp,
        };

        await writer.catalog.put(updated);
        return toCatalogItem(updated);
      });
    },
  };
}

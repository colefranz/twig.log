import {
  dateParamSchema,
  emptyMacroTotals,
  MACRO_KEYS,
  pickMacros,
  type CatalogItem,
  type LogEntry,
  type LogEntryStatus,
  type MacroTotals,
  type PersonSummary,
  type StoredCatalogItem,
  type StoredLogEntry,
  type StoredPerson,
} from '@branz/contracts';
import dayjs from 'dayjs';

export interface LogEntryDraft extends MacroTotals {
  id: string;
  personId: string;
  loggedDate: string;
  loggedAt: string;
  name: string;
  status: LogEntryStatus;
  timestamp: string;
}

export function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function parseDate(date: string): string {
  const parsed = dateParamSchema.safeParse(date);
  if (!parsed.success) {
    throw new Error('Invalid date format. Expected YYYY-MM-DD');
  }
  return parsed.data;
}

export function toLoggedDate(loggedAt: string): string {
  return dayjs(loggedAt).format('YYYY-MM-DD');
}

export function combineDateAndTime(date: string, now: Date): string {
  return dayjs(`${date}T${dayjs(now).format('HH:mm:ss')}`).toISOString();
}

export function toPersonSummary(person: StoredPerson): PersonSummary {
  return {
    id: person.id,
    name: person.name,
    targetCalories: person.targetCalories,
    targetProtein: person.targetProtein,
    targetCarbs: person.targetCarbs,
    macroProfile: person.macroProfile,
  };
}

export function toLogEntry(entry: StoredLogEntry): LogEntry {
  return {
    id: entry.id,
    personId: entry.personId,
    loggedDate: entry.loggedDate,
    loggedAt: entry.loggedAt ?? entry.createdAt,
    name: entry.name,
    ...pickMacros(entry),
    status: entry.status,
    createdAt: entry.createdAt,
  };
}

export function toCatalogItem(item: StoredCatalogItem): CatalogItem {
  return {
    id: item.id,
    personId: item.personId,
    name: item.name,
    ...pickMacros(item),
    isFavorite: item.isFavorite,
    logCount: item.logCount,
    lastLoggedAt: item.lastLoggedAt,
  };
}

export function createStoredLogEntry(draft: LogEntryDraft): StoredLogEntry {
  return {
    id: draft.id,
    personId: draft.personId,
    loggedDate: draft.loggedDate,
    loggedAt: draft.loggedAt,
    name: draft.name.trim(),
    ...pickMacros(draft),
    status: draft.status,
    createdAt: draft.timestamp,
    updatedAt: draft.timestamp,
    deletedAt: null,
  };
}

export function sumTotals(entries: MacroTotals[]): MacroTotals {
  return entries.reduce<MacroTotals>((totals, entry) => {
    const next = {} as MacroTotals;

    for (const key of MACRO_KEYS) {
      next[key] = totals[key] + entry[key];
    }

    return next;
  }, emptyMacroTotals());
}

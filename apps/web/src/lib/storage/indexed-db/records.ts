import {
  dateParamSchema,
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

export interface LogEntryDraft {
  id: string;
  personId: string;
  loggedDate: string;
  loggedAt: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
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
    calories: entry.calories,
    protein: entry.protein,
    carbs: entry.carbs,
    status: entry.status,
    createdAt: entry.createdAt,
  };
}

export function toCatalogItem(item: StoredCatalogItem): CatalogItem {
  return {
    id: item.id,
    personId: item.personId,
    name: item.name,
    calories: item.calories,
    protein: item.protein,
    carbs: item.carbs,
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
    calories: draft.calories,
    protein: draft.protein,
    carbs: draft.carbs,
    status: draft.status,
    createdAt: draft.timestamp,
    updatedAt: draft.timestamp,
    deletedAt: null,
  };
}

export function sumTotals(entries: LogEntry[]): MacroTotals {
  return entries.reduce<MacroTotals>(
    (totals, entry) => ({
      calories: totals.calories + entry.calories,
      protein: totals.protein + entry.protein,
      carbs: totals.carbs + entry.carbs,
    }),
    { calories: 0, protein: 0, carbs: 0 },
  );
}

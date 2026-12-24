import {
  defaultNutrientOrder,
  defaultNutrientStates,
  emptyNutrientValues,
  toTargetFields,
  type StorageSnapshot,
  type StoredCatalogItem,
  type StoredLogEntry,
  type StoredPerson,
} from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import { reconcileSnapshots as mergeSnapshots } from './snapshot';

function person(id: string, name: string, updatedAt: string): StoredPerson {
  return {
    id,
    name,
    nameKey: name.toLowerCase(),
    ...toTargetFields({
      ...emptyNutrientValues(),
      calories: 2200,
      protein: 160,
      carbs: 220,
    }),
    nutrientStates: defaultNutrientStates(),
    nutrientOrder: defaultNutrientOrder(),
    tdeeProfile: null,
    targetMeta: { source: 'manual', planAppliedAt: null, calorieDelta: 0 },
    createdAt: '2026-11-01T08:00:00.000Z',
    updatedAt,
    deletedAt: null,
  };
}

function entry(
  id: string,
  personId: string,
  name: string,
  updatedAt: string,
): StoredLogEntry {
  return {
    id,
    personId,
    loggedDate: '2026-11-29',
    name,
    ...emptyNutrientValues(),
    calories: 400,
    protein: 30,
    carbs: 40,
    status: 'eaten',
    createdAt: '2026-11-29T08:00:00.000Z',
    updatedAt,
    deletedAt: null,
  };
}

function catalogItem(
  id: string,
  personId: string,
  name: string,
  updatedAt: string,
): StoredCatalogItem {
  return {
    id,
    personId,
    name,
    normalizedName: name.toLowerCase(),
    ...emptyNutrientValues(),
    calories: 400,
    protein: 30,
    carbs: 40,
    isFavorite: false,
    logCount: 1,
    lastLoggedAt: '2026-11-29T08:00:00.000Z',
    createdAt: '2026-11-01T08:00:00.000Z',
    updatedAt,
    deletedAt: null,
  };
}

function snapshot(parts: {
  people: StoredPerson[];
  logEntries?: StoredLogEntry[];
  catalogItems?: StoredCatalogItem[];
}): StorageSnapshot {
  return {
    version: 1,
    exportedAt: '2026-11-29T08:00:00.000Z',
    people: parts.people,
    logEntries: parts.logEntries ?? [],
    catalogItems: parts.catalogItems ?? [],
  };
}

describe('mergeSnapshots', () => {
  it('keeps entries unique to each side', () => {
    const id = crypto.randomUUID();
    const merged = mergeSnapshots(
      snapshot({
        people: [person(id, 'Cole', '2026-11-01T08:00:00.000Z')],
        logEntries: [entry('a', id, 'Oats', '2026-11-29T08:00:00.000Z')],
      }),
      snapshot({
        people: [person(id, 'Cole', '2026-11-01T08:00:00.000Z')],
        logEntries: [entry('b', id, 'Toast', '2026-11-29T09:00:00.000Z')],
      }),
    );

    expect(merged.logEntries.map((item) => item.name).sort()).toEqual([
      'Oats',
      'Toast',
    ]);
  });

  it('prefers the most recently updated copy of an entry', () => {
    const id = crypto.randomUUID();
    const merged = mergeSnapshots(
      snapshot({
        people: [person(id, 'Cole', '2026-11-01T08:00:00.000Z')],
        logEntries: [
          entry('a', id, 'Oats (edited)', '2026-11-29T10:00:00.000Z'),
        ],
      }),
      snapshot({
        people: [person(id, 'Cole', '2026-11-01T08:00:00.000Z')],
        logEntries: [entry('a', id, 'Oats', '2026-11-29T09:00:00.000Z')],
      }),
    );

    expect(merged.logEntries).toHaveLength(1);
    expect(merged.logEntries[0]?.name).toBe('Oats (edited)');
  });

  it('collapses the same person created on two devices into one record', () => {
    const localId = crypto.randomUUID();
    const remoteId = crypto.randomUUID();
    const merged = mergeSnapshots(
      snapshot({
        people: [person(localId, 'Cole', '2026-11-29T08:00:00.000Z')],
        logEntries: [entry('a', localId, 'Oats', '2026-11-29T08:00:00.000Z')],
      }),
      snapshot({
        people: [person(remoteId, 'Cole', '2026-11-29T09:00:00.000Z')],
        logEntries: [entry('b', remoteId, 'Toast', '2026-11-29T09:00:00.000Z')],
      }),
    );

    expect(merged.people).toHaveLength(1);
    expect(merged.people[0]?.id).toBe(localId);
    expect(merged.logEntries).toHaveLength(2);
    expect(merged.logEntries.every((item) => item.personId === localId)).toBe(
      true,
    );
  });

  it('keeps one catalog item per person and food name', () => {
    const id = crypto.randomUUID();
    const merged = mergeSnapshots(
      snapshot({
        people: [person(id, 'Cole', '2026-11-01T08:00:00.000Z')],
        catalogItems: [
          catalogItem('a', id, 'Oats', '2026-11-29T10:00:00.000Z'),
        ],
      }),
      snapshot({
        people: [person(id, 'Cole', '2026-11-01T08:00:00.000Z')],
        catalogItems: [
          catalogItem('b', id, 'oats', '2026-11-29T09:00:00.000Z'),
        ],
      }),
    );

    expect(merged.catalogItems).toHaveLength(1);
    expect(merged.catalogItems[0]?.name).toBe('Oats');
  });

  it('prefers a deletion tombstone over an older live copy', () => {
    const id = crypto.randomUUID();
    const deleted = {
      ...entry('a', id, 'Oats', '2026-11-29T10:00:00.000Z'),
      deletedAt: '2026-11-29T10:00:00.000Z',
    };
    const merged = mergeSnapshots(
      snapshot({
        people: [person(id, 'Cole', '2026-11-01T08:00:00.000Z')],
        logEntries: [deleted],
      }),
      snapshot({
        people: [person(id, 'Cole', '2026-11-01T08:00:00.000Z')],
        logEntries: [entry('a', id, 'Oats', '2026-11-29T09:00:00.000Z')],
      }),
    );

    expect(merged.logEntries).toHaveLength(1);
    expect(merged.logEntries[0]?.deletedAt).toBe('2026-11-29T10:00:00.000Z');
  });

  it('prefers a newer remote deletion over an older live copy', () => {
    const id = crypto.randomUUID();
    const merged = mergeSnapshots(
      snapshot({
        people: [person(id, 'Cole', '2026-11-01T08:00:00.000Z')],
        catalogItems: [
          catalogItem('a', id, 'Oats', '2026-11-29T09:00:00.000Z'),
        ],
      }),
      snapshot({
        people: [person(id, 'Cole', '2026-11-01T08:00:00.000Z')],
        catalogItems: [
          {
            ...catalogItem('a', id, 'Oats', '2026-11-29T10:00:00.000Z'),
            deletedAt: '2026-11-29T10:00:00.000Z',
          },
        ],
      }),
    );

    expect(merged.catalogItems).toHaveLength(1);
    expect(merged.catalogItems[0]?.deletedAt).toBe('2026-11-29T10:00:00.000Z');
  });
});

import type { StorageSnapshot, StoredLogEntry } from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import { mergeSnapshots } from './snapshot-merge';

const PERSON_ID = '11111111-1111-4111-8111-111111111111';

function entry(id: string, name: string, updatedAt: string): StoredLogEntry {
  return {
    id,
    personId: PERSON_ID,
    loggedDate: '2026-11-29',
    name,
    calories: 400,
    protein: 30,
    carbs: 40,
    createdAt: '2026-11-29T08:00:00.000Z',
    updatedAt,
  };
}

function snapshot(entries: StoredLogEntry[]): StorageSnapshot {
  return {
    version: 1,
    exportedAt: '2026-11-29T08:00:00.000Z',
    people: [
      {
        id: PERSON_ID,
        name: 'Cole',
        nameKey: 'cole',
        targetCalories: 2200,
        targetProtein: 160,
        targetCarbs: 220,
        macroProfile: null,
        createdAt: '2026-11-01T08:00:00.000Z',
        updatedAt: '2026-11-01T08:00:00.000Z',
      },
    ],
    logEntries: entries,
    catalogItems: [],
  };
}

describe('mergeSnapshots', () => {
  it('keeps entries unique to each side', () => {
    const merged = mergeSnapshots(
      snapshot([entry('a', 'Oats', '2026-11-29T08:00:00.000Z')]),
      snapshot([entry('b', 'Toast', '2026-11-29T09:00:00.000Z')]),
    );

    expect(merged.logEntries.map((item) => item.name).sort()).toEqual([
      'Oats',
      'Toast',
    ]);
  });

  it('prefers the most recently updated copy of an entry', () => {
    const merged = mergeSnapshots(
      snapshot([entry('a', 'Oats (edited)', '2026-11-29T10:00:00.000Z')]),
      snapshot([entry('a', 'Oats', '2026-11-29T09:00:00.000Z')]),
    );

    expect(merged.logEntries).toHaveLength(1);
    expect(merged.logEntries[0]?.name).toBe('Oats (edited)');
  });
});

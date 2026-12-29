import type { StorageSnapshot } from '@branz/contracts';
import { TEST_TARGETS } from './support';

export const PERSON_ID = '11111111-1111-4111-8111-111111111111';
export const LOG_ENTRY_ID = '22222222-2222-4222-8222-222222222222';
export const RESTORED_USER = 'Restored User';

export function createBackup(): StorageSnapshot {
  const now = new Date().toISOString();
  const today = new Date().toLocaleDateString('en-CA');

  return {
    version: 1,
    exportedAt: now,
    people: [
      {
        id: PERSON_ID,
        name: RESTORED_USER,
        nameKey: RESTORED_USER.toLowerCase(),
        targetCalories: TEST_TARGETS.calories,
        targetProtein: TEST_TARGETS.protein,
        targetCarbs: TEST_TARGETS.carbs,
        targetFat: TEST_TARGETS.fat,
        targetFibre: TEST_TARGETS.fibre,
        targetSalt: 0,
        targetSugar: 0,
        nutrientStates: {
          calories: { targeted: true, hidden: false },
          protein: { targeted: true, hidden: false },
          carbs: { targeted: true, hidden: false },
          fat: { targeted: false, hidden: false },
          fibre: { targeted: false, hidden: false },
          salt: { targeted: false, hidden: true },
          sugar: { targeted: false, hidden: true },
        },
        nutrientOrder: [
          'calories',
          'protein',
          'carbs',
          'fat',
          'fibre',
          'salt',
          'sugar',
        ],
        tdeeProfile: null,
        targetMeta: { source: 'manual', planAppliedAt: null, calorieDelta: 0 },
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      },
    ],
    logEntries: [
      {
        id: LOG_ENTRY_ID,
        personId: PERSON_ID,
        loggedDate: today,
        loggedAt: now,
        name: 'Oats',
        calories: 300,
        protein: 10,
        carbs: 50,
        fat: 5,
        fibre: 8,
        salt: 0,
        sugar: 1,
        status: 'eaten',
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      },
    ],
    catalogItems: [],
  };
}

export function withLogEntry(
  snapshot: StorageSnapshot,
  name: string,
  id = crypto.randomUUID(),
): StorageSnapshot {
  const person = snapshot.people[0];
  if (!person) {
    throw new Error('Expected a person in the snapshot');
  }
  const now = new Date().toISOString();
  const today = new Date().toLocaleDateString('en-CA');

  return {
    ...snapshot,
    logEntries: [
      ...snapshot.logEntries,
      {
        id,
        personId: person.id,
        loggedDate: today,
        loggedAt: now,
        name,
        calories: 100,
        protein: 1,
        carbs: 1,
        fat: 0,
        fibre: 0,
        salt: 0,
        sugar: 0,
        status: 'eaten',
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      },
    ],
  };
}

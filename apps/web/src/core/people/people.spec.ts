import {
  defaultNutrientStates,
  toTargetFields,
  type PersonSummary,
  type StoredCatalogItem,
  type StoredLogEntry,
  type TdeeProfile,
} from '@branz/contracts';
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createIndexedDbStorage } from '../storage';
import { createPeople } from './people';

const TDEE_PROFILE: TdeeProfile = {
  ageYears: 22,
  sex: 'female',
  weeklyRateLb: 0,
  heightCm: 165,
  weightKg: 63,
  activityLevel: 'low-active',
  unitSystem: 'metric',
};

function createTestPeople(now = new Date('2026-11-29T18:00:00.000Z')) {
  const databaseName = `branz-people-test-${crypto.randomUUID()}`;
  const storage = createIndexedDbStorage({
    databaseName,
    now: () => now,
  });
  return { databaseName, storage, people: createPeople(storage) };
}

function targetInput(person: PersonSummary) {
  return toTargetFields({
    calories: person.targetCalories,
    protein: person.targetProtein,
    carbs: person.targetCarbs,
    fat: person.targetFat,
    fibre: person.targetFibre,
    salt: person.targetSalt,
    sugar: person.targetSugar,
  });
}

describe('createPeople', () => {
  it('creates, lists, gets, and finds profiles by normalized name', async () => {
    const { databaseName, people } = createTestPeople();
    const cole = await people.create({ name: ' Cole ' });
    await people.create({ name: 'ada' });

    expect((await people.list()).map((person) => person.name)).toEqual([
      'ada',
      'Cole',
    ]);
    expect(await people.get(cole.id)).toEqual(cole);
    expect(await people.get(crypto.randomUUID())).toBeNull();
    expect(await people.findByName('  COLE ')).toEqual(cole);
    expect(await people.findByName('   ')).toBeNull();

    const reopened = createPeople(createIndexedDbStorage({ databaseName }));
    expect(await reopened.findByName('cole')).toEqual(cole);
  });

  it('derives targets from a TDEE profile when creating a profile', async () => {
    const { people } = createTestPeople();

    const person = await people.create({
      name: 'Cole',
      tdeeProfile: TDEE_PROFILE,
    });

    expect(person).toMatchObject({
      name: 'Cole',
      targetCalories: 2275,
      targetProtein: 114,
      targetCarbs: 284,
      targetFat: 76,
      targetFibre: 32,
      tdeeProfile: TDEE_PROFILE,
      targetMeta: {
        source: 'plan',
        planAppliedAt: '2026-11-29T18:00:00.000Z',
        calorieDelta: 0,
      },
    });
  });

  it('updates settings while preserving unspecified fields', async () => {
    const { people } = createTestPeople();
    const person = await people.create({
      name: 'Cole',
      tdeeProfile: TDEE_PROFILE,
    });
    const order = [...person.nutrientOrder].reverse();

    const updated = await people.updateSettings(person.id, {
      ...targetInput(person),
      targetCalories: 2400,
      nutrientStates: {
        protein: { targeted: false, hidden: false },
      },
      nutrientOrder: order,
    });

    expect(updated).toMatchObject({
      targetCalories: 2400,
      nutrientOrder: order,
      tdeeProfile: TDEE_PROFILE,
      nutrientStates: {
        ...defaultNutrientStates(),
        protein: { targeted: false, hidden: false },
      },
    });

    const clearedTdee = await people.updateSettings(updated.id, {
      ...targetInput(updated),
      tdeeProfile: null,
    });
    expect(clearedTdee).toMatchObject({
      tdeeProfile: null,
      nutrientOrder: order,
      nutrientStates: updated.nutrientStates,
    });
  });

  it('renames a profile and rejects a name owned by another profile', async () => {
    const { storage, people } = createTestPeople();
    const cole = await people.create({ name: 'Cole' });
    await people.create({ name: 'Sam' });

    const renamed = await people.rename(cole.id, { name: ' Nicole ' });

    expect(renamed).toMatchObject({ id: cole.id, name: 'Nicole' });
    expect(await people.findByName('cole')).toBeNull();
    expect(await people.findByName('nicole')).toEqual(renamed);
    const raw = await storage.snapshot.readAll();
    expect(raw.people.find((person) => person.id === cole.id)?.updatedAt).toBe(
      '2026-11-29T18:00:00.002Z',
    );

    await expect(people.rename(cole.id, { name: 'sam' })).rejects.toThrow(
      'User "sam" already exists',
    );
    await expect(
      people.rename(crypto.randomUUID(), { name: 'Nobody' }),
    ).rejects.toThrow('User not found');
  });

  it('rejects creating a duplicate active profile', async () => {
    const { people } = createTestPeople();
    await people.create({ name: 'Cole' });

    await expect(people.create({ name: ' cole ' })).rejects.toThrow(
      'User "cole" already exists',
    );
  });

  it('deletes a profile and tombstones its journal in one transaction', async () => {
    const { storage, people } = createTestPeople();
    const person = await people.create({ name: 'Cole' });
    const entry: StoredLogEntry = {
      id: crypto.randomUUID(),
      personId: person.id,
      loggedDate: '2026-11-29',
      loggedAt: '2026-11-29T08:00:00.000Z',
      name: 'Oats',
      calories: 300,
      protein: 10,
      carbs: 50,
      fat: 5,
      fibre: 8,
      salt: 0,
      sugar: 1,
      status: 'eaten',
      createdAt: '2026-11-29T08:00:00.000Z',
      updatedAt: '2026-11-29T08:00:00.000Z',
      deletedAt: null,
    };
    const item: StoredCatalogItem = {
      id: crypto.randomUUID(),
      personId: person.id,
      name: 'Oats',
      normalizedName: 'oats',
      calories: 300,
      protein: 10,
      carbs: 50,
      fat: 5,
      fibre: 8,
      salt: 0,
      sugar: 1,
      isFavorite: false,
      logCount: 1,
      lastLoggedAt: '2026-11-29T08:00:00.000Z',
      createdAt: '2026-11-29T08:00:00.000Z',
      updatedAt: '2026-11-29T08:00:00.000Z',
      deletedAt: null,
    };
    await storage.journal.write(async (transaction) => {
      await transaction.logs.put(entry);
      await transaction.catalog.put(item);
    });

    await people.delete(person.id);

    const contents = await storage.snapshot.readAll();
    const deletedPerson = contents.people.find(
      (candidate) => candidate.id === person.id,
    );
    const deletedEntry = contents.logEntries.find(
      (candidate) => candidate.id === entry.id,
    );
    const deletedItem = contents.catalogItems.find(
      (candidate) => candidate.id === item.id,
    );
    expect(deletedPerson?.deletedAt).toBe(deletedPerson?.updatedAt);
    expect(deletedEntry?.deletedAt).toBe(deletedPerson?.deletedAt);
    expect(deletedEntry?.updatedAt).toBe(deletedPerson?.deletedAt);
    expect(deletedItem?.deletedAt).toBe(deletedPerson?.deletedAt);
    expect(deletedItem?.updatedAt).toBe(deletedPerson?.deletedAt);
    expect(await people.list()).toEqual([]);
    expect(await people.findByName('Cole')).toBeNull();

    await people.delete(person.id);
    await expect(people.delete(crypto.randomUUID())).rejects.toThrow(
      'User not found',
    );
  });

  it('revives a deleted profile with the same id and fresh defaults', async () => {
    const { storage, people } = createTestPeople();
    const original = await people.create({
      name: 'Cole',
      tdeeProfile: TDEE_PROFILE,
    });
    await storage.journal.write(async (transaction) => {
      await transaction.logs.put({
        id: crypto.randomUUID(),
        personId: original.id,
        loggedDate: '2026-11-29',
        loggedAt: '2026-11-29T08:00:00.000Z',
        name: 'Banana',
        calories: 105,
        protein: 1,
        carbs: 27,
        fat: 0,
        fibre: 3,
        salt: 0,
        sugar: 14,
        status: 'eaten',
        createdAt: '2026-11-29T08:00:00.000Z',
        updatedAt: '2026-11-29T08:00:00.000Z',
        deletedAt: null,
      });
    });
    await people.delete(original.id);

    const revived = await people.create({ name: 'Cole' });

    expect(revived.id).toBe(original.id);
    expect(revived.tdeeProfile).toBeNull();
    expect(revived.targetCalories).toBe(2200);
    const contents = await storage.snapshot.readAll();
    expect(contents.people[0]).toMatchObject({
      id: original.id,
      createdAt: '2026-11-29T18:00:00.002Z',
      updatedAt: '2026-11-29T18:00:00.002Z',
      deletedAt: null,
    });
    expect(contents.logEntries[0]?.deletedAt).toBe('2026-11-29T18:00:00.001Z');
  });
});

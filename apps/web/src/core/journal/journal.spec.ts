import { emptyNutrientValues, type NutrientValues } from '@branz/contracts';
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createIndexedDbStorage } from '../storage';
import { createPeople } from '../people';
import { createJournal } from './journal';

function nutrients(overrides: Partial<NutrientValues> = {}): NutrientValues {
  return { ...emptyNutrientValues(), ...overrides };
}

function createTestJournal(now = new Date('2026-11-29T18:00:00.000Z')) {
  const storage = createIndexedDbStorage({
    databaseName: `branz-journal-test-${crypto.randomUUID()}`,
    now: () => now,
  });
  return {
    storage,
    people: createPeople(storage),
    journal: createJournal(storage),
  };
}

describe('createJournal', () => {
  it('logs entries, totals eaten and planned separately, and sorts by time', async () => {
    const { people, journal } = createTestJournal();
    const person = await people.create({ name: 'Cole' });
    await journal.log(person.id, {
      date: '2026-11-29',
      loggedAt: '2026-11-29T12:00:00.000Z',
      name: 'Lunch',
      ...nutrients({ calories: 500, protein: 40 }),
    });
    await journal.plan(person.id, {
      date: '2026-11-29',
      name: 'Dinner',
      ...nutrients({ calories: 700, protein: 50 }),
    });
    await journal.log(person.id, {
      date: '2026-11-29',
      loggedAt: '2026-11-29T08:00:00.000Z',
      name: 'Breakfast',
      ...nutrients({ calories: 300, protein: 20 }),
    });

    const day = await journal.day(person.id, '2026-11-29');

    expect(day.entries.map((entry) => entry.name)).toEqual([
      'Breakfast',
      'Lunch',
    ]);
    expect(day.plannedEntries.map((entry) => entry.name)).toEqual(['Dinner']);
    expect(day.totals).toEqual(nutrients({ calories: 800, protein: 60 }));
    expect(day.plannedTotals).toEqual(
      nutrients({ calories: 700, protein: 50 }),
    );
    expect(day).not.toHaveProperty('targets');
    expect(day).not.toHaveProperty('nutrientStates');
  });

  it('stores confidence and thoughts from parsed meals, preserving them on edit', async () => {
    const { people, journal } = createTestJournal();
    const person = await people.create({ name: 'Cole' });
    const [entry] = await journal.logMany(person.id, '2026-11-29', [
      {
        name: 'Cashews',
        ...nutrients({ calories: 180, protein: 5, carbs: 10 }),
        confidence: 3,
        thoughts: 'Guessed a small handful based on the vague amount.',
      },
    ]);

    expect(entry).toMatchObject({
      confidence: 3,
      thoughts: 'Guessed a small handful based on the vague amount.',
    });
    expect(
      (await journal.day(person.id, '2026-11-29')).entries[0],
    ).toMatchObject({
      confidence: 3,
      thoughts: 'Guessed a small handful based on the vague amount.',
    });

    const edited = await journal.edit(person.id, entry.id, {
      name: 'Cashews',
      ...nutrients({ calories: 200, protein: 6, carbs: 11 }),
    });

    expect(edited).toMatchObject({
      confidence: 3,
      thoughts: 'Guessed a small handful based on the vague amount.',
    });
  });

  it('projects eaten entries into the catalog and revives tombstoned items', async () => {
    const { people, journal } = createTestJournal();
    const person = await people.create({ name: 'Cole' });
    await journal.log(person.id, {
      date: '2026-11-29',
      name: 'Banana',
      ...nutrients({ calories: 105, protein: 1, carbs: 27 }),
    });
    await journal.log(person.id, {
      date: '2026-11-29',
      name: ' banana ',
      ...nutrients({ calories: 110, protein: 1, carbs: 28 }),
    });

    const catalog = await journal.catalog(person.id);
    expect(catalog).toHaveLength(1);
    expect(catalog[0]).toMatchObject({
      name: 'Banana',
      calories: 110,
      logCount: 2,
    });

    const itemId = catalog[0]!.id;
    await journal.deleteCatalogItem(person.id, itemId);
    expect(await journal.catalog(person.id)).toEqual([]);

    await journal.log(person.id, {
      date: '2026-11-29',
      name: 'Banana',
      ...nutrients({ calories: 120, protein: 2, carbs: 30 }),
    });
    expect(await journal.catalog(person.id)).toEqual([
      expect.objectContaining({
        id: itemId,
        name: 'Banana',
        calories: 120,
        logCount: 1,
      }),
    ]);
  });

  it('keeps planned entries out of the catalog until marked eaten', async () => {
    const now = new Date('2026-11-29T18:00:00.000Z');
    const { people, journal } = createTestJournal(now);
    const person = await people.create({ name: 'Cole' });
    const [planned] = await journal.logMany(
      person.id,
      '2026-11-27',
      [
        {
          name: 'Leftovers',
          ...nutrients({ calories: 400, protein: 25, carbs: 45 }),
        },
      ],
      'planned',
    );

    expect(planned.status).toBe('planned');
    expect(await journal.catalog(person.id)).toEqual([]);

    const eaten = await journal.markEaten(person.id, planned.id);

    expect(eaten).toMatchObject({
      id: planned.id,
      status: 'eaten',
      loggedDate: '2026-11-27',
    });
    expect(await journal.catalog(person.id)).toEqual([
      expect.objectContaining({ name: 'Leftovers', logCount: 1 }),
    ]);
    expect(await journal.day(person.id, '2026-11-27')).toMatchObject({
      plannedEntries: [],
      entries: [expect.objectContaining({ id: planned.id })],
    });
  });

  it('quick-logs catalog items with optional planned status', async () => {
    const { people, journal } = createTestJournal();
    const person = await people.create({ name: 'Cole' });
    const item = await journal.createCatalogItem(person.id, {
      name: 'Oats',
      ...nutrients({ calories: 300, protein: 10, carbs: 54 }),
    });

    await journal.quickLog(person.id, {
      catalogItemIds: [item.id],
      date: '2026-11-29',
      status: 'planned',
    });
    expect(
      (await journal.day(person.id, '2026-11-29')).plannedEntries,
    ).toHaveLength(1);
    expect(await journal.catalog(person.id)).toEqual([
      expect.objectContaining({ id: item.id, logCount: 0 }),
    ]);

    await journal.quickLog(person.id, {
      catalogItemIds: [item.id],
      date: '2026-11-29',
    });
    expect(await journal.catalog(person.id)).toEqual([
      expect.objectContaining({ id: item.id, logCount: 1 }),
    ]);
  });

  it('edits entries, moves them by logged time, and logs copies as new', async () => {
    const { people, journal } = createTestJournal();
    const person = await people.create({ name: 'Cole' });
    const entry = await journal.log(person.id, {
      date: '2026-11-29',
      loggedAt: '2026-11-29T12:00:00.000Z',
      name: 'Banana',
      ...nutrients({ calories: 105, protein: 1, carbs: 27 }),
    });

    const moved = await journal.edit(person.id, entry.id, {
      name: 'Banana',
      ...nutrients({ calories: 105, protein: 1, carbs: 27 }),
      loggedAt: '2026-11-30T17:30:00.000Z',
    });
    expect(moved.loggedDate).toBe('2026-11-30');
    expect((await journal.day(person.id, '2026-11-29')).entries).toEqual([]);
    expect(
      (await journal.day(person.id, '2026-11-30')).entries[0],
    ).toMatchObject({ id: entry.id, loggedAt: '2026-11-30T17:30:00.000Z' });

    const copy = await journal.logAsNew(person.id, {
      date: '2026-12-01',
      loggedAt: '2026-12-01T09:00:00.000Z',
      name: 'Banana',
      ...nutrients({ calories: 105, protein: 1, carbs: 27 }),
    });
    expect(copy.id).not.toBe(entry.id);
    expect((await journal.day(person.id, '2026-12-01')).entries).toHaveLength(
      1,
    );
  });

  it('lists entries in an inclusive date range without tombstones', async () => {
    const { people, journal, storage } = createTestJournal();
    const person = await people.create({ name: 'Cole' });
    await journal.logMany(person.id, '2026-11-28', [
      { name: 'Friday', ...nutrients({ calories: 100 }) },
    ]);
    const [saturday] = await journal.logMany(person.id, '2026-11-29', [
      { name: 'Saturday', ...nutrients({ calories: 200 }) },
      { name: 'Saturday snack', ...nutrients({ calories: 50 }) },
    ]);
    await journal.logMany(person.id, '2026-11-30', [
      { name: 'Sunday', ...nutrients({ calories: 300 }) },
    ]);
    await journal.delete(person.id, saturday!.id);

    const entries = await journal.range(person.id, '2026-11-29', '2026-11-30');
    expect(entries.map((entry) => entry.name)).toEqual([
      'Saturday snack',
      'Sunday',
    ]);
    const raw = await storage.snapshot.readAll();
    expect(
      raw.logEntries.find((entry) => entry.id === saturday!.id)?.deletedAt,
    ).not.toBeNull();
  });

  it('updates catalog items, favorites, recent use, and rejects duplicate names', async () => {
    const { people, journal } = createTestJournal();
    const person = await people.create({ name: 'Cole' });
    const item = await journal.createCatalogItem(person.id, {
      name: 'Oats',
      ...nutrients({ calories: 300, protein: 10, carbs: 54 }),
    });
    const other = await journal.createCatalogItem(person.id, {
      name: 'Toast',
      ...nutrients({ calories: 200, protein: 6, carbs: 35 }),
    });

    const updated = await journal.updateCatalogItem(person.id, item.id, {
      name: 'Oats with milk',
      ...nutrients({ calories: 420, protein: 18, carbs: 60 }),
    });
    const favorite = await journal.setCatalogFavorite(person.id, item.id, true);
    expect(updated).toMatchObject({ name: 'Oats with milk', calories: 420 });
    expect(favorite.isFavorite).toBe(true);

    await expect(
      journal.updateCatalogItem(person.id, item.id, {
        name: ' toast ',
        ...nutrients({ calories: 1 }),
      }),
    ).rejects.toThrow('CatalogItem "toast" already exists');

    const recent = await journal.markCatalogItemRecent(person.id, item.id);
    expect(recent.lastLoggedAt > item.lastLoggedAt).toBe(true);
    expect((await journal.day(person.id, '2026-11-29')).entries).toEqual([]);

    await journal.deleteCatalogItem(person.id, item.id);
    expect((await journal.catalog(person.id)).map((entry) => entry.id)).toEqual(
      [other.id],
    );
  });

  it('sorts the catalog by favorite, log count, then name and tombstones records', async () => {
    const { people, journal, storage } = createTestJournal();
    const person = await people.create({ name: 'Cole' });
    await journal.createCatalogItem(person.id, {
      name: 'Zucchini',
      ...nutrients(),
    });
    await journal.createCatalogItem(person.id, {
      name: 'Apple',
      ...nutrients(),
    });
    await journal.logMany(person.id, '2026-11-29', [
      { name: 'Zucchini', ...nutrients() },
      { name: 'Zucchini', ...nutrients() },
    ]);

    expect((await journal.catalog(person.id)).map((item) => item.name)).toEqual(
      ['Zucchini', 'Apple'],
    );

    const apple = (await journal.catalog(person.id))[1]!;
    await journal.deleteCatalogItem(person.id, apple.id);
    const raw = await storage.snapshot.readAll();
    expect(
      raw.catalogItems.find((item) => item.id === apple.id)?.deletedAt,
    ).not.toBeNull();
  });

  it('rejects missing people, deleted people, and bad dates', async () => {
    const { people, journal } = createTestJournal();
    const person = await people.create({ name: 'Cole' });
    await journal.log(person.id, {
      date: '2026-11-29',
      name: 'Banana',
      ...nutrients(),
    });

    await expect(
      journal.day(crypto.randomUUID(), '2026-11-29'),
    ).rejects.toThrow('User not found');
    await expect(
      journal.log(crypto.randomUUID(), {
        date: '2026-11-29',
        name: 'Banana',
        ...nutrients(),
      }),
    ).rejects.toThrow('User not found');
    await expect(journal.day(person.id, 'not-a-date')).rejects.toThrow(
      'Invalid date format. Expected YYYY-MM-DD',
    );

    await people.delete(person.id);
    await expect(journal.day(person.id, '2026-11-29')).rejects.toThrow(
      'User not found',
    );
  });

  it('keeps tombstones and stable ids when records are revived', async () => {
    const { people, journal, storage } = createTestJournal();
    const person = await people.create({ name: 'Cole' });
    const item = await journal.createCatalogItem(person.id, {
      name: 'Oats',
      ...nutrients({ calories: 300 }),
    });
    await journal.deleteCatalogItem(person.id, item.id);

    const revived = await journal.createCatalogItem(person.id, {
      name: ' Oats ',
      ...nutrients({ calories: 350 }),
    });

    expect(revived).toMatchObject({
      id: item.id,
      name: 'Oats',
      calories: 350,
      logCount: 0,
    });

    const entries = await journal.logMany(person.id, '2026-11-29', [
      { name: 'Egg', ...nutrients({ calories: 70 }) },
    ]);
    const entry = entries[0]!;
    await journal.delete(person.id, entry.id);
    const raw = await storage.snapshot.readAll();
    expect(
      raw.logEntries.find((candidate) => candidate.id === entry.id)?.deletedAt,
    ).not.toBeNull();
  });
});

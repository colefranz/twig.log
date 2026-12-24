import {
  emptyNutrientValues,
  toTargetFields,
  type NutrientValues,
} from '@branz/contracts';
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createIndexedDbStorageAdapter } from './indexed-db-storage-adapter';

function nutrients(overrides: Partial<NutrientValues> = {}): NutrientValues {
  return { ...emptyNutrientValues(), ...overrides };
}

function databaseName(): string {
  return `branz-calories-test-${crypto.randomUUID()}`;
}

describe('createIndexedDbStorageAdapter', () => {
  it('persists people, targets, logs, and catalog items across instances', async () => {
    const name = databaseName();
    const first = createIndexedDbStorageAdapter({ databaseName: name });
    const person = await first.createPerson({ name: ' Cole ' });
    const updated = await first.updateNutrientSettings(person.id, {
      ...toTargetFields(
        nutrients({ calories: 2400, protein: 180, carbs: 250 }),
      ),
      tdeeProfile: {
        ageYears: 34,
        sex: 'male',
        weeklyRateLb: 0,
        heightCm: 180,
        weightKg: 90,
        activityLevel: 'active',
        unitSystem: 'metric',
      },
    });
    const item = await first.createCatalogItem(person.id, {
      name: 'Greek Yogurt',
      ...nutrients({ calories: 150, protein: 20, carbs: 12 }),
    });
    await first.quickLogCatalogItems(person.id, {
      catalogItemIds: [item.id],
      date: '2026-11-29',
    });

    const second = createIndexedDbStorageAdapter({ databaseName: name });
    const found = await second.findPersonByName('cole');
    const meals = await second.getDailyMeals(person.id, '2026-11-29');
    const catalog = await second.listCatalogItems(person.id);

    expect(found).toEqual(updated);
    expect(meals.totals).toEqual(
      nutrients({ calories: 150, protein: 20, carbs: 12 }),
    );
    expect(meals.targets).toEqual(
      nutrients({ calories: 2400, protein: 180, carbs: 250 }),
    );
    expect(meals.entries[0]).toMatchObject({
      name: 'Greek Yogurt',
      calories: 150,
    });
    expect(catalog[0]).toMatchObject({ name: 'Greek Yogurt', logCount: 1 });
  });

  it('derives starting targets when a person is created with a TDEE profile', async () => {
    const adapter = createIndexedDbStorageAdapter({
      databaseName: databaseName(),
    });
    const person = await adapter.createPerson({
      name: 'Cole',
      tdeeProfile: {
        ageYears: 22,
        sex: 'female',
        weeklyRateLb: 0,
        heightCm: 165,
        weightKg: 63,
        activityLevel: 'low-active',
        unitSystem: 'metric',
      },
    });

    const meals = await adapter.getDailyMeals(person.id, '2026-11-29');

    expect(meals.targets).toMatchObject({
      calories: 2275,
      protein: 114,
      carbs: 284,
      fat: 76,
      fibre: 32,
    });
    expect(person.tdeeProfile?.activityLevel).toBe('low-active');
  });

  it('renames a person', async () => {
    const adapter = createIndexedDbStorageAdapter({
      databaseName: databaseName(),
    });
    const person = await adapter.createPerson({ name: 'Cole' });

    const renamed = await adapter.updatePerson(person.id, { name: ' Nicole ' });

    expect(renamed).toMatchObject({ id: person.id, name: 'Nicole' });
    expect(await adapter.findPersonByName('cole')).toBeNull();
    expect(await adapter.findPersonByName('nicole')).toMatchObject({
      id: person.id,
    });
  });

  it('rejects renaming a person to a taken name', async () => {
    const adapter = createIndexedDbStorageAdapter({
      databaseName: databaseName(),
    });
    const person = await adapter.createPerson({ name: 'Cole' });
    await adapter.createPerson({ name: 'Sam' });

    await expect(
      adapter.updatePerson(person.id, { name: 'sam' }),
    ).rejects.toThrow('User "sam" already exists');
  });

  it('creates parsed log entries and keeps the newest values for matching catalog items', async () => {
    const adapter = createIndexedDbStorageAdapter({
      databaseName: databaseName(),
    });
    const person = await adapter.createPerson({ name: 'Cole' });
    const entries = await adapter.createLogEntries(person.id, '2026-11-29', [
      {
        name: 'Banana',
        ...nutrients({ calories: 105, protein: 1, carbs: 27 }),
      },
      {
        name: ' banana ',
        ...nutrients({ calories: 110, protein: 1, carbs: 28 }),
      },
    ]);

    const catalog = await adapter.listCatalogItems(person.id);
    expect(entries).toHaveLength(2);
    expect(catalog).toHaveLength(1);
    expect(catalog[0]).toMatchObject({
      name: 'Banana',
      calories: 110,
      logCount: 2,
    });

    const updated = await adapter.updateLogEntry(person.id, entries[0].id, {
      name: 'Banana (large)',
      ...nutrients({ calories: 120, protein: 1, carbs: 31 }),
    });
    await adapter.deleteLogEntry(person.id, entries[1].id);
    const meals = await adapter.getDailyMeals(person.id, '2026-11-29');

    expect(updated.name).toBe('Banana (large)');
    expect(meals.entries).toHaveLength(1);
    expect(meals.totals).toEqual(
      nutrients({ calories: 120, protein: 1, carbs: 31 }),
    );
  });

  it('keeps planned entries separate until they are marked eaten', async () => {
    const now = new Date('2026-11-29T18:00:00.000Z');
    const adapter = createIndexedDbStorageAdapter({
      databaseName: databaseName(),
      now: () => now,
    });
    const person = await adapter.createPerson({ name: 'Cole' });
    const [planned] = await adapter.createLogEntries(
      person.id,
      '2026-11-29',
      [
        {
          name: 'Packed lunch',
          ...nutrients({ calories: 550, protein: 35, carbs: 60 }),
        },
      ],
      'planned',
    );

    const before = await adapter.getDailyMeals(person.id, '2026-11-29');
    expect(before.entries).toEqual([]);
    expect(before.totals).toEqual(nutrients());
    expect(before.plannedEntries).toHaveLength(1);
    expect(before.plannedTotals).toEqual(
      nutrients({ calories: 550, protein: 35, carbs: 60 }),
    );
    expect(await adapter.listCatalogItems(person.id)).toEqual([]);

    await adapter.markLogEntryEaten(person.id, planned.id);

    const after = await adapter.getDailyMeals(person.id, '2026-11-29');
    expect(after.plannedEntries).toEqual([]);
    expect(after.entries[0]).toMatchObject({
      id: planned.id,
      status: 'eaten',
      name: 'Packed lunch',
    });
    expect(after.totals).toEqual(
      nutrients({ calories: 550, protein: 35, carbs: 60 }),
    );
    expect(await adapter.listCatalogItems(person.id)).toEqual([
      expect.objectContaining({ name: 'Packed lunch', logCount: 1 }),
    ]);
  });

  it('lists log entries within an inclusive date range', async () => {
    const adapter = createIndexedDbStorageAdapter({
      databaseName: databaseName(),
    });
    const person = await adapter.createPerson({ name: 'Cole' });
    await adapter.createLogEntries(person.id, '2026-11-28', [
      { name: 'Friday', ...nutrients({ calories: 100 }) },
    ]);
    await adapter.createLogEntries(person.id, '2026-11-29', [
      { name: 'Saturday', ...nutrients({ calories: 200 }) },
      { name: 'Saturday snack', ...nutrients({ calories: 50 }) },
    ]);
    await adapter.createLogEntries(person.id, '2026-11-30', [
      { name: 'Sunday', ...nutrients({ calories: 300 }) },
    ]);

    const entries = await adapter.listLogEntries(
      person.id,
      '2026-11-29',
      '2026-11-30',
    );

    expect(entries.map((entry) => entry.name)).toEqual([
      'Saturday',
      'Saturday snack',
      'Sunday',
    ]);
  });

  it('quick-logs catalog items as planned without promoting them', async () => {
    const adapter = createIndexedDbStorageAdapter({
      databaseName: databaseName(),
    });
    const person = await adapter.createPerson({ name: 'Cole' });
    const item = await adapter.createCatalogItem(person.id, {
      name: 'Oats',
      ...nutrients({ calories: 300, protein: 10, carbs: 54 }),
    });

    await adapter.quickLogCatalogItems(person.id, {
      catalogItemIds: [item.id],
      date: '2026-11-29',
      status: 'planned',
    });

    const meals = await adapter.getDailyMeals(person.id, '2026-11-29');
    expect(meals.entries).toEqual([]);
    expect(meals.plannedEntries[0]).toMatchObject({
      name: 'Oats',
      status: 'planned',
    });
    expect(await adapter.listCatalogItems(person.id)).toEqual([
      expect.objectContaining({ id: item.id, logCount: 0 }),
    ]);
  });

  it('marks planned entries eaten on their planned date', async () => {
    const now = new Date('2026-11-29T18:00:00.000Z');
    const adapter = createIndexedDbStorageAdapter({
      databaseName: databaseName(),
      now: () => now,
    });
    const person = await adapter.createPerson({ name: 'Cole' });
    const [planned] = await adapter.createLogEntries(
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

    await adapter.markLogEntryEaten(person.id, planned.id);

    const plannedDay = await adapter.getDailyMeals(person.id, '2026-11-27');
    const currentDay = await adapter.getDailyMeals(person.id, '2026-11-29');

    expect(plannedDay.plannedEntries).toEqual([]);
    expect(plannedDay.entries[0]).toMatchObject({
      id: planned.id,
      status: 'eaten',
      loggedDate: '2026-11-27',
    });
    expect(currentDay.entries).toEqual([]);
  });

  it('moves a log entry to the day of its edited logged time', async () => {
    const adapter = createIndexedDbStorageAdapter({
      databaseName: databaseName(),
    });
    const person = await adapter.createPerson({ name: 'Cole' });
    const entry = await adapter.createLogEntry(person.id, {
      date: '2026-11-29',
      loggedAt: '2026-11-29T12:00:00.000Z',
      name: 'Banana',
      ...nutrients({ calories: 105, protein: 1, carbs: 27 }),
    });

    await adapter.updateLogEntry(person.id, entry.id, {
      name: 'Banana',
      ...nutrients({ calories: 105, protein: 1, carbs: 27 }),
      loggedAt: '2026-11-30T17:30:00.000Z',
    });

    const original = await adapter.getDailyMeals(person.id, '2026-11-29');
    const moved = await adapter.getDailyMeals(person.id, '2026-11-30');

    expect(original.entries).toEqual([]);
    expect(moved.entries[0]).toMatchObject({
      id: entry.id,
      loggedDate: '2026-11-30',
      loggedAt: '2026-11-30T17:30:00.000Z',
    });
  });

  it('updates, favorites, and deletes catalog items', async () => {
    const adapter = createIndexedDbStorageAdapter({
      databaseName: databaseName(),
    });
    const person = await adapter.createPerson({ name: 'Cole' });
    const item = await adapter.createCatalogItem(person.id, {
      name: 'Oats',
      ...nutrients({ calories: 300, protein: 10, carbs: 54 }),
    });

    const updated = await adapter.updateCatalogItem(person.id, item.id, {
      name: 'Oats with milk',
      ...nutrients({ calories: 420, protein: 18, carbs: 60 }),
    });
    const favorite = await adapter.setCatalogFavorite(person.id, item.id, true);
    expect(updated).toMatchObject({ name: 'Oats with milk', calories: 420 });
    expect(favorite.isFavorite).toBe(true);

    await adapter.deleteCatalogItem(person.id, item.id);
    expect(await adapter.listCatalogItems(person.id)).toEqual([]);
  });

  it('marks a catalog item recent without logging it', async () => {
    const adapter = createIndexedDbStorageAdapter({
      databaseName: databaseName(),
    });
    const person = await adapter.createPerson({ name: 'Cole' });
    const item = await adapter.createCatalogItem(person.id, {
      name: 'Oats',
      ...nutrients({ calories: 300, protein: 10, carbs: 54 }),
    });

    const recent = await adapter.markCatalogItemRecent(person.id, item.id);

    expect(recent.lastLoggedAt > item.lastLoggedAt).toBe(true);
    expect(await adapter.getDailyMeals(person.id, '2026-11-29')).toMatchObject({
      entries: [],
    });
  });

  it('deletes a person with their logs and catalog items', async () => {
    const adapter = createIndexedDbStorageAdapter({
      databaseName: databaseName(),
    });
    const person = await adapter.createPerson({ name: 'Cole' });
    const item = await adapter.createCatalogItem(person.id, {
      name: 'Oats',
      ...nutrients({ calories: 300, protein: 10, carbs: 54 }),
    });
    await adapter.quickLogCatalogItems(person.id, {
      catalogItemIds: [item.id],
      date: '2026-11-29',
    });

    await adapter.deletePerson(person.id);

    expect(await adapter.findPersonByName('Cole')).toBeNull();
    expect(await adapter.listCatalogItems(person.id)).toEqual([]);
    await expect(
      adapter.getDailyMeals(person.id, '2026-11-29'),
    ).rejects.toThrow('User not found');
  });

  it('keeps deleted records as tombstones so a restore cannot revive them', async () => {
    const name = databaseName();
    const source = createIndexedDbStorageAdapter({ databaseName: name });
    const person = await source.createPerson({ name: 'Cole' });
    const entries = await source.createLogEntries(person.id, '2026-11-29', [
      {
        name: 'Banana',
        ...nutrients({ calories: 105, protein: 1, carbs: 27 }),
      },
    ]);
    const item = await source.createCatalogItem(person.id, {
      name: 'Oats',
      ...nutrients({ calories: 300, protein: 10, carbs: 54 }),
    });
    await source.deleteLogEntry(person.id, entries[0].id);
    await source.deleteCatalogItem(person.id, item.id);

    const snapshot = await source.exportSnapshot();
    expect(snapshot.logEntries[0]?.deletedAt).not.toBeNull();
    expect(
      snapshot.catalogItems.find((candidate) => candidate.id === item.id)
        ?.deletedAt,
    ).not.toBeNull();

    const target = createIndexedDbStorageAdapter({
      databaseName: databaseName(),
    });
    await target.importSnapshot(snapshot);

    expect(await target.getDailyMeals(person.id, '2026-11-29')).toMatchObject({
      entries: [],
    });
    expect(await target.listCatalogItems(person.id)).not.toContainEqual(
      expect.objectContaining({ id: item.id }),
    );
  });

  it('revives a deleted catalog item when the same food is logged again', async () => {
    const adapter = createIndexedDbStorageAdapter({
      databaseName: databaseName(),
    });
    const person = await adapter.createPerson({ name: 'Cole' });
    const item = await adapter.createCatalogItem(person.id, {
      name: 'Oats',
      ...nutrients({ calories: 300, protein: 10, carbs: 54 }),
    });
    await adapter.deleteCatalogItem(person.id, item.id);

    await adapter.createLogEntry(person.id, {
      date: '2026-11-29',
      name: 'Oats',
      ...nutrients({ calories: 310, protein: 11, carbs: 55 }),
    });

    expect(await adapter.listCatalogItems(person.id)).toEqual([
      expect.objectContaining({ id: item.id, logCount: 1, calories: 310 }),
    ]);
  });

  it('revives a deleted person with the same name and no old logs', async () => {
    const adapter = createIndexedDbStorageAdapter({
      databaseName: databaseName(),
    });
    const person = await adapter.createPerson({ name: 'Cole' });
    await adapter.createLogEntry(person.id, {
      date: '2026-11-29',
      name: 'Banana',
      ...nutrients({ calories: 105, protein: 1, carbs: 27 }),
    });
    await adapter.deletePerson(person.id);

    const revived = await adapter.createPerson({ name: 'Cole' });

    expect(revived.id).toBe(person.id);
    expect(await adapter.getDailyMeals(person.id, '2026-11-29')).toMatchObject({
      entries: [],
    });
  });

  it('exports a snapshot and restores it over existing data', async () => {
    const source = createIndexedDbStorageAdapter({
      databaseName: databaseName(),
    });
    const person = await source.createPerson({ name: 'Cole' });
    const item = await source.createCatalogItem(person.id, {
      name: 'Oats',
      ...nutrients({ calories: 300, protein: 10, carbs: 54 }),
    });
    await source.quickLogCatalogItems(person.id, {
      catalogItemIds: [item.id],
      date: '2026-11-29',
    });
    const snapshot = await source.exportSnapshot();

    const target = createIndexedDbStorageAdapter({
      databaseName: databaseName(),
    });
    const stale = await target.createPerson({ name: 'Stale' });
    const staleItem = await target.createCatalogItem(stale.id, {
      name: 'Stale food',
      ...nutrients({ calories: 100, protein: 1, carbs: 1 }),
    });
    await target.quickLogCatalogItems(stale.id, {
      catalogItemIds: [staleItem.id],
      date: '2026-11-28',
    });
    await target.importSnapshot(snapshot);

    const restored = await target.findPersonByName('cole');
    const meals = await target.getDailyMeals(person.id, '2026-11-29');
    const catalog = await target.listCatalogItems(person.id);

    expect(snapshot.version).toBe(1);
    expect(await target.findPersonByName('Stale')).toBeNull();
    expect(await target.listCatalogItems(stale.id)).toEqual([]);
    expect(restored).toMatchObject({ id: person.id, name: 'Cole' });
    expect(meals.entries).toHaveLength(1);
    expect(catalog).toHaveLength(1);
  });

  it('reads and writes arbitrary settings', async () => {
    const adapter = createIndexedDbStorageAdapter({
      databaseName: databaseName(),
    });

    expect(await adapter.readSetting('offlineQueue')).toBeNull();
    await adapter.writeSetting('offlineQueue', '[{"id":"1"}]');
    expect(await adapter.readSetting('offlineQueue')).toBe('[{"id":"1"}]');
    await adapter.writeSetting('offlineQueue', null);
    expect(await adapter.readSetting('offlineQueue')).toBeNull();
  });

  it('carries the Gemini API key in snapshots', async () => {
    const source = createIndexedDbStorageAdapter({
      databaseName: databaseName(),
    });
    await source.writeGeminiApiKey('  test-gemini-key ');

    const snapshot = await source.exportSnapshot();
    expect(snapshot.geminiApiKey).toBe('test-gemini-key');

    const target = createIndexedDbStorageAdapter({
      databaseName: databaseName(),
    });
    await target.importSnapshot(snapshot);

    expect(await target.readGeminiApiKey()).toBe('test-gemini-key');
  });
});

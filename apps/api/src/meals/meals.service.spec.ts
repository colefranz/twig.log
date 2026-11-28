import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type Person } from '../entities/person.entity.js';
import { MealsService } from './meals.service.js';

describe('MealsService', () => {
  const person = {
    id: '00000000-0000-0000-0000-000000000001',
    name: 'cole',
    targetCalories: 2400,
    targetProtein: 180,
    targetCarbs: 240,
    macroProfile: null,
    logEntries: [],
    createdAt: new Date(),
  } satisfies Person;

  let logEntryRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  let geminiService: {
    parseMeals: ReturnType<typeof vi.fn>;
    suggestMeals: ReturnType<typeof vi.fn>;
  };
  let catalogItemsService: {
    recordLogEntries: ReturnType<typeof vi.fn>;
    findOneOrThrow: ReturnType<typeof vi.fn>;
    recordQuickLog: ReturnType<typeof vi.fn>;
  };
  let service: MealsService;

  beforeEach(() => {
    logEntryRepo = {
      find: vi.fn(),
      findOne: vi.fn(),
      create: vi.fn((data) => data),
      save: vi.fn(),
      delete: vi.fn(),
    };
    geminiService = {
      parseMeals: vi.fn(),
      suggestMeals: vi.fn(),
    };
    catalogItemsService = {
      recordLogEntries: vi.fn().mockResolvedValue(undefined),
      findOneOrThrow: vi.fn(),
      recordQuickLog: vi.fn(),
    };
    service = new MealsService(
      logEntryRepo as never,
      geminiService as never,
      catalogItemsService as never,
    );
  });

  it('computes totals and returns targets for a date', async () => {
    const now = new Date('2026-11-24T12:00:00Z');
    logEntryRepo.find.mockResolvedValue([
      {
        id: 'm1',
        personId: person.id,
        loggedDate: '2026-11-24',
        name: 'Banana',
        calories: 105,
        protein: 1,
        carbs: 27,
        createdAt: now,
      },
      {
        id: 'm2',
        personId: person.id,
        loggedDate: '2026-11-24',
        name: 'Protein Shake',
        calories: 200,
        protein: 30,
        carbs: 8,
        createdAt: now,
      },
    ]);

    const result = await service.getDailyMeals(person, '2026-11-24');
    expect(result.totals).toEqual({ calories: 305, protein: 31, carbs: 35 });
    expect(result.targets).toEqual({
      calories: 2400,
      protein: 180,
      carbs: 240,
    });
    expect(result.entries).toHaveLength(2);
  });

  it('parses raw text into entries', async () => {
    const now = new Date('2026-11-24T12:00:00Z');
    geminiService.parseMeals.mockResolvedValue([
      { name: 'Coffee with cream (x2)', calories: 100, protein: 1, carbs: 2 },
    ]);
    logEntryRepo.save.mockResolvedValue([
      {
        id: 'm1',
        personId: person.id,
        loggedDate: '2026-11-24',
        name: 'Coffee with cream (x2)',
        calories: 100,
        protein: 1,
        carbs: 2,
        createdAt: now,
      },
    ]);

    const saved = await service.parseAndLog(person, {
      date: '2026-11-24',
      rawText: '2 coffees',
      images: [],
      catalogItemIds: [],
    });

    expect(geminiService.parseMeals).toHaveBeenCalledWith('2 coffees', [], []);
    expect(saved).toHaveLength(1);
    expect(saved[0].name).toBe('Coffee with cream (x2)');
  });

  it('passes attached catalog foods to the parser', async () => {
    const catalogItem = {
      id: 'c1',
      personId: person.id,
      name: 'Peanut Butter Sandwich',
      normalizedName: 'peanut butter sandwich',
      calories: 350,
      protein: 15,
      carbs: 40,
      isFavorite: false,
      logCount: 3,
      lastLoggedAt: new Date('2026-11-20T12:00:00Z'),
      createdAt: new Date('2026-11-20T12:00:00Z'),
    };
    catalogItemsService.findOneOrThrow.mockResolvedValue(catalogItem);
    geminiService.parseMeals.mockResolvedValue([
      {
        name: 'Peanut Butter Sandwich (half)',
        calories: 175,
        protein: 8,
        carbs: 20,
      },
    ]);
    logEntryRepo.save.mockImplementation(async (entries) =>
      entries.map((entry, i) => ({
        ...entry,
        id: `m-parsed-${i}`,
        createdAt: new Date('2026-11-24T12:00:00Z'),
      })),
    );

    const saved = await service.parseAndLog(person, {
      date: '2026-11-24',
      rawText: 'had half of this',
      images: [],
      catalogItemIds: ['c1'],
    });

    expect(geminiService.parseMeals).toHaveBeenCalledWith(
      'had half of this',
      [],
      [
        {
          name: 'Peanut Butter Sandwich',
          calories: 350,
          protein: 15,
          carbs: 40,
        },
      ],
    );
    expect(saved[0].calories).toBe(175);
  });

  it('creates a log entry for a date', async () => {
    logEntryRepo.save.mockImplementation(async (entry) => ({
      ...entry,
      id: 'm-new',
      createdAt: new Date('2026-11-24T12:00:00Z'),
    }));

    const entry = await service.createEntry(person, {
      date: '2026-11-24',
      name: 'Greek Yogurt',
      calories: 150,
      protein: 20,
      carbs: 12,
    });

    expect(entry).toMatchObject({
      id: 'm-new',
      loggedDate: '2026-11-24',
      name: 'Greek Yogurt',
      calories: 150,
      protein: 20,
      carbs: 12,
    });
  });

  it('updates an existing log entry', async () => {
    const existing = {
      id: 'm1',
      personId: person.id,
      loggedDate: '2026-11-24',
      name: 'Banana',
      calories: 105,
      protein: 1,
      carbs: 27,
      createdAt: new Date('2026-11-24T12:00:00Z'),
    };
    logEntryRepo.findOne.mockResolvedValue(existing);
    logEntryRepo.save.mockImplementation(async (entry) => entry);

    const entry = await service.updateEntry(person, 'm1', {
      name: 'Banana (large)',
      calories: 120,
      protein: 1,
      carbs: 31,
    });

    expect(logEntryRepo.findOne).toHaveBeenCalledWith({
      where: { id: 'm1', personId: person.id },
    });
    expect(entry).toMatchObject({
      name: 'Banana (large)',
      calories: 120,
      carbs: 31,
    });
  });

  it('throws NotFoundException when deleting missing entry', async () => {
    logEntryRepo.delete.mockResolvedValue({ affected: 0 });
    await expect(service.deleteEntry(person, 'm-missing')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('passes remaining macros to suggestMeals', async () => {
    logEntryRepo.find.mockResolvedValue([
      {
        id: 'm1',
        personId: person.id,
        loggedDate: '2026-11-24',
        name: 'Lunch',
        calories: 700,
        protein: 60,
        carbs: 70,
        createdAt: new Date(),
      },
    ]);
    geminiService.suggestMeals.mockResolvedValue({
      suggestions: [
        {
          name: 'Greek Yogurt Bowl',
          description: 'High protein snack',
          calories: 250,
          protein: 25,
          carbs: 20,
        },
      ],
    });

    const res = await service.suggestMeals(person, '2026-11-24');
    expect(geminiService.suggestMeals).toHaveBeenCalledWith(expect.any(Array), {
      calories: 1700,
      protein: 120,
      carbs: 170,
    });
    expect(res.suggestions).toHaveLength(1);
  });

  it('quick-logs catalog items without calling Gemini', async () => {
    const now = new Date('2026-11-25T12:00:00Z');
    const catalogItem = {
      id: 'c1',
      personId: person.id,
      name: 'Protein Shake',
      normalizedName: 'protein shake',
      calories: 200,
      protein: 30,
      carbs: 8,
      isFavorite: true,
      logCount: 5,
      lastLoggedAt: now,
      createdAt: now,
    };
    catalogItemsService.findOneOrThrow.mockResolvedValue(catalogItem);
    logEntryRepo.save.mockImplementation(async (entries) =>
      entries.map((entry, i) => ({
        ...entry,
        id: `m-quick-${i}`,
        createdAt: now,
      })),
    );

    const entries = await service.quickLog(person, {
      catalogItemIds: ['c1'],
      date: '2026-11-25',
    });

    expect(geminiService.parseMeals).not.toHaveBeenCalled();
    expect(catalogItemsService.recordQuickLog).toHaveBeenCalledWith(
      catalogItem,
    );
    expect(entries).toHaveLength(1);
    expect(entries[0].name).toBe('Protein Shake');
    expect(entries[0].calories).toBe(200);
  });
});

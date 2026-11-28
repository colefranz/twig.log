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
    recipes: [],
    mealEntries: [],
    createdAt: new Date(),
  } satisfies Person;

  let mealRepo: {
    find: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  let recipesService: { findAll: ReturnType<typeof vi.fn> };
  let geminiService: {
    parseMeals: ReturnType<typeof vi.fn>;
    suggestMeals: ReturnType<typeof vi.fn>;
  };
  let foodItemsService: {
    recordLoggedMeals: ReturnType<typeof vi.fn>;
    findOneOrThrow: ReturnType<typeof vi.fn>;
    recordQuickLog: ReturnType<typeof vi.fn>;
  };
  let service: MealsService;

  beforeEach(() => {
    mealRepo = {
      find: vi.fn(),
      create: vi.fn((data) => data),
      save: vi.fn(),
      delete: vi.fn(),
    };
    recipesService = {
      findAll: vi.fn().mockResolvedValue([
        {
          id: 'r1',
          personId: person.id,
          name: 'Coffee',
          ingredients: '2 tbsp cream',
        },
      ]),
    };
    geminiService = {
      parseMeals: vi.fn(),
      suggestMeals: vi.fn(),
    };
    foodItemsService = {
      recordLoggedMeals: vi.fn().mockResolvedValue(undefined),
      findOneOrThrow: vi.fn(),
      recordQuickLog: vi.fn(),
    };
    service = new MealsService(
      mealRepo as never,
      recipesService as never,
      geminiService as never,
      foodItemsService as never,
    );
  });

  it('computes totals and returns targets for a date', async () => {
    const now = new Date('2026-11-24T12:00:00Z');
    mealRepo.find.mockResolvedValue([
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

  it('parses raw text with recipes context and saves entries', async () => {
    const now = new Date('2026-11-24T12:00:00Z');
    geminiService.parseMeals.mockResolvedValue([
      { name: 'Coffee with cream (x2)', calories: 100, protein: 1, carbs: 2 },
    ]);
    mealRepo.save.mockResolvedValue([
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
    });

    expect(geminiService.parseMeals).toHaveBeenCalledWith(
      '2 coffees',
      [
        {
          id: 'r1',
          personId: person.id,
          name: 'Coffee',
          ingredients: '2 tbsp cream',
        },
      ],
      [],
    );
    expect(saved).toHaveLength(1);
    expect(saved[0].name).toBe('Coffee with cream (x2)');
  });

  it('throws NotFoundException when deleting missing entry', async () => {
    mealRepo.delete.mockResolvedValue({ affected: 0 });
    await expect(service.deleteEntry(person, 'm-missing')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('passes remaining macros to suggestMeals', async () => {
    mealRepo.find.mockResolvedValue([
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
    expect(geminiService.suggestMeals).toHaveBeenCalledWith(
      expect.any(Array),
      { calories: 1700, protein: 120, carbs: 170 },
      expect.any(Array),
    );
    expect(res.suggestions).toHaveLength(1);
  });

  it('quick-logs a FoodItem without calling Gemini', async () => {
    const now = new Date('2026-11-25T12:00:00Z');
    const foodItem = {
      id: 'f1',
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
    foodItemsService.findOneOrThrow.mockResolvedValue(foodItem);
    mealRepo.save.mockResolvedValue({
      id: 'm-quick',
      personId: person.id,
      loggedDate: '2026-11-25',
      name: 'Protein Shake',
      calories: 200,
      protein: 30,
      carbs: 8,
      createdAt: now,
    });

    const entry = await service.quickLog(person, {
      foodItemId: 'f1',
      date: '2026-11-25',
    });

    expect(geminiService.parseMeals).not.toHaveBeenCalled();
    expect(foodItemsService.recordQuickLog).toHaveBeenCalledWith(foodItem);
    expect(entry.name).toBe('Protein Shake');
    expect(entry.calories).toBe(200);
  });
});

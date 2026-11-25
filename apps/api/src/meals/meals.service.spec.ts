import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MealsService } from './meals.service.js';

describe('MealsService', () => {
  const person = {
    id: '00000000-0000-0000-0000-000000000001',
    name: 'Default User',
    targetCalories: 2200,
    targetProtein: 160,
    targetCarbs: 220,
    createdAt: new Date(),
  };

  let mealRepo: {
    find: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  let usersService: { getDefaultPerson: ReturnType<typeof vi.fn> };
  let recipesService: { findAll: ReturnType<typeof vi.fn> };
  let geminiService: {
    parseMeals: ReturnType<typeof vi.fn>;
    suggestMeals: ReturnType<typeof vi.fn>;
  };
  let service: MealsService;

  beforeEach(() => {
    mealRepo = {
      find: vi.fn(),
      create: vi.fn((data) => data),
      save: vi.fn(),
      delete: vi.fn(),
    };
    usersService = {
      getDefaultPerson: vi.fn().mockResolvedValue(person),
    };
    recipesService = {
      findAll: vi.fn().mockResolvedValue([
        { id: 'r1', personId: person.id, name: 'Coffee', ingredients: '2 tbsp cream' },
      ]),
    };
    geminiService = {
      parseMeals: vi.fn(),
      suggestMeals: vi.fn(),
    };
    service = new MealsService(
      mealRepo as never,
      usersService as never,
      recipesService as never,
      geminiService as never,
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

    const result = await service.getDailyMeals('2026-11-24');
    expect(result.totals).toEqual({ calories: 305, protein: 31, carbs: 35 });
    expect(result.targets).toEqual({ calories: 2200, protein: 160, carbs: 220 });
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

    const saved = await service.parseAndLog({
      date: '2026-11-24',
      rawText: '2 coffees',
    });

    expect(geminiService.parseMeals).toHaveBeenCalledWith('2 coffees', [
      { id: 'r1', personId: person.id, name: 'Coffee', ingredients: '2 tbsp cream' },
    ]);
    expect(saved).toHaveLength(1);
    expect(saved[0].name).toBe('Coffee with cream (x2)');
  });

  it('throws NotFoundException when deleting missing entry', async () => {
    mealRepo.delete.mockResolvedValue({ affected: 0 });
    await expect(service.deleteEntry('m-missing')).rejects.toThrow(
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

    const res = await service.suggestMeals('2026-11-24');
    expect(geminiService.suggestMeals).toHaveBeenCalledWith(
      expect.any(Array),
      { calories: 1500, protein: 100, carbs: 150 },
      expect.any(Array),
    );
    expect(res.suggestions).toHaveLength(1);
  });
});

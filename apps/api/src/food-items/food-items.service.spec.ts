import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type Person } from '../entities/person.entity.js';
import { FoodItemsService } from './food-items.service.js';

describe('FoodItemsService', () => {
  const person = {
    id: '00000000-0000-0000-0000-000000000001',
    name: 'cole',
    targetCalories: 2200,
    targetProtein: 160,
    targetCarbs: 220,
    macroProfile: null,
    recipes: [],
    mealEntries: [],
    createdAt: new Date(),
  } satisfies Person;

  let foodItemRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let service: FoodItemsService;

  beforeEach(() => {
    foodItemRepo = {
      find: vi.fn(),
      findOne: vi.fn(),
      create: vi.fn((data) => data),
      save: vi.fn(async (data) => data),
    };
    service = new FoodItemsService(foodItemRepo as never);
  });

  it('creates new canonical items and increments existing ones on recordLoggedMeals', async () => {
    const existingItem = {
      id: 'f1',
      personId: person.id,
      name: 'Banana',
      normalizedName: 'banana',
      calories: 105,
      protein: 1,
      carbs: 27,
      isFavorite: true,
      logCount: 3,
      lastLoggedAt: new Date('2026-11-24T10:00:00Z'),
      createdAt: new Date('2026-11-20T10:00:00Z'),
    };
    foodItemRepo.find.mockResolvedValue([existingItem]);

    await service.recordLoggedMeals(person, [
      { name: ' banana ', calories: 110, protein: 1, carbs: 28 },
      { name: 'Protein Shake', calories: 200, protein: 30, carbs: 8 },
    ]);

    expect(foodItemRepo.save).toHaveBeenCalledTimes(1);
    const saved = foodItemRepo.save.mock.calls[0][0] as Array<
      Record<string, unknown>
    >;
    expect(saved).toHaveLength(2);
    expect(saved[0]).toMatchObject({
      id: 'f1',
      logCount: 4,
      calories: 105,
    });
    expect(saved[1]).toMatchObject({
      name: 'Protein Shake',
      normalizedName: 'protein shake',
      logCount: 1,
      isFavorite: false,
    });
  });

  it('throws NotFoundException when toggling favorite on missing item', async () => {
    foodItemRepo.findOne.mockResolvedValue(null);
    await expect(
      service.setFavorite(person, 'missing-id', true),
    ).rejects.toThrow(NotFoundException);
  });

  it('pins an already-catalogued food without touching its log stats', async () => {
    const existingItem = {
      id: 'f1',
      personId: person.id,
      name: 'Banana',
      normalizedName: 'banana',
      calories: 105,
      protein: 1,
      carbs: 27,
      isFavorite: false,
      logCount: 7,
      lastLoggedAt: new Date('2026-11-24T10:00:00Z'),
      createdAt: new Date('2026-11-20T10:00:00Z'),
    };
    foodItemRepo.findOne.mockResolvedValue(existingItem);

    const pinned = await service.pin(person, {
      name: ' Banana ',
      calories: 110,
      protein: 1,
      carbs: 28,
    });

    expect(pinned).toMatchObject({
      id: 'f1',
      isFavorite: true,
      logCount: 7,
      calories: 110,
      name: 'Banana',
    });
  });

  it('pins a never-logged food as a new favorite entry', async () => {
    foodItemRepo.findOne.mockResolvedValue(null);

    const pinned = await service.pin(person, {
      name: 'Trail Mix',
      calories: 300,
      protein: 8,
      carbs: 30,
    });

    expect(foodItemRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Trail Mix',
        normalizedName: 'trail mix',
        isFavorite: true,
        logCount: 0,
      }),
    );
    expect(pinned).toMatchObject({ name: 'Trail Mix', isFavorite: true });
  });
});

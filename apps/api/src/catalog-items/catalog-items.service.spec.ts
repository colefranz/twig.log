import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type Person } from '../entities/person.entity.js';
import { CatalogItemsService } from './catalog-items.service.js';

describe('CatalogItemsService', () => {
  const person = {
    id: '00000000-0000-0000-0000-000000000001',
    name: 'cole',
    targetCalories: 2200,
    targetProtein: 160,
    targetCarbs: 220,
    macroProfile: null,
    logEntries: [],
    createdAt: new Date(),
  } satisfies Person;

  let catalogItemRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    remove: ReturnType<typeof vi.fn>;
  };
  let service: CatalogItemsService;

  beforeEach(() => {
    catalogItemRepo = {
      find: vi.fn(),
      findOne: vi.fn(),
      create: vi.fn((data) => data),
      save: vi.fn(async (data) => data),
      remove: vi.fn(async (data) => data),
    };
    service = new CatalogItemsService(catalogItemRepo as never);
  });

  it('creates new catalog items and increments existing ones on recordLogEntries', async () => {
    const existingItem = {
      id: 'c1',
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
    catalogItemRepo.find.mockResolvedValue([existingItem]);

    await service.recordLogEntries(person, [
      { name: ' banana ', calories: 110, protein: 1, carbs: 28 },
      { name: 'Protein Shake', calories: 200, protein: 30, carbs: 8 },
    ]);

    expect(catalogItemRepo.save).toHaveBeenCalledTimes(1);
    const saved = catalogItemRepo.save.mock.calls[0][0] as Array<
      Record<string, unknown>
    >;
    expect(saved).toHaveLength(2);
    expect(saved[0]).toMatchObject({
      id: 'c1',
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

  it('creates a catalog item without logging it', async () => {
    catalogItemRepo.findOne.mockResolvedValue(null);

    const item = await service.create(person, {
      name: ' Banana ',
      calories: 110,
      protein: 1,
      carbs: 28,
    });

    expect(item).toMatchObject({
      name: 'Banana',
      calories: 110,
      isFavorite: false,
      logCount: 0,
    });
  });

  it('updates a catalog item and its name key', async () => {
    const existing = {
      id: 'c1',
      personId: person.id,
      name: 'Banana',
      normalizedName: 'banana',
      calories: 105,
      protein: 1,
      carbs: 27,
      isFavorite: false,
      logCount: 3,
      lastLoggedAt: new Date('2026-11-24T10:00:00Z'),
      createdAt: new Date('2026-11-20T10:00:00Z'),
    };
    catalogItemRepo.findOne
      .mockResolvedValueOnce(existing)
      .mockResolvedValueOnce(null);

    const item = await service.update(person, 'c1', {
      name: 'Banana (large)',
      calories: 120,
      protein: 1,
      carbs: 31,
    });

    expect(item).toMatchObject({
      name: 'Banana (large)',
      calories: 120,
      protein: 1,
      carbs: 31,
    });
  });

  it('throws NotFoundException when toggling favorite on missing item', async () => {
    catalogItemRepo.findOne.mockResolvedValue(null);
    await expect(
      service.setFavorite(person, 'missing-id', true),
    ).rejects.toThrow(NotFoundException);
  });

  it('deletes a catalog item', async () => {
    const existing = {
      id: 'c1',
      personId: person.id,
      name: 'Banana',
      normalizedName: 'banana',
      calories: 105,
      protein: 1,
      carbs: 27,
      isFavorite: false,
      logCount: 3,
      lastLoggedAt: new Date('2026-11-24T10:00:00Z'),
      createdAt: new Date('2026-11-20T10:00:00Z'),
    };
    catalogItemRepo.findOne.mockResolvedValue(existing);

    await service.delete(person, 'c1');

    expect(catalogItemRepo.remove).toHaveBeenCalledWith(existing);
  });

  it('throws NotFoundException when deleting a missing item', async () => {
    catalogItemRepo.findOne.mockResolvedValue(null);
    await expect(service.delete(person, 'missing-id')).rejects.toThrow(
      NotFoundException,
    );
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type Person } from '../entities/person.entity.js';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  let personRepo: {
    find: ReturnType<typeof vi.fn>;
    createQueryBuilder: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  let service: UsersService;

  beforeEach(() => {
    personRepo = {
      find: vi.fn(),
      createQueryBuilder: vi.fn(),
      create: vi.fn((data) => data),
      save: vi.fn(async (entity) => entity),
      delete: vi.fn(),
    };
    service = new UsersService(personRepo as never);
  });

  it('updates macro targets on the person and saves', async () => {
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

    const updated = await service.updateTargets(person, {
      targetCalories: 2600,
      targetProtein: 190,
      targetCarbs: 280,
      macroProfile: '30yo, 180lb, lift 4x/week',
    });

    expect(personRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: person.id,
        targetCalories: 2600,
        targetProtein: 190,
        targetCarbs: 280,
        macroProfile: '30yo, 180lb, lift 4x/week',
      }),
    );
    expect(updated.targetCalories).toBe(2600);
    expect(updated.targetProtein).toBe(190);
    expect(updated.targetCarbs).toBe(280);
    expect(updated.macroProfile).toBe('30yo, 180lb, lift 4x/week');
  });

  it('updates macroProfile on the person and saves', async () => {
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

    const updated = await service.updateMacroProfile(
      person,
      '  32yo male, 175 lbs, cut  ',
    );

    expect(personRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: person.id,
        macroProfile: '32yo male, 175 lbs, cut',
      }),
    );
    expect(updated.macroProfile).toBe('32yo male, 175 lbs, cut');
  });
});

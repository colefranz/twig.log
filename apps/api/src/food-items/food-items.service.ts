import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type FoodItem as FoodItemDto } from '@branz/contracts';
import { In, Repository } from 'typeorm';
import { FoodItem } from '../entities/food-item.entity.js';
import { type Person } from '../entities/person.entity.js';

export interface CanonicalFoodInput {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
}

function normalizeFoodName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

@Injectable()
export class FoodItemsService {
  constructor(
    @InjectRepository(FoodItem)
    private readonly foodItemRepo: Repository<FoodItem>,
  ) {}

  private toDto(item: FoodItem): FoodItemDto {
    return {
      id: item.id,
      personId: item.personId,
      name: item.name,
      calories: item.calories,
      protein: item.protein,
      carbs: item.carbs,
      isFavorite: item.isFavorite,
      logCount: item.logCount,
      lastLoggedAt: item.lastLoggedAt.toISOString(),
    };
  }

  async findAll(person: Person): Promise<FoodItemDto[]> {
    const items = await this.foodItemRepo.find({
      where: { personId: person.id },
      order: { isFavorite: 'DESC', logCount: 'DESC', name: 'ASC' },
    });
    return items.map((item) => this.toDto(item));
  }

  async findChips(person: Person, limit = 8): Promise<FoodItemDto[]> {
    const items = await this.foodItemRepo.find({
      where: { personId: person.id },
      order: { isFavorite: 'DESC', logCount: 'DESC', lastLoggedAt: 'DESC' },
      take: limit,
    });
    return items.map((item) => this.toDto(item));
  }

  async findOneOrThrow(person: Person, id: string): Promise<FoodItem> {
    const item = await this.foodItemRepo.findOne({
      where: { id, personId: person.id },
    });
    if (!item) {
      throw new NotFoundException(`FoodItem ${id} not found`);
    }
    return item;
  }

  async recordQuickLog(item: FoodItem): Promise<FoodItem> {
    item.logCount += 1;
    item.lastLoggedAt = new Date();
    return this.foodItemRepo.save(item);
  }

  async recordLoggedMeals(
    person: Person,
    items: CanonicalFoodInput[],
  ): Promise<void> {
    if (items.length === 0) {
      return;
    }

    const now = new Date();
    const byNormalized = new Map<string, CanonicalFoodInput>();
    const counts = new Map<string, number>();

    for (const item of items) {
      const key = normalizeFoodName(item.name);
      if (!key) continue;
      if (!byNormalized.has(key)) {
        byNormalized.set(key, item);
      }
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    const keys = [...byNormalized.keys()];
    if (keys.length === 0) {
      return;
    }

    const existing = await this.foodItemRepo.find({
      where: { personId: person.id, normalizedName: In(keys) },
    });
    const existingByKey = new Map(existing.map((e) => [e.normalizedName, e]));

    const toSave: FoodItem[] = [];
    for (const [key, input] of byNormalized) {
      const increment = counts.get(key) ?? 1;
      const found = existingByKey.get(key);
      if (found) {
        found.logCount += increment;
        found.lastLoggedAt = now;
        toSave.push(found);
      } else {
        toSave.push(
          this.foodItemRepo.create({
            personId: person.id,
            name: input.name.trim(),
            normalizedName: key,
            calories: input.calories,
            protein: input.protein,
            carbs: input.carbs,
            isFavorite: false,
            logCount: increment,
            lastLoggedAt: now,
          }),
        );
      }
    }

    await this.foodItemRepo.save(toSave);
  }

  async setFavorite(
    person: Person,
    id: string,
    isFavorite: boolean,
  ): Promise<FoodItemDto> {
    const item = await this.findOneOrThrow(person, id);
    item.isFavorite = isFavorite;
    const saved = await this.foodItemRepo.save(item);
    return this.toDto(saved);
  }

  /**
   * Make a food reachable from the quick-add chips, creating the canonical
   * record if this person has never logged it. Existing log statistics are kept.
   */
  async pin(person: Person, input: CanonicalFoodInput): Promise<FoodItemDto> {
    const normalizedName = normalizeFoodName(input.name);
    if (!normalizedName) {
      throw new BadRequestException('Food name cannot be blank');
    }

    const existing = await this.foodItemRepo.findOne({
      where: { personId: person.id, normalizedName },
    });

    if (existing) {
      existing.name = input.name.trim();
      existing.calories = input.calories;
      existing.protein = input.protein;
      existing.carbs = input.carbs;
      existing.isFavorite = true;
      const saved = await this.foodItemRepo.save(existing);
      return this.toDto(saved);
    }

    const created = this.foodItemRepo.create({
      personId: person.id,
      name: input.name.trim(),
      normalizedName,
      calories: input.calories,
      protein: input.protein,
      carbs: input.carbs,
      isFavorite: true,
      logCount: 0,
      lastLoggedAt: new Date(),
    });
    const saved = await this.foodItemRepo.save(created);
    return this.toDto(saved);
  }
}

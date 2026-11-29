import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  type CatalogItem as CatalogItemDto,
  type CreateCatalogItemInput,
  type UpdateCatalogItemInput,
} from '@branz/contracts';
import { In, Repository } from 'typeorm';
import { CatalogItem } from '../entities/catalog-item.entity.js';
import { type Person } from '../entities/person.entity.js';

export interface CatalogItemInput {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
}

function normalizeItemName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

@Injectable()
export class CatalogItemsService {
  constructor(
    @InjectRepository(CatalogItem)
    private readonly catalogItemRepo: Repository<CatalogItem>,
  ) {}

  async findAll(person: Person): Promise<CatalogItemDto[]> {
    const items = await this.catalogItemRepo.find({
      where: { personId: person.id },
      order: { isFavorite: 'DESC', logCount: 'DESC', name: 'ASC' },
    });
    return items.map((item) => this.toDto(item));
  }

  async findChips(person: Person, limit = 8): Promise<CatalogItemDto[]> {
    const items = await this.catalogItemRepo.find({
      where: { personId: person.id },
      order: { isFavorite: 'DESC', logCount: 'DESC', lastLoggedAt: 'DESC' },
      take: limit,
    });
    return items.map((item) => this.toDto(item));
  }

  async findOneOrThrow(person: Person, id: string): Promise<CatalogItem> {
    const item = await this.catalogItemRepo.findOne({
      where: { id, personId: person.id },
    });
    if (!item) {
      throw new NotFoundException(`CatalogItem ${id} not found`);
    }
    return item;
  }

  async create(
    person: Person,
    input: CreateCatalogItemInput,
  ): Promise<CatalogItemDto> {
    const normalizedName = normalizeItemName(input.name);
    const existing = await this.catalogItemRepo.findOne({
      where: { personId: person.id, normalizedName },
    });
    if (existing) {
      throw new ConflictException(`CatalogItem "${input.name}" already exists`);
    }

    const item = this.catalogItemRepo.create({
      personId: person.id,
      name: input.name.trim(),
      normalizedName,
      calories: input.calories,
      protein: input.protein,
      carbs: input.carbs,
      isFavorite: false,
      logCount: 0,
      lastLoggedAt: new Date(),
    });
    return this.toDto(await this.catalogItemRepo.save(item));
  }

  async update(
    person: Person,
    id: string,
    input: UpdateCatalogItemInput,
  ): Promise<CatalogItemDto> {
    const item = await this.findOneOrThrow(person, id);
    const normalizedName = normalizeItemName(input.name);
    if (normalizedName !== item.normalizedName) {
      const existing = await this.catalogItemRepo.findOne({
        where: { personId: person.id, normalizedName },
      });
      if (existing) {
        throw new ConflictException(
          `CatalogItem "${input.name}" already exists`,
        );
      }
    }

    item.name = input.name.trim();
    item.normalizedName = normalizedName;
    item.calories = input.calories;
    item.protein = input.protein;
    item.carbs = input.carbs;
    return this.toDto(await this.catalogItemRepo.save(item));
  }

  async delete(person: Person, id: string): Promise<void> {
    const item = await this.findOneOrThrow(person, id);
    await this.catalogItemRepo.remove(item);
  }

  async recordLogEntries(
    person: Person,
    items: CatalogItemInput[],
  ): Promise<void> {
    if (items.length === 0) {
      return;
    }

    const now = new Date();
    const byNormalized = new Map<string, CatalogItemInput>();
    const counts = new Map<string, number>();

    for (const item of items) {
      const key = normalizeItemName(item.name);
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

    const existing = await this.catalogItemRepo.find({
      where: { personId: person.id, normalizedName: In(keys) },
    });
    const existingByKey = new Map(existing.map((e) => [e.normalizedName, e]));

    const toSave: CatalogItem[] = [];
    for (const [key, input] of byNormalized) {
      const increment = counts.get(key) ?? 1;
      const found = existingByKey.get(key);
      if (found) {
        found.logCount += increment;
        found.lastLoggedAt = now;
        toSave.push(found);
      } else {
        toSave.push(
          this.catalogItemRepo.create({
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

    await this.catalogItemRepo.save(toSave);
  }

  async recordQuickLog(item: CatalogItem): Promise<CatalogItem> {
    item.logCount += 1;
    item.lastLoggedAt = new Date();
    return this.catalogItemRepo.save(item);
  }

  async setFavorite(
    person: Person,
    id: string,
    isFavorite: boolean,
  ): Promise<CatalogItemDto> {
    const item = await this.findOneOrThrow(person, id);
    item.isFavorite = isFavorite;
    const saved = await this.catalogItemRepo.save(item);
    return this.toDto(saved);
  }

  private toDto(item: CatalogItem): CatalogItemDto {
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
}

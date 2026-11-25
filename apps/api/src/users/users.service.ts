import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Person } from '../entities/person.entity.js';
import { Recipe } from '../entities/recipe.entity.js';

@Injectable()
export class UsersService implements OnModuleInit {
  constructor(
    @InjectRepository(Person)
    private readonly personRepo: Repository<Person>,
    @InjectRepository(Recipe)
    private readonly recipeRepo: Repository<Recipe>,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.seedIfEmpty();
  }

  async seedIfEmpty(): Promise<Person> {
    const existing = await this.personRepo.find({
      order: { createdAt: 'ASC' },
      take: 1,
    });
    if (existing.length > 0) {
      return existing[0];
    }

    const person = await this.personRepo.save(
      this.personRepo.create({
        name: 'Default User',
        targetCalories: 2200,
        targetProtein: 160,
        targetCarbs: 220,
      }),
    );

    await this.recipeRepo.save([
      this.recipeRepo.create({
        personId: person.id,
        name: 'Overnight Oats',
        ingredients:
          '1/2 cup rolled oats, 1 scoop whey protein, 1 tbsp chia seeds, 1 cup unsweetened almond milk, 1/2 cup blueberries',
      }),
      this.recipeRepo.create({
        personId: person.id,
        name: 'Morning Coffee',
        ingredients: '12 oz black coffee with 2 tbsp half-and-half',
      }),
      this.recipeRepo.create({
        personId: person.id,
        name: 'Protein Shake',
        ingredients: '1 scoop whey protein isolate mixed with 10 oz 2% milk',
      }),
    ]);

    return person;
  }

  async getDefaultPerson(): Promise<Person> {
    return this.seedIfEmpty();
  }
}

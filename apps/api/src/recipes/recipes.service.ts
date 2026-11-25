import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type CreateRecipeInput } from '@acme/contracts';
import { Repository } from 'typeorm';
import { type Person } from '../entities/person.entity.js';
import { Recipe } from '../entities/recipe.entity.js';

@Injectable()
export class RecipesService {
  constructor(
    @InjectRepository(Recipe)
    private readonly recipeRepo: Repository<Recipe>,
  ) {}

  async findAll(person: Person): Promise<Recipe[]> {
    return this.recipeRepo.find({
      where: { personId: person.id },
      order: { name: 'ASC' },
    });
  }

  async create(person: Person, input: CreateRecipeInput): Promise<Recipe> {
    const recipe = this.recipeRepo.create({
      personId: person.id,
      name: input.name,
      ingredients: input.ingredients,
    });
    return this.recipeRepo.save(recipe);
  }
}

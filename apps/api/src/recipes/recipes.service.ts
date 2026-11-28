import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  type CreateRecipeInput,
  type UpdateRecipeInput,
} from '@branz/contracts';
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

  async update(
    person: Person,
    id: string,
    input: UpdateRecipeInput,
  ): Promise<Recipe> {
    const recipe = await this.recipeRepo.findOne({
      where: { id, personId: person.id },
    });
    if (!recipe) {
      throw new NotFoundException(`Recipe ${id} not found`);
    }
    recipe.name = input.name;
    recipe.ingredients = input.ingredients;
    return this.recipeRepo.save(recipe);
  }

  async remove(person: Person, id: string): Promise<void> {
    const result = await this.recipeRepo.delete({ id, personId: person.id });
    if (!result.affected) {
      throw new NotFoundException(`Recipe ${id} not found`);
    }
  }
}

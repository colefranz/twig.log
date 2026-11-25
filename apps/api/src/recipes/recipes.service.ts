import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type CreateRecipeInput } from '@acme/contracts';
import { Repository } from 'typeorm';
import { Recipe } from '../entities/recipe.entity.js';
import { UsersService } from '../users/users.service.js';

@Injectable()
export class RecipesService {
  constructor(
    @InjectRepository(Recipe)
    private readonly recipeRepo: Repository<Recipe>,
    private readonly usersService: UsersService,
  ) {}

  async findAll(): Promise<Recipe[]> {
    const person = await this.usersService.getDefaultPerson();
    return this.recipeRepo.find({
      where: { personId: person.id },
      order: { name: 'ASC' },
    });
  }

  async create(input: CreateRecipeInput): Promise<Recipe> {
    const person = await this.usersService.getDefaultPerson();
    const recipe = this.recipeRepo.create({
      personId: person.id,
      name: input.name,
      ingredients: input.ingredients,
    });
    return this.recipeRepo.save(recipe);
  }
}

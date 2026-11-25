import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { createRecipeSchema, type CreateRecipeInput } from '@acme/contracts';
import { CurrentPerson } from '../auth/current-person.decorator.js';
import { PersonGuard } from '../auth/person.guard.js';
import { type Person } from '../entities/person.entity.js';
import { type Recipe } from '../entities/recipe.entity.js';
import { RecipesService } from './recipes.service.js';

@Controller('recipes')
@UseGuards(PersonGuard)
export class RecipesController {
  constructor(private readonly recipesService: RecipesService) {}

  @Get()
  findAll(@CurrentPerson() person: Person): Promise<Recipe[]> {
    return this.recipesService.findAll(person);
  }

  @Post()
  create(
    @CurrentPerson() person: Person,
    @Body({ schema: createRecipeSchema }) body: CreateRecipeInput,
  ): Promise<Recipe> {
    return this.recipesService.create(person, body);
  }
}

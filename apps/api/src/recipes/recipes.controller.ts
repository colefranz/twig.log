import { Body, Controller, Get, Post } from '@nestjs/common';
import { createRecipeSchema, type CreateRecipeInput } from '@acme/contracts';
import { type Recipe } from '../entities/recipe.entity.js';
import { RecipesService } from './recipes.service.js';

@Controller('recipes')
export class RecipesController {
  constructor(private readonly recipesService: RecipesService) {}

  @Get()
  findAll(): Promise<Recipe[]> {
    return this.recipesService.findAll();
  }

  @Post()
  create(
    @Body({ schema: createRecipeSchema }) body: CreateRecipeInput,
  ): Promise<Recipe> {
    return this.recipesService.create(body);
  }
}

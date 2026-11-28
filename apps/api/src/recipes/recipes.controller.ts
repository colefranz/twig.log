import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  createRecipeSchema,
  updateRecipeSchema,
  type CreateRecipeInput,
  type UpdateRecipeInput,
} from '@branz/contracts';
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

  @Patch(':id')
  update(
    @CurrentPerson() person: Person,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: updateRecipeSchema }) body: UpdateRecipeInput,
  ): Promise<Recipe> {
    return this.recipesService.update(person, id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentPerson() person: Person,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.recipesService.remove(person, id);
  }
}

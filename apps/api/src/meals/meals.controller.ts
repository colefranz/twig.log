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
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  createMealEntrySchema,
  parseMealsSchema,
  quickLogFoodItemSchema,
  suggestMealsSchema,
  updateMealEntrySchema,
  type CreateMealEntryInput,
  type DailyMealsResponse,
  type MealEntry,
  type ParseMealsInput,
  type QuickLogFoodItemInput,
  type SuggestMealsInput,
  type SuggestionsResponse,
  type UpdateMealEntryInput,
} from '@branz/contracts';
import { CurrentPerson } from '../auth/current-person.decorator.js';
import { PersonGuard } from '../auth/person.guard.js';
import { type Person } from '../entities/person.entity.js';
import { MealsService } from './meals.service.js';

@Controller('meals')
@UseGuards(PersonGuard)
export class MealsController {
  constructor(private readonly mealsService: MealsService) {}

  @Get()
  getDailyMeals(
    @CurrentPerson() person: Person,
    @Query('date') date?: string,
  ): Promise<DailyMealsResponse> {
    return this.mealsService.getDailyMeals(person, date);
  }

  @Post()
  createMeal(
    @CurrentPerson() person: Person,
    @Body({ schema: createMealEntrySchema }) body: CreateMealEntryInput,
  ): Promise<MealEntry> {
    return this.mealsService.createEntry(person, body);
  }

  @Patch(':id')
  updateMeal(
    @CurrentPerson() person: Person,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: updateMealEntrySchema }) body: UpdateMealEntryInput,
  ): Promise<MealEntry> {
    return this.mealsService.updateEntry(person, id, body);
  }

  @Post('parse')
  parseMeals(
    @CurrentPerson() person: Person,
    @Body({ schema: parseMealsSchema }) body: ParseMealsInput,
  ): Promise<MealEntry[]> {
    return this.mealsService.parseAndLog(person, body);
  }

  @Post('quick-log')
  quickLog(
    @CurrentPerson() person: Person,
    @Body({ schema: quickLogFoodItemSchema }) body: QuickLogFoodItemInput,
  ): Promise<MealEntry> {
    return this.mealsService.quickLog(person, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteMeal(
    @CurrentPerson() person: Person,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.mealsService.deleteEntry(person, id);
  }

  @Post('suggest')
  suggestMeals(
    @CurrentPerson() person: Person,
    @Body({ schema: suggestMealsSchema }) body: SuggestMealsInput,
  ): Promise<SuggestionsResponse> {
    return this.mealsService.suggestMeals(person, body.date);
  }
}

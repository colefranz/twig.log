import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  parseMealsSchema,
  suggestMealsSchema,
  type DailyMealsResponse,
  type MealEntry,
  type ParseMealsInput,
  type SuggestMealsInput,
  type SuggestionsResponse,
} from '@acme/contracts';
import { MealsService } from './meals.service.js';

@Controller('meals')
export class MealsController {
  constructor(private readonly mealsService: MealsService) {}

  @Get()
  getDailyMeals(@Query('date') date?: string): Promise<DailyMealsResponse> {
    return this.mealsService.getDailyMeals(date);
  }

  @Post('parse')
  parseMeals(
    @Body({ schema: parseMealsSchema }) body: ParseMealsInput,
  ): Promise<MealEntry[]> {
    return this.mealsService.parseAndLog(body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteMeal(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.mealsService.deleteEntry(id);
  }

  @Post('suggest')
  suggestMeals(
    @Body({ schema: suggestMealsSchema }) body: SuggestMealsInput,
  ): Promise<SuggestionsResponse> {
    return this.mealsService.suggestMeals(body.date);
  }
}

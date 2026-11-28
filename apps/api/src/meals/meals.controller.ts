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
  UseGuards,
} from '@nestjs/common';
import {
  parseMealsSchema,
  quickLogCatalogItemSchema,
  suggestMealsSchema,
  type DailyMealsResponse,
  type LogEntry,
  type ParseMealsInput,
  type QuickLogCatalogItemInput,
  type SuggestMealsInput,
  type SuggestionsResponse,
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

  @Post('parse')
  parseMeals(
    @CurrentPerson() person: Person,
    @Body({ schema: parseMealsSchema }) body: ParseMealsInput,
  ): Promise<LogEntry[]> {
    return this.mealsService.parseAndLog(person, body);
  }

  @Post('quick-log')
  quickLog(
    @CurrentPerson() person: Person,
    @Body({ schema: quickLogCatalogItemSchema })
    body: QuickLogCatalogItemInput,
  ): Promise<LogEntry> {
    return this.mealsService.quickLog(person, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteLogEntry(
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

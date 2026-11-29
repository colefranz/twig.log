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
  createLogEntrySchema,
  parseMealsSchema,
  quickLogCatalogItemsSchema,
  suggestMealsSchema,
  updateLogEntrySchema,
  type CreateLogEntryInput,
  type DailyMealsResponse,
  type LogEntry,
  type ParseMealsInput,
  type QuickLogCatalogItemsInput,
  type SuggestMealsInput,
  type SuggestionsResponse,
  type UpdateLogEntryInput,
} from '@branz/contracts';
import { CurrentPerson } from '../auth/current-person.decorator.js';
import { PersonGuard } from '../auth/person.guard.js';
import { type Person } from '../entities/person.entity.js';
import { LlmThrottle } from '../throttling/llm-throttle.decorator.js';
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
  @LlmThrottle()
  parseMeals(
    @CurrentPerson() person: Person,
    @Body({ schema: parseMealsSchema }) body: ParseMealsInput,
  ): Promise<LogEntry[]> {
    return this.mealsService.parseAndLog(person, body);
  }

  @Post('quick-log')
  quickLog(
    @CurrentPerson() person: Person,
    @Body({ schema: quickLogCatalogItemsSchema })
    body: QuickLogCatalogItemsInput,
  ): Promise<LogEntry[]> {
    return this.mealsService.quickLog(person, body);
  }

  @Post()
  createLogEntry(
    @CurrentPerson() person: Person,
    @Body({ schema: createLogEntrySchema }) body: CreateLogEntryInput,
  ): Promise<LogEntry> {
    return this.mealsService.createEntry(person, body);
  }

  @Patch(':id')
  updateLogEntry(
    @CurrentPerson() person: Person,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: updateLogEntrySchema }) body: UpdateLogEntryInput,
  ): Promise<LogEntry> {
    return this.mealsService.updateEntry(person, id, body);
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
  @LlmThrottle()
  suggestMeals(
    @CurrentPerson() person: Person,
    @Body({ schema: suggestMealsSchema }) body: SuggestMealsInput,
  ): Promise<SuggestionsResponse> {
    return this.mealsService.suggestMeals(person, body.date);
  }
}

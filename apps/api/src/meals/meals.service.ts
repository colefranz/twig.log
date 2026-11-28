import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  dateParamSchema,
  type CreateLogEntryInput,
  type DailyMealsResponse,
  type LogEntry as LogEntryDto,
  type MacroTotals,
  type ParseMealsInput,
  type QuickLogCatalogItemsInput,
  type SuggestionsResponse,
  type UpdateLogEntryInput,
} from '@branz/contracts';
import { Repository } from 'typeorm';
import { CatalogItemsService } from '../catalog-items/catalog-items.service.js';
import { type CatalogItem } from '../entities/catalog-item.entity.js';
import { LogEntry } from '../entities/log-entry.entity.js';
import { type Person } from '../entities/person.entity.js';
import { GeminiService } from '../gemini/gemini.service.js';

@Injectable()
export class MealsService {
  constructor(
    @InjectRepository(LogEntry)
    private readonly logEntryRepo: Repository<LogEntry>,
    private readonly geminiService: GeminiService,
    private readonly catalogItemsService: CatalogItemsService,
  ) {}

  async getDailyMeals(
    person: Person,
    date?: string,
  ): Promise<DailyMealsResponse> {
    const loggedDate = this.validateDate(date);
    const entries = await this.logEntryRepo.find({
      where: { personId: person.id, loggedDate },
      order: { createdAt: 'ASC' },
    });

    return {
      entries: entries.map((e) => this.toDto(e)),
      totals: this.sumTotals(entries),
      targets: {
        calories: person.targetCalories,
        protein: person.targetProtein,
        carbs: person.targetCarbs,
      },
    };
  }

  async parseAndLog(
    person: Person,
    input: ParseMealsInput,
  ): Promise<LogEntryDto[]> {
    const catalogItems = await this.findCatalogItems(
      person,
      input.catalogItemIds,
    );
    const attachedItems = catalogItems.map(
      ({ name, calories, protein, carbs }) => ({
        name,
        calories,
        protein,
        carbs,
      }),
    );
    const parsedItems = await this.geminiService.parseMeals(
      input.rawText,
      input.images,
      attachedItems,
    );

    if (parsedItems.length === 0) {
      return [];
    }

    const entities = parsedItems.map((item) =>
      this.logEntryRepo.create({
        personId: person.id,
        loggedDate: input.date,
        name: item.name,
        calories: item.calories,
        protein: item.protein,
        carbs: item.carbs,
      }),
    );

    const saved = await this.logEntryRepo.save(entities);
    await this.catalogItemsService.recordLogEntries(person, parsedItems);
    return saved.map((e) => this.toDto(e));
  }

  async quickLog(
    person: Person,
    input: QuickLogCatalogItemsInput,
  ): Promise<LogEntryDto[]> {
    const loggedDate = this.validateDate(input.date);
    const catalogItems = await this.findCatalogItems(
      person,
      input.catalogItemIds,
    );

    const entities = catalogItems.map((item) =>
      this.logEntryRepo.create({
        personId: person.id,
        loggedDate,
        name: item.name,
        calories: item.calories,
        protein: item.protein,
        carbs: item.carbs,
      }),
    );

    const saved = await this.logEntryRepo.save(entities);
    await Promise.all(
      catalogItems.map((item) => this.catalogItemsService.recordQuickLog(item)),
    );
    return saved.map((e) => this.toDto(e));
  }

  async createEntry(
    person: Person,
    input: CreateLogEntryInput,
  ): Promise<LogEntryDto> {
    const loggedDate = this.validateDate(input.date);
    const entry = this.logEntryRepo.create({
      personId: person.id,
      loggedDate,
      name: input.name,
      calories: input.calories,
      protein: input.protein,
      carbs: input.carbs,
    });
    return this.toDto(await this.logEntryRepo.save(entry));
  }

  async updateEntry(
    person: Person,
    id: string,
    input: UpdateLogEntryInput,
  ): Promise<LogEntryDto> {
    const entry = await this.logEntryRepo.findOne({
      where: { id, personId: person.id },
    });
    if (!entry) {
      throw new NotFoundException(`LogEntry ${id} not found`);
    }
    entry.name = input.name;
    entry.calories = input.calories;
    entry.protein = input.protein;
    entry.carbs = input.carbs;
    return this.toDto(await this.logEntryRepo.save(entry));
  }

  async deleteEntry(person: Person, id: string): Promise<void> {
    const result = await this.logEntryRepo.delete({ id, personId: person.id });
    if (!result.affected) {
      throw new NotFoundException(`LogEntry ${id} not found`);
    }
  }

  async suggestMeals(
    person: Person,
    date: string,
  ): Promise<SuggestionsResponse> {
    const loggedDate = this.validateDate(date);
    const entries = await this.logEntryRepo.find({
      where: { personId: person.id, loggedDate },
      order: { createdAt: 'ASC' },
    });

    const totals = this.sumTotals(entries);
    const remaining: MacroTotals = {
      calories: Math.max(0, person.targetCalories - totals.calories),
      protein: Math.max(0, person.targetProtein - totals.protein),
      carbs: Math.max(0, person.targetCarbs - totals.carbs),
    };

    return this.geminiService.suggestMeals(entries, remaining);
  }

  private async findCatalogItems(
    person: Person,
    catalogItemIds: string[],
  ): Promise<CatalogItem[]> {
    return Promise.all(
      catalogItemIds.map((id) =>
        this.catalogItemsService.findOneOrThrow(person, id),
      ),
    );
  }

  private validateDate(date?: string): string {
    const target = date ?? new Date().toISOString().slice(0, 10);
    const parsed = dateParamSchema.safeParse(target);
    if (!parsed.success) {
      throw new BadRequestException('Invalid date format. Expected YYYY-MM-DD');
    }
    return parsed.data;
  }

  private toDto(entry: LogEntry): LogEntryDto {
    return {
      id: entry.id,
      personId: entry.personId,
      loggedDate: entry.loggedDate,
      name: entry.name,
      calories: entry.calories,
      protein: entry.protein,
      carbs: entry.carbs,
      createdAt: entry.createdAt.toISOString(),
    };
  }

  private sumTotals(entries: LogEntry[]): MacroTotals {
    return entries.reduce<MacroTotals>(
      (acc, item) => ({
        calories: acc.calories + item.calories,
        protein: acc.protein + item.protein,
        carbs: acc.carbs + item.carbs,
      }),
      { calories: 0, protein: 0, carbs: 0 },
    );
  }
}

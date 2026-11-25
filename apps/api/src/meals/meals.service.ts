import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  dateParamSchema,
  type DailyMealsResponse,
  type MacroTotals,
  type MealEntry as MealEntryDto,
  type ParseMealsInput,
  type SuggestionsResponse,
} from '@acme/contracts';
import { Repository } from 'typeorm';
import { MealEntry } from '../entities/meal-entry.entity.js';
import { GeminiService } from '../gemini/gemini.service.js';
import { RecipesService } from '../recipes/recipes.service.js';
import { UsersService } from '../users/users.service.js';

@Injectable()
export class MealsService {
  constructor(
    @InjectRepository(MealEntry)
    private readonly mealRepo: Repository<MealEntry>,
    private readonly usersService: UsersService,
    private readonly recipesService: RecipesService,
    private readonly geminiService: GeminiService,
  ) {}

  private validateDate(date?: string): string {
    const target = date ?? new Date().toISOString().slice(0, 10);
    const parsed = dateParamSchema.safeParse(target);
    if (!parsed.success) {
      throw new BadRequestException('Invalid date format. Expected YYYY-MM-DD');
    }
    return parsed.data;
  }

  private toDto(entry: MealEntry): MealEntryDto {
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

  private sumTotals(entries: MealEntry[]): MacroTotals {
    return entries.reduce<MacroTotals>(
      (acc, item) => ({
        calories: acc.calories + item.calories,
        protein: acc.protein + item.protein,
        carbs: acc.carbs + item.carbs,
      }),
      { calories: 0, protein: 0, carbs: 0 },
    );
  }

  async getDailyMeals(date?: string): Promise<DailyMealsResponse> {
    const loggedDate = this.validateDate(date);
    const person = await this.usersService.getDefaultPerson();
    const entries = await this.mealRepo.find({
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

  async parseAndLog(input: ParseMealsInput): Promise<MealEntryDto[]> {
    const person = await this.usersService.getDefaultPerson();
    const recipes = await this.recipesService.findAll();
    const parsedItems = await this.geminiService.parseMeals(
      input.rawText,
      recipes,
    );

    if (parsedItems.length === 0) {
      return [];
    }

    const entities = parsedItems.map((item) =>
      this.mealRepo.create({
        personId: person.id,
        loggedDate: input.date,
        name: item.name,
        calories: item.calories,
        protein: item.protein,
        carbs: item.carbs,
      }),
    );

    const saved = await this.mealRepo.save(entities);
    return saved.map((e) => this.toDto(e));
  }

  async deleteEntry(id: string): Promise<void> {
    const result = await this.mealRepo.delete({ id });
    if (!result.affected) {
      throw new NotFoundException(`MealEntry ${id} not found`);
    }
  }

  async suggestMeals(date: string): Promise<SuggestionsResponse> {
    const loggedDate = this.validateDate(date);
    const person = await this.usersService.getDefaultPerson();
    const [entries, recipes] = await Promise.all([
      this.mealRepo.find({
        where: { personId: person.id, loggedDate },
        order: { createdAt: 'ASC' },
      }),
      this.recipesService.findAll(),
    ]);

    const totals = this.sumTotals(entries);
    const remaining: MacroTotals = {
      calories: Math.max(0, person.targetCalories - totals.calories),
      protein: Math.max(0, person.targetProtein - totals.protein),
      carbs: Math.max(0, person.targetCarbs - totals.carbs),
    };

    return this.geminiService.suggestMeals(entries, remaining, recipes);
  }
}

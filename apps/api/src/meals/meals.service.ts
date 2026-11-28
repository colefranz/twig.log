import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  dateParamSchema,
  type CreateMealEntryInput,
  type DailyMealsResponse,
  type MacroTotals,
  type MealEntry as MealEntryDto,
  type ParseMealsInput,
  type QuickLogFoodItemInput,
  type SuggestionsResponse,
  type UpdateMealEntryInput,
} from '@branz/contracts';
import { Repository } from 'typeorm';
import { MealEntry } from '../entities/meal-entry.entity.js';
import { type Person } from '../entities/person.entity.js';
import { FoodItemsService } from '../food-items/food-items.service.js';
import { GeminiService } from '../gemini/gemini.service.js';
import { RecipesService } from '../recipes/recipes.service.js';

/**
 *  TODO refactor: creation MUST be DRYd up. The true commonalities between create, log, quicklog etc should be extracted into common logic.
 */

@Injectable()
export class MealsService {
  constructor(
    @InjectRepository(MealEntry)
    private readonly mealRepo: Repository<MealEntry>,
    private readonly recipesService: RecipesService,
    private readonly geminiService: GeminiService,
    private readonly foodItemsService: FoodItemsService,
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

  async getDailyMeals(
    person: Person,
    date?: string,
  ): Promise<DailyMealsResponse> {
    const loggedDate = this.validateDate(date);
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

  async parseAndLog(
    person: Person,
    input: ParseMealsInput,
  ): Promise<MealEntryDto[]> {
    const recipes = await this.recipesService.findAll(person);
    const parsedItems = await this.geminiService.parseMeals(
      input.rawText,
      recipes,
      input.images,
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
    await this.foodItemsService.recordLoggedMeals(person, parsedItems);
    return saved.map((e) => this.toDto(e));
  }

  async quickLog(
    person: Person,
    input: QuickLogFoodItemInput,
  ): Promise<MealEntryDto> {
    const loggedDate = this.validateDate(input.date);
    const foodItem = await this.foodItemsService.findOneOrThrow(
      person,
      input.foodItemId,
    );

    const entry = this.mealRepo.create({
      personId: person.id,
      loggedDate,
      name: foodItem.name,
      calories: foodItem.calories,
      protein: foodItem.protein,
      carbs: foodItem.carbs,
    });

    const saved = await this.mealRepo.save(entry);
    await this.foodItemsService.recordQuickLog(foodItem);
    return this.toDto(saved);
  }

  async deleteEntry(person: Person, id: string): Promise<void> {
    const result = await this.mealRepo.delete({ id, personId: person.id });
    if (!result.affected) {
      throw new NotFoundException(`MealEntry ${id} not found`);
    }
  }

  async createEntry(
    person: Person,
    input: CreateMealEntryInput,
  ): Promise<MealEntryDto> {
    const loggedDate = this.validateDate(input.date);
    const entry = this.mealRepo.create({
      personId: person.id,
      loggedDate,
      name: input.name,
      calories: input.calories,
      protein: input.protein,
      carbs: input.carbs,
    });

    const saved = await this.mealRepo.save(entry);
    await this.foodItemsService.recordLoggedMeals(person, [
      {
        name: input.name,
        calories: input.calories,
        protein: input.protein,
        carbs: input.carbs,
      },
    ]);
    return this.toDto(saved);
  }

  async updateEntry(
    person: Person,
    id: string,
    patch: UpdateMealEntryInput,
  ): Promise<MealEntryDto> {
    const entry = await this.mealRepo.findOne({
      where: { id, personId: person.id },
    });
    if (!entry) {
      throw new NotFoundException(`MealEntry ${id} not found`);
    }

    if (patch.name !== undefined) entry.name = patch.name;
    if (patch.calories !== undefined) entry.calories = patch.calories;
    if (patch.protein !== undefined) entry.protein = patch.protein;
    if (patch.carbs !== undefined) entry.carbs = patch.carbs;

    const saved = await this.mealRepo.save(entry);
    return this.toDto(saved);
  }

  async suggestMeals(
    person: Person,
    date: string,
  ): Promise<SuggestionsResponse> {
    const loggedDate = this.validateDate(date);
    const [entries, recipes] = await Promise.all([
      this.mealRepo.find({
        where: { personId: person.id, loggedDate },
        order: { createdAt: 'ASC' },
      }),
      this.recipesService.findAll(person),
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

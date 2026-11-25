import {
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { GoogleGenAI, Type } from '@google/genai';
import {
  recommendedTargetsResponseSchema,
  suggestionsResponseSchema,
  type MacroTotals,
  type RecommendedTargetsResponse,
  type SuggestionsResponse,
} from '@acme/contracts';
import { z } from 'zod';
import { type MealEntry } from '../entities/meal-entry.entity.js';
import { type Recipe } from '../entities/recipe.entity.js';

const parsedMealItemSchema = z.object({
  name: z.string().min(1),
  calories: z.coerce.number().transform((n) => Math.max(0, Math.round(n))),
  protein: z.coerce.number().transform((n) => Math.max(0, Math.round(n))),
  carbs: z.coerce.number().transform((n) => Math.max(0, Math.round(n))),
});

const parsedMealsOutputSchema = z.object({
  items: z.array(parsedMealItemSchema),
});

export type ParsedMealItem = z.infer<typeof parsedMealItemSchema>;

@Injectable()
export class GeminiService {
  private readonly model = process.env.GEMINI_MODEL ?? 'gemini-2.5-flash';
  private client: GoogleGenAI | null = null;

  private getClient(): GoogleGenAI {
    if (!this.client) {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new InternalServerErrorException(
          'GEMINI_API_KEY is not configured',
        );
      }
      this.client = new GoogleGenAI({ apiKey });
    }
    return this.client;
  }

  private formatRecipesContext(
    recipes: Pick<Recipe, 'name' | 'ingredients'>[],
  ): string {
    if (recipes.length === 0) {
      return 'No saved user recipes.';
    }
    const lines = recipes.map((r) => `- ${r.name}: ${r.ingredients}`);
    return `Saved user recipes (use these exact compositions when mentioned):\n${lines.join('\n')}`;
  }

  async parseMeals(
    rawText: string,
    recipes: Pick<Recipe, 'name' | 'ingredients'>[],
  ): Promise<ParsedMealItem[]> {
    const ai = this.getClient();
    const systemInstruction = [
      'You are a nutrition tracking assistant.',
      'Parse the user plain-text food log into discrete meal items with estimated calories (kcal), protein (g), and carbs (g) as integers.',
      'Combine identical repeated items into a single item with quantity in the name when natural (e.g. "Coffee with cream (x2)").',
      this.formatRecipesContext(recipes),
    ].join('\n\n');

    const response = await ai.models.generateContent({
      model: this.model,
      contents: rawText,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  calories: { type: Type.INTEGER },
                  protein: { type: Type.INTEGER },
                  carbs: { type: Type.INTEGER },
                },
                required: ['name', 'calories', 'protein', 'carbs'],
              },
            },
          },
          required: ['items'],
        },
      },
    });

    const text = response.text;
    if (!text) {
      throw new InternalServerErrorException('Empty response from Gemini');
    }

    const parsed = parsedMealsOutputSchema.parse(JSON.parse(text));
    return parsed.items;
  }

  async suggestMeals(
    entries: Pick<MealEntry, 'name' | 'calories' | 'protein' | 'carbs'>[],
    remaining: MacroTotals,
    recipes: Pick<Recipe, 'name' | 'ingredients'>[],
  ): Promise<SuggestionsResponse> {
    const ai = this.getClient();
    const loggedSummary =
      entries.length === 0
        ? 'Nothing logged yet today.'
        : entries
            .map(
              (e) =>
                `- ${e.name} (${e.calories} kcal, ${e.protein}g P, ${e.carbs}g C)`,
            )
            .join('\n');

    const systemInstruction = [
      'You are a nutrition assistant suggesting 2 to 3 practical meals or snacks to finish the day.',
      'Tailor suggestions to the remaining calorie, protein, and carb budget.',
      this.formatRecipesContext(recipes),
    ].join('\n\n');

    const prompt = [
      `Already logged today:\n${loggedSummary}`,
      `Remaining macro budget: ${remaining.calories} kcal, ${remaining.protein}g protein, ${remaining.carbs}g carbs.`,
      'Suggest 2-3 meals or snacks that fit well.',
    ].join('\n\n');

    const response = await ai.models.generateContent({
      model: this.model,
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  description: { type: Type.STRING },
                  calories: { type: Type.INTEGER },
                  protein: { type: Type.INTEGER },
                  carbs: { type: Type.INTEGER },
                },
                required: [
                  'name',
                  'description',
                  'calories',
                  'protein',
                  'carbs',
                ],
              },
            },
          },
          required: ['suggestions'],
        },
      },
    });

    const text = response.text;
    if (!text) {
      throw new InternalServerErrorException('Empty response from Gemini');
    }

    const raw = JSON.parse(text) as {
      suggestions: Array<{
        name: string;
        description: string;
        calories: number;
        protein: number;
        carbs: number;
      }>;
    };

    return suggestionsResponseSchema.parse({
      suggestions: raw.suggestions.map((s) => ({
        name: s.name,
        description: s.description,
        calories: Math.max(0, Math.round(s.calories)),
        protein: Math.max(0, Math.round(s.protein)),
        carbs: Math.max(0, Math.round(s.carbs)),
      })),
    });
  }

  async recommendTargets(
    profileText: string,
  ): Promise<RecommendedTargetsResponse> {
    const ai = this.getClient();
    const systemInstruction = [
      'You are a nutrition and fitness coach.',
      'Based on the user demographics and goals (such as age, weight, height, sex, activity level, and target outcome), calculate practical daily nutrition targets: calories (kcal), protein (g), and carbohydrates (g).',
      'Return integer targets within realistic ranges: targetCalories 800-6000, targetProtein 20-500, targetCarbs 0-800.',
      'Include a concise 1-2 sentence rationale explaining the numbers.',
    ].join('\n\n');

    const response = await ai.models.generateContent({
      model: this.model,
      contents: profileText,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            targetCalories: { type: Type.INTEGER },
            targetProtein: { type: Type.INTEGER },
            targetCarbs: { type: Type.INTEGER },
            rationale: { type: Type.STRING },
          },
          required: [
            'targetCalories',
            'targetProtein',
            'targetCarbs',
            'rationale',
          ],
        },
      },
    });

    const text = response.text;
    if (!text) {
      throw new InternalServerErrorException('Empty response from Gemini');
    }

    const raw = JSON.parse(text) as {
      targetCalories: number;
      targetProtein: number;
      targetCarbs: number;
      rationale: string;
    };

    const clamp = (value: number, min: number, max: number) =>
      Math.min(max, Math.max(min, Math.round(value)));

    return recommendedTargetsResponseSchema.parse({
      targetCalories: clamp(raw.targetCalories, 800, 6000),
      targetProtein: clamp(raw.targetProtein, 20, 500),
      targetCarbs: clamp(raw.targetCarbs, 0, 800),
      rationale: raw.rationale.trim(),
    });
  }
}

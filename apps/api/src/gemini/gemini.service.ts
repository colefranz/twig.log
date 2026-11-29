import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import {
  GoogleGenAI,
  type GenerateContentConfig,
  type Part,
} from '@google/genai';
import {
  recalculatedMacrosResponseSchema,
  recommendedTargetsResponseSchema,
  suggestionsResponseSchema,
  type MacroTotals,
  type RecalculateMacrosInput,
  type RecalculatedMacrosResponse,
  type RecommendedTargetsResponse,
  type SuggestionsResponse,
} from '@branz/contracts';
import { z } from 'zod';
import { type ImageAttachment } from '@branz/contracts';
import { type LogEntry } from '../entities/log-entry.entity.js';
import { describeGeminiError, formatGeminiFailure } from './gemini-error.js';

const MAX_LOGGED_RESPONSE = 2000;

// ── Schemas ──────────────────────────────────────────────────────────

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

export type AttachedFood = Pick<
  ParsedMealItem,
  'name' | 'calories' | 'protein' | 'carbs'
>;

// ── Request descriptor for the unified generate method ───────────────

interface GenerateRequest<T> {
  contents: string | Part[];
  systemInstruction: string;
  config: GenerateContentConfig;
  parse: (raw: unknown) => T;
}

// ── Service ──────────────────────────────────────────────────────────

@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);
  private readonly primaryModel =
    process.env.GEMINI_MODEL ?? 'gemini-2.5-flash';
  private readonly backupModel = process.env.GEMINI_BACKUP_MODEL;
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

  // ── Core: single generate-with-retry method ────────────────────────

  private async generate<T>(request: GenerateRequest<T>): Promise<T> {
    const models = [this.primaryModel];
    if (this.backupModel) {
      models.push(this.backupModel);
    }

    const failures: string[] = [];
    for (const model of models) {
      let responseText: string | undefined;
      try {
        const response = await this.getClient().models.generateContent({
          model,
          contents: request.contents,
          config: {
            ...request.config,
            systemInstruction: request.systemInstruction,
            responseMimeType: 'application/json',
          },
        });

        responseText = response.text;
        if (!responseText) {
          throw new Error('Empty response from Gemini');
        }

        return request.parse(JSON.parse(responseText));
      } catch (error) {
        const failure = describeGeminiError(error);
        failures.push(`${model} → ${formatGeminiFailure(failure)}`);
        this.logger.warn(
          {
            model,
            status: failure.status,
            code: failure.code,
            message: failure.message,
            response: responseText?.slice(0, MAX_LOGGED_RESPONSE),
          },
          `Gemini request failed on ${model}`,
        );
      }
    }

    throw new InternalServerErrorException(
      `All Gemini models failed: ${failures.join(' | ')}`,
    );
  }

  // ── Helpers ────────────────────────────────────────────────────────

  private jsonObjectSchema(
    schema: GenerateContentConfig['responseSchema'],
  ): GenerateContentConfig {
    return { responseSchema: schema };
  }

  // ── Public API ─────────────────────────────────────────────────────

  private buildParseMealContents(
    rawText: string,
    images: ImageAttachment[],
    attachedFoods: AttachedFood[],
  ): string | Part[] {
    const text = this.formatAttachedFoods(rawText, attachedFoods);
    if (images.length === 0) {
      return text;
    }
    const parts: Part[] = images.map((img) => ({
      inlineData: { data: img.data, mimeType: img.mimeType },
    }));
    if (text) {
      parts.push({ text });
    }
    return parts;
  }

  private formatAttachedFoods(
    rawText: string,
    attachedFoods: AttachedFood[],
  ): string {
    if (attachedFoods.length === 0) {
      return rawText;
    }
    const foods = attachedFoods
      .map(
        (food) =>
          `- ${food.name}: ${food.calories} kcal, ${food.protein}g protein, ${food.carbs}g carbs`,
      )
      .join('\n');
    return [
      `Foods selected by the user from their catalog:\n${foods}`,
      rawText ? `User notes:\n${rawText}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  async parseMeals(
    rawText: string,
    images: ImageAttachment[] = [],
    attachedFoods: AttachedFood[] = [],
  ): Promise<ParsedMealItem[]> {
    const { Type } = await import('@google/genai');

    const result = await this.generate({
      contents: this.buildParseMealContents(rawText, images, attachedFoods),
      systemInstruction: [
        'You are a nutrition tracking assistant.',
        'Parse the user food log—which may include plain text, food photos, or both—into discrete meal items with estimated calories (kcal), protein (g), and carbs (g) as integers.',
        'When both images and text are provided, treat them as a single combined log: extract all distinct food items shown in the images AND mentioned in the text.',
        'Foods selected from the catalog are already-known entries with exact macros: include every one of them as an item, keeping the stated macros unless the user notes change the portion or composition (e.g. "had half of this" halves the macros; "no mayo" removes it). Do not drop a selected food and do not count it twice.',
        'Attachment notes may refer to one, some, or all of the selected foods; apply them to the foods they plainly describe.',
        'If the text clarifies ingredients, portion sizes, or preparation methods for an attached photo (e.g., "fried in butter", "2 scoops", "sugar-free"), apply those details to the visual estimate rather than double-counting.',
        'Combine identical repeated items into a single item with quantity in the name when natural (e.g. "Coffee with cream (x2)").',
        'Sequential items that appear to be part of the same meal should be grouped together into one meal output.',
      ].join('\n\n'),
      config: this.jsonObjectSchema({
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
      }),
      parse: (raw) => parsedMealsOutputSchema.parse(raw).items,
    });

    return result;
  }

  async suggestMeals(
    entries: Pick<LogEntry, 'name' | 'calories' | 'protein' | 'carbs'>[],
    remaining: MacroTotals,
  ): Promise<SuggestionsResponse> {
    const { Type } = await import('@google/genai');

    const loggedSummary =
      entries.length === 0
        ? 'Nothing logged yet today.'
        : entries
            .map(
              (e) =>
                `- ${e.name} (${e.calories} kcal, ${e.protein}g P, ${e.carbs}g C)`,
            )
            .join('\n');

    return this.generate({
      contents: [
        `Already logged today:\n${loggedSummary}`,
        `Remaining macro budget: ${remaining.calories} kcal, ${remaining.protein}g protein, ${remaining.carbs}g carbs.`,
        'Suggest 2-3 meals or snacks that fit well.',
      ].join('\n\n'),
      systemInstruction: [
        'You are a nutrition assistant suggesting 2 to 3 practical meals or snacks to finish the day.',
        'Tailor suggestions to the remaining calorie, protein, and carb budget.',
      ].join('\n\n'),
      config: this.jsonObjectSchema({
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
              required: ['name', 'description', 'calories', 'protein', 'carbs'],
            },
          },
        },
        required: ['suggestions'],
      }),
      parse: (raw) => {
        const data = raw as {
          suggestions: Array<{
            name: string;
            description: string;
            calories: number;
            protein: number;
            carbs: number;
          }>;
        };
        return suggestionsResponseSchema.parse({
          suggestions: data.suggestions.map((s) => ({
            name: s.name,
            description: s.description,
            calories: Math.max(0, Math.round(s.calories)),
            protein: Math.max(0, Math.round(s.protein)),
            carbs: Math.max(0, Math.round(s.carbs)),
          })),
        });
      },
    });
  }

  async recommendTargets(
    profileText: string,
  ): Promise<RecommendedTargetsResponse> {
    const { Type } = await import('@google/genai');

    const clamp = (value: number, min: number, max: number) =>
      Math.min(max, Math.max(min, Math.round(value)));

    return this.generate({
      contents: profileText,
      systemInstruction: [
        'You are a nutrition and fitness coach.',
        'Based on the user demographics and goals (such as age, weight, height, sex, activity level, and target outcome), calculate practical daily nutrition targets: calories (kcal), protein (g), and carbohydrates (g).',
        'Return integer targets within realistic ranges: targetCalories 800-6000, targetProtein 20-500, targetCarbs 0-800.',
        'Include a concise 1-2 sentence rationale explaining the numbers.',
      ].join('\n\n'),
      config: this.jsonObjectSchema({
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
      }),
      parse: (raw) => {
        const data = raw as {
          targetCalories: number;
          targetProtein: number;
          targetCarbs: number;
          rationale: string;
        };
        return recommendedTargetsResponseSchema.parse({
          targetCalories: clamp(data.targetCalories, 800, 6000),
          targetProtein: clamp(data.targetProtein, 20, 500),
          targetCarbs: clamp(data.targetCarbs, 0, 800),
          rationale: data.rationale.trim(),
        });
      },
    });
  }

  async recalculateMacros(
    input: RecalculateMacrosInput,
  ): Promise<RecalculatedMacrosResponse> {
    const { Type } = await import('@google/genai');

    const clamp = (value: number, min: number, max: number) =>
      Math.min(max, Math.max(min, Math.round(value)));

    return this.generate({
      contents: [
        `Food: ${input.item.name}`,
        `Current estimate: ${input.item.calories} kcal, ${input.item.protein}g protein, ${input.item.carbs}g carbs.`,
        `Requested changes: ${input.description}`,
      ].join('\n\n'),
      systemInstruction: [
        'You are a nutrition tracking assistant.',
        'Apply the requested changes to the current food estimate and return the full revised calories (kcal), protein (g), and carbs (g) as integers.',
        'Return integer macros within realistic ranges: calories 0-6000, protein 0-500, carbs 0-800.',
        'Include a concise 1-2 sentence rationale explaining the revision.',
      ].join('\n\n'),
      config: this.jsonObjectSchema({
        type: Type.OBJECT,
        properties: {
          calories: { type: Type.INTEGER },
          protein: { type: Type.INTEGER },
          carbs: { type: Type.INTEGER },
          rationale: { type: Type.STRING },
        },
        required: ['calories', 'protein', 'carbs', 'rationale'],
      }),
      parse: (raw) => {
        const data = raw as {
          calories: number;
          protein: number;
          carbs: number;
          rationale: string;
        };
        return recalculatedMacrosResponseSchema.parse({
          macros: {
            calories: clamp(data.calories, 0, 6000),
            protein: clamp(data.protein, 0, 500),
            carbs: clamp(data.carbs, 0, 800),
          },
          rationale: data.rationale.trim(),
        });
      },
    });
  }
}

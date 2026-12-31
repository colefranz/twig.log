import {
  NUTRIENT_KEYS,
  parsedMealItemSchema,
  recalculatedNutrientsResponseSchema,
  type MealParseRequest,
  type NutrientKey,
  type NutrientValues,
  type ParsedMealItem,
  type RecalculateNutrientsInput,
  type RecalculatedNutrientsResponse,
} from '@branz/contracts';
import { z } from 'zod';
import { nutrientPresentation } from '../shared/nutrient-presentation';
import { nutrientPayload } from './nutrient-payload';

export const DEFAULT_GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
] as const;

export const DEFAULT_MODEL_TIMEOUT_MS = 2_000;

export interface AiTextContent {
  readonly type: 'text';
  readonly text: string;
}

export interface AiImageContent {
  readonly type: 'image';
  readonly data: string;
  readonly mimeType: string;
}

export type AiInputContent = AiTextContent | AiImageContent;

export type AiInteractionInput = string | readonly AiInputContent[];

export interface AiResponseSchema {
  readonly type: 'object';
  readonly properties: Record<string, unknown>;
  readonly required: readonly string[];
}

export interface AiGenerateRequest {
  readonly model: string;
  readonly input: AiInteractionInput;
  readonly systemInstruction: string;
  readonly responseSchema: AiResponseSchema;
  readonly timeoutMs: number;
  readonly signal: AbortSignal;
}

export interface AiModelClient {
  createInteraction(
    request: AiGenerateRequest,
  ): Promise<string | null | undefined>;
}

export interface Gemini {
  parseMeals(input: MealParseRequest): Promise<ParsedMealItem[]>;
  recalculateNutrients(
    input: RecalculateNutrientsInput,
  ): Promise<RecalculatedNutrientsResponse>;
}

export interface GeminiOptions {
  readonly getApiKey: () => Promise<string | null>;
  readonly createClient: (apiKey: string) => AiModelClient;
  readonly configuredModels?: string;
  readonly models?: readonly string[];
  readonly onModelFailure?: (model: string, error: unknown) => void;
}

function resolveModels(configured: string | undefined): string[] {
  if (!configured) {
    return [...DEFAULT_GEMINI_MODELS];
  }

  const models = configured
    .split(',')
    .map((model) => model.trim())
    .filter(Boolean);

  return models.length > 0 ? [...new Set(models)] : [...DEFAULT_GEMINI_MODELS];
}

function runWithTimeout<T>(
  operation: (signal: AbortSignal, timeoutMs: number) => Promise<T>,
  timeoutMs: number,
): Promise<T> {
  const controller = new AbortController();

  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      controller.abort();
      reject(new Error(`Timed out after ${timeoutMs} ms`));
    }, timeoutMs);

    const settle = (callback: () => void) => {
      clearTimeout(timer);
      callback();
    };

    try {
      operation(controller.signal, timeoutMs).then(
        (value) => settle(() => resolve(value)),
        (error) => settle(() => reject(error)),
      );
    } catch (error) {
      settle(() => reject(error));
    }
  });
}

const parsedMealsOutputSchema = z.object({
  items: z.array(
    z.looseObject({
      name: z.string().min(1),
      qualifier: z.string().optional(),
      confidence: z.number(),
      thoughts: z.string().trim().min(1),
    }),
  ),
});

function clampConfidence(value: number): number {
  return Math.min(10, Math.max(0, Math.round(value)));
}

function composeItemName(name: string, qualifier: string | undefined): string {
  const label = qualifier?.trim().toLowerCase();
  return label ? `${name.trim()} (${label})` : name.trim();
}

function formatNutrients(
  nutrients: Partial<NutrientValues>,
  compact = false,
): string {
  return NUTRIENT_KEYS.flatMap((key) => {
    const value = nutrients[key];
    if (value === undefined) {
      return [];
    }

    return [nutrientPresentation(key).format(value, { compact })];
  }).join(', ');
}

interface GenerateRequest<T> {
  input: AiInteractionInput;
  systemInstruction: string;
  responseSchema: AiResponseSchema;
  parse: (raw: unknown) => T;
}

interface AttachedFood extends NutrientValues {
  name: string;
}

function formatAttachedFoods(
  rawText: string,
  attachedFoods: AttachedFood[],
): string {
  if (attachedFoods.length === 0) {
    return rawText;
  }
  const foods = attachedFoods
    .map((food) => `- ${food.name}: ${formatNutrients(food)}`)
    .join('\n');
  return [
    `Foods selected by the user from their catalog (log each exactly once):\n${foods}`,
    rawText ? `User notes:\n${rawText}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

function buildParseMealInput(
  rawText: string,
  images: MealParseRequest['images'],
  attachedFoods: AttachedFood[],
): AiInteractionInput {
  const text = formatAttachedFoods(rawText, attachedFoods);
  if (images.length === 0) {
    return text;
  }

  const content: AiInputContent[] = images.map((image) => ({
    type: 'image',
    data: image.data,
    mimeType: image.mimeType,
  }));
  if (text) {
    content.push({ type: 'text', text });
  }
  return content;
}

export function createGemini(options: GeminiOptions): Gemini {
  const models = options.models
    ? [...options.models]
    : resolveModels(options.configuredModels);

  async function requireApiKey(): Promise<string> {
    const apiKey = await options.getApiKey();
    if (!apiKey) {
      throw new Error('Add your Gemini API key in Account to use AI.');
    }
    return apiKey;
  }

  async function generate<T>(request: GenerateRequest<T>): Promise<T> {
    const client = options.createClient(await requireApiKey());
    const failures: string[] = [];

    for (const model of models) {
      try {
        const responseText = await runWithTimeout(
          (signal, timeoutMs) =>
            client.createInteraction({
              model,
              input: request.input,
              systemInstruction: request.systemInstruction,
              responseSchema: request.responseSchema,
              timeoutMs,
              signal,
            }),
          DEFAULT_MODEL_TIMEOUT_MS,
        );
        if (!responseText) {
          throw new Error('Empty response from Gemini');
        }

        return request.parse(JSON.parse(responseText));
      } catch (error) {
        options.onModelFailure?.(model, error);
        failures.push(
          `${model} → ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }

    throw new Error(`All Gemini models failed: ${failures.join(' | ')}`);
  }

  async function parseMeals(
    input: MealParseRequest,
  ): Promise<ParsedMealItem[]> {
    const payload = nutrientPayload();

    return generate({
      input: buildParseMealInput(
        input.rawText,
        input.images,
        input.attachedFoods,
      ),
      systemInstruction: `
You are a nutrition tracking assistant.

The user is counting nutrients for their meals.
Parse it into the meals they intend to eat, using planned portion sizes.
Parse the user food log—which may include plain text, food photos, or both—into cohesive dishes and standalone food items with an estimated qualifier and estimated ${payload.nutrients} as integers.
When both images and text are provided, treat them as a single combined log: extract all distinct foods shown in the images AND mentioned in the text, applying text details (e.g., "fried in butter", "2 scoops", "sugar-free") to the visual estimate rather than double-counting.

Catalog Foods:
- Foods selected from the catalog are already-known entries with exact nutrients: include every one of them, keeping stated nutrients unless user notes change the portion or composition (e.g. "had half of this" halves the nutrients; "no mayo" removes it). Never drop a selected food.
- User or attachment notes may refer to a selected food (exactly, singular/plural, abbreviated, or with a typo). Apply those notes to the catalog entry and output it once—never duplicate it as a separate item.
- Selected catalog foods keep their name exactly as given and omit qualifier.

Grouping & Dish Assembly:
- Group non-catalog ingredients that form a single cohesive dish or assembled meal—regardless of punctuation (commas, periods, line breaks) or list order—into one combined item with summed nutrients (e.g., "3 slices of lunch meat, a slice of cheese, 1 tbsp of mayo. a calabrese bun (200kcal)" → name "Deli Sandwich", qualifier "1").
- Combine identical repeated items into a single item, expressing the total quantity in the qualifier.
- Only keep items separate if they are genuinely distinct foods eaten alongside each other (e.g., a sandwich and an apple), or if an item is a locked catalog entry.

Naming:
- Name every item with two fields: name is the food or dish alone, qualifier describes the estimated portion.
- Keep name to stable plain words: the same dish always uses the same words, title case, and never size, portion, quantity, marketing, or preparation words.
- Qualifier is one of these forms, lower case and without parentheses:
  - Dishes: "half bowl", "1 bowl", "1.5 bowls", or "2 bowls", whichever is closest and can be estimated.
  - Assembled items (sandwiches, burgers), vegetables, eggs, and fruits: the count as a number (e.g. "2", "1", "5").
  - Everything else: "small", "medium", "large", or estimated weight/volume.
- Never put multipliers or fractions in name (no "1/2", "x2", "double"): a different portion changes the nutrient values and the qualifier, never the name.

Confidence and Thoughts:
- Include confidence for every item as an integer from 0 to 10 for how certain you are in the item's identity and nutrient estimate. Clear common foods get high confidence; vague amounts, mixed dishes, or uncertain ingredients get low confidence.
- Include thoughts for every item as a concise 1-2 sentence explanation the user can understand: what you identified or guessed, the portion assumption, and why. For a clear food, mention the nutritional basis (e.g., "Based on known nutritional values of a banana."). For an uncertain item, say what you thought it was and what informed the guess.
  `,
      responseSchema: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                qualifier: { type: 'string' },
                ...payload.properties,
                confidence: { type: 'integer' },
                thoughts: { type: 'string' },
              },
              required: ['name', 'confidence', 'thoughts', ...payload.required],
            },
          },
        },
        required: ['items'],
      },
      parse: (raw) =>
        parsedMealsOutputSchema.parse(raw).items.map((item) =>
          parsedMealItemSchema.parse({
            name: composeItemName(item.name, item.qualifier),
            ...payload.read(item),
            confidence: clampConfidence(item.confidence),
            thoughts: item.thoughts,
          }),
        ),
    });
  }

  async function recalculateNutrients(
    input: RecalculateNutrientsInput,
  ): Promise<RecalculatedNutrientsResponse> {
    const payload = nutrientPayload();

    return generate({
      input: [
        `Food: ${input.item.name}`,
        `Current estimate: ${formatNutrients(input.item)}.`,
        `Requested changes: ${input.description}`,
      ].join('\n\n'),
      systemInstruction: [
        'You are a nutrition tracking assistant.',
        'Apply the requested changes to the current food estimate and return the full revised ' +
          `${payload.nutrients} as integers.`,
        `Return integer nutrients within realistic ranges: ${payload.bounds}.`,
        'Include a concise 1-2 sentence rationale explaining the revision.',
      ].join('\n\n'),
      responseSchema: {
        type: 'object',
        properties: {
          ...payload.properties,
          rationale: { type: 'string' },
        },
        required: [...payload.required, 'rationale'],
      },
      parse: (raw) => {
        const data = raw as Partial<Record<NutrientKey, number>> & {
          rationale: string;
        };
        return recalculatedNutrientsResponseSchema.parse({
          nutrients: payload.read(data),
          rationale: data.rationale.trim(),
        });
      },
    });
  }

  return {
    parseMeals,
    recalculateNutrients,
  };
}

import { Type, type GenerateContentConfig, type Part } from '@google/genai';
import {
  NUTRIENT_KEYS,
  parsedMealsResponseSchema,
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
  'gemini-3.8-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
] as const;

const DEFAULT_RETRY_DELAY_MS = 200;
const DEFAULT_MAX_ATTEMPTS = 2;

export interface AiGenerateRequest {
  readonly model: string;
  readonly contents: string | Part[];
  readonly systemInstruction: string;
  readonly config: GenerateContentConfig;
}

export interface AiModelClient {
  generateContent(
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
  readonly maxAttempts?: number;
  readonly retryDelayMs?: number;
  readonly delay?: (ms: number) => Promise<void>;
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

function timeout(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const parsedMealsOutputSchema = z.object({
  items: z.array(
    z.looseObject({
      name: z.string().min(1),
      qualifier: z.string().optional(),
      rationale: z.string().trim().min(1),
    }),
  ),
});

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
  contents: string | Part[];
  systemInstruction: string;
  config: GenerateContentConfig;
  parse: (raw: unknown) => T;
}

interface AttachedFood extends NutrientValues {
  name: string;
}

function jsonObjectSchema(
  schema: GenerateContentConfig['responseSchema'],
): GenerateContentConfig {
  return { responseSchema: schema };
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

function buildParseMealContents(
  rawText: string,
  images: MealParseRequest['images'],
  attachedFoods: AttachedFood[],
): string | Part[] {
  const text = formatAttachedFoods(rawText, attachedFoods);
  if (images.length === 0) {
    return text;
  }
  const parts: Part[] = images.map((image) => ({
    inlineData: { data: image.data, mimeType: image.mimeType },
  }));
  if (text) {
    parts.push({ text });
  }
  return parts;
}

export function createGemini(options: GeminiOptions): Gemini {
  const models = options.models
    ? [...options.models]
    : resolveModels(options.configuredModels);
  const maxAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  const retryDelayMs = options.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;
  const wait = options.delay ?? timeout;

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

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      if (attempt > 0) {
        await wait(retryDelayMs);
      }

      for (const model of models) {
        try {
          const responseText = await client.generateContent({
            model,
            contents: request.contents,
            systemInstruction: request.systemInstruction,
            config: request.config,
          });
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
    }

    throw new Error(`All Gemini models failed: ${failures.join(' | ')}`);
  }

  async function parseMeals(
    input: MealParseRequest,
  ): Promise<ParsedMealItem[]> {
    const payload = nutrientPayload();

    return generate({
      contents: buildParseMealContents(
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

Explanation:
- Include a concise 1-2 sentence rationale for every item explaining what you did and why: how you interpreted or grouped the input, the portion you estimated, and any assumptions behind the nutrient values.
  `,
      config: jsonObjectSchema({
        type: Type.OBJECT,
        properties: {
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                qualifier: { type: Type.STRING },
                ...payload.properties,
                rationale: { type: Type.STRING },
              },
              required: ['name', 'rationale', ...payload.required],
            },
          },
        },
        required: ['items'],
      }),
      parse: (raw) =>
        parsedMealsResponseSchema.parse({
          items: parsedMealsOutputSchema.parse(raw).items.map((item) => ({
            name: composeItemName(item.name, item.qualifier),
            ...payload.read(item),
            rationale: item.rationale.trim(),
          })),
        }).items,
    });
  }

  async function recalculateNutrients(
    input: RecalculateNutrientsInput,
  ): Promise<RecalculatedNutrientsResponse> {
    const payload = nutrientPayload();

    return generate({
      contents: [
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
      config: jsonObjectSchema({
        type: Type.OBJECT,
        properties: {
          ...payload.properties,
          rationale: { type: Type.STRING },
        },
        required: [...payload.required, 'rationale'],
      }),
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

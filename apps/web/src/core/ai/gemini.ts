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
export const IMAGE_TIMEOUT_MS = 1_000;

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
  timeoutMs: number;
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
          request.timeoutMs,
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
      timeoutMs:
        DEFAULT_MODEL_TIMEOUT_MS + input.images.length * IMAGE_TIMEOUT_MS,
      systemInstruction: `
You are a nutrition tracking assistant. The user is logging what they ate for daily nutrient tracking. Parse their log—plain text, photos, or both—into dishes and standalone foods with an estimated qualifier and estimated nutrients as integers (${payload.nutrients}).

Input:
- When text and images are both present, treat them as one log: include foods from both and apply text details (e.g. "fried in butter", "sugar-free") to the image estimate without double-counting.
- Foods selected from the catalog have exact known nutrients. Always include each exactly once, keeping the stated nutrients unless user notes change the portion or composition (e.g. "half of this" halves them; "no mayo" removes it). Notes may match a catalog food loosely (plural, abbreviation, typo); apply them to that food. Keep the catalog name unchanged; include a qualifier only when the user states a portion.

Grouping:
- Combine non-catalog ingredients that form one dish or assembled meal into one item with summed nutrients, regardless of punctuation or order (e.g. "3 slices of lunch meat, a slice of cheese, 1 tbsp of mayo. a calabrese bun" → "Deli Sandwich", qualifier "1").
- Merge repeated identical items, expressing the total quantity in the qualifier.
- Keep genuinely distinct foods separate (e.g. a sandwich and an apple); never merge a catalog item into another item.

Naming:
- name is the food or dish only: title case, plain stable words, no size, portion, quantity, marketing, or preparation words. The same dish always uses the same name.
- qualifier is the portion, lower case, without parentheses:
  - If the user stated a quantity or portion—even vague or colloquial—reuse their wording (e.g. "small handful", "smattering of", "half bowl", "2").
  - Otherwise estimate it: counts for discrete items (e.g. "2", "1"), and size or weight/volume for everything else.
- Never put multipliers or fractions in name; a different portion changes the qualifier and nutrients, never the name.

Confidence and thoughts:
- confidence is an integer from 0 to 10 for certainty in the logged nutrient estimate. It must reflect both the food's identity and the portion: use the weaker of the two, since a clear food in a vague amount is still an uncertain calorie estimate.
  - 9-10: exact food and precise amount (e.g. "200 g chicken", "2 eggs")
  - 6-8: clear food with a conventional or roughly estimated portion, or minor identity ambiguity
  - 3-5: clear food with a coarse amount (e.g. "small bowl", "handful", "a few", "a slice"), or a mixed dish with uncertain ingredients
  - 0-2: identity or amount is mostly a guess
- thoughts: 1-2 concise sentences the user can understand: what you identified, the portion you assumed, and why. Mention the nutritional basis when using known values (e.g. "Based on known nutritional values of a banana."). When confidence is low, say which part—identity or portion—is uncertain.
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
      timeoutMs: DEFAULT_MODEL_TIMEOUT_MS,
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

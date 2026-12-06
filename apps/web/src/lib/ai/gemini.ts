import {
  GoogleGenAI,
  Type,
  type GenerateContentConfig,
  type Part,
} from '@google/genai';
import {
  NUTRIENT_KEYS,
  recalculatedNutrientsResponseSchema,
  recommendedTargetsResponseSchema,
  suggestionsResponseSchema,
  type NutrientEntryInput,
  type NutrientKey,
  type NutrientTargetKey,
  type NutrientValues,
  type MealParseRequest,
  type MealSuggestionRequest,
  type RecalculatedNutrientsResponse,
  type RecalculateNutrientsInput,
  type RecommendedTargetsResponse,
  type RecommendTargetsInput,
  type SuggestionsResponse,
} from '@branz/contracts';
import { z } from 'zod';
import { nutrientPresentation } from '../nutrient-presentation';
import { getGeminiApiKey } from './api-key';
import { nutrientPayload, nutrientTargetPayload } from './nutrient-payload';

const DEFAULT_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash-lite',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
] as const;

const RETRY_DELAY_MS = 200;
const MAX_ATTEMPTS = 2;

function resolveModels(): string[] {
  const configured = process.env.NEXT_PUBLIC_GEMINI_MODELS;
  if (!configured) {
    return [...DEFAULT_MODELS];
  }

  const models = configured
    .split(',')
    .map((model) => model.trim())
    .filter(Boolean);

  return models.length > 0 ? [...new Set(models)] : [...DEFAULT_MODELS];
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const parsedMealsOutputSchema = z.object({
  items: z.array(z.looseObject({ name: z.string().min(1) })),
});

function formatNutrientNames(keys: readonly NutrientKey[]): string {
  return keys
    .map((key) => nutrientPresentation(key).label.toLowerCase())
    .join(', ');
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

function requireApiKey(): string {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error('Add your Gemini API key in Account to use AI.');
  }
  return apiKey;
}

async function generate<T>(request: GenerateRequest<T>): Promise<T> {
  const client = new GoogleGenAI({ apiKey: requireApiKey() });
  const models = resolveModels();
  const failures: string[] = [];

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    if (attempt > 0) {
      await delay(RETRY_DELAY_MS);
    }

    for (const model of models) {
      try {
        const response = await client.models.generateContent({
          model,
          contents: request.contents,
          config: {
            ...request.config,
            systemInstruction: request.systemInstruction,
            responseMimeType: 'application/json',
          },
        });

        const responseText = response.text;
        if (!responseText) {
          throw new Error('Empty response from Gemini');
        }

        return request.parse(JSON.parse(responseText));
      } catch (error) {
        console.warn(`Gemini request failed on ${model}`, error);
        failures.push(
          `${model} → ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
  }

  throw new Error(`All Gemini models failed: ${failures.join(' | ')}`);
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

async function parseMeals(
  input: MealParseRequest,
): Promise<NutrientEntryInput[]> {
  const payload = nutrientPayload();

  return generate({
    contents: buildParseMealContents(
      input.rawText,
      input.images,
      input.attachedFoods,
    ),
    systemInstruction: [
      'You are a nutrition tracking assistant.',
      input.isPlanned
        ? 'The user is planning or preparing this food for later, not eating it now. Parse it into the meals they intend to eat, using planned portion sizes.'
        : 'The user is logging food they have already eaten.',
      'Parse the user food log—which may include plain text, food photos, or both—into discrete meal items with estimated ' +
        `${payload.nutrients} as integers.`,
      'When both images and text are provided, treat them as a single combined log: extract all distinct food items shown in the images AND mentioned in the text.',
      'Foods selected from the catalog are already-known entries with exact nutrients: include every one of them as an item, keeping the stated nutrients unless the user notes change the portion or composition (e.g. "had half of this" halves the nutrients; "no mayo" removes it). Do not drop a selected food.',
      'The user notes may also name a selected food—exactly, in the plural or singular, abbreviated, or with a typo. Any mention that plainly refers to a selected food is that same entry: output it once with the selected nutrients and never as a separate item. Only output an additional item when it is genuinely different food.',
      'Attachment notes may refer to one, some, or all of the selected foods; apply them to the foods they plainly describe.',
      'If the text clarifies ingredients, portion sizes, or preparation methods for an attached photo (e.g., "fried in butter", "2 scoops", "sugar-free"), apply those details to the visual estimate rather than double-counting.',
      'Combine identical repeated items into a single item with quantity in the name when natural (e.g. "Coffee with cream (x2)").',
      'Sequential items that appear to be part of the same meal should be grouped together into one meal output.',
    ].join('\n\n'),
    config: jsonObjectSchema({
      type: Type.OBJECT,
      properties: {
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              ...payload.properties,
            },
            required: ['name', ...payload.required],
          },
        },
      },
      required: ['items'],
    }),
    parse: (raw) =>
      parsedMealsOutputSchema.parse(raw).items.map((item) => ({
        name: item.name,
        ...payload.read(item),
      })),
  });
}

async function suggestMeals(
  input: MealSuggestionRequest,
): Promise<SuggestionsResponse> {
  const loggedSummary =
    input.entries.length === 0
      ? 'Nothing logged yet today.'
      : input.entries
          .map((entry) => `- ${entry.name} (${formatNutrients(entry, true)})`)
          .join('\n');

  const remainingKeys = NUTRIENT_KEYS.filter(
    (key) => input.remaining[key] !== undefined,
  );
  const remainingBudget = formatNutrients(input.remaining);
  const budgetProse =
    remainingKeys.length > 0
      ? `Tailor suggestions to the remaining ${formatNutrientNames(remainingKeys)} budget.`
      : "Tailor suggestions to the day's intake.";
  const payload = nutrientPayload();

  return generate({
    contents: [
      `Already logged today:\n${loggedSummary}`,
      remainingBudget ? `Remaining nutrient budget: ${remainingBudget}.` : '',
    ]
      .filter(Boolean)
      .join('\n\n'),
    systemInstruction: [
      'You are a meal planning assistant suggesting 4 practical meals or snacks to finish the day.',
      `- ${budgetProse}`,
      '- Ensure adequate variety, and avoid repeating the same ingredients across meals.',
      '- The goal is ideas within/around budget.',
      '- Ensure multiple suggestions are practical and easy to prepare (under 10 minutes).',
    ].join('\n'),
    config: jsonObjectSchema({
      type: Type.OBJECT,
      properties: {
        suggestions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              description: { type: Type.STRING },
              ...payload.properties,
            },
            required: ['name', 'description', ...payload.required],
          },
        },
      },
      required: ['suggestions'],
    }),
    parse: (raw) => {
      const data = raw as {
        suggestions: Array<
          { name: string; description: string } & Partial<
            Record<NutrientKey, number>
          >
        >;
      };
      return suggestionsResponseSchema.parse({
        suggestions: data.suggestions.map((suggestion) => ({
          name: suggestion.name,
          description: suggestion.description,
          ...payload.read(suggestion),
        })),
      });
    },
  });
}

async function recommendTargets(
  input: RecommendTargetsInput,
): Promise<RecommendedTargetsResponse> {
  const payload = nutrientTargetPayload(input.nutrients);

  return generate({
    contents: input.profileText,
    systemInstruction: [
      'You are a nutrition and fitness coach.',
      'Based on the user demographics and goals (such as age, weight, height, sex, activity level, and target outcome), calculate practical daily nutrition targets: ' +
        `${payload.nutrients}.`,
      `Return integer targets within realistic ranges: ${payload.bounds}.`,
      'Include a concise 1-2 sentence rationale explaining the numbers.',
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
      const data = raw as Partial<Record<NutrientTargetKey, number>> & {
        rationale: string;
      };
      return recommendedTargetsResponseSchema.parse({
        targets: payload.read(data),
        rationale: data.rationale.trim(),
      });
    },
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

export const gemini = {
  parseMeals,
  suggestMeals,
  recommendTargets,
  recalculateNutrients,
};

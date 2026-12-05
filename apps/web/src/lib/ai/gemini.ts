import {
  GoogleGenAI,
  Type,
  type GenerateContentConfig,
  type Part,
} from '@google/genai';
import {
  MACRO_DEFINITIONS,
  MACRO_KEYS,
  MACRO_TARGET_KEYS,
  recalculatedMacrosResponseSchema,
  recommendedTargetsResponseSchema,
  suggestionsResponseSchema,
  type MacroEntryInput,
  type MacroKey,
  type MacroTargetKey,
  type MacroTotals,
  type MealParseRequest,
  type MealSuggestionRequest,
  type RecalculatedMacrosResponse,
  type RecalculateMacrosInput,
  type RecommendedTargetsResponse,
  type RecommendTargetsInput,
  type SuggestionsResponse,
} from '@branz/contracts';
import { z } from 'zod';
import { fromEntries } from '../typed-object';
import { getGeminiApiKey } from './api-key';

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

const macroJsonProperties = fromEntries(
  MACRO_KEYS.map((key) => [key, { type: Type.INTEGER }] as const),
);

const targetJsonProperties = fromEntries(
  MACRO_TARGET_KEYS.map(
    (key) =>
      [MACRO_DEFINITIONS[key].targetKey, { type: Type.INTEGER }] as const,
  ),
);

const targetJsonKeys = MACRO_TARGET_KEYS.map(
  (key) => MACRO_DEFINITIONS[key].targetKey,
);

function formatEntryBounds(): string {
  return MACRO_KEYS.map((key) => {
    const { min, max } = MACRO_DEFINITIONS[key].entry;

    return `${key} ${min}-${max}`;
  }).join(', ');
}

function formatTargetBounds(): string {
  return MACRO_TARGET_KEYS.map((key) => {
    const { target, targetKey } = MACRO_DEFINITIONS[key];

    return `${targetKey} ${target.min}-${target.max}`;
  }).join(', ');
}

function formatMacros(macros: MacroTotals, compact = false): string {
  return MACRO_KEYS.map((key) => {
    const { unit, compactUnit, label } = MACRO_DEFINITIONS[key];

    if (compactUnit === unit) {
      return `${macros[key]} ${unit}`;
    }

    return `${macros[key]}${unit} ${compact ? compactUnit : label.toLowerCase()}`;
  }).join(', ');
}

interface GenerateRequest<T> {
  contents: string | Part[];
  systemInstruction: string;
  config: GenerateContentConfig;
  parse: (raw: unknown) => T;
}

interface AttachedFood extends MacroTotals {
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
    .map((food) => `- ${food.name}: ${formatMacros(food)}`)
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

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function readMacros(source: object): MacroTotals {
  const macros = {} as MacroTotals;
  const values = source as Partial<Record<MacroKey, number>>;

  for (const key of MACRO_KEYS) {
    const { min, max } = MACRO_DEFINITIONS[key].entry;
    macros[key] = clamp(values[key] ?? 0, min, max);
  }

  return macros;
}

function readTargets(
  source: Partial<Record<MacroTargetKey, number>>,
): Record<MacroTargetKey, number> {
  const targets = {} as Record<MacroTargetKey, number>;

  for (const key of MACRO_TARGET_KEYS) {
    const { targetKey, target } = MACRO_DEFINITIONS[key];
    targets[targetKey] = clamp(source[targetKey] ?? 0, target.min, target.max);
  }

  return targets;
}

async function parseMeals(input: MealParseRequest): Promise<MacroEntryInput[]> {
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
      'Parse the user food log—which may include plain text, food photos, or both—into discrete meal items with estimated calories (kcal), protein (g), and carbs (g) as integers.',
      'When both images and text are provided, treat them as a single combined log: extract all distinct food items shown in the images AND mentioned in the text.',
      'Foods selected from the catalog are already-known entries with exact macros: include every one of them as an item, keeping the stated macros unless the user notes change the portion or composition (e.g. "had half of this" halves the macros; "no mayo" removes it). Do not drop a selected food.',
      'The user notes may also name a selected food—exactly, in the plural or singular, abbreviated, or with a typo. Any mention that plainly refers to a selected food is that same entry: output it once with the selected macros and never as a separate item. Only output an additional item when it is genuinely different food.',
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
              ...macroJsonProperties,
            },
            required: ['name', ...MACRO_KEYS],
          },
        },
      },
      required: ['items'],
    }),
    parse: (raw) =>
      parsedMealsOutputSchema.parse(raw).items.map((item) => ({
        name: item.name,
        ...readMacros(item),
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
          .map((entry) => `- ${entry.name} (${formatMacros(entry, true)})`)
          .join('\n');

  return generate({
    contents: [
      `Already logged today:\n${loggedSummary}`,
      `Remaining macro budget: ${formatMacros(input.remaining)}.`,
    ].join('\n\n'),
    systemInstruction: [
      'You are a meal planning assistant suggesting 4 practical meals or snacks to finish the day.',
      '- Tailor suggestions to the remaining calorie, protein, and carb budget.',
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
              ...macroJsonProperties,
            },
            required: ['name', 'description', ...MACRO_KEYS],
          },
        },
      },
      required: ['suggestions'],
    }),
    parse: (raw) => {
      const data = raw as {
        suggestions: Array<
          { name: string; description: string } & Partial<
            Record<MacroKey, number>
          >
        >;
      };
      return suggestionsResponseSchema.parse({
        suggestions: data.suggestions.map((suggestion) => ({
          name: suggestion.name,
          description: suggestion.description,
          ...readMacros(suggestion),
        })),
      });
    },
  });
}

async function recommendTargets(
  input: RecommendTargetsInput,
): Promise<RecommendedTargetsResponse> {
  return generate({
    contents: input.profileText,
    systemInstruction: [
      'You are a nutrition and fitness coach.',
      'Based on the user demographics and goals (such as age, weight, height, sex, activity level, and target outcome), calculate practical daily nutrition targets: calories (kcal), protein (g), and carbohydrates (g).',
      `Return integer targets within realistic ranges: ${formatTargetBounds()}.`,
      'Include a concise 1-2 sentence rationale explaining the numbers.',
    ].join('\n\n'),
    config: jsonObjectSchema({
      type: Type.OBJECT,
      properties: {
        ...targetJsonProperties,
        rationale: { type: Type.STRING },
      },
      required: [...targetJsonKeys, 'rationale'],
    }),
    parse: (raw) => {
      const data = raw as Partial<Record<MacroTargetKey, number>> & {
        rationale: string;
      };
      return recommendedTargetsResponseSchema.parse({
        ...readTargets(data),
        rationale: data.rationale.trim(),
      });
    },
  });
}

async function recalculateMacros(
  input: RecalculateMacrosInput,
): Promise<RecalculatedMacrosResponse> {
  return generate({
    contents: [
      `Food: ${input.item.name}`,
      `Current estimate: ${formatMacros(input.item)}.`,
      `Requested changes: ${input.description}`,
    ].join('\n\n'),
    systemInstruction: [
      'You are a nutrition tracking assistant.',
      'Apply the requested changes to the current food estimate and return the full revised calories (kcal), protein (g), and carbs (g) as integers.',
      `Return integer macros within realistic ranges: ${formatEntryBounds()}.`,
      'Include a concise 1-2 sentence rationale explaining the revision.',
    ].join('\n\n'),
    config: jsonObjectSchema({
      type: Type.OBJECT,
      properties: {
        ...macroJsonProperties,
        rationale: { type: Type.STRING },
      },
      required: [...MACRO_KEYS, 'rationale'],
    }),
    parse: (raw) => {
      const data = raw as Partial<Record<MacroKey, number>> & {
        rationale: string;
      };
      return recalculatedMacrosResponseSchema.parse({
        macros: readMacros(data),
        rationale: data.rationale.trim(),
      });
    },
  });
}

export const gemini = {
  parseMeals,
  suggestMeals,
  recommendTargets,
  recalculateMacros,
};

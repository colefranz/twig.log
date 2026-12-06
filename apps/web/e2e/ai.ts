import type { Page } from '@playwright/test';

export const TEST_GEMINI_KEY = 'test-gemini-key';

const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/**';
const GEMINI_KEY_STORAGE = 'branz_gemini_api_key';

export type AiOperation =
  'parseMeals' | 'suggestMeals' | 'recommendTargets' | 'recalculateNutrients';

export interface AiCall {
  readonly operation: AiOperation;
  readonly prompt: string;
}

export interface AiMock {
  readonly calls: readonly AiCall[];
  callsFor(operation: AiOperation): readonly AiCall[];
}

interface GeminiContentPart {
  readonly text?: string;
}

interface GeminiContent {
  readonly parts?: readonly GeminiContentPart[];
}

interface GeminiRequestBody {
  readonly contents?: string | readonly GeminiContent[];
  readonly generationConfig?: {
    readonly responseSchema?: {
      readonly properties?: Readonly<Record<string, unknown>>;
    };
  };
}

export async function mockAi(
  page: Page,
  responses: Partial<Record<AiOperation, unknown>>,
): Promise<AiMock> {
  const calls: AiCall[] = [];

  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [GEMINI_KEY_STORAGE, TEST_GEMINI_KEY] as const,
  );

  await page.route(GEMINI_ENDPOINT, async (route) => {
    const body = route.request().postDataJSON() as GeminiRequestBody;
    const operation = operationFor(body);
    calls.push({ operation, prompt: promptFor(body.contents) });

    const response = responses[operation];
    if (response === undefined) {
      throw new Error(`No mock AI response configured for ${operation}`);
    }

    await route.fulfill({ json: completionFor(response) });
  });

  return {
    calls,
    callsFor: (operation) =>
      calls.filter((call) => call.operation === operation),
  };
}

function operationFor(body: GeminiRequestBody): AiOperation {
  const properties = body.generationConfig?.responseSchema?.properties ?? {};

  if ('items' in properties) return 'parseMeals';
  if ('suggestions' in properties) return 'suggestMeals';
  if ('rationale' in properties) {
    return 'targetCalories' in properties
      ? 'recommendTargets'
      : 'recalculateNutrients';
  }

  throw new Error('Unrecognized AI response schema');
}

function promptFor(contents: GeminiRequestBody['contents']): string {
  if (!contents) return '';
  if (typeof contents === 'string') return contents;

  return contents
    .flatMap((content) => content.parts ?? [])
    .flatMap((part) => (part.text === undefined ? [] : [part.text]))
    .join('\n');
}

function completionFor(payload: unknown) {
  return {
    candidates: [
      {
        content: { parts: [{ text: JSON.stringify(payload) }] },
      },
    ],
  };
}

import type { Page } from '@playwright/test';

export const TEST_GEMINI_KEY = 'test-gemini-key';

const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/**';
const GEMINI_KEY_STORAGE = 'branz_gemini_api_key';

export type AiOperation = 'parseMeals' | 'recalculateNutrients';

export interface AiCall {
  readonly operation: AiOperation;
  readonly prompt: string;
}

export interface AiMock {
  readonly calls: readonly AiCall[];
  callsFor(operation: AiOperation): readonly AiCall[];
}

interface GeminiInteractionContent {
  readonly text?: string;
}

interface GeminiInteractionRequestBody {
  readonly input?: string | readonly GeminiInteractionContent[];
  readonly response_format?: {
    readonly schema?: {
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
    const body = route.request().postDataJSON() as GeminiInteractionRequestBody;
    const operation = operationFor(body);
    calls.push({ operation, prompt: promptFor(body.input) });

    const response = responses[operation];
    if (response === undefined) {
      throw new Error(`No mock AI response configured for ${operation}`);
    }

    await route.fulfill({ json: interactionFor(response) });
  });

  return {
    calls,
    callsFor: (operation) =>
      calls.filter((call) => call.operation === operation),
  };
}

function operationFor(body: GeminiInteractionRequestBody): AiOperation {
  const properties = body.response_format?.schema?.properties ?? {};

  if ('items' in properties) return 'parseMeals';
  if ('rationale' in properties) {
    return 'recalculateNutrients';
  }

  throw new Error('Unrecognized AI response schema');
}

function promptFor(input: GeminiInteractionRequestBody['input']): string {
  if (!input) return '';
  if (typeof input === 'string') return input;

  return input
    .flatMap((content) => (content.text === undefined ? [] : [content.text]))
    .join('\n');
}

function interactionFor(payload: unknown) {
  return {
    id: 'interaction-test',
    status: 'completed',
    steps: [
      {
        type: 'model_output',
        content: [{ type: 'text', text: JSON.stringify(payload) }],
      },
    ],
  };
}

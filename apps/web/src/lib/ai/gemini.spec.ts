import { emptyNutrientValues } from '@branz/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { createInteractionMock, awaitGeminiApiKeyMock } = vi.hoisted(() => ({
  createInteractionMock: vi.fn(),
  awaitGeminiApiKeyMock: vi.fn(async () => 'test-key'),
}));

vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    interactions = { create: createInteractionMock };
  },
}));

vi.mock('./api-key', () => ({
  awaitGeminiApiKey: awaitGeminiApiKeyMock,
}));

function interaction(payload: unknown) {
  return {
    id: 'interaction-1',
    status: 'completed',
    output_text: JSON.stringify(payload),
  };
}

function interactionFromSteps(payload: unknown) {
  return {
    id: 'interaction-1',
    status: 'completed',
    steps: [
      {
        type: 'model_output',
        content: [{ type: 'text', text: JSON.stringify(payload) }],
      },
    ],
  };
}

describe('gemini', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_GEMINI_MODELS', 'primary-model,backup-model');
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('falls back to the next model when the first fails', async () => {
    createInteractionMock
      .mockRejectedValueOnce(new Error('primary down'))
      .mockResolvedValueOnce(
        interaction({
          items: [
            {
              name: 'Oats',
              calories: 300.4,
              protein: 10,
              carbs: 54,
              confidence: 8,
              thoughts: 'Based on known nutritional values of oats.',
            },
          ],
        }),
      );

    const { gemini } = await import('./gemini');
    const items = await gemini.parseMeals({
      rawText: 'oats',
      images: [],
      attachedFoods: [],
    });

    expect(items).toEqual([
      {
        name: 'Oats',
        ...emptyNutrientValues(),
        calories: 300,
        protein: 10,
        carbs: 54,
        confidence: 8,
        thoughts: 'Based on known nutritional values of oats.',
      },
    ]);
    expect(createInteractionMock).toHaveBeenCalledTimes(2);
    expect(createInteractionMock.mock.calls[0][0]).toMatchObject({
      model: 'primary-model',
      input: 'oats',
      store: false,
      automatic_continuation: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  calories: { type: 'integer' },
                },
              },
            },
          },
        },
      },
    });
    expect(createInteractionMock.mock.calls[0][1]).toMatchObject({
      timeout_ms: 2000,
      maxRetries: 0,
    });
    expect(createInteractionMock.mock.calls[1][0]).toMatchObject({
      model: 'backup-model',
    });
  });

  it('throws interaction status details when a model returns a failed interaction', async () => {
    createInteractionMock
      .mockResolvedValueOnce({
        id: 'interaction-failed',
        status: 'failed',
        errors: [{ message: 'blocked' }],
      })
      .mockResolvedValueOnce(
        interaction({
          items: [
            {
              name: 'Oats',
              calories: 300,
              confidence: 8,
              thoughts: 'Estimated one bowl.',
            },
          ],
        }),
      );

    const { gemini } = await import('./gemini');
    await gemini.parseMeals({
      rawText: 'oats',
      images: [],
      attachedFoods: [],
    });

    expect(console.warn).toHaveBeenCalledWith(
      'Gemini request failed on primary-model',
      new Error('Gemini interaction interaction-failed failed: blocked'),
    );
  });

  it('reads output text from interaction steps when output_text is absent', async () => {
    createInteractionMock.mockResolvedValueOnce(
      interactionFromSteps({
        items: [
          {
            name: 'Egg rice bowl',
            qualifier: '1 Bowl',
            calories: 520,
            confidence: 7,
            thoughts: 'Estimated a standard bowl with egg and rice.',
          },
          {
            name: 'Apple (2)',
            calories: 190,
            confidence: 9,
            thoughts: 'Based on known nutritional values of two apples.',
          },
        ],
      }),
    );

    const { gemini } = await import('./gemini');
    const items = await gemini.parseMeals({
      rawText: 'egg, rice, avocado and 2 apples',
      images: [],
      attachedFoods: [],
    });

    expect(items.map((item) => item.name)).toEqual([
      'Egg rice bowl (1 bowl)',
      'Apple (2)',
    ]);
  });

  it('tries each model once when every model fails', async () => {
    createInteractionMock.mockRejectedValue(new Error('down'));

    const { gemini } = await import('./gemini');

    await expect(
      gemini.parseMeals({ rawText: 'oats', images: [], attachedFoods: [] }),
    ).rejects.toThrow(/All Gemini models failed/);
    expect(createInteractionMock).toHaveBeenCalledTimes(2);
  });

  it('times out each model after two seconds and never tries a model more than once', async () => {
    vi.useFakeTimers();
    createInteractionMock.mockImplementation(
      () => new Promise(() => undefined),
    );

    const { gemini } = await import('./gemini');
    const result = gemini.parseMeals({
      rawText: 'oats',
      images: [],
      attachedFoods: [],
    });
    const expectation = expect(result).rejects.toThrow(
      /All Gemini models failed: primary-model → Timed out after 2000 ms \| backup-model → Timed out after 2000 ms/,
    );

    await vi.advanceTimersByTimeAsync(4000);
    await expectation;

    expect(createInteractionMock).toHaveBeenCalledTimes(2);
  });

  it('adds one second per attached image to the timeout', async () => {
    createInteractionMock.mockResolvedValueOnce(
      interaction({
        items: [
          {
            name: 'Oats',
            calories: 300,
            confidence: 8,
            thoughts: 'Based on known nutritional values of oats.',
          },
        ],
      }),
    );

    const { gemini } = await import('./gemini');
    const image = { data: 'aW1hZ2U=', mimeType: 'image/jpeg' };
    await gemini.parseMeals({
      rawText: 'oats',
      images: [image, image, image],
      attachedFoods: [],
    });

    expect(createInteractionMock.mock.calls[0][1]).toMatchObject({
      timeout_ms: 5000,
    });
  });

  it('rounds and clamps parsed meals', async () => {
    createInteractionMock.mockResolvedValueOnce(
      interaction({
        items: [
          {
            name: 'Oats',
            calories: 300.6,
            protein: -2,
            carbs: 54.2,
            confidence: 12.4,
            thoughts: '  Based on known nutritional values of oats.  ',
          },
        ],
      }),
    );

    const { gemini } = await import('./gemini');
    const items = await gemini.parseMeals({
      rawText: 'oats',
      images: [],
      attachedFoods: [],
    });

    expect(items).toEqual([
      {
        name: 'Oats',
        ...emptyNutrientValues(),
        calories: 301,
        protein: 0,
        carbs: 54,
        confidence: 10,
        thoughts: 'Based on known nutritional values of oats.',
      },
    ]);
  });

  it('clamps recalculated nutrients', async () => {
    createInteractionMock.mockResolvedValueOnce(
      interaction({
        calories: 9000,
        protein: -5,
        carbs: 900,
        rationale: ' more ',
      }),
    );

    const { gemini } = await import('./gemini');
    const result = await gemini.recalculateNutrients({
      item: {
        name: 'Oats',
        ...emptyNutrientValues(),
        calories: 300,
        protein: 10,
        carbs: 54,
      },
      description: 'more',
    });

    expect(result).toEqual({
      nutrients: {
        ...emptyNutrientValues(),
        calories: 6000,
        protein: 0,
        carbs: 800,
      },
      rationale: 'more',
    });
  });
});

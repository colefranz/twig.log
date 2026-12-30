import { emptyNutrientValues } from '@branz/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { generateContentMock, awaitGeminiApiKeyMock } = vi.hoisted(() => ({
  generateContentMock: vi.fn(),
  awaitGeminiApiKeyMock: vi.fn(async () => 'test-key'),
}));

vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = { generateContent: generateContentMock };
  },
  Type: {
    OBJECT: 'OBJECT',
    ARRAY: 'ARRAY',
    STRING: 'STRING',
    INTEGER: 'INTEGER',
  },
}));

vi.mock('./api-key', () => ({
  awaitGeminiApiKey: awaitGeminiApiKeyMock,
}));

function reply(payload: unknown) {
  return { text: JSON.stringify(payload) };
}

describe('gemini', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_GEMINI_MODELS', 'primary-model,backup-model');
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('retries with the next model when the first fails', async () => {
    generateContentMock
      .mockRejectedValueOnce(new Error('primary down'))
      .mockResolvedValueOnce(
        reply({
          items: [
            {
              name: 'Oats',
              calories: 300.4,
              protein: 10,
              carbs: 54,
              rationale: ' Estimated one standard bowl of oats. ',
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
        rationale: 'Estimated one standard bowl of oats.',
      },
    ]);
    expect(generateContentMock).toHaveBeenCalledTimes(2);
    expect(generateContentMock.mock.calls[0][0]).toMatchObject({
      model: 'primary-model',
    });
    expect(generateContentMock.mock.calls[1][0]).toMatchObject({
      model: 'backup-model',
    });
  });

  it('stitches the estimated qualifier onto the item name', async () => {
    generateContentMock.mockResolvedValueOnce(
      reply({
        items: [
          {
            name: 'Egg rice bowl',
            qualifier: '1 Bowl',
            calories: 520,
            rationale: 'Combined egg and rice into one bowl.',
          },
          {
            name: 'Apple (2)',
            calories: 190,
            rationale: 'Counted two apples.',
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
    expect(items.map((item) => item.rationale)).toEqual([
      'Combined egg and rice into one bowl.',
      'Counted two apples.',
    ]);
  });

  it('retries the full model list once when every model fails', async () => {
    generateContentMock.mockRejectedValue(new Error('down'));

    const { gemini } = await import('./gemini');

    await expect(
      gemini.parseMeals({ rawText: 'oats', images: [], attachedFoods: [] }),
    ).rejects.toThrow(/All Gemini models failed/);
    expect(generateContentMock).toHaveBeenCalledTimes(4);
  });

  it('rounds and clamps parsed meals', async () => {
    generateContentMock.mockResolvedValueOnce(
      reply({
        items: [
          {
            name: 'Oats',
            calories: 300.6,
            protein: -2,
            carbs: 54.2,
            rationale: 'Estimated one bowl.',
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
        rationale: 'Estimated one bowl.',
      },
    ]);
  });

  it('clamps recalculated nutrients', async () => {
    generateContentMock.mockResolvedValueOnce(
      reply({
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

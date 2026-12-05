import { emptyNutrientValues } from '@branz/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { generateContentMock, getGeminiApiKeyMock } = vi.hoisted(() => ({
  generateContentMock: vi.fn(),
  getGeminiApiKeyMock: vi.fn(() => 'test-key'),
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
  getGeminiApiKey: getGeminiApiKeyMock,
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
        items: [{ name: 'Oats', calories: 300.6, protein: -2, carbs: 54.2 }],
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
      },
    ]);
  });

  it('shapes meal suggestions', async () => {
    generateContentMock.mockResolvedValueOnce(
      reply({
        suggestions: [
          {
            name: 'Toast',
            description: 'Quick',
            calories: 200.4,
            protein: -1,
            carbs: 30.6,
          },
        ],
      }),
    );

    const { gemini } = await import('./gemini');
    const result = await gemini.suggestMeals({
      entries: [],
      remaining: { calories: 1000, protein: 100, carbs: 100 },
    });

    expect(result.suggestions).toEqual([
      {
        name: 'Toast',
        description: 'Quick',
        ...emptyNutrientValues(),
        calories: 200,
        protein: 0,
        carbs: 31,
      },
    ]);
  });

  it('clamps recommended targets', async () => {
    generateContentMock.mockResolvedValueOnce(
      reply({
        targetCalories: 100,
        targetProtein: 900,
        targetCarbs: -10,
        rationale: ' because ',
      }),
    );

    const { gemini } = await import('./gemini');
    const result = await gemini.recommendTargets({
      profileText: 'cut',
      nutrients: ['calories', 'protein', 'carbs'],
    });

    expect(result).toEqual({
      targets: {
        calories: 800,
        protein: 500,
        carbs: 0,
      },
      rationale: 'because',
    });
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

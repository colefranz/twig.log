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

describe('gemini', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_GEMINI_MODEL', 'primary-model');
    vi.stubEnv('NEXT_PUBLIC_GEMINI_BACKUP_MODEL', 'backup-model');
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('retries with the backup model when the primary fails', async () => {
    generateContentMock
      .mockRejectedValueOnce(new Error('primary down'))
      .mockResolvedValueOnce({
        text: JSON.stringify({
          items: [
            {
              name: 'Oats',
              calories: 300.4,
              protein: 10,
              carbs: 54,
            },
          ],
        }),
      });

    const { gemini } = await import('./gemini');
    const items = await gemini.parseMeals({
      rawText: 'oats',
      images: [],
      attachedFoods: [],
    });

    expect(items).toEqual([
      { name: 'Oats', calories: 300, protein: 10, carbs: 54 },
    ]);
    expect(generateContentMock).toHaveBeenCalledTimes(2);
    expect(generateContentMock.mock.calls[0][0]).toMatchObject({
      model: 'primary-model',
    });
    expect(generateContentMock.mock.calls[1][0]).toMatchObject({
      model: 'backup-model',
    });
  });
});

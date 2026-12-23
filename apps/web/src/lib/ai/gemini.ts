import { createGemini, createGoogleGenAiClient } from '../../core/ai';
import { awaitGeminiApiKey } from './api-key';

export type { Gemini } from '../../core/ai';

export const gemini = createGemini({
  getApiKey: awaitGeminiApiKey,
  createClient: createGoogleGenAiClient,
  configuredModels: process.env.NEXT_PUBLIC_GEMINI_MODELS,
  onModelFailure: (model, error) => {
    console.warn(`Gemini request failed on ${model}`, error);
  },
});

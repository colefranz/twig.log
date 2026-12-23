import { GoogleGenAI } from '@google/genai';
import type { AiModelClient } from './gemini';

export function createGoogleGenAiClient(apiKey: string): AiModelClient {
  const client = new GoogleGenAI({ apiKey });

  return {
    async generateContent({ model, contents, systemInstruction, config }) {
      const response = await client.models.generateContent({
        model,
        contents,
        config: {
          ...config,
          systemInstruction,
          responseMimeType: 'application/json',
        },
      });
      return response.text;
    },
  };
}

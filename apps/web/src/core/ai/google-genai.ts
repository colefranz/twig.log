import { GoogleGenAI, type GoogleGenAIInteraction } from '@google/genai';
import type { AiInteractionInput, AiModelClient } from './gemini';

export function createGoogleGenAiClient(apiKey: string): AiModelClient {
  const client = new GoogleGenAI({ apiKey, apiVersion: 'v1' });

  return {
    async createInteraction(request) {
      const interaction = await client.interactions.create(
        {
          model: request.model,
          input: toInteractionInput(request.input),
          system_instruction: request.systemInstruction,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: request.responseSchema,
          },
          store: false,
          automatic_continuation: false,
        },
        {
          timeout_ms: request.timeoutMs,
          maxRetries: 0,
          signal: request.signal,
        },
      );
      return interactionText(interaction);
    },
  };
}

function toInteractionInput(input: AiInteractionInput) {
  if (typeof input === 'string') {
    return input;
  }

  return input.map((content) =>
    content.type === 'text'
      ? { type: 'text' as const, text: content.text }
      : {
          type: 'image' as const,
          data: content.data,
          mime_type: content.mimeType,
        },
  );
}

function interactionText(interaction: GoogleGenAIInteraction): string {
  if (interaction.status !== 'completed') {
    const detail = interaction.errors
      ?.map((error) => error.message ?? error.code)
      .filter((message): message is string => Boolean(message))
      .join('; ');
    throw new Error(
      `Gemini interaction ${interaction.id} ${interaction.status}${detail ? `: ${detail}` : ''}`,
    );
  }

  const text = interaction.output_text ?? modelOutputText(interaction);
  if (!text) {
    throw new Error(`Gemini interaction ${interaction.id} returned no output`);
  }
  return text;
}

function modelOutputText(
  interaction: GoogleGenAIInteraction,
): string | undefined {
  const parts: string[] = [];
  for (const step of interaction.steps) {
    if (step.type !== 'model_output') continue;
    for (const content of step.content ?? []) {
      if (content.type === 'text') {
        parts.push(content.text);
      }
    }
  }
  return parts.length > 0 ? parts.join('') : undefined;
}

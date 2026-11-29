import { ApiError } from '@google/genai';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { describeGeminiError, formatGeminiFailure } from './gemini-error.js';

describe('describeGeminiError', () => {
  it('unpacks the provider error body and status code', () => {
    const error = new ApiError({
      status: 429,
      message: JSON.stringify({
        error: {
          code: 429,
          status: 'RESOURCE_EXHAUSTED',
          message: 'Quota exceeded for quota metric.',
        },
      }),
    });

    expect(describeGeminiError(error)).toEqual({
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message: 'Quota exceeded for quota metric.',
    });
  });

  it('keeps plain errors verbatim', () => {
    const failure = describeGeminiError(
      new Error('Empty response from Gemini'),
    );

    expect(failure.message).toBe('Empty response from Gemini');
    expect(formatGeminiFailure(failure)).toBe('Empty response from Gemini');
  });

  it('summarizes schema validation issues', () => {
    const result = z.object({ items: z.array(z.string()) }).safeParse({});

    expect(describeGeminiError(result.error)).toEqual({
      message:
        'Response failed validation: items: Invalid input: expected array, received undefined',
    });
  });
});

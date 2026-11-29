import { ApiError } from '@google/genai';
import { z } from 'zod';

export interface GeminiFailure {
  status?: number;
  code?: string;
  message: string;
}

const providerErrorSchema = z.object({
  error: z.object({
    code: z.number().optional(),
    status: z.string().optional(),
    message: z.string().optional(),
  }),
});

const MAX_MESSAGE_LENGTH = 500;

function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

type ProviderError = z.infer<typeof providerErrorSchema>['error'];

function readProviderError(raw: string): ProviderError | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const result = providerErrorSchema.safeParse(parsed);
  return result.success ? result.data.error : null;
}

function formatValidationError(error: z.ZodError): string {
  const issues = error.issues
    .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
    .join('; ');
  return `Response failed validation: ${issues}`;
}

export function describeGeminiError(error: unknown): GeminiFailure {
  if (error instanceof z.ZodError) {
    return { message: formatValidationError(error) };
  }

  const raw = error instanceof Error ? error.message : String(error);
  const apiStatus = error instanceof ApiError ? error.status : undefined;
  const providerError = readProviderError(raw);

  if (!providerError) {
    return { status: apiStatus, message: truncate(raw, MAX_MESSAGE_LENGTH) };
  }

  return {
    status: apiStatus ?? providerError.code,
    code: providerError.status,
    message: truncate(providerError.message ?? raw, MAX_MESSAGE_LENGTH),
  };
}

export function formatGeminiFailure(failure: GeminiFailure): string {
  const prefix = [failure.status, failure.code].filter(Boolean).join(' ');
  return prefix ? `${prefix}: ${failure.message}` : failure.message;
}

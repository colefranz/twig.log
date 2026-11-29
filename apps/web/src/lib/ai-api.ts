import type {
  MacroEntryInput,
  MealParseRequest,
  MealSuggestionRequest,
  RecalculatedMacrosResponse,
  RecalculateMacrosInput,
  RecommendedTargetsResponse,
  RecommendTargetsInput,
  SuggestionsResponse,
} from '@branz/contracts';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(await readErrorMessage(response));
  }

  return response.json() as Promise<T>;
}

async function readErrorMessage(response: Response): Promise<string> {
  const body = await response.text();
  try {
    const message = (JSON.parse(body) as { message?: unknown }).message;
    if (typeof message === 'string') {
      return message;
    }
    if (
      Array.isArray(message) &&
      message.every((item) => typeof item === 'string')
    ) {
      return message.join(', ');
    }
  } catch {
    return body || `Request failed (${response.status})`;
  }
  return body || `Request failed (${response.status})`;
}

export const aiApi = {
  parseMeals(input: MealParseRequest): Promise<MacroEntryInput[]> {
    return postJson<MacroEntryInput[]>('/api/ai/parse', input);
  },

  suggestMeals(input: MealSuggestionRequest): Promise<SuggestionsResponse> {
    return postJson<SuggestionsResponse>('/api/ai/suggest', input);
  },

  recommendTargets(
    input: RecommendTargetsInput,
  ): Promise<RecommendedTargetsResponse> {
    return postJson<RecommendedTargetsResponse>('/api/ai/targets', input);
  },

  recalculateMacros(
    input: RecalculateMacrosInput,
  ): Promise<RecalculatedMacrosResponse> {
    return postJson<RecalculatedMacrosResponse>('/api/ai/recalculate', input);
  },
};

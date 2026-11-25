import type {
  DailyMealsResponse,
  MealEntry,
  ParseMealsInput,
  SuggestionsResponse,
} from '@acme/contracts';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });
  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed (${response.status})`);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

export const mealsApi = {
  getMeals(date: string): Promise<DailyMealsResponse> {
    return requestJson<DailyMealsResponse>(
      `/api/meals?date=${encodeURIComponent(date)}`,
    );
  },

  parseMeals(input: ParseMealsInput): Promise<MealEntry[]> {
    return requestJson<MealEntry[]>('/api/meals/parse', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  deleteMeal(id: string): Promise<void> {
    return requestJson<void>(`/api/meals/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  suggestMeals(date: string): Promise<SuggestionsResponse> {
    return requestJson<SuggestionsResponse>('/api/meals/suggest', {
      method: 'POST',
      body: JSON.stringify({ date }),
    });
  },
};

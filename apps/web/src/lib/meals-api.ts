import type {
  CreatePersonInput,
  DailyMealsResponse,
  MealEntry,
  ParseMealsInput,
  PersonSummary,
  RecommendedTargetsResponse,
  RecommendTargetsInput,
  SuggestionsResponse,
  UpdateTargetsInput,
} from '@acme/contracts';
import { clearStoredUser, getStoredUser } from './auth';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const user = getStoredUser();
  const headers = new Headers(init?.headers);
  headers.set('Content-Type', 'application/json');
  if (user) {
    headers.set('x-user-name', user);
  }

  const response = await fetch(url, {
    ...init,
    headers,
  });
  if (response.status === 401 && user) {
    clearStoredUser();
  }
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
  getUsers(): Promise<PersonSummary[]> {
    return requestJson<PersonSummary[]>('/api/users');
  },

  getCurrentUser(): Promise<PersonSummary> {
    return requestJson<PersonSummary>('/api/users/me');
  },

  createUser(input: CreatePersonInput): Promise<PersonSummary> {
    return requestJson<PersonSummary>('/api/users', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updateTargets(input: UpdateTargetsInput): Promise<PersonSummary> {
    return requestJson<PersonSummary>('/api/users/me/targets', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  recommendTargets(
    input: RecommendTargetsInput,
  ): Promise<RecommendedTargetsResponse> {
    return requestJson<RecommendedTargetsResponse>(
      '/api/users/me/targets/recommend',
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  },

  deleteCurrentUser(): Promise<void> {
    return requestJson<void>('/api/users/me', {
      method: 'DELETE',
    });
  },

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

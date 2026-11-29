import type {
  CatalogItem,
  CreateCatalogItemInput,
  CreateLogEntryInput,
  CreatePersonInput,
  DailyMealsResponse,
  ImageAttachment,
  LogEntry,
  PersonSummary,
  QuickLogCatalogItemsInput,
  RecalculatedMacrosResponse,
  RecalculateMacrosInput,
  RecommendedTargetsResponse,
  RecommendTargetsInput,
  SuggestionsResponse,
  UpdateCatalogItemInput,
  UpdateLogEntryInput,
  UpdateTargetsInput,
} from '@branz/contracts';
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
    throw new Error(await readErrorMessage(response));
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

async function readErrorMessage(response: Response): Promise<string> {
  const body = await response.text();
  const message = parseMessage(body);
  if (typeof message === 'string') {
    return message;
  }
  if (
    Array.isArray(message) &&
    message.every((item) => typeof item === 'string')
  ) {
    return message.join(', ');
  }
  return body || `Request failed (${response.status})`;
}

function parseMessage(body: string): unknown {
  try {
    return (JSON.parse(body) as { message?: unknown }).message;
  } catch {
    return undefined;
  }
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

  recalculateMacros(
    input: RecalculateMacrosInput,
  ): Promise<RecalculatedMacrosResponse> {
    return requestJson<RecalculatedMacrosResponse>('/api/macros/recalculate', {
      method: 'POST',
      body: JSON.stringify(input),
    });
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

  parseMeals(
    date: string,
    rawText: string,
    images: ImageAttachment[] = [],
    catalogItemIds: string[] = [],
  ): Promise<LogEntry[]> {
    return requestJson<LogEntry[]>('/api/meals/parse', {
      method: 'POST',
      body: JSON.stringify({ date, rawText, images, catalogItemIds }),
    });
  },

  deleteLogEntry(id: string): Promise<void> {
    return requestJson<void>(`/api/meals/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  createLogEntry(input: CreateLogEntryInput): Promise<LogEntry> {
    return requestJson<LogEntry>('/api/meals', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updateLogEntry(id: string, input: UpdateLogEntryInput): Promise<LogEntry> {
    return requestJson<LogEntry>(`/api/meals/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  suggestMeals(date: string): Promise<SuggestionsResponse> {
    return requestJson<SuggestionsResponse>('/api/meals/suggest', {
      method: 'POST',
      body: JSON.stringify({ date }),
    });
  },

  quickLogCatalogItems(input: QuickLogCatalogItemsInput): Promise<LogEntry[]> {
    return requestJson<LogEntry[]>('/api/meals/quick-log', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  getQuickAddChips(): Promise<CatalogItem[]> {
    return requestJson<CatalogItem[]>('/api/catalog-items/chips');
  },

  getCatalog(): Promise<CatalogItem[]> {
    return requestJson<CatalogItem[]>('/api/catalog-items');
  },

  setCatalogFavorite(id: string, isFavorite: boolean): Promise<CatalogItem> {
    return requestJson<CatalogItem>(
      `/api/catalog-items/${encodeURIComponent(id)}/favorite`,
      {
        method: 'PATCH',
        body: JSON.stringify({ isFavorite }),
      },
    );
  },

  createCatalogItem(input: CreateCatalogItemInput): Promise<CatalogItem> {
    return requestJson<CatalogItem>('/api/catalog-items', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updateCatalogItem(
    id: string,
    input: UpdateCatalogItemInput,
  ): Promise<CatalogItem> {
    return requestJson<CatalogItem>(
      `/api/catalog-items/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    );
  },

  deleteCatalogItem(id: string): Promise<void> {
    return requestJson<void>(`/api/catalog-items/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};

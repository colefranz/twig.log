import { emptyNutrientValues, type CatalogItem } from '@branz/contracts';
import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import {
  removeCatalogItem,
  replaceCatalogItem,
  updateCatalogCache,
} from './catalog-cache';
import { storageKeys } from './storage/query-keys';

function catalogItem(
  name: string,
  overrides: Partial<CatalogItem> = {},
): CatalogItem {
  return {
    id: crypto.randomUUID(),
    personId: crypto.randomUUID(),
    name,
    ...emptyNutrientValues(),
    isFavorite: false,
    logCount: 0,
    lastLoggedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('catalogCache', () => {
  it('updates the matching catalog item and keeps order', () => {
    const first = catalogItem('Banana');
    const second = catalogItem('Apple');
    const updated = { ...first, name: 'Plantain' };

    expect(replaceCatalogItem([first, second], updated)).toEqual([
      updated,
      second,
    ]);
  });

  it('removes a catalog item by id', () => {
    const first = catalogItem('Banana');
    const second = catalogItem('Apple');

    expect(removeCatalogItem([first, second], first.id)).toEqual([second]);
  });

  it('updates a seeded catalog cache and ignores a missing cache', () => {
    const queryClient = new QueryClient();
    const personId = crypto.randomUUID();
    const first = catalogItem('Banana', { personId });
    const second = catalogItem('Apple', { personId });
    const updated = { ...first, logCount: 3 };

    queryClient.setQueryData(storageKeys.catalog(personId), [first, second]);
    updateCatalogCache(queryClient, personId, (items) =>
      replaceCatalogItem(items, updated),
    );
    expect(queryClient.getQueryData(storageKeys.catalog(personId))).toEqual([
      updated,
      second,
    ]);

    updateCatalogCache(queryClient, personId, (items) =>
      removeCatalogItem(items, first.id),
    );
    expect(queryClient.getQueryData(storageKeys.catalog(personId))).toEqual([
      second,
    ]);

    const missingPersonId = crypto.randomUUID();
    updateCatalogCache(queryClient, missingPersonId, (items) =>
      replaceCatalogItem(items, updated),
    );
    expect(
      queryClient.getQueryData(storageKeys.catalog(missingPersonId)),
    ).toBeUndefined();
  });
});

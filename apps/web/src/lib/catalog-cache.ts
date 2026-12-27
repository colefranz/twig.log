import type { CatalogItem } from '@branz/contracts';
import type { QueryClient } from '@tanstack/react-query';
import { storageKeys } from './storage/query-keys';

export function replaceCatalogItem(
  items: CatalogItem[],
  updated: CatalogItem,
): CatalogItem[] {
  return items.map((item) => (item.id === updated.id ? updated : item));
}

export function removeCatalogItem(
  items: CatalogItem[],
  id: string,
): CatalogItem[] {
  return items.filter((item) => item.id !== id);
}

export function updateCatalogCache(
  queryClient: QueryClient,
  personId: string | null | undefined,
  update: (items: CatalogItem[]) => CatalogItem[],
): void {
  queryClient.setQueryData<CatalogItem[]>(
    storageKeys.catalog(personId),
    (prev) => prev && update(prev),
  );
}

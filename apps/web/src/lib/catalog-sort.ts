import type { CatalogItem } from '@branz/contracts';

export const CATALOG_SORTS = ['mostLogged', 'name', 'recent'] as const;

export type CatalogSort = (typeof CATALOG_SORTS)[number];

export const CATALOG_SORT_LABELS: Record<CatalogSort, string> = {
  mostLogged: 'Most logged',
  name: 'Name A–Z',
  recent: 'Recently logged',
};

export const DEFAULT_CATALOG_SORT: CatalogSort = 'mostLogged';

const byFavorite = (left: CatalogItem, right: CatalogItem) =>
  Number(right.isFavorite) - Number(left.isFavorite);

const byName = (left: CatalogItem, right: CatalogItem) =>
  left.name.localeCompare(right.name);

const comparator: Record<
  CatalogSort,
  (left: CatalogItem, right: CatalogItem) => number
> = {
  mostLogged: (left, right) =>
    byFavorite(left, right) ||
    right.logCount - left.logCount ||
    byName(left, right),
  name: (left, right) => byName(left, right),
  recent: (left, right) =>
    right.lastLoggedAt.localeCompare(left.lastLoggedAt) || byName(left, right),
};

export function sortCatalogItems(
  items: CatalogItem[],
  sort: CatalogSort,
): CatalogItem[] {
  return [...items].sort(comparator[sort]);
}

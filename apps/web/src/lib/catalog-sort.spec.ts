import { emptyNutrientValues, type CatalogItem } from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import { sortCatalogItems, type CatalogSort } from './catalog-sort';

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

const items = [
  catalogItem('Banana', {
    logCount: 2,
    lastLoggedAt: '2026-03-01T00:00:00.000Z',
  }),
  catalogItem('Apple', {
    logCount: 5,
    lastLoggedAt: '2026-02-01T00:00:00.000Z',
  }),
  catalogItem('Cherry', {
    isFavorite: true,
    logCount: 1,
    lastLoggedAt: '2026-01-15T00:00:00.000Z',
  }),
  catalogItem('Date', {
    isFavorite: true,
    logCount: 3,
    lastLoggedAt: '2026-04-01T00:00:00.000Z',
  }),
];

function namesFor(sort: CatalogSort): string[] {
  return sortCatalogItems(items, sort).map((item) => item.name);
}

describe('sortCatalogItems', () => {
  it('pins favorites and orders by log count', () => {
    expect(namesFor('mostLogged')).toEqual([
      'Date',
      'Cherry',
      'Apple',
      'Banana',
    ]);
  });

  it('orders by name regardless of favorites', () => {
    expect(namesFor('name')).toEqual(['Apple', 'Banana', 'Cherry', 'Date']);
  });

  it('orders by most recent log regardless of favorites', () => {
    expect(namesFor('recent')).toEqual(['Date', 'Banana', 'Apple', 'Cherry']);
  });

  it('leaves the source list untouched', () => {
    const source = [...items];
    sortCatalogItems(items, 'name');
    expect(items).toEqual(source);
  });
});

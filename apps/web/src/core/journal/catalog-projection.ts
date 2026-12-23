import {
  pickNutrients,
  type NutrientEntryInput,
  type StoredCatalogItem,
} from '@branz/contracts';
import { normalizeName } from '../shared/normalize-name';

export interface CreateCatalogRecordInput {
  readonly id: string;
  readonly personId: string;
  readonly item: NutrientEntryInput;
  readonly timestamp: string;
}

export function createCatalogRecord({
  id,
  personId,
  item,
  timestamp,
}: CreateCatalogRecordInput): StoredCatalogItem {
  return {
    id,
    personId,
    name: item.name.trim(),
    normalizedName: normalizeName(item.name),
    ...pickNutrients(item),
    isFavorite: false,
    logCount: 0,
    lastLoggedAt: timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
  };
}

export function reviveCatalogRecord(
  existing: StoredCatalogItem,
  item: NutrientEntryInput,
  timestamp: string,
): StoredCatalogItem {
  return {
    ...existing,
    name: item.name.trim(),
    normalizedName: normalizeName(item.name),
    ...pickNutrients(item),
    isFavorite: false,
    logCount: 0,
    lastLoggedAt: timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
  };
}

export function bumpCatalogRecord(
  existing: StoredCatalogItem,
  item: NutrientEntryInput,
  timestamp: string,
): StoredCatalogItem {
  return {
    ...existing,
    ...pickNutrients(item),
    logCount: existing.logCount + 1,
    lastLoggedAt: timestamp,
    updatedAt: timestamp,
  };
}

export function projectCatalogRecord(
  existing: StoredCatalogItem,
  item: NutrientEntryInput,
  timestamp: string,
): StoredCatalogItem {
  const active =
    existing.deletedAt === null
      ? existing
      : reviveCatalogRecord(existing, item, timestamp);

  return bumpCatalogRecord(active, item, timestamp);
}

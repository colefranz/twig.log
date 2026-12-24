import {
  defaultNutrientOrder,
  defaultNutrientStates,
  toTargetFields,
  type StoredCatalogItem,
  type StoredLogEntry,
  type StoredPerson,
} from '@branz/contracts';
import type { SnapshotContents } from '../ports';

export const V2_SCHEMA_FIXTURE = {
  databaseName: 'branz-calories',
  version: 2,
  stores: [
    {
      name: 'catalogItems',
      keyPath: 'id',
      indexes: [
        { name: 'by_person', keyPath: 'personId', unique: false },
        {
          name: 'by_person_name',
          keyPath: ['personId', 'normalizedName'],
          unique: true,
        },
      ],
    },
    {
      name: 'logEntries',
      keyPath: 'id',
      indexes: [
        { name: 'by_person', keyPath: 'personId', unique: false },
        {
          name: 'by_person_date',
          keyPath: ['personId', 'loggedDate'],
          unique: false,
        },
      ],
    },
    {
      name: 'people',
      keyPath: 'id',
      indexes: [{ name: 'by_name_key', keyPath: 'nameKey', unique: true }],
    },
    { name: 'settings', keyPath: 'key', indexes: [] },
  ],
} as const;

const PERSON_ID = '11111111-1111-4111-8111-111111111111';
const LOG_ENTRY_ID = '22222222-2222-4222-8222-222222222222';
const CATALOG_ITEM_ID = '33333333-3333-4333-8333-333333333333';
const DELETED_LOG_ENTRY_ID = '44444444-4444-4444-8444-444444444444';

const TIMESTAMP = '2026-11-29T08:00:00.000Z';

const person: StoredPerson = {
  id: PERSON_ID,
  name: 'Cole',
  nameKey: 'cole',
  ...toTargetFields({
    calories: 2200,
    protein: 160,
    carbs: 220,
    fat: 70,
    fibre: 30,
    salt: 0,
    sugar: 0,
  }),
  nutrientStates: defaultNutrientStates(),
  nutrientOrder: defaultNutrientOrder(),
  tdeeProfile: null,
  targetMeta: { source: 'manual', planAppliedAt: null, calorieDelta: 0 },
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
  deletedAt: null,
};

const logEntry: StoredLogEntry = {
  id: LOG_ENTRY_ID,
  personId: PERSON_ID,
  loggedDate: '2026-11-29',
  loggedAt: TIMESTAMP,
  name: 'Oats',
  calories: 300,
  protein: 10,
  carbs: 50,
  fat: 5,
  fibre: 8,
  salt: 0,
  sugar: 1,
  status: 'eaten',
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
  deletedAt: null,
};

const deletedLogEntry: StoredLogEntry = {
  ...logEntry,
  id: DELETED_LOG_ENTRY_ID,
  name: 'Deleted meal',
  createdAt: '2026-11-29T09:00:00.000Z',
  updatedAt: '2026-11-29T09:00:00.000Z',
  deletedAt: '2026-11-29T09:00:00.000Z',
};

const catalogItem: StoredCatalogItem = {
  id: CATALOG_ITEM_ID,
  personId: PERSON_ID,
  name: 'Oats',
  normalizedName: 'oats',
  calories: 300,
  protein: 10,
  carbs: 50,
  fat: 5,
  fibre: 8,
  salt: 0,
  sugar: 1,
  isFavorite: false,
  logCount: 1,
  lastLoggedAt: TIMESTAMP,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
  deletedAt: null,
};

export const V2_CONTENTS_FIXTURE: SnapshotContents = {
  people: [person],
  logEntries: [logEntry, deletedLogEntry],
  catalogItems: [catalogItem],
  geminiApiKey: 'fixture-gemini-key',
};

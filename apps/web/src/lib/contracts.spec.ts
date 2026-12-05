import {
  MACRO_DEFINITIONS,
  MACRO_KEYS,
  MACRO_TARGET_KEYS,
  catalogItemSchema,
  emptyMacroTotals,
  isTargetMacroKey,
  logEntrySchema,
  macroEntrySchema,
  macroTargetsSchema,
  macroTotalsEqual,
  macroTotalsSchema,
  mealSuggestionSchema,
  personSchema,
  pickMacros,
  pickTargetFields,
  pickTargets,
  remainingMacros,
  storageSnapshotSchema,
  toTargetFields,
} from '@branz/contracts';
import { describe, expect, it } from 'vitest';

const macros = { calories: 500, protein: 30, carbs: 60 };
const timestamp = '2026-11-29T08:00:00.000Z';
const personId = crypto.randomUUID();

const person = {
  id: personId,
  name: 'Cole',
  targetCalories: 2200,
  targetProtein: 160,
  targetCarbs: 220,
  macroProfile: null,
};

const logEntry = {
  id: crypto.randomUUID(),
  personId,
  loggedDate: '2026-11-29',
  loggedAt: timestamp,
  name: 'Oats',
  ...macros,
  status: 'eaten',
  createdAt: timestamp,
};

const storedLogEntry = {
  ...logEntry,
  updatedAt: timestamp,
  deletedAt: null,
};

const storedCatalogItem = {
  id: crypto.randomUUID(),
  personId,
  name: 'Oats',
  normalizedName: 'oats',
  ...macros,
  isFavorite: false,
  logCount: 1,
  lastLoggedAt: timestamp,
  createdAt: timestamp,
  updatedAt: timestamp,
  deletedAt: null,
};

const storedPerson = {
  ...person,
  nameKey: 'cole',
  createdAt: timestamp,
  updatedAt: timestamp,
  deletedAt: null,
};

describe('macro contracts', () => {
  it('round-trips macro totals', () => {
    expect(macroTotalsSchema.parse(macros)).toEqual(macros);
  });

  it('defaults missing macro totals to zero', () => {
    expect(macroTotalsSchema.parse({})).toEqual({
      calories: 0,
      protein: 0,
      carbs: 0,
    });
  });

  it('round-trips macro entries', () => {
    expect(macroEntrySchema.parse({ name: 'Oats', ...macros })).toEqual({
      name: 'Oats',
      ...macros,
    });
  });

  it('defaults missing macro entry fields to zero', () => {
    expect(macroEntrySchema.parse({ name: 'Oats' })).toEqual({
      name: 'Oats',
      calories: 0,
      protein: 0,
      carbs: 0,
    });
  });

  it('rejects macro entries outside their bounds', () => {
    expect(() =>
      macroEntrySchema.parse({ name: 'Oats', calories: -1 }),
    ).toThrow();
    expect(() =>
      macroEntrySchema.parse({ name: 'Oats', protein: 501 }),
    ).toThrow();
  });

  it('round-trips log entries', () => {
    expect(logEntrySchema.parse(logEntry)).toEqual(logEntry);
  });

  it('round-trips people and their targets', () => {
    expect(personSchema.parse(person)).toEqual(person);
  });

  it('round-trips a storage snapshot', () => {
    const snapshot = {
      version: 1,
      exportedAt: timestamp,
      people: [storedPerson],
      logEntries: [storedLogEntry],
      catalogItems: [storedCatalogItem],
    };

    expect(storageSnapshotSchema.parse(snapshot)).toEqual(snapshot);
  });

  it('defaults missing macros in a snapshot to zero', () => {
    const snapshot = {
      version: 1,
      exportedAt: timestamp,
      people: [storedPerson],
      logEntries: [{ ...storedLogEntry, calories: undefined }],
      catalogItems: [{ ...storedCatalogItem, carbs: undefined }],
    };

    const parsed = storageSnapshotSchema.parse(snapshot);

    expect(parsed.logEntries[0]?.calories).toBe(0);
    expect(parsed.catalogItems[0]?.carbs).toBe(0);
  });
});

describe('macro registry', () => {
  it('derives every macro schema from the registry', () => {
    expect(Object.keys(macroTotalsSchema.shape)).toEqual([...MACRO_KEYS]);
    expect(Object.keys(macroEntrySchema.shape)).toEqual([
      'name',
      ...MACRO_KEYS,
    ]);
    expect(Object.keys(logEntrySchema.shape)).toEqual(
      expect.arrayContaining([...MACRO_KEYS]),
    );
    expect(Object.keys(catalogItemSchema.shape)).toEqual(
      expect.arrayContaining([...MACRO_KEYS]),
    );
    expect(Object.keys(mealSuggestionSchema.shape)).toEqual(
      expect.arrayContaining([...MACRO_KEYS]),
    );
    expect(Object.keys(personSchema.shape)).toEqual(
      expect.arrayContaining(
        MACRO_KEYS.map((key) => MACRO_DEFINITIONS[key].targetKey),
      ),
    );
  });

  it('derives target schemas only from macros that have targets', () => {
    expect(Object.keys(macroTargetsSchema.shape)).toEqual([
      ...MACRO_TARGET_KEYS,
    ]);
    expect(MACRO_TARGET_KEYS.every(isTargetMacroKey)).toBe(true);
  });

  it('describes every macro with a label, units, and bounds', () => {
    for (const key of MACRO_KEYS) {
      const definition = MACRO_DEFINITIONS[key];

      expect(definition.label).not.toBe('');
      expect(definition.unit).not.toBe('');
      expect(definition.compactUnit).not.toBe('');
      expect(definition.entry.min).toBeLessThanOrEqual(definition.entry.max);
      expect(definition.target.min).toBeLessThanOrEqual(definition.target.max);
    }
  });

  it('creates empty totals and compares them', () => {
    const empty = emptyMacroTotals();

    expect(macroTotalsSchema.parse(empty)).toEqual(empty);
    expect(pickMacros({ ...empty, protein: 25 })).toEqual({
      ...empty,
      protein: 25,
    });
    expect(macroTotalsEqual(empty, emptyMacroTotals())).toBe(true);
    expect(macroTotalsEqual(empty, { ...empty, carbs: 1 })).toBe(false);
  });

  it('maps between macro totals and flat target fields', () => {
    const targets = { calories: 2200, protein: 160, carbs: 220 };

    expect(toTargetFields(targets)).toEqual({
      targetCalories: 2200,
      targetProtein: 160,
      targetCarbs: 220,
    });
    expect(pickTargets(toTargetFields(targets))).toEqual(targets);
    const targetFields = {
      targetCalories: 2200,
      targetProtein: 160,
      targetCarbs: 220,
      macroProfile: null,
    };

    expect(pickTargetFields(targetFields)).toEqual({
      targetCalories: 2200,
      targetProtein: 160,
      targetCarbs: 220,
    });
  });

  it('computes remaining macros without going negative', () => {
    expect(
      remainingMacros(
        { calories: 2200, protein: 160, carbs: 220 },
        { calories: 2500, protein: 100, carbs: 0 },
      ),
    ).toEqual({ calories: 0, protein: 60, carbs: 220 });
  });
});

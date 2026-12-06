import {
  NUTRIENT_DEFINITIONS,
  NUTRIENT_KEYS,
  catalogItemSchema,
  defaultNutrientOrder,
  defaultNutrientStates,
  emptyNutrientValues,
  logEntrySchema,
  groupedNutrientOrder,
  nutrientEntrySchema,
  nutrientOrderEqual,
  nutrientOrderSchema,
  nutrientStatesEqual,
  nutrientStatesSchema,
  nutrientMode,
  nutrientStateForMode,
  nutrientTargetsSchema,
  nutrientValuesEqual,
  nutrientValuesSchema,
  orderedNutrientKeys,
  mealSuggestionSchema,
  personSchema,
  pickNutrients,
  pickTargetFields,
  pickTargets,
  reorderNutrient,
  remainingNutrients,
  storageSnapshotSchema,
  storedPersonSchema,
  targetedNutrientKeys,
  toTargetFields,
  visibleNutrientKeys,
  type NutrientStates,
} from '@branz/contracts';
import { describe, expect, it } from 'vitest';

const nutrients = {
  ...emptyNutrientValues(),
  calories: 500,
  protein: 30,
  carbs: 60,
};
const nutrientStates: NutrientStates = {
  ...defaultNutrientStates(),
  fat: { targeted: false, hidden: false },
  fibre: { targeted: false, hidden: false },
};
const timestamp = '2026-11-29T08:00:00.000Z';
const personId = crypto.randomUUID();

const person = {
  id: personId,
  name: 'Cole',
  ...toTargetFields({
    ...emptyNutrientValues(),
    calories: 2200,
    protein: 160,
    carbs: 220,
  }),
  nutrientStates,
  nutrientOrder: defaultNutrientOrder(),
  nutritionProfile: null,
};

const logEntry = {
  id: crypto.randomUUID(),
  personId,
  loggedDate: '2026-11-29',
  loggedAt: timestamp,
  name: 'Oats',
  ...nutrients,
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
  ...nutrients,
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

describe('nutrient contracts', () => {
  it('round-trips nutrient totals', () => {
    expect(nutrientValuesSchema.parse(nutrients)).toEqual(nutrients);
  });

  it('defaults missing nutrient totals to zero', () => {
    expect(nutrientValuesSchema.parse({})).toEqual(emptyNutrientValues());
  });

  it('round-trips nutrient entries', () => {
    expect(nutrientEntrySchema.parse({ name: 'Oats', ...nutrients })).toEqual({
      name: 'Oats',
      ...nutrients,
    });
  });

  it('defaults missing nutrient entry fields to zero', () => {
    expect(nutrientEntrySchema.parse({ name: 'Oats' })).toEqual({
      name: 'Oats',
      ...emptyNutrientValues(),
    });
  });

  it('rejects nutrient entries outside their bounds', () => {
    expect(() =>
      nutrientEntrySchema.parse({ name: 'Oats', calories: -1 }),
    ).toThrow();
    expect(() =>
      nutrientEntrySchema.parse({ name: 'Oats', protein: 501 }),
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

  it('defaults states and migrates the profile on a legacy person', () => {
    const legacy: Record<string, unknown> = { ...storedPerson };
    delete legacy.nutrientStates;
    delete legacy.nutritionProfile;
    legacy.macroProfile = 'cut';

    const parsed = storedPersonSchema.parse(legacy);

    expect(parsed.nutrientStates).toEqual(defaultNutrientStates());
    expect(parsed.nutrientOrder).toEqual(defaultNutrientOrder());
    expect(parsed.nutritionProfile).toBe('cut');
  });

  it('migrates legacy string states', () => {
    const legacy = {
      ...storedPerson,
      nutrientStates: {
        calories: 'targeted',
        protein: 'secondary',
        carbs: 'hidden',
      },
    };

    expect(storedPersonSchema.parse(legacy).nutrientStates).toEqual({
      ...defaultNutrientStates(),
      calories: { targeted: true, hidden: false },
      protein: { targeted: false, hidden: false },
      carbs: { targeted: false, hidden: true },
    });
  });

  it('defaults missing nutrients in a snapshot to zero', () => {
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

describe('nutrient registry', () => {
  it('derives every nutrient schema from the registry', () => {
    expect(Object.keys(nutrientValuesSchema.shape)).toEqual([...NUTRIENT_KEYS]);
    expect(Object.keys(nutrientEntrySchema.shape)).toEqual([
      'name',
      ...NUTRIENT_KEYS,
    ]);
    expect(Object.keys(logEntrySchema.shape)).toEqual(
      expect.arrayContaining([...NUTRIENT_KEYS]),
    );
    expect(Object.keys(catalogItemSchema.shape)).toEqual(
      expect.arrayContaining([...NUTRIENT_KEYS]),
    );
    expect(Object.keys(mealSuggestionSchema.shape)).toEqual(
      expect.arrayContaining([...NUTRIENT_KEYS]),
    );
    expect(Object.keys(personSchema.shape)).toEqual(
      expect.arrayContaining(
        NUTRIENT_KEYS.map((key) => NUTRIENT_DEFINITIONS[key].targetKey),
      ),
    );
  });

  it('derives target and state schemas from the registry', () => {
    expect(Object.keys(nutrientTargetsSchema.shape)).toEqual([
      ...NUTRIENT_KEYS,
    ]);
    expect(Object.keys(nutrientStatesSchema.removeDefault().shape)).toEqual([
      ...NUTRIENT_KEYS,
    ]);
    expect(nutrientStatesSchema.parse({})).toEqual(defaultNutrientStates());
  });

  it('filters targeted and visible nutrients from states', () => {
    const states = {
      ...defaultNutrientStates(),
      carbs: { targeted: false, hidden: false },
      protein: { targeted: true, hidden: true },
      fat: { targeted: true, hidden: true },
      fibre: { targeted: true, hidden: true },
    };

    expect(targetedNutrientKeys(states)).toEqual(['calories']);
    expect(visibleNutrientKeys(states)).toEqual([
      'calories',
      'carbs',
      'salt',
      'sugar',
    ]);
    expect(nutrientStatesEqual(states, defaultNutrientStates())).toBe(false);
  });

  it('defaults, groups, and reorders nutrients by mode', () => {
    expect(nutrientOrderSchema.parse(undefined)).toEqual(
      defaultNutrientOrder(),
    );

    const states = defaultNutrientStates();
    const order = defaultNutrientOrder();

    expect(groupedNutrientOrder(order, states)).toEqual([
      'calories',
      'protein',
      'carbs',
      'fat',
      'fibre',
      'salt',
      'sugar',
    ]);
    expect(
      orderedNutrientKeys(order, {
        ...states,
        protein: { targeted: false, hidden: true },
      }).slice(0, 2),
    ).toEqual(['calories', 'carbs']);

    const within = reorderNutrient(order, states, 'protein', -1);
    expect(within?.order.slice(0, 2)).toEqual(['protein', 'calories']);
    expect(within?.states).toBe(states);
    expect(nutrientOrderEqual(within?.order ?? order, order)).toBe(false);

    const tracked = reorderNutrient(order, states, 'fibre', 1);
    expect(tracked?.states.fibre).toEqual({
      targeted: false,
      hidden: false,
    });
    expect(tracked?.order.indexOf('fibre')).toBe(4);

    const hidden = reorderNutrient(
      tracked?.order ?? order,
      tracked?.states ?? states,
      'fibre',
      1,
    );
    const hiddenAgain = reorderNutrient(
      hidden?.order ?? order,
      hidden?.states ?? states,
      'fibre',
      1,
    );
    const hiddenFinal = reorderNutrient(
      hiddenAgain?.order ?? order,
      hiddenAgain?.states ?? states,
      'fibre',
      1,
    );
    expect(hiddenFinal?.states.fibre).toEqual({
      targeted: false,
      hidden: true,
    });

    const up = reorderNutrient(order, states, 'salt', -1);
    expect(up?.states.salt).toEqual({ targeted: true, hidden: false });
    expect(up?.order.slice(4, 6)).toEqual(['fibre', 'salt']);

    expect(reorderNutrient(order, states, 'calories', -1)).toBeNull();
    expect(
      reorderNutrient(
        order,
        { ...states, sugar: { targeted: false, hidden: true } },
        'sugar',
        1,
      ),
    ).toBeNull();
  });

  it('round-trips nutrient modes through states', () => {
    expect(nutrientMode(nutrientStateForMode('target'))).toBe('target');
    expect(nutrientMode(nutrientStateForMode('track'))).toBe('track');
    expect(nutrientMode(nutrientStateForMode('hide'))).toBe('hide');
    expect(nutrientMode({ targeted: true, hidden: true })).toBe('hide');
  });

  it('describes every nutrient with a label, units, and bounds', () => {
    for (const key of NUTRIENT_KEYS) {
      const definition = NUTRIENT_DEFINITIONS[key];

      expect(definition.label).not.toBe('');
      expect(definition.unit).not.toBe('');
      expect(definition.compactUnit).not.toBe('');
      expect(definition.entry.min).toBeLessThanOrEqual(definition.entry.max);
      expect(definition.target.min).toBeLessThanOrEqual(definition.target.max);
      expect(definition.targetStep).toBeGreaterThan(0);
    }
  });

  it('creates empty totals and compares them', () => {
    const empty = emptyNutrientValues();

    expect(nutrientValuesSchema.parse(empty)).toEqual(empty);
    expect(pickNutrients({ ...empty, protein: 25 })).toEqual({
      ...empty,
      protein: 25,
    });
    expect(nutrientValuesEqual(empty, emptyNutrientValues())).toBe(true);
    expect(nutrientValuesEqual(empty, { ...empty, carbs: 1 })).toBe(false);
  });

  it('maps between nutrient totals and flat target fields', () => {
    const targets = {
      ...emptyNutrientValues(),
      calories: 2200,
      protein: 160,
      carbs: 220,
    };
    const defaultTargetFields = toTargetFields(emptyNutrientValues());

    expect(toTargetFields(targets)).toEqual({
      ...defaultTargetFields,
      targetCalories: 2200,
      targetProtein: 160,
      targetCarbs: 220,
    });
    expect(pickTargets(toTargetFields(targets))).toEqual(targets);
    const targetFields = {
      ...defaultTargetFields,
      targetCalories: 2200,
      targetProtein: 160,
      targetCarbs: 220,
      nutritionProfile: null,
    };

    expect(pickTargetFields(targetFields)).toEqual({
      ...defaultTargetFields,
      targetCalories: 2200,
      targetProtein: 160,
      targetCarbs: 220,
    });
  });

  it('computes remaining nutrients for targeted nutrients only', () => {
    const targets = {
      ...emptyNutrientValues(),
      calories: 2200,
      protein: 160,
      carbs: 220,
    };

    expect(
      remainingNutrients(
        targets,
        { ...emptyNutrientValues(), calories: 2500, protein: 100 },
        nutrientStates,
      ),
    ).toEqual({ calories: 0, protein: 60, carbs: 220 });

    expect(
      remainingNutrients(
        targets,
        { ...emptyNutrientValues(), calories: 2500, protein: 100 },
        { ...nutrientStates, protein: { targeted: false, hidden: false } },
      ),
    ).toEqual({ calories: 0, carbs: 220 });
  });
});

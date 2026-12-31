import {
  NUTRIENT_DEFINITIONS,
  NUTRIENT_KEYS,
  catalogItemSchema,
  defaultNutrientOrder,
  defaultNutrientStates,
  emptyNutrientValues,
  estimateMaintenanceCalories,
  logEntrySchema,
  groupedNutrientOrder,
  nutrientEntrySchema,
  nutrientOrderEqual,
  nutrientOrderSchema,
  nutrientStatesEqual,
  nutrientStatesSchema,
  nutrientMode,
  nutrientStateForMode,
  nutrientTargetsFromTdee,
  nutrientTargetsSchema,
  nutrientValuesEqual,
  nutrientValuesSchema,
  orderedNutrientKeys,
  personSchema,
  pickNutrients,
  pickTargetFields,
  pickTargets,
  reorderNutrient,
  storageSnapshotSchema,
  storedPersonSchema,
  targetRange,
  targetedNutrientKeys,
  tdeeProfileSchema,
  tdeeTargets,
  toTargetFields,
  visibleNutrientKeys,
  type NutrientStates,
  type TdeeProfile,
} from '@branz/contracts';
import { describe, expect, it } from 'vitest';

const nutrients = {
  ...emptyNutrientValues(),
  calories: 500,
  protein: 30,
  carbs: 60,
};
const nutrientStates: NutrientStates = defaultNutrientStates();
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
  tdeeProfile: null,
  targetMeta: { source: 'manual', planAppliedAt: null, calorieDelta: 0 },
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

  it('round-trips optional confidence and thoughts on log entries', () => {
    const annotated = {
      ...logEntry,
      confidence: 7,
      thoughts: 'Estimated a medium portion.',
    };

    expect(logEntrySchema.parse(annotated)).toEqual(annotated);
    expect(
      logEntrySchema.safeParse({ ...logEntry, confidence: 11 }).success,
    ).toBe(false);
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

  it('defaults states and the TDEE profile on a legacy person', () => {
    const legacy: Record<string, unknown> = { ...storedPerson };
    delete legacy.nutrientStates;
    delete legacy.tdeeProfile;

    const parsed = storedPersonSchema.parse(legacy);

    expect(parsed.nutrientStates).toEqual(defaultNutrientStates());
    expect(parsed.nutrientOrder).toEqual(defaultNutrientOrder());
    expect(parsed.tdeeProfile).toBeNull();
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
    expect(nutrientMode(states.fat)).toBe('target');
    expect(nutrientMode(states.fibre)).toBe('target');
    expect(nutrientMode(states.salt)).toBe('track');
    expect(nutrientMode(states.sugar)).toBe('track');
    expect(
      orderedNutrientKeys(order, {
        ...states,
        protein: { targeted: false, hidden: true },
      }).slice(0, 2),
    ).toEqual(['calories', 'carbs']);

    const within = reorderNutrient(order, states, 'fibre', -1);
    expect(within?.order.slice(3, 5)).toEqual(['fibre', 'fat']);
    expect(within?.states).toBe(states);
    expect(nutrientOrderEqual(within?.order ?? order, order)).toBe(false);

    const tracked = reorderNutrient(order, states, 'fibre', 1);
    expect(tracked?.states.fibre).toEqual({ targeted: false, hidden: false });
    expect(tracked?.order.indexOf('fibre')).toBe(4);

    const hidden = reorderNutrient(order, states, 'sugar', 1);
    expect(hidden?.states.sugar).toEqual({ targeted: false, hidden: true });
    expect(hidden?.order.indexOf('sugar')).toBe(6);

    const unhidden = reorderNutrient(
      hidden?.order ?? order,
      hidden?.states ?? states,
      'sugar',
      -1,
    );
    expect(unhidden?.states.sugar).toEqual({
      targeted: false,
      hidden: false,
    });
    expect(unhidden?.order.indexOf('sugar')).toBe(6);

    const up = reorderNutrient(order, states, 'salt', -1);
    expect(up?.states.salt).toEqual({ targeted: true, hidden: false });
    expect(up?.order.slice(3, 6)).toEqual(['fat', 'fibre', 'salt']);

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
    };

    expect(pickTargetFields(targetFields)).toEqual({
      ...defaultTargetFields,
      targetCalories: 2200,
      targetProtein: 160,
      targetCarbs: 220,
    });
  });
});

describe('tdee contracts', () => {
  const lowActiveWoman: TdeeProfile = {
    ageYears: 22,
    sex: 'female',
    weeklyRateLb: 0,
    heightCm: 165,
    weightKg: 63,
    activityLevel: 'low-active',
    unitSystem: 'metric',
  };

  it('matches the published adult energy equation example', () => {
    expect(estimateMaintenanceCalories(lowActiveWoman)).toBe(2275);
  });

  it('splits maintenance calories into macros and fibre', () => {
    expect(tdeeTargets(lowActiveWoman)).toEqual({
      calories: 2275,
      protein: 114,
      carbs: 284,
      fat: 76,
      fibre: 32,
    });
  });

  it('applies weekly rate calorie and macro adjustments', () => {
    expect(tdeeTargets({ ...lowActiveWoman, weeklyRateLb: -1 })).toEqual({
      calories: 1775,
      protein: 126,
      carbs: 208,
      fat: 49,
      fibre: 25,
    });
    expect(tdeeTargets({ ...lowActiveWoman, weeklyRateLb: -0.5 })).toEqual({
      calories: 2025,
      protein: 126,
      carbs: 254,
      fat: 56,
      fibre: 28,
    });
    expect(tdeeTargets({ ...lowActiveWoman, weeklyRateLb: 0.5 })).toEqual({
      calories: 2525,
      protein: 113,
      carbs: 361,
      fat: 70,
      fibre: 35,
    });
  });

  it('defaults the weekly rate to maintain and floors goal calories', () => {
    const parsed = tdeeProfileSchema.parse({
      ageYears: 22,
      sex: 'female',
      heightCm: 165,
      weightKg: 63,
      activityLevel: 'low-active',
      unitSystem: 'metric',
    });
    expect(parsed.weeklyRateLb).toBe(0);

    const floored = tdeeTargets({
      ...lowActiveWoman,
      weeklyRateLb: -1,
      ageYears: 120,
      heightCm: 120,
      weightKg: 30,
      activityLevel: 'inactive',
    });
    expect(floored.calories).toBe(1000);
  });

  it('caps goal protein so carbs stay in the AMDR range', () => {
    const targets = tdeeTargets({
      ...lowActiveWoman,
      weeklyRateLb: -1,
      weightKg: 150,
    });

    expect(targets.protein).toBeLessThanOrEqual(
      Math.floor((targets.calories * 0.3) / 4),
    );
    expect(targets.carbs).toBeGreaterThanOrEqual(
      Math.floor((targets.calories * 0.45) / 4),
    );
  });

  it('keeps untargeted nutrients at their registry defaults', () => {
    const targets = nutrientTargetsFromTdee(lowActiveWoman);

    expect(targets.salt).toBe(0);
    expect(targets.sugar).toBe(0);
  });

  it('clamps targets to their registry bounds', () => {
    const targets = tdeeTargets({
      ...lowActiveWoman,
      ageYears: 19,
      heightCm: 250,
      weightKg: 300,
      activityLevel: 'very-active',
    });

    expect(targets.calories).toBe(NUTRIENT_DEFINITIONS.calories.target.max);
    expect(targets.protein).toBeLessThanOrEqual(
      NUTRIENT_DEFINITIONS.protein.target.max,
    );
  });

  it('rejects profiles outside the adult range', () => {
    expect(
      tdeeProfileSchema.safeParse({ ...lowActiveWoman, ageYears: 18 }).success,
    ).toBe(false);
    expect(
      tdeeProfileSchema.safeParse({ ...lowActiveWoman, weightKg: 20 }).success,
    ).toBe(false);
  });
});

describe('targetRange', () => {
  it('spreads targets with nutrient-specific heuristics', () => {
    expect(targetRange('calories', 2200)).toEqual({ min: 2090, max: 2310 });
    expect(targetRange('protein', 160)).toEqual({ min: 160, max: 208 });
    expect(targetRange('carbs', 220)).toEqual({ min: 187, max: 253 });
    expect(targetRange('fat', 70)).toEqual({ min: 63, max: 77 });
    expect(targetRange('fibre', 30)).toEqual({ min: 30, max: 38 });
  });

  it('leaves untargeted nutrients at zero and clamps to registry bounds', () => {
    expect(targetRange('calories', 0)).toEqual({ min: 0, max: 0 });
    expect(targetRange('calories', 6000)).toEqual({ min: 5700, max: 6000 });
    expect(targetRange('protein', 500)).toEqual({ min: 500, max: 500 });
  });

  it('treats salt and sugar targets as upper limits', () => {
    expect(targetRange('salt', 5)).toEqual({ min: 0, max: 5 });
    expect(targetRange('sugar', 25)).toEqual({ min: 0, max: 25 });
  });
});

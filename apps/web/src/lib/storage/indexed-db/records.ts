import {
  emptyNutrientValues,
  NUTRIENT_KEYS,
  pickTargetFields,
  storedPersonSchema,
  type NutrientValues,
  type PersonSummary,
  type StoredPerson,
} from '@branz/contracts';
import { requestToPromise } from './database';

export function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function toPersonSummary(person: StoredPerson): PersonSummary {
  return {
    id: person.id,
    name: person.name,
    ...pickTargetFields(person),
    nutrientStates: person.nutrientStates,
    nutrientOrder: person.nutrientOrder,
    nutritionProfile: person.nutritionProfile,
  };
}

export function sumTotals(entries: NutrientValues[]): NutrientValues {
  return entries.reduce<NutrientValues>((totals, entry) => {
    const next = {} as NutrientValues;

    for (const key of NUTRIENT_KEYS) {
      next[key] = totals[key] + entry[key];
    }

    return next;
  }, emptyNutrientValues());
}

export async function requireActivePerson(
  store: IDBObjectStore,
  personId: string,
): Promise<StoredPerson> {
  const record = await requestToPromise<unknown | undefined>(
    store.get(personId),
  );
  if (!record) {
    throw new Error('User not found');
  }

  const person = storedPersonSchema.parse(record);
  if (person.deletedAt !== null) {
    throw new Error('User not found');
  }
  return person;
}

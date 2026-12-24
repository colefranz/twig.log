import {
  createPersonSchema,
  DEFAULT_TARGET_META,
  defaultNutrientOrder,
  defaultNutrientStates,
  defaultNutrientTargets,
  normalizeTargetMeta,
  nutrientTargetsFromTdee,
  pickTargetFields,
  toTargetFields,
  updateNutrientSettingsSchema,
  updatePersonSchema,
  type CreatePersonInput,
  type PersonSummary,
  type StoredPerson,
  type TargetMeta,
  type UpdateNutrientSettingsInput,
  type UpdatePersonInput,
} from '@branz/contracts';
import { normalizeName } from '../shared/normalize-name';
import type { PeopleReader, Storage } from '../storage';

export interface People {
  list(): Promise<PersonSummary[]>;
  get(personId: string): Promise<PersonSummary | null>;
  findByName(name: string): Promise<PersonSummary | null>;
  create(input: CreatePersonInput): Promise<PersonSummary>;
  rename(personId: string, input: UpdatePersonInput): Promise<PersonSummary>;
  updateSettings(
    personId: string,
    input: UpdateNutrientSettingsInput,
  ): Promise<PersonSummary>;
  delete(personId: string): Promise<void>;
}

export type PeopleDependencies = Pick<Storage, 'people' | 'clock'>;

function toPersonSummary(person: StoredPerson): PersonSummary {
  return {
    id: person.id,
    name: person.name,
    ...pickTargetFields(person),
    nutrientStates: person.nutrientStates,
    nutrientOrder: person.nutrientOrder,
    tdeeProfile: person.tdeeProfile,
    targetMeta: normalizeTargetMeta(person.targetMeta, person.tdeeProfile),
  };
}

async function requireActivePerson(
  people: PeopleReader,
  personId: string,
): Promise<StoredPerson> {
  const person = await people.get(personId);
  if (!person || person.deletedAt !== null) {
    throw new Error('User not found');
  }
  return person;
}

function duplicateNameError(name: string): Error {
  return new Error(`User "${name}" already exists`);
}

function newPersonRecord(
  id: string,
  name: string,
  nameKey: string,
  tdeeProfile: StoredPerson['tdeeProfile'],
  timestamp: string,
): StoredPerson {
  const targets = tdeeProfile
    ? nutrientTargetsFromTdee(tdeeProfile)
    : defaultNutrientTargets();
  const targetMeta: TargetMeta = tdeeProfile
    ? { source: 'plan', planAppliedAt: timestamp, calorieDelta: 0 }
    : { ...DEFAULT_TARGET_META };

  return {
    id,
    name,
    nameKey,
    ...toTargetFields(targets),
    nutrientStates: defaultNutrientStates(),
    nutrientOrder: defaultNutrientOrder(),
    tdeeProfile,
    targetMeta,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
  };
}

export function createPeople({ people, clock }: PeopleDependencies): People {
  return {
    list() {
      return people.read(async (store) => {
        const records = await store.list();
        return records
          .filter((person) => person.deletedAt === null)
          .map(toPersonSummary)
          .sort((left, right) => left.name.localeCompare(right.name));
      });
    },

    get(personId) {
      return people.read(async (store) => {
        const person = await store.get(personId);
        return person && person.deletedAt === null
          ? toPersonSummary(person)
          : null;
      });
    },

    findByName(name) {
      const nameKey = normalizeName(name);
      if (!nameKey) {
        return Promise.resolve(null);
      }

      return people.read(async (store) => {
        const person = await store.getByNameKey(nameKey);
        return person && person.deletedAt === null
          ? toPersonSummary(person)
          : null;
      });
    },

    create(input) {
      const { name, tdeeProfile = null } = createPersonSchema.parse(input);
      const nameKey = normalizeName(name);

      return people.write(async ({ people: store }) => {
        const existing = await store.getByNameKey(nameKey);
        const timestamp = clock.nextTimestamp();

        if (existing) {
          if (existing.deletedAt === null) {
            throw duplicateNameError(name);
          }

          const revived = newPersonRecord(
            existing.id,
            name,
            nameKey,
            tdeeProfile,
            timestamp,
          );
          await store.put(revived);
          return toPersonSummary(revived);
        }

        const created = newPersonRecord(
          clock.createId(),
          name,
          nameKey,
          tdeeProfile,
          timestamp,
        );
        await store.put(created);
        return toPersonSummary(created);
      });
    },

    rename(personId, input) {
      const { name } = updatePersonSchema.parse(input);
      const nameKey = normalizeName(name);

      return people.write(async ({ people: store }) => {
        const person = await requireActivePerson(store, personId);
        const conflict = await store.getByNameKey(nameKey);
        if (conflict && conflict.id !== personId) {
          throw duplicateNameError(name);
        }

        const updated: StoredPerson = {
          ...person,
          name,
          nameKey,
          updatedAt: clock.nextTimestamp(),
        };
        await store.put(updated);
        return toPersonSummary(updated);
      });
    },

    updateSettings(personId, input) {
      const parsed = updateNutrientSettingsSchema.parse(input);
      const nutrientOrder =
        input.nutrientOrder === undefined ? undefined : parsed.nutrientOrder;
      const tdeeProfile =
        input.tdeeProfile === undefined ? undefined : parsed.tdeeProfile;
      const targetMeta =
        input.targetMeta === undefined ? undefined : parsed.targetMeta;

      return people.write(async ({ people: store }) => {
        const person = await requireActivePerson(store, personId);
        const nextTdeeProfile =
          tdeeProfile === undefined ? person.tdeeProfile : tdeeProfile;
        const nextTargetMeta =
          targetMeta ??
          (nextTdeeProfile === null && person.targetMeta.source === 'plan'
            ? { ...person.targetMeta, source: 'manual' as const }
            : person.targetMeta);
        const updated: StoredPerson = {
          ...person,
          ...pickTargetFields(parsed),
          nutrientStates:
            input.nutrientStates === undefined
              ? person.nutrientStates
              : {
                  ...person.nutrientStates,
                  ...parsed.nutrientStates,
                },
          nutrientOrder: nutrientOrder ?? person.nutrientOrder,
          tdeeProfile: nextTdeeProfile,
          targetMeta: nextTargetMeta,
          updatedAt: clock.nextTimestamp(),
        };
        await store.put(updated);
        return toPersonSummary(updated);
      });
    },

    delete(personId) {
      return people.write(async ({ people: store, journal }) => {
        const person = await store.get(personId);
        if (!person) {
          throw new Error('User not found');
        }
        if (person.deletedAt !== null) {
          return;
        }

        const timestamp = clock.nextTimestamp();
        const [entries, catalogItems] = await Promise.all([
          journal.logs.getByPerson(personId),
          journal.catalog.getByPerson(personId),
        ]);

        await Promise.all([
          ...entries.map((entry) =>
            journal.logs.put({
              ...entry,
              updatedAt: timestamp,
              deletedAt: timestamp,
            }),
          ),
          ...catalogItems.map((item) =>
            journal.catalog.put({
              ...item,
              updatedAt: timestamp,
              deletedAt: timestamp,
            }),
          ),
          store.put({
            ...person,
            updatedAt: timestamp,
            deletedAt: timestamp,
          }),
        ]);
      });
    },
  };
}

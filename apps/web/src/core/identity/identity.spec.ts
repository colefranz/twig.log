import {
  defaultNutrientOrder,
  defaultNutrientStates,
  defaultNutrientTargets,
  toTargetFields,
  type PersonSummary,
} from '@branz/contracts';
import type { KeyValueStore } from '@branz/local-first/settings';
import { describe, expect, it } from 'vitest';
import {
  ACTIVE_PERSON_KEY,
  createIdentity,
  ONBOARDING_COMPLETION_PREFIX,
  ONBOARDING_SESSION_KEY,
  resolveStepIndex,
  type IdentityChannel,
} from './identity';

interface MemoryStore extends KeyValueStore {
  readonly values: Map<string, string>;
}

function createMemoryStore(): MemoryStore {
  const values = new Map<string, string>();
  return {
    values,
    get: (key) => values.get(key) ?? null,
    set: (key, value) => void values.set(key, value),
    remove: (key) => void values.delete(key),
  };
}

function createMemoryChannel(): IdentityChannel & {
  readonly publishCount: number;
} {
  const listeners = new Set<() => void>();
  let publishCount = 0;
  return {
    get publishCount() {
      return publishCount;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    publish() {
      publishCount += 1;
      for (const listener of listeners) {
        listener();
      }
    },
  };
}

function createIdentityHarness() {
  const store = createMemoryStore();
  const channel = createMemoryChannel();
  return {
    store,
    channel,
    identity: createIdentity({ store, channel }),
  };
}

function personSummary(name: string): PersonSummary {
  return {
    id: '6f1c7c2e-2b0b-4b0e-9a7c-1c2d3e4f5a6b',
    name,
    ...toTargetFields(defaultNutrientTargets()),
    nutrientStates: defaultNutrientStates(),
    nutrientOrder: defaultNutrientOrder(),
    tdeeProfile: null,
    targetMeta: { source: 'manual', planAppliedAt: null, calorieDelta: 0 },
  };
}

describe('createIdentity', () => {
  it('stores the active person pointer under the legacy key', () => {
    const { store, identity } = createIdentityHarness();

    expect(identity.activePersonName()).toBeNull();
    identity.select('  Cole  ');
    expect(store.get(ACTIVE_PERSON_KEY)).toBe('Cole');
    expect(identity.activePersonName()).toBe('Cole');

    identity.rename(' Nicole ');
    expect(store.get(ACTIVE_PERSON_KEY)).toBe('Nicole');

    identity.signOut();
    expect(store.get(ACTIVE_PERSON_KEY)).toBeNull();
    expect(identity.activePersonName()).toBeNull();
  });

  it('resolves the active pointer to a profile and clears stale pointers', async () => {
    const { store, channel, identity } = createIdentityHarness();
    const person = personSummary('Cole');
    const people = {
      findByName: async (name: string) =>
        name.toLowerCase() === 'cole' ? person : null,
    };

    identity.select('Cole');
    expect(await identity.activePerson(people)).toEqual(person);

    identity.select('Deleted');
    expect(await identity.activePerson(people)).toBeNull();
    expect(store.get(ACTIVE_PERSON_KEY)).toBeNull();

    const notifications = channel.publishCount;
    const listener = () => undefined;
    identity.subscribe(listener);
    identity.select('Cole');
    expect(channel.publishCount).toBe(notifications + 1);
  });

  it('persists onboarding session and completion markers under legacy keys', () => {
    const { store, identity } = createIdentityHarness();

    expect(identity.readOnboardingSession()).toBeNull();
    store.set(ONBOARDING_SESSION_KEY, '{');
    expect(identity.readOnboardingSession()).toBeNull();

    identity.writeOnboardingSession({
      stepId: 'gemini-key',
      personId: 'person-1',
    });
    expect(identity.readOnboardingSession()).toEqual({
      stepId: 'gemini-key',
      personId: 'person-1',
    });

    identity.completeOnboarding('person-1');
    expect(identity.isOnboardingComplete('person-1')).toBe(true);
    expect(store.get(`${ONBOARDING_COMPLETION_PREFIX}person-1`)).not.toBeNull();
    expect(identity.readOnboardingSession()).toBeNull();
  });

  it('forgets a profile across onboarding markers, session, and active pointer', () => {
    const { store, identity } = createIdentityHarness();
    identity.completeOnboarding('person-1');
    identity.completeOnboarding('person-2');
    identity.writeOnboardingSession({
      stepId: 'finish',
      personId: 'person-1',
    });
    identity.select('Cole');

    identity.forget({ id: 'person-1', name: 'Cole' });

    expect(identity.isOnboardingComplete('person-1')).toBe(false);
    expect(identity.isOnboardingComplete('person-2')).toBe(true);
    expect(identity.readOnboardingSession()).toBeNull();
    expect(store.get(ACTIVE_PERSON_KEY)).toBeNull();

    identity.select('Sam');
    identity.writeOnboardingSession({
      stepId: 'targets',
      personId: 'person-2',
    });
    identity.forget({ id: 'person-1', name: 'Other' });
    expect(identity.activePersonName()).toBe('Sam');
    expect(identity.readOnboardingSession()).toEqual({
      stepId: 'targets',
      personId: 'person-2',
    });
  });

  it('forgets only onboarding data for a specific person', () => {
    const { identity } = createIdentityHarness();
    identity.completeOnboarding('person-1');
    identity.completeOnboarding('person-2');
    identity.writeOnboardingSession({
      stepId: 'finish',
      personId: 'person-1',
    });
    identity.select('Cole');

    identity.forgetOnboarding('person-1');

    expect(identity.isOnboardingComplete('person-1')).toBe(false);
    expect(identity.isOnboardingComplete('person-2')).toBe(true);
    expect(identity.readOnboardingSession()).toBeNull();
    expect(identity.activePersonName()).toBe('Cole');
  });
});

describe('resolveStepIndex', () => {
  const steps = [{ id: 'install' }, { id: 'profile' }, { id: 'gemini-key' }];

  it('finds the stored step and falls back to the first', () => {
    expect(resolveStepIndex(steps, 'profile')).toBe(1);
    expect(resolveStepIndex(steps, null)).toBe(0);
    expect(resolveStepIndex(steps, 'retired-step')).toBe(0);
  });
});

import type { PersonSummary } from '@branz/contracts';
import {
  isSettingsError,
  type KeyValueStore,
} from '@branz/local-first/settings';
import { z } from 'zod';
import type { People } from '../people';
import { normalizeName } from '../shared/normalize-name';

export const ACTIVE_PERSON_KEY = 'calorie_tracker_user';
export const ONBOARDING_SESSION_KEY = 'branz_onboarding_session';
export const ONBOARDING_COMPLETION_PREFIX = 'branz_onboarding_done_';

export const onboardingSessionSchema = z.object({
  stepId: z.string().min(1),
  personId: z.string().min(1).nullable(),
});

export type OnboardingSession = z.infer<typeof onboardingSessionSchema>;

export interface IdentityChannel {
  subscribe(listener: () => void): () => void;
  publish(): void;
}

export interface Identity {
  activePersonName(): string | null;
  activePerson(
    people: Pick<People, 'findByName'>,
  ): Promise<PersonSummary | null>;
  select(name: string): void;
  rename(name: string): void;
  signOut(): void;
  forget(person: { id: string; name: string }): void;
  readOnboardingSession(): OnboardingSession | null;
  writeOnboardingSession(session: OnboardingSession): void;
  clearOnboardingSession(): void;
  isOnboardingComplete(personId: string): boolean;
  completeOnboarding(personId: string): void;
  forgetOnboarding(personId: string): void;
  subscribe(listener: () => void): () => void;
}

export interface IdentityDependencies {
  readonly store: KeyValueStore;
  readonly channel: IdentityChannel;
}

export function resolveStepIndex(
  steps: readonly { readonly id: string }[],
  stepId: string | null,
): number {
  if (!stepId) {
    return 0;
  }

  const index = steps.findIndex((step) => step.id === stepId);
  return index >= 0 ? index : 0;
}

function completionKey(personId: string): string {
  return `${ONBOARDING_COMPLETION_PREFIX}${personId}`;
}

export function createIdentity({
  store,
  channel,
}: IdentityDependencies): Identity {
  function readValue(key: string): string | null {
    try {
      return store.get(key);
    } catch (error) {
      if (isSettingsError(error)) {
        return null;
      }
      throw error;
    }
  }

  function writeValue(key: string, value: string): void {
    try {
      store.set(key, value);
    } catch (error) {
      if (isSettingsError(error)) {
        return;
      }
      throw error;
    }
  }

  function removeValue(key: string): void {
    try {
      store.remove(key);
    } catch (error) {
      if (isSettingsError(error)) {
        return;
      }
      throw error;
    }
  }

  function activePersonName(): string | null {
    const raw = readValue(ACTIVE_PERSON_KEY)?.trim();
    return raw ? raw : null;
  }

  function readOnboardingSession(): OnboardingSession | null {
    try {
      const raw = readValue(ONBOARDING_SESSION_KEY);
      if (raw === null) {
        return null;
      }
      const parsed = onboardingSessionSchema.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  }

  function clearOnboardingSession(): void {
    removeValue(ONBOARDING_SESSION_KEY);
  }

  function clearActivePersonIf(name: string): void {
    const active = activePersonName();
    if (active && normalizeName(active) === normalizeName(name)) {
      removeValue(ACTIVE_PERSON_KEY);
    }
  }

  return {
    activePersonName,

    async activePerson(people) {
      const name = activePersonName();
      if (!name) {
        return null;
      }

      const person = await people.findByName(name);
      if (!person) {
        removeValue(ACTIVE_PERSON_KEY);
        channel.publish();
        return null;
      }
      return person;
    },

    select(name) {
      writeValue(ACTIVE_PERSON_KEY, name.trim());
      channel.publish();
    },

    rename(name) {
      writeValue(ACTIVE_PERSON_KEY, name.trim());
      channel.publish();
    },

    signOut() {
      removeValue(ACTIVE_PERSON_KEY);
      channel.publish();
    },

    forget(person) {
      removeValue(completionKey(person.id));
      if (readOnboardingSession()?.personId === person.id) {
        removeValue(ONBOARDING_SESSION_KEY);
      }
      clearActivePersonIf(person.name);
      channel.publish();
    },

    readOnboardingSession,

    writeOnboardingSession(session) {
      writeValue(ONBOARDING_SESSION_KEY, JSON.stringify(session));
      channel.publish();
    },

    clearOnboardingSession() {
      clearOnboardingSession();
      channel.publish();
    },

    isOnboardingComplete(personId) {
      return readValue(completionKey(personId)) !== null;
    },

    completeOnboarding(personId) {
      writeValue(completionKey(personId), new Date().toISOString());
      clearOnboardingSession();
      channel.publish();
    },

    forgetOnboarding(personId) {
      removeValue(completionKey(personId));
      if (readOnboardingSession()?.personId === personId) {
        clearOnboardingSession();
      }
      channel.publish();
    },

    subscribe(listener) {
      return channel.subscribe(listener);
    },
  };
}

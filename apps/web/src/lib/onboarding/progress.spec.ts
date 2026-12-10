import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearOnboardingSession,
  completeOnboarding,
  forgetOnboardingPerson,
  isOnboardingComplete,
  readOnboardingSession,
  resolveStepIndex,
  writeOnboardingSession,
} from './progress';

function createMemoryStorage(): Storage {
  const values = new Map<string, string>();

  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => void values.delete(key),
    setItem: (key, value) => void values.set(key, value),
  };
}

describe('onboarding progress', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { localStorage: createMemoryStorage() });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('starts without a session', () => {
    expect(readOnboardingSession()).toBeNull();
  });

  it('ignores a malformed session', () => {
    window.localStorage.setItem('branz_onboarding_session', '{');
    expect(readOnboardingSession()).toBeNull();

    window.localStorage.setItem(
      'branz_onboarding_session',
      JSON.stringify({ stepId: '' }),
    );
    expect(readOnboardingSession()).toBeNull();
  });

  it('resumes and adopts a person by step id', () => {
    writeOnboardingSession({ stepId: 'profile', personId: null });
    expect(readOnboardingSession()).toEqual({
      stepId: 'profile',
      personId: null,
    });

    writeOnboardingSession({ stepId: 'gemini-key', personId: 'person-1' });
    expect(readOnboardingSession()).toEqual({
      stepId: 'gemini-key',
      personId: 'person-1',
    });

    clearOnboardingSession();
    expect(readOnboardingSession()).toBeNull();
  });

  it('completes once and clears the session', () => {
    writeOnboardingSession({ stepId: 'finish', personId: 'person-1' });
    expect(isOnboardingComplete('person-1')).toBe(false);

    completeOnboarding('person-1');

    expect(isOnboardingComplete('person-1')).toBe(true);
    expect(isOnboardingComplete('person-2')).toBe(false);
    expect(readOnboardingSession()).toBeNull();
  });

  it('forgets a deleted person and their session', () => {
    completeOnboarding('person-1');
    completeOnboarding('person-2');
    writeOnboardingSession({ stepId: 'finish', personId: 'person-1' });

    forgetOnboardingPerson('person-1');

    expect(isOnboardingComplete('person-1')).toBe(false);
    expect(isOnboardingComplete('person-2')).toBe(true);
    expect(readOnboardingSession()).toBeNull();
  });

  it('keeps a session that belongs to another person', () => {
    writeOnboardingSession({ stepId: 'targets', personId: 'person-2' });

    forgetOnboardingPerson('person-1');

    expect(readOnboardingSession()).toEqual({
      stepId: 'targets',
      personId: 'person-2',
    });
  });
});

describe('resolveStepIndex', () => {
  const steps = [{ id: 'install' }, { id: 'profile' }, { id: 'gemini-key' }];

  it('finds the stored step', () => {
    expect(resolveStepIndex(steps, 'profile')).toBe(1);
  });

  it('falls back to the first step for a missing or unknown id', () => {
    expect(resolveStepIndex(steps, null)).toBe(0);
    expect(resolveStepIndex(steps, 'retired-step')).toBe(0);
  });
});

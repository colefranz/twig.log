import { z } from 'zod';

const SESSION_KEY = 'branz_onboarding_session';
const COMPLETION_PREFIX = 'branz_onboarding_done_';

const onboardingSessionSchema = z.object({
  stepId: z.string().min(1),
  personId: z.string().min(1).nullable(),
});

export type OnboardingSession = z.infer<typeof onboardingSessionSchema>;

function completionKey(personId: string): string {
  return `${COMPLETION_PREFIX}${personId}`;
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

export function readOnboardingSession(): OnboardingSession | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const parsed = onboardingSessionSchema.safeParse(
      JSON.parse(window.localStorage.getItem(SESSION_KEY) ?? 'null'),
    );
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function writeOnboardingSession(session: OnboardingSession): void {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearOnboardingSession(): void {
  window.localStorage.removeItem(SESSION_KEY);
}

export function isOnboardingComplete(personId: string): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  return window.localStorage.getItem(completionKey(personId)) !== null;
}

export function completeOnboarding(personId: string): void {
  window.localStorage.setItem(
    completionKey(personId),
    new Date().toISOString(),
  );
  clearOnboardingSession();
}

export function forgetOnboardingPerson(personId: string): void {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.removeItem(completionKey(personId));

  if (readOnboardingSession()?.personId === personId) {
    clearOnboardingSession();
  }
}

import { browserIdentity } from '../../core/identity/browser';
import type { OnboardingSession } from '../../core/identity';

export type { OnboardingSession } from '../../core/identity';
export { resolveStepIndex } from '../../core/identity';

export function readOnboardingSession(): OnboardingSession | null {
  return browserIdentity.readOnboardingSession();
}

export function writeOnboardingSession(session: OnboardingSession): void {
  browserIdentity.writeOnboardingSession(session);
}

export function clearOnboardingSession(): void {
  browserIdentity.clearOnboardingSession();
}

export function isOnboardingComplete(personId: string): boolean {
  return browserIdentity.isOnboardingComplete(personId);
}

export function completeOnboarding(personId: string): void {
  browserIdentity.completeOnboarding(personId);
}

export function forgetOnboardingPerson(personId: string): void {
  browserIdentity.forgetOnboarding(personId);
}

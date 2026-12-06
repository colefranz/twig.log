import type { ComponentType } from 'react';
import { ProfileStep } from './ProfileStep';
import { WelcomeStep } from './WelcomeStep';

export interface OnboardingStepContext {
  readonly hasActiveUser: boolean;
}

export interface OnboardingStep {
  readonly id: string;
  readonly title: string;
  readonly isApplicable: (context: OnboardingStepContext) => boolean;
  readonly Component: ComponentType;
}

export const ONBOARDING_STEPS: readonly OnboardingStep[] = [
  {
    id: 'welcome',
    title: 'Welcome',
    isApplicable: () => true,
    Component: WelcomeStep,
  },
  {
    id: 'profile',
    title: 'Profile',
    isApplicable: ({ hasActiveUser }) => !hasActiveUser,
    Component: ProfileStep,
  },
];

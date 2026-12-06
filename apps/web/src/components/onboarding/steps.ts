'use client';

import type { PersonSummary } from '@branz/contracts';
import type { ComponentType } from 'react';
import { ProfileStep } from './ProfileStep';
import { WelcomeStep } from './WelcomeStep';

export interface OnboardingStepContext {
  readonly hasActiveUser: boolean;
}

export interface OnboardingStepProps {
  readonly person: PersonSummary | null;
  readonly isReplay: boolean;
}

export interface OnboardingStep {
  readonly id: string;
  readonly title: string;
  readonly isApplicable: (context: OnboardingStepContext) => boolean;
  readonly Component: ComponentType<OnboardingStepProps>;
}

export const WELCOME_STEP: OnboardingStep = {
  id: 'welcome',
  title: 'Welcome',
  isApplicable: () => true,
  Component: WelcomeStep,
};

export const PROFILE_STEP: OnboardingStep = {
  id: 'profile',
  title: 'Profile',
  isApplicable: ({ hasActiveUser }) => !hasActiveUser,
  Component: ProfileStep,
};

export const ONBOARDING_STEPS: readonly OnboardingStep[] = [
  WELCOME_STEP,
  PROFILE_STEP,
];

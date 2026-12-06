'use client';

import type { PersonSummary } from '@branz/contracts';
import type { ComponentType } from 'react';
import { FinishStep } from './FinishStep';
import { GeminiKeyStep } from './GeminiKeyStep';
import { InstallStep } from './InstallStep';
import { NutrientTargetsStep } from './NutrientTargetsStep';
import { ProfileStep } from './ProfileStep';
import { WelcomeStep } from './WelcomeStep';

export interface OnboardingStepContext {
  readonly hasActiveUser: boolean;
  readonly isStandalone: boolean;
}

export interface OnboardingStepProps {
  readonly person: PersonSummary | null;
  readonly isReplay: boolean;
  readonly isNewProfile: boolean;
}

export interface OnboardingStep {
  readonly id: string;
  readonly title: string;
  readonly isApplicable: (context: OnboardingStepContext) => boolean;
  readonly Component: ComponentType<OnboardingStepProps>;
}

export const INSTALL_STEP: OnboardingStep = {
  id: 'install',
  title: 'Install',
  isApplicable: ({ isStandalone }) => !isStandalone,
  Component: InstallStep,
};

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

export const GEMINI_KEY_STEP: OnboardingStep = {
  id: 'gemini-key',
  title: 'Gemini key',
  isApplicable: () => true,
  Component: GeminiKeyStep,
};

export const TARGETS_STEP: OnboardingStep = {
  id: 'targets',
  title: 'Targets',
  isApplicable: () => true,
  Component: NutrientTargetsStep,
};

export const FINISH_STEP: OnboardingStep = {
  id: 'finish',
  title: 'Ready',
  isApplicable: () => true,
  Component: FinishStep,
};

export const ONBOARDING_STEPS: readonly OnboardingStep[] = [
  INSTALL_STEP,
  WELCOME_STEP,
  PROFILE_STEP,
  GEMINI_KEY_STEP,
  TARGETS_STEP,
  FINISH_STEP,
];

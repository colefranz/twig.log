'use client';

import type { PersonSummary } from '@branz/contracts';
import type { ComponentType } from 'react';
import type { Platform } from '@/hooks/usePlatform';
import { FinishStep } from './FinishStep';
import { GeminiKeyStep } from './GeminiKeyStep';
import { InstallStep } from './InstallStep';
import { NutrientTargetsStep } from './NutrientTargetsStep';
import { ProfileStep } from './ProfileStep';

export interface OnboardingStepContext {
  readonly hasActiveUser: boolean;
  readonly isStandalone: boolean;
  readonly platform: Platform;
}

export interface OnboardingStepProps {
  readonly person: PersonSummary | null;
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
  isApplicable: ({ isStandalone, platform }) =>
    !isStandalone && platform !== 'desktop',
  Component: InstallStep,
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
  PROFILE_STEP,
  GEMINI_KEY_STEP,
  TARGETS_STEP,
  FINISH_STEP,
];

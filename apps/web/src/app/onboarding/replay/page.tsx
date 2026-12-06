'use client';

import { OnboardingFlow } from '@/components/onboarding/OnboardingFlow';
import { WELCOME_STEP } from '@/components/onboarding/steps';

const REPLAY_STEPS = [WELCOME_STEP] as const;

export default function OnboardingReplayPage() {
  return (
    <OnboardingFlow
      person={null}
      hasActiveUser
      isReplay
      initialStepId={WELCOME_STEP.id}
      stepRegistry={REPLAY_STEPS}
      exitHref="/account"
    />
  );
}

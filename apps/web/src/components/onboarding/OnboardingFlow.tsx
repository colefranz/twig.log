'use client';

import { Container, LinearProgress, Stack, Typography } from '@mui/material';
import type { PersonSummary } from '@branz/contracts';
import { useRouter } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { writeOnboardingSession } from '@/lib/onboarding/progress';
import { useIsStandalone } from '@/lib/pwa/standalone';
import { OnboardingNavigationProvider } from './navigation';
import {
  ONBOARDING_STEPS,
  type OnboardingStep,
  type OnboardingStepContext,
} from './steps';

interface OnboardingFlowProps {
  readonly person: PersonSummary | null;
  readonly hasActiveUser: boolean;
  readonly initialStepId: string | null;
  readonly exitHref?: string;
  readonly stepRegistry?: readonly OnboardingStep[];
  readonly isReplay?: boolean;
}

export function OnboardingFlow({
  person,
  hasActiveUser,
  initialStepId,
  exitHref = '/',
  stepRegistry = ONBOARDING_STEPS,
  isReplay = false,
}: OnboardingFlowProps): ReactNode {
  const router = useRouter();
  const isStandalone = useIsStandalone();
  const [stepContext] = useState<OnboardingStepContext>(() => ({
    hasActiveUser,
    isStandalone,
  }));
  const steps = useMemo(
    () => stepRegistry.filter((step) => step.isApplicable(stepContext)),
    [stepContext, stepRegistry],
  );
  const [stepIndex, setStepIndex] = useState(() => {
    const storedIndex = steps.findIndex((step) => step.id === initialStepId);
    return storedIndex >= 0 ? storedIndex : 0;
  });
  const finished = useRef(false);

  const exit = useCallback(() => {
    if (finished.current) {
      return;
    }

    finished.current = true;
    router.replace(exitHref);
  }, [exitHref, router]);

  const next = useCallback(() => {
    if (stepIndex + 1 >= steps.length) {
      exit();
      return;
    }

    setStepIndex((index) => index + 1);
  }, [exit, stepIndex, steps.length]);

  const back = useCallback(() => {
    setStepIndex((index) => Math.max(0, index - 1));
  }, []);

  const currentStep = steps[stepIndex];

  useEffect(() => {
    if (stepIndex < steps.length) {
      return;
    }

    exit();
  }, [exit, stepIndex, steps.length]);

  useEffect(() => {
    if (isReplay || !currentStep || finished.current) {
      return;
    }

    writeOnboardingSession({
      stepId: currentStep.id,
      personId: person?.id ?? null,
    });
  }, [currentStep, isReplay, person?.id]);

  const navigation = useMemo(
    () => ({
      stepIndex,
      stepCount: steps.length,
      next,
      back,
      exit,
    }),
    [back, exit, next, stepIndex, steps.length],
  );

  if (!currentStep) {
    return null;
  }

  const Step = currentStep.Component;
  const progress = ((stepIndex + 1) / steps.length) * 100;

  return (
    <OnboardingNavigationProvider value={navigation}>
      <Container
        maxWidth="sm"
        sx={{
          minHeight: '100dvh',
          display: 'flex',
          flexDirection: 'column',
          py: 3,
        }}
      >
        <Stack spacing={1.5} sx={{ mb: 4 }}>
          <Stack
            direction="row"
            sx={{ alignItems: 'center', justifyContent: 'space-between' }}
          >
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              twig.log
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Step {stepIndex + 1} of {steps.length}
            </Typography>
          </Stack>
          <LinearProgress
            variant="determinate"
            value={progress}
            aria-label="Onboarding progress"
            aria-valuetext={`Step ${stepIndex + 1} of ${steps.length}`}
            sx={{ borderRadius: 999, height: 6 }}
          />
        </Stack>

        <Step person={person} isReplay={isReplay} />
      </Container>
    </OnboardingNavigationProvider>
  );
}

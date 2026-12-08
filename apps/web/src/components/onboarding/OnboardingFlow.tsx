'use client';

import { Close as CloseIcon } from '@mui/icons-material';
import {
  Container,
  IconButton,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material';
import type { PersonSummary } from '@branz/contracts';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useRouter } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  resolveStepIndex,
  writeOnboardingSession,
} from '@/lib/onboarding/progress';
import { useIsStandalone } from '@/lib/pwa/standalone';
import { SAFE_AREA_BOTTOM, SAFE_AREA_TOP } from '@/lib/safe-area';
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
  readonly isNewProfile?: boolean;
}

export function OnboardingFlow({
  person,
  hasActiveUser,
  initialStepId,
  exitHref = '/',
  stepRegistry = ONBOARDING_STEPS,
  isReplay = false,
  isNewProfile = false,
}: OnboardingFlowProps): ReactNode {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const isStandalone = useIsStandalone();
  const [stepContext] = useState<OnboardingStepContext>(() => ({
    hasActiveUser,
    isStandalone,
  }));
  const steps = useMemo(
    () => stepRegistry.filter((step) => step.isApplicable(stepContext)),
    [stepContext, stepRegistry],
  );
  const [stepIndex, setStepIndex] = useState(() =>
    resolveStepIndex(steps, initialStepId),
  );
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
          pt: `calc(${SAFE_AREA_TOP} + 24px)`,
          pb: `calc(${SAFE_AREA_BOTTOM} + 24px)`,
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
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Typography variant="caption" color="text.secondary">
                Step {stepIndex + 1} of {steps.length}
              </Typography>
              {stepIndex === 0 && (
                <IconButton
                  size="small"
                  aria-label="Exit onboarding"
                  onClick={exit}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              )}
            </Stack>
          </Stack>
          <LinearProgress
            variant="determinate"
            value={progress}
            aria-label="Onboarding progress"
            aria-valuetext={`Step ${stepIndex + 1} of ${steps.length}`}
            sx={{ borderRadius: 999, height: 6 }}
          />
        </Stack>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={currentStep.id}
            initial={reduceMotion ? false : { opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: reduceMotion ? 0 : -12 }}
            transition={{
              duration: reduceMotion ? 0 : 0.2,
              ease: 'easeOut',
            }}
            style={{ display: 'flex', flexDirection: 'column', flex: 1 }}
          >
            <Step
              person={person}
              isReplay={isReplay}
              isNewProfile={isNewProfile}
            />
          </motion.div>
        </AnimatePresence>
      </Container>
    </OnboardingNavigationProvider>
  );
}

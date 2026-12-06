'use client';

import { ArrowBack as ArrowBackIcon } from '@mui/icons-material';
import { Button, CircularProgress, Stack } from '@mui/material';
import { useOnboardingNavigation } from './navigation';

interface OnboardingActionsProps {
  readonly primaryLabel: string;
  readonly onPrimary?: () => void;
  readonly primaryType?: 'button' | 'submit';
  readonly primaryVariant?: 'contained' | 'outlined' | 'text';
  readonly primaryDisabled?: boolean;
  readonly primaryPending?: boolean;
  readonly hideBack?: boolean;
  readonly onBack?: () => void;
  readonly backPending?: boolean;
}

export function OnboardingActions({
  primaryLabel,
  onPrimary,
  primaryType = 'button',
  primaryVariant = 'contained',
  primaryDisabled = false,
  primaryPending = false,
  hideBack = false,
  onBack,
  backPending = false,
}: OnboardingActionsProps) {
  const { stepIndex, back } = useOnboardingNavigation();

  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{
        alignItems: 'center',
        justifyContent: 'space-between',
        pt: 4,
        mt: 'auto',
      }}
    >
      {stepIndex > 0 && !hideBack ? (
        <Button
          type="button"
          startIcon={<ArrowBackIcon />}
          disabled={primaryPending || backPending}
          onClick={onBack ?? back}
        >
          Back
        </Button>
      ) : (
        <span />
      )}

      <Button
        type={primaryType}
        variant={primaryVariant}
        startIcon={
          primaryPending ? <CircularProgress size={16} color="inherit" /> : null
        }
        disabled={primaryDisabled || primaryPending}
        onClick={onPrimary}
      >
        {primaryLabel}
      </Button>
    </Stack>
  );
}

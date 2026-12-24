'use client';

import type { TdeeProfile } from '@branz/contracts';
import { Box, Button, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { TdeeForm } from '@/components/TdeeForm';
import { TdeeSummary } from '@/components/TdeeSummary';

interface TdeeCalculatorProps {
  readonly profile: TdeeProfile | null;
  readonly disabled: boolean;
  readonly onSavePlan: (profile: TdeeProfile) => void;
  readonly onApply: (profile: TdeeProfile) => void;
}

export function TdeeCalculator({
  profile,
  disabled,
  onSavePlan,
  onApply,
}: TdeeCalculatorProps) {
  const [draft, setDraft] = useState<TdeeProfile | null>(profile);

  return (
    <Box
      component="section"
      aria-label="Energy calculator"
      sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2 }}
    >
      <Stack spacing={2}>
        <Stack spacing={0.5}>
          <Typography variant="subtitle2" sx={{ color: 'text.primary' }}>
            Energy calculator
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Estimate maintenance and weekly goal calories from your body
            details.
          </Typography>
        </Stack>

        <TdeeForm
          initialProfile={profile}
          disabled={disabled}
          onChange={setDraft}
        />

        {draft && <TdeeSummary profile={draft} />}

        <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
          <Button
            size="small"
            variant="outlined"
            disabled={!draft || disabled}
            onClick={() => draft && onSavePlan(draft)}
          >
            Save plan
          </Button>
          <Button
            size="small"
            variant="contained"
            disabled={!draft || disabled}
            onClick={() => draft && onApply(draft)}
          >
            Apply to targets
          </Button>
        </Stack>
        <Typography variant="caption" color="text.secondary">
          Save plan keeps your current targets. Apply recalculates them.
        </Typography>
      </Stack>
    </Box>
  );
}

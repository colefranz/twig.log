'use client';

import {
  emptyNutrientValues,
  tdeeTargets,
  tdeeTargetsEqual,
  type NutrientTargets,
  type PersonSummary,
  type TdeeProfile,
  type TdeeTargets,
} from '@branz/contracts';
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { DailyNutrientsEditor } from '@/components/DailyNutrientsEditor';
import { NutrientDisplay } from '@/components/NutrientDisplay';
import { TdeeCalculator } from '@/components/TdeeCalculator';
import { useNutrientSettingsSession } from '@/hooks/useNutrientSettingsSession';
import {
  pickTdeeTargets,
  targetStatus,
  targetStatusLabel,
} from '@/lib/target-status';

const EMPTY_VALUES = emptyNutrientValues();

const DIFF_FIELDS = [
  { key: 'calories', label: 'Calories' },
  { key: 'protein', label: 'Protein' },
  { key: 'carbs', label: 'Carbs' },
  { key: 'fat', label: 'Fat' },
  { key: 'fibre', label: 'Fibre' },
] as const;

interface TargetsEditorProps {
  readonly person: PersonSummary;
}

export function TargetsEditor({ person }: TargetsEditorProps) {
  const router = useRouter();
  const session = useNutrientSettingsSession(person);
  const { draft, tdee, status } = session;
  const [pendingProfile, setPendingProfile] = useState<TdeeProfile | null>(
    null,
  );

  const currentStatus = targetStatus(
    pickTdeeTargets(draft.targets),
    tdee.profile,
    draft.targetMeta,
  );
  const statusLabel = targetStatusLabel(currentStatus);
  const nextTargets = pendingProfile
    ? tdeeTargets(pendingProfile, draft.targetMeta.calorieDelta)
    : null;

  const handleApply = (profile: TdeeProfile) => {
    const next = tdeeTargets(profile, draft.targetMeta.calorieDelta);

    if (tdeeTargetsEqual(pickTdeeTargets(draft.targets), next)) {
      tdee.apply(profile);
      return;
    }

    setPendingProfile(profile);
  };

  const confirmApply = () => {
    if (!pendingProfile) {
      return;
    }

    tdee.apply(pendingProfile);
    setPendingProfile(null);
  };

  const handleRevert = () => {
    if (tdee.profile) {
      tdee.apply(tdee.profile);
    }
  };

  const handleSave = async () => {
    if (await session.save()) {
      router.push('/home');
    }
  };

  const handleCancel = () => {
    session.cancel();
    router.push('/home');
  };

  return (
    <>
      <NutrientDisplay
        action={
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            {statusLabel && (
              <Chip size="small" variant="outlined" label={statusLabel} />
            )}
            {tdee.profile && currentStatus !== 'plan' && (
              <Button
                size="small"
                disabled={status.isSaving}
                onClick={handleRevert}
              >
                Revert to plan
              </Button>
            )}
          </Stack>
        }
      >
        <TdeeCalculator
          key={`${draft.formVersion}-tdee`}
          profile={tdee.profile}
          disabled={status.isSaving}
          onSavePlan={tdee.savePlan}
          onApply={handleApply}
        />

        {currentStatus === 'plan-changed' && (
          <Typography variant="caption" color="text.secondary">
            Your plan was saved, but current targets have not been updated.
          </Typography>
        )}

        <DailyNutrientsEditor
          key={`${draft.formVersion}-editor`}
          targets={draft.targets}
          states={draft.states}
          order={draft.order}
          values={EMPTY_VALUES}
          onTargetChange={draft.setTarget}
          onMove={draft.moveNutrient}
        />

        {status.error && <Alert severity="error">{status.error}</Alert>}

        <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
          <Button
            size="small"
            onClick={session.reset}
            disabled={!status.isDirty || status.isSaving}
          >
            Reset
          </Button>
          <Button
            size="small"
            onClick={handleCancel}
            disabled={status.isSaving}
          >
            Cancel
          </Button>
          <Button
            size="small"
            variant="contained"
            onClick={handleSave}
            disabled={!status.isDirty || status.isSaving}
          >
            {status.isSaving ? 'Saving...' : 'Save'}
          </Button>
        </Stack>
      </NutrientDisplay>

      <Dialog
        open={Boolean(pendingProfile)}
        onClose={() => setPendingProfile(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Replace current targets?</DialogTitle>
        <DialogContent>
          <Stack spacing={1}>
            <DialogContentText>
              Applying this plan replaces your current targets with the
              calculated ones.
            </DialogContentText>
            {nextTargets && (
              <TargetDiff current={draft.targets} next={nextTargets} />
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPendingProfile(null)}>Cancel</Button>
          <Button variant="contained" onClick={confirmApply}>
            Apply
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

interface TargetDiffProps {
  readonly current: NutrientTargets;
  readonly next: TdeeTargets;
}

function TargetDiff({ current, next }: TargetDiffProps) {
  const changed = DIFF_FIELDS.filter(
    (field) => current[field.key] !== next[field.key],
  );

  if (changed.length === 0) {
    return null;
  }

  return (
    <Stack spacing={0.5}>
      {changed.map((field) => (
        <Typography key={field.key} variant="body2">
          {field.label}: {current[field.key]} → {next[field.key]}
        </Typography>
      ))}
    </Stack>
  );
}

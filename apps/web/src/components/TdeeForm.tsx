'use client';

import {
  TDEE_PROFILE_LIMITS,
  TDEE_WEEKLY_RATES_LB,
  type ActivityLevel,
  type TdeeProfile,
  type TdeeSex,
  type TdeeWeeklyRateLb,
} from '@branz/contracts';
import { InfoOutlined as InfoOutlinedIcon } from '@mui/icons-material';
import {
  Grid,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import {
  ACTIVITY_LEVEL_OPTIONS,
  ActivityLevelGuide,
  formatSteps,
} from '@/components/ActivityLevelGuide';
import { TdeeNumberField } from '@/components/TdeeNumberField';
import {
  formatImperialHeight,
  formatWeeklyRate,
  readHeightCm,
  readWeightKg,
  tdeeDraftFromProfile,
  tdeeDraftInUnitSystem,
  tdeeProfileFromDraft,
  wholePoundsFromKg,
  type TdeeDraft,
} from '@/lib/tdee-form';

const AGE_RANGE = TDEE_PROFILE_LIMITS.ageYears;
const HEIGHT_RANGE = TDEE_PROFILE_LIMITS.heightCm;
const WEIGHT_RANGE = TDEE_PROFILE_LIMITS.weightKg;

const IMPERIAL_HEIGHT_RANGE = `${formatImperialHeight(HEIGHT_RANGE.min)} to ${formatImperialHeight(HEIGHT_RANGE.max)}`;
const IMPERIAL_WEIGHT_RANGE = `${wholePoundsFromKg(WEIGHT_RANGE.min)} to ${wholePoundsFromKg(WEIGHT_RANGE.max)} lb`;
const METRIC_HEIGHT_RANGE = `${HEIGHT_RANGE.min} to ${HEIGHT_RANGE.max} cm`;
const METRIC_WEIGHT_RANGE = `${WEIGHT_RANGE.min} to ${WEIGHT_RANGE.max} kg`;

type TdeeField = 'age' | 'height' | 'weight';

interface TdeeFormProps {
  readonly initialProfile: TdeeProfile | null;
  readonly onChange: (profile: TdeeProfile | null) => void;
  readonly disabled?: boolean;
}

export function TdeeForm({
  initialProfile,
  onChange,
  disabled = false,
}: TdeeFormProps) {
  const [initialDraft] = useState<TdeeDraft>(() =>
    tdeeDraftFromProfile(initialProfile),
  );
  const [draft, setDraft] = useState<TdeeDraft>(initialDraft);
  const [touched, setTouched] = useState<ReadonlySet<TdeeField>>(
    () => new Set(),
  );
  const [isActivityGuideOpen, setIsActivityGuideOpen] = useState(false);

  const replace = (next: TdeeDraft) => {
    setDraft(next);
    onChange(tdeeProfileFromDraft(next));
  };

  const update = (patch: Partial<TdeeDraft>) => replace({ ...draft, ...patch });

  const touch = (field: TdeeField) =>
    setTouched((current) => new Set(current).add(field));

  const clearTouched = (field: TdeeField) =>
    setTouched((current) => {
      if (!current.has(field)) {
        return current;
      }

      const next = new Set(current);
      next.delete(field);
      return next;
    });

  const bind = (
    field: TdeeField,
    apply: (value: string) => Partial<TdeeDraft>,
  ) => ({
    disabled,
    onFocus: () => clearTouched(field),
    onBlur: () => touch(field),
    onChange: (value: string) => {
      clearTouched(field);
      update(apply(value));
    },
  });

  const heightCm = readHeightCm(draft);
  const weightKg = readWeightKg(draft);
  const isImperial = draft.unitSystem === 'imperial';
  const ageError = touched.has('age') ? validateAge(draft.age) : null;
  const heightError = touched.has('height')
    ? heightCm !== null && !isWithin(heightCm, HEIGHT_RANGE)
      ? isImperial
        ? `Enter ${IMPERIAL_HEIGHT_RANGE}`
        : `Enter ${METRIC_HEIGHT_RANGE}`
      : null
    : null;
  const weightError = touched.has('weight')
    ? weightKg !== null && !isWithin(weightKg, WEIGHT_RANGE)
      ? isImperial
        ? `Enter ${IMPERIAL_WEIGHT_RANGE}`
        : `Enter ${METRIC_WEIGHT_RANGE}`
      : null
    : null;

  return (
    <Stack spacing={2.5}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Typography
          component="span"
          id="tdee-units"
          variant="caption"
          color="text.secondary"
        >
          Units
        </Typography>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={draft.unitSystem}
          aria-labelledby="tdee-units"
          disabled={disabled}
          onChange={(_, value: TdeeDraft['unitSystem'] | null) => {
            if (value) {
              replace(tdeeDraftInUnitSystem(draft, value));
            }
          }}
        >
          <ToggleButton value="imperial">Imperial</ToggleButton>
          <ToggleButton value="metric">Metric</ToggleButton>
        </ToggleButtonGroup>
      </Stack>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TdeeNumberField
            label="Age"
            value={draft.age}
            error={Boolean(ageError)}
            helperText={ageError}
            inputMode="numeric"
            maxLength={3}
            {...bind('age', (value) => ({ age: value }))}
          />
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            fullWidth
            select
            label="Sex assigned at birth"
            value={draft.sex}
            disabled={disabled}
            onChange={(event) => update({ sex: event.target.value as TdeeSex })}
          >
            <MenuItem value="female">Female</MenuItem>
            <MenuItem value="male">Male</MenuItem>
          </TextField>
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          {isImperial ? (
            <Grid container spacing={2}>
              <Grid size={6}>
                <TdeeNumberField
                  label="Feet"
                  value={draft.feet}
                  error={Boolean(heightError)}
                  inputMode="numeric"
                  maxLength={1}
                  {...bind('height', (value) => ({ feet: value }))}
                />
              </Grid>
              <Grid size={6}>
                <TdeeNumberField
                  label="Inches"
                  value={draft.inches}
                  error={Boolean(heightError)}
                  helperText={heightError}
                  inputMode="numeric"
                  maxLength={2}
                  {...bind('height', (value) => ({ inches: value }))}
                />
              </Grid>
            </Grid>
          ) : (
            <TdeeNumberField
              label="Height"
              value={draft.centimetres}
              error={Boolean(heightError)}
              helperText={heightError}
              inputMode="decimal"
              maxLength={5}
              suffix="cm"
              {...bind('height', (value) => ({ centimetres: value }))}
            />
          )}
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          {isImperial ? (
            <TdeeNumberField
              label="Weight"
              value={draft.pounds}
              error={Boolean(weightError)}
              helperText={weightError}
              inputMode="numeric"
              maxLength={3}
              suffix="lb"
              {...bind('weight', (value) => ({ pounds: value }))}
            />
          ) : (
            <TdeeNumberField
              label="Weight"
              value={draft.kilograms}
              error={Boolean(weightError)}
              helperText={weightError}
              inputMode="decimal"
              maxLength={5}
              suffix="kg"
              {...bind('weight', (value) => ({ kilograms: value }))}
            />
          )}
        </Grid>
      </Grid>

      <TextField
        fullWidth
        select
        label="Weekly goal"
        value={draft.weeklyRateLb}
        disabled={disabled}
        onChange={(event) =>
          update({
            weeklyRateLb: Number(event.target.value) as TdeeWeeklyRateLb,
          })
        }
      >
        {TDEE_WEEKLY_RATES_LB.map((rate) => (
          <MenuItem key={rate} value={rate}>
            {formatWeeklyRate(rate, draft.unitSystem)}
          </MenuItem>
        ))}
      </TextField>

      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <TextField
          fullWidth
          select
          label="Activity level"
          value={draft.activityLevel}
          disabled={disabled}
          slotProps={{
            select: {
              renderValue: (value) =>
                ACTIVITY_LEVEL_OPTIONS.find((option) => option.value === value)
                  ?.label ?? '',
              MenuProps: {
                slotProps: {
                  paper: { sx: { maxWidth: 'calc(100vw - 32px)' } },
                },
              },
            },
          }}
          onChange={(event) =>
            update({ activityLevel: event.target.value as ActivityLevel })
          }
        >
          {ACTIVITY_LEVEL_OPTIONS.map((option) => (
            <MenuItem
              key={option.value}
              value={option.value}
              sx={{ whiteSpace: 'normal' }}
            >
              {option.label} (~{formatSteps(option.steps)} steps)
            </MenuItem>
          ))}
        </TextField>
        <IconButton
          aria-label="Compare activity levels"
          disabled={disabled}
          sx={{ mt: 1 }}
          onClick={() => setIsActivityGuideOpen(true)}
        >
          <InfoOutlinedIcon />
        </IconButton>
      </Stack>

      <ActivityLevelGuide
        open={isActivityGuideOpen}
        selected={draft.activityLevel}
        onClose={() => setIsActivityGuideOpen(false)}
      />
    </Stack>
  );
}

function validateAge(text: string): string | null {
  const value = Number(text.trim());

  if (
    text.trim() === '' ||
    (Number.isInteger(value) && isWithin(value, AGE_RANGE))
  ) {
    return null;
  }

  return `Enter ${AGE_RANGE.min}–${AGE_RANGE.max}`;
}

function isWithin(
  value: number,
  range: { readonly min: number; readonly max: number },
): boolean {
  return value >= range.min && value <= range.max;
}

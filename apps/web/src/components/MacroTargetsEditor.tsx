'use client';

import type { PersonSummary, UpdateTargetsInput } from '@branz/contracts';
import { AutoAwesome as AutoAwesomeIcon } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Divider,
  Slider,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { mealsApi } from '@/lib/meals-api';

interface MacroTargetsEditorProps {
  person: PersonSummary;
}

type MacroTargetKey = 'targetCalories' | 'targetProtein' | 'targetCarbs';
type MacroTargetsState = Record<MacroTargetKey, number>;

interface TargetSliderConfig {
  key: MacroTargetKey;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  color: 'primary' | 'success' | 'warning';
}

const SLIDER_CONFIGS: readonly TargetSliderConfig[] = [
  {
    key: 'targetCalories',
    label: 'Calories',
    unit: 'kcal',
    min: 800,
    max: 6000,
    step: 50,
    color: 'primary',
  },
  {
    key: 'targetProtein',
    label: 'Protein',
    unit: 'g',
    min: 20,
    max: 500,
    step: 5,
    color: 'success',
  },
  {
    key: 'targetCarbs',
    label: 'Carbs',
    unit: 'g',
    min: 0,
    max: 800,
    step: 5,
    color: 'warning',
  },
];

export function MacroTargetsEditor({ person }: MacroTargetsEditorProps) {
  const queryClient = useQueryClient();
  const [targets, setTargets] = useState<MacroTargetsState>({
    targetCalories: person.targetCalories,
    targetProtein: person.targetProtein,
    targetCarbs: person.targetCarbs,
  });
  const [profileText, setProfileText] = useState(person.macroProfile ?? '');
  const [rationale, setRationale] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const recommendMutation = useMutation({
    mutationFn: (text: string) =>
      mealsApi.recommendTargets({ profileText: text }),
    onSuccess: (res, text) => {
      setTargets({
        targetCalories: res.targetCalories,
        targetProtein: res.targetProtein,
        targetCarbs: res.targetCarbs,
      });
      setRationale(res.rationale);
      setSavedNotice(false);
      queryClient.setQueryData<PersonSummary>(
        ['currentUser', person.name],
        (prev) => (prev ? { ...prev, macroProfile: text } : prev),
      );
    },
  });

  const saveMutation = useMutation({
    mutationFn: (input: UpdateTargetsInput) => mealsApi.updateTargets(input),
    onSuccess: (updated) => {
      queryClient.setQueryData(['currentUser', person.name], updated);
      void queryClient.invalidateQueries({ queryKey: ['meals'] });
      setSavedNotice(true);
    },
  });

  const normalizedProfile = profileText.trim() || null;
  const isDirty =
    targets.targetCalories !== person.targetCalories ||
    targets.targetProtein !== person.targetProtein ||
    targets.targetCarbs !== person.targetCarbs ||
    normalizedProfile !== (person.macroProfile ?? null);

  const handleRecommend = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = profileText.trim();
    if (!trimmed || recommendMutation.isPending) return;
    recommendMutation.mutate(trimmed);
  };

  const errorMessage =
    recommendMutation.error?.message ?? saveMutation.error?.message;

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={3}>
          <Box>
            <Typography variant="h6">Daily Macro Targets</Typography>
            <Typography variant="body2" color="text.secondary">
              Adjust targets manually or let the assistant estimate them from
              your goals.
            </Typography>
          </Box>

          <form onSubmit={handleRecommend}>
            <Stack spacing={1.5}>
              <TextField
                fullWidth
                multiline
                minRows={2}
                value={profileText}
                onChange={(e) => setProfileText(e.target.value)}
                disabled={recommendMutation.isPending}
                placeholder="Tell me about yourself (age, weight, activity level, goals)..."
              />
              <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
                <Button
                  type="submit"
                  variant="outlined"
                  disabled={!profileText.trim() || recommendMutation.isPending}
                  startIcon={
                    recommendMutation.isPending ? (
                      <CircularProgress size={16} />
                    ) : (
                      <AutoAwesomeIcon />
                    )
                  }
                >
                  {recommendMutation.isPending
                    ? 'Calculating...'
                    : 'Suggest Targets'}
                </Button>
              </Stack>
            </Stack>
          </form>

          {rationale && <Alert severity="info">{rationale}</Alert>}

          <Divider />

          <Stack spacing={2.5}>
            {SLIDER_CONFIGS.map((cfg) => (
              <Box key={cfg.key}>
                <Stack
                  direction="row"
                  sx={{ justifyContent: 'space-between', mb: 0.5 }}
                >
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {cfg.label}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {targets[cfg.key]} {cfg.unit}
                  </Typography>
                </Stack>
                <Slider
                  value={targets[cfg.key]}
                  min={cfg.min}
                  max={cfg.max}
                  step={cfg.step}
                  color={cfg.color}
                  valueLabelDisplay="auto"
                  aria-label={cfg.label}
                  onChange={(_, value) => {
                    if (typeof value === 'number') {
                      setTargets((prev) => ({ ...prev, [cfg.key]: value }));
                      setSavedNotice(false);
                    }
                  }}
                />
              </Box>
            ))}
          </Stack>

          {errorMessage && <Alert severity="error">{errorMessage}</Alert>}
          {savedNotice && <Alert severity="success">Targets saved.</Alert>}

          <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
            <Button
              variant="contained"
              disabled={!isDirty || saveMutation.isPending}
              onClick={() =>
                saveMutation.mutate({
                  ...targets,
                  macroProfile: normalizedProfile,
                })
              }
            >
              {saveMutation.isPending ? 'Saving...' : 'Save'}
            </Button>
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}

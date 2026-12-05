'use client';

import {
  NUTRIENT_DEFINITIONS,
  NUTRIENT_KEYS,
  NUTRIENT_STATES,
  nutrientStatesEqual,
  nutrientValuesEqual,
  pickTargets,
  targetedNutrientKeys,
  toTargetFields,
  type NutrientState,
  type NutrientStates,
  type NutrientTargets,
  type PersonSummary,
  type UpdateNutrientSettingsInput,
} from '@branz/contracts';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type SubmitEventHandler } from 'react';
import { NutrientEditor } from '@/components/NutrientEditor';
import { gemini } from '@/lib/ai/gemini';
import { useAiAvailability } from '@/lib/ai/useAiAvailability';
import { storageKeys } from '@/lib/storage/query-keys';
import { useStorageAdapter } from '@/lib/storage/storage-context';

const STATE_LABELS: Record<NutrientState, string> = {
  targeted: 'Targeted',
  secondary: 'Secondary',
  hidden: 'Hidden',
};

interface NutrientSettingsEditorProps {
  person: PersonSummary;
}

export function NutrientSettingsEditor({
  person,
}: NutrientSettingsEditorProps) {
  const queryClient = useQueryClient();
  const storage = useStorageAdapter();
  const { reason: aiDisabledReason } = useAiAvailability();
  const [targets, setTargets] = useState<NutrientTargets>(() =>
    pickTargets(person),
  );
  const [states, setStates] = useState<NutrientStates>(person.nutrientStates);
  const [profileText, setProfileText] = useState(person.nutritionProfile ?? '');
  const [rationale, setRationale] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const recommendMutation = useMutation({
    mutationFn: async (text: string) => {
      const nutrients = [...targetedNutrientKeys(states)];
      const response = await gemini.recommendTargets({
        profileText: text,
        nutrients,
      });
      const updated = await storage.updateNutritionProfile(person.id, text);
      queryClient.setQueryData(storageKeys.person(person.name), updated);
      return response;
    },
    onSuccess: (res) => {
      setTargets((current) => ({ ...current, ...res.targets }));
      setRationale(res.rationale);
      setSavedNotice(false);
    },
  });

  const saveMutation = useMutation({
    mutationFn: (input: UpdateNutrientSettingsInput) =>
      storage.updateNutrientSettings(person.id, input),
    onSuccess: (updated) => {
      queryClient.setQueryData(storageKeys.person(person.name), updated);
      void queryClient.invalidateQueries({
        queryKey: storageKeys.allMeals,
      });
      setSavedNotice(true);
    },
  });

  const savedTargets = pickTargets(person);
  const targetedKeys = targetedNutrientKeys(states);
  const normalizedProfile = profileText.trim() || null;
  const isDirty =
    !nutrientValuesEqual(targets, savedTargets) ||
    !nutrientStatesEqual(states, person.nutrientStates) ||
    normalizedProfile !== (person.nutritionProfile ?? null);

  const handleRecommend = () => {
    const trimmed = profileText.trim();
    if (!trimmed || targetedKeys.length === 0 || recommendMutation.isPending) {
      return;
    }
    recommendMutation.mutate(trimmed);
  };

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = (event) => {
    event.preventDefault();
    if (!isDirty || saveMutation.isPending) return;
    saveMutation.mutate({
      ...toTargetFields(targets),
      nutrientStates: states,
      nutritionProfile: normalizedProfile,
    });
  };

  const errorMessage =
    recommendMutation.error?.message ?? saveMutation.error?.message;

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack component="form" onSubmit={handleSubmit} spacing={3}>
          <Box>
            <Typography variant="h6">Nutrients</Typography>
            <Typography variant="body2" color="text.secondary">
              Targeted nutrients show progress against a goal. Secondary
              nutrients are tracked without one. Hidden nutrients are not shown.
            </Typography>
          </Box>

          <Stack spacing={1.5}>
            {NUTRIENT_KEYS.map((key) => (
              <Stack
                key={key}
                direction="row"
                spacing={2}
                sx={{ alignItems: 'center', justifyContent: 'space-between' }}
              >
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {NUTRIENT_DEFINITIONS[key].label}
                </Typography>
                <ToggleButtonGroup
                  size="small"
                  exclusive
                  aria-label={`${NUTRIENT_DEFINITIONS[key].label} state`}
                  value={states[key]}
                  onChange={(_, next: NutrientState | null) => {
                    if (!next) return;
                    setStates((current) => ({ ...current, [key]: next }));
                    setSavedNotice(false);
                  }}
                >
                  {NUTRIENT_STATES.map((state) => (
                    <ToggleButton key={state} value={state}>
                      {STATE_LABELS[state]}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
              </Stack>
            ))}
          </Stack>

          <NutrientEditor
            nutrientKeys={targetedKeys}
            nutrients={targets}
            prompt={profileText}
            promptPlaceholder="Tell me about yourself (age, weight, activity level, goals)..."
            submitLabel="Suggest Targets"
            isSubmitting={recommendMutation.isPending}
            submitDisabled={targetedKeys.length === 0}
            aiDisabledReason={aiDisabledReason}
            rationale={rationale}
            error={errorMessage}
            onNutrientsChange={(next) => {
              setTargets(next);
              setSavedNotice(false);
            }}
            onPromptChange={setProfileText}
            onSubmitPrompt={handleRecommend}
          />

          {savedNotice && (
            <Alert severity="success">Nutrient settings saved.</Alert>
          )}

          <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
            <Button
              type="submit"
              variant="contained"
              disabled={!isDirty || saveMutation.isPending}
            >
              {saveMutation.isPending ? 'Saving...' : 'Save'}
            </Button>
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}

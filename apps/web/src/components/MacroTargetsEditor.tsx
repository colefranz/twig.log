'use client';

import type {
  MacroTotals,
  PersonSummary,
  UpdateTargetsInput,
} from '@branz/contracts';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Stack,
  Typography,
} from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type SubmitEventHandler } from 'react';
import { MacroEditor } from '@/components/MacroEditor';
import { gemini } from '@/lib/ai/gemini';
import { useAiAvailability } from '@/lib/ai/useAiAvailability';
import { storageKeys } from '@/lib/storage/query-keys';
import { useStorageAdapter } from '@/lib/storage/storage-context';

interface MacroTargetsEditorProps {
  person: PersonSummary;
}

function toMacroTotals(person: PersonSummary): MacroTotals {
  return {
    calories: person.targetCalories,
    protein: person.targetProtein,
    carbs: person.targetCarbs,
  };
}

export function MacroTargetsEditor({ person }: MacroTargetsEditorProps) {
  const queryClient = useQueryClient();
  const storage = useStorageAdapter();
  const { reason: aiDisabledReason } = useAiAvailability();
  const [targets, setTargets] = useState<MacroTotals>(toMacroTotals(person));
  const [profileText, setProfileText] = useState(person.macroProfile ?? '');
  const [rationale, setRationale] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const recommendMutation = useMutation({
    mutationFn: async (text: string) => {
      const response = await gemini.recommendTargets({ profileText: text });
      const updated = await storage.updateMacroProfile(person.id, text);
      queryClient.setQueryData(storageKeys.person(person.name), updated);
      return response;
    },
    onSuccess: (res) => {
      setTargets({
        calories: res.targetCalories,
        protein: res.targetProtein,
        carbs: res.targetCarbs,
      });
      setRationale(res.rationale);
      setSavedNotice(false);
    },
  });

  const saveMutation = useMutation({
    mutationFn: (input: UpdateTargetsInput) =>
      storage.updateTargets(person.id, input),
    onSuccess: (updated) => {
      queryClient.setQueryData(storageKeys.person(person.name), updated);
      void queryClient.invalidateQueries({
        queryKey: storageKeys.allMeals,
      });
      setSavedNotice(true);
    },
  });

  const savedTargets = toMacroTotals(person);
  const normalizedProfile = profileText.trim() || null;
  const isDirty =
    targets.calories !== savedTargets.calories ||
    targets.protein !== savedTargets.protein ||
    targets.carbs !== savedTargets.carbs ||
    normalizedProfile !== (person.macroProfile ?? null);

  const handleRecommend = () => {
    const trimmed = profileText.trim();
    if (!trimmed || recommendMutation.isPending) return;
    recommendMutation.mutate(trimmed);
  };

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = (event) => {
    event.preventDefault();
    if (!isDirty || saveMutation.isPending) return;
    saveMutation.mutate({
      targetCalories: targets.calories,
      targetProtein: targets.protein,
      targetCarbs: targets.carbs,
      macroProfile: normalizedProfile,
    });
  };

  const errorMessage =
    recommendMutation.error?.message ?? saveMutation.error?.message;

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack component="form" onSubmit={handleSubmit} spacing={3}>
          <Box>
            <Typography variant="h6">Daily Macro Targets</Typography>
            <Typography variant="body2" color="text.secondary">
              Adjust targets manually or let the assistant estimate them from
              your goals.
            </Typography>
          </Box>

          <MacroEditor
            macros={targets}
            prompt={profileText}
            promptPlaceholder="Tell me about yourself (age, weight, activity level, goals)..."
            submitLabel="Suggest Targets"
            isSubmitting={recommendMutation.isPending}
            aiDisabledReason={aiDisabledReason}
            rationale={rationale}
            error={errorMessage}
            onMacrosChange={(next) => {
              setTargets(next);
              setSavedNotice(false);
            }}
            onPromptChange={setProfileText}
            onSubmitPrompt={handleRecommend}
          />

          {savedNotice && <Alert severity="success">Targets saved.</Alert>}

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

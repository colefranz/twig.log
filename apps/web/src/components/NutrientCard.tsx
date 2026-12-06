'use client';

import {
  emptyNutrientValues,
  type NutrientStates,
  type NutrientTargets,
  type NutrientValues,
  type PersonSummary,
} from '@branz/contracts';
import { NutrientEditing } from '@/components/NutrientEditing';
import { NutrientSummary } from '@/components/NutrientSummary';
import { useNutrientSettingsSession } from '@/hooks/useNutrientSettingsSession';

const EMPTY_TOTALS: NutrientValues = emptyNutrientValues();

interface NutrientCardProps {
  person: PersonSummary;
  totals: NutrientValues;
  plannedTotals?: NutrientValues;
  targets: NutrientTargets;
  states: NutrientStates;
}

export function NutrientCard({
  person,
  totals,
  plannedTotals = EMPTY_TOTALS,
  targets,
  states,
}: NutrientCardProps) {
  const session = useNutrientSettingsSession(person);

  if (session.status.isEditing) {
    return (
      <NutrientEditing
        session={session}
        totals={totals}
        plannedTotals={plannedTotals}
      />
    );
  }

  return (
    <NutrientSummary
      person={person}
      totals={totals}
      plannedTotals={plannedTotals}
      targets={targets}
      states={states}
      onBegin={session.begin}
    />
  );
}

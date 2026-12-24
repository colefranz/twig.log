'use client';

import {
  emptyNutrientValues,
  type NutrientStates,
  type NutrientTargets,
  type NutrientValues,
  type PersonSummary,
} from '@branz/contracts';
import { NutrientSummary } from '@/components/NutrientSummary';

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
  return (
    <NutrientSummary
      person={person}
      totals={totals}
      plannedTotals={plannedTotals}
      targets={targets}
      states={states}
    />
  );
}

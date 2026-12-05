'use client';

import {
  NUTRIENT_KEYS,
  visibleNutrientKeys,
  type NutrientKey,
  type NutrientStates,
} from '@branz/contracts';
import { createContext, useContext, useMemo, type ReactNode } from 'react';

const NutrientVisibilityContext =
  createContext<readonly NutrientKey[]>(NUTRIENT_KEYS);

interface NutrientVisibilityProviderProps {
  states: NutrientStates;
  children: ReactNode;
}

export function NutrientVisibilityProvider({
  states,
  children,
}: NutrientVisibilityProviderProps) {
  const keys = useMemo(() => visibleNutrientKeys(states), [states]);

  return (
    <NutrientVisibilityContext.Provider value={keys}>
      {children}
    </NutrientVisibilityContext.Provider>
  );
}

export function useVisibleNutrientKeys(): readonly NutrientKey[] {
  return useContext(NutrientVisibilityContext);
}

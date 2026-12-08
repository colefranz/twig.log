export const storageKeys = {
  people: ['people'] as const,
  person: (name: string | null | undefined) => ['person', name] as const,
  allMeals: ['meals'] as const,
  meals: (personId: string | null | undefined, date: string) =>
    ['meals', personId, date] as const,
  logEntries: (personId: string | null | undefined, from: string, to: string) =>
    ['logEntries', personId, from, to] as const,
  catalog: (personId: string | null | undefined) =>
    ['catalog', personId] as const,
  catalogChips: (personId: string | null | undefined) =>
    ['catalogChips', personId] as const,
};

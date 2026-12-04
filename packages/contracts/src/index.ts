import { z } from 'zod';

export const dateParamSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');

export const macroTotalsSchema = z.object({
  calories: z.number().int().default(0),
  protein: z.number().int().default(0),
  carbs: z.number().int().default(0),
});
export type MacroTotals = z.infer<typeof macroTotalsSchema>;

export const macroEntrySchema = z.object({
  name: z.string().trim().min(1).max(200),
  calories: z.number().int().min(0).max(6000).default(0),
  protein: z.number().int().min(0).max(500).default(0),
  carbs: z.number().int().min(0).max(800).default(0),
});
export type MacroEntryInput = z.infer<typeof macroEntrySchema>;

export const logEntryStatusSchema = z.enum(['eaten', 'planned']);
export type LogEntryStatus = z.infer<typeof logEntryStatusSchema>;

export const logEntrySchema = z.object({
  id: z.string().uuid(),
  personId: z.string().uuid(),
  loggedDate: dateParamSchema,
  loggedAt: z.iso.datetime(),
  name: z.string(),
  calories: z.number().int().default(0),
  protein: z.number().int().default(0),
  carbs: z.number().int().default(0),
  status: logEntryStatusSchema.default('eaten'),
  createdAt: z.string(),
});
export type LogEntry = z.infer<typeof logEntrySchema>;

export const updateLogEntrySchema = macroEntrySchema.extend({
  loggedAt: z.iso.datetime().optional(),
  status: logEntryStatusSchema.optional(),
});
export type UpdateLogEntryInput = z.infer<typeof updateLogEntrySchema>;

export const createLogEntrySchema = macroEntrySchema.extend({
  date: dateParamSchema,
  loggedAt: z.iso.datetime().optional(),
  status: logEntryStatusSchema.optional(),
});
export type CreateLogEntryInput = z.infer<typeof createLogEntrySchema>;

export const dailyMealsResponseSchema = z.object({
  entries: z.array(logEntrySchema),
  plannedEntries: z.array(logEntrySchema),
  totals: macroTotalsSchema,
  plannedTotals: macroTotalsSchema,
  targets: macroTotalsSchema,
});
export type DailyMealsResponse = z.infer<typeof dailyMealsResponseSchema>;

export const imageAttachmentSchema = z.object({
  data: z.string().min(1),
  mimeType: z.string().regex(/^image\//),
});
export type ImageAttachment = z.infer<typeof imageAttachmentSchema>;

export const parseMealsSchema = z
  .object({
    date: dateParamSchema,
    rawText: z.string().trim().max(2000).optional().default(''),
    images: z.array(imageAttachmentSchema).max(5).optional().default([]),
    catalogItemIds: z.array(z.string().uuid()).max(5).optional().default([]),
  })
  .refine(
    (v) =>
      v.rawText.length > 0 ||
      v.images.length > 0 ||
      v.catalogItemIds.length > 0,
    { message: 'Provide text, images, catalog items, or a combination' },
  );
export type ParseMealsInput = z.infer<typeof parseMealsSchema>;

export const suggestMealsSchema = z.object({
  date: dateParamSchema,
});
export type SuggestMealsInput = z.infer<typeof suggestMealsSchema>;

export const mealSuggestionSchema = z.object({
  name: z.string(),
  description: z.string(),
  calories: z.number().int(),
  protein: z.number().int(),
  carbs: z.number().int(),
});
export type MealSuggestion = z.infer<typeof mealSuggestionSchema>;

export const suggestionsResponseSchema = z.object({
  suggestions: z.array(mealSuggestionSchema),
});
export type SuggestionsResponse = z.infer<typeof suggestionsResponseSchema>;

export const createPersonSchema = z.object({
  name: z.string().trim().min(1).max(60),
});
export type CreatePersonInput = z.infer<typeof createPersonSchema>;

export const personSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  targetCalories: z.number().int().default(0),
  targetProtein: z.number().int().default(0),
  targetCarbs: z.number().int().default(0),
  macroProfile: z.string().nullable(),
});
export type PersonSummary = z.infer<typeof personSchema>;

export const updateTargetsSchema = z.object({
  targetCalories: z.number().int().min(800).max(6000),
  targetProtein: z.number().int().min(20).max(500),
  targetCarbs: z.number().int().min(0).max(800),
  macroProfile: z.string().trim().max(2000).nullable().optional(),
});
export type UpdateTargetsInput = z.infer<typeof updateTargetsSchema>;

export const recommendTargetsSchema = z.object({
  profileText: z.string().trim().min(1).max(2000),
});
export type RecommendTargetsInput = z.infer<typeof recommendTargetsSchema>;

export const recommendedTargetsResponseSchema = z.object({
  targetCalories: z.number().int(),
  targetProtein: z.number().int(),
  targetCarbs: z.number().int(),
  rationale: z.string(),
});
export type RecommendedTargetsResponse = z.infer<
  typeof recommendedTargetsResponseSchema
>;

export const recalculateMacrosSchema = z.object({
  item: macroEntrySchema,
  description: z.string().trim().min(1).max(2000),
});
export type RecalculateMacrosInput = z.infer<typeof recalculateMacrosSchema>;

export const recalculatedMacrosResponseSchema = z.object({
  macros: macroTotalsSchema,
  rationale: z.string(),
});
export type RecalculatedMacrosResponse = z.infer<
  typeof recalculatedMacrosResponseSchema
>;

export const catalogItemSchema = z.object({
  id: z.string().uuid(),
  personId: z.string().uuid(),
  name: z.string(),
  calories: z.number().int().default(0),
  protein: z.number().int().default(0),
  carbs: z.number().int().default(0),
  isFavorite: z.boolean(),
  logCount: z.number().int(),
  lastLoggedAt: z.string(),
});
export type CatalogItem = z.infer<typeof catalogItemSchema>;

export const updateCatalogItemSchema = macroEntrySchema;
export type UpdateCatalogItemInput = z.infer<typeof updateCatalogItemSchema>;

export const createCatalogItemSchema = macroEntrySchema;
export type CreateCatalogItemInput = z.infer<typeof createCatalogItemSchema>;

export const quickLogCatalogItemsSchema = z.object({
  catalogItemIds: z.array(z.string().uuid()).min(1),
  date: dateParamSchema,
  status: logEntryStatusSchema.optional(),
});
export type QuickLogCatalogItemsInput = z.infer<
  typeof quickLogCatalogItemsSchema
>;

export const toggleFavoriteSchema = z.object({
  isFavorite: z.boolean(),
});
export type ToggleFavoriteInput = z.infer<typeof toggleFavoriteSchema>;

export const mealParseRequestSchema = z
  .object({
    rawText: z.string().trim().max(2000).optional().default(''),
    images: z.array(imageAttachmentSchema).max(5).optional().default([]),
    attachedFoods: z.array(macroEntrySchema).max(5).optional().default([]),
    isPlanned: z.boolean().optional(),
  })
  .refine(
    (v) =>
      v.rawText.length > 0 || v.images.length > 0 || v.attachedFoods.length > 0,
    { message: 'Provide text, images, attached foods, or a combination' },
  );
export type MealParseRequest = z.infer<typeof mealParseRequestSchema>;

export const mealSuggestionRequestSchema = z.object({
  entries: z
    .array(
      z.object({
        name: z.string(),
        calories: z.number().int(),
        protein: z.number().int(),
        carbs: z.number().int(),
      }),
    )
    .max(200),
  remaining: macroTotalsSchema,
});
export type MealSuggestionRequest = z.infer<typeof mealSuggestionRequestSchema>;

export const storedLogEntrySchema = logEntrySchema.extend({
  loggedAt: z.iso.datetime().optional(),
  updatedAt: z.string(),
  deletedAt: z.string().nullable().default(null),
});
export type StoredLogEntry = z.infer<typeof storedLogEntrySchema>;

export const storedCatalogItemSchema = catalogItemSchema.extend({
  normalizedName: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  deletedAt: z.string().nullable().default(null),
});
export type StoredCatalogItem = z.infer<typeof storedCatalogItemSchema>;

export const storedPersonSchema = personSchema.extend({
  nameKey: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  deletedAt: z.string().nullable().default(null),
});
export type StoredPerson = z.infer<typeof storedPersonSchema>;

export const STORAGE_SNAPSHOT_VERSION = 1;

export const storageSnapshotSchema = z.object({
  version: z.literal(STORAGE_SNAPSHOT_VERSION),
  exportedAt: z.string(),
  people: z.array(storedPersonSchema),
  logEntries: z.array(storedLogEntrySchema),
  catalogItems: z.array(storedCatalogItemSchema),
});
export type StorageSnapshot = z.infer<typeof storageSnapshotSchema>;

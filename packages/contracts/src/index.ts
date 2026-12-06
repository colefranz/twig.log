import { z } from 'zod';
import {
  defaultNutrientStates,
  nutrientKeySchema,
  nutrientOrderSchema,
  nutrientShape,
  nutrientStatesShape,
  nutrientStateSchema,
  nutrientTargetShape,
} from './nutrients.js';

export * from './nutrients.js';

export const dateParamSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');

export const nutrientValuesSchema = z.object(
  nutrientShape({ defaultZero: true }),
);

export const nutrientTargetsSchema = z.object(
  nutrientShape({ defaultZero: true }),
);

export const nutrientStatesSchema = z
  .object(nutrientStatesShape())
  .default(defaultNutrientStates);

export const nutrientEntrySchema = z.object({
  name: z.string().trim().min(1).max(200),
  ...nutrientShape({ bounds: 'entry', defaultZero: true }),
});
export type NutrientEntryInput = z.infer<typeof nutrientEntrySchema>;

export const logEntryStatusSchema = z.enum(['eaten', 'planned']);
export type LogEntryStatus = z.infer<typeof logEntryStatusSchema>;

export const logEntrySchema = z.object({
  id: z.string().uuid(),
  personId: z.string().uuid(),
  loggedDate: dateParamSchema,
  loggedAt: z.iso.datetime(),
  name: z.string(),
  ...nutrientShape({ defaultZero: true }),
  status: logEntryStatusSchema.default('eaten'),
  createdAt: z.string(),
});
export type LogEntry = z.infer<typeof logEntrySchema>;

export const updateLogEntrySchema = nutrientEntrySchema.extend({
  loggedAt: z.iso.datetime().optional(),
  status: logEntryStatusSchema.optional(),
});
export type UpdateLogEntryInput = z.infer<typeof updateLogEntrySchema>;

export const createLogEntrySchema = nutrientEntrySchema.extend({
  date: dateParamSchema,
  loggedAt: z.iso.datetime().optional(),
  status: logEntryStatusSchema.optional(),
});
export type CreateLogEntryInput = z.infer<typeof createLogEntrySchema>;

export const dailyMealsResponseSchema = z.object({
  entries: z.array(logEntrySchema),
  plannedEntries: z.array(logEntrySchema),
  totals: nutrientValuesSchema,
  plannedTotals: nutrientValuesSchema,
  targets: nutrientTargetsSchema,
  nutrientStates: nutrientStatesSchema,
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
  ...nutrientShape(),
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

export const updatePersonSchema = z.object({
  name: createPersonSchema.shape.name,
});
export type UpdatePersonInput = z.infer<typeof updatePersonSchema>;

export const personSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  ...nutrientTargetShape({ defaultZero: true }),
  nutrientStates: nutrientStatesSchema,
  nutrientOrder: nutrientOrderSchema,
  nutritionProfile: z.string().nullable(),
});
export type PersonSummary = z.infer<typeof personSchema>;

export const updateNutrientSettingsSchema = z.object({
  ...nutrientTargetShape(),
  nutrientStates: z
    .partialRecord(nutrientKeySchema, nutrientStateSchema)
    .optional(),
  nutrientOrder: nutrientOrderSchema.optional(),
  nutritionProfile: z.string().trim().max(2000).nullable().optional(),
});
export type UpdateNutrientSettingsInput = z.infer<
  typeof updateNutrientSettingsSchema
>;

export const recommendTargetsSchema = z.object({
  profileText: z.string().trim().min(1).max(2000),
  nutrients: z.array(nutrientKeySchema).min(1),
});
export type RecommendTargetsInput = z.infer<typeof recommendTargetsSchema>;

export const recommendedTargetsResponseSchema = z.object({
  targets: z.partialRecord(nutrientKeySchema, z.number().int().min(0)),
  rationale: z.string(),
});
export type RecommendedTargetsResponse = z.infer<
  typeof recommendedTargetsResponseSchema
>;

export const recalculateNutrientsSchema = z.object({
  item: nutrientEntrySchema,
  description: z.string().trim().min(1).max(2000),
});
export type RecalculateNutrientsInput = z.infer<
  typeof recalculateNutrientsSchema
>;

export const recalculatedNutrientsResponseSchema = z.object({
  nutrients: nutrientValuesSchema,
  rationale: z.string(),
});
export type RecalculatedNutrientsResponse = z.infer<
  typeof recalculatedNutrientsResponseSchema
>;

export const catalogItemSchema = z.object({
  id: z.string().uuid(),
  personId: z.string().uuid(),
  name: z.string(),
  ...nutrientShape({ defaultZero: true }),
  isFavorite: z.boolean(),
  logCount: z.number().int(),
  lastLoggedAt: z.string(),
});
export type CatalogItem = z.infer<typeof catalogItemSchema>;

export const updateCatalogItemSchema = nutrientEntrySchema;
export type UpdateCatalogItemInput = z.infer<typeof updateCatalogItemSchema>;

export const createCatalogItemSchema = nutrientEntrySchema;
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
    attachedFoods: z.array(nutrientEntrySchema).max(5).optional().default([]),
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
        ...nutrientShape(),
      }),
    )
    .max(200),
  remaining: z.partialRecord(nutrientKeySchema, z.number().int()),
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

function normalizeLegacyPerson(value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return value;
  }

  const record = value as Record<string, unknown>;
  if ('nutritionProfile' in record || !('macroProfile' in record)) {
    return record;
  }

  const { macroProfile, ...rest } = record;

  return { ...rest, nutritionProfile: macroProfile };
}

export const storedPersonSchema = z.preprocess(
  normalizeLegacyPerson,
  z.object({
    ...personSchema.shape,
    nameKey: z.string(),
    createdAt: z.string(),
    updatedAt: z.string(),
    deletedAt: z.string().nullable().default(null),
  }),
);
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

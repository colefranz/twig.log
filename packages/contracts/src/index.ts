import { z } from 'zod';

export const createOrderSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().min(1).max(20),
});
export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const orderSchema = createOrderSchema.extend({
  id: z.string(),
  status: z.enum(['pending', 'paid', 'shipped']),
});
export type Order = z.infer<typeof orderSchema>;

export const dateParamSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');

export const macroTotalsSchema = z.object({
  calories: z.number().int(),
  protein: z.number().int(),
  carbs: z.number().int(),
});
export type MacroTotals = z.infer<typeof macroTotalsSchema>;

export const mealEntrySchema = z.object({
  id: z.string().uuid(),
  personId: z.string().uuid(),
  loggedDate: dateParamSchema,
  name: z.string(),
  calories: z.number().int(),
  protein: z.number().int(),
  carbs: z.number().int(),
  createdAt: z.string(),
});
export type MealEntry = z.infer<typeof mealEntrySchema>;

export const dailyMealsResponseSchema = z.object({
  entries: z.array(mealEntrySchema),
  totals: macroTotalsSchema,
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
  })
  .refine((v) => v.rawText.length > 0 || v.images.length > 0, {
    message: 'Provide text, images, or both',
  });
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

export const createRecipeSchema = z.object({
  name: z.string().trim().min(1).max(120),
  ingredients: z.string().trim().min(1).max(2000),
});
export type CreateRecipeInput = z.infer<typeof createRecipeSchema>;

export const recipeSchema = createRecipeSchema.extend({
  id: z.string().uuid(),
  personId: z.string().uuid(),
});
export type Recipe = z.infer<typeof recipeSchema>;

export const createPersonSchema = z.object({
  name: z.string().trim().min(1).max(60),
});
export type CreatePersonInput = z.infer<typeof createPersonSchema>;

export const personSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  targetCalories: z.number().int(),
  targetProtein: z.number().int(),
  targetCarbs: z.number().int(),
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

export const updateRecipeSchema = createRecipeSchema;
export type UpdateRecipeInput = z.infer<typeof updateRecipeSchema>;

export const foodItemSchema = z.object({
  id: z.string().uuid(),
  personId: z.string().uuid(),
  name: z.string(),
  calories: z.number().int(),
  protein: z.number().int(),
  carbs: z.number().int(),
  isFavorite: z.boolean(),
  logCount: z.number().int(),
  lastLoggedAt: z.string(),
});
export type FoodItem = z.infer<typeof foodItemSchema>;

export const quickLogFoodItemSchema = z.object({
  foodItemId: z.string().uuid(),
  date: dateParamSchema,
});
export type QuickLogFoodItemInput = z.infer<typeof quickLogFoodItemSchema>;

export const toggleFavoriteSchema = z.object({
  isFavorite: z.boolean(),
});
export type ToggleFavoriteInput = z.infer<typeof toggleFavoriteSchema>;

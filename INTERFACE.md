# UI Interface Summary

Next.js App Router frontend in `apps/web/src/app` using MUI, TanStack Query, and a shared API client ([meals-api.ts](file:///home/cole/calories/apps/web/src/lib/meals-api.ts)) backed by `@branz/contracts`.

## Routes

### `/` — Daily Tracker ([page.tsx](file:///home/cole/calories/apps/web/src/app/page.tsx))

Primary daily logging view, guarded by `useActiveUser()` (redirects to `/sign-in` when unauthenticated).

- **Top Bar**: Displays active user, **Logout** button, and overflow menu with **Delete user** (confirmation dialog).
- **Date Navigator** ([DateNavigatorHeader.tsx](file:///home/cole/calories/apps/web/src/components/DateNavigatorHeader.tsx)): Step between dates (`YYYY-MM-DD`, defaults to today).
- **Quick Log Input** ([QuickLogInput.tsx](file:///home/cole/calories/apps/web/src/components/QuickLogInput.tsx)): Plain-text food input parsed by Gemini (`POST /api/meals/parse`) into structured meal entries.
- **Quick-Add Chips** ([QuickAddChips.tsx](file:///home/cole/calories/apps/web/src/components/QuickAddChips.tsx)): Up to 8 one-click chips prioritized by favorites, frequency, and recency (`GET /api/food-items/chips`). Clicking logs immediately (`POST /api/meals/quick-log`) without an LLM call. Includes a **Catalog** link to `/catalog`.
- **Macro Summary** ([MacroSummaryCard.tsx](file:///home/cole/calories/apps/web/src/components/MacroSummaryCard.tsx)): Progress bars for Calories, Protein, and Carbs against daily targets, with a settings gear icon linking to `/preferences`.
- **Daily Meal Log** ([DailyMealLog.tsx](file:///home/cole/calories/apps/web/src/components/DailyMealLog.tsx)): List of logged entries for the selected date with per-item delete.
- **Meal Suggestions** ([MealSuggestionsPanel.tsx](file:///home/cole/calories/apps/web/src/components/MealSuggestionsPanel.tsx)): On-demand Gemini meal ideas (`POST /api/meals/suggest`) based on remaining daily macros.

### `/preferences` — User Preferences ([page.tsx](file:///home/cole/calories/apps/web/src/app/preferences/page.tsx))

General user controls page with a back link to `/`.

- **Daily Macro Targets** ([MacroTargetsEditor.tsx](file:///home/cole/calories/apps/web/src/components/MacroTargetsEditor.tsx)):
  - AI target assistant input (`POST /api/users/me/targets/recommend`) that auto-fills from and saves `Person.macroProfile`, then sets the sliders without auto-saving.
  - Manual sliders for Calories (`800–6000`), Protein (`20–500`), and Carbs (`0–800`) with an explicit **Save** button (`PATCH /api/users/me/targets`).
- **Saved Recipes** ([RecipesManager.tsx](file:///home/cole/calories/apps/web/src/components/RecipesManager.tsx)): Create, edit, and delete custom `Recipe` definitions (`GET/POST /api/recipes`, `PATCH/DELETE /api/recipes/:id`) used as LLM context when parsing meals.

### `/catalog` — Food Catalog ([page.tsx](file:///home/cole/calories/apps/web/src/app/catalog/page.tsx))

Read-only list of canonical `FoodItem`s elevated from logged meals (`GET /api/food-items`), showing locked-in macros and log counts. Users can star/unstar items (`PATCH /api/food-items/:id/favorite`) to pin them to Quick-Add Chips.

### `/sign-in` — User Selection ([page.tsx](file:///home/cole/calories/apps/web/src/app/sign-in/page.tsx))

Household user picker and new-user creation (`GET/POST /api/users`), storing the active username in local storage (`x-user-name` header).

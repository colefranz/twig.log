# UI Interface Summary

Next.js App Router frontend in `apps/web/src/app` using MUI, TanStack Query, and a shared API client ([meals-api.ts](./calories/apps/web/src/lib/meals-api.ts)) backed by `@branz/contracts`.

## Routes

### `/` — Daily Tracker ([page.tsx](./calories/apps/web/src/app/page.tsx))

Primary daily logging view, guarded by `useActiveUser()` (redirects to `/sign-in` when unauthenticated). Shared navigation and active-user identity live in the app shell.

- **Date Navigator** ([DateNavigatorHeader.tsx](./calories/apps/web/src/components/DateNavigatorHeader.tsx)): Step between dates (`YYYY-MM-DD`, defaults to today).
- **Quick Log Input** ([QuickLogInput.tsx](./calories/apps/web/src/components/QuickLogInput.tsx)): Plain-text food input with staged catalog chips and photo attachments, parsed by Gemini (`POST /api/meals/parse`) into structured meal entries. While typing, a popover below the input always shows catalog items with a word starting with the word at the caret (or a hint to keep typing); clicking or Enter stages the item as an attachment and removes the typed word.
- **Quick-Add Chips** ([QuickAddChips.tsx](./calories/apps/web/src/components/QuickAddChips.tsx)): Up to 8 chips prioritized by favorites, frequency, and recency (`GET /api/catalog-items/chips`). Clicking stages the chip on the input instead of logging it. Sending with only chips logs them directly (`POST /api/meals/quick-log`, no LLM call); sending with text or photos passes the chips to Gemini as known foods.
- **Macro Summary** ([MacroSummaryCard.tsx](./calories/apps/web/src/components/MacroSummaryCard.tsx)): Progress bars for Calories, Protein, and Carbs against daily targets, with a settings gear icon linking to `/account`.
- **Daily Meal Log** ([DailyMealLog.tsx](./calories/apps/web/src/components/DailyMealLog.tsx)): List of logged entries for the selected date with per-item edit and delete. Editing opens the **Food Editor Sheet** (`PATCH /api/meals/:id`) with **Log as new item** (`POST /api/meals`).
- **Meal Suggestions** ([MealSuggestionsPanel.tsx](./calories/apps/web/src/components/MealSuggestionsPanel.tsx)): On-demand Gemini meal ideas (`POST /api/meals/suggest`) based on remaining daily macros.

### `/account` — Account ([page.tsx](./calories/apps/web/src/app/account/page.tsx))

Active-user identity page: the signed-in name, a **Logout** button, and a **Delete user** confirmation flow (all cleared via `useActiveUser`). Contains the macro targets editor below.

- **Daily Macro Targets** ([MacroTargetsEditor.tsx](./calories/apps/web/src/components/MacroTargetsEditor.tsx)):
  - AI target assistant input (`POST /api/users/me/targets/recommend`) that auto-fills from and saves `Person.macroProfile`, then sets the sliders without auto-saving.
  - Manual numeric inputs with mirrored `-10/-50/-100` and `+10/+50/+100` tap buttons, with an explicit **Save** button (`PATCH /api/users/me/targets`).

### Shared Components

- **App Shell** ([AppShell.tsx](./calories/apps/web/src/components/AppShell.tsx)): Persistent `BottomNavigation` on mobile and `Tabs` header on desktop across **Today** (`/`), **Catalog** (`/catalog`), and **Account** (`/account`). The header always shows the active user's name, linking to `/account`; hidden on `/sign-in`.

- **Macro Editor** ([MacroEditor.tsx](./calories/apps/web/src/components/MacroEditor.tsx)): Controlled macro form with a free-text prompt and configurable submit label. Calorie/protein/carb inputs have mirrored `-10/-50/-100` and `+10/+50/+100` tap buttons color-matched to each macro, collapsing to a single adjustment row on small screens. `withScale` adds portion multiplier pills recalculated from a baseline, with the applied multiplier highlighted. Specialized editors supply their own save actions.
- **Food Editor Sheet** ([FoodEditorSheet.tsx](./calories/apps/web/src/components/FoodEditorSheet.tsx)): Shared editable food form rendered in `ResponsiveSheet` with name, macros, and an AI prompt (`POST /api/macros/recalculate`) that revises the numeric fields. Callers supply the primary save action and a secondary label for duplicate/log-anew behavior.

### `/catalog` — Food Catalog ([page.tsx](./calories/apps/web/src/app/catalog/page.tsx))

List of canonical `CatalogItem`s elevated from logged meals (`GET /api/catalog-items`), showing locked-in macros and log counts, with a search bar filtering the list by name. Users can star/unstar items (`PATCH /api/catalog-items/:id/favorite`) to pin them to Quick-Add Chips, or edit name and macros in the **Food Editor Sheet** (`PATCH /api/catalog-items/:id`) with **Save as duplicate** (`POST /api/catalog-items`).

### `/sign-in` — User Selection ([page.tsx](./calories/apps/web/src/app/sign-in/page.tsx))

Household user picker and new-user creation (`GET/POST /api/users`), storing the active username in local storage (`x-user-name` header).

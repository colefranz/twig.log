# UI Interface Summary

Next.js App Router frontend in `apps/web/src/app` using MUI, TanStack Query, and a local-first `StorageAdapter` backed by IndexedDB. AI requests run in the browser with the user's Gemini key.

## Routes

### `/` — Public Landing ([page.tsx](./apps/web/src/app/page.tsx))

Public welcome landing shown to signed-out visitors instead of a redirect, with its static legal footer of **Privacy Policy** and **Terms of Service** links. The page waits for the active user/person to resolve (loading overlay meanwhile) and redirects signed-in visitors to `/home`. The same landing without the redirect gate is served at `/info` (linked from the app-shell **twig.log** brand), so signed-in visitors can revisit it.

- **Welcome** ([PublicLanding.tsx](./apps/web/src/components/PublicLanding.tsx)): Shares the public introduction ([AppIntro.tsx](./apps/web/src/components/AppIntro.tsx)) and explains the AI sparkle, on-device data with an optional GitHub Gist backup, and open source, with a swipeable screenshot carousel ([DemoCarousel.tsx](./apps/web/src/components/DemoCarousel.tsx)). A large **Get started** button (`/sign-in`) sits under the introduction and repeats at the bottom; the legal links close the page in a footer.

### `/home` — Daily Tracker ([page.tsx](./apps/web/src/app/home/page.tsx))

Primary daily logging view, guarded by `useActivePerson()` (signed-out visitors are redirected to `/sign-in`). Shared navigation and active-user identity live in the app shell.

- **Date Navigator** ([DateNavigatorHeader.tsx](./apps/web/src/components/DateNavigatorHeader.tsx)): Step between dates (`YYYY-MM-DD`, defaults to today).
- **Quick Log Input** ([QuickLogInput.tsx](./apps/web/src/components/QuickLogInput.tsx)): Plain text input with removable attached food chips, photo attachments, and a top-right **Planning** toggle. With an online Gemini key, text and photos are parsed into structured entries. In planning mode the border and placeholder change, and every submission path saves to planned items.
- **Catalog Search** ([CatalogSearchList.tsx](./apps/web/src/components/CatalogSearchList.tsx)): A full-width **Search catalog** field directly under the input. Focusing it expands a filterable list of non-favorite catalog items, newest first; choosing one attaches it as a removable chip and collapses the list.
- **Quick-Add Chips** ([QuickAddChips.tsx](./apps/web/src/components/QuickAddChips.tsx)): Favorite chips ordered by recency. Clicking one attaches it to the log input.
- **Manual Logging**: The **Log food manually** action opens the shared food editor and creates a log entry without AI. It remains available offline.
- **Nutrient Summary** ([NutrientSummaryCard.tsx](./apps/web/src/components/NutrientSummaryCard.tsx)): Rows for each visible nutrient. Targeted nutrients show progress bars with vertical lines marking their derived target range; secondary nutrients show their values without a bar; hidden nutrients are omitted. Eaten progress uses each nutrient color while planned intake stacks behind it in the shared `info` accent, and targeted rows read `eaten / target (+planned)`. The bar reserves a 3% tail past the range maximum; the range stays fixed at the same position regardless of intake, with overages filling past the maximum line. Each targeted bar marks the stored target with a star above the bar. Hovering or tapping a targeted nutrient's label or bar opens a tooltip with its stored target and derived range. The edit action opens the same card as a settings editor: the TDEE calculator, nutrient mode reordering, and manual target fields that edit the stored target value.
- **Planned Items** ([PlannedItemsSection.tsx](./apps/web/src/components/PlannedItemsSection.tsx)): Planned entries for the selected date, above the eaten log, each with **Mark as eaten**, edit, and delete. Its empty state offers **Go into planning mode**, which enables the composer toggle, smoothly scrolls to the input, and focuses it.
- **Daily Meal Log** ([DailyMealLog.tsx](./apps/web/src/components/DailyMealLog.tsx)): **Eaten Today** entries grouped by logged hour, titled with the selected date (`MMM DD` within the current year, `YYYY/MM/DD` otherwise) when browsing another day with per-item edit and delete. Editing opens the **Food Editor Sheet** with **Log as new item**.

- **Toasts** ([ToastViewport.tsx](./apps/web/src/components/ToastViewport.tsx)): Generic transient notifications rendered from caller-provided content. Toasts queue and show one at a time, sliding down into view and sliding away when dismissed; they can be closed, swiped, or auto-dismissed. **Logged-item toasts** ([LoggedItemToastContent.tsx](./apps/web/src/components/LoggedItemToastContent.tsx)) present a created log entry styled like the logged row with its name and nutrient values, dismiss after 10 seconds, and include the model's per-item rationale as a footnote for AI-parsed entries.

### `/account` — Account ([page.tsx](./apps/web/src/app/account/page.tsx))

Active-user identity page with **Logout** and **Delete user**.

- **Legal**: Bottom card linking to **Privacy Policy** (`/privacy`) and **Terms of Service** (`/terms`).

- **Gemini API Key** ([GeminiKeyCard.tsx](./apps/web/src/components/GeminiKeyCard.tsx)): Save, reveal, or remove the key used for all AI actions. It is stored with the local data and travels with backups and transfers.
- **Install app** ([InstallGuidance.tsx](./apps/web/src/components/onboarding/InstallGuidance.tsx)): Shown only while running in a browser tab, with platform-specific instructions for adding twig.log to the home screen — a Share → Add to Home Screen cue on iOS, numbered steps elsewhere — then the installed-app handoff ([InstallHandoffSection.tsx](./apps/web/src/components/InstallHandoffSection.tsx)): one-tap **Copy code** writes the compressed snapshot with the Gemini API key to the clipboard, showing the code instead when copying is blocked. In onboarding it renders inside an emphasized outlined box so it draws the eye now that the browser fallback is a plain text action.
- **Backup & Restore** ([BackupCard.tsx](./apps/web/src/components/BackupCard.tsx)): One card with two mutually exclusive accordions, both collapsed until opened.
  - **Automatic backup** ([GistSyncSection.tsx](./apps/web/src/components/GistSyncSection.tsx)): Opt-in backup to an unlisted gist via a pasted GitHub token. Enter the token once: catch-up runs on app start and local changes push automatically. Shows status, **Retry** on failure, **Disconnect**, and an unlisted-gist warning.
  - **Portable file** ([DataBackupSection.tsx](./apps/web/src/components/DataBackupSection.tsx)): Export the local store as a versioned `.json` file or import one after an overwrite confirmation; the file includes the Gemini API key.
- **TDEE Calculator** ([TdeeCalculator.tsx](./apps/web/src/components/TdeeCalculator.tsx)): Metric or imperial inputs for age, sex assigned at birth, height, and weight, plus an activity-level dropdown with approximate daily step counts. Its info button opens a comparison sheet listing the four levels with three everyday lifestyles each. It shows estimated maintenance calories and the derived goal range plus starting macro and fibre ranges; **Apply to targets** writes the center targets into the draft. The same form and summary ([TdeeForm.tsx](./apps/web/src/components/TdeeForm.tsx), [TdeeSummary.tsx](./apps/web/src/components/TdeeSummary.tsx)) appear in onboarding.

### `/catalog` — Food Catalog ([page.tsx](./apps/web/src/app/catalog/page.tsx))

List of local `CatalogItem`s elevated from logged meals, showing locked-in nutrient values and log counts, with search. Users can star/unstar items to pin them to the top of the list, or edit name and nutrient values in the **Food Editor Sheet** with **Save as duplicate**.

### `/trends` — Trends ([page.tsx](./apps/web/src/app/trends/page.tsx))

Historical nutrient trends for the selected window, guarded by `useActivePerson()`.

- **Timeframes**: `7D`, `1M`, `3M`, and `1Y`, defaulting to `7D`, with the active option filled in the primary color and a subtitle such as **Last 7 days**. `7D` and `1M` plot daily totals; `3M` plots 13 weekly buckets and `1Y` plots one bucket per calendar month. Bucket values and the card average divide by the days whose total for that nutrient was nonzero, so untracked days and logged zeros do not drag the numbers down.
- **Trend Cards** ([TrendCard.tsx](./apps/web/src/components/TrendCard.tsx)): One per visible nutrient, in the person's nutrient order, showing **Average** followed by `actual / min–max` for targeted nutrients with the actual emphasized and the range muted, and a color-matched line chart ([TrendChart.tsx](./apps/web/src/components/TrendChart.tsx)) with one bordered dot per point, a y-axis spanning the data and target range plus 10% of the maximum with ticks rounded to a nutrient-aware step, and a shaded target range band with dashed boundary lines. A card without nonzero data for the window shows **No data in this range** in place of the average and chart.
- **Export CSV**: Downloads `twig-log-<person>-<YYYY-MM-DD>.csv` for the selected window, one chronological row per day with the fixed dietician and LLM column set. Target cells keep the single stored target value and stay blank for tracked or hidden nutrients, and that day's eaten meal names are semicolon-joined.

### `/sign-in` — User Selection ([page.tsx](./apps/web/src/app/sign-in/page.tsx))

Local profile picker and new-profile creation, led by **Get started here**. The active profile name is stored in local storage; profile records live in IndexedDB. With no local profiles, the collapsed **Switching devices?** section ([page.tsx](./apps/web/src/app/sign-in/page.tsx)) offers **Restore from clipboard** via [TransferImportSection.tsx](./apps/web/src/components/TransferImportSection.tsx), a GitHub Gist, or portable-file recovery; a restored device signs in automatically when the transfer holds one profile, or shows the restored profiles to pick from. Footer links point to **Privacy Policy** and **Terms of Service**.

### `/privacy` — Privacy Policy ([page.tsx](./apps/web/src/app/privacy/page.tsx))

Public standalone page describing on-device storage, optional GitHub Gist backup, GitHub and Google privacy practices, bring-your-own-key Gemini requests, and GitHub Pages hosting metadata.

### `/terms` — Terms of Service ([page.tsx](./apps/web/src/app/terms/page.tsx))

Public standalone page covering the free as-is service, the absence of medical or dietary advice, user data ownership and backups, and third-party GitHub and Google services.

### `/onboarding` — Guided Setup ([page.tsx](./apps/web/src/app/onboarding/page.tsx))

Full-screen first-run stepper entered from the `+` action on `/sign-in`, rendered without app chrome. The ordered registry in [steps.ts](./apps/web/src/components/onboarding/steps.ts) owns each step's id, title, applicability, and component, so adding or removing a step is one registry entry plus one component.

- **Install** ([InstallStep.tsx](./apps/web/src/components/onboarding/InstallStep.tsx)): Keeps the one-tap/full-screen/offline framing on every platform, adding on iOS a data-continuity paragraph (Safari vs Home Screen storage are separate, so installing first keeps targets, catalog, and logs together) and a muted text **Try in browser first** with a transfer sub-note (elsewhere **Continue in browser**). Hidden on desktop and when already installed.
- **Profile** ([ProfileStep.tsx](./apps/web/src/components/onboarding/ProfileStep.tsx)): Creates the local person and active user from a name plus the TDEE calculator's body details, using the estimate for starting targets. **Skip the estimate** creates the profile with the registry defaults instead; hidden when a profile is already active.
- **Gemini key** ([GeminiKeyStep.tsx](./apps/web/src/components/onboarding/GeminiKeyStep.tsx)): Shares the Account key form and requires a saved key before continuing.
- **Finish** ([FinishStep.tsx](./apps/web/src/components/onboarding/FinishStep.tsx)): Completion animation and **Start logging**, which records completion and exits to `/home`.

Progress lives per device in local storage, keyed by step id, so a refresh resumes where the user left off and a completed profile is redirected to `/home`.

### `404` — Static Fallback ([not-found.tsx](./apps/web/src/app/not-found.tsx))

Exported as `404.html` for GitHub Pages and static hosts.

## Shared Components

- **App Shell** ([AppShell.tsx](./apps/web/src/components/AppShell.tsx)): Persistent `BottomNavigation` on mobile and `Tabs` header on desktop across **Home** (`/home`), **Trends** (`/trends`), **Catalog** (`/catalog`), and **Account** (`/account`). Shows the active profile and the offline banner.
- **AI Icon** ([AiIcon.tsx](./apps/web/src/components/AiIcon.tsx)): Shared `AutoAwesome` sparkle with an accessible "AI-powered" label, used for every AI action and explanation.
- **Offline Banner** ([OfflineBanner.tsx](./apps/web/src/components/OfflineBanner.tsx)): Explains that manual logging still works while AI actions are paused.
- **Nutrient Editor** ([NutrientEditor.tsx](./apps/web/src/components/NutrientEditor.tsx)): Controlled nutrient form with optional AI prompt and portion multipliers.
- **Food Editor Sheet** ([FoodEditorSheet.tsx](./apps/web/src/components/FoodEditorSheet.tsx)): Shared food form for edits, duplicates, log-as-new, and manual logging.
- **Service Worker Registrar** ([ServiceWorkerRegistrar.tsx](./apps/web/src/components/ServiceWorkerRegistrar.tsx)): Registers `sw.js` in production builds using the configured base path.

## Persistence, AI, and PWA

- `StorageAdapter` ([storage-adapter.ts](./apps/web/src/lib/storage/storage-adapter.ts)): CRUD for people, logs, catalog items, and nutrient settings, plus planned-entry promotion, versioned snapshot export/import, and daily eaten/planned totals.
- `createIndexedDbStorageAdapter` ([indexed-db-storage-adapter.ts](./apps/web/src/lib/storage/indexed-db/indexed-db-storage-adapter.ts)): Default local-first implementation with UUIDs and `updatedAt` timestamps, composed from per-feature storage modules.
- Browser Gemini ([gemini.ts](./apps/web/src/lib/ai/gemini.ts)): Meal parsing, photo analysis, and nutrient recalculation with four-model failover.
- Web manifest and service worker precache the static app shell for installed/offline use.

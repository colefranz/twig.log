## Project State

- **Local-First Storage:** People, daily logs, catalog items, and macro targets persist in IndexedDB behind a `StorageAdapter`; TanStack Query hooks no longer call REST CRUD endpoints.
- **Browser AI (BYOK):** Meal parsing, photo analysis, suggestions, target recommendations, and macro recalculation run in the browser with the user's Gemini key, including primary/backup model failover.
- **Portable Backup:** Versioned JSON export/import in Account restores people, logs, catalog items, and targets.
- **Optional Cloud Backup:** Opt-in Google Drive `appDataFolder` snapshot sync, run only on an explicit **Sync now**, that unions local and remote copies per record (`id` + newest `updatedAt`) before writing. Deletions are retained as `deletedAt` tombstones so a merge cannot resurrect them. The Drive backend is selected by `NEXT_PUBLIC_DRIVE_SYNC_MODE` (defaulting to the local mock in development and Google Drive otherwise).
- **Static GitHub Pages Deployment:** The web app exports to `apps/web/out`, deploys via GitHub Actions, and supports a configurable `basePath` plus static `404.html`.
- **Installable Offline PWA:** Web manifest, app icons, service-worker app-shell precache, offline banner, and logging old entries without a network connection.
- **Date-Paged Daily Log:** Navigate across days (Today, Yesterday, etc.), view daily meal entries grouped by logged hour, edit an entry's logged date and time, and track progress against macro targets. Entries store `loggedAt`; records without it fall back to `createdAt`.
- **Plain-Text Agent Logging:** Natural language input parsed into structured log entries.
- **Multimodal Food Logging:** Photo logging via camera capture or upload, with client-side compression.
- **Daily Meal Suggestions:** On-demand agent recommendations based on the day's intake and remaining macros, presented in a shared responsive sheet.
- **User & Target Management:** Person selection, account page with visible identity, logout and user deletion, and a preferences editor to edit or agent-generate macro targets.
- **Navigation Shell:** Persistent `BottomNavigation` on mobile and `Tabs` on desktop for Today, Catalog, and Account.
- **Catalog (`CatalogItem`):** Logged meals elevated into a canonical catalog (`/catalog`) with favorite pinning, search/filtering, per-item editing and deletion, and quick-add chips beneath the log input prioritized by favorites, frequency, and recency. The full catalog is prefetched on `/` and powers typeahead suggestions while logging.
- **Catalog Typeahead:** Typing `@` opens matching catalog items below the input; selecting one replaces the mention with a removable inline chip (name + calories). The chip name is included in the prompt while its exact macros ride along as an attached food; input containing only chips logs them directly without calling Gemini (keyboard: arrows, Enter, Escape).
- **Entry Editing:** Reusable macro input used for both catalog items and log entries, with quick portion multipliers (`0.5x`, `0.75x`, `1.5x`, `2x`).
- **Gemini Model Failover:** Unified `generate()` with automatic retry on a backup model (`GEMINI_BACKUP_MODEL`) and diagnosable failure details surfaced in the API log.
- **Warm Botanical Theme:** Custom MUI theme with self-hosted Plus Jakarta Sans, card-based entries, and an AI suggestion CTA as the primary action.
- **Single-Origin Deployment:** `apps/web` builds to a static export served by the API, so production is one Node process; `next dev` proxies `/api`.

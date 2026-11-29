# Product Roadmap: AI-Powered Calorie Tracker

This app is becoming a static, local-first PWA hosted on GitHub Pages. It has no accounts or runtime backend; the Nest API remains temporarily for AI requests and legacy routes during the pivot.

## Current State (Completed)

- **Local-First Storage:** People, daily logs, catalog items, and macro targets persist in IndexedDB behind a `StorageAdapter`; TanStack Query hooks no longer call REST CRUD endpoints.
- **Browser AI (BYOK):** Meal parsing, photo analysis, suggestions, target recommendations, and macro recalculation run in the browser with the user's Gemini key, including primary/backup model failover.
- **Portable Backup:** Versioned JSON export/import in Account restores people, logs, catalog items, and targets.
- **Static GitHub Pages Deployment:** The web app exports to `apps/web/out`, deploys via GitHub Actions, and supports a configurable `basePath` plus static `404.html`.
- **Installable Offline PWA:** Web manifest, app icons, service-worker app-shell precache, offline banner, and manual/catalog logging without a network connection.
- **Date-Paged Daily Log:** Navigate across days (Today, Yesterday, etc.), view daily meal entries, and track progress against macro targets.
- **Plain-Text Agent Logging:** Natural language input parsed into structured log entries.
- **Multimodal Food Logging:** Photo logging via camera capture or upload, with client-side compression.
- **Daily Meal Suggestions:** On-demand agent recommendations based on the day's intake and remaining macros, presented in a shared responsive sheet.
- **User & Target Management:** Person selection, account page with visible identity, logout and user deletion, and a preferences editor to edit or agent-generate macro targets.
- **Navigation Shell:** Persistent `BottomNavigation` on mobile and `Tabs` on desktop for Today, Catalog, and Account.
- **Catalog (`CatalogItem`):** Logged meals elevated into a canonical catalog (`/catalog`) with favorite pinning, search/filtering, per-item editing and deletion, and quick-add chips beneath the input on `/`. The full catalog is prefetched on `/` and powers typeahead suggestions while logging.
- **Catalog Typeahead:** Typing a word shows matching catalog items below the input; selecting one stages it as an attachment and removes the word (keyboard: arrows, Enter, Escape).
- **Entry Editing:** Reusable macro input used for both catalog items and log entries, with quick portion multipliers (`0.5x`, `0.75x`, `1.5x`, `2x`).
- **Gemini Model Failover:** Unified `generate()` with automatic retry on a backup model (`GEMINI_BACKUP_MODEL`) and diagnosable failure details surfaced in the API log.
- **Warm Botanical Theme:** Custom MUI theme with self-hosted Plus Jakarta Sans, card-based entries, and an AI suggestion CTA as the primary action.
- **Single-Origin Deployment:** `apps/web` builds to a static export served by the API, so production is one Node process; `next dev` proxies `/api`.

---

## Phase Serverless: Frontend-Only PWA & Local-First Storage

**Product Goal:** Ship a zero-backend, static web-only PWA on GitHub Pages with IndexedDB persistence, bring-your-own-key Gemini integration, and a storage adapter boundary ready for future user-chosen cloud/file syncing.

### Key Deliverables

1. **Storage Repository Boundary & IndexedDB Persistence** — Done
   - Typed `StorageAdapter` with CRUD for people, logs, catalog, and targets; IndexedDB implementation with explicit entity schemas, UUIDs, and `updatedAt` timestamps.
2. **Client-Side Gemini Integration (BYOK)** — Done
   - Meal parsing, photo analysis, suggestions, target recommendations, and recalculation run in the browser with a personal key stored locally.
3. **Portable JSON Backup & Restore** — Done
   - Versioned `.json` export/import in Account for moving the local store across devices before automated sync.
4. **Static Next.js Export & GitHub Pages CI/CD** — Done
   - Static export with `basePath` support, a `404.html` fallback, and a GitHub Actions deployment on `main`.
5. **Installable Offline-Ready PWA** — Done
   - Manifest, standalone display, app icons, precached app shell, and an offline indicator that pauses Gemini actions while manual/catalog logging stays active.

---

## Phase Vegetable: Historical Insights, Navigation Shell & Target Evolution

**Product Goal:** Help users spot consistency trends, scale top-level app navigation, and adapt their goals over time without corrupting past data.

### Key Deliverables

1. **Top-Level Navigation Shell (`BottomNavigation` / `Tabs`)** — Done
   - Persistent MUI `BottomNavigation` bar on mobile and `Tabs` header on desktop for **Today**, **Catalog**, and **Account**, with the active user always visible in the header. **Trends** joins the shell when that view lands.
2. **Time-Versioned Macro Targets**
   - Decouple active macro targets from the user profile so changing calorie/protein goals today does not retroactively alter how past weeks look against historical goals.
3. **Weekly & Monthly Consistency View (MUI X Charts)**
   - Introduce a **Trends** view featuring `ToggleButtonGroup` timeframe selectors (`7D`, `30D`, `90D`) and lightweight `LineChart` / `SparkLineChart` visualizations for rolling calorie/protein averages, target hit-rates, and optional body weight tracking.
4. **Agent Weekly Check-In**
   - Add an optional weekly review prompt (rendered in the shared responsive sheet) where the agent summarizes the past 7 days of eating patterns, highlights consistency wins, and suggests practical adjustments.

# Product Roadmap: AI-Powered Calorie Tracker

This app is local-only: it runs on the household LAN, unauthenticated, and is never publicly hosted.

## Current State (Completed)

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

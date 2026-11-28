# Product Roadmap: AI-Powered Calorie Tracker

## Current State (Completed)

We have established the core tracking loop, user management, and frictionless repeat logging:

- **Date-Paged Daily Log:** Navigate across days (Today, Yesterday, etc.), view daily meal entries, and track progress against macro targets (calories, protein, carbs).
- **Plain-Text Agent Logging:** Natural language input that parses multi-item meals into structured log entries, utilizing saved `Recipe` definitions as LLM context.
- **Daily Meal Suggestions:** On-demand agent recommendations based on what has already been eaten that day and remaining macro targets.
- **User & Target Management:** User selection/login flow, logout functionality, and a preferences view allowing users to manually edit or agent-generate their macro targets (with saved profile context).
- **Reusable Food Catalog & Quick-Add Chips (`FoodItem`):** Logged meals are elevated into a canonical catalog (`/catalog`) with favorite pinning; top pinned/frequent items appear as one-click quick-add chips beneath the input on `/`.
- **Recipe Management UI:** Create, edit, and delete saved `Recipe` definitions in `/preferences`.
- **Gemini Model Failover:** Unified `generate()` method with automatic retry on a backup model (`GEMINI_BACKUP_MODEL` env var) when the primary model errors.
- **Multimodal Food Logging:** Photo-based meal logging via camera capture or file upload, with client-side image compression, alongside or instead of text input.
- **Single-Environment Config:** One root `.env` drives dev, Compose, and the API (via `ConfigModule` `envFilePath`); per-app env files and unused vars (`AUTH0_*`, `WEB_ORIGIN`) removed.
- **Repo-Wide Formatting:** One root `.prettierrc` (single config for every workspace); `npm run format` formats the repo, `npm run format:changed` formats only files touched since `HEAD` (including untracked).

---

## Phase 2: Frictionless Repeat Logging (Quick-Add Chips) — Completed

**Product Goal:** Eliminate repetitive typing for recurring meals and snacks while keeping the interface minimal and fast.

### Key Deliverables

1. **Reusable Food Catalog (`FoodItem`)** — Done
2. **One-Click Quick-Add Chips** — Done
3. **Recipe Management UI** — Done

---

## NEXT: Phase 3 — Responsive Overlay Shell & AI Suggestion UX

**Product Goal:** Eliminate off-screen layout shifts and establish a reusable, mobile-first overlay primitive (`SwipeableDrawer` on mobile / `Dialog` on desktop) for AI outputs, entry inspection, and contextual interactions.

### Key Deliverables

1. **Shared Responsive Overlay Component (`ResponsiveSheet` / `ActionDrawer`)**
   - Build a unified wrapper around MUI `SwipeableDrawer` (`anchor="bottom"`, puller handle, rounded top corners on `< md` viewports) and `Dialog` (centered modal on `>= md` viewports).
   - Standardize header, scrollable content area, loading `Skeleton` states, and dismiss/reset behavior so future inspect/edit flows share one consistent interaction model.
2. **Upgrade "What Else Should I Eat Today?" to Overlay Presentation**
   - Trigger the responsive sheet immediately on button tap so users get instant visual confirmation and `Skeleton` loading feedback without scrolling below the fold.
   - Render the 3 meal suggestions cleanly inside the sheet while preserving the user's scroll position in the daily meal log.

---

## Phase 4: Public Hosting

### Hosting Considerations

#### What you need in production

1. **PostgreSQL instance** — any managed Postgres (Supabase, Neon, Railway, Cloud SQL, RDS). Point `DATABASE_URL` at it.
2. **API server** — a Node.js runtime for the NestJS app. Needs outbound HTTPS to `generativelanguage.googleapis.com`.
3. **Web server** — a Node.js runtime for Next.js (SSR), or static export if you switch to `output: 'export'`.
4. **Gemini API key** — set as a secret/env var on the API server.

#### What to address before going public

| Item                  | Status | Notes                                                                                            |
| --------------------- | ------ | ------------------------------------------------------------------------------------------------ |
| TypeORM migrations    | ❌     | Replace `synchronize: true` with generated migrations for safe schema changes                    |
| Auth                  | ❌     | Currently header-based person selection (`X-Person-Id`); needs real auth (e.g., OAuth, passkeys) |
| HTTPS / TLS           | ❌     | Terminate at load balancer or platform                                                           |
| Rate limiting         | ❌     | Protect Gemini API costs with NestJS throttler                                                   |
| Env var management    | ❌     | Move secrets to platform secret store                                                            |
| Health check endpoint | ❌     | Add `/api/health` for load balancer probes                                                       |

#### Platform options

| Platform                  | API                    | Web                        | DB               | Notes                                       |
| ------------------------- | ---------------------- | -------------------------- | ---------------- | ------------------------------------------- |
| **Railway**               | Node service           | Node service               | Postgres plugin  | Simplest monorepo deploy; native Postgres   |
| **Fly.io**                | Dockerfile             | Dockerfile                 | Fly Postgres     | Good for multi-region if needed             |
| **Render**                | Web service            | Static site or web service | Managed Postgres | Free tier available                         |
| **Vercel + separate API** | External (Railway/Fly) | Vercel                     | External         | Best Next.js DX but API must live elsewhere |
| **VPS (Coolify/Dokku)**   | Docker                 | Docker                     | Docker Postgres  | Full control; self-hosted PaaS              |

# Future named phases in no particular order:

---

## Phase Potato: Log Refinement, Trust & Input Flexibility

**Product Goal:** Give users effortless control to inspect/fix agent mistakes, adjust portions, and log meals even faster using the shared responsive sheet pattern.

### Key Deliverables

1. **Tap-to-Inspect, Portion Multiplier & Quick-Pin Sheet**
   - Tapping any logged `MealEntry` card opens the shared `SwipeableDrawer`/`Dialog` to edit entry name, tweak individual macros, apply quick portion multipliers (`0.5x`, `0.75x`, `1.5x`, `2x`), or toggle **"Pin as Quick-Add"** directly from the home feed without navigating to `/catalog`.
2. **Snackbar Confirmation & Undo Safety Net**
   - Display a non-blocking MUI `Snackbar` + `Alert` with a one-click **Undo** action whenever an entry is AI-logged or deleted, building confidence in fast multimodal/natural-language capture.
3. **Contextual Suggestion Logging**
   - Upgrade the "What should I eat next?" suggestion cards inside the overlay sheet so each recommended meal includes a direct **"Log This"** button, turning an agent suggestion into a `MealEntry` in one click.
4. **Catalog Search & Filter Bar**
   - Add search (`TextField` with `InputAdornment`) and filter `Chip`s (_Pinned_, _High Protein_, _Recipes_) to `/catalog` as logged food history grows.

---

## Phase Vegetable: Historical Insights, Navigation Shell & Target Evolution

**Product Goal:** Help users spot consistency trends, scale top-level app navigation, and adapt their goals over time without corrupting past data.

### Key Deliverables

1. **Top-Level Navigation Shell (`BottomNavigation` / `Tabs`)**
   - Promote primary views (**Today**, **Catalog**, **Trends**) into a persistent MUI `BottomNavigation` bar on mobile and `Tabs` header on desktop, replacing ad-hoc header links (`Catalog`, `⋮`).
2. **Time-Versioned Macro Targets**
   - Decouple active macro targets from the user profile so changing calorie/protein goals today does not retroactively alter how past weeks look against historical goals.
3. **Weekly & Monthly Consistency View (MUI X Charts)**
   - Introduce a **Trends** view featuring `ToggleButtonGroup` timeframe selectors (`7D`, `30D`, `90D`) and lightweight `LineChart` / `SparkLineChart` visualizations for rolling calorie/protein averages, target hit-rates, and optional body weight tracking.
4. **Agent Weekly Check-In**
   - Add an optional weekly review prompt (rendered in the shared responsive sheet) where the agent summarizes the past 7 days of eating patterns, highlights consistency wins, and suggests practical adjustments.

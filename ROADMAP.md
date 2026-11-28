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
- **Responsive Overlay Shell:** AI suggestions open in a bottom sheet on phones and a centered dialog on desktop, with skeleton feedback and a scroll position that survives dismissal.
- **Trust & Refinement Loop:** Tap a logged entry to fix its name/macros, rescale the portion (`0.5×`–`2×`), or pin it as a quick-add chip; AI logs, deletes, and one-click suggestion logs all confirm through an undoable snackbar. `/catalog` filters by search, Pinned, High Protein, and Recipes.

---

## Phase 2: Frictionless Repeat Logging (Quick-Add Chips) — Completed

**Product Goal:** Eliminate repetitive typing for recurring meals and snacks while keeping the interface minimal and fast.

### Key Deliverables

1. **Reusable Food Catalog (`FoodItem`)** — Done
2. **One-Click Quick-Add Chips** — Done
3. **Recipe Management UI** — Done

---

## Phase 3: Responsive Overlay Shell & AI Suggestion UX — Completed

**Product Goal:** Eliminate off-screen layout shifts and establish a reusable, mobile-first overlay primitive (`SwipeableDrawer` on mobile / `Dialog` on desktop) for AI outputs, entry inspection, and contextual interactions.

### Key Deliverables

1. **Shared Responsive Overlay Component (`ResponsiveSheet`)** — Done (`apps/web/src/components/ResponsiveSheet.tsx`)
   - MUI `SwipeableDrawer` (`anchor="bottom"`, puller handle, 16px top corners, `85dvh` cap) below `md`; centered `Dialog` from `md` up; one component, `useMediaQuery` picks the presentation.
   - Owns header (title/subtitle/close), scrollable body (`overscroll-behavior: contain`), `Skeleton` loading swap, optional sticky footer, and dismissal (backdrop, Escape, swipe-down) with `aria-labelledby` wired from the title.
2. **Upgrade "What Else Should I Eat Today?" to Overlay Presentation** — Done
   - Button opens the sheet instantly with three skeleton rows, then swaps in the suggestions; failures render inline with Retry, successes get Regenerate.
   - Dismissing restores the log's scroll position; changing day clears the previous result set.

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

## Phase Potato: Log Refinement, Trust & Input Flexibility — Completed

**Product Goal:** Give users effortless control to inspect/fix agent mistakes, adjust portions, and log meals even faster using the shared responsive sheet pattern.

### Key Deliverables

1. **Tap-to-Inspect, Portion Multiplier & Quick-Pin Sheet** — Done (`MealEntrySheet`, `PATCH /api/meals/:id`, `PUT /api/food-items/pinned`)
   - Tapping a logged `MealEntry` opens the shared sheet with editable name/macros, `0.5×/0.75×/1×/1.5×/2×` portion chips that rescale from the entry's original macros, and **Pin**, which upserts the dish as a favourite quick-add chip without leaving the feed.
2. **Snackbar Confirmation & Undo Safety Net** — Done
   - AI-logged batches and deletions raise a `Snackbar` + `Alert` with one-click **Undo**: undo of a log deletes the created entries, undo of a delete re-creates the entry from its snapshot (`POST /api/meals`).
3. **Contextual Suggestion Logging** — Done
   - Every suggestion card carries **Log This**, which persists the suggestion as a `MealEntry` for the selected day, closes the sheet, refreshes totals, and offers the same Undo.
4. **Catalog Search & Filter Bar** — Done
   - `/catalog` gains a debounce-free search field plus multi-select chips for _Pinned_, _High Protein (20g+)_, and _Recipes_ (name-matched against saved recipes), with a distinct empty state for "no matches" versus an empty catalog.

---

## NEXT: Phase Vegetable — Historical Insights, Navigation Shell & Target Evolution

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

# Product Roadmap: AI-Powered Calorie Tracker

## Current State (Completed)

We have established the core tracking loop, user management, and frictionless repeat logging:

- **Date-Paged Daily Log:** Navigate across days (Today, Yesterday, etc.), view daily meal entries, and track progress against macro targets (calories, protein, carbs).
- **Plain-Text Agent Logging:** Natural language input that parses multi-item meals into structured log entries.
- **Daily Meal Suggestions:** On-demand agent recommendations based on what has already been eaten that day and remaining macro targets.
- **User & Target Management:** User selection/login flow, logout functionality, and a preferences view allowing users to manually edit or agent-generate their macro targets (with saved profile context).
- **Reusable Food Catalog & Quick-Add Chips (`FoodItem`):** Logged meals are elevated into a canonical catalog (`/catalog`) with favorite pinning; top pinned/frequent items appear as quick-add chips beneath the input on `/`, which stage as attachments on the input so they can be logged alone or described in context ("had half of this").
- **Gemini Model Failover:** Unified `generate()` method with automatic retry on a backup model (`GEMINI_BACKUP_MODEL` env var) when the primary model errors.
- **Multimodal Food Logging:** Photo-based meal logging via camera capture or file upload, with client-side image compression, alongside or instead of text input.
- **Responsive Overlay Shell:** AI suggestions open in a bottom sheet on phones and a centered dialog on desktop, with skeleton feedback and a scroll position that survives dismissal.
- **Warm Botanical Theme:** A custom MUI theme (forest/iris palette, rounded surfaces, pill progress bars) with self-hosted Plus Jakarta Sans via `next/font/google`; logged meals render as individual cards and the AI suggestion CTA is the primary action.

---

## Phase 2: Frictionless Repeat Logging (Quick-Add Chips) — Completed

**Product Goal:** Eliminate repetitive typing for recurring meals and snacks while keeping the interface minimal and fast.

### Key Deliverables

1. **Reusable Food Catalog (`FoodItem`)** — Done
2. **One-Click Quick-Add Chips** — Done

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

### Single-Origin Deployment — Done

The web app builds to a static export (`apps/web/out`) and the API serves it alongside `/api`, so production is one Node process and one container. `next dev` keeps its `/api` rewrite and needs no `WEB_DIST`.

### Hosting Considerations

#### What you need in production

1. **PostgreSQL instance** — any managed Postgres (Supabase, Neon, Railway, Cloud SQL, RDS). Point `DATABASE_URL` at it.
2. **API server** — a Node.js runtime for the NestJS app. Needs outbound HTTPS to `generativelanguage.googleapis.com`.
3. **Web server** — none. `next build` is a static export (`apps/web/out`) served by the API at the same origin, so one Node process handles UI and `/api`.
4. **Gemini API key** — set as a secret/env var on the API server.

#### What to address before going public

| Item                  | Status | Notes                                                                                                                              |
| --------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| TypeORM migrations    | ❌     | Replace `synchronize: true` with generated migrations for safe schema changes                                                      |
| Auth                  | ❌     | Currently header-based person selection (`X-Person-Id`); needs real auth (e.g., OAuth, passkeys)                                   |
| HTTPS / TLS           | ❌     | Terminate at load balancer or platform                                                                                             |
| Rate limiting         | ✅     | `@nestjs/throttler`: AI endpoints allow 5 requests/min and 20/hour per IP; 120 requests/min elsewhere. Disabled outside production |
| Env var management    | ❌     | Move secrets to platform secret store                                                                                              |
| Health check endpoint | ✅     | `GET /api/health` returns `{ "status": "ok" }` for load balancer probes                                                            |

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

## Phase Potato — Log Refinement, Trust & Input Flexibility -- Completed

**Product Goal:** improved UX around food items.
**Instruction:** stop after each step (e.g. stop after 0.step1, stop after 0.step2, ...)

### Key Deliverables

0. **Entity/module renaming + cleanup**
   - Step 1: Remove "recipes" and all related code. It is in the way and unused. --Completed
   - Step 2: FoodItem vs MealEntry is ambiguous. Renaming FoodItem -> CatalogItem, MealEntry -> LogEntry. WARNING: TypeOrm synchronize will drop existing data if handled incorrectly. --Completed
1. **edit button on meal entries and food items**
   - Context: Reusable UI based on existing user preferences where an api/LLM powered input can help with recalculation.
   - Step 1 is making the interface generic where inputs are, as a starter: input placeholder, submit label, current macros (which if it isn't already, should be a reusable type we can pass around), and appropriate "handlers". To prepare for the next steps, the "save" button PROBABLY shouldnt be included in the reusable portion. --Completed
   - Step 2 is reusing this interface to allow editing for both meal entries and food items. Those should be the same component, and the component is a specialized component that renders the basic version from step 1. Save options are "save" and "save as duplicate" for FoodItems and "save" and "log as new item" or something for meal entry. The specialized component renders in the overlay component --Completed
   - Step 3 is includes adding quick portion multipliers (`0.5x`, `0.75x`, `1.5x`, `2x`) for the specialized component which automatically adjust the sliders. --Completed
2. **Catalog Search & Filter Bar**
   - Add search to to `/catalog` to improve filtering as logged food history grows. --Completed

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
5. **Diagnosable LLM Failures**
   - Surface the provider's status code, error code (`RESOURCE_EXHAUSTED`, `UNAVAILABLE`, …), message, and the raw response body on every failed generation, so a Gemini failure can be triaged from the API log without reproducing it. --Completed

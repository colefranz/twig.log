# Product Roadmap: AI-Powered Calorie Tracker

## Current State (Completed)
We have established the core tracking loop, user management, and frictionless repeat logging:
* **Date-Paged Daily Log:** Navigate across days (Today, Yesterday, etc.), view daily meal entries, and track progress against macro targets (calories, protein, carbs).
* **Plain-Text Agent Logging:** Natural language input that parses multi-item meals into structured log entries, utilizing saved `Recipe` definitions as LLM context.
* **Daily Meal Suggestions:** On-demand agent recommendations based on what has already been eaten that day and remaining macro targets.
* **User & Target Management:** User selection/login flow, logout functionality, and a preferences view allowing users to manually edit or agent-generate their macro targets (with saved profile context).
* **Reusable Food Catalog & Quick-Add Chips (`FoodItem`):** Logged meals are elevated into a canonical catalog (`/catalog`) with favorite pinning; top pinned/frequent items appear as one-click quick-add chips beneath the input on `/`.
* **Recipe Management UI:** Create, edit, and delete saved `Recipe` definitions in `/preferences`.
* **Gemini Model Failover:** Unified `generate()` method with automatic retry on a backup model (`GEMINI_BACKUP_MODEL` env var) when the primary model errors.
* **Multimodal Food Logging:** Photo-based meal logging via camera capture or file upload, with client-side image compression, alongside or instead of text input.
* **Single-Environment Config:** One root `.env` drives dev, Compose, and the API (via `ConfigModule` `envFilePath`); per-app env files and unused vars (`AUTH0_*`, `WEB_ORIGIN`) removed.

---

## Phase 2: Frictionless Repeat Logging (Quick-Add Chips) — Completed
**Product Goal:** Eliminate repetitive typing for recurring meals and snacks while keeping the interface minimal and fast.

### Key Deliverables
1. **Reusable Food Catalog (`FoodItem`)** — Done
2. **One-Click Quick-Add Chips** — Done
3. **Recipe Management UI** — Done

## Phase 3: Public hosting
## Hosting Considerations

### What you need in production

1. **PostgreSQL instance** — any managed Postgres (Supabase, Neon, Railway, Cloud SQL, RDS). Point `DATABASE_URL` at it.
2. **API server** — a Node.js runtime for the NestJS app. Needs outbound HTTPS to `generativelanguage.googleapis.com`.
3. **Web server** — a Node.js runtime for Next.js (SSR), or static export if you switch to `output: 'export'`.
4. **Gemini API key** — set as a secret/env var on the API server.

### What to address before going public

| Item | Status | Notes |
|------|--------|-------|
| TypeORM migrations | ❌ | Replace `synchronize: true` with generated migrations for safe schema changes |
| Auth | ❌ | Currently header-based person selection (`X-Person-Id`); needs real auth (e.g., OAuth, passkeys) |
| HTTPS / TLS | ❌ | Terminate at load balancer or platform |
| Rate limiting | ❌ | Protect Gemini API costs with NestJS throttler |
| Env var management | ❌ | Move secrets to platform secret store |
| Health check endpoint | ❌ | Add `/api/health` for load balancer probes |

### Platform options

| Platform | API | Web | DB | Notes |
|----------|-----|-----|----|-------|
| **Railway** | Node service | Node service | Postgres plugin | Simplest monorepo deploy; native Postgres |
| **Fly.io** | Dockerfile | Dockerfile | Fly Postgres | Good for multi-region if needed |
| **Render** | Web service | Static site or web service | Managed Postgres | Free tier available |
| **Vercel + separate API** | External (Railway/Fly) | Vercel | External | Best Next.js DX but API must live elsewhere |
| **VPS (Coolify/Dokku)** | Docker | Docker | Docker Postgres | Full control; self-hosted PaaS |


# Future named phases in no particular order:

---

## Phase Potato: Log Refinement & Input Flexibility
**Product Goal:** Give users effortless control to fix agent mistakes, adjust portions, and log meals even faster.

### Key Deliverables
3. **Contextual Suggestion Logging**
   * Upgrade the "What should I eat next?" suggestion cards so each recommended meal includes a direct **"Log This"** button, turning an agent suggestion into a `MealEntry` in one click.

---

## Phase Vegetable: Historical Insights & Target Evolution
**Product Goal:** Help users spot consistency trends and adapt their goals over time without corrupting past data.

### Key Deliverables
1. **Time-Versioned Macro Targets**
   * Decouple active macro targets from the user profile so changing calorie/protein goals today does not retroactively alter how past weeks look against historical goals.
2. **Weekly & Monthly Consistency View**
   * Introduce a simple summary view showing 7-day and 30-day rolling averages for calories and protein alongside daily target hit-rates.
3. **Agent Weekly Check-In**
   * Add an optional weekly review prompt where the agent summarizes the past 7 days of eating patterns, highlights consistency wins, and suggests practical adjustments.
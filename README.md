# Calorie Tracker

Plain-text calorie and macro tracker powered by Google Gemini. Log meals in natural language, get AI-parsed nutritional breakdowns, and receive meal suggestions tailored to your remaining daily budget.

## Stack

| Layer | Technology | Details |
|-------|-----------|---------|
| **Monorepo** | npm workspaces | `apps/api`, `apps/web`, `packages/contracts` |
| **Frontend** | Next.js 16 (App Router) | React 19, MUI 9, Tailwind CSS 4, TanStack Query |
| **Backend** | NestJS 12 | TypeORM, `@nestjs/config`, Standard Schema validation |
| **Database** | PostgreSQL 16 | Docker Compose for local dev; TypeORM `synchronize: true` (no migrations yet) |
| **AI** | Google Gemini (`@google/genai`) | Primary + backup model failover via env vars |
| **Shared** | `@acme/contracts` | Zod 4 schemas and TypeScript types shared across API and web |
| **Language** | TypeScript 6 (API), TypeScript 5 (Web) | ESM throughout |
| **Testing** | Vitest | Unit and e2e test configs in API |
| **Linting** | oxlint (API), ESLint (Web) | |

## Architecture

```
┌─────────────────┐       /api/* rewrite       ┌──────────────┐
│   Next.js Web   │ ──────────────────────────▶ │  NestJS API  │
│   :3000         │                             │  :3001       │
└─────────────────┘                             └──────┬───────┘
                                                       │
                                                       ▼
                                                ┌──────────────┐
                                                │ PostgreSQL   │
                                                │ :5432        │
                                                └──────────────┘
                                                       │
                                              NestJS also calls
                                                       ▼
                                                ┌──────────────┐
                                                │ Gemini API   │
                                                │ (external)   │
                                                └──────────────┘
```

- **Web → API:** Next.js proxies `/api/*` requests to the NestJS backend via `rewrites` in `next.config.ts`. No direct browser-to-API CORS needed.
- **API → Gemini:** Server-side only. API key never exposed to the client.
- **DB schema:** Managed by TypeORM `synchronize: true` — no migration files. Entities: `Person`, `MealEntry`, `Recipe`, `FoodItem`.

## Environment Variables

All in `apps/api/.env` (copy from `.env.example`):

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `GEMINI_API_KEY` | Yes | Google Gemini API key |
| `GEMINI_MODEL` | No | Primary model (default: `gemini-2.5-flash`) |
| `GEMINI_BACKUP_MODEL` | No | Fallback model on primary failure |
| `PORT` | No | API port (default: `3001`) |
| `WEB_ORIGIN` | No | Allowed CORS origin |

The web app reads `API_URL` (default `http://localhost:3001`) for the rewrite proxy target.

## Quick Start (Dev)

```bash
npm install
docker compose up -d postgres
cp apps/api/.env.example apps/api/.env
# Set GEMINI_API_KEY in apps/api/.env
npm run dev                   # contracts + api (:3001) + web (:3000)
```

Open `http://localhost:3000`. A default user and starter recipes are seeded automatically on first API startup.

## Production Locally
docker compose up -d --build       

## Production Build

```bash
npm run build                 # builds contracts → api → web
npm run start:prod -w api     # node dist/main
npm run start -w web          # next start
```

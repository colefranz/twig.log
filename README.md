# Calorie Tracker

Plain-text calorie and macro tracker powered by Google Gemini. Log meals in natural language, get AI-parsed nutritional breakdowns, and receive meal suggestions tailored to your remaining daily budget.

## Stack

| Layer        | Technology                             | Details                                                                       |
| ------------ | -------------------------------------- | ----------------------------------------------------------------------------- |
| **Monorepo** | npm workspaces                         | `apps/api`, `apps/web`, `packages/contracts`                                  |
| **Frontend** | Next.js 16 (App Router)                | React 19, MUI 9, Tailwind CSS 4, TanStack Query                               |
| **Backend**  | NestJS 12                              | TypeORM, `@nestjs/config`, Standard Schema validation                         |
| **Database** | PostgreSQL 16                          | Docker Compose for local dev; TypeORM `synchronize: true` (no migrations yet) |
| **AI**       | Google Gemini (`@google/genai`)        | Primary + backup model failover via env vars                                  |
| **Shared**   | `@branz/contracts`                     | Zod 4 schemas and TypeScript types shared across API and web                  |
| **Language** | TypeScript 6 (API), TypeScript 5 (Web) | ESM throughout                                                                |
| **Testing**  | Vitest                                 | Unit tests in API                                                             |
| **Linting**  | oxlint (API), ESLint (Web)             |                                                                               |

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

One file for everything: `.env` at the repo root (copy from `.env.example`). Docker Compose interpolates it, and the API loads it directly via `ConfigModule` (`envFilePath` resolved from `apps/api/src`/`dist`, so it works regardless of cwd). Container environment variables from Compose take precedence over the file.

| Variable                                                                | Used by | Required | Description                                                            |
| ----------------------------------------------------------------------- | ------- | -------- | ---------------------------------------------------------------------- |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` / `POSTGRES_PORT` | compose | No       | Local Postgres credentials and host port                               |
| `DATABASE_URL`                                                          | api     | Yes      | Postgres connection string (`localhost` for dev; compose overrides)    |
| `GEMINI_API_KEY`                                                        | api     | Yes      | Google Gemini API key                                                  |
| `GEMINI_MODEL`                                                          | api     | No       | Primary model (default: `gemini-2.5-flash`)                            |
| `GEMINI_BACKUP_MODEL`                                                   | api     | No       | Fallback model on primary failure                                      |
| `PORT`                                                                  | api     | No       | API listen port (default: `3001`)                                      |
| `API_PORT` / `WEB_PORT`                                                 | compose | No       | Host ports published by compose                                        |
| `API_URL`                                                               | web     | No       | API base for rewrites/server fetches (default `http://localhost:3001`) |

The web app needs no env file in dev: `API_URL` defaults correctly, and Compose passes it explicitly (build arg + runtime) for the container.

## Quick Start (Dev)

```bash
npm install
docker compose up -d postgres
cp .env.example .env
# Set GEMINI_API_KEY in .env
npm run dev                   # contracts + api (:3001) + web (:3000)
```

Open `http://localhost:3000`. A default user and starter recipes are seeded automatically on first API startup.

## Production Locally

docker compose up -d --build # same root .env; .dockerignore keeps it out of images

## Production Build

```bash
npm run build                 # builds contracts → api → web
npm run start:prod -w api     # node dist/main
npm run start -w web          # next start
```

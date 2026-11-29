# Calorie Tracker

Plain-text calorie and macro tracker powered by Google Gemini. Log meals in natural language, get AI-parsed nutritional breakdowns, and receive meal suggestions tailored to your remaining daily budget.

## Stack

| Layer        | Technology                             | Details                                                                       |
| ------------ | -------------------------------------- | ----------------------------------------------------------------------------- |
| **Monorepo** | npm workspaces                         | `apps/api`, `apps/web`, `packages/contracts`                                  |
| **Frontend** | Next.js 16 (App Router)                | React 19, MUI 9, Tailwind CSS 4, TanStack Query; static export in production  |
| **Backend**  | NestJS 12                              | TypeORM, `@nestjs/config`, Standard Schema validation                         |
| **Database** | PostgreSQL 16                          | Docker Compose for local dev; TypeORM `synchronize: true` (no migrations yet) |
| **AI**       | Google Gemini (`@google/genai`)        | Primary + backup model failover via env vars                                  |
| **Shared**   | `@branz/contracts`                     | Zod 4 schemas and TypeScript types shared across API and web                  |
| **Language** | TypeScript 6 (API), TypeScript 5 (Web) | ESM throughout                                                                |
| **Testing**  | Vitest                                 | Unit tests in API                                                             |
| **Linting**  | oxlint (API), ESLint (Web)             |                                                                               |

## Architecture

```
              ┌──────────────────────────────────┐
              │           NestJS :3001           │
   browser ──▶│  /api/*  ──▶ controllers         │
              │  /*      ──▶ apps/web/out        │
              └───────────────┬──────────────────┘
                              │
                              ▼
                     ┌──────────────┐        ┌──────────────┐
                     │ PostgreSQL   │        │ Gemini API   │
                     │ :5432        │        │ (external)   │
                     └──────────────┘        └──────────────┘
```

- **Web → API:** One origin. In production Nest serves the exported `apps/web/out` build and the `/api` controllers from the same server, so the browser calls `/api/*` directly. In dev `next dev` (:3000) proxies `/api/*` to :3001 through `rewrites` in `next.config.ts`.
- **API → Gemini:** Server-side only. API key never exposed to the client.
- **DB schema:** Managed by TypeORM `synchronize: true` — no migration files. Entities: `Person`, `LogEntry`, `CatalogItem`.

## Environment Variables

One file for everything: `.env` at the repo root (copy from `.env.example`). Docker Compose interpolates it, and the API loads it directly via `ConfigModule` (`envFilePath` resolved from `apps/api/src`/`dist`, so it works regardless of cwd). Container environment variables from Compose take precedence over the file.

| Variable                                                                | Used by | Required | Description                                                         |
| ----------------------------------------------------------------------- | ------- | -------- | ------------------------------------------------------------------- |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` / `POSTGRES_PORT` | compose | No       | Local Postgres credentials and host port                            |
| `DATABASE_URL`                                                          | api     | Yes      | Postgres connection string (`localhost` for dev; compose overrides) |
| `GEMINI_API_KEY`                                                        | api     | Yes      | Google Gemini API key                                               |
| `GEMINI_MODEL`                                                          | api     | No       | Primary model (default: `gemini-2.5-flash`)                         |
| `GEMINI_BACKUP_MODEL`                                                   | api     | No       | Fallback model on primary failure                                   |
| `PORT`                                                                  | api     | No       | API listen port (default: `3001`)                                   |
| `API_PORT`                                                              | compose | No       | Host port published by compose (serves both UI and API)             |
| `WEB_DIST`                                                              | api     | No       | Directory of the exported web build to serve (unset = API only)     |
| `API_URL`                                                               | web     | No       | API base for `next dev` rewrites (default `http://localhost:3001`)  |

The web app needs no env file in dev: `API_URL` defaults correctly. Compose sets `WEB_DIST` on the API container so it serves the exported UI.

## Quick Start (Dev)

```bash
npm install
docker compose up -d postgres
cp .env.example .env
# Set GEMINI_API_KEY in .env
npm run dev                   # contracts + api (:3001) + web (:3000)
```

Open `http://localhost:3000`. A default user is seeded automatically on first API startup.

## Production Locally

docker compose up -d --build # same root .env; .dockerignore keeps it out of images

One container: `http://localhost:3001` serves the UI and `/api`.

## Production Build

```bash
npm run build                          # contracts → api → web (static export to apps/web/out)
WEB_DIST=apps/web/out npm run start:prod -w api
```

`next build` exports static HTML (`output: 'export'`, `trailingSlash`) because every page is a client component; there is no Next.js server in production.

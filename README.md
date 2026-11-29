# Calorie Tracker

Local-first calorie and macro tracker PWA. Log meals in plain text or with photos using your own Google Gemini API key. All data stays in this browser's IndexedDB, the app installs to a home screen, and manual/catalog logging keeps working offline.

## Stack

| Layer          | Technology                      | Details                                                      |
| -------------- | ------------------------------- | ------------------------------------------------------------ |
| **Monorepo**   | npm workspaces                  | `apps/api`, `apps/web`, `packages/contracts`                 |
| **Frontend**   | Next.js 16 (App Router)         | React 19, MUI 9, Tailwind CSS 4, TanStack Query              |
| **Storage**    | IndexedDB                       | Behind a `StorageAdapter` repository boundary                |
| **AI**         | Google Gemini (`@google/genai`) | Browser-side, bring-your-own-key, primary + backup failover  |
| **PWA**        | Web manifest + service worker   | Standalone install, precached app shell, offline banner      |
| **Deployment** | GitHub Pages                    | Static export in `apps/web/out`, GitHub Actions on `main`    |
| **Shared**     | `@branz/contracts`              | Zod 4 schemas and TypeScript types shared across API and web |
| **Language**   | TypeScript 6 (API), TS 5 (Web)  | ESM throughout                                               |
| **Testing**    | Vitest                          | Storage and AI failover tests in web; API service tests      |
| **Linting**    | oxlint (API), ESLint (Web)      |                                                              |

## Architecture

```
                     ┌──────────────────────────────┐
   browser ─────────▶│  Static Next.js app          │
                     │  IndexedDB + service worker  │
                     └──────────────┬───────────────┘
                                    │ user's API key
                                    ▼
                           ┌──────────────────┐
                           │  Gemini API      │
                           └──────────────────┘
```

- **Data:** People, daily logs, catalog items, and targets live in IndexedDB. JSON export/import in Account moves the store between devices.
- **AI:** Requests run in the browser with the key saved in Account. There is no server-side AI proxy.
- **Deployment:** GitHub Pages serves the static export. The legacy NestJS API and PostgreSQL setup remain in `apps/api` for old routes but are not required by the web app.

## Environment Variables

The web app needs no environment variables in development. The Gemini key is entered in **Account** and stored in `localStorage`.

| Variable                               | Used by | Required | Description                                                       |
| -------------------------------------- | ------- | -------- | ----------------------------------------------------------------- |
| `NEXT_PUBLIC_BASE_PATH`                | web     | No       | Sub-path for project Pages, e.g. `/calories`; baked at build time |
| `NEXT_PUBLIC_GEMINI_MODEL`             | web     | No       | Primary browser model (default: `gemini-2.5-flash`)               |
| `NEXT_PUBLIC_GEMINI_BACKUP_MODEL`      | web     | No       | Fallback model on primary failure                                 |
| `GEMINI_API_KEY`                       | api     | Legacy   | Only used by old server-side AI routes                            |
| `GEMINI_MODEL` / `GEMINI_BACKUP_MODEL` | api     | Legacy   | Old server-side model selection                                   |
| `DATABASE_URL`                         | api     | Legacy   | Postgres connection string for old API routes                     |
| `WEB_DIST`                             | api     | No       | Directory of the exported web build to serve (unset = API only)   |

## Quick Start

```bash
npm install
npm run dev        # contracts + web on http://localhost:3000
```

Open the app, create a person, then add your Gemini API key in **Account** to enable AI logging and suggestions. Catalog quick-add and manual logging work without a key.

For the legacy API stack, use `npm run dev:full` and provide the API env vars from the table.

## Static Build

```bash
npm run build      # contracts → web static export in apps/web/out
```

`next build` emits static HTML (`output: 'export'`, `trailingSlash`), a `404.html`, the web manifest, and the service worker. A post-build step writes `out/sw-manifest.json` so the service worker can precache the app shell.

To test a GitHub Pages sub-path locally:

```bash
NEXT_PUBLIC_BASE_PATH=/calories npm run build
```

## GitHub Pages

Push to `main` and the workflow in `.github/workflows/deploy-pages.yml` builds `packages/contracts` and `apps/web`, then publishes `apps/web/out`.

1. In repository **Settings → Pages**, set **Source** to **GitHub Actions**.
2. Optionally set repository variables for `NEXT_PUBLIC_GEMINI_MODEL` and `NEXT_PUBLIC_GEMINI_BACKUP_MODEL`.
3. `NEXT_PUBLIC_BASE_PATH` comes from `actions/configure-pages`; set the repository variable of the same name to override it for a custom host layout.

The service worker and web manifest are scoped to the configured base path.

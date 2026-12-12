# twig.log

Local-first calorie and nutrient tracker PWA. Log meals in plain text or with photos using your own Google Gemini API key. All data stays in this browser's IndexedDB, the app installs to a home screen, and manual/catalog logging keeps working offline.

## Stack

| Layer          | Technology                      | Details                                                     |
| -------------- | ------------------------------- | ----------------------------------------------------------- |
| **Monorepo**   | npm workspaces                  | `apps/web`, `packages/contracts`                            |
| **Frontend**   | Next.js 16 (App Router)         | React 19, MUI 9, Tailwind CSS 4, TanStack Query             |
| **Storage**    | IndexedDB                       | Behind a `StorageAdapter` repository boundary               |
| **AI**         | Google Gemini (`@google/genai`) | Browser-side, bring-your-own-key, primary + backup failover |
| **PWA**        | Web manifest + service worker   | Standalone install, precached app shell, offline banner     |
| **Deployment** | GitHub Pages                    | Static export in `apps/web/out`, GitHub Actions on `main`   |
| **Shared**     | `@branz/contracts`              | Zod 4 schemas and TypeScript types shared across the app    |
| **Language**   | TypeScript 6                    | ESM throughout                                              |
| **Testing**    | Vitest                          | Storage and AI failover tests in web                        |
| **Linting**    | ESLint (Web)                    |                                                             |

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
- **Trends:** The **Trends** tab charts each nutrient over 7 days, 1 month, 3 months, and 1 year, and **Export CSV** produces a daily, dietician- and LLM-ready history for the selected window.
- **AI:** Requests run in the browser with the key saved in Account. There is no server-side AI proxy.
- **Deployment:** GitHub Pages serves the static export from `apps/web/out`.

## Environment Variables

The web app needs no environment variables in development. The Gemini key is entered in **Account** and stored in `localStorage`.

| Variable                       | Used by | Required | Description                                                                      |
| ------------------------------ | ------- | -------- | -------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_BASE_PATH`        | web     | No       | Sub-path for project Pages, e.g. `/calories`; baked at build time                |
| `NEXT_PUBLIC_GEMINI_MODELS`    | web     | No       | Comma-separated browser model fallback order                                     |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | web     | No       | OAuth Web Client ID enabling optional Google Drive backup                        |
| `NEXT_PUBLIC_DRIVE_SYNC_MODE`  | web     | No       | `google`, `gist`, or `mock`; defaults to `mock` in development, `gist` otherwise |

Without overrides, requests try `gemini-3.5-flash-lite`, `gemini-3.8-flash-lite`, `gemini-3.8-flash`, and `gemini-3.6-flash`, then retry the full list once after 200 ms. `NEXT_PUBLIC_GEMINI_MODELS` replaces that list entirely.

### Mock Google Drive locally

Development builds use the local mock by default: connect, Sync now, merges, and deletion tombstones work without OAuth or network access, and snapshots persist in this browser's `localStorage` under `branz_mock_drive_snapshot`. Set `NEXT_PUBLIC_DRIVE_SYNC_MODE=google` to use real Drive in development, or `mock` to force the mock elsewhere. Remove the storage key or disconnect to reset the fake remote.

## Quick Start

```bash
npm install
npm run dev        # contracts + web on http://localhost:3000
```

Open the app, create a person, then add your Gemini API key in **Account** to enable AI logging. Manual logging works without a key.

## Testing

```bash
npm test                          # contracts build + Vitest
npx playwright install chromium   # once per machine
npm run test:e2e                  # builds the static export and runs Playwright against it
```

## Static Build

```bash
npm run build      # contracts → web static export in apps/web/out
```

`next build` emits static HTML (`output: 'export'`, `trailingSlash`), a `404.html`, the web manifest, and the service worker. A post-build step writes `out/sw-manifest.json` so the service worker can precache the app shell.

`npm run preview -w web` serves `apps/web/out` on http://localhost:3101 (`PREVIEW_PORT` overrides).

To test a GitHub Pages sub-path locally:

```bash
NEXT_PUBLIC_BASE_PATH=/calories npm run build
```

## GitHub Pages

Push to `main` and the workflow in `.github/workflows/deploy-pages.yml` builds `packages/contracts` and `apps/web`, then publishes `apps/web/out`.

1. In repository **Settings → Pages**, set **Source** to **GitHub Actions**.
2. Optionally set the repository variable `NEXT_PUBLIC_GEMINI_MODELS` to a comma-separated fallback list.
3. `NEXT_PUBLIC_BASE_PATH` comes from `actions/configure-pages`; set the repository variable of the same name to override it for a custom host layout.

The service worker and web manifest are scoped to the configured base path.

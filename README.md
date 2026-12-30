# twig.log

Local-first calorie and nutrient tracker PWA. Log meals in plain text or with photos using your own Google Gemini API key. All data stays in this browser's IndexedDB, the app installs to a home screen, and manual/catalog logging keeps working offline.

## Stack

| Layer           | Technology                                                       | Details                                                                                                  |
| --------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| **Monorepo**    | npm workspaces                                                   | `apps/web`, `packages/contracts`                                                                         |
| **Frontend**    | Next.js 16 (App Router)                                          | React 19, MUI 9, Tailwind CSS 4, TanStack Query                                                          |
| **Storage**     | IndexedDB                                                        | Behind a `StorageAdapter` repository boundary                                                            |
| **AI**          | Google Gemini Interactions API (`@google/genai`)                 | Browser-side, bring-your-own-key, stateless (`store: false`), primary + backup failover                  |
| **Backup**      | GitHub Gist REST API                                             | Automatic opt-in sync with a browser-stored personal access token                                        |
| **PWA**         | Web manifest + service worker                                    | Standalone install, precached app shell, offline banner                                                  |
| **Deployment**  | GitHub Pages                                                     | Static export in `apps/web/out`, GitHub Actions on `main`                                                |
| **Shared**      | `@branz/contracts`                                               | Zod 4 schemas and TypeScript types shared across the app                                                 |
| **Local-first** | [`@branz/local-first`](https://github.com/colefranz/local-first) | External storage, settings, snapshot, restore, backup, sync, and Gist primitives (0.3.0 release tarball) |
| **Language**    | TypeScript 6                                                     | ESM throughout                                                                                           |
| **Testing**     | Vitest                                                           | Storage and AI failover tests in web                                                                     |
| **Linting**     | ESLint (Web)                                                     |                                                                                                          |

## Architecture

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the module map, Mermaid diagrams, ownership invariants, snapshot/sync flows, and the unchanged physical data contract.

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
- **AI:** Requests run in the browser with the key saved in Account through the stateless Gemini Interactions API (`store: false`). There is no server-side AI proxy.
- **Cloud backup:** Paste a GitHub personal access token once in Account and every change syncs automatically to an unlisted gist; the snapshot never includes the Gemini key.
- **Deployment:** GitHub Pages serves the static export from `apps/web/out`.

## Environment Variables

The web app needs no environment variables in development. The Gemini key and the optional GitHub token are entered in **Account** and stored in `localStorage`.

| Variable                    | Used by | Required | Description                                                       |
| --------------------------- | ------- | -------- | ----------------------------------------------------------------- |
| `NEXT_PUBLIC_BASE_PATH`     | web     | No       | Sub-path for project Pages, e.g. `/calories`; baked at build time |
| `NEXT_PUBLIC_GEMINI_MODELS` | web     | No       | Comma-separated browser model fallback order                      |

Without overrides, requests try `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3.8-flash`, and `gemini-3.6-flash`. Each model is tried at most once with a 2 second timeout. `NEXT_PUBLIC_GEMINI_MODELS` replaces that list entirely.

### Cloud backup

`apps/web/package.json` consumes the `@branz/local-first` 0.3.0 release tarball, which owns the sync session and Gist client mechanics.

Account offers opt-in automatic backup: paste a classic GitHub personal access token with only the `gist` scope once, and this browser keeps an unlisted gist named `twig-log-snapshot.json` in that account up to date. A merge runs when the app opens, and every local change is pushed automatically after a short pause. Failed sessions show **Retry**; there is no manual sync button. Unlisted gists are not private: anyone with the link can read them, so the uploaded snapshot omits the Gemini key; the portable file and transfer code remain the paths that carry it. The connection is stored in `localStorage` under `branz_gist_connection`; legacy `branz_gist_token` and `branz_gist_backup` keys are migrated on first load and removed. Revoke the token in GitHub settings or press **Disconnect** to stop.

## Quick Start

```bash
npm install
npm run dev        # contracts + web on http://localhost:3000
```

Open the app, create a person, then add your Gemini API key in **Account** to enable AI logging. Manual logging works without a key.

## Testing

```bash
npm test                          # contracts build + web Vitest suite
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

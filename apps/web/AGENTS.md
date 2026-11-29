<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project structure

```
src/app           Routes: page.tsx (tracker), catalog/, account/, sign-in/
                  Root layout, providers.tsx (query client + MUI theme + storage), theme.ts, globals.css
src/components    App shell nav + tracker UI: daily log, macro summary, quick log, editors, sheets
src/hooks         useActivePerson (active profile lookup + sign-in redirect)
src/lib           ai-api.ts (browser AI bridge), auth.ts (active user store),
                  storage/ (StorageAdapter, IndexedDB adapter, context, query keys)
```

Every page is a client component, so `next build` runs as a static export (`output: 'export'`, `trailingSlash`) and the Nest API serves `out/` in production.

Data flows through the `StorageAdapter` context, never through REST CRUD calls. `aiApi` is the only module that talks to `/api/ai`; it is a temporary bridge until the browser-side Gemini client lands.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project structure

```
src/app           Routes: page.tsx (tracker), catalog/, account/, sign-in/
                  Root layout, manifest.ts, not-found.tsx, providers.tsx, theme.ts, globals.css
src/components    App shell nav + tracker UI, backup/restore, Gemini key card,
                  offline banner, service-worker registrar
src/hooks         useActivePerson (active profile lookup + sign-in redirect)
src/lib           auth.ts (active user store), storage/ (StorageAdapter, IndexedDB adapter,
                  context, query keys, snapshots), ai/ (browser Gemini client + BYOK key store)
public/sw.js      App-shell service worker
scripts/          generate-sw-manifest.mjs (post-build precache list)
```

Every page is a client component. `next build` runs a static export (`output: 'export'`, `trailingSlash`) to `out/`, deployed to GitHub Pages.

Data flows through the `StorageAdapter` context, never through REST CRUD calls. AI requests run in the browser with the user's own Gemini key.

`NEXT_PUBLIC_BASE_PATH` is baked into the build and must prefix manifest icons, the web manifest scope, and service-worker registration. `npm run build -w web` writes `out/sw-manifest.json`, which the service worker precaches on install.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project structure

```
apps/web             Next.js 16 App Router (:3000): MUI 9 + TanStack Query
packages/contracts   @branz/contracts: Zod schemas and types shared by both
```

The app is a local-first PWA: it persists to IndexedDB and calls Gemini from the browser with the user's own key. `npm run build` produces a static export in `apps/web/out`, which GitHub Pages serves.

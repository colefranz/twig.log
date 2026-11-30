## Project structure

```
apps/web             Next.js 16 App Router (:3000): MUI 9 + TanStack Query
packages/contracts   @branz/contracts: Zod schemas and types shared by both
```

The app is a local-first PWA: it persists to IndexedDB and calls Gemini from the browser with the user's own key. `npm run build` produces a static export in `apps/web/out`, which GitHub Pages serves.

## Key development rules

- **No implementation details in interface JSDoc.** Never mention downstream side effects, storage, caching, or state updates (e.g., "persisted", "saved to DB", "invalidates cache", "updates UI") in interface or prop comments.
- No comments that are based on upstream or downstream information.
- Build from available libraries instead of from scratch
- Build using existing terminology when it exists.
- Build for the happy path and highly probably error cases.
- Unit tests ONLY for core functionality. Happy path tests.
- Be pragmatic, focus on maintainability and code quality at a principal engineer level.
- Class order, most important to least
  - Public -> get/set/ -> privates.
  - Respect CRUD order
  - Group like methods (createFromFoo, createFromBar, read1, read2, update..)

## Working Memory & Scratchpad

- **Never use code comments as breadcrumbs.** Do not leave inline comments explaining cross-file flows, downstream side effects, or "why this connects to X" inside source files. Keep source code strictly self-contained.
- Only promote a note to permanent docs (`ARCHITECTURE.md`) if it represents a non-obvious invariant.

## You should know

A running list of high level architecture/app state is held at `./ARCHITECTURE.md`

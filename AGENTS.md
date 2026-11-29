## Critical

This is a for fun app hosted on LAN for a household.
Be terse. Be brief. Be succinct. Output code and essential commands only.
Skip greetings, explanations, summaries, and conversational filler unless I explicitly ask "why" or "explain."
Always follows coding best practicing for the given framework. Follow Fowler and Uncle Bob and critically avoid anything they would call an antipattern.

## Project structure

```
apps/api             NestJS API (:3001): TypeORM + Gemini
apps/web             Next.js 16 App Router (:3000): MUI 9 + TanStack Query
packages/contracts   @branz/contracts: Zod schemas and types shared by both
```

In development `next dev` proxies `/api/*` to `apps/api` through `next.config.ts` rewrites. The production build is a static export (`apps/web/out`) served by `apps/api`, so UI and API share one origin.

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
- Only promote a note to permanent docs (`ARCHITECTURE.md` or module scoped `AGENTS.md`) if it represents a non-obvious invariant.

## You should know

We have a rough roadmap at ROADMAP.md. You should update it as we finish and add new items. Product decisions only.

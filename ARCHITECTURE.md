# Architecture

twig.log is a local-first, browser-only PWA. All user data lives in IndexedDB; AI calls go directly from the browser to Gemini with the user's own key; GitHub Gist sync is optional. The external [`@branz/local-first`](https://github.com/colefranz/local-first) 0.3.0 package provides generic IndexedDB, key-value settings, snapshot lifecycle, restore state, backup transport, sync orchestration, and Gist client primitives with no domain logic; `packages/contracts` is the shared contract and nutrient kernel; `apps/web/src/core` contains headless domain modules; `apps/web/src/lib`, hooks, components, and routes form the React/app adapter shell.

## System shape

```mermaid
flowchart TB
  subgraph Browser["Browser: static Next.js app"]
    Views["Routes + components"]
    Bindings["App bindings<br/>StorageProvider · SyncProvider · useSnapshotRestore<br/>useGeminiKeyEditor · api-key cache"]
    Core["Core modules<br/>Identity · People · Journal · Snapshot<br/>Transports · Trends · AI"]
    Adapters["Adapters<br/>IndexedDB storage · file/clipboard IO<br/>KeyValue · sync/Gist binding · Google GenAI client"]
  end

  Contracts["@branz/contracts<br/>Zod schemas · types · nutrient kernel"]
  IDB[("IndexedDB<br/>branz-calories v2")]
  LS[("localStorage<br/>identity · onboarding · gist keys")]
  Gemini["Gemini API"]
  Gist["GitHub Gist API"]

  Views --> Bindings
  Bindings --> Core
  Views --> Core
  Core --> Contracts
  Core --> Adapters
  Adapters --> IDB
  Adapters --> LS
  Adapters --> Gemini
  Adapters --> Gist
```

- `core/*` is React-free and storage-format-aware only through ports/contracts.
- `lib/*` contains browser adapters and app bindings over the core modules. Views and hooks import core domain modules directly; no passthrough re-export facades remain under `lib/*`.
- No server exists in the app path: static export, client-side IndexedDB, direct BYOK AI calls, and optional direct GitHub API calls.

## Module map

```mermaid
flowchart LR
  Contracts["@branz/contracts<br/>snapshot v1 · stored records<br/>nutrient registry · TDEE"]

  subgraph Core["apps/web/src/core"]
    Storage["Storage<br/>IndexedDB ports · transactions · clock"]
    Identity["Identity<br/>active person · onboarding markers"]
    People["People<br/>profiles · nutrient settings"]
    Journal["Journal<br/>logs · catalog projection"]
    Snapshot["Snapshot<br/>validate · reconcile · apply<br/>key policy · events"]
    Transports["Transports<br/>file · clipboard code"]
    Trends["Trends<br/>windows · chart series · CSV"]
    AI["AI<br/>parseMeals · recalc drafts"]
    Queue["Queue<br/>offline meal outbox · retry schedule"]
    Shared["Shared<br/>presentation · normalize · sum · uuid"]
  end

  LocalFirst["@branz/local-first (external)<br/>storage · settings · snapshot · backup · sync · gist"]

  Identity --> People
  Identity --> LocalFirst
  Storage --> LocalFirst
  Transports --> LocalFirst
  People --> Storage
  Journal --> Storage
  Snapshot --> LocalFirst
  Snapshot --> Storage
  Transports --> Contracts
  People --> Contracts
  Journal --> Contracts
  Snapshot --> Contracts
  Trends --> Contracts
  AI --> Contracts
  AI --> Shared
  Queue --> Contracts
  Storage --> Contracts
```

| Module                            | Owns                                                                                                                                                                                                                                              | Does not own                                                            |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `core/storage`                    | The unchanged `branz-calories` v2 stores/indexes and record codecs over `@branz/local-first` transactions, clock, and `onWrite`                                                                                                                   | Domain rules, projections, sync policy, key transport policy            |
| `core/people`                     | Profile CRUD, settings updates, TDEE-derived targets, atomic delete tombstones across people/logs/catalog                                                                                                                                         | Active-person pointer, journal reads                                    |
| `core/people/settings-session.ts` | Pure nutrient-settings draft reducer and dirty check                                                                                                                                                                                              | Persistence, React state                                                |
| `core/identity`                   | Active-person pointer, onboarding session/completion keys, rename/select/sign-out/forget                                                                                                                                                          | Person records, UI routing                                              |
| `core/journal`                    | Log/catalog commands, eaten-only catalog projection in the same write transaction, slim day/range reads                                                                                                                                           | React, cache keys, AI transport                                         |
| `core/snapshot`                   | Snapshot v1 domain callbacks for the `@branz/local-first` snapshot engine (validation/normalization/equality/reconcile, Gemini-key transport policy, staged/outcome/event shapes), replace/apply API, `dirty` → origin mapping, sync-port adapter | File/clipboard IO, snapshot lifecycle mechanics, sync scheduling, React |
| `core/transports`                 | Raw file JSON, clipboard `twiglog1.` codec; declares `carriesSecrets` via `@branz/local-first` backup primitives                                                                                                                                  | Schema policy, key stripping, merge, replace                            |
| `core/trends`                     | Pure trend windows, bucket/point/average calculation, CSV formatting/filename                                                                                                                                                                     | Storage reads, chart rendering                                          |
| `core/ai`                         | Gemini prompts/schema, draft parsing/clamping, stateless Interactions API failover with per-model timeouts via injected API-key getter and model client                                                                                           | API-key storage/cache, log/catalog persistence                          |
| `core/queue`                      | Offline meal outbox schema, reconnect/interval retry scheduling, queue state and persistence port                                                                                                                                                 | Gemini calls, IndexedDB, React                                          |
| `core/shared`                     | Pure nutrient presentation, name normalization, totals, typed-object helpers, UUID                                                                                                                                                                | Storage, transports                                                     |

### App bindings and compatibility layer

`lib/storage/indexed-db/indexed-db-storage-adapter.ts` creates one shared `IndexedDbDatabase`, a core `Storage`, a core `Snapshot`, and the legacy `StorageAdapter` facade (`createIndexedDbRuntime`). `StorageProvider` exposes the adapter, Snapshot, and runtime contexts, hydrates the Gemini key, and subscribes once to Snapshot applied events to refresh the cached key and invalidate React Query caches. `hooks/useSnapshotRestore.ts` wraps the package `createRestoreController` with app-owned messages and `isBackupError` mapping; backup components use its `runStage`/`apply` flow.

`lib/ai/api-key.ts` owns the in-memory key cache and the one-time legacy `branz_gemini_api_key` localStorage migration into IndexedDB settings. `lib/ai/gemini.ts` wires core AI to that key cache and the Google GenAI adapter. `lib/queue/offline-queue-context.tsx` wires the core queue to the IndexedDB settings store, `gemini.parseMeals`, and Journal writes; the home screen surfaces queued items in a persistent banner that opens a responsive queue sheet. `lib/sync` owns the Gist connection store (`branz_gist_connection`), app-owned sync error messages, and the browser sync controller; `SyncProvider` builds the controller from `@branz/local-first/sync` and `@branz/local-first/gist`, forwards only `origin === 'local'` writes to `markLocalChange()`, and starts catch-up on mount. `core/snapshot/sync-port.ts` adapts the app Snapshot to the package sync port, using `applyRemote` with `{ dirty: false }`.

The remaining legacy surface is limited to live adapters: the `StorageAdapter` modules under `lib/storage/indexed-db/` (still consumed by existing views and tests), browser auth/onboarding adapters, the sync connection adapter in `lib/sync`, the BYOK key cache/binding in `lib/ai`, and browser identity/onboarding wrappers. Core tests live beside core modules; dead compatibility facades and their duplicate tests were removed.

## Physical data contract

The physical shape is frozen; the rewrite added no migration.

- **IndexedDB:** `branz-calories`, version `2`; stores `people(id)`, `logEntries(id)`, `catalogItems(id)`, `settings(key)`. Indexes: unique `people.by_name_key`, `logEntries.by_person`, `logEntries.by_person_date`, `catalogItems.by_person`, unique `catalogItems.by_person_name`. Stored records retain `updatedAt`, `deletedAt`, `nameKey`, `normalizedName`. The device-local offline queue lives in the `settings` store under `offlineQueue` and is not part of snapshots.
- **Snapshot wire format:** `StorageSnapshot` version `1` everywhere (`.json` file, `twiglog1.` transfer code, `twig-log-snapshot.json` gist).
- **localStorage keys:** `calorie_tracker_user`, `branz_onboarding_session`, `branz_onboarding_done_<personId>`, `branz_gist_connection`; legacy `branz_gemini_api_key`, `branz_gist_token`, and `branz_gist_backup` are only read for migration then removed.

Tombstones (`deletedAt`) are preserved in snapshots and merges so deleted records cannot be resurrected by another device.

## Snapshot and restore flow

One Snapshot module owns all backup semantics, with generic lifecycle and restore mechanics delegated to `@branz/local-first/snapshot`:

- `createSnapshotEngine` owns export timestamping, validation/staging orchestration, apply write/outcome/event ordering, isolated applied-event listeners, and subscriptions; the app supplies schema, merge, key-policy, outcome, and event callbacks.
- `exportLocal()` reads full local state including the Gemini key when present.
- `validate` / `normalize` repair old snapshots (duplicate people are collapsed and dependent records remapped) without changing the wire shape.
- `reconcile(local, remote)` unions records by `id` and picks newest `updatedAt`; duplicate people by `nameKey` are remapped, tombstones win over older live copies, catalog rows are unique per person + normalized name, and the key prefers local then remote.
- `keyPolicy.forTransport(snapshot, transport)` strips the Gemini key only for transports with `carriesSecrets: false` (gist). File and clipboard carry the key.
- `apply(snapshot, { dirty })` writes normalized data, preserves a local key when the incoming snapshot has none, maps `dirty` to `origin: 'local'`/`'remote'`, returns `{ counts, hasKey, dirty, people }`, and awaits the applied event.
- `createRestoreController` owns restore `idle`/`staging`/`applying` state, stale-request protection, retry-preserving staged payloads, and error/notice/source transitions; `hooks/useSnapshotRestore.ts` adapts it to React with app-supplied messages and error mapping.

```mermaid
sequenceDiagram
  actor User
  participant Flow as Backup flow<br/>useSnapshotRestore + dialog
  participant Controller as Restore controller<br/>(@branz/local-first/snapshot)
  participant Source as File / Clipboard transport
  participant Snap as Snapshot module
  participant Store as Storage (IndexedDB)
  participant Event as StorageProvider snapshot listener
  participant Key as Gemini key cache
  participant Query as TanStack Query cache

  User->>Flow: choose file / restore clipboard code
  Flow->>Controller: runStage(readRaw)
  Controller->>Source: readRaw()
  Source-->>Controller: raw payload
  Controller->>Snap: stage(raw)
  Snap-->>Controller: normalized snapshot + counts + hasKey
  Controller-->>Flow: staged state
  Flow->>User: one confirm dialog
  User->>Flow: confirm Replace data
  Flow->>Controller: apply()
  Controller->>Snap: replace(snapshot)
  Snap->>Store: writeAll() (origin: 'local', preserves local key if keyless)
  Snap->>Event: await snapshot-applied event (dirty: true)
  Event->>Key: refresh key
  Event->>Query: invalidate all queries
  Snap-->>Controller: outcome { counts, hasKey, people }
  Controller-->>Flow: success notice / staged cleared
  Flow->>User: success notice / onRestored
```

A user restore uses `dirty: true`, which marks an active sync upload pending. A remote-applied snapshot uses `dirty: false` and must not start an upload loop; the snapshot engine maps those options to `origin: 'local'` and `origin: 'remote'`.

## Sync flow

Sync mechanics live in `@branz/local-first/sync` and `@branz/local-first/gist`. The app owns the connection store, the sync port adapter, error copy, and the browser controller wiring; it does not implement snapshot merge math, schema validation, key stripping, or GitHub request handling itself.

- `@branz/local-first/sync` owns `createSnapshotSyncSession`: catch-up read/reconcile/push, debounced local pushes, online retry, session state, and disposal.
- `@branz/local-first/gist` owns `verifyGistToken` and `createGistRemote`, including Gist discovery, creation, updates, and JSON parsing.
- `lib/sync/sync-controller.ts` wires both to the app `Storage` and `Snapshot`, persists `{ token, gistId }` in `branz_gist_connection`, maps typed failures to app messages, and guards connection generations.
- `core/snapshot/sync-port.ts` adapts `Snapshot` to `SnapshotSyncPort`; `applyRemote` calls `snapshot.apply(value, { dirty: false })`.

```mermaid
sequenceDiagram
  participant Sync as SyncController
  participant Session as @branz/local-first/sync
  participant Remote as @branz/local-first/gist
  participant Snap as Snapshot module
  participant Store as Storage
  participant Event as Snapshot applied event

  Note over Sync: app start catch-up · debounced local write · online retry
  Sync->>Session: start()
  Session->>Remote: read()
  alt no remote snapshot
    Session->>Snap: exportLocal()
    Session->>Remote: write(keyless snapshot)
  else remote snapshot
    Session->>Snap: validate + normalize + reconcile
    opt merged differs from remote
      Session->>Remote: write(keyless merged snapshot)
    end
    Session->>Snap: applyRemote(merged)
    Snap->>Store: writeAll(origin: 'remote')
    Snap->>Event: emit snapshot-applied
  end
```

`Storage.onWrite` emits `{ stores, origin }`; `SyncProvider` forwards only `origin === 'local'` writes to `session.markLocalChange()`, which schedules a debounced push without reading the remote. Remote applies use `origin: 'remote'` and never mark local changes, so they cannot trigger a push. Gist capability is `carriesSecrets: false`; a keyless remote snapshot applied locally preserves any local Gemini key.

Connection metadata is stored as `{ token, gistId }` under `branz_gist_connection`; legacy `branz_gist_token` and `branz_gist_backup` keys are migrated on first read and cleared, and older stale cloud-backup keys are removed on startup. A deleted remote gist is recreated by finding it again by filename.

## Journal and identity write paths

Journal writes and catalog projection share one IndexedDB transaction: eating a food creates or revives its catalog row and bumps `logCount`/newest values atomically. Planned entries do not enter the catalog until marked eaten. People deletion tombstones the person and all of their log/catalog rows in one transaction.

```mermaid
sequenceDiagram
  participant UI as Home / Catalog
  participant Journal as core Journal
  participant Store as core Storage (single transaction)

  UI->>Journal: log / plan / quickLog / edit / markEaten
  Journal->>Store: journal.write(transaction)
  Store->>Store: logEntries put/add + catalog projection (eaten only)
  Store-->>Journal: stored records
  Journal-->>UI: mapped LogEntry / CatalogItem
  UI->>UI: invalidate day + catalog queries
```

Identity owns browser-local keys: `calorie_tracker_user`, `branz_onboarding_session`, and `branz_onboarding_done_<personId>`. `browserIdentity` publishes changes through a browser event plus `storage` events; React reads it through `useActiveUser`. Forget/rename/delete coordinate through the Identity/People boundary without views reading localStorage directly.

## Trends and AI boundaries

```mermaid
flowchart LR
  Journal["core Journal range/day"] --> Trends["core Trends<br/>window · buildNutrientTrends · toCsv"]
  People["core People targets/states"] --> Trends
  Trends --> TrendsUI["/trends cards + CSV download"]

  UI["Home / FoodEditor"] --> Binding["lib/ai/gemini binding<br/>browser key + Google adapter"]
  Binding --> CoreAI["core AI<br/>createGemini · prompts/schema · failover"]
  CoreAI --> Drafts["draft NutrientEntryInput[] /<br/>RecalculatedNutrientsResponse"]
  Drafts --> UI
  UI --> Journal
```

- Trends is pure read-side computation over a journal range plus a person's targets/states; it has no storage or React imports.
- AI produces drafts only. Callers persist drafts through Journal/People; core AI has no storage dependency and receives API-key and model-client functions through its options. Parsed meal drafts carry a per-item rationale alongside nutrients; callers strip it before persistence and may surface it in a transient toast. The default Google GenAI adapter is the only place that calls the SDK client.

## Invariants to preserve when changing code

1. **One snapshot contract, one merge rule.** Do not reimplement normalize/merge/key policy in UI, transports, or sync.
2. **Transport capability, not transport policy.** File/clipboard carry the Gemini key; gist does not. Transports move bytes only.
3. **Dirty semantics live at the Snapshot/Sync seam.** User restores are dirty; remote applies are not.
4. **Snapshot applied side effects happen once.** Key refresh and query invalidation subscribe to the Snapshot event; do not duplicate them in views or sync.
5. **Storage stays physical.** No schema/version/index changes or migrations; domain semantics live in core modules.
6. **AI never persists.** AI returns drafts; Journal owns log/catalog writes and projection. Failed or offline AI meal submissions are retried through the offline queue binding, never inside core AI.
7. **Legacy imports remain thin.** `lib/*` compatibility files should re-export or adapt core code rather than accumulating duplicate rules.

## Verification

- Vitest covers contracts, physical storage contracts, People/Identity, Journal projection, Snapshot merge/key policy/apply, raw transports, Sync scenarios, Trends, and AI parsing/failover.
- Playwright covers the static export UI including logging/AI mocks, planning, sign-in/restore, onboarding, TDEE, and Trends CSV download.
- `npm test`, `npm run lint -w web`, `npx tsc --noEmit -p apps/web/tsconfig.json`, Prettier, and `npm run build` are the required local verification set.

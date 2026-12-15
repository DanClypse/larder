# Larder design

## Overview

Larder is one TypeScript code base in three npm workspaces. The web client is an installable React app that keeps the household's data in the browser (IndexedDB) and works on it offline. Every change is recorded as an operation in a local outbox. The server is a single Node.js process (Fastify) that stores everything in one SQLite file, applies operations in one order per household, and sends the resulting records back. All rules that both sides need (units, quantities, matching, shopping list, how an operation changes a record) live in a shared `domain` package, so the client gives the same answers offline as the server does online.

```mermaid
flowchart LR
  subgraph phone[Browser or installed app]
    ui[web: React views] --> store[web: local store, IndexedDB]
    ui --> outbox[web: outbox]
    sw[web: service worker]
  end
  subgraph server[Docker container]
    api[server: Fastify API] --> db[(SQLite file)]
    push[server: reminder job]
  end
  outbox -->|POST /sync/push| api
  api -->|GET /sync/pull| store
  api -.->|SSE: new changes| ui
  push -->|Web Push| sw
  api -->|lookup on, barcode only| off([Open Food Facts])
```

The sync protocol in detail: [flows/sync.md](flows/sync.md).

## Modules

| Module                    | Responsibility                                                                                                               | Depends on                |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| `packages/domain`         | Quantities and units (exact arithmetic), recipe matching, shopping list, operation types and `applyOperation`, export schema | nothing (pure TypeScript) |
| `apps/server` auth        | Accounts, password hashing, sessions, sign-in throttling, invites                                                            | domain, db                |
| `apps/server` households  | Households, memberships, roles, settings; the authorization check every route uses                                           | domain, db                |
| `apps/server` sync        | Push (validate, authorize, apply operations, assign sequence numbers), pull, change notifications over Server-Sent Events    | domain, db                |
| `apps/server` data        | Export to and import from the documented JSON format, format migrations                                                      | domain, db                |
| `apps/server` lookup      | Open Food Facts proxy, only when the household turned it on                                                                  | households                |
| `apps/server` reminders   | Daily job per household; Web Push encryption (RFC 8291) and VAPID (RFC 8292) with `node:crypto`                              | households, db            |
| `apps/server` db          | SQLite through `node:sqlite`, Kysely query builder, migrations                                                               | nothing                   |
| `apps/web` store          | IndexedDB through Dexie: server records, outbox, sync cursor                                                                 | domain                    |
| `apps/web` sync           | Push the outbox, pull changes, rebase pending operations on new server state, status for AC-43                               | store, domain             |
| `apps/web` views          | Screens built from React Aria Components; every read comes from the store, every write is an operation                       | store, sync, domain       |
| `apps/web` scanner        | Camera barcode reading with the `barcode-detector` ponyfill and a self-hosted wasm file                                      | views                     |
| `apps/web` service worker | Precached app shell (vite-plugin-pwa, `injectManifest`), push notifications                                                  | nothing                   |

## Data

### Server (SQLite)

- `accounts` (id, username, scrypt hash, administrator flag, created), `sessions` (SHA-256 of token, account, expiry), `sign_in_failures` (account, time) for AC-10, `invites` (SHA-256 of code, household, role, expiry, used).
- `households` (id, name, settings JSON, `seq`: last sequence number), `memberships` (household, account, role).
- Data tables, one per kind: `locations`, `products`, `barcodes`, `lots`, `recipes`, `recipe_ingredients`, `plan_entries`, `list_lines`. Every row has `household_id`, `id` (UUID made on the client), `version` (the `seq` of its last change), `field_versions` (JSON: field name to `seq`), `deleted_at` and `pending_delete`.
- `conflicts` (household, record, field, value, from device, `seq`): conflict copies until a member resolves them (AC-46).
- `changes` (household, `seq`, table, record id): which records changed at each sequence number; pull reads it.
- `applied_ops` (household, operation id, result): makes a repeated push return the same result instead of applying twice.
- `push_subscriptions` (account, device, endpoint, keys).

Quantities are stored as a decimal string with at most 6 fractional digits plus a unit code. All arithmetic converts them to exact fractions of `bigint` in `domain`; conversion factors are exact fractions (1 lb = 45359237/100000 g, 1 US cup = 473176473/2000000 ml), so AC-16 holds without rounding until display.

Migrations are numbered Kysely migrations, run at start in one transaction; the server refuses to start on a database newer than itself.

### Client (IndexedDB)

The same records as the server sends them, the outbox (operations not yet acknowledged, in order), the household's last pulled `seq`, and the last account and household used. The client asks for persistent storage (`navigator.storage.persist()`) on first start.

### Stable contracts

- **Export file:** JSON, UTF-8, one object with `format: "larder-export"`, `formatVersion`, `exportedAt` and one array per data kind. Ids are UUIDs, dates ISO 8601, quantities decimal strings with unit codes. Described field by field in `docs/export-format.md` with a JSON Schema in `docs/export.schema.json`. A newer `formatVersion` only adds fields or comes with a migration from every older version (AC-59).
- **Sync protocol:** versioned (`protocol: 1` on every request). The server answers an unsupported version with 426 and the client shows "update needed" without touching the outbox.
- **HTTP API:** JSON under `/api/v1`, documented from the TypeBox schemas.

## Runtime

### Sync

- Each change a person makes becomes an operation with a UUID, the device id, and the record versions it was based on. The client applies it to its local copy at once (optimistic) and appends it to the outbox.
- Operations state intent, not results: `create`, `set` (one field, with the field version it saw), `adjust` (a signed quantity change of one lot), `move` (quantity from one lot to a location), `delete` (with the record version it saw), `resolve` (pick a conflict copy).
- **Push:** the client sends outbox operations in order, in batches of up to 100. The server checks the session and role (viewers cannot push, AC-03), then applies each operation in one SQLite transaction per batch with `applyOperation` from `domain`, increments the household `seq`, and records the operation id. Results are `applied`, `conflict` (applied, with a conflict copy) or `rejected` (with a reason, such as a removed membership).
- **Merge rules** (REQ-SYNC-02): `adjust` and `move` add up, so concurrent uses never conflict (AC-45); a quantity that would go below zero becomes zero and the difference is stored as a conflict copy. A `set` whose field version is older than the stored one still applies, and the value it replaced is stored as a conflict copy (AC-46). A `delete` based on an older record version marks the record `pending_delete` instead of deleting it (AC-47). Nothing an operation carries is ever dropped: it is applied, stored as a conflict copy, or rejected back to the device that still holds it.
- **Pull:** the client asks for changes after its `seq` and gets the current state of every changed record, plus deletions. It replaces its copies, then re-applies the operations still in its outbox on top (rebase). The server is the only order, so all devices converge once their outboxes are empty (AC-48).
- **Notification:** an open client holds a Server-Sent Events stream per household; the server sends the new `seq` after each push, and the client pulls. Without the stream the client pulls every 30 seconds while visible and on `online` events (AC-42).
- Deleted records stay as tombstones for 180 days. A device whose `seq` is older than the oldest tombstone gets a full snapshot instead of changes; its outbox still applies (AC-49).
- **Removed members** (AC-11): every later push and pull of that household returns 403 with `membership_removed`. The device then deletes all of that household's records. Its own rejected outbox operations are the one exception: they stay, shown as a list of unsent changes the person can copy as text or dismiss, and are deleted when dismissed. They hold only what that person typed, so no household data outlives the membership.

### Requests and errors

- Fastify with TypeBox schemas validates every request and response. Errors are JSON `{ code, message }` with stable `code` values the client maps to text.
- Every data route goes through one `authorize(account, household, action)` check (REQ-SEC-01), tested for each route.
- Sessions: a random 32 byte token in an `HttpOnly`, `SameSite=Lax` cookie, `Secure` when `LARDER_PUBLIC_URL` is https; only its SHA-256 is stored. Mutating requests must carry a matching `Origin`.
- Passwords: `crypto.scrypt` with a per-account salt (no native dependency).

### Background work

- The reminder job runs once a minute, finds households whose local reminder hour has come and whose items entered the window, and sends at most one push per device per day (AC-51). Expired push subscriptions (404 or 410 from the push service) are deleted.
- Push messages go to the push service of the device's browser (the endpoint the browser gave at subscription). That is the only outbound traffic besides Open Food Facts, and it exists only on devices that turned notifications on. AC-64's network test runs with lookup and notifications off, the defaults.
- Open Food Facts lookups go from the server, never from the phone, with only the barcode in the URL and a fixed `User-Agent: Larder/<version>`; results are cached per barcode for 30 days (REQ-SCAN-02, REQ-PRIV-01).

### Configuration

Environment variables only: `LARDER_DATA_DIR` (default `/data`), `LARDER_PORT` (default 8080), `LARDER_PUBLIC_URL` (needed for cookies, invites and push), `LARDER_LOG_LEVEL`. VAPID keys are generated on first start and kept in the data directory. TLS is the reverse proxy's job; the README shows a Caddy example.

### Packaging

One Docker image, `node:24-slim` based (D-15), built for `linux/amd64` and `linux/arm64` with Docker Buildx. It runs as a non-root user, keeps all state in the `/data` volume, and serves the built client as static files from the same origin as the API.

## Decisions

### D-01: npm workspaces with a shared domain package

Choice: `packages/domain`, `apps/server`, `apps/web` in one repository with npm workspaces. Because: offline answers must match online ones (REQ-SYNC-01, REQ-RCP-02, REQ-SHOP-01), so both sides run the same code. Not used: separate repositories (versions drift); Nx or Turborepo (not needed at this size).

### D-02: TypeScript 6.0, strict

Choice: TypeScript 6.0.3, pinned. Because: `typescript-eslint` 8.76 supports TypeScript below 6.1 only, and type-aware linting guards REQ-SEC-01 and the no floating promises rule. Not used: TypeScript 7.0 (no `typescript-eslint` support yet; revisit when it has).

### D-03: React 19 with React Aria Components

Choice: React 19.3, React Aria Components 1.23 (Apache 2.0), React Router 8.5. Because: React Aria gives keyboard, focus and screen reader behavior for dialogs, menus, date pickers and grids that WCAG 2.2 AA needs (REQ-A11Y-01), and React is the most common skill for a team to take over. Not used: Svelte (smaller bundle, fewer accessible component libraries); a UI kit with its own styling (fights the accessibility rules on contrast and focus).

### D-04: Vite with vite-plugin-pwa (injectManifest)

Choice: Vite 8.4, vite-plugin-pwa 2.0 with `strategies: 'injectManifest'`, `srcDir: 'src'`, `filename: 'sw.ts'`; Workbox 7.4 precaching. Because: installable app and offline shell (AC-40, AC-41), and a hand-written service worker for push (AC-51). Not used: `generateSW` (no custom push handler); no service worker (no offline start).

### D-05: Operation log with server order, not a CRDT library

Choice: intent operations, applied by the server in one order per household, with the merge rules above. Because: roles must be enforced on the server before a change exists (AC-03), quantity changes must add up (AC-45), and conflicts must keep both values visibly (AC-46, AC-47); one server order gives convergence (AC-48) with no extra dependency. Not used: Automerge or Yjs (documents merge on the client, so a viewer's change already exists everywhere before the server can refuse it, and a whole household history grows without bound); RxDB (its own replication protocol and conflict handlers, a large dependency for what the operation log does); PowerSync or ElectricSQL (a separate sync service beside the API, too heavy for a Raspberry Pi).

### D-06: Dexie over IndexedDB

Choice: Dexie 4.4 (Apache 2.0). Because: transactions across the record stores and the outbox keep a change and its operation together across restarts (AC-41); live queries update views after a pull. Not used: raw IndexedDB (verbose, easy to get transactions wrong); localStorage (size limits, no transactions).

### D-07: Fastify 5 with TypeBox

Choice: Fastify 5.12, `@fastify/type-provider-typebox` 6.3 (its peer is `typebox` 1.x), `typebox` 1.4, `@fastify/cookie` 11.1, `@fastify/static` 11.0. Because: low overhead per request on a Raspberry Pi (REQ-PERF-01), schema validation on every route, and one schema source for types and API docs. Not used: Express (no schema validation built in); NestJS (heavy start up and memory against AC-61); Hono (fine, but fewer maintained plugins for cookies and static files).

### D-08: SQLite through node:sqlite and Kysely

Choice: SQLite in WAL mode through `node:sqlite` (`DatabaseSync`; stability 1.2 release candidate since Node 24.15.0) and Kysely 0.29 with a small adapter: Kysely's `SqliteDialect` needs `prepare()` and statements with `reader`, `all()`, `iterate()` and `run()`; `StatementSync` has all of these except `reader`, which the adapter derives from `columns().length > 0`. Because: one file to back up, no database server on a Raspberry Pi (REQ-PLAT-01, REQ-PERF-01), and no native module to compile for arm64. Not used: better-sqlite3 13.2 (native build or prebuilt download per architecture; the fallback if `node:sqlite` changes, since it fits the same adapter); PostgreSQL (a second container and more memory); an ORM such as Prisma (query engine binary, memory).

### D-09: Barcode reading with the barcode-detector ponyfill, self-hosted

Choice: `barcode-detector` 3.2 (MIT) from `barcode-detector/ponyfill`, formats `ean_13`, `ean_8`, `upc_a`, `upc_e`, with `prepareZXingModule({ overrides: { locateFile } })` pointing at the wasm file served and precached by Larder. Because: the native `BarcodeDetector` is not available in every supported browser (MDN lists it as limited availability), and the ponyfill loads its wasm from jsDelivr by default, which REQ-PRIV-01 forbids. Not used: native `BarcodeDetector` only (fails AC-67 browsers); QuaggaJS (last published in 2022). `@ericblade/quagga2` (MIT, maintained) is the alternative the barcode spike tries if the ponyfill misses AC-19.

### D-10: Web Push implemented with node:crypto

Choice: RFC 8291 encryption and RFC 8292 VAPID in the reminders module, with `node:crypto` (ECDH P-256, HKDF, AES-128-GCM, ES256), tested against the RFC 8291 example. Because: opt-in push per device (AC-51, issue #7) and the dependency rule (the `web-push` package is MPL 2.0, issue #9). Not used: `web-push` (license); email (needs SMTP, not chosen in #7's default). On iOS, push works only for web apps added to the Home Screen (iOS 16.4 and later); the settings screen says so.

### D-11: Exact quantities as bigint fractions

Choice: a `Quantity` type in `domain` with a `bigint` numerator and denominator and a unit code. Because: AC-16 requires exact conversion, and summing many small uses in floating point drifts (AC-14, AC-35). Not used: floating point numbers (drift); a decimal library (another dependency for a few operations).

### D-12: Export as documented JSON

Choice: one JSON file with a JSON Schema (draft 2020-12) in `docs/`. Because: open, documented and readable by any tool (AC-55). Not used: a SQLite file (ties the format to Larder's tables); CSV (cannot hold recipes and plans without many files).

### D-13: Tests: Vitest, fast-check, Playwright, axe-core

Choice: Vitest 5.1 for `domain` and `server`; fast-check 4.11 (MIT) for property tests of sync convergence and quantity arithmetic; Playwright 1.66 (Apache 2.0) for end-to-end tests; `@axe-core/playwright` 4.14 as a development dependency only (MPL 2.0, issue #9); autocannon 9.0 (MIT) for the load test. Because: AC-48 needs generated operation sequences, AC-62 needs an automated WCAG check, and AC-60 needs a repeatable load. Not used: Jest (slower with ESM and TypeScript); k6 (a separate binary outside npm).

Coverage of AC-67: CI runs the end-to-end tests in Playwright's Chromium, Firefox and WebKit, each also with phone emulation. Those engines are not the browsers people install, so before each release the same flows run by hand on Safari on iOS, Chrome on Android and Edge on desktop, and the release PR lists what ran.

### D-14: One container, same origin

Choice: the server serves the client, the API and the event stream from one origin and one image. Because: one command to run (AC-66), cookies without cross-site rules, and a strict Content Security Policy that blocks any other host (AC-64). Not used: a separate static file server or CDN (a second container; a third party host).

### D-15: Node.js 24 LTS, tested on 26

Choice: Node.js 24 (LTS "Krypton", 24.24.0 at the time of writing), minimum 24.15.0, in development, CI and the Docker image; CI also runs the tests on Node 26 (LTS "Lithium"). Because: `node:sqlite` is a release candidate from 24.15.0 (D-08), Fastify 5's support table does not list Node 26 yet (RISK-13), and 24 has security support into 2028. Moving the image to 26 is a one line change once CI is green there. Not used: Node 26 now (Fastify support not stated); Node 22 (no `node:sqlite` release candidate).

### Dependency list

Every runtime and development dependency the plan adds. Versions are the minimum; each is pinned in `package-lock.json`.

| Package                                           | Version           | License    | Used by         | Why                                                         |
| ------------------------------------------------- | ----------------- | ---------- | --------------- | ----------------------------------------------------------- |
| `react`, `react-dom`                              | 19.3              | MIT        | web             | D-03                                                        |
| `react-aria-components`                           | 1.23              | Apache 2.0 | web             | D-03, accessible widgets                                    |
| `react-router`                                    | 8.5               | MIT        | web             | D-03, views and deep links (invites)                        |
| `dexie`                                           | 4.4               | Apache 2.0 | web             | D-06                                                        |
| `barcode-detector`                                | 3.2               | MIT        | web             | D-09 (brings `zxing-wasm` 3.1, MIT)                         |
| `workbox-window`                                  | 7.4               | MIT        | web             | D-04, service worker updates                                |
| `workbox-precaching`, `workbox-routing`           | 7.4               | MIT        | web             | D-04, the service worker's precache and app shell route     |
| `fastify`                                         | 5.12              | MIT        | server          | D-07                                                        |
| `@fastify/type-provider-typebox`, `typebox`       | 6.3, 1.4          | MIT        | server, domain  | D-07, schemas and types                                     |
| `@fastify/cookie`, `@fastify/static`              | 11.1, 11.0        | MIT        | server          | D-07, sessions and the built client                         |
| `kysely`                                          | 0.29              | MIT        | server          | D-08                                                        |
| `vite`, `@vitejs/plugin-react`                    | 8.4, 6.3          | MIT        | web (build)     | D-04; the plugin's other peers are optional and not used    |
| `vite-plugin-pwa`, `workbox-build`                | 2.0, 7.4          | MIT        | web (build)     | D-04                                                        |
| `typescript`                                      | 6.0.3             | Apache 2.0 | all (build)     | D-02                                                        |
| `typescript-eslint`                               | 8.76              | MIT        | all (lint)      | D-02, type-aware lint rules                                 |
| `@types/node`, `@types/react`, `@types/react-dom` | 24.19, 19.3, 19.3 | MIT        | all (build)     | D-02, D-03; type definitions for Node.js 24 and React       |
| `tsx`                                             | 4.23              | MIT        | server (dev)    | runs the server's TypeScript in development without a build |
| `vitest`                                          | 5.1               | MIT        | domain, server  | D-13                                                        |
| `fast-check`                                      | 4.11              | MIT        | domain, server  | D-13                                                        |
| `@playwright/test`                                | 1.66              | Apache 2.0 | e2e             | D-13                                                        |
| `@axe-core/playwright`                            | 4.14              | MPL 2.0    | e2e (dev only)  | D-13, accepted for development only in issue #9             |
| `autocannon`                                      | 9.0               | MIT        | perf (dev only) | D-13                                                        |

## Risks

| Id      | Scenario                                                                    | Required behavior                                                                                                       | Test                                                    |
| ------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| RISK-01 | Two devices edit the same field offline                                     | One value shown everywhere, the other kept as a conflict copy                                                           | AC-46; `domain` property test                           |
| RISK-02 | A push times out after the server applied it, and the client sends it again | Applied once; the retry gets the stored result                                                                          | `server` sync test: repeated operation id               |
| RISK-03 | Concurrent uses take a lot below zero                                       | Quantity zero, the excess kept as a conflict copy                                                                       | `domain` test; AC-45                                    |
| RISK-04 | Delete on one device, edit on another                                       | Record kept, marked for confirmation                                                                                    | AC-47                                                   |
| RISK-05 | Safari deletes site storage after days without use, losing the outbox       | Ask for persistent storage; show pending changes and urge installing when storage is not persistent                     | Playwright WebKit test of the warning; manual iOS check |
| RISK-06 | A cached old client talks to a newer server                                 | 426 "update needed", outbox kept, service worker updates the app                                                        | `server` test: old protocol version                     |
| RISK-07 | A person reads or changes another household's data by id                    | 404, nothing changed                                                                                                    | AC-68, per route                                        |
| RISK-08 | A viewer or removed member pushes changes from an offline device            | Rejected with a reason; household records deleted on the device; the person's own unsent changes listed until dismissed | AC-03, AC-11                                            |
| RISK-09 | Any third party request at runtime (wasm, fonts, analytics in a dependency) | Blocked by Content Security Policy and caught by the network test                                                       | AC-64                                                   |
| RISK-10 | A large or hostile import file                                              | Size limit (50 MB), schema validation before any write, one transaction                                                 | AC-58                                                   |
| RISK-11 | Password guessing                                                           | Per-account throttle and slow hashing                                                                                   | AC-10, AC-69                                            |
| RISK-12 | `node:sqlite` API changes before it is stable                               | Only the adapter changes; better-sqlite3 fits the same adapter                                                          | `server` db adapter tests                               |
| RISK-13 | Fastify 5's support table names Node 20 and 22, Larder runs Node 24         | CI runs every test on Node 24 and 26; a failure blocks the upgrade                                                      | CI `check` job                                          |
| RISK-14 | Lost data when a container is replaced                                      | All state in `/data`; migrations in one transaction                                                                     | AC-66, Docker test in CI                                |

## Budgets

| Requirement | Budget                                                                                                  |
| ----------- | ------------------------------------------------------------------------------------------------------- |
| REQ-PERF-01 | p95 API latency under 150 ms on the reference server with 50 users; push of 100 operations under 100 ms |
| AC-61       | Server process under 512 MB resident; SQLite page cache capped at 64 MB                                 |
| AC-19       | Barcode read under 2 s; scanner wasm under 1.5 MB, loaded only when the scanner opens                   |
| AC-41       | App shell precache under 2 MB; first start on a slow 3G profile under 5 s                               |
| AC-42       | Change visible on another online device under 10 s; 1 s typical with the event stream                   |
| AC-28       | "What can I cook now" with 300 recipes and 2,000 items under 200 ms on a mid range phone                |

The load test (`apps/server/perf`) generates the reference data set of AC-60 and replays the request mix: 60% pulls, 25% pushes of 1 to 5 operations, 10% inventory and recipe reads, 5% shopping list generation. CI cannot run on a Raspberry Pi, so the test runs there by hand before each release and the release PR carries its output.

## Spikes

| Spike                | Question                                                                                                    | Timebox | Answer goes to           |
| -------------------- | ----------------------------------------------------------------------------------------------------------- | ------- | ------------------------ |
| Barcode speed        | Does the ponyfill read EAN and UPC codes within 2 s on iOS Safari and a low end Android phone?              | 1 day   | D-09, Budgets            |
| node:sqlite on arm64 | Do WAL mode, the Kysely adapter and the load test meet AC-60 and AC-61 on a Raspberry Pi 4?                 | 1 day   | D-08, Budgets            |
| Web Push delivery    | Do RFC 8291 messages from `node:crypto` arrive through the Google, Mozilla and Apple push services?         | 1 day   | D-10                     |
| Open Food Facts API  | Which endpoint and fields give name, brand and package quantity, and what rate limits and User-Agent apply? | 2 hours | Runtime, Background work |

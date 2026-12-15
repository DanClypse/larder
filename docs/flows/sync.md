# Sync

How a change made on one device, online or offline, reaches the server and every other device of the household without losing data. Entry points: `recordChange` in `apps/web/src/sync/outbox.ts` and the `/api/v1/sync` routes in `apps/server/src/sync/routes.ts`. Design: [DESIGN.md](../DESIGN.md#sync).

```mermaid
sequenceDiagram
  participant view as Web view
  participant outbox as recordChange
  participant syncClient as syncNow
  participant push as pushRoute
  participant apply as applyOperation
  participant pull as pullRoute
  participant other as Other device
  view->>outbox: change as operation
  outbox->>outbox: apply locally, append to outbox
  syncClient->>push: operations in order (when online)
  push->>push: authorize role, skip known operation ids
  push->>apply: each operation, one transaction
  apply-->>push: applied, conflict copy or rejected
  push-->>syncClient: results and new seq
  push-->>other: event stream: new seq
  other->>pull: changes after its seq
  pull-->>other: changed records and deletions
  other->>other: replace records, rebase own outbox
```

| Node       | Code                                                               |
| ---------- | ------------------------------------------------------------------ |
| outbox     | `apps/web/src/sync/outbox.ts` recordChange                         |
| syncClient | `apps/web/src/sync/client.ts` syncNow, rebaseOutbox                |
| push       | `apps/server/src/sync/routes.ts` pushRoute                         |
| apply      | `packages/domain/src/sync/apply.ts` applyOperation                 |
| pull       | `apps/server/src/sync/routes.ts` pullRoute, `events.ts` the stream |
| other      | the same `syncNow` on another device                               |

# Architecture

Start here to find your way around the code. Keep this file short and current: it describes the project as it is today.

## Modules

npm workspaces, built together by `npm run build` (`tsc --build`, then Vite for the client). The modules each workspace will hold are listed in `docs/DESIGN.md`.

| Path                 | Purpose                                                                                                                                                                                                                                         |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/domain/`   | `@larder/domain`: rules shared by server and client, pure TypeScript with no dependencies. `src/sync/`: operation types, field rules and `applyOperation` (merge rules of the [sync flow](flows/sync.md)).                                      |
| `apps/server/`       | `@larder/server`: Fastify app (`src/app.ts`: API under `/api/v1`, client, security headers), `LARDER_*` configuration (`src/config.ts`), SQLite, its migrations (`src/db/`), first-run setup (`src/setup/`), passwords, sessions (`src/auth/`). |
| `apps/web/`          | `@larder/web`: the React client, built by Vite into `apps/web/dist`.                                                                                                                                                                            |
| `*/test/`            | Vitest unit and property tests (fast-check) of each workspace, each with its own `tsconfig.json`.                                                                                                                                               |
| `e2e/`               | Playwright end-to-end tests; `e2e/fixtures.ts` blocks requests to other hosts (AC-64) and runs axe (AC-62).                                                                                                                                     |
| `Dockerfile`         | The server image (`node:24-slim`, non-root, state in `/data`); `scripts/docker-smoke.sh` tests it in CI job `docker`.                                                                                                                           |
| `tsconfig.base.json` | Strict compiler settings every workspace extends.                                                                                                                                                                                               |
| `scripts/`           | Project scripts run by npm and Git hooks.                                                                                                                                                                                                       |
| `tools/`             | Kit tooling: text style rules, ESLint plugin, kit tests (`tools/test/`).                                                                                                                                                                        |
| `.claude/`           | Instructions, skills and hooks for Claude Code.                                                                                                                                                                                                 |

## Flows

Each flow is a Mermaid diagram with a table that maps its nodes to code. How to write one: `.claude/skills/diagrams/SKILL.md`.

- [Contribution flow](flows/contribution.md): issue to release.
- [Sync](flows/sync.md): a change from one device to every device of the household.

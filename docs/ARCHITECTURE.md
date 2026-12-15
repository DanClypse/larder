# Architecture

Start here to find your way around the code. Keep this file short and current: it describes the project as it is today.

## Modules

| Path             | Purpose                                                                  |
| ---------------- | ------------------------------------------------------------------------ |
| `src/slugify.js` | Example module. Replace with your own.                                   |
| `scripts/`       | Project scripts run by npm and Git hooks.                                |
| `tools/`         | Kit tooling: text style rules, ESLint plugin, kit tests (`tools/test/`). |
| `.claude/`       | Instructions, skills and hooks for Claude Code.                          |

## Flows

Each flow is a Mermaid diagram with a table that maps its nodes to code. How to write one: `.claude/skills/diagrams/SKILL.md`.

- [Contribution flow](flows/contribution.md): issue to release.
- [Sync](flows/sync.md): a change from one device to every device of the household.

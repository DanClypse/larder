---
name: diagrams
description: Mermaid diagrams for processes and architecture in docs/. Use when adding or changing a flow that spans several functions or modules, when documenting architecture, or when code described by a diagram in docs/flows/ changes.
---

# Diagrams with Mermaid

Mermaid is text, so diagrams diff in PRs, render on GitHub and in VS Code (extension `bierner.markdown-mermaid`), and cost few tokens for an agent to read. A diagram is only useful while it matches the code, so it changes in the same PR as the code.

## When to draw one

- A process with 3 or more steps that crosses 2 or more modules (a request lifecycle, a sync job, an auth flow): `docs/flows/<name>.md`.
- The big picture (main modules and how they depend on each other): `docs/ARCHITECTURE.md`.
- Not for a single function. Its JSDoc is enough.

## File layout

One flow per file, in this shape (see `docs/flows/contribution.md`):

````md
# Login

What it does in one or two sentences. Entry point: `loginUser` in `src/auth/login.js`.

```mermaid
flowchart TD
  start([POST /login]) --> validate[validateCredentials]
  validate -->|invalid| reject([400 response])
  validate -->|valid| session[createSession]
  session --> done([200 with cookie])
```

| Node     | Code                                       |
| -------- | ------------------------------------------ |
| validate | `src/auth/validate.js` validateCredentials |
| session  | `src/auth/session.js` createSession        |
````

Add each new flow to the list in `docs/ARCHITECTURE.md`. In the JSDoc of each function in the flow, add `@see docs/flows/<name>.md`.

## Rules that keep diagrams cheap and readable

- Pick the type by question: `flowchart` for steps and decisions, `sequenceDiagram` for messages between parts (client, API, database), `stateDiagram-v2` for lifecycles (order states), `erDiagram` for data models.
- At most about 15 nodes. Bigger: split into several files and link them, or group with `subgraph`.
- Node ids are the code names (`validate`, `createSession`) so text search finds both. Labels are short; details go in the table under the diagram.
- `TD` (top down) for long chains, `LR` for short wide ones.
- Label decision edges (`-->|invalid|`). Use `([ ])` for start and end, `[ ]` for steps, `{ }` for decisions.
- No styling (`classDef`, `style`, colors, icons). It adds tokens and breaks in dark mode.
- Quote labels that contain parentheses or punctuation: `a["parse (strict)"]`.
- Describe the current behavior only. No crossed-out or "old" paths.

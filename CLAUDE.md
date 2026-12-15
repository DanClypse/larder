# Project instructions for Claude Code

Humans must be able to continue this project without AI. Everything you do follows `CONTRIBUTING.md` (the human version of these rules). If you change a convention, update both files in the same PR.

## Project

Larder is a self-hosted household inventory and meal planner, offline first, for phones and desktops. Who it is for and its fixed constraints: `README.md`. What it does: `docs/SPEC.md`. How it is built: `docs/DESIGN.md`. The plan: milestones, issues and the GitHub Project.

- Stack: TypeScript on Node.js. The web client, API framework, database layer and sync approach are chosen in `docs/DESIGN.md` and nowhere else.
- Platforms: the server ships as a Docker image for Linux x64 and arm64; clients are current desktop and mobile browsers, installable as a web app.
- Fixed constraints, each a measurable requirement in the spec: offline first, and sync conflicts never lose data; 95% of API requests under 150 ms with 50 concurrent users on a Raspberry Pi 4 class server; WCAG 2.2 AA; export in an open, documented format; no telemetry.
- License: MIT. Dependencies: well maintained, with a permissive license (MIT, BSD, ISC, Apache 2.0 or similar), each one justified in `docs/DESIGN.md` before it is added.

## What to work on next

1. No `docs/SPEC.md` on `main`: the spec PR (`roadmap` skill).
2. No `docs/DESIGN.md` on `main`: the design PR.
3. No milestones or Project yet: the roadmap in GitHub, walking skeleton first. Its first tasks are `project-setup` Phase 2 units 2 to 5 (scaffold, CI, release version file, test infrastructure) for the stack the design chose.
4. Otherwise: the open tasks of the current milestone, in dependency order, one task per branch and PR.

## Working on your own

- While PRs wait for review, continue with independent tasks, or stack dependent ones (at most 3 deep).
- A question for the user: open an issue labeled `question` that states your default, then keep working on unblocked tasks.
- Stop and wait only for: repository creation or settings, merges, tags, releases, publishing, license doubts, a requirement change, anything irreversible outside the project folder, or the same blocker after three different approaches.
- Where these files leave a choice open, pick a sensible default and state it in one line in the PR or issue.

## Testing

- Every task carries its tests. A bug fix adds a test that fails without the fix.
- Test names cite the acceptance criterion (`AC-nn`) or risk (`RISK-nn`) they cover.
- What CI cannot run (real devices, offline behavior in a real browser, the Docker image on arm64) runs locally before the PR when possible; otherwise the PR says what did not run.
- The PR's `Verify:` line summarizes what ran and passed; full output goes in a PR comment. Never claim a result you did not see.

## Lasting instructions live in files

- Anything said only in chat is gone next session. Rules the team keeps go in this file and `CONTRIBUTING.md`; language or domain rules in `.claude/rules/<name>.md` (with `paths`); procedures in `.claude/skills/<name>/SKILL.md`.
- Values for this computer only (paths, accounts, local permissions) go in `CLAUDE.local.md`, which Git ignores. Never put them in committed files.
- New project or new stack: follow the `project-setup` skill.

## Read before acting

- Read the files that govern a task in full before starting it, never skimmed or in parts. `.claude/hooks/required-reading.mjs` blocks commits, PRs, issues, spec, design and kit changes until the files listed in `.claude/required-reading.json` were read whole in this session (again after a context compaction).
- Before defining, designing or planning anything: the `roadmap` skill and its three guides.
- In the message that states your plan, list the constraints from those files that shape the work, in at most 7 lines.

## Session start

Run `git status`, check the branch, `gh pr list --author @me` and the open issues of the current milestone. Read only the docs the next unit needs. Issues and PRs are the record of progress; keep no progress or notes files.

## Commands

- `npm run check`: everything (`check:kit`, then `check:project`). Run before every push.
- `npm run check:kit`: kit guardrails (ESLint on JavaScript and TypeScript, Prettier, text style, kit tests). Same in every stack.
- `npm run check:project`: `npm run build` (type check every workspace with `tsc --build`, build the client with Vite), then `npm test` (Vitest in each workspace).
- `npm run test:e2e`: Playwright end-to-end tests against the built client (CI job `e2e`). Run it after `npm run build` when a change touches the client or server.
- `npm run format`: apply Prettier.

## Git workflow (hard rules)

1. Never commit or push to `main`, except the single first commit of a new repository and its first push. Never merge PRs yourself; the user merges. `.claude/hooks/guard-git.mjs` and `.husky/` enforce this.
2. Split every request into units before coding. One unit is one reviewable concern: one fix, one feature slice, one refactor or one chore. Each unit gets its own branch from fresh `main` and its own PR. State the plan in at most 5 lines (branch names, order, dependencies), then start.
3. Bug found in existing code (`main`)? Create a GitHub issue first (`gh issue create`, label `bug`), then fix it on its own branch with `Closes #N`. Never fold it into the branch you are on. If the fix is large or risky, file the issue, report its number and wait.
4. Branch names: `<type>/<issue>-<short-name>`, as in `fix/57-empty-email`. Leave out the number when there is no issue.
5. Never use `--no-verify`, plain `--force`, or move a published tag. `--force-with-lease` only on your own branch, and only to rebase before review starts or to move a stacked branch onto `main` after its base PR merged (then comment on the PR that you did).
6. If `gh` is missing or not signed in, stop and tell the user. Never fall back to pushing `main`.

Procedures (branch planning, issue and PR templates, syncing, after-merge cleanup, recovering from mistakes) are in the `git-workflow` skill. Spec, design and roadmap: `roadmap` skill. Releases: `release` skill. Diagrams: `diagrams` skill.

## Commit messages and PRs

- Format: `type(scope)!: subject`. Types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `perf`, `ci`, `build`, `style`, `revert`.
- `!` marks every breaking change. A `BREAKING CHANGE:` footer may add detail but never replaces `!`.
- Subject: lowercase, imperative, at most 72 characters, no period. Says what changed.
- Body only when the why is not obvious: 1 to 3 short lines. Footers: `Closes #N`, `Refs #N`.
- The PR title becomes the squash commit subject on `main` and the PR description becomes its body. Description: `Closes #N`, `Why:` and `Verify:`, at most 10 lines (CI checks it). Implementation details, full test output, logs and discussion go in PR comments.

## Writing style (code, comments, docs, commits, PRs, issues)

- No em dashes, en dashes, or hyphens and double hyphens used to join clauses (`word - word`). Use periods, commas, colons, semicolons or parentheses.
- No emoji.
- When quoting someone, replace those characters in the quote.
- `npm run check:text` enforces this in Markdown, commit messages and the comments of most languages.

## Documentation

- Document how code works now. Never write history in code or docs: no "fixed", "previously", "now handles", "changed from", no bug narratives. History lives in commit messages, PRs and issues.
- Every public function, class, method, constant and type gets the language's doc comment (JSDoc, Javadoc, rustdoc, XML docs, docstrings) that editors show on hover. Details per language in `.claude/rules/`.
- Before a non-obvious block, add one short comment saying what it does or why. Do not comment obvious lines.
- When behavior described in `README.md`, `docs/ARCHITECTURE.md` or `docs/flows/` changes, update those files in the same PR.
- Never commit summary, report or notes files about your own work. A local log only when the user asks for one, in `.local/` (ignored by Git).

## Versioning

- release-please sets versions from commit types. Never edit the version (the file named in `release-please-config.json`) or `CHANGELOG.md` by hand.

## Talking to the user

- Be brief. After work: branch, PR link, one line per notable decision. No recap of the diff.

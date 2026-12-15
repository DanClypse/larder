# Contributing

How this project is worked on, by people and by AI agents alike. Nothing here depends on AI: every rule is enforced by Git hooks, CI or GitHub settings, and every procedure can be done by hand.

## Golden rules

- Nothing goes straight to `main`. Every change is a branch and a pull request, merged with squash. The only exception is the first commit of a new repository.
- One concern per branch and PR, linked to at most one issue. Unrelated fixes get their own branch.
- A bug found in `main` is filed as an issue before anyone works on it.
- Never skip hooks (`--no-verify`), never plain force push, never move a published tag.
- Revert on shared branches; reset only local, unpushed work.

## Setup

```bash
npm install          # also installs the Git hooks in .husky/
npm run check        # kit checks, then the project's own checks
```

Node.js 24.15 or later (`.nvmrc`) runs the shared tooling and Larder itself. VS Code: install the recommended extensions when prompted.

Once per repository, and again whenever `.github/required-checks.txt` changes, a maintainer runs `bash scripts/setup-github.sh` (needs the GitHub CLI, `gh auth login`). It sets squash-only merging, deletes merged branches, and adds a ruleset: PRs required, and the CI jobs listed in `.github/required-checks.txt` must pass on a branch that is up to date with `main`.

## Checks

| Command                 | Runs                                                                 |
| ----------------------- | -------------------------------------------------------------------- |
| `npm run check`         | Everything below. CI runs it on every PR.                            |
| `npm run check:kit`     | ESLint (JavaScript and TypeScript), Prettier, text style, kit tests  |
| `npm run check:project` | `npm run build` (`tsc --build`, then Vite), then `npm test` (Vitest) |
| `npm run test:e2e`      | Playwright end-to-end tests of the built client (CI job `e2e`)       |
| `npm run format`        | Prettier on Markdown, JSON, YAML, JavaScript and TypeScript          |

## Workflow

The diagram is in [docs/flows/contribution.md](docs/flows/contribution.md).

1. **Issue.** Bugs: open one with the Bug report form (or `gh issue create --label bug`). Assign yourself before starting.
2. **Branch** from fresh `main`, named `<type>/<issue>-<short-name>`:
   ```bash
   git switch main && git pull --ff-only
   git switch -c fix/57-empty-email
   ```
3. **Commit** small, working steps (format below). Hooks format and check every commit.
4. **Pull request**: `git push -u origin HEAD`, then open a PR to `main`. Its title follows the commit format. Its description is at most 10 lines (`Closes #N`, `Why:`, `Verify:`; CI checks it) because it becomes the commit body on `main`; put details, logs and discussion in PR comments. Use a draft PR for early feedback.
5. **Keep it current.** Before review: `git rebase origin/main` and `git push --force-with-lease`. During review: `git merge origin/main` and a normal push.
6. **Review.** Answer feedback with new commits on the same branch.
7. **Merge.** A maintainer squash merges. Then everyone: `git switch main && git pull`, delete the branch, start the next change from `main`. Never reuse a merged branch.

**Stacked PRs.** A change that needs an unmerged change branches from it and says `Depends on #N`. After the base PR merges, move the stacked branch onto `main` with `git rebase --onto main <old-base-branch> <branch>`, push with `--force-with-lease`, and comment on the PR that you did. This is the one force push allowed during review.

Stuck or something went wrong: [.claude/skills/git-workflow/recovery.md](.claude/skills/git-workflow/recovery.md) covers the common traps with exact commands.

## Planning

New work starts as an approved spec (`docs/SPEC.md`) and design (`docs/DESIGN.md`), each merged through its own PR. The roadmap lives only in GitHub: milestones are releases, features are parent issues, tasks are their sub-issues (one PR each) with blocked-by links, and a GitHub Project shows them as a board, a roadmap and a backlog. Details: [.claude/skills/roadmap/SKILL.md](.claude/skills/roadmap/SKILL.md).

## Project constraints

These hold for every change. The spec turns each into measurable acceptance criteria.

- **Stack:** TypeScript on Node.js. Frameworks, database layer and sync approach are decided in `docs/DESIGN.md`.
- **Platforms:** server as a Docker image for Linux x64 and arm64; clients in current desktop and mobile browsers, installable as a web app.
- **Offline first:** the app works on a phone without a connection and syncs when back online. A sync conflict never loses data.
- **Performance:** 95% of API requests under 150 ms with 50 concurrent users on a Raspberry Pi 4 class server.
- **Accessibility:** WCAG 2.2 AA. Rules for UI code: [.claude/rules/accessibility.md](.claude/rules/accessibility.md).
- **Privacy:** no telemetry. Rules: [.claude/rules/privacy.md](.claude/rules/privacy.md).
- **Data:** a household's data exports and imports in full, in an open, documented format.
- **Dependencies:** well maintained, with a permissive license (MIT, BSD, ISC, Apache 2.0 or similar), and justified in `docs/DESIGN.md` before they are added.

## Working on tasks

- Take the open tasks of the current milestone in dependency order (blocked-by links). One task is one branch and one PR.
- While a PR waits for review, pick an independent task, or stack a dependent one on the open branch (at most 3 deep).
- Open questions go in an issue labeled `question` that states the default you will use; keep working on unblocked tasks meanwhile.
- Wait for a maintainer for: repository creation or settings, merges, tags, releases, publishing, license doubts, a requirement change, anything irreversible outside the project, or the same blocker after three different approaches.

## Testing

- Every task carries its tests. A bug fix adds a test that fails without the fix.
- Test names cite the acceptance criterion (`AC-nn` in `docs/SPEC.md`) or risk (`RISK-nn` in `docs/DESIGN.md`) they cover.
- What CI cannot run (real devices, offline behavior in a real browser, the Docker image on arm64) runs locally before the PR when possible. Otherwise the PR says what did not run.
- The PR's `Verify:` line summarizes what ran and passed. Full output goes in a PR comment. Only report results you saw.

## Commit messages

[Conventional Commits](https://www.conventionalcommits.org), checked by commitlint on every commit and on PR titles.

```
type(scope)!: subject

Optional body: why the change was needed, 1 to 3 short lines.

Closes #57
```

| Type                             | Use for                               | Version bump |
| -------------------------------- | ------------------------------------- | ------------ |
| `feat`                           | New behavior                          | minor        |
| `fix`                            | Bug fix                               | patch        |
| `perf`                           | Faster, same behavior                 | patch        |
| `refactor`                       | Restructure, same behavior            | none         |
| `docs`                           | Documentation only                    | none         |
| `test`                           | Tests only                            | none         |
| `chore`                          | Upkeep, dependencies                  | none         |
| `ci`, `build`, `style`, `revert` | Pipelines, build, formatting, reverts | none         |

- `!` after the type or scope marks a breaking change (callers must change something). Always use it; a `BREAKING CHANGE:` footer can add detail.
- Subject: lowercase, imperative ("add", not "added"), 72 characters at most, no period.
- The PR title and description become the single commit on `main`, so `git log` and `git blame` lead straight to the reason for every line.

## Writing style

Applies to code, comments, docs, commit messages, PRs and issues:

- No em dashes, en dashes, or hyphens used to join clauses (`word - word`, `word -- word`). Use periods, commas, colons, semicolons or parentheses.
- No emoji. Quotes are adjusted to match.

`scripts/check-text.mjs` enforces this on every commit and in CI: dashes and emoji in every text file, spaced hyphens in Markdown, commit messages and the comments of most languages (C-like, `#`, HTML/XML and docstrings). ESLint's `local/comment-style` rule shows the same problems in the editor for JavaScript.

## Documentation

- **Code is documented where it is defined.** Every public function, class, method, constant and type has the language's doc comment, which editors show on hover and use for navigation. Per-language details: `.claude/rules/`.
- **Docs describe the present.** No "fixed", "previously" or "now handles" in code or docs. The history of a line is in `git log -p` and `git blame`, which link to the PR and issue.
- **Short inline comments** before non-obvious blocks say what the next lines do or why. Obvious code gets none.
- **Processes get diagrams.** Flows that cross modules live in `docs/flows/` as Mermaid diagrams with a table mapping nodes to code. Guide: [.claude/skills/diagrams/SKILL.md](.claude/skills/diagrams/SKILL.md). The map of the codebase is [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
- Code, diagrams and docs change in the same PR.

## Lint and format

Each language uses its own standard formatter and linter, run by `npm run check` and on staged files at commit time. For JavaScript and TypeScript: ESLint (with type-aware `typescript-eslint` rules for TypeScript) finds code problems and Prettier formats, joined by `eslint-config-prettier`. Do not add `eslint-plugin-prettier`: formatting is Prettier's job alone. Prettier also formats Markdown, JSON and YAML in every project.

## Versions and releases

[Semantic Versioning](https://semver.org): `MAJOR.MINOR.PATCH`. release-please reads commit types on `main` and keeps a release PR open with the next version and `CHANGELOG.md`. Merging that PR tags the version and publishes a GitHub Release. Below 1.0.0, `feat` bumps the patch and `!` bumps the minor. The version lives in one file, named in `release-please-config.json`. Never edit it or the changelog by hand, and never move a published tag. Details: [.claude/skills/release/SKILL.md](.claude/skills/release/SKILL.md).

CI does not run on PRs opened with the default `GITHUB_TOKEN`. Either merge the release PR with the admin bypass option (on by default in `setup-github.sh`) or add a fine-grained personal access token with Contents and Pull requests write access as the repository secret `RELEASE_PLEASE_TOKEN`.

## Forks

Without write access: fork on GitHub, clone your fork, `git remote add upstream <original-url>`, branch, push to your fork, and open the PR against upstream `main`. Sync with `git fetch upstream && git merge upstream/main` on your `main`. Keep your fork's `main` a clean copy; work only on branches.

## What enforces what

Every rule is checked in more than one place, so it holds with or without an AI agent.

| Rule                                        | Claude Code                       | Your machine                           | GitHub                                 |
| ------------------------------------------- | --------------------------------- | -------------------------------------- | -------------------------------------- |
| No commits or pushes to `main`              | `.claude/hooks/guard-git.mjs`     | `.husky/pre-commit`, `.husky/pre-push` | Ruleset from `scripts/setup-github.sh` |
| No plain force push, no skipped hooks       | `guard-git.mjs`                   |                                        | Ruleset blocks force pushes to `main`  |
| Commit format, `!` for breaking changes     | `CLAUDE.md`                       | `.husky/commit-msg` (commitlint)       | CI job `pr-meta` checks PR titles      |
| Short PR descriptions (10 lines)            | `CLAUDE.md`, `git-workflow` skill |                                        | CI job `pr-meta`                       |
| Kit works on Windows                        |                                   |                                        | CI job `kit-windows`                   |
| No en or em dashes, spaced hyphens or emoji | `CLAUDE.md`                       | `commit-msg`, lint-staged, ESLint      | CI jobs `check` and `pr-meta`          |
| Lint, format, tests                         | `CLAUDE.md`                       | lint-staged on every commit            | CI job `check` on every PR             |
| Key instructions read before acting         | `required-reading.mjs` hook       |                                        |                                        |
| These guardrails stay in place              | `project-setup` skill             | `tools/test/kit-contract.test.js`      | CI job `check`                         |
| Version numbers and changelog               | `release` skill                   |                                        | release-please                         |
| Merging PRs                                 | Asks before `gh pr merge`         |                                        | Squash only, checks required           |

To change a rule, change it in every column, in `CLAUDE.md` and in this file, in one PR.

## The kit

This project started from a Git workflow kit. Its files keep the workflow working in any stack; change them only to improve the workflow itself, in their own PR:

- `.claude/hooks/`, `.claude/settings.json`, `.claude/required-reading.json` (projects add their own rules to it), `.claude/skills/` (`git-workflow`, `roadmap`, `release`, `diagrams`, `project-setup`)
- `.husky/`, `commitlint.config.js`, `scripts/check-text.mjs`, `scripts/setup-github.sh`, `.github/required-checks.txt` (projects add their own checks to it)
- `tools/` (text style rules, ESLint plugin, kit tests), the `pr-meta` and `kit-windows` jobs in `.github/workflows/ci.yml`
- The `check:kit` and `test:kit` scripts in `package.json`

`tools/test/kit-contract.test.js` fails if an adaptation removes one of these guardrails.

## AI agents

Claude Code reads `CLAUDE.md` (rules), `.claude/rules/` (per-language conventions), `.claude/skills/` (procedures), `.claude/settings.json` (a hook that blocks commits and pushes to `main`) and, on each person's computer, `CLAUDE.local.md` (machine-specific values, not in Git). They follow this file. A person can pick up any branch, issue or PR an agent left and continue with the steps above.

---
name: project-setup
description: Creating a new project from the git workflow kit and adapting it to any language or stack (Rust, C#, Java, Python, web, games, mods). Use when bootstrapping a repository from the kit, replacing the JavaScript example with another stack, adding a language to an existing project, or turning a start prompt into lasting project rules.
---

# Project setup

The kit has two layers. The **workflow layer** (Git hooks, commit checks, text style, guard hook, CI job names, release automation, skills) works the same in every stack and stays. The **stack layer** (the JavaScript example, its lint, tests and version file) is what you replace. [stack-guide.md](stack-guide.md) lists the tools to plug in for common stacks.

## Phase 1: bootstrap (one session, before GitHub)

This session started before the project's `CLAUDE.md`, skills and hooks existed, so nothing enforces them yet. You do.

1. Unzip the kit outside the project folder. Copy the contents of `starter/` (hidden files included) into the project root. Never copy the kit folder or the zip into the project.
2. Read the copied `CLAUDE.md` now. Its rules bind you from this moment.
3. Set `name` in `package.json` to the project's id (lowercase, no spaces); release-please names releases after it. Then `git init -b main`, `npm install`, `npm run check`.
4. Write `CLAUDE.local.md` with the values from the start prompt that belong to this computer only: paths, launcher or tool locations, accounts, local permissions (such as accepting a EULA or using the screen). Git ignores this file. Never put these values in committed files.
5. `git add -A && git commit -m "chore: initial project setup"`. This commit is the kit unchanged except the name, so later diffs show exactly how it was adapted. It is the only commit allowed on `main`.
6. Stop. The user signs in to `gh` with Project access (`gh auth login --scopes project`), and either creates the GitHub repository or asks you to (`gh repo create`). Then `git push -u origin main` (allowed once, while the remote has no `main`) and `bash scripts/setup-github.sh`, in that order. Ask before each step.
7. Tell the user to end the session and start a new one in the project folder. Phase 2 needs the hooks and skills loaded.

## Phase 2: adaptation (one PR per unit, in this order)

When the stack is still open (the start prompt says "propose"), do unit 1, then the spec and design of the `roadmap` skill, and make units 2 to 5 the first tasks of the walking skeleton milestone for the stack the design chose.

State the plan in at most 5 lines first, as `CLAUDE.md` requires.

1. **`docs: record project rules`**. Turn the start prompt into files so no later session needs it:
   - Team rules (workflow, autonomy, what to stop and ask about) into `CLAUDE.md` and `CONTRIBUTING.md`, together.
   - Language rules into `.claude/rules/<language>.md`, made from [language-rule-template.md](language-rule-template.md), with `paths` for that language's files. Domain rules (game modding, security, accessibility) into `.claude/rules/<domain>.md` with `paths` covering the files they govern.
   - Repeatable procedures (a test routine, a release checklist, a porting guide) into `.claude/skills/<name>/SKILL.md`.
   - Register every new rule file and skill in `.claude/required-reading.json`, with the actions it must precede (for example `Write:**/*.rs` for a Rust rule, or `Bash:git commit` for a test routine), so no later session acts before reading it.
   - `README.md`: what the project is, for its users. `docs/ARCHITECTURE.md`: a stub.
   - Done when a new session with no prompt pasted knows what to build next and how.
2. **`build: scaffold <stack> project`**. Use the stack's official template or generator. Then, in the same PR:
   - Pin the toolchain; keep every dependency and tool version in the stack's single version catalog or properties file.
   - Configure the formatter and linter (see the stack guide). Make `.editorconfig` match the formatter.
   - Set `check:project` in `package.json` to the stack's full check (format check, lint, build, tests). On Windows and Unix alike: use a small Node script when the command differs by platform (such as `gradlew` and `gradlew.bat`).
   - Add the stack's files to `lint-staged` in `package.json` (format and lint staged files). Keep the `"*"` entry.
   - Add build output to `.gitignore`. Add line ending exceptions and binary types to `.gitattributes`. Add the stack's editor extensions to `.vscode/extensions.json`.
   - Remove the JavaScript example (`src/slugify.js`, `test/slugify.test.js`, the usage section of `README.md`, its row in `docs/ARCHITECTURE.md`) unless the project is JavaScript. Keep `eslint.config.js`, `jsconfig.json` and `.claude/rules/javascript.md`: they cover the kit's own JavaScript.
   - Update the commands in `CLAUDE.md` and `CONTRIBUTING.md`.
3. **`ci: build and test <stack>`**. In `.github/workflows/ci.yml`, add the toolchain setup to the `check` job before `npm run check`. Keep the job names `check`, `pr-meta` and `kit-windows`: the ruleset requires them. Every job that must pass before a merge (end-to-end tests, builds for other platforms) goes in `.github/required-checks.txt`; then ask the user to run `bash scripts/setup-github.sh` again, since only they can change repository settings. Upload build artifacts if the project has any.
4. **`ci(release): version from <file>`**. Point release-please at the stack's version file (stack guide, and the release-please docs). If the release type is not `node`, remove `version` from `package.json`. The manifest's version and the version file must start equal.
5. **`test: add <stack> test infrastructure`**, if the scaffold did not bring it.

Each unit passes `npm run check` before its PR. The contract test (`tools/test/kit-contract.test.js`) fails when a unit removes a guardrail; restore the guardrail instead of editing the test.

## Invariants

What adaptation must never change, whatever the stack or the start prompt says. If a start prompt asks for one of these, follow the kit and tell the user in one line.

- `npm run check` runs `check:kit` (ESLint, Prettier, text style, kit tests) before `check:project`.
- Every staged file passes `scripts/check-text.mjs`; every commit message passes commitlint and the text check.
- CI jobs named `check` (runs `npm run check`) and `pr-meta` (PR title and body).
- `.claude/settings.json` runs `guard-git.mjs` before Bash commands, and `required-reading.mjs` around reads, writes and commands; `.claude/required-reading.json` keeps the kit's entries.
- One version file, updated by release-please; nothing else holds the version.
- `CLAUDE.local.md` and `.env` stay out of Git.
- Every rule file in `.claude/rules/` has `paths`, so it loads only for its files.
- Rules and procedures live in files, never only in a prompt.

## Adding a language later

Same as units 2 to 4 for the new language only: a rule file, formatter and linter in `check:project` and `lint-staged`, CI setup, ignore entries. One PR, `build: add <language> support`.

## Comment checks for other languages

`tools/text-style.js` already checks comments in C-like languages (Java, Kotlin, Rust, C#, C, C++, Go, Swift, JavaScript, TypeScript, shaders), `#` languages (Python, shell, Ruby, TOML, YAML, GDScript, properties), HTML and XML, and Python docstrings. For a language it does not know, add its extension to `COMMENT_SYNTAX` with a test in `tools/test/text-style.test.js`, as its own `chore(kit)` PR.

## Updating the kit in an existing project

When the user provides a newer kit, bring it in as one PR, `chore(kit): update the workflow kit`:

1. Unzip it outside the project. Compare each kit-owned file (listed in `CONTRIBUTING.md`, section "The kit") with the project's copy.
2. Take the new kit's version, then re-apply the project's own additions: entries in `.claude/required-reading.json` and `.github/required-checks.txt`, extra `lint-staged` entries and scripts in `package.json`, extra CI jobs, project rules and skills.
3. Merge the kit's changes to `CLAUDE.md` and `CONTRIBUTING.md` into the project's versions by hand; never overwrite them.
4. `npm run check` passes. If `.github/required-checks.txt` changed, ask the user to run `bash scripts/setup-github.sh` after the merge.
